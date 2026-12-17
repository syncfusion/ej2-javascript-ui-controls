/**
 * Find and Replace dialog.
 *
 * The dialog is the UI only. Searching, highlighting, navigation and
 * replacement are done by the Headless Editor `findReplaceExtension`: the
 * dialog calls its commands and reads the counter from its `findUpdate`,
 * `replace` and `findClear` events. The dialog is non-modal and floats over
 * the editor, so the highlights stay visible while it is open.
 */

import { Browser, isNullOrUndefined } from '@syncfusion/ej2-base';
import { Button } from '@syncfusion/ej2-buttons';
import { TextBox } from '@syncfusion/ej2-inputs';
import { Dialog, Tooltip } from '@syncfusion/ej2-popups';
import { EditorDialog, withEditorDialogEvents } from '../../base/renderer/editor-dialog';
import { BeforeDialogCloseEventArgs, BeforeDialogOpenEventArgs } from '../../common/interface';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { EditorKeyBindingAction } from '../../richtexteditor-ui/model/key-bindings';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import * as events from '../../common/constant';

/**
 * Root class of the dialog.
 *
 * @hidden
 */
export const CLS_FIND_REPLACE_DIALOG: string = 'e-rte-ui-find-replace-dialog';
/**
 * Class added to the dialog on touch devices.
 *
 * @hidden
 */
export const CLS_FIND_REPLACE_DEVICE: string = 'e-rte-ui-find-replace-device';
/**
 * Dialog body.
 *
 * @hidden
 */
export const CLS_FIND_REPLACE: string = 'e-rte-ui-find-replace';
/**
 * One input field.
 *
 * @hidden
 */
export const CLS_FIND_REPLACE_FIELD: string = 'e-rte-ui-find-replace-field';
/**
 * Find text box.
 *
 * @hidden
 */
export const CLS_FIND_REPLACE_FIND_INPUT: string = 'e-rte-ui-find-replace-find-input';
/**
 * Replace text box.
 *
 * @hidden
 */
export const CLS_FIND_REPLACE_REPLACE_INPUT: string = 'e-rte-ui-find-replace-replace-input';
/**
 * Counter and navigation row.
 *
 * @hidden
 */
export const CLS_FIND_REPLACE_NAV: string = 'e-rte-ui-find-replace-nav';
/**
 * Match counter.
 *
 * @hidden
 */
export const CLS_FIND_REPLACE_COUNTER: string = 'e-rte-ui-find-replace-counter';
/**
 * Previous-match button.
 *
 * @hidden
 */
export const CLS_FIND_REPLACE_PREV: string = 'e-rte-ui-find-replace-prev';
/**
 * Next-match button.
 *
 * @hidden
 */
export const CLS_FIND_REPLACE_NEXT: string = 'e-rte-ui-find-replace-next';
/**
 * Match option toggles inside the Find box.
 *
 * @hidden
 */
export const CLS_FIND_REPLACE_OPTIONS: string = 'e-rte-ui-find-replace-options';
/**
 * Match Case toggle.
 *
 * @hidden
 */
export const CLS_FIND_REPLACE_MATCH_CASE: string = 'e-rte-ui-find-replace-match-case';
/**
 * Match Whole Word toggle.
 *
 * @hidden
 */
export const CLS_FIND_REPLACE_WHOLE_WORD: string = 'e-rte-ui-find-replace-whole-word';
/**
 * Find in Selection toggle.
 *
 * @hidden
 */
export const CLS_FIND_REPLACE_IN_SELECTION: string = 'e-rte-ui-find-replace-in-selection';
/**
 * Screen-reader live region.
 *
 * @hidden
 */
export const CLS_FIND_REPLACE_LIVE: string = 'e-rte-ui-find-replace-live';
/**
 * Footer Find button.
 *
 * @hidden
 */
export const CLS_FIND_REPLACE_FIND_BTN: string = 'e-rte-ui-find-replace-find-btn';
/**
 * Footer Replace button.
 *
 * @hidden
 */
export const CLS_FIND_REPLACE_REPLACE_BTN: string = 'e-rte-ui-find-replace-replace-btn';
/**
 * Footer Replace All button.
 *
 * @hidden
 */
export const CLS_FIND_REPLACE_REPLACE_ALL_BTN: string = 'e-rte-ui-find-replace-replace-all-btn';

/** Dialog width on a desktop. */
const DIALOG_WIDTH: number = 360;

/** Space between the dialog and the edges of the edit area. */
const DIALOG_GAP: number = 12;

/** Editor width below which the dialog spans the editor. */
const NARROW_EDITOR_WIDTH: number = 480;

/** Longest selection copied into the Find box when the dialog opens. */
const PREFILL_MAX_LENGTH: number = 200;

/**
 * The Headless Editor commands the dialog calls. Each returns `true` when it ran.
 *
 * @hidden
 */
export interface FindReplaceCommands {
    find(payload: { term: string; matchCase: boolean; wholeWord: boolean; searchInSelection: boolean }): boolean;
    findNext(): boolean;
    findPrevious(): boolean;
    replace(text: string): boolean;
    replaceAll(text: string): boolean;
    clearSearch(): boolean;
    setMatchCase(value: boolean): boolean;
    setWholeWord(value: boolean): boolean;
    setSearchInSelection(value: boolean): boolean;
    setSelection(range: { from: number; to: number }): boolean;
}

