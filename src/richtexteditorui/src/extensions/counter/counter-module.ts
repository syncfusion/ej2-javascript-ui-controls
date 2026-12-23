/**
 * Counter module.
 *
 * Renders the word and character status in the shared footer and keeps it in sync with
 * the counter storage. This module only renders the status footer.
 *
 * The module listens for `documentChanged` on `editor.baseEditorCore.editor`
 * and refreshes the numbers. It also reacts to changes in `counterSettings`
 * (via `editor.modelChanged`) and rebuilds the footer when a unit's `enable`
 * flag flips. The destroy path removes the listeners and the status DOM
 * before the counter returns its `0` reads, so the post-destroy `0` is never
 * shown as a real count.
 */

import * as events from '../../common/constant';
import {
    CLS_ERROR,
    CLS_RTE_COUNT_CHARACTERS,
    CLS_RTE_COUNT_CURRENT,
    CLS_RTE_COUNT_DIVIDER,
    CLS_RTE_COUNT_LABEL,
    CLS_RTE_COUNT_MAX,
    CLS_RTE_COUNT_STATUS,
    CLS_RTE_COUNT_WORDS,
    CLS_WARNING
} from '../../base/classes';
import { acquireFooter, releaseFooter } from '../../base/renderer/status-footer';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { CounterSettingsModel } from '../../richtexteditor-ui/model/counter-settings-model';
import { CounterUnitSettings } from '../../richtexteditor-ui/model/counter-settings';

// `CounterUnitSettings` is a plain object on the model, so the generator
// emits no `CounterUnitSettingsModel` interface. Use the interface itself
// when consuming a unit.

/** Minimal shape of the counter storage. */
interface CounterStorageLike {
    characters(): number;
    words(): number;
}

/** Resolved limit, autoTrim and visibility values for one count unit. */
interface ResolvedUnitOptions {
    enable: boolean;
    limit: number;
    autoTrim: boolean;
}

/** Model change payload carrying the changed counter settings. */
interface CounterSettingsChange {
    newProp?: { counterSettings?: object };
}

/**
 * Reads the limit options for one count unit. `counterExtension` resolves the
 * omitted fields once and writes them back to the model, so all three values
 * are always present here.
 *
 * @param {CounterUnitSettings} unit - Unit settings from the model.
 * @returns {ResolvedUnitOptions} Resolved unit options.
 */
function resolveUnitOptions(unit: CounterUnitSettings): ResolvedUnitOptions {
    return { enable: unit.enable, limit: unit.limit, autoTrim: unit.autoTrim };
}

/**
 * Computes the usage percentage of one count unit, or `0` when the unit is
 * unrestricted. A negative limit is unrestricted.
 *
 * @param {number} count - Current count.
 * @param {number} limit - Configured limit.
 * @returns {number} Percentage of the limit used.
 */
function limitPercentage(count: number, limit: number): number {
    if (limit < 0 || !count) {
        return 0;
    }
    return (count / limit) * 100;
}

/**
 * Counter module. Created by `counterExtension` through the `plugins`
 * contributor once `EditorCore` exists.
 *
 * @private
 */
export class CounterModule {
    public parent: RichTextEditorUI;

    constructor(parent: RichTextEditorUI) {
        this.parent = parent;
        this.addEventListener();
        this.refresh();
    }

    private addEventListener(): void {
        const editor: { on: (event: string, fn: (...args: unknown[]) => void) => void } =
            this.parent.baseEditorCore.editor as unknown as
            { on: (event: string, fn: (...args: unknown[]) => void) => void };
        editor.on('documentChanged', this.handleDocumentChanged);
        this.parent.on(events.modelChanged, this.handleModelChanged, this);
        this.parent.on(events.destroy, this.destroy, this);
    }

    private removeEventListener(): void {
        const editor: { off: (event: string, fn: (...args: unknown[]) => void) => void } =
            this.parent.baseEditorCore.editor as unknown as
            { off: (event: string, fn: (...args: unknown[]) => void) => void };
        editor.off('documentChanged', this.handleDocumentChanged);
        this.parent.off(events.modelChanged, this.handleModelChanged);
        this.parent.off(events.destroy, this.destroy);
    }

    /**
     * Subscribed to the editor's `documentChanged`. Reads the live count
     * storage and re-renders the status footer.
     *
     * @returns {void} Nothing.
     */
    private handleDocumentChanged: () => void = (): void => {
        this.refresh();
    };

