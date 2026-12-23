/**
 * Editing of the speaker notes in the notes pane (plan tasks 10.2 and 10.3).
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * The pane paints the notes as HTML paragraphs. Editing works on that painted text, the way table cells do: a click or key
 * becomes a paragraph index and an offset, an edit is a JSON command (`notes.edit`) with undo, and the pane is painted again from
 * the document. A hidden text input receives typing, composition and paste so phones show their keyboard.
 */

import { cellParagraphText, CellPoint, caretClientRect, paragraphLength, paragraphsOf, pointInCell, previousWordStart, nextWordStart,
    rangeClientRects, RectBox, wordAt } from '../tables/table-dom';
import { IDisposable } from '../lifecycle/disposable-store';
import { NotesContextMenu } from './notes-context-menu';

/** Selector of the painted notes paragraphs. */
const NOTES_PARAGRAPH: string = '.ej2-pptx-notes-pane__paragraph';

/** Blink period of the notes caret. */
const NOTES_BLINK_MS: number = 530;

/** Presses closer together than this count as a double or triple click. */
const MULTI_CLICK_MS: number = 500;

/**
 * Selection in the notes: the anchor where it started and the focus where the caret is.
 *
 * @private
 */
export interface NotesSelection {
    /** Part name of the slide the notes belong to. */
    readonly slideId: string;
    /** Anchor paragraph. */
    readonly anchorPara: number;
    /** Anchor offset. */
    readonly anchorOffset: number;
    /** Focus paragraph. */
    readonly para: number;
    /** Focus offset. */
    readonly offset: number;
}

/**
 * One edit of the notes text.
 *
 * @private
 */
export interface NotesEditArgs {
    /** Where the replaced range ends. */
    readonly endPara: number;
    /** Offset where the replaced range ends. */
    readonly endOffset: number;
    /** Text to insert (omit to only delete). */
    readonly text?: string;
    /** Insert a paragraph break. */
    readonly paragraphBreak?: boolean;
}

/**
 * What the notes editor needs from the editor around it.
 *
 * @private
 */
export interface NotesEditHost {
    /** Part name of the slide shown now. */
    currentSlideId(): Promise<string | undefined>;
    /** Runs one edit as a history step (coalescing is decided by the host); resolves true when applied. */
    editNotes(
        slideId: string, para: number, offset: number, args: NotesEditArgs, before: NotesSelection, after: NotesSelection, kind: string
    ): Promise<boolean>;
    /** Undo and redo through the editor history. */
    undo(): Promise<void>;
    /** Redo. */
    redo(): Promise<void>;
    /** Paints the notes pane again from the document (after an edit or an undo). */
    reloadNotes(): Promise<void>;
    /** Live `enableTextSelection`; ranges are only created while it is not false. */
    isTextSelectionEnabled?(): boolean;
    /** Live `enableCopy`; Copy does nothing while it is false (Cut is unaffected). */
    isCopyEnabled?(): boolean;
    /** The caret or selection moved (the Font and Paragraph state follows it). */
    selectionChanged(): void;
    /** Ctrl+B / I / U in the notes. */
    toggleFormat(letter: string): void;
    /** The user placed the caret in the notes (a selection on the slide is dropped). */
    activated(): void;
    /** Announces a status message. */
    announce(message: string): void;
    /** The localized text of a key. */
    localize(key: string): string;
    /** Opens the Font dialog (notes context menu). */
    openFontDialog?(): void;
    /** Opens the Paragraph dialog (notes context menu). */
    openParagraphDialog?(): void;
    /** Language of the notes context menu. */
    locale?(): string | undefined;
    /** Whether the editor is right-to-left. */
    isRtl?(): boolean;
}

/**
 * Edits the notes of the current slide inside the notes pane.
 *
 * @private
 */
export class NotesEditor implements IDisposable {
    private readonly host: NotesEditHost;
    private pane: HTMLElement | null = null;
    private body: HTMLElement | null = null;
    private proxy: HTMLTextAreaElement | null = null;
    private contextMenu: NotesContextMenu | null = null;
    private overlay: HTMLElement | null = null;
    private caretElement: HTMLElement | null = null;
    private rectElements: HTMLElement[] = [];
    private selection: NotesSelection | null = null;
    private blink: number | undefined;
    private dragging: boolean = false;
    private composing: boolean = false;
    private lastPress: { at: number; x: number; y: number; count: number } | undefined;
    private clicks: number = 1;
    private busy: Promise<void> = Promise.resolve();
    private notified: string = '';
    private readonly cleanups: Array<() => void> = [];
    private redrawFrame: number | null = null;