/**
 * The part of the Headless Editor the dialog uses.
 *
 * @hidden
 */
export interface FindReplaceHost {
    commands: FindReplaceCommands;
    getSelection(): { from: number; to: number; empty: boolean };
    on(eventName: string, handler: (payload: Object) => void): void;
    off(eventName: string, handler: (payload: Object) => void): void;
}

/**
 * `findUpdate` payload of the Headless Editor extension.
 *
 * @hidden
 */
export interface FindUpdatePayload {
    searchText: string;
    totalMatches: number;
    activeMatchIndex: number;
    activeMatch?: { from: number; to: number } | null;
    valid: boolean;
}

/**
 * `replace` payload of the Headless Editor extension.
 *
 * @hidden
 */
export interface ReplacePayload {
    replacementText: string;
    replacedCount: number;
    replaceAll: boolean;
}

/** What the next `findUpdate` should announce. */
type Announcement = 'none' | 'find' | 'navigate' | 'replace' | 'replaceAll';

/** Search that produced the current highlights. */
interface ActiveSearch {
    term: string;
    matchCase: boolean;
    wholeWord: boolean;
    inSelection: boolean;
}

/** Find and Replace module of each editor. */
const modules: WeakMap<RichTextEditorUI, FindReplaceModule> = new WeakMap<RichTextEditorUI, FindReplaceModule>();

/**
 * Returns the Find and Replace module of an editor.
 *
 * @param {RichTextEditorUI} editor - Editor.
 * @returns {FindReplaceModule | null} Module, or null when `findReplaceExtension` is not loaded.
 * @hidden
 */
export function getFindReplaceModule(editor: RichTextEditorUI): FindReplaceModule | null {
    return modules.get(editor) || null;
}

/**
 * Find and Replace dialog of one editor.
 *
 * @hidden
 */
export class FindReplaceModule {
    /** Whether the dialog is open. */
    public isOpen: boolean = false;

    private parent: RichTextEditorUI;
    private host: FindReplaceHost | null = null;
    private dialog: Dialog | null = null;
    private findBox: TextBox | null = null;
    private replaceBox: TextBox | null = null;
    private findInput: HTMLInputElement | null = null;
    private replaceInput: HTMLInputElement | null = null;
    private counter: HTMLElement | null = null;
    private liveRegion: HTMLElement | null = null;
    private prevButton: Button | null = null;
    private nextButton: Button | null = null;
    private navTooltip: Tooltip | null = null;
    private matchCaseButton: Button | null = null;
    private wholeWordButton: Button | null = null;
    private inSelectionButton: Button | null = null;
    private inSelection: boolean = false;
    /** Editor selection the search is limited to, read when the dialog opens. */
    private scope: { from: number; to: number } | null = null;
    /** Range of the active match, so it is not mistaken for a new user selection. */
    private activeRange: { from: number; to: number } | null = null;
    private matchCase: boolean = false;
    private wholeWord: boolean = false;
    private active: ActiveSearch | null = null;
    private stale: boolean = false;
    private totalMatches: number = 0;
    private busy: boolean = false;
    private announcement: Announcement = 'none';
    private restoreFocus: boolean = true;
    private editorDialog: EditorDialog | null = null;
    private isDestroyed: boolean = false;

    constructor(parent: RichTextEditorUI) {
        const previous: FindReplaceModule | null = getFindReplaceModule(parent);
        if (previous) {
            previous.destroy();
        }
        this.parent = parent;
        modules.set(parent, this);
        this.host = this.readHost();
        this.addEventListener();
    }

    /**
     * Opens the dialog and focuses the Find box. When the dialog is already
     * open, the Find box is focused and its text selected.
     *
     * @returns {void}
     */
    public show(): void {
        if (this.isDestroyed || this.parent.enabled === false || this.isSourceViewOpen()) {
            return;
        }
        const prefill: string = this.readSelectedText();
        this.captureScope();
        if (!this.dialog) {
            this.render();
        }
        if (prefill && prefill !== this.findInput.value) {
            this.setFindValue(prefill);
        }
        this.updateButtons();
        if (!this.isOpen) {
            this.dialog.enableRtl = this.parent.enableRtl;
            this.dialog.dataBind();
            this.updateLayout();
            // `beforeDialogOpen` sets `isOpen`; an app can cancel it.
            this.editorDialog.show();
        }
        if (this.isOpen) {
            this.focusFindBox();
        }
    }

    /**
     * Clears the search and closes the dialog. Focus returns to the editor,
     * where the selection stays on the last active match.
     *
     * @param {boolean} restoreFocus - Whether to focus the editor. Defaults to `true`.
     * @returns {void}
     */
    public hide(restoreFocus: boolean = true): void {
        if (!this.isOpen) {
            return;
        }
        this.restoreFocus = restoreFocus;
        this.editorDialog.hide();
    }

    /**
     * `beforeDialogOpen` of the editor dialog, after the editor event. Marks
     * the dialog open unless the app cancelled the open.
     *
     * @param {BeforeDialogOpenEventArgs} args - Event args.
     * @returns {void}
     */
    private onBeforeDialogOpen(args: BeforeDialogOpenEventArgs): void {
        if (!args.cancel) {
            this.isOpen = true;
        }
    }

