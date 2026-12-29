/**
 * Comment input.
 *
 * The one rich text box used for every comment input: the new-comment
 * composer in the sidebar and in the popup, the inline reply box and the
 * inline edit box.
 *
 * - The editing surface is a small HeadlessEditor with only inline formats
 *   (bold, italic, underline, strikethrough, inline code, link), paragraphs,
 *   line breaks and its own undo/redo history. The schema drops every other
 *   format, so pasted content keeps only these.
 * - Keyboard: Ctrl/Cmd+B, I, U, Shift+X, E, K format; Ctrl/Cmd+Z, Y and
 *   Shift+Z undo and redo in the box only; Enter submits; Shift+Enter adds a
 *   line break; Escape cancels. Keys handled here never reach the main editor.
 * - A small format toolbar appears above a text selection inside the box.
 * - A SpeechToText button dictates into the box when the browser supports it.
 */

import { Browser, EventHandler, L10n, addClass, createElement, detach, removeClass } from '@syncfusion/ej2-base';
import { Button } from '@syncfusion/ej2-buttons';
import { SpeechToText, TranscriptChangedEventArgs, ErrorEventArgs } from '@syncfusion/ej2-inputs';
import {
    EditorConfig, ExtensionDefinition, HeadlessEditor, boldExtension, hardBreakExtension, inlineCodeExtension, italicExtension,
    linkExtension, paragraphExtension, placeholderExtension, strikethroughExtension, underlineExtension, undoRedoExtension
} from '@syncfusion/ej2-headless-editor';
import { CommentBody } from '../../../controller/interface';
import * as cls from '../classes';
import { isCommentEmpty, isSafeUrl } from './comment-content';

/**
 * Options of a comment input.
 *
 * @hidden
 */
export interface CommentInputOptions {
    /** Locale service of the editor. */
    l10n: L10n;
    /** Placeholder shown while the box is empty. */
    placeholder: string;
    /** `send` shows a send icon inside the box; `confirm` shows cancel and confirm buttons below it. */
    mode: 'send' | 'confirm';
    /** Initial body, for the edit box. */
    value?: CommentBody;
    /** Focuses the box after render. */
    autoFocus?: boolean;
    /** Avatar element shown before the box, for the new-comment row. */
    avatar?: HTMLElement;
    /** Right-to-left layout. */
    enableRtl?: boolean;
    /** Speech recognition language, such as `en-US`. */
    lang?: string;
    /** Extra CSS classes on the root element. */
    cssClass?: string;
    /** Text of the cancel button. Without it the button shows a close icon. */
    cancelLabel?: string;
    /** Text of the submit button. Without it the button shows a check icon. */
    submitLabel?: string;
    /** Called when the user presses Escape. Without it, Escape cancels the box. */
    onEscape?: () => void;
    /** Called after the content changes, so the caller can keep a draft. */
    onChange?: () => void;
    /** Called with the body when the user submits a non-empty box. */
    onSubmit: (content: CommentBody) => void;
    /** Called after the Enter key submitted the box, so the caller can handle the keyup that follows. */
    onEnterSubmit?: () => void;
    /** Called when the user cancels. */
    onCancel?: () => void;
}

/** Inline format that the format toolbar and the shortcuts apply. */
interface FormatAction {
    name: string;
    iconCss: string;
    localeKey: string;
    mark: string;
}

/** Formats shown in the format toolbar, in order. */
const FORMAT_ACTIONS: FormatAction[] = [
    { name: 'bold', iconCss: 'e-icons e-bold', localeKey: 'bold', mark: 'bold' },
    { name: 'italic', iconCss: 'e-icons e-italic', localeKey: 'italic', mark: 'italic' },
    { name: 'underline', iconCss: 'e-icons e-underline', localeKey: 'underline', mark: 'underline' },
    { name: 'strikethrough', iconCss: 'e-icons e-strikethrough', localeKey: 'strikethrough', mark: 'strikethrough' },
    { name: 'inlineCode', iconCss: 'e-icons e-insert-code', localeKey: 'inlineCode', mark: 'code' },
    { name: 'link', iconCss: 'e-icons e-link', localeKey: 'link', mark: 'link' }
];