    /**
     * Creates the editor.
     *
     * @param {NotesEditHost} host - The editor around it
     */
    public constructor(host: NotesEditHost) {
        this.host = host;
    }

    /**
     * Starts editing in a freshly built pane.
     *
     * @param {HTMLElement} pane - Notes pane root
     * @param {HTMLElement} body - Pane body that holds the painted paragraphs
     * @returns {void}
     */
    public attach(pane: HTMLElement, body: HTMLElement): void {
        this.detach();
        this.pane = pane;
        this.body = body;
        body.setAttribute('aria-readonly', 'false');
        body.setAttribute('aria-label', this.host.localize('NotesEditing'));
        pane.classList.add('ej2-pptx-notes-pane--editable');
        const proxy: HTMLTextAreaElement = document.createElement('textarea');
        proxy.className = 'ej2-pptx-notes-pane__input';
        proxy.setAttribute('aria-label', this.host.localize('NotesEditing'));
        proxy.setAttribute('autocomplete', 'off');
        proxy.setAttribute('autocorrect', 'off');
        proxy.setAttribute('autocapitalize', 'off');
        proxy.setAttribute('spellcheck', 'false');
        proxy.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:1px;padding:0;margin:0;border:0;outline:0;resize:none;' +
            'overflow:hidden;opacity:0;pointer-events:none;font-size:16px;background:transparent;';
        pane.appendChild(proxy);
        this.proxy = proxy;
        const overlay: HTMLElement = document.createElement('div');
        overlay.className = 'ej2-pptx-notes-pane__overlay';
        overlay.setAttribute('aria-hidden', 'true');
        overlay.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;';
        pane.appendChild(overlay);
        this.overlay = overlay;
        this.listen(body, 'pointerdown', (event: Event): void => this.onPointerDown(event as PointerEvent));
        this.listen(document, 'pointermove', (event: Event): void => this.onPointerMove(event as PointerEvent));
        this.listen(document, 'pointerup', (): void => { this.dragging = false; });
        this.listen(proxy, 'keydown', (event: Event): void => this.onKeyDown(event as KeyboardEvent));
        this.listen(proxy, 'beforeinput', (event: Event): void => this.onBeforeInput(event as InputEvent));
        this.listen(proxy, 'input', (): void => this.onInput());
        this.listen(proxy, 'compositionstart', (): void => { this.composing = true; });
        this.listen(proxy, 'compositionend', (event: Event): void => this.onCompositionEnd(event as CompositionEvent));
        this.listen(proxy, 'copy', (event: Event): void => this.onCopy(event as ClipboardEvent, false));
        this.listen(proxy, 'cut', (event: Event): void => this.onCopy(event as ClipboardEvent, true));
        this.listen(proxy, 'paste', (event: Event): void => this.onPaste(event as ClipboardEvent));
        this.listen(proxy, 'blur', (): void => this.draw());
        this.listen(body, 'scroll', (): void => this.requestDraw());
        if (typeof ResizeObserver !== 'undefined') {
            const observer: ResizeObserver = new ResizeObserver((): void => this.requestDraw());
            observer.observe(pane);
            observer.observe(body);
            this.cleanups.push((): void => observer.disconnect());
        }
        this.contextMenu = new NotesContextMenu(pane, {
            isActive: (): boolean => this.isActive,
            hasSelectedText: (): boolean => this.selectedLines() !== undefined,
            canCopy: (): boolean => this.canCopy(),
            copy: (cut: boolean): void => this.copyToClipboard(cut),
            paste: (): void => this.pasteFromClipboard(),
            openFont: (): void => { if (this.host.openFontDialog) { this.host.openFontDialog(); } },
            openParagraph: (): void => { if (this.host.openParagraphDialog) { this.host.openParagraphDialog(); } },
            locale: this.host.locale ? this.host.locale() : undefined,
            rtl: this.host.isRtl ? this.host.isRtl() : false
        });
    }