    /**
     * `beforeDialogClose` of the editor dialog, after the editor event. Every
     * close (`hide()`, Esc, the close icon) passes here: it clears the search
     * unless the app cancelled the close.
     *
     * @param {BeforeDialogCloseEventArgs} args - Event args.
     * @returns {void}
     */
    private onBeforeDialogClose(args: BeforeDialogCloseEventArgs): void {
        if (args.cancel) {
            this.restoreFocus = true;
            return;
        }
        this.isOpen = false;
        this.clearSearch();
    }

    /**
     * `close` of the editor dialog: returns focus to the editor, where the
     * selection stays on the last active match.
     *
     * @returns {void}
     */
    private onDialogClosed(): void {
        if (this.restoreFocus && !this.isDestroyed) {
            this.parent.focusIn();
        }
        this.restoreFocus = true;
    }

    /**
     * Runs a new search with the Find text and the current options.
     *
     * @returns {boolean} `true` when the search ran.
     */
    public find(): boolean {
        const term: string = this.findInput ? this.findInput.value : '';
        if (!this.host || !term) {
            return false;
        }
        this.announcement = 'find';
        this.active = {
            term: term, matchCase: this.matchCase, wholeWord: this.wholeWord, inSelection: this.inSelection
        };
        this.selectScope();
        this.stale = false;
        const ran: boolean = this.run((commands: FindReplaceCommands): boolean =>
            commands.find({
                term: term, matchCase: this.matchCase, wholeWord: this.wholeWord, searchInSelection: this.inSelection
            }));
        if (!ran) {
            this.active = null;
        }
        return ran;
    }

    /**
     * Moves to the next match. Runs a new search first when the Find text or
     * the options changed since the last one.
     *
     * @returns {boolean} `true` when the active match moved.
     */
    public findNext(): boolean {
        if (!this.isSearchCurrent()) {
            return this.find();
        }
        this.announcement = 'navigate';
        return this.run((commands: FindReplaceCommands): boolean => commands.findNext());
    }

    /**
     * Moves to the previous match. Runs a new search first when the Find text
     * or the options changed since the last one.
     *
     * @returns {boolean} `true` when the active match moved.
     */
    public findPrevious(): boolean {
        if (!this.isSearchCurrent()) {
            return this.find();
        }
        this.announcement = 'navigate';
        return this.run((commands: FindReplaceCommands): boolean => commands.findPrevious());
    }

    /**
     * Replaces the active match and moves to the next one. When no current
     * search exists, the first click searches and selects the first match.
     *
     * @returns {boolean} `true` when a match was replaced.
     */
    public replace(): boolean {
        if (this.isReadOnly()) {
            return false;
        }
        if (!this.isSearchCurrent()) {
            this.find();
            return false;
        }
        const text: string = this.replaceInput.value;
        this.announcement = 'replace';
        return this.run((commands: FindReplaceCommands): boolean => commands.replace(text));
    }

    /**
     * Replaces every match in one undo step.
     *
     * @returns {boolean} `true` when at least one match was replaced.
     */
    public replaceAll(): boolean {
        if (this.isReadOnly()) {
            return false;
        }
        if (!this.isSearchCurrent() && !this.find()) {
            return false;
        }
        if (this.totalMatches === 0) {
            return false;
        }
        const text: string = this.replaceInput.value;
        this.announcement = 'replaceAll';
        return this.run((commands: FindReplaceCommands): boolean => commands.replaceAll(text));
    }

    /**
     * Sets case-sensitive matching. An active search runs again.
     *
     * @param {boolean} value - Whether letter case must match.
     * @returns {void}
     */
    public setMatchCase(value: boolean): void {
        const current: boolean = this.isSearchCurrent();
        this.matchCase = value;
        this.updateToggle(this.matchCaseButton, value);
        this.applyOption(current, (commands: FindReplaceCommands): boolean => commands.setMatchCase(value));
    }

    /**
     * Sets whole-word matching. An active search runs again.
     *
     * @param {boolean} value - Whether a match must be a whole word.
     * @returns {void}
     */
    public setWholeWord(value: boolean): void {
        const current: boolean = this.isSearchCurrent();
        this.wholeWord = value;
        this.updateToggle(this.wholeWordButton, value);
        this.applyOption(current, (commands: FindReplaceCommands): boolean => commands.setWholeWord(value));
    }

    /**
     * Limits the search to the text that was selected in the editor when the
     * dialog opened. With no selection the whole document is searched. An
     * active search runs again.
     *
     * @param {boolean} value - Whether to search only the selection.
     * @returns {void}
     */
    public setSearchInSelection(value: boolean): void {
        const current: boolean = this.isSearchCurrent();
        this.inSelection = value;
        this.updateToggle(this.inSelectionButton, value);
        if (current && value) {
            // The editor selection is the active match now; put the scope back first.
            this.selectScope();
        }
        this.applyOption(current, (commands: FindReplaceCommands): boolean => commands.setSearchInSelection(value));
    }

    /**
     * Returns the dialog root element, or null before the first open.
     *
     * @returns {HTMLElement | null} Dialog element.
     */
    public getDialogElement(): HTMLElement | null {
        return this.dialog ? this.dialog.element : null;
    }