    /**
     * Subscribed to the editor's `modelChanged`. Refreshes the status when
     * `counterSettings` change.
     *
     * @param {CounterSettingsChange} e - The model change payload.
     * @returns {void} Nothing.
     */
    private handleModelChanged: (e: CounterSettingsChange) => void =
    (e: CounterSettingsChange): void => {
        if (!e || !e.newProp || !e.newProp.counterSettings) {
            return;
        }
        this.refresh();
    };

    /**
     * Re-reads the count storage and renders the status footer. Each unit is
     * rendered only when its `enable` is `true`. The status is removed when
     * both units are disabled.
     *
     * @returns {void} Nothing.
     * @hidden
     */
    public refresh(): void {
        const parent: RichTextEditorUI = this.parent;
        const settings: CounterSettingsModel = parent.counterSettings;
        const charactersOptions: ResolvedUnitOptions = resolveUnitOptions(settings.characters);
        const wordsOptions: ResolvedUnitOptions = resolveUnitOptions(settings.words);
        if (!charactersOptions.enable && !wordsOptions.enable) {
            this.removeStatus();
            return;
        }
        const storage: CounterStorageLike = this.storage();
        const characterCount: number = storage.characters();
        const wordCount: number = storage.words();
        const status: HTMLElement = this.ensureStatus(charactersOptions.enable, wordsOptions.enable);
        const wordsNode: HTMLElement | null = status.querySelector('.' + CLS_RTE_COUNT_WORDS) as HTMLElement | null;
        const charactersNode: HTMLElement | null = status.querySelector('.' + CLS_RTE_COUNT_CHARACTERS) as HTMLElement | null;
        const labels: string[] = [];
        if (wordsOptions.enable && wordsNode) {
            this.renderUnit(wordsNode, 'countWords', wordCount, wordsOptions.limit);
            labels.push('words: ' + wordCount);
        }
        if (charactersOptions.enable && charactersNode) {
            this.renderUnit(charactersNode, 'countCharacters', characterCount, charactersOptions.limit);
            labels.push('characters: ' + characterCount);
        }
        status.setAttribute('aria-label', labels.join(', '));
        this.ensureDivider(status, charactersOptions.enable && wordsOptions.enable);
    }

    /**
     * Renders one unit as label, current value and (when limited) max value,
     * and sets the warning or error state from that unit's own percentage.
     *
     * @param {HTMLElement} node - Unit element.
     * @param {string} labelKey - Locale key of the label.
     * @param {number} count - Current count.
     * @param {number} limit - Configured limit, negative when unrestricted.
     * @returns {void} Nothing.
     */
    private renderUnit(node: HTMLElement, labelKey: string, count: number, limit: number): void {
        const label: HTMLElement = this.unitPart(node, CLS_RTE_COUNT_LABEL, true);
        label.textContent = this.parent.localeObj.getConstant(labelKey);
        const value: HTMLElement = this.unitPart(node, CLS_RTE_COUNT_CURRENT, true);
        value.textContent = count.toLocaleString();
        this.applyLimitClasses(value, limitPercentage(count, limit));
        const max: HTMLElement = this.unitPart(node, CLS_RTE_COUNT_MAX, limit >= 0);
        if (max) {
            max.textContent = ' / ' + limit.toLocaleString();
        }
    }

    /**
     * Returns the named child span of a unit, creating it when `needed`, or
     * removing it and returning `null` when it is not needed.
     *
     * @param {HTMLElement} node - Unit element.
     * @param {string} className - Child class name.
     * @param {boolean} needed - Whether the child should exist.
     * @returns {HTMLElement | null} Child span.
     */
    private unitPart(node: HTMLElement, className: string, needed: boolean): HTMLElement | null {
        const existing: HTMLElement | null = node.querySelector('.' + className) as HTMLElement | null;
        if (existing && !needed) {
            node.removeChild(existing);
            return null;
        }
        if (existing || !needed) {
            return existing;
        }
        const part: HTMLElement = this.parent.createElement('span', { className: className });
        node.appendChild(part);
        return part;
    }