    /**
     * Cut or copy of the selected notes text for the context menu: runs the browser command on the input proxy so the
     * copy handler fills the clipboard.
     *
     * @param {boolean} cut - Cut instead of copy
     * @returns {void}
     */
    public copyToClipboard(cut: boolean): void {
        if (!this.proxy || this.selectedLines() === undefined || (!cut && !this.copyOn())) {
            return;
        }
        this.proxy.focus();
        try {
            document.execCommand(cut ? 'cut' : 'copy');
        } catch (error) {
            // The browser refused the command; nothing is copied.
        }
    }

    /**
     * Pastes the system clipboard text at the caret (needs clipboard permission and a secure page).
     *
     * @returns {void}
     */
    public pasteFromClipboard(): void {
        if (!this.selection || typeof navigator === 'undefined' || !navigator.clipboard || !navigator.clipboard.readText) {
            return;
        }
        void navigator.clipboard.readText().then((text: string): void => {
            if (text) {
                void this.type(text);
            }
        }, (): void => undefined);
    }

    /**
     * Stops editing (the pane was removed).
     *
     * @returns {void}
     */
    public detach(): void {
        if (this.contextMenu) {
            this.contextMenu.destroy();
            this.contextMenu = null;
        }
        this.cleanups.splice(0).forEach((cleanup: () => void): void => cleanup());
        if (this.redrawFrame !== null) {
            cancelAnimationFrame(this.redrawFrame);
            this.redrawFrame = null;
        }
        this.stopBlink();
        [this.proxy, this.overlay].forEach((element: HTMLElement | null): void => {
            if (element && element.parentNode) {
                element.parentNode.removeChild(element);
            }
        });
        if (this.pane) {
            this.pane.classList.remove('ej2-pptx-notes-pane--editable');
        }
        this.pane = this.body = this.proxy = this.overlay = this.caretElement = null;
        this.rectElements = [];
        this.selection = null;
    }

    /**
     * Releases everything.
     *
     * @returns {void}
     */
    public dispose(): void {
        this.detach();
    }

    /**
     * Whether a caret or selection is active.
     *
     * @returns {boolean} True when editing
     */
    public get isActive(): boolean {
        return this.selection !== null;
    }

    /**
     * The current selection, or undefined when the caret is not in the notes.
     *
     * @returns {NotesSelection | undefined} The selection
     */
    public get currentSelection(): NotesSelection | undefined {
        return this.selection === null ? undefined : this.selection;
    }

    /**
     * The painted text of a paragraph of the notes.
     *
     * @param {number} para - Paragraph index
     * @returns {string} The text, empty when there is no such paragraph
     */
    public paragraphText(para: number): string {
        const paragraphs: HTMLElement[] = this.paragraphs();
        return paragraphs[para] ? cellParagraphText(paragraphs[para]) : '';
    }

    /**
     * Drops the selection (something on the slide was selected).
     *
     * @returns {void}
     */
    public clearSelection(): void {
        if (this.selection !== null) {
            this.selection = null;
            this.draw();
        }
    }

    /**
     * Puts the caret back after the pane was painted again, or places it as an undo or redo step says.
     *
     * @param {NotesSelection | undefined} selection - Selection to show, or undefined to keep the current one
     * @returns {void}
     */
    public restore(selection?: NotesSelection): void {
        if (selection) {
            this.selection = selection;
        }
        this.draw();
    }

    /**
     * The text selected now, one string per paragraph, or undefined without a selection.
     *
     * @returns {Array.<string> | undefined} Lines
     */
    public selectedLines(): string[] | undefined {
        const range: { start: CellPoint; end: CellPoint; collapsed: boolean } | undefined = this.range();
        const paragraphs: HTMLElement[] = this.paragraphs();
        if (!range || range.collapsed) {
            return undefined;
        }
        const lines: string[] = [];
        for (let para: number = range.start.para; para <= range.end.para && para < paragraphs.length; para++) {
            const whole: string = cellParagraphText(paragraphs[para]);
            const from: number = para === range.start.para ? range.start.offset : 0;
            const to: number = para === range.end.para ? range.end.offset : whole.length;
            lines.push(whole.slice(from, to));
        }
        return lines;
    }