    /**
     * Removes the listeners, the dialog and its controls.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.isDestroyed = true;
        if (this.isOpen && this.host) {
            this.run((commands: FindReplaceCommands): boolean => commands.clearSearch());
        }
        this.isOpen = false;
        this.removeEventListener();
        this.destroyControls();
        if (modules.get(this.parent) === this) {
            modules.delete(this.parent);
        }
        this.host = null;
    }

    private readHost(): FindReplaceHost | null {
        const core: { editor?: unknown } = this.parent.baseEditorCore as unknown as { editor?: unknown };
        return core && core.editor ? core.editor as FindReplaceHost : null;
    }

    private addEventListener(): void {
        this.parent.on(events.findReplaceOpen, this.onOpenRequest, this);
        this.parent.on(events.editorKeydown, this.onEditorKeydown, this);
        this.parent.on(events.modelChanged, this.onModelChanged, this);
        this.parent.on(events.sourceCodeStateChanged, this.onSourceCodeStateChanged, this);
        this.parent.on(events.windowResize, this.onWindowResize, this);
        this.parent.on(events.fullScreenStateChanged, this.onWindowResize, this);
        this.parent.on(events.destroy, this.destroy, this);
        if (this.host) {
            this.host.on('findUpdate', this.onFindUpdate);
            this.host.on('replace', this.onReplace);
            this.host.on('findClear', this.onFindClear);
            this.host.on('documentChanged', this.onDocumentChanged);
        }
    }

    private removeEventListener(): void {
        this.parent.off(events.findReplaceOpen, this.onOpenRequest);
        this.parent.off(events.editorKeydown, this.onEditorKeydown);
        this.parent.off(events.modelChanged, this.onModelChanged);
        this.parent.off(events.sourceCodeStateChanged, this.onSourceCodeStateChanged);
        this.parent.off(events.windowResize, this.onWindowResize);
        this.parent.off(events.fullScreenStateChanged, this.onWindowResize);
        this.parent.off(events.destroy, this.destroy);
        if (this.host) {
            this.host.off('findUpdate', this.onFindUpdate);
            this.host.off('replace', this.onReplace);
            this.host.off('findClear', this.onFindClear);
            this.host.off('documentChanged', this.onDocumentChanged);
        }
    }

    private onOpenRequest(): void {
        this.show();
    }

    /**
     * Opens the dialog on the `find` or `replace` key binding (`Ctrl+F` and
     * `Ctrl+H` by default) and stops the browser's own find.
     *
     * @param {Object} args - Forwarded keydown.
     * @param {KeyboardEvent} args.originalEvent - Native keydown.
     * @returns {void}
     */
    private onEditorKeydown(args: { originalEvent?: KeyboardEvent }): void {
        const event: KeyboardEvent = args ? args.originalEvent : null;
        if (!event || !this.matchesOpenBinding(event)) {
            return;
        }
        event.preventDefault();
        this.show();
    }

    private onModelChanged(e: { newProp?: { readOnly?: boolean; enabled?: boolean } }): void {
        const changed: { readOnly?: boolean; enabled?: boolean } = e && e.newProp ? e.newProp : {};
        if (changed.enabled === false) {
            this.hide(false);
        }
        if (!isNullOrUndefined(changed.readOnly) || !isNullOrUndefined(changed.enabled)) {
            this.updateButtons();
        }
    }

    private onWindowResize(): void {
        if (this.isOpen) {
            this.updateLayout();
        }
    }

    /**
     * Places the dialog at the top right corner of the edit area (top left in
     * RTL), below the toolbar so it never covers it. On a touch device or a
     * narrow editor it spans the edit area instead.
     *
     * @returns {void}
     */
    private updateLayout(): void {
        const host: HTMLElement = this.parent.element;
        const editArea: HTMLElement = (host.querySelector('.e-rte-ui-content-container') ||
            this.parent.inputElement) as HTMLElement;
        const hostRect: ClientRect = host.getBoundingClientRect();
        const editRect: ClientRect = editArea ? editArea.getBoundingClientRect() : hostRect;
        const top: number = Math.max(0, editRect.top - hostRect.top) + DIALOG_GAP;
        const narrow: boolean = Browser.isDevice || host.offsetWidth < NARROW_EDITOR_WIDTH;
        let left: number | string = 'center';
        if (!narrow) {
            const fromLeft: number = editRect.left - hostRect.left + DIALOG_GAP;
            const fromRight: number = editRect.right - hostRect.left - DIALOG_WIDTH - DIALOG_GAP;
            left = this.parent.enableRtl ? fromLeft : Math.max(fromLeft, fromRight);
        }
        this.dialog.width = narrow ? '100%' : DIALOG_WIDTH + 'px';
        this.dialog.position = { X: left, Y: top };
        this.dialog.dataBind();
        this.dialog.refreshPosition();
    }

    private onSourceCodeStateChanged(args: { open?: boolean }): void {
        if (args && args.open) {
            this.hide(false);
        }
    }

    /**
     * Applies a `findUpdate` result of the Headless Editor.
     *
     * @param {Object} payload - `findUpdate` payload.
     * @returns {void}
     */
    private onFindUpdate: (payload: Object) => void = (payload: Object): void => {
        const update: FindUpdatePayload = payload as FindUpdatePayload;
        this.totalMatches = update.totalMatches;
        this.activeRange = update.activeMatch ? { from: update.activeMatch.from, to: update.activeMatch.to } : null;
        this.renderCounter(update.totalMatches, update.activeMatchIndex);
        this.updateButtons();
        const announcement: Announcement = this.announcement;
        this.announcement = 'none';
        if (announcement === 'find') {
            this.announce(this.matchesFoundText(update.totalMatches));
        } else if (announcement === 'navigate' || announcement === 'replace') {
            this.announce(update.totalMatches > 0
                ? this.format('findReplaceMatchPosition', update.activeMatchIndex + 1, update.totalMatches)
                : this.getText('findReplaceNoMatches'));
        }
    };

