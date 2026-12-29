import { L10n } from '@syncfusion/ej2-base';
import { EmojiPicker, EmojiSelectEventArgs, EmojiSearch, emojiPickerLocale } from '@syncfusion/ej2-emoji-picker';
import { HeadlessEditor } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { EmojiItemModel, EmojiItemSelectEventArgs } from '../../richtexteditor-ui/interface';
import { RichTextEditorUIModel } from '../../richtexteditor-ui/richtexteditor-ui-model';
import { CLS_EDITOR_ELEMENTS } from '../../base/classes';
import { acquireEditorPopup, releaseEditorPopup } from '../../base/renderer/editor-popup-owner';
import { RICH_TEXT_EDITOR_LOCALE } from '../../base/service/locale';
import * as events from '../../common/constant';
import { buildEmojiData, resolveEmojiRecent, EmojiRow } from './emoji-data-builder';
import { findEmojiColonSession, EmojiColonSession } from './emoji-colon-session';

/** Per-editor palette and colon suggestion lifecycle.
 *
 * @hidden
 */
export class EmojiModule {
    private parent: RichTextEditorUI;
    private picker: EmojiPicker;
    private host: HTMLElement;
    private anchor: HTMLElement;
    private caretAnchor: HTMLElement;
    private rows: EmojiRow[] = [];
    private recent: string[] = [];
    private savedSelection: ReturnType<RichTextEditorUI['baseEditorCore']['saveSelection']>;
    private savedDocument: string;
    private session: EmojiColonSession;
    private revision: number = 0;
    private established: boolean = false;
    private composing: boolean = false;
    private dismissed: string = '';
    private destroyed: boolean = false;
    private colonOpen: boolean = false;
    private colonGridId: string = '';
    private observer: MutationObserver;
    private search: EmojiSearch = new EmojiSearch();
    /** Handles editor input state.
     *
     * @returns {void}
     */
    private onInput: () => void = (): void => { this.establish(); this.refreshColon(); };
    /** Suspends suggestions while composing text.
     *
     * @returns {void}
     */
    private onCompositionStart: () => void = (): void => { this.composing = true; this.dismissed = ''; this.endColon(); };
    /** Restarts suggestions after composition.
     *
     * @returns {void}
     */
    private onCompositionEnd: () => void = (): void => { this.composing = false; this.onInput(); };
    /** Handles grid navigation before the editor processes editing keys.
     *
     * @param {KeyboardEvent} event - Keyboard interaction.
     * @returns {void}
     */
    private onKeydown: (event: KeyboardEvent) => void = (event: KeyboardEvent): void => {
        const keys: { [key: string]: number } = {
            ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Home: 36, End: 35, Enter: 13
        };
        if (this.colonOpen && keys[event.key]) {
            const cell: HTMLElement = this.picker.popup.element.querySelector('[role="gridcell"][tabindex="0"]');
            if (cell) {
                event.preventDefault();
                event.stopImmediatePropagation();
                this.withColonSelection((): void => {
                    cell.dispatchEvent(new KeyboardEvent('keydown', {
                        key: event.key,
                        code: event.code,
                        keyCode: keys[event.key],
                        bubbles: true,
                        cancelable: true,
                        ctrlKey: event.ctrlKey,
                        shiftKey: event.shiftKey,
                        altKey: event.altKey,
                        metaKey: event.metaKey
                    }));

                    if (this.colonOpen) {
                        const active: HTMLElement = this.picker.popup.element.querySelector('[role="gridcell"][tabindex="0"]');
                        if (active) {
                            active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                        }
                    }
                });
                return;
            }
        }
        if (event.key === 'Escape' || event.key === ' ' || event.key === 'Enter' || event.key === 'Tab') {
            if (this.session) {
                this.dismissed = this.session.from + ':' + this.session.to + ':' + this.session.text;
                if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopImmediatePropagation();
                }
            }
            this.endColon();
        }
    };
    /**
     * Prevents the editor selection from changing when interacting with the emoji popup.
     *
     * @param {MouseEvent} event - Mouse interaction event.
     * @returns {void}
     */
    private onPopupMouseDown: (event: MouseEvent) => void = (event: MouseEvent): void => {
        if (this.colonOpen) {
            event.preventDefault();
        }
    };
    /**
     * Restores the editor selection after interacting with the emoji popup.
     *
     * @returns {void}
     */
    private onPopupClick: () => void = (): void => {
        if (this.colonOpen) {
            this.withColonSelection();
        }
    };

    constructor(parent: RichTextEditorUI) {
        this.parent = parent;
        parent.on(events.initialEnd, this.render, this);
        parent.on(events.showEmojiPicker, this.open, this);
        parent.on(events.editorSelectionChange, this.onSelection, this);
        parent.on(events.modelChanged, this.onModelChanged, this);
        parent.on(events.destroy, this.destroy, this);
    }

    private get editor(): HeadlessEditor {
        return this.parent.baseEditorCore && this.parent.baseEditorCore.editor;
    }

    private label(key: string): string {
        return new L10n('richtexteditor-ui', RICH_TEXT_EDITOR_LOCALE, this.parent.locale).getConstant(key);
    }

    private editable(): boolean {
        return !this.destroyed && !this.parent.isDestroyed && this.parent.enabled !== false && !this.parent.readOnly && !!this.editor;
    }

    private render(): void {
        if (this.destroyed || this.picker) {
            return;
        }
        this.rows = buildEmojiData(this.parent.emojiSettings.items, this.label('specialCharacters'));
        const doc: Document = this.parent.element.ownerDocument;
        // The picker sets button ARIA (aria-expanded, aria-haspopup, aria-label) on its host. The host is never
        // shown or focused: the popup opens from `relateTo`.
        this.host = doc.createElement('button');
        this.host.style.display = 'none';
        this.host.id = this.parent.element.id + '_emoji_picker';
        doc.body.appendChild(this.host);
        this.picker = new EmojiPicker({
            items: this.rows,
            enableSearch: this.parent.emojiSettings.enableSearch,
            showRecent: this.parent.emojiSettings.showRecent,
            popupWidth: this.parent.emojiSettings.popupWidth,
            popupHeight: this.parent.emojiSettings.popupHeight,
            enableRtl: this.parent.enableRtl,
            locale: this.parent.locale,
            disabled: !this.editable(),
            enablePersistence: false,
            showButton: false,
            focusOnClose: false,
            select: (args: EmojiSelectEventArgs): void => {
                // RTE owns insertion, recording and closing, including cancellation.
                args.cancel = true;
                this.insert(args.item, this.colonOpen ? 'Colon' : 'Category');
            },
            close: (): void => this.onClosed()
        }, this.host as HTMLButtonElement);
        const popup: HTMLElement = this.picker.popup.element;
        popup.classList.add(CLS_EDITOR_ELEMENTS);
        popup.addEventListener('mousedown', this.onPopupMouseDown);
        popup.addEventListener('click', this.onPopupClick);
        const input: HTMLElement = this.parent.inputElement;
        input.addEventListener('input', this.onInput);
        input.addEventListener('mouseup', this.onInput);
        input.addEventListener('keyup', this.onInput);
        input.addEventListener('keydown', this.onKeydown, true);
        input.addEventListener('compositionstart', this.onCompositionStart);
        input.addEventListener('compositionend', this.onCompositionEnd);
        this.observer = new MutationObserver(() => {
            if (this.anchor && !this.anchor.isConnected) {
                this.close();
            }
        });
        this.observer.observe(this.parent.element, { childList: true, subtree: true });
    }

    private establish(): void {
        const selection: Selection = this.parent.inputElement.ownerDocument.getSelection();
        if (selection && selection.rangeCount && this.parent.inputElement.contains(selection.anchorNode) &&
            this.parent.inputElement.contains(selection.focusNode)) {
            this.established = true;
        }
    }

    private onSelection(): void {
        this.establish();
        if (!this.picker || !this.picker.isOpen() || this.colonOpen) {
            this.refreshColon();
        }
    }

    private createCaretAnchor(): HTMLElement {
        const doc: Document = this.parent.inputElement.ownerDocument;
        const selection: Selection = doc.getSelection();
        if (!selection || !selection.rangeCount ||
            !this.parent.inputElement.contains(selection.anchorNode)) {
            return null;
        }
        const range: Range = selection.getRangeAt(0);
        const rects: DOMRectList = range.getClientRects();
        let rect: DOMRect = rects.length ? rects[0] : null;
        // A collapsed selection at an element boundary may not produce client rects.
        if (!rect || (!rect.width && !rect.height)) {
            const node: Node = selection.anchorNode;
            const element: HTMLElement = node.nodeType === Node.ELEMENT_NODE ?
                node as HTMLElement : node.parentElement;
            const block: HTMLElement = element && element.closest('p, div, li, h1, h2, h3, h4, h5, h6');

            if (!block || !this.parent.inputElement.contains(block)) {
                return null;
            }
            rect = block.getBoundingClientRect();
        }
        if (!rect || (!rect.width && !rect.height)) {
            return null;
        }
        const anchor: HTMLElement = doc.createElement('span');
        anchor.setAttribute('aria-hidden', 'true');
        anchor.style.position = 'absolute';
        anchor.style.left = rect.left + doc.defaultView.pageXOffset + 'px';
        anchor.style.top = rect.bottom + doc.defaultView.pageYOffset + 'px';
        anchor.style.width = '1px';
        anchor.style.height = '1px';
        doc.body.appendChild(anchor);
        return anchor;
    }

    private configurePicker(items: EmojiItemModel[], colon: boolean): void {
        this.picker.setProperties({
            // Empty items selects the built-in data; a filtered-empty dataset must stay empty.
            items: items.length ? items : [{ value: '' }],
            enableSearch: !colon && this.parent.emojiSettings.enableSearch,
            showRecent: !colon && this.parent.emojiSettings.showRecent,
            popupWidth: this.parent.emojiSettings.popupWidth,
            popupHeight: this.parent.emojiSettings.popupHeight,
            enableRtl: this.parent.enableRtl, locale: this.parent.locale,
            disabled: !this.editable(), relateTo: this.anchor
        });
        if (!colon && this.parent.emojiSettings.showRecent) {
            const recent: EmojiRow[] = resolveEmojiRecent(this.recent, this.rows);
            for (let i: number = recent.length - 1; i >= 0; i--) {
                this.picker.recordRecent(recent[i as number]);
            }
        }
    }

    private open(args: { caret?: boolean; event?: Event } = {}): void {
        if (!this.editable() || !this.picker) {
            return;
        }
        const selection: { from: number; to: number } = this.editor.getSelection();
        if (!this.established && !args.event) {
            return;
        }
        if (selection.from < 0 || selection.to < selection.from) {
            return;
        }
        const target: HTMLElement = args.event && args.event.target as HTMLElement;
        const anchor: HTMLElement = args.caret ? this.createCaretAnchor() :
            target && target.closest('button') as HTMLElement;
        if (!anchor || !anchor.isConnected) {
            return;
        }
        this.endColon();
        this.close();
        if (!acquireEditorPopup(this.parent, this, anchor, () => this.close())) {
            if (args.caret) {
                anchor.remove();
            }
            return;
        }
        if (args.caret) {
            this.caretAnchor = anchor;
        }
        this.savedSelection = this.parent.baseEditorCore.saveSelection();
        this.savedDocument = JSON.stringify(this.editor.getDocument());
        this.anchor = anchor;
        this.configurePicker(this.rows, false);
        this.picker.popup.element.setAttribute('aria-label', this.label('emojiPicker'));
        this.picker.show();
        if (this.parent.emojiSettings.enableSearch) {
            this.updateFooter();
        }
    }

    private updateFooter(count?: number): void {
        const popup: HTMLElement = this.picker.popup.element;
        const status: HTMLElement = popup.querySelector('[role="status"]');
        const text: HTMLElement = status.lastElementChild as HTMLElement;
        status.firstElementChild.textContent = '';
        if (count !== undefined) {
            const locale: L10n = new L10n('emojipicker', emojiPickerLocale, this.parent.locale);
            text.textContent = count ? locale.getConstant('resultsFound').replace('{0}', count.toString()) :
                locale.getConstant('noResultsFound');
        } else {
            const category: HTMLElement = popup.querySelector('[aria-pressed="true"]');
            text.textContent = category ? category.getAttribute('aria-label') : this.label('emojiPicker');
        }
    }

    private suggestions(): EmojiRow[] {
        if (!this.session) {
            return [];
        }
        return this.session.query ? this.search.filter(this.rows, this.session.query) as EmojiRow[] : this.rows;
    }

    private refreshColon(force: boolean = false): void {
        if (!this.editable() || !this.established || this.composing) {
            this.endColon();
            return;
        }
        if (this.picker && this.picker.isOpen() && !this.colonOpen) {
            return;
        }
        const selection: { from: number; to: number; empty: boolean } = this.editor.getSelection();
        const next: EmojiColonSession = selection.empty ?
            findEmojiColonSession(this.editor.getDocument(), selection.to, this.revision + 1) : null;
        if (!next || this.dismissed === next.from + ':' + next.to + ':' + next.text) {
            if (!next) {
                this.dismissed = '';
            }
            this.endColon();
            return;
        }
        const changed: boolean = !this.session || this.session.from !== next.from ||
            this.session.to !== next.to || this.session.text !== next.text;
        if (!changed && !force && this.colonOpen && this.picker.isOpen()) {
            return;
        }
        this.dismissed = '';
        if (changed || force) {
            next.id = ++this.revision;
            this.session = next;
        }
        const active: Element = this.parent.inputElement.ownerDocument.activeElement;
        if (!this.picker || active !== this.parent.inputElement && !this.picker.popup.element.contains(active)) {
            if (this.colonOpen) {
                this.endColon();
            }
            return;
        }
        const anchor: HTMLElement = this.createCaretAnchor();
        if (!anchor || !anchor.isConnected) {
            this.endColon();
            return;
        }
        if (!acquireEditorPopup(this.parent, this, anchor, () => this.close())) {
            anchor.remove();
            this.endColon();
            return;
        }
        this.removeCaretAnchor();
        this.caretAnchor = anchor;
        this.anchor = anchor;
        this.colonOpen = true;
        this.withColonSelection((): void => {
            const suggestions: EmojiRow[] = this.suggestions();
            this.configurePicker(suggestions, true);
            this.picker.popup.element.setAttribute('aria-label', this.label('emojiSuggestions'));
            this.picker.show();
            this.updateFooter(suggestions.length);
        });
    }

    private withColonSelection(action?: () => void): void {
        const session: EmojiColonSession = this.session;
        const selection: ReturnType<RichTextEditorUI['baseEditorCore']['saveSelection']> = this.parent.baseEditorCore.saveSelection();
        const popup: HTMLElement = this.picker.popup.element;
        const inert: boolean = popup.inert;
        // The picker focuses its grid on open/rebuild; preserve the editor's actual DOM focus during that update.
        this.parent.beginInternalFocusTransition();
        popup.inert = true;
        try {
            if (action) {
                action();
            }
            if (!this.colonOpen) {
                return;
            }
            if (!this.editable() || this.session !== session || !this.validSession(session)) {
                this.endColon();
                return;
            }
            this.parent.focusIn();
            this.parent.baseEditorCore.restoreSelection(selection);
            this.updateColonAria();
        } finally {
            popup.inert = inert;
            this.parent.endInternalFocusTransition();
        }
    }

    private updateColonAria(): void {
        const popup: HTMLElement = this.picker.popup.element;
        const grid: HTMLElement = popup.querySelector('[role="grid"]');
        const cell: HTMLElement = popup.querySelector('[role="gridcell"][tabindex="0"]');
        const input: HTMLElement = this.parent.inputElement;
        this.colonGridId = grid.id;
        input.setAttribute('aria-controls', grid.id);
        input.setAttribute('aria-autocomplete', 'list');
        input.setAttribute('aria-haspopup', 'grid');
        if (cell) {
            input.setAttribute('aria-activedescendant', cell.id);
        } else {
            input.removeAttribute('aria-activedescendant');
        }
    }

    private validSession(session: EmojiColonSession): boolean {
        if (!this.session || session.id !== this.session.id) {
            return false;
        }
        const selection: { from: number; to: number; empty: boolean } = this.editor.getSelection();
        const current: EmojiColonSession = selection.empty ?
            findEmojiColonSession(this.editor.getDocument(), selection.to, session.id) : null;
        return !!current && current.from === session.from && current.to === session.to && current.text === session.text;
    }

    private insert(item: EmojiItemModel, source: 'Category' | 'Colon'): void {
        const session: EmojiColonSession = source === 'Colon' ? this.session : null;
        const valid: () => boolean = (): boolean => this.editable() && (source === 'Colon' ? !!session && this.validSession(session) :
            !!this.savedSelection && this.savedDocument === JSON.stringify(this.editor.getDocument()));
        if (!item || !item.value || !valid()) {
            return;
        }
        const before: string = JSON.stringify(this.editor.getSelection());
        const args: EmojiItemSelectEventArgs = { item: item, cancel: false };
        if (this.parent.emojiSettings.itemSelect) {
            this.parent.emojiSettings.itemSelect.call(this.parent, args);
        }
        if (args.cancel || !valid() || before !== JSON.stringify(this.editor.getSelection())) {
            return;
        }
        // D-2 BLOCKED: 36.1.1 has no public history boundary command. Do not use pm-guard internals.
        let inserted: boolean;
        if (session) {
            inserted = this.editor.commands.replaceText({ from: { offset: session.from }, to: { offset: session.to }, text: item.value });
        } else {
            this.parent.baseEditorCore.restoreSelection(this.savedSelection);
            inserted = this.editor.commands.insertText({ text: item.value });
        }
        if (!inserted) {
            return;
        }
        if (this.parent.emojiSettings.showRecent) {
            this.recent = resolveEmojiRecent([item.value].concat(this.recent), this.rows).map((row: EmojiRow) => row.value);
        }
        this.endColon();
        this.close();
        this.configurePicker(this.rows, false);
        this.parent.focusIn();
    }

    private endColon(): void {
        if (this.session) {
            this.revision++;
            this.session = null;
        }
        if (this.colonOpen) {
            this.close();
        }
    }

    private removeCaretAnchor(): void {
        if (this.caretAnchor) {
            this.caretAnchor.remove();
            this.caretAnchor = null;
        }
    }

    private onClosed(): void {
        if (this.colonOpen && this.session) {
            this.dismissed = this.session.from + ':' + this.session.to + ':' + this.session.text;
            this.revision++;
            this.session = null;
        }
        this.colonOpen = false;
        const input: HTMLElement = this.parent.inputElement;
        if (this.colonGridId && input && input.getAttribute('aria-controls') === this.colonGridId) {
            ['aria-controls', 'aria-autocomplete', 'aria-haspopup', 'aria-activedescendant'].forEach((name: string): void => {
                input.removeAttribute(name);
            });
        }
        this.colonGridId = '';
        releaseEditorPopup(this.parent, this);
        this.anchor = null;
        this.savedSelection = null;
        this.savedDocument = null;
        this.removeCaretAnchor();
    }

    private close(): void {
        if (this.picker && this.picker.isOpen()) {
            this.picker.hide();
        }
        this.onClosed();
    }

    private onModelChanged(args: { newProp: RichTextEditorUIModel }): void {
        if (!this.picker || !args.newProp) {
            return;
        }
        if (!this.editable()) {
            this.endColon();
            this.close();
            this.established = false;
        }
        const changed: RichTextEditorUIModel = args.newProp;
        if (changed.emojiSettings && changed.emojiSettings.items !== undefined || changed.locale !== undefined) {
            if (!this.colonOpen) {
                this.close();
            }
            this.rows = buildEmojiData(this.parent.emojiSettings.items, this.label('specialCharacters'));
            this.recent = resolveEmojiRecent(this.recent, this.rows).map((row: EmojiRow) => row.value);
        }
        if (this.colonOpen) {
            this.refreshColon(true);
        } else {
            this.configurePicker(this.rows, false);
        }
    }

    /**
     * Releases components, anchors and event subscriptions once.
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        if (this.destroyed) {
            return;
        }
        this.close();
        this.endColon();
        this.destroyed = true;
        if (this.observer) {
            this.observer.disconnect();
        }
        const input: HTMLElement = this.parent.inputElement;
        if (input) {
            input.removeEventListener('input', this.onInput);
            input.removeEventListener('mouseup', this.onInput);
            input.removeEventListener('keyup', this.onInput);
            input.removeEventListener('keydown', this.onKeydown, true);
            input.removeEventListener('compositionstart', this.onCompositionStart);
            input.removeEventListener('compositionend', this.onCompositionEnd);
        }
        if (this.picker) {
            this.picker.popup.element.removeEventListener('mousedown', this.onPopupMouseDown);
            this.picker.popup.element.removeEventListener('click', this.onPopupClick);
            this.picker.destroy();
            this.picker = null;
        }
        if (this.host) {
            this.host.remove();
        }
        this.parent.off(events.initialEnd, this.render);
        this.parent.off(events.showEmojiPicker, this.open);
        this.parent.off(events.editorSelectionChange, this.onSelection);
        this.parent.off(events.modelChanged, this.onModelChanged);
        this.parent.off(events.destroy, this.destroy);
        if (this.parent.emojiModule === this) {
            this.parent.emojiModule = null;
        }
        this.rows = [];
        this.recent = [];
    }
}