    // ------------------------------------------------------------ pointer

    private onPointerDown(event: PointerEvent): void {
        if (!this.body || (event.pointerType === 'mouse' && event.button !== 0) || !this.proxy) {
            return;
        }
        this.clicks = this.countPress(event);
        const body: HTMLElement = this.body;
        const proxy: HTMLTextAreaElement = this.proxy;
        void this.host.currentSlideId().then((slideId: string | undefined): void => {
            if (slideId === undefined || !this.body) {
                return;
            }
            const at: CellPoint = pointInCell(body, event.clientX, event.clientY, NOTES_PARAGRAPH);
            const paragraphs: HTMLElement[] = this.paragraphs();
            const text: string = paragraphs[at.para] ? cellParagraphText(paragraphs[at.para]) : '';
            const ranges: boolean = this.textSelectionOn();
            if (this.clicks >= 3 && ranges) {
                this.selection = { slideId, anchorPara: at.para, anchorOffset: 0, para: at.para, offset: text.length };
            } else if (this.clicks === 2 && ranges) {
                const word: { start: number; end: number } = wordAt(text, at.offset);
                this.selection = { slideId, anchorPara: at.para, anchorOffset: word.start, para: at.para, offset: word.end };
            } else if (ranges && event.shiftKey && this.selection && this.selection.slideId === slideId) {
                this.selection = { ...this.selection, para: at.para, offset: at.offset };
            } else {
                this.selection = { slideId, anchorPara: at.para, anchorOffset: at.offset, para: at.para, offset: at.offset };
                this.dragging = ranges;
            }
            this.host.activated();
            try {
                proxy.focus({ preventScroll: true });
            } catch (error) {
                proxy.focus();
            }
            this.draw();
        });
        event.preventDefault();
    }

    private onPointerMove(event: PointerEvent): void {
        if (!this.dragging || !this.body || !this.selection || (event.buttons & 1) === 0) {
            return;
        }
        const at: CellPoint = pointInCell(this.body, event.clientX, event.clientY, NOTES_PARAGRAPH);
        if (at.para !== this.selection.para || at.offset !== this.selection.offset) {
            this.selection = { ...this.selection, para: at.para, offset: at.offset };
            this.draw();
        }
    }

    private countPress(event: PointerEvent): number {
        const now: number = Date.now();
        const last: { at: number; x: number; y: number; count: number } | undefined = this.lastPress;
        const near: boolean = !!last && now - last.at < MULTI_CLICK_MS && Math.abs(event.clientX - last.x) < 5 &&
            Math.abs(event.clientY - last.y) < 5;
        const count: number = Math.max(event.detail, near && last ? Math.min(last.count + 1, 3) : 1);
        this.lastPress = { at: now, x: event.clientX, y: event.clientY, count };
        return count;
    }

    // ------------------------------------------------------------ keys and input