    /**
     * Applies a `replace` result of the Headless Editor.
     *
     * @param {Object} payload - `replace` payload.
     * @returns {void}
     */
    private onReplace: (payload: Object) => void = (payload: Object): void => {
        const args: ReplacePayload = payload as ReplacePayload;
        if (args.replaceAll) {
            this.announcement = 'none';
            this.announce(args.replacedCount === 1
                ? this.getText('findReplaceReplacedOne')
                : this.format('findReplaceReplaced', args.replacedCount));
        }
    };

    /**
     * Resets the counter when the Headless Editor clears the search.
     *
     * @returns {void}
     */
    private onFindClear: () => void = (): void => {
        this.active = null;
        this.totalMatches = 0;
        this.renderCounter(0, -1);
        this.updateButtons();
    };

    /**
     * An edit made outside the dialog can move or remove matches. The next
     * Enter or Find runs a new search instead of moving through old results.
     *
     * @returns {void}
     */
    private onDocumentChanged: () => void = (): void => {
        if (!this.busy && this.active) {
            this.stale = true;
        }
    };

    private render(): void {
        const id: string = this.parent.element.id + '_find_replace';
        const content: HTMLElement = this.renderContent(id);
        const device: boolean = Browser.isDevice;
        // EditorDialog gives the editor's beforeDialogOpen / beforeDialogClose
        // events and dialogSettings z-index. Find and Replace stays open while
        // the user edits, keeps the selection on the active match and reuses
        // one instance, so the three EditorDialog defaults are turned off.
        this.editorDialog = new EditorDialog(this.parent, id, this.parent.element, withEditorDialogEvents(this.parent, {
            header: this.getText('findReplace'),
            content: content,
            width: DIALOG_WIDTH + 'px',
            isModal: false,
            allowDragging: !device,
            position: { X: 'right', Y: 0 },
            cssClass: CLS_FIND_REPLACE_DIALOG + (device ? ' ' + CLS_FIND_REPLACE_DEVICE : ''),
            animationSettings: { effect: 'None' },
            source: 'FindReplace',
            closeOnOutsideClick: false,
            restoreSelection: false,
            destroyOnClose: false,
            buttons: [
                {
                    buttonModel: { content: this.getText('findReplaceReplaceAll'), cssClass: 'e-flat ' + CLS_FIND_REPLACE_REPLACE_ALL_BTN },
                    click: (): void => { this.replaceAll(); }
                },
                {
                    buttonModel: { content: this.getText('findReplaceReplace'), cssClass: 'e-flat ' + CLS_FIND_REPLACE_REPLACE_BTN },
                    click: (): void => { this.replace(); }
                },
                {
                    buttonModel: { content: this.getText('findReplaceFind'), cssClass: CLS_FIND_REPLACE_FIND_BTN, isPrimary: true },
                    click: (): void => { this.find(); }
                }
            ],
            beforeDialogOpen: (args: BeforeDialogOpenEventArgs): void => { this.onBeforeDialogOpen(args); },
            beforeDialogClose: (args: BeforeDialogCloseEventArgs): void => { this.onBeforeDialogClose(args); },
            close: (): void => { this.onDialogClosed(); }
        }));
        this.dialog = this.editorDialog.dialog;
        this.dialog.element.setAttribute('aria-label', this.getText('findReplace'));
        // Capture phase: the dialog's own Enter handler clicks the primary (Find)
        // button, which would restart the search on every Enter.
        this.dialog.element.addEventListener('keydown', this.onDialogKeydown, true);
    }