/** Width of the link field that opens below the formatting toolbar, in px. */
const LINK_FIELD_WIDTH: number = 240;

/** Headless editor command of each toggle format. */
const TOGGLE_COMMANDS: { [name: string]: string } = {
    bold: 'toggleBold', italic: 'toggleItalic', underline: 'toggleUnderline',
    strikethrough: 'toggleStrikethrough', inlineCode: 'toggleCodeMark'
};

/** Headless editor members used by the input. */
interface MiniEditor {
    commands: {
        toggleBold(): boolean;
        toggleItalic(): boolean;
        toggleUnderline(): boolean;
        toggleStrikethrough(): boolean;
        toggleCodeMark(): boolean;
        setLink(payload: { href: string }): boolean;
        unsetLink(): boolean;
        undo(): boolean;
        redo(): boolean;
        insertText(payload: { text: string }): boolean;
        selectAll(): boolean;
    };
    getHtml(): string;
    getText(): string;
    setContent(html: string): boolean;
    getSelection(): { from: number; to: number; empty: boolean };
    getSelectionContext(): { marks: { type: string; state: string }[] };
    focusView(): void;
    setOptions(options: { readOnly?: boolean }): void;
    on(event: string, fn: () => void): void;
    off(event: string, fn: () => void): void;
    mount(host: HTMLElement): void;
    destroy(): void;
}

/** Speech recognition constructor on `window`, when the browser has one. */
interface SpeechWindow {
    SpeechRecognition?: Function;
    webkitSpeechRecognition?: Function;
}

/**
 * Returns `true` when the browser supports speech recognition.
 *
 * @returns {boolean} Support flag.
 * @hidden
 */
export function isSpeechSupported(): boolean {
    const win: SpeechWindow = window as unknown as SpeechWindow;
    return typeof win.SpeechRecognition === 'function' || typeof win.webkitSpeechRecognition === 'function';
}

/** Text that a body is reset to. */
const EMPTY_HTML: string = '<p></p>';

/**
 * Rich text comment input.
 *
 * @hidden
 */
export class CommentInput {
    /** Root element. */
    public element: HTMLElement;
    private options: CommentInputOptions;
    private box: HTMLElement;
    private host: HTMLElement;
    private editor: MiniEditor;
    private submitButton: Button;
    private cancelButton: Button;
    private submitElement: HTMLButtonElement;
    private speech: SpeechToText;
    private speechPreview: HTMLElement;
    private liveRegion: HTMLElement;
    private committedTranscript: string = '';
    private formatToolbar: HTMLElement;
    private formatButtons: { [name: string]: HTMLButtonElement } = {};
    private linkField: HTMLInputElement;
    private disabled: boolean = false;
    private isDestroyed: boolean = false;
    /**
     * Subscribed to the inner editor's `documentChanged`. Updates the submit button.
     *
     * @returns {void}
     */
    private readonly onDocumentChanged: () => void = (): void => {
        this.updateSubmitState();
        if (this.options.onChange) {
            this.options.onChange();
        }
    };
    /**
     * Capture-phase key handler of the box.
     *
     * @param {KeyboardEvent} e - Key event.
     * @returns {void}
     */
    private readonly keyDownCapture: (e: KeyboardEvent) => void = (e: KeyboardEvent): void => {
        this.onKeyDown(e);
    };
    /**
     * Bubble-phase key handler of the box. Stops every key at the box.
     *
     * @param {KeyboardEvent} e - Key event.
     * @returns {void}
     */
    private readonly keyBubbleStop: (e: KeyboardEvent) => void = (e: KeyboardEvent): void => {
        // Keys typed in a comment box never belong to the main editor.
        e.stopPropagation();
    };

    constructor(options: CommentInputOptions) {
        this.options = options;
        this.render();
    }

    // ── Public ──────────────────────────────────────────────────────────

    /**
     * Returns the current body as HTML.
     *
     * @returns {CommentBody} Body.
     */
    public getContent(): CommentBody {
        return { format: 'html', value: this.editor ? this.editor.getHtml() : '' };
    }

    /**
     * Whether the box has no visible text.
     *
     * @returns {boolean} `true` when empty.
     */
    public isEmpty(): boolean {
        return isCommentEmpty(this.getContent());
    }