    private onKeyDown(event: KeyboardEvent): void {
        if (this.composing || event.keyCode === 229 || !this.selection) {
            return;
        }
        const modifier: boolean = event.ctrlKey || event.metaKey;
        const key: string = event.key;
        const lower: string = key.toLowerCase();
        if (modifier && lower === 'z') {
            event.preventDefault();
            void (event.shiftKey ? this.host.redo() : this.host.undo());
            return;
        }
        if (modifier && lower === 'y') {
            event.preventDefault();
            void this.host.redo();
            return;
        }
        const paragraphs: HTMLElement[] = this.paragraphs();
        const lengthOf: (index: number) => number = (index: number): number => paragraphs[index] ? paragraphLength(paragraphs[index]) : 0;
        const textOf: (index: number) => string = (index: number): string => paragraphs[index] ? cellParagraphText(paragraphs[index]) : '';
        const range: { start: CellPoint; end: CellPoint; collapsed: boolean } | undefined = this.range();
        const sel: NotesSelection = this.selection;
        if (!range) {
            return;
        }
        if (modifier && lower === 'a') {
            event.preventDefault();
            if (!this.textSelectionOn()) {
                return;
            }
            const last: number = Math.max(0, paragraphs.length - 1);
            this.selection = { ...sel, anchorPara: 0, anchorOffset: 0, para: last, offset: lengthOf(last) };
            this.draw();
            return;
        }
        if (modifier && !event.altKey && (lower === 'b' || lower === 'i' || lower === 'u')) {
            event.preventDefault();
            this.host.toggleFormat(lower);
            return;
        }
        if (modifier && key !== 'ArrowLeft' && key !== 'ArrowRight') {
            return;                                                        // copy, cut and paste arrive as clipboard events
        }
        const extend: boolean = event.shiftKey && this.textSelectionOn();
        const move: (para: number, offset: number) => void = (para: number, offset: number): void => {
            this.selection = extend ? { ...sel, para, offset } : { ...sel, para, offset, anchorPara: para, anchorOffset: offset };
            this.scrollCaretIntoView();
            this.draw();
        };
        switch (key) {
        case 'Escape':
            event.preventDefault();
            this.selection = null;
            this.draw();
            if (this.proxy) {
                this.proxy.blur();
            }
            return;
        case 'ArrowLeft':
            event.preventDefault();
            if (!extend && !range.collapsed) {
                move(range.start.para, range.start.offset);
            } else if (modifier && sel.offset > 0) {
                move(sel.para, previousWordStart(textOf(sel.para), sel.offset));
            } else if (sel.offset > 0) {
                move(sel.para, sel.offset - 1);
            } else if (sel.para > 0) {
                move(sel.para - 1, lengthOf(sel.para - 1));
            }
            return;
        case 'ArrowRight':
            event.preventDefault();
            if (!extend && !range.collapsed) {
                move(range.end.para, range.end.offset);
            } else if (modifier && sel.offset < lengthOf(sel.para)) {
                move(sel.para, nextWordStart(textOf(sel.para), sel.offset));
            } else if (sel.offset < lengthOf(sel.para)) {
                move(sel.para, sel.offset + 1);
            } else if (sel.para < paragraphs.length - 1) {
                move(sel.para + 1, 0);
            }
            return;
        case 'Home':
            event.preventDefault();
            move(sel.para, 0);
            return;
        case 'End':
            event.preventDefault();
            move(sel.para, lengthOf(sel.para));
            return;
        case 'ArrowUp':
        case 'ArrowDown':
            event.preventDefault();
            this.moveVertically(key === 'ArrowUp' ? -1 : 1, extend);
            return;
        case 'Enter':
            event.preventDefault();
            void this.edit('break');
            return;
        case 'Backspace':
            event.preventDefault();
            void this.edit('back');
            return;
        case 'Delete':
            event.preventDefault();
            void this.edit('forward');
            return;
        default:
        }
    }

    private moveVertically(direction: number, extend: boolean): void {
        const sel: NotesSelection | null = this.selection;
        const body: HTMLElement | null = this.body;
        if (!sel || !body) {
            return;
        }
        const rect: { left: number; top: number; height: number } | undefined = this.caretBox(body, sel.para, sel.offset);
        if (!rect) {
            return;
        }
        const x: number = rect.left + 1;
        const y: number = direction < 0 ? rect.top - rect.height / 2 : rect.top + rect.height * 1.5;
        const box: ClientRect | DOMRect = body.getBoundingClientRect();
        if (y < box.top || y > box.bottom) {
            body.scrollTop += direction * rect.height;
        }
        const at: CellPoint = pointInCell(body, x, Math.min(Math.max(y, box.top + 1), box.bottom - 1), NOTES_PARAGRAPH);
        this.selection = extend ? { ...sel, para: at.para, offset: at.offset } :
            { ...sel, para: at.para, offset: at.offset, anchorPara: at.para, anchorOffset: at.offset };
        this.scrollCaretIntoView();
        this.draw();
    }

    /**
     * Schedules one redraw of the caret and selection for the next frame, however many scroll or resize events arrive.
     *
     * @returns {void}
     */
    private requestDraw(): void {
        if (this.redrawFrame !== null) {
            return;
        }
        this.redrawFrame = requestAnimationFrame((): void => {
            this.redrawFrame = null;
            this.draw();
        });
    }