    private renderContent(id: string): HTMLElement {
        const content: HTMLElement = this.parent.createElement('div', { className: CLS_FIND_REPLACE });

        const findField: HTMLElement = this.renderField(id + '_find', 'findReplaceFindLabel');
        this.findInput = findField.querySelector('input');
        content.appendChild(findField);
        this.findBox = new TextBox({
            placeholder: this.getText('findReplaceFindPlaceholder'),
            cssClass: CLS_FIND_REPLACE_FIND_INPUT,
            enableRtl: this.parent.enableRtl
        });
        this.findBox.appendTo(this.findInput);
        this.findInput.addEventListener('input', this.onFindInput);

        // Match Case and Match Whole Word sit inside the Find box as toggles.
        const options: HTMLElement = this.parent.createElement('span', {
            className: CLS_FIND_REPLACE_OPTIONS, attrs: { role: 'group' }
        });
        this.findInput.parentElement.appendChild(options);
        this.matchCaseButton = this.renderToggle(options, CLS_FIND_REPLACE_MATCH_CASE, 'Aa', 'findReplaceMatchCase',
                                                 this.matchCase, this.onMatchCaseClick);
        this.wholeWordButton = this.renderToggle(options, CLS_FIND_REPLACE_WHOLE_WORD, 'ab', 'findReplaceWholeWord',
                                                 this.wholeWord, this.onWholeWordClick);
        this.inSelectionButton = this.renderToggle(options, CLS_FIND_REPLACE_IN_SELECTION, '', 'findReplaceInSelection',
                                                   this.inSelection, this.onInSelectionClick, 'e-icons e-align-left');

        const nav: HTMLElement = this.parent.createElement('div', { className: CLS_FIND_REPLACE_NAV });
        this.counter = this.parent.createElement('span', { className: CLS_FIND_REPLACE_COUNTER });
        nav.appendChild(this.counter);
        const prevLabel: string = this.getText('findReplacePrevious') + ' (Shift+Enter)';
        const nextLabel: string = this.getText('findReplaceNext') + ' (Enter)';
        const prev: HTMLButtonElement = this.parent.createElement('button', {
            className: CLS_FIND_REPLACE_PREV,
            attrs: { type: 'button', 'aria-label': prevLabel, 'aria-keyshortcuts': 'Shift+Enter', title: prevLabel }
        }) as HTMLButtonElement;
        const next: HTMLButtonElement = this.parent.createElement('button', {
            className: CLS_FIND_REPLACE_NEXT,
            attrs: { type: 'button', 'aria-label': nextLabel, 'aria-keyshortcuts': 'Enter', title: nextLabel }
        }) as HTMLButtonElement;
        nav.appendChild(prev);
        nav.appendChild(next);
        content.appendChild(nav);
        this.prevButton = new Button({ iconCss: 'e-icons e-chevron-up', cssClass: 'e-flat e-round' });
        this.prevButton.appendTo(prev);
        this.nextButton = new Button({ iconCss: 'e-icons e-chevron-down', cssClass: 'e-flat e-round' });
        this.nextButton.appendTo(next);
        this.navTooltip = new Tooltip({
            target: 'button[title]',
            showTipPointer: true,
            openDelay: 400,
            opensOn: 'Hover',
            position: 'BottomCenter',
            windowCollision: true,
            enableRtl: this.parent.enableRtl,
            cssClass: this.parent.getCssClass()
        });
        this.navTooltip.appendTo(nav);
        prev.addEventListener('click', this.onPreviousClick);
        next.addEventListener('click', this.onNextClick);

        const replaceField: HTMLElement = this.renderField(id + '_replace', 'findReplaceReplaceLabel');
        this.replaceInput = replaceField.querySelector('input');
        content.appendChild(replaceField);
        this.replaceBox = new TextBox({
            placeholder: this.getText('findReplaceReplacePlaceholder'),
            cssClass: CLS_FIND_REPLACE_REPLACE_INPUT,
            enableRtl: this.parent.enableRtl
        });
        this.replaceBox.appendTo(this.replaceInput);

        this.liveRegion = this.parent.createElement('div', {
            className: CLS_FIND_REPLACE_LIVE,
            attrs: { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' }
        });
        content.appendChild(this.liveRegion);
        return content;
    }

    /**
     * Renders an input without a visible label. The label text is the accessible name.
     *
     * @param {string} inputId - Input id.
     * @param {string} labelKey - Locale key of the accessible name.
     * @returns {HTMLElement} Field element.
     */
    private renderField(inputId: string, labelKey: string): HTMLElement {
        const field: HTMLElement = this.parent.createElement('div', { className: CLS_FIND_REPLACE_FIELD });
        const input: HTMLElement = this.parent.createElement('input', {
            id: inputId,
            attrs: { type: 'text', autocomplete: 'off', spellcheck: 'false', 'aria-label': this.getText(labelKey) }
        });
        field.appendChild(input);
        return field;
    }

    /**
     * Renders a match option toggle button.
     *
     * @param {HTMLElement} host - Element that receives the button.
     * @param {string} cssClass - Toggle class.
     * @param {string} text - Visible glyph text.
     * @param {string} labelKey - Locale key of the accessible name and tooltip.
     * @param {boolean} pressed - Initial state.
     * @param {Function} onClick - Click handler.
     * @param {string} [iconCss] - Icon classes shown instead of the text.
     * @returns {Button} Toggle button.
     */
    private renderToggle(host: HTMLElement, cssClass: string, text: string, labelKey: string, pressed: boolean,
                         onClick: () => void, iconCss?: string): Button {
        const label: string = this.getText(labelKey);
        const element: HTMLButtonElement = this.parent.createElement('button', {
            className: cssClass, attrs: { type: 'button', 'aria-label': label, title: label }
        }) as HTMLButtonElement;
        host.appendChild(element);
        const button: Button = iconCss
            ? new Button({ iconCss: iconCss, cssClass: 'e-flat e-small' })
            : new Button({ content: text, cssClass: 'e-flat e-small' });
        button.appendTo(element);
        element.addEventListener('click', onClick);
        this.updateToggle(button, pressed);
        return button;
    }

    private updateToggle(button: Button | null, pressed: boolean): void {
        if (!button) {
            return;
        }
        button.element.classList.toggle('e-active', pressed);
        button.element.setAttribute('aria-pressed', String(pressed));
    }

    /**
     * Toggles the Match Case option.
     *
     * @returns {void}
     */
    private onMatchCaseClick: () => void = (): void => {
        this.setMatchCase(!this.matchCase);
    };

    /**
     * Toggles the Match Whole Word option.
     *
     * @returns {void}
     */
    private onWholeWordClick: () => void = (): void => {
        this.setWholeWord(!this.wholeWord);
    };

    /**
     * Toggles the Find in Selection option.
     *
     * @returns {void}
     */
    private onInSelectionClick: () => void = (): void => {
        this.setSearchInSelection(!this.inSelection);
    };

    /**
     * Remembers the editor selection as the search scope. A selection equal
     * to the active match was made by the search, not by the user, so it is ignored.
     *
     * @returns {void}
     */
    private captureScope(): void {
        if (!this.host) {
            return;
        }
        const selection: { from: number; to: number; empty: boolean } = this.host.getSelection();
        const isMatch: boolean = !!this.activeRange && this.activeRange.from === selection.from &&
            this.activeRange.to === selection.to;
        if (!selection.empty && !isMatch) {
            this.scope = { from: selection.from, to: selection.to };
        } else if (selection.empty) {
            this.scope = null;
        }
    }

    /**
     * Selects the scope in the editor before an in-selection search, because
     * the extension reads the scope from the editor selection.
     *
     * @returns {void}
     */
    private selectScope(): void {
        if (this.inSelection && this.scope && this.host) {
            const scope: { from: number; to: number } = this.scope;
            this.run((commands: FindReplaceCommands): boolean => commands.setSelection(scope));
        }
    }

    /**
     * Moves to the previous match.
     *
     * @returns {void}
     */
    private onPreviousClick: () => void = (): void => {
        this.findPrevious();
    };

    /**
     * Moves to the next match.
     *
     * @returns {void}
     */
    private onNextClick: () => void = (): void => {
        this.findNext();
    };

    /**
     * Searching runs only on Enter or the Find button. Editing the Find text
     * after a search clears the old highlights and waits for the next search.
     *
     * @returns {void}
     */
    private onFindInput: () => void = (): void => {
        if (this.active && this.findInput.value !== this.active.term) {
            this.clearSearch();
            this.renderCounter(0, -1);
        } else if (!this.findInput.value) {
            this.renderCounter(0, -1);
        }
        this.updateButtons();
    };

    /**
     * Handles keyboard shortcuts inside the dialog.
     *
     * @param {KeyboardEvent} event - Keydown event.
     * @returns {void}
     */
    private onDialogKeydown: (event: KeyboardEvent) => void = (event: KeyboardEvent): void => {
        const target: EventTarget = event.target;
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            this.hide();
            return;
        }
        if (this.matchesOpenBinding(event)) {
            event.preventDefault();
            this.focusFindBox();
            return;
        }
        if (event.altKey && !event.ctrlKey && !event.metaKey) {
            const key: string = (event.key || '').toLowerCase();
            if (key === 'c' || key === 'w' || key === 'l') {
                event.preventDefault();
                if (key === 'c') {
                    this.setMatchCase(!this.matchCase);
                } else if (key === 'w') {
                    this.setWholeWord(!this.wholeWord);
                } else {
                    this.setSearchInSelection(!this.inSelection);
                }
                return;
            }
        }
        if (event.key !== 'Enter') {
            return;
        }
        if (target === this.findInput) {
            event.preventDefault();
            event.stopPropagation();
            if (event.shiftKey) {
                this.findPrevious();
            } else {
                this.findNext();
            }
        } else if (target === this.replaceInput) {
            event.preventDefault();
            event.stopPropagation();
            this.replace();
        }
    };