    /**
     * Keeps a single divider between the two units while both are shown.
     *
     * @param {HTMLElement} status - Status element.
     * @param {boolean} needed - Whether both units are shown.
     * @returns {void} Nothing.
     */
    private ensureDivider(status: HTMLElement, needed: boolean): void {
        const divider: HTMLElement | null = status.querySelector('.' + CLS_RTE_COUNT_DIVIDER) as HTMLElement | null;
        if (divider && !needed) {
            status.removeChild(divider);
        } else if (!divider && needed) {
            const created: HTMLElement = this.parent.createElement('span', { className: CLS_RTE_COUNT_DIVIDER });
            created.setAttribute('aria-hidden', 'true');
            status.insertBefore(created, status.querySelector('.' + CLS_RTE_COUNT_CHARACTERS));
        }
    }

    /**
     * Returns the count storage exposed by the counter extension.
     *
     * @returns {CounterStorageLike} Counter storage.
     */
    private storage(): CounterStorageLike {
        const core: { editor: { storage: { counter: CounterStorageLike } } } =
            this.parent.baseEditorCore as unknown as { editor: { storage: { counter: CounterStorageLike } } };
        return core.editor.storage.counter;
    }

    /**
     * Returns the status element when one already exists, otherwise creates
     * it with the spans for the enabled units and appends it as the last child
     * of the editor container. Spans for units that became disabled are
     * removed so the accessible name only lists enabled counts.
     *
     * @param {boolean} charactersEnabled - Whether the character count is rendered.
     * @param {boolean} wordsEnabled - Whether the word count is rendered.
     * @returns {HTMLElement} Status element.
     */
    private ensureStatus(charactersEnabled: boolean, wordsEnabled: boolean): HTMLElement {
        let status: HTMLElement = this.statusElement() as HTMLElement;
        if (!status) {
            status = this.parent.createElement('div', { className: CLS_RTE_COUNT_STATUS });
            status.setAttribute('aria-live', 'polite');
            const footer: HTMLElement = acquireFooter(this.parent);
            footer.insertBefore(status, footer.firstChild);
        }
        this.ensureSpan(status, CLS_RTE_COUNT_WORDS, wordsEnabled);
        this.ensureSpan(status, CLS_RTE_COUNT_CHARACTERS, charactersEnabled);
        return status;
    }

    /**
     * Creates or removes the named span on the status element. When `enabled`
     * is `false`, an existing span is removed and a new one is not created.
     *
     * @param {HTMLElement} status - Status element.
     * @param {string} className - Span class name.
     * @param {boolean} enabled - Whether the span should be present.
     * @returns {void} Nothing.
     */
    private ensureSpan(status: HTMLElement, className: string, enabled: boolean): void {
        const existing: HTMLElement | null = status.querySelector('.' + className) as HTMLElement | null;
        if (existing && !enabled) {
            status.removeChild(existing);
            return;
        }
        if (!existing && enabled) {
            const unit: HTMLElement = this.parent.createElement('span', { className: className });
            if (className === CLS_RTE_COUNT_WORDS) {
                status.insertBefore(unit, status.firstChild);
            } else {
                status.appendChild(unit);
            }
        }
    }

    /**
     * Returns the existing status element, or `null` when the editor host is
     * gone.
     *
     * @returns {HTMLElement | null} Status element.
     */
    private statusElement(): HTMLElement | null {
        return this.parent.element.querySelector('.' + CLS_RTE_COUNT_STATUS) as HTMLElement;
    }

    /**
     * Removes the status element from the DOM if it exists.
     *
     * @returns {void} Nothing.
     */
    private removeStatus(): void {
        const status: HTMLElement | null = this.statusElement();
        if (status && status.parentNode) {
            status.parentNode.removeChild(status);
        }
        releaseFooter(this.parent);
    }

    /**
     * Sets the warning (above 85 percent) or error (above 90 percent) class on
     * one unit's current value.
     *
     * @param {HTMLElement} value - Current value element of the unit.
     * @param {number} percentage - Percentage of the unit's limit in use.
     * @returns {void} Nothing.
     */
    private applyLimitClasses(value: HTMLElement, percentage: number): void {
        value.classList.toggle(CLS_ERROR, percentage > 90);
        value.classList.toggle(CLS_WARNING, percentage > 85 && percentage <= 90);
    }

    /**
     * Removes the listeners and the status DOM. Called from the editor's
     * `destroyed` channel and from `destroy()`. Safe to call more than once.
     *
     * @returns {void} Nothing.
     * @hidden
     */
    public destroy(): void {
        if (!this.parent) {
            return;
        }
        this.removeStatus();
        this.removeEventListener();
        this.parent = null;
    }
}