    /**
     * Scrolls the notes body by the least amount that brings the insertion point into view.
     *
     * @returns {void}
     */
    private scrollCaretIntoView(): void {
        const sel: NotesSelection | null = this.selection;
        const body: HTMLElement | null = this.body;
        if (!sel || !body || body.hidden) {
            return;
        }
        const caret: { left: number; top: number; height: number } | undefined = this.caretBox(body, sel.para, sel.offset);
        if (!caret) {
            return;
        }
        const box: ClientRect | DOMRect = body.getBoundingClientRect();
        if (caret.top < box.top) {
            body.scrollTop -= box.top - caret.top;
        } else if (caret.top + caret.height > box.bottom) {
            body.scrollTop += caret.top + caret.height - box.bottom;
        }
    }

    private onBeforeInput(event: InputEvent): void {
        if (this.composing || !this.selection) {
            return;
        }
        const type: string = event.inputType;
        if (type === 'insertText' && event.data) {
            event.preventDefault();
            void this.type(event.data);
        } else if (type === 'insertFromPaste' || type === 'insertFromDrop') {
            const pasted: string = event.dataTransfer ? event.dataTransfer.getData('text/plain') : (event.data || '');
            event.preventDefault();
            if (pasted) {
                void this.type(pasted);
            }
        } else if (type === 'insertParagraph') {
            event.preventDefault();
            void this.edit('break');
        }
    }

    private onInput(): void {
        if (this.composing || !this.proxy) {
            return;
        }
        const value: string = this.proxy.value;
        this.proxy.value = '';
        if (value && this.selection) {
            void this.type(value);
        }
    }

    private onCompositionEnd(event: CompositionEvent): void {
        this.composing = false;
        const value: string = event.data || (this.proxy ? this.proxy.value : '');
        if (this.proxy) {
            this.proxy.value = '';
        }
        if (value && this.selection) {
            void this.type(value);
        }
    }

    private textSelectionOn(): boolean {
        return !this.host.isTextSelectionEnabled || this.host.isTextSelectionEnabled();
    }

    private copyOn(): boolean {
        return !this.host.isCopyEnabled || this.host.isCopyEnabled();
    }

    /**
     * Whether Copy applies to the notes selection (a range exists and `enableCopy` allows it).
     *
     * @returns {boolean} True when Copy is available
     */
    public canCopy(): boolean {
        return this.copyOn() && this.selectedLines() !== undefined;
    }

    /**
     * Collapses the notes range to a caret at its focus.
     *
     * @returns {void}
     */
    public collapseSelection(): void {
        const sel: NotesSelection | null = this.selection;
        if (sel && (sel.anchorPara !== sel.para || sel.anchorOffset !== sel.offset)) {
            this.selection = { ...sel, anchorPara: sel.para, anchorOffset: sel.offset };
            this.dragging = false;
            this.draw();
        }
    }

    private onCopy(event: ClipboardEvent, cut: boolean): void {
        if (!cut && !this.copyOn()) {
            event.preventDefault();
            return;
        }
        const lines: string[] | undefined = this.selectedLines();
        if (!lines || !event.clipboardData) {
            return;
        }
        event.preventDefault();
        event.clipboardData.setData('text/plain', lines.join('\n'));
        if (cut) {
            void this.edit('back');
        }
    }

    private onPaste(event: ClipboardEvent): void {
        const data: DataTransfer | null = event.clipboardData;
        if (!data || !this.selection) {
            return;
        }
        event.preventDefault();
        const text: string = data.getData('text/plain');
        if (text) {
            void this.type(text);
        }
    }

    // ------------------------------------------------------------ editing

    /**
     * Types text at the caret, replacing the selection; line breaks become paragraph breaks.
     *
     * @param {string} text - Text
     * @returns {Promise.<void>} Resolves when applied
     */
    public type(text: string): Promise<void> {
        const parts: string[] = text.split(/\r\n|\r|\n/);
        this.busy = this.busy.then(async (): Promise<void> => {
            for (let index: number = 0; index < parts.length; index++) {
                if (index > 0) {
                    await this.run('break', '');
                }
                if (parts[index].length > 0) {
                    await this.run('type', parts[index]);
                }
            }
        });
        return this.busy;
    }

    private edit(kind: 'break' | 'back' | 'forward'): Promise<void> {
        this.busy = this.busy.then((): Promise<void> => this.run(kind, ''));
        return this.busy;
    }