    /**
     * Runs a command and keeps focus in the dialog.
     *
     * @param {Function} command - Calls one Headless Editor command.
     * @returns {boolean} The command result.
     */
    private run(command: (commands: FindReplaceCommands) => boolean): boolean {
        const focused: Element = document.activeElement;
        this.busy = true;
        let result: boolean = false;
        try {
            result = command(this.host.commands) === true;
        } finally {
            this.busy = false;
        }
        if (this.isOpen && focused && this.dialog && this.dialog.element.contains(focused) &&
            document.activeElement !== focused) {
            (focused as HTMLElement).focus();
        }
        return result;
    }

    /**
     * Sends a changed option to the extension, which runs an active search again.
     *
     * @param {boolean} current - Whether the search was current before the option changed.
     * @param {Function} command - Calls the option command.
     * @returns {void}
     */
    private applyOption(current: boolean, command: (commands: FindReplaceCommands) => boolean): void {
        if (!this.host) {
            return;
        }
        if (current) {
            this.announcement = 'find';
            this.active.matchCase = this.matchCase;
            this.active.wholeWord = this.wholeWord;
            this.active.inSelection = this.inSelection;
        }
        this.run(command);
        this.announcement = 'none';
    }

    private clearSearch(): void {
        this.active = null;
        this.stale = false;
        this.totalMatches = 0;
        if (this.host) {
            this.run((commands: FindReplaceCommands): boolean => commands.clearSearch());
        }
    }

    /**
     * Whether the highlights come from the current Find text and options and
     * the document has not been edited since.
     *
     * @returns {boolean} Whether Next, Previous and Replace can use the current results.
     */
    private isSearchCurrent(): boolean {
        return !!this.active && !this.stale && !!this.findInput &&
            this.active.term === this.findInput.value &&
            this.active.matchCase === this.matchCase &&
            this.active.wholeWord === this.wholeWord &&
            this.active.inSelection === this.inSelection;
    }

    private isReadOnly(): boolean {
        return this.parent.readOnly === true || this.parent.enabled === false;
    }

    private isSourceViewOpen(): boolean {
        const source: { isOpen?: boolean } = this.parent.sourceCodeModule as { isOpen?: boolean };
        return !!source && source.isOpen === true;
    }