    /**
     * Replaces the body.
     *
     * @param {CommentBody} content - New body; text bodies are converted to paragraphs.
     * @returns {void}
     */
    public setContent(content: CommentBody): void {
        if (!this.editor) {
            return;
        }
        this.editor.setContent(toHtml(content));
        this.updateSubmitState();
    }

    /**
     * Clears the box.
     *
     * @returns {void}
     */
    public clear(): void {
        this.setContent({ format: 'html', value: EMPTY_HTML });
        this.hideFormatToolbar();
        this.setSpeechPreview('');
    }

    /**
     * Focuses the box with the caret at the end.
     *
     * @returns {void}
     */
    public focus(): void {
        if (this.editor && !this.disabled) {
            this.editor.focusView();
        }
    }

    /**
     * Enables or disables the box.
     *
     * @param {boolean} disabled - `true` to disable.
     * @returns {void}
     */
    public setDisabled(disabled: boolean): void {
        this.disabled = disabled;
        if (this.editor) {
            this.editor.setOptions({ readOnly: disabled });
        }
        if (disabled) {
            addClass([this.element], cls.CLS_COMMENT_INPUT_DISABLED);
            this.stopSpeech();
        } else {
            removeClass([this.element], cls.CLS_COMMENT_INPUT_DISABLED);
        }
        if (this.speech) {
            this.speech.disabled = disabled;
        }
        this.updateSubmitState();
    }

    /**
     * Submits the box when it has visible text.
     *
     * @returns {boolean} `true` when the body was submitted.
     */
    public submit(): boolean {
        if (this.disabled || this.isEmpty()) {
            return false;
        }
        this.stopSpeech();
        const content: CommentBody = this.getContent();
        this.options.onSubmit(content);
        return true;
    }

    /**
     * Cancels the box.
     *
     * @returns {void}
     */
    public cancel(): void {
        this.stopSpeech();
        this.hideFormatToolbar();
        if (this.options.onCancel) {
            this.options.onCancel();
        } else {
            this.clear();
        }
    }