    private async run(kind: 'type' | 'break' | 'back' | 'forward', text: string): Promise<void> {
        const sel: NotesSelection | null = this.selection;
        const range: { start: CellPoint; end: CellPoint; collapsed: boolean } | undefined = this.range();
        if (!sel || !range) {
            return;
        }
        const paragraphs: HTMLElement[] = this.paragraphs();
        const lengthOf: (index: number) => number = (index: number): number => paragraphs[index] ? paragraphLength(paragraphs[index]) : 0;
        let start: CellPoint = range.start;
        let end: CellPoint = range.end;
        let after: CellPoint;
        if (!range.collapsed && (kind === 'back' || kind === 'forward')) {
            after = start;
        } else if (kind === 'back') {
            if (start.offset > 0) {
                start = { para: start.para, offset: start.offset - 1 };
            } else if (start.para > 0) {
                start = { para: start.para - 1, offset: lengthOf(start.para - 1) };
            } else {
                return;
            }
            after = start;
        } else if (kind === 'forward') {
            if (end.offset < lengthOf(end.para)) {
                end = { para: end.para, offset: end.offset + 1 };
            } else if (end.para < paragraphs.length - 1) {
                end = { para: end.para + 1, offset: 0 };
            } else {
                return;
            }
            after = start;
        } else if (kind === 'break') {
            after = { para: start.para + 1, offset: 0 };
        } else {
            after = { para: start.para, offset: start.offset + text.length };
        }
        const args: NotesEditArgs = {
            endPara: end.para, endOffset: end.offset,
            ...(kind === 'type' ? { text } : {}), ...(kind === 'break' ? { paragraphBreak: true } : {})
        };
        const before: NotesSelection = sel;
        const next: NotesSelection = {
            slideId: sel.slideId, anchorPara: after.para, anchorOffset: after.offset, para: after.para, offset: after.offset
        };
        const group: string = kind === 'forward' || kind === 'back' ? 'delete' : kind;
        const done: boolean = await this.host.editNotes(
            sel.slideId, start.para, start.offset, args, before, next, range.collapsed ? group : group + '-range');
        if (!done) {
            return;
        }
        this.selection = next;
        await this.host.reloadNotes();
        this.scrollCaretIntoView();
        this.draw();
    }

    // ------------------------------------------------------------ drawing

    private paragraphs(): HTMLElement[] {
        return this.body ? paragraphsOf(this.body, NOTES_PARAGRAPH) : [];
    }

    private range(): { start: CellPoint; end: CellPoint; collapsed: boolean } | undefined {
        const sel: NotesSelection | null = this.selection;
        if (!sel) {
            return undefined;
        }
        const a: CellPoint = { para: sel.anchorPara, offset: sel.anchorOffset };
        const f: CellPoint = { para: sel.para, offset: sel.offset };
        const before: boolean = a.para < f.para || (a.para === f.para && a.offset <= f.offset);
        return { start: before ? a : f, end: before ? f : a, collapsed: a.para === f.para && a.offset === f.offset };
    }