    private updateButtons(): void {
        if (!this.dialog) {
            return;
        }
        const hasTerm: boolean = !!this.findInput.value;
        const readOnly: boolean = this.isReadOnly();
        const buttons: Button[] = this.editorDialog.getButtons() as Button[];
        const canNavigate: boolean = hasTerm && this.totalMatches > 0;
        // Footer order: Replace all, Replace, Find.
        this.setDisabled(buttons[0], readOnly || !hasTerm);
        this.setDisabled(buttons[1], readOnly || !hasTerm);
        this.setDisabled(buttons[2], !hasTerm);
        this.setDisabled(this.prevButton, !canNavigate);
        this.setDisabled(this.nextButton, !canNavigate);
        this.replaceBox.enabled = !readOnly;
        this.replaceBox.dataBind();
    }

    private setDisabled(button: Button, disabled: boolean): void {
        button.disabled = disabled;
        button.dataBind();
    }

    private renderCounter(total: number, activeIndex: number): void {
        if (!this.counter) {
            return;
        }
        if (total > 0) {
            this.counter.textContent = this.format('findReplaceCounter', activeIndex + 1, total);
        } else {
            this.counter.textContent = this.findInput.value ? this.getText('findReplaceNoResults') : '';
        }
    }

    private announce(message: string): void {
        this.liveRegion.textContent = message;
    }

    private matchesFoundText(total: number): string {
        if (total === 0) {
            return this.getText('findReplaceNoMatches');
        }
        return total === 1 ? this.getText('findReplaceOneMatchFound') : this.format('findReplaceMatchesFound', total);
    }

    private setFindValue(value: string): void {
        this.findBox.value = value;
        this.findBox.dataBind();
        this.onFindInput();
    }

    private focusFindBox(): void {
        this.findInput.focus();
        this.findInput.select();
    }

    /**
     * Returns the selected editor text when it fits on one line.
     *
     * @returns {string} Text to put in the Find box, or an empty string.
     */
    private readSelectedText(): string {
        const input: HTMLElement = this.parent.inputElement as HTMLElement;
        const selection: Selection = input ? input.ownerDocument.getSelection() : null;
        if (!selection || selection.rangeCount === 0 || selection.isCollapsed || !input.contains(selection.anchorNode)) {
            return '';
        }
        const text: string = selection.toString();
        return text.length <= PREFILL_MAX_LENGTH && !/[\r\n]/.test(text) ? text : '';
    }

    private matchesOpenBinding(event: KeyboardEvent): boolean {
        return this.matchesBinding('find', event) || this.matchesBinding('replace', event);
    }

    /**
     * Checks a key press against a resolved key binding. `ctrl` also accepts
     * the Command key, so `Ctrl+F` is `Cmd+F` on macOS.
     *
     * @param {EditorKeyBindingAction} action - Key binding action.
     * @param {KeyboardEvent} event - Key press.
     * @returns {boolean} Whether the key press matches.
     */
    private matchesBinding(action: EditorKeyBindingAction, event: KeyboardEvent): boolean {
        const binding: string | undefined = KeyBindingRegistry.getResolvedKeyBinding(this.parent, action);
        if (!binding) {
            return false;
        }
        const tokens: string[] = binding.toLowerCase().split('+');
        const key: string = tokens.pop();
        if (key !== (event.key || '').toLowerCase()) {
            return false;
        }
        const wantsCommand: boolean = tokens.indexOf('ctrl') !== -1 || tokens.indexOf('meta') !== -1;
        const hasCommand: boolean = event.ctrlKey || event.metaKey;
        return wantsCommand === hasCommand &&
            event.altKey === (tokens.indexOf('alt') !== -1) &&
            event.shiftKey === (tokens.indexOf('shift') !== -1);
    }

    private getText(key: string): string {
        return this.parent.localeObj.getConstant(key);
    }

    private format(key: string, ...values: number[]): string {
        let text: string = this.getText(key);
        for (let i: number = 0; i < values.length; i++) {
            text = text.replace('{' + i + '}', String(values[parseInt(i.toString(), 10)]));
        }
        return text;
    }

    private destroyControls(): void {
        if (this.findInput) {
            this.findInput.removeEventListener('input', this.onFindInput);
        }
        if (this.prevButton) {
            this.prevButton.element.removeEventListener('click', this.onPreviousClick);
            this.nextButton.element.removeEventListener('click', this.onNextClick);
            this.matchCaseButton.element.removeEventListener('click', this.onMatchCaseClick);
            this.wholeWordButton.element.removeEventListener('click', this.onWholeWordClick);
            this.inSelectionButton.element.removeEventListener('click', this.onInSelectionClick);
        }
        if (this.navTooltip) {
            this.navTooltip.destroy();
            this.navTooltip = null;
        }
        if (this.dialog) {
            this.dialog.element.removeEventListener('keydown', this.onDialogKeydown, true);
            const controls: { destroy(): void }[] = [
                this.findBox, this.replaceBox, this.prevButton, this.nextButton, this.matchCaseButton, this.wholeWordButton,
                this.inSelectionButton
            ];
            for (let i: number = 0; i < controls.length; i++) {
                controls[parseInt(i.toString(), 10)].destroy();
            }
            this.editorDialog.destroy();
        }
        this.editorDialog = null;
        this.dialog = null;
        this.findBox = null;
        this.replaceBox = null;
        this.prevButton = null;
        this.nextButton = null;
        this.matchCaseButton = null;
        this.wholeWordButton = null;
        this.inSelectionButton = null;
        this.findInput = null;
        this.replaceInput = null;
        this.counter = null;
        this.liveRegion = null;
    }
}