    /**
     * Destroys the editor, the buttons and the speech control.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.isDestroyed = true;
        this.stopSpeech();
        this.box.removeEventListener('keydown', this.keyDownCapture, true);
        this.box.removeEventListener('keydown', this.keyBubbleStop, false);
        EventHandler.remove(this.host, 'mouseup', this.onSelectionGesture);
        EventHandler.remove(this.host, 'keyup', this.onSelectionGesture);
        EventHandler.remove(this.host, 'focusin', this.onFocusIn);
        EventHandler.remove(this.host, 'focusout', this.onFocusOut);
        if (this.editor) {
            this.editor.off('documentChanged', this.onDocumentChanged);
            this.editor.destroy();
            this.editor = null;
        }
        if (this.speech) {
            this.speech.destroy();
            this.speech = null;
        }
        if (this.submitButton) {
            this.submitButton.destroy();
        }
        if (this.cancelButton) {
            this.cancelButton.destroy();
        }
        if (this.element && this.element.parentNode) {
            detach(this.element);
        }
    }

    // ── Render ──────────────────────────────────────────────────────────

    private render(): void {
        const options: CommentInputOptions = this.options;
        this.element = createElement('div', {
            className: cls.CLS_COMMENT_INPUT + ' e-rte-comment-input-' + options.mode + (options.cssClass ? ' ' + options.cssClass : '')
        });
        if (options.enableRtl) {
            addClass([this.element], 'e-rtl');
        }
        if (Browser.isDevice) {
            addClass([this.element], 'e-bigger');
        }
        const row: HTMLElement = createElement('div', { className: cls.CLS_COMMENT_INPUT_ROW });
        if (options.avatar) {
            row.appendChild(options.avatar);
        }
        this.box = createElement('div', { className: cls.CLS_COMMENT_INPUT_BOX });
        this.host = createElement('div', { className: cls.CLS_COMMENT_INPUT_EDITOR });
        this.box.appendChild(this.host);
        row.appendChild(this.box);
        this.element.appendChild(row);
        this.speechPreview = createElement('div', { className: cls.CLS_COMMENT_SPEECH_PREVIEW, attrs: { 'aria-hidden': 'true' } });
        this.box.appendChild(this.speechPreview);
        this.liveRegion = createElement('div', { className: cls.CLS_COMMENT_SR_ONLY, attrs: { 'aria-live': 'polite', 'role': 'status' } });
        this.element.appendChild(this.liveRegion);
        this.renderEditor();
        this.renderFormatToolbar();
        if (isSpeechSupported()) {
            this.renderSpeech();
        }
        if (options.mode === 'send') {
            this.renderSendButton();
        } else {
            this.renderConfirmButtons();
        }
        // Capture runs before the inner editor's own key handling.
        this.box.addEventListener('keydown', this.keyDownCapture, true);
        this.box.addEventListener('keydown', this.keyBubbleStop, false);
        EventHandler.add(this.host, 'mouseup', this.onSelectionGesture, this);
        EventHandler.add(this.host, 'keyup', this.onSelectionGesture, this);
        EventHandler.add(this.host, 'focusin', this.onFocusIn, this);
        EventHandler.add(this.host, 'focusout', this.onFocusOut, this);
        this.updateSubmitState();
        if (options.autoFocus) {
            setTimeout((): void => {
                this.focus();
            }, 0);
        }
    }

    private renderEditor(): void {
        const placeholder: ExtensionDefinition<Object> = placeholderExtension.configure({
            placeholder: this.options.placeholder,
            emptyNodeClass: 'e-placeholder-is-empty',
            emptyEditorClass: 'e-placeholder-is-editor-empty',
            dataAttribute: 'data-placeholder',
            showOnlyCurrent: false,
            showOnlyWhenEditable: false,
            showOnlyWhenEditorEmpty: true
        } as Object);
        const extensions: ExtensionDefinition<Object>[] = [
            paragraphExtension, hardBreakExtension, boldExtension, italicExtension, underlineExtension,
            strikethroughExtension, inlineCodeExtension, linkExtension.configure({ openOnClick: false } as Object),
            undoRedoExtension, placeholder
        ] as ExtensionDefinition<Object>[];
        const editor: HeadlessEditor = HeadlessEditor.create({
            extensions: extensions,
            content: toHtml(this.options.value),
            contentFormat: 'html',
            enableInputRules: false,
            enableTabKey: false
        } as EditorConfig);
        editor.mount(this.host);
        this.editor = editor as unknown as MiniEditor;
        this.editor.on('documentChanged', this.onDocumentChanged);
        const content: HTMLElement = this.host.querySelector('.ProseMirror') as HTMLElement;
        if (content) {
            content.setAttribute('role', 'textbox');
            content.setAttribute('aria-multiline', 'true');
            content.setAttribute('aria-label', this.options.placeholder);
            content.setAttribute('dir', this.options.enableRtl ? 'rtl' : 'ltr');
        }
    }

    private renderFormatToolbar(): void {
        const l10n: L10n = this.options.l10n;
        this.formatToolbar = createElement('div', {
            className: cls.CLS_COMMENT_FORMAT_TOOLBAR + ' e-hidden',
            attrs: { role: 'toolbar', 'aria-label': l10n.getConstant('commentFormatToolbar') }
        });
        for (let i: number = 0; i < FORMAT_ACTIONS.length; i++) {
            const action: FormatAction = FORMAT_ACTIONS[i as number];
            const button: HTMLButtonElement = createElement('button', {
                className: 'e-btn e-flat e-icon-btn ' + cls.CLS_COMMENT_FORMAT_BTN,
                attrs: { type: 'button', 'aria-label': l10n.getConstant(action.localeKey), title: l10n.getConstant(action.localeKey),
                    'aria-pressed': 'false', 'data-format': action.name }
            }) as HTMLButtonElement;
            button.appendChild(createElement('span', { className: action.iconCss }));
            // Keep the selection in the box while the button is pressed.
            EventHandler.add(button, 'mousedown', (e: MouseEvent): void => {
                e.preventDefault();
            }, this);
            EventHandler.add(button, 'click', (): void => {
                this.applyFormat(action.name);
            }, this);
            this.formatButtons[action.name] = button;
            this.formatToolbar.appendChild(button);
        }
        this.linkField = createElement('input', {
            className: 'e-input ' + cls.CLS_COMMENT_LINK_FIELD + ' e-hidden',
            attrs: { type: 'url', placeholder: l10n.getConstant('commentLinkPlaceholder'), 'aria-label': l10n.getConstant('link') }
        }) as HTMLInputElement;
        EventHandler.add(this.linkField, 'keydown', this.onLinkFieldKeyDown, this);
        this.formatToolbar.appendChild(this.linkField);
        this.box.appendChild(this.formatToolbar);
    }

    private renderSpeech(): void {
        const l10n: L10n = this.options.l10n;
        const holder: HTMLButtonElement = createElement('button', {
            className: cls.CLS_COMMENT_MIC, attrs: { type: 'button', 'aria-label': l10n.getConstant('commentSpeech') }
        }) as HTMLButtonElement;
        this.box.appendChild(holder);
        this.speech = new SpeechToText({
            lang: this.options.lang || 'en-US',
            allowInterimResults: true,
            showTooltip: true,
            cssClass: 'e-flat e-small',
            tooltipSettings: { content: l10n.getConstant('commentSpeech'), stopContent: l10n.getConstant('commentSpeechStop') },
            onStart: (): void => {
                this.committedTranscript = '';
                this.announce(l10n.getConstant('commentSpeechListening'));
                this.focus();
            },
            onStop: (): void => {
                this.setSpeechPreview('');
            },
            onError: (args: ErrorEventArgs): void => {
                this.setSpeechPreview('');
                this.announce(l10n.getConstant('commentSpeechError') + (args && args.error ? ' (' + args.error + ')' : ''));
            },
            transcriptChanged: (args: TranscriptChangedEventArgs): void => {
                this.onTranscript(args);
            }
        });
        this.speech.appendTo(holder);
    }

    private renderSendButton(): void {
        const l10n: L10n = this.options.l10n;
        this.submitElement = createElement('button', {
            className: cls.CLS_COMMENT_SEND, attrs: { type: 'button', 'aria-label': l10n.getConstant('commentSend'), title: l10n.getConstant('commentSend') }
        }) as HTMLButtonElement;
        this.box.appendChild(this.submitElement);
        this.submitButton = new Button({ iconCss: 'e-icons e-send', cssClass: 'e-flat e-small e-icon-btn' });
        this.submitButton.appendTo(this.submitElement);
        EventHandler.add(this.submitElement, 'click', this.submit, this);
    }

    private renderConfirmButtons(): void {
        const l10n: L10n = this.options.l10n;
        const actions: HTMLElement = createElement('div', { className: cls.CLS_COMMENT_INPUT_ACTIONS });
        const submitText: string = this.options.submitLabel || l10n.getConstant('commentSave');
        const cancel: HTMLButtonElement = createElement('button', {
            className: cls.CLS_COMMENT_CANCEL, attrs: { type: 'button', 'aria-label': l10n.getConstant('commentCancel'), title: l10n.getConstant('commentCancel') }
        }) as HTMLButtonElement;
        this.submitElement = createElement('button', {
            className: cls.CLS_COMMENT_CONFIRM,
            attrs: { type: 'button', 'aria-label': submitText, title: submitText }
        }) as HTMLButtonElement;
        actions.appendChild(cancel);
        actions.appendChild(this.submitElement);
        this.element.appendChild(actions);
        if (this.options.cancelLabel) {
            this.cancelButton = new Button({ content: this.options.cancelLabel, cssClass: 'e-flat e-small' });
        } else {
            this.cancelButton = new Button({ iconCss: 'e-icons e-close', cssClass: 'e-outline e-small e-icon-btn' });
        }
        this.cancelButton.appendTo(cancel);
        if (this.options.submitLabel) {
            this.submitButton = new Button({ content: this.options.submitLabel, cssClass: 'e-primary e-small' });
        } else {
            this.submitButton = new Button({ iconCss: 'e-icons e-check', cssClass: 'e-primary e-small e-icon-btn' });
        }
        this.submitButton.appendTo(this.submitElement);
        EventHandler.add(cancel, 'click', this.cancel, this);
        EventHandler.add(this.submitElement, 'click', this.submit, this);
    }

    // ── Keyboard ────────────────────────────────────────────────────────

    /**
     * Handles the box keys in the capture phase, before the inner editor sees
     * them. Handled keys stop here; other keys reach the inner editor and are
     * stopped at the box in the bubble phase, so none reach the main editor.
     *
     * @param {KeyboardEvent} e - Key event.
     * @returns {void}
     */
    private onKeyDown(e: KeyboardEvent): void {
        if (e.target === this.linkField) {
            return;
        }
        const mod: boolean = e.ctrlKey || e.metaKey;
        const key: string = (e.key || '').toLowerCase();
        let handled: boolean = false;
        if (key === 'enter' && !e.shiftKey && !mod && !e.altKey) {
            if (this.submit() && this.options.onEnterSubmit) {
                this.options.onEnterSubmit();
            }
            handled = true;
        } else if (key === 'escape') {
            if (this.options.onEscape) {
                this.options.onEscape();
            } else {
                this.cancel();
            }
            handled = true;
        } else if (mod && !e.altKey) {
            if (key === 'z' && !e.shiftKey) {
                this.editor.commands.undo();
                handled = true;
            } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
                this.editor.commands.redo();
                handled = true;
            } else if (key === 'b' && !e.shiftKey) {
                handled = this.applyFormat('bold');
            } else if (key === 'i' && !e.shiftKey) {
                handled = this.applyFormat('italic');
            } else if (key === 'u' && !e.shiftKey) {
                handled = this.applyFormat('underline');
            } else if (key === 'x' && e.shiftKey) {
                handled = this.applyFormat('strikethrough');
            } else if (key === 'e' && !e.shiftKey) {
                handled = this.applyFormat('inlineCode');
            } else if (key === 'k' && !e.shiftKey) {
                handled = this.applyFormat('link');
            }
        }
        if (handled) {
            e.preventDefault();
            e.stopPropagation();
        }
    }

    private onLinkFieldKeyDown(e: KeyboardEvent): void {
        e.stopPropagation();
        if (e.key === 'Enter') {
            e.preventDefault();
            const href: string = this.linkField.value.trim();
            if (isSafeUrl(href) || /^www\./i.test(href)) {
                this.editor.commands.setLink({ href: /^www\./i.test(href) ? 'https://' + href : href });
            }
            this.hideLinkField();
            this.focus();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            this.hideLinkField();
            this.focus();
        }
    }

    // ── Formatting ──────────────────────────────────────────────────────

    /**
     * Applies an inline format to the selection or the typing position.
     *
     * @param {string} name - Format name.
     * @returns {boolean} `true` when the key was handled.
     */
    private applyFormat(name: string): boolean {
        if (this.disabled) {
            return false;
        }
        if (name === 'link') {
            if (this.isMarkActive('link')) {
                this.editor.commands.unsetLink();
            } else if (!this.editor.getSelection().empty) {
                this.showLinkField();
            }
        } else {
            (this.editor.commands as unknown as { [command: string]: () => boolean })[TOGGLE_COMMANDS[name as string]]();
        }
        this.updateFormatToolbar();
        return true;
    }

    private isMarkActive(mark: string): boolean {
        const marks: { type: string; state: string }[] = this.editor.getSelectionContext().marks;
        for (let i: number = 0; i < marks.length; i++) {
            if (marks[i as number].type === mark && marks[i as number].state === 'active') {
                return true;
            }
        }
        return false;
    }

    private onSelectionGesture(): void {
        this.updateFormatToolbar();
    }

    private updateFormatToolbar(): void {
        if (this.disabled) {
            return;
        }
        const selection: { empty: boolean } = this.editor.getSelection();
        if (selection.empty) {
            if (this.linkField.classList.contains('e-hidden')) {
                this.hideFormatToolbar();
            }
            return;
        }
        for (let i: number = 0; i < FORMAT_ACTIONS.length; i++) {
            const action: FormatAction = FORMAT_ACTIONS[i as number];
            const active: boolean = this.isMarkActive(action.mark);
            this.formatButtons[action.name].setAttribute('aria-pressed', active ? 'true' : 'false');
            if (active) {
                addClass([this.formatButtons[action.name]], 'e-active');
            } else {
                removeClass([this.formatButtons[action.name]], 'e-active');
            }
        }
        this.positionFormatToolbar();
    }

    private positionFormatToolbar(): void {
        removeClass([this.formatToolbar], 'e-hidden');
        const doc: Document = this.box.ownerDocument;
        const sel: Selection = doc.getSelection();
        const boxRect: DOMRect = this.box.getBoundingClientRect() as DOMRect;
        let left: number = 0;
        if (sel && sel.rangeCount > 0) {
            const rect: DOMRect = sel.getRangeAt(0).getBoundingClientRect() as DOMRect;
            left = Math.max(0, Math.min(rect.left - boxRect.left, boxRect.width - this.formatToolbar.offsetWidth));
        }
        this.formatToolbar.style.left = left + 'px';
    }

    private hideFormatToolbar(): void {
        addClass([this.formatToolbar], 'e-hidden');
        this.hideLinkField();
    }

    private showLinkField(): void {
        removeClass([this.linkField], 'e-hidden');
        this.linkField.value = '';
        // The field opens below the toolbar; keep it inside the input box.
        const boxWidth: number = this.box.clientWidth;
        const width: number = Math.min(LINK_FIELD_WIDTH, boxWidth);
        const toolbarLeft: number = parseFloat(this.formatToolbar.style.left) || 0;
        this.linkField.style.width = width + 'px';
        this.linkField.style.left = (Math.max(0, Math.min(toolbarLeft, boxWidth - width)) - toolbarLeft) + 'px';
        this.linkField.focus();
    }

    private hideLinkField(): void {
        addClass([this.linkField], 'e-hidden');
        this.linkField.value = '';
    }

    private onFocusIn(): void {
        addClass([this.element], cls.CLS_COMMENT_INPUT_FOCUSED);
    }

    private onFocusOut(e: FocusEvent): void {
        const next: Node = e.relatedTarget as Node;
        if (next && this.element.contains(next)) {
            return;
        }
        removeClass([this.element], cls.CLS_COMMENT_INPUT_FOCUSED);
        this.hideFormatToolbar();
    }

    // ── Speech ──────────────────────────────────────────────────────────

    private onTranscript(args: TranscriptChangedEventArgs): void {
        if (this.disabled) {
            return;
        }
        const transcript: string = args.transcript || '';
        if (args.isInterimResult) {
            this.setSpeechPreview(transcript.slice(this.committedTranscript.length));
            return;
        }
        let addition: string = transcript.indexOf(this.committedTranscript) === 0
            ? transcript.slice(this.committedTranscript.length) : transcript;
        this.committedTranscript = transcript;
        this.setSpeechPreview('');
        addition = addition.replace(/^\s+/, '');
        if (!addition) {
            return;
        }
        const text: string = this.editor.getText();
        const needsSpace: boolean = text.length > 0 && !/\s$/.test(text);
        // One insertText call is one undo step.
        this.editor.commands.insertText({ text: (needsSpace ? ' ' : '') + addition });
    }

    private setSpeechPreview(text: string): void {
        this.speechPreview.textContent = text;
    }

    private announce(text: string): void {
        this.liveRegion.textContent = text;
    }

    private stopSpeech(): void {
        if (this.speech && (this.speech.listeningState as string) === 'Listening') {
            this.speech.stopListening();
        }
    }

    private updateSubmitState(): void {
        const disabled: boolean = this.disabled || this.isEmpty();
        this.submitButton.disabled = disabled;
        this.submitElement.disabled = disabled;
    }
}

/**
 * Converts a body to HTML for the inner editor.
 *
 * @param {CommentBody} content - Body.
 * @returns {string} HTML.
 */
function toHtml(content?: CommentBody): string {
    if (!content || !content.value) {
        return EMPTY_HTML;
    }
    if (content.format === 'html') {
        return content.value;
    }
    const div: HTMLElement = document.createElement('div');
    const paragraphs: string[] = content.value.split('\n');
    let html: string = '';
    for (let i: number = 0; i < paragraphs.length; i++) {
        div.textContent = paragraphs[i as number];
        html += '<p>' + div.innerHTML + '</p>';
    }
    return html;
}