    /**
     * Draws the caret or the selection over the painted notes.
     *
     * @returns {void}
     */
    public draw(): void {
        const sel: NotesSelection | null = this.selection;
        const key: string = sel ? [sel.slideId, sel.anchorPara, sel.anchorOffset, sel.para, sel.offset].join('|') : '';
        if (key !== this.notified) {
            this.notified = key;
            this.host.selectionChanged();
        }
        const body: HTMLElement | null = this.body;
        const pane: HTMLElement | null = this.pane;
        const overlay: HTMLElement | null = this.overlay;
        const range: { start: CellPoint; end: CellPoint; collapsed: boolean } | undefined = this.range();
        this.rectElements.forEach((rect: HTMLElement): void => { rect.style.display = 'none'; });
        if (!body || !pane || !overlay || !range || body.hidden) {
            if (this.caretElement) {
                this.caretElement.style.visibility = 'hidden';
            }
            this.stopBlink();
            return;
        }
        const paneBox: ClientRect | DOMRect = pane.getBoundingClientRect();
        const bodyBox: ClientRect | DOMRect = body.getBoundingClientRect();
        const clip: (top: number, height: number) => { top: number; height: number } | undefined = (top: number, height: number) => {
            const from: number = Math.max(top, bodyBox.top);
            const to: number = Math.min(top + height, bodyBox.bottom);
            return to > from ? { top: from, height: to - from } : undefined;
        };
        if (!range.collapsed) {
            const rects: RectBox[] = rangeClientRects(body, range.start, range.end, NOTES_PARAGRAPH);
            while (this.rectElements.length < rects.length) {
                const rect: HTMLElement = document.createElement('div');
                rect.className = 'ej2-pptx-notes-pane__selection';
                rect.style.cssText = 'position:absolute;background:var(--pptx-text-selection-bg, rgba(0, 0, 0, .31));';
                overlay.appendChild(rect);
                this.rectElements.push(rect);
            }
            rects.forEach((box: RectBox, index: number): void => {
                const visible: { top: number; height: number } | undefined = clip(box.top, box.height);
                const el: HTMLElement = this.rectElements[index];
                if (!visible) {
                    return;
                }
                el.style.display = '';
                el.style.left = (box.left - paneBox.left) + 'px';
                el.style.top = (visible.top - paneBox.top) + 'px';
                el.style.width = box.width + 'px';
                el.style.height = visible.height + 'px';
            });
            if (this.caretElement) {
                this.caretElement.style.visibility = 'hidden';
            }
            this.stopBlink();
            return;
        }
        const caret: { left: number; top: number; height: number } | undefined =
            this.caretBox(body, this.selection ? this.selection.para : 0, this.selection ? this.selection.offset : 0);
        const visible: { top: number; height: number } | undefined = caret ? clip(caret.top, caret.height) : undefined;
        if (!caret || !visible) {
            if (this.caretElement) {
                this.caretElement.style.visibility = 'hidden';
            }
            this.stopBlink();
            return;
        }
        if (!this.caretElement) {
            const element: HTMLElement = document.createElement('div');
            element.className = 'ej2-pptx-notes-pane__caret';
            element.style.cssText = 'position:absolute;width:1px;background:var(--pptx-caret-color, #000);';
            overlay.appendChild(element);
            this.caretElement = element;
        }
        this.caretElement.style.left = (caret.left - paneBox.left) + 'px';
        this.caretElement.style.top = (visible.top - paneBox.top) + 'px';
        this.caretElement.style.height = visible.height + 'px';
        this.caretElement.style.visibility = 'visible';
        this.startBlink();
    }

    /**
     * Where the caret is drawn. With no painted paragraph yet (empty notes show only the placeholder text) it is one line of the
     * notes text high at the start of the text area, not as tall as the whole empty area.
     *
     * @param {HTMLElement} body - Notes body
     * @param {number} para - Paragraph
     * @param {number} offset - Offset
     * @returns {object | undefined} Caret box in client pixels
     */
    private caretBox(body: HTMLElement, para: number, offset: number): { left: number; top: number; height: number } | undefined {
        if (this.paragraphs().length > 0) {
            return caretClientRect(body, para, offset, NOTES_PARAGRAPH);
        }
        const box: ClientRect | DOMRect = body.getBoundingClientRect();
        const style: CSSStyleDeclaration = getComputedStyle(body);
        const size: number = parseFloat(style.fontSize) || 14;
        const line: number = parseFloat(style.lineHeight);
        return {
            left: box.left + (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.borderLeftWidth) || 0),
            top: box.top + (parseFloat(style.paddingTop) || 0) + (parseFloat(style.borderTopWidth) || 0),
            height: Number.isFinite(line) && line > 0 ? Math.min(line, size * 1.4) : size * 1.2
        };
    }

    private startBlink(): void {
        if (this.blink !== undefined) {
            return;
        }
        this.blink = window.setInterval((): void => {
            if (this.caretElement) {
                this.caretElement.style.visibility = this.caretElement.style.visibility === 'hidden' ? 'visible' : 'hidden';
            }
        }, NOTES_BLINK_MS);
    }

    private stopBlink(): void {
        if (this.blink !== undefined) {
            window.clearInterval(this.blink);
            this.blink = undefined;
        }
    }

    private listen(target: EventTarget, type: string, handler: (event: Event) => void): void {
        target.addEventListener(type, handler);
        this.cleanups.push((): void => target.removeEventListener(type, handler));
    }
}
