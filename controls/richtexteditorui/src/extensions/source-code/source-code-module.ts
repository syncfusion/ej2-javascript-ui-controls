/**
 * Source code view module.
 *
 * Swaps the editing area for an editable `<pre><code contenteditable="plaintext-only">`
 * showing the document source in the format selected by `valueFormat` (JSON, HTML
 * or Markdown). On close the source is parsed, sanitized and validated, then
 * assigned to the document.
 */
// why: the pipeline walks the user document tree by its own keys, by design
/* eslint-disable security/detect-object-injection */
// why: dynamic member access on the cleaned document tree is the purpose of
// the pipeline; every key comes from Object.keys or the LooseNode being walked.

import { CommandPipeline, WorkflowResult } from '../../controller/command-pipeline';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { sanitizeHtml, sanitizeAttributeValue } from '../../common/services/html-sanitizer';
import * as classes from '../../base/classes';
import * as events from '../../common/constant';
import { htmlBeautify } from './html-beautify';
import { jsonBeautify } from './json-beautify';

/**
 * One item the JSON sanitizer removed.
 *
 * @hidden
 */
interface SourceCodeSanitizedItem {
    kind: 'element' | 'attribute' | 'style';
    name: string;
    reason: string;
}

/**
 * Loose shape of a document node while it is being cleaned. The real
 * `EditorDocument` union is too narrow for arbitrary user JSON.
 *
 * @hidden
 */
interface LooseNode {
    type?: string;
    attrs?: Object;
    marks?: LooseNode[];
    text?: string;
    children?: LooseNode[];
}

/**
 * The source format resolved from `valueFormat` when the view opens.
 *
 * @hidden
 */
export type SourceFormat = 'Json' | 'Html' | 'Markdown';

/**
 * Renders and owns the source code view for one editor.
 *
 * @hidden
 */
export class SourceCodeView {
    /**
     * Whether the source code view is currently open.
     *
     * @hidden
     */
    public isOpen: boolean = false;

    private parent: RichTextEditorUI;
    private container: HTMLElement | null = null;
    private banner: HTMLElement | null = null;
    private code: HTMLElement | null = null;
    private openedText: string = '';
    private format: SourceFormat = 'Json';

    constructor(parent: RichTextEditorUI) {
        this.parent = parent;
        const pipeline: CommandPipeline = this.parent.editorController.getPipeline();
        pipeline.registerHandler('showSourceCode', { run: (): void => { this.runShow(); } });
        pipeline.registerHandler('hideSourceCode', {
            run: (value: unknown): WorkflowResult => this.runHide(value as { source: string })
        });
        this.parent.on(events.sourceCodeToggle, this.onToggle, this);
        this.parent.on(events.modelChanged, this.onModelChanged, this);
        this.parent.on(events.editorKeydown, this.onEditorKeydown, this);
        this.parent.on(events.destroy, this.destroy, this);
    }

    /**
     * Subscribed to the component's `editorKeydown`. Toggles the view on the
     * `source-code` key binding (`Ctrl+Shift+H` by default, overridable
     * through `keyBindings`). The keydown is forwarded only while the
     * selection is inside the editor; inside the open view the module's own
     * `onViewKeydown` handles the same key.
     *
     * @param {EditorKeydownPayload} args - The forwarded keydown payload.
     * @returns {void}
     */
    private onEditorKeydown: (args: EditorKeydownPayload) => void = (args: EditorKeydownPayload): void => {
        if (!args || this.parent.isDestroyed || this.parent.enabled === false) {
            return;
        }
        const event: KeyboardEvent = args.originalEvent;
        if (!this.matchesSourceCodeBinding(event)) {
            return;
        }
        event.preventDefault();
        this.toggle();
    };

    /**
     * Keydown listener on the open view's editable `code` element: the same
     * binding toggles the view closed.
     *
     * @param {KeyboardEvent} event - The native keydown.
     * @returns {void}
     */
    private onViewKeydown: (event: KeyboardEvent) => void = (event: KeyboardEvent): void => {
        if (this.parent.isDestroyed || this.parent.enabled === false) {
            return;
        }
        if (!this.matchesSourceCodeBinding(event)) {
            return;
        }
        event.preventDefault();
        this.toggle();
    };

    /**
     * Checks the native event against the resolved `source-code` binding.
     *
     * @param {KeyboardEvent} event - The native keydown.
     * @returns {boolean} Whether the event matches `Ctrl+Shift+H` (or the override).
     */
    private matchesSourceCodeBinding(event: KeyboardEvent): boolean {
        const binding: string | undefined = KeyBindingRegistry.getResolvedKeyBinding(this.parent, 'source-code');
        if (!binding) {
            return false;
        }
        const tokens: string[] = binding.toLowerCase().split('+');
        const key: string = tokens[tokens.length - 1];
        const modifiers: string[] = tokens.slice(0, -1);
        const keyMatches: boolean = key === event.key.toLowerCase();
        const ctrlRequired: boolean = modifiers.indexOf('ctrl') !== -1;
        const shiftRequired: boolean = modifiers.indexOf('shift') !== -1;
        const altRequired: boolean = modifiers.indexOf('alt') !== -1;
        return keyMatches
            && event.ctrlKey === ctrlRequired
            && event.shiftKey === shiftRequired
            && event.altKey === altRequired;
    }

    /**
     * Toggles the view: shows when closed, hides (applies) when open.
     *
     * @returns {void}
     */
    private toggle(): void {
        if (this.isOpen) {
            this.hide(true);
        } else {
            this.show(true);
        }
    }

    /**
     * Subscribed to the component's `modelChanged`. A `value` set while the
     * view is open refreshes the view and discards unapplied edits (owner
     * decision Q9); `enable: false` closes the view without applying; a
     * `readonly` change re-syncs the editability of the open view.
     *
     * @param {ModelChangePayload} e - The model change payload.
     * @returns {void}
     */
    private onModelChanged: (e: ModelChangePayload) => void = (e: ModelChangePayload): void => {
        if (!e) {
            return;
        }
        /* The component observer sends `{ newProp, oldProp }`; the editor core
        observer sends `{ newProperties, oldProperties }`. Accept both. */
        const changed: { enabled?: boolean; readOnly?: boolean; value?: unknown } =
            e.newProperties || e.newProp || {};
        if (!isNullOrUndefined(changed.enabled) && changed.enabled === false && this.isOpen) {
            /* Close without applying: the component cannot accept input. */
            this.discardAndClose();
            return;
        }
        if (!isNullOrUndefined(changed.value) && this.isOpen) {
            /* The core applies the incoming value asynchronously; wait one tick
            so the document actually holds the new content before re-reading. */
            window.setTimeout((): void => { this.refreshFromDocument(); }, 0);
            return;
        }
        if (!isNullOrUndefined(changed.readOnly) && this.isOpen) {
            this.syncEditableState();
        }
    };

    /**
     * Discards unapplied edits and closes the view without applying.
     *
     * @returns {void}
     */
    private discardAndClose(): void {
        this.closeView();
        this.hideBanner();
    }

    /**
     * Refreshes the source text from the current document, discarding any
     * unapplied edits (Q9: the incoming `value` is authoritative).
     *
     * @returns {void}
     */
    private refreshFromDocument(): void {
        if (!this.isOpen || isNullOrUndefined(this.code)) {
            return;
        }
        const source: string = this.readSource();
        this.openedText = source;
        this.code.textContent = source;
        this.hideBanner();
    }

    /**
     * Re-syncs `contenteditable` after a `readonly` change while open. The
     * view opens non-editable in readonly mode and never applies on close.
     *
     * @returns {void}
     */
    private syncEditableState(): void {
        if (isNullOrUndefined(this.code)) {
            return;
        }
        if (this.parent.readOnly) {
            this.code.setAttribute('contenteditable', 'false');
        } else {
            this.code.setAttribute('contenteditable', 'plaintext-only');
        }
    }

    /**
     * Sets the aria-label to the localized, format-aware text.
     *
     * @returns {void}
     */
    private updateAriaLabel(): void {
        if (isNullOrUndefined(this.code)) {
            return;
        }
        const labelKey: string = this.format === 'Json' ? 'sourceCodeJsonAriaLabel'
            : this.format === 'Html' ? 'sourceCodeHtmlAriaLabel' : 'sourceCodeMarkdownAriaLabel';
        const localized: string = this.parent.localeObj ? this.parent.localeObj.getConstant(labelKey) : '';
        this.code.setAttribute('aria-label', localized || this.format + ' source code');
    }

    /**
     * Opens the source code view.
     *
     * @param {boolean} isInteracted - `true` when opened by the toolbar or the
     * keyboard shortcut, `false` for the `commands()` API.
     * @returns {void}
     * @hidden
     */
    public show(isInteracted: boolean): void {
        if (this.isOpen || isNullOrUndefined(this.parent.baseEditorCore)) {
            return;
        }
        this.parent.editorController.run(this.parent, { command: 'showSourceCode', source: isInteracted ? 'toolbar' : 'api' });
    }

    /**
     * Closes the source code view and applies the edited source.
     *
     * @param {boolean} isInteracted - `true` when closed by the toolbar or the
     * keyboard shortcut, `false` for the `commands()` API.
     * @returns {void}
     * @hidden
     */
    public hide(isInteracted: boolean): void {
        if (!this.isOpen || isNullOrUndefined(this.parent.baseEditorCore)) {
            return;
        }
        this.parent.editorController.run(this.parent, {
            command: 'hideSourceCode',
            value: { source: this.code ? this.code.textContent || '' : '' },
            source: isInteracted ? 'toolbar' : 'api'
        });
    }

    private runShow(): void {
        this.openView();
        this.closePopups();
    }

    private runHide(value: { source: string }): WorkflowResult {
        if (this.code && value && typeof value.source === 'string' && this.code.textContent !== value.source) {
            this.code.textContent = value.source;
        }
        if (!this.apply()) {
            /* Parse, validation or event cancel: the view stays open. */
            return { status: 'aborted', reason: 'invalid source' };
        }
        const changed: boolean = this.hasChanges();
        this.closeView();
        this.hideBanner();
        return { documentChanged: changed };
    }

    /**
     * Removes the view DOM and listeners.
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        this.closeView();
        if (this.code) {
            this.code.removeEventListener('beforeinput', this.onBeforeInput);
            this.code.removeEventListener('keydown', this.onViewKeydown);
        }
        if (this.container && this.container.parentNode) {
            this.container.parentNode.removeChild(this.container);
        }
        this.container = null;
        this.banner = null;
        this.code = null;
        this.parent.off(events.sourceCodeToggle, this.onToggle);
        this.parent.off(events.modelChanged, this.onModelChanged);
        this.parent.off(events.editorKeydown, this.onEditorKeydown);
        this.parent.off(events.destroy, this.destroy);
    }

    private onToggle(args: { operation: 'show' | 'hide' | 'toggle'; isInteracted: boolean }): void {
        const open: boolean = args.operation === 'show' || (args.operation === 'toggle' && !this.isOpen);
        if (open) {
            this.show(args.isInteracted);
        } else {
            this.hide(args.isInteracted);
        }
    }

    private openView(): void {
        this.format = this.resolveFormat();
        const source: string = this.readSource();
        this.openedText = source;
        this.ensureDom();
        if (this.code) {
            this.code.textContent = source;
        }
        this.isOpen = true;
        this.parent.element.classList.add(classes.SOURCE_CODE_ENABLED);
        const contentContainer: HTMLElement = this.parent.element.querySelector(
            '.e-rte-ui-content-container') as HTMLElement;
        /* Measure before hiding: a hidden element reports a zero height. */
        const contentHeight: number = contentContainer.getBoundingClientRect().height;
        contentContainer.style.display = 'none';
        this.container.style.display = '';
        if (contentHeight > 0) {
            this.container.style.minHeight = contentHeight + 'px';
        }
        this.updateToolbar(true);
        this.syncEditableState();
        this.updateAriaLabel();
        this.focusView();
        this.parent.notify(events.sourceCodeStateChanged, { open: true });
    }

    private closeView(): void {
        if (isNullOrUndefined(this.container)) {
            this.isOpen = false;
            return;
        }
        this.parent.element.classList.remove(classes.SOURCE_CODE_ENABLED);
        const contentContainer: HTMLElement = this.parent.element.querySelector(
            '.e-rte-ui-content-container') as HTMLElement;
        contentContainer.style.display = '';
        this.container.style.display = 'none';
        this.isOpen = false;
        this.updateToolbar(false);
        this.parent.notify(events.sourceCodeStateChanged, { open: false });
        if (!this.parent.isDestroyed && this.parent.enabled !== false) {
            this.parent.focusIn();
        }
    }

    /**
     * Disables every other toolbar item while the view is open (custom items
     * included, like the legacy editor) and restores them on close. The
     * `SourceCode` button stays enabled and, like the legacy editor, swaps
     * between the `e-source-code` and `e-preview` icons while the view is
     * open, reporting its state through `aria-pressed`.
     *
     * @param {boolean} open - Whether the view is opening.
     * @returns {void}
     */
    private updateToolbar(open: boolean): void {
        const renderer: ToolbarRendererStub = this.parent.toolbarModule.mainToolbar.getRenderer();
        const items: string[] = this.parent.toolbarSettings.items as string[];
        const otherItems: string[] = items.filter((item: string): boolean => item !== 'SourceCode');
        const enabled: boolean = !open && !this.parent.readOnly && this.parent.enabled !== false;
        renderer.enableToolbarItems(otherItems, enabled);
        /* The whole-toolbar disable (ej2Toolbar.disable) is not used here: it
        adds `e-overlay` to the toolbar root, whose CSS rule applies
        `pointer-events: none` to every child including the SourceCode button,
        so a re-enabled button would not receive clicks. Per-item disabling
        keeps the toggle clickable. */
        if (!this.parent.readOnly && this.parent.enabled !== false) {
            renderer.enableToolbarItems(['SourceCode'], true);
        }
        const button: HTMLElement = this.parent.element.querySelector(
            '#' + this.parent.element.id + '_toolbar_SourceCode') as HTMLElement
            || this.parent.element.querySelector('[data-id="SourceCode"]') as HTMLElement
            || this.parent.element.querySelector('.e-source-code-btn') as HTMLElement;
        if (button) {
            if (open) {
                button.setAttribute('aria-pressed', 'true');
            } else {
                button.removeAttribute('aria-pressed');
            }
            const icon: Element = button.querySelector('.e-source-code, .e-preview');
            icon.classList.toggle('e-source-code', !open);
            icon.classList.toggle('e-preview', open);
        }
    }

    /**
     * Closes quick toolbars, the slash popup and open dialogs, mirroring what
     * readonly mode does.
     *
     * @returns {void}
     */
    private closePopups(): void {
        if (this.parent.quickToolbarModule) {
            this.parent.quickToolbarModule.hideQuickToolbars();
        }
        if (this.parent.slashCommandModule) {
            this.parent.slashCommandModule.mentionPopup.hide();
        }
    }

    /**
     * Moves focus into the source view with the caret at the start.
     *
     * @returns {void}
     */
    private focusView(): void {
        this.code.focus();
        const selection: Selection = window.getSelection();
        const range: Range = document.createRange();
        range.selectNodeContents(this.code);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
    }

    /**
     * Apply pipeline (spec §7.5): change check → parse → sanitize →
     * validate → assign. Returns `false` when the view must stay open
     * (parse error or validation error).
     *
     * @returns {boolean} Whether the source was applied.
     */
    private apply(): boolean {
        if (isNullOrUndefined(this.code) || this.parent.readOnly) {
            return true;
        }
        const text: string = this.code.textContent || '';
        if (text === this.openedText) {
            return true;
        }
        let value: string = text;
        let doc: LooseNode | null = null;
        try {
            if (this.format === 'Json') {
                const parsed: ApplyStep = parseJsonSource(text);
                if (parsed.error) {
                    this.showBanner(parsed.error);
                    return false;
                }
                const sanitizeResult: SanitizeResult = sanitizeJsonDocument(parsed.doc);
                doc = sanitizeResult.doc;
            } else if (this.format === 'Html') {
                value = sanitizeHtml(text).html;
            }
            /* Markdown is assigned as-is: the headless `setMarkdown` path
            parses and validates it. */
        } catch (e) {
            this.showBanner(e.message);
            return false;
        }
        const applied: boolean = this.assignSource(value, doc);
        if (!applied) {
            this.showBanner('The source could not be applied.');
            return false;
        }
        return true;
    }

    /**
     * Assigns the cleaned source to the document through the existing public
     * assignment path, which validates against the schema and dispatches one
     * transaction.
     *
     * @param {string} value - The cleaned source text.
     * @param {LooseNode} doc - The parsed JSON document, when the format is JSON.
     * @returns {boolean} Whether the assignment succeeded.
     */
    private assignSource(value: string, doc: LooseNode | null): boolean {
        const core: RichTextEditorUI = this.parent;
        if (this.format === 'Json' && doc) {
            return core.baseEditorCore.editor.setDocument(doc as unknown as DocumentRootStub);
        }
        if (this.format === 'Html') {
            return core.baseEditorCore.editor.setContent(value);
        }
        return core.baseEditorCore.editor.setMarkdown(value);
    }

    /**
     * Shows the error banner. The view stays open.
     *
     * @param {string} message - The error text.
     * @returns {void}
     */
    private showBanner(message: string): void {
        if (this.banner) {
            this.banner.textContent = message;
            this.banner.style.display = '';
        }
    }

    /**
     * Hides the error banner.
     *
     * @returns {void}
     */
    private hideBanner(): void {
        if (this.banner) {
            this.banner.textContent = '';
            this.banner.style.display = 'none';
        }
    }

    private hasChanges(): boolean {
        if (isNullOrUndefined(this.code)) {
            return false;
        }
        return this.code.textContent !== this.openedText;
    }

    /**
     * Resolves the session format from `valueFormat`. Markdown falls back to
     * HTML when the Markdown extension is not loaded. Presence is checked by
     * name: `getMarkdown()` also returns `''` for an empty document, so an
     * empty result cannot mean the extension is missing.
     *
     * @returns {SourceFormat} The resolved format.
     */
    private resolveFormat(): SourceFormat {
        if (this.parent.valueFormat === 'markdown') {
            const loaded: string[] = this.parent.getLoadedExtensionNames();
            return loaded.indexOf('markdown') !== -1 ? 'Markdown' : 'Html';
        }
        if (this.parent.valueFormat === 'html') {
            return 'Html';
        }
        return 'Json';
    }

    private readSource(): string {
        if (this.format === 'Json') {
            return jsonBeautify(this.parent.getDocument());
        }
        if (this.format === 'Html') {
            return htmlBeautify(this.parent.getHtml());
        }
        return this.parent.baseEditorCore.editor.getMarkdown();
    }

    /**
     * The editor shell (`.e-rte-ui-container`). The source view is a child of
     * this element, next to the content container, not of the component root.
     *
     * @returns {HTMLElement} The shell element.
     */
    private shellElement(): HTMLElement {
        return this.parent.rootElement;
    }

    private ensureDom(): void {
        if (!isNullOrUndefined(this.container)) {
            return;
        }
        this.container = this.parent.createElement('div', { className: classes.SOURCE_CODE_CONTAINER });
        this.banner = this.parent.createElement('div', {
            className: classes.SOURCE_CODE_BANNER, attrs: { role: 'alert' }
        });
        this.banner.style.display = 'none';
        const pre: HTMLElement = this.parent.createElement('pre', { className: classes.SOURCE_CODE_PRE });
        this.code = this.parent.createElement('code', {
            className: classes.SOURCE_CODE_CODE,
            attrs: {
                contenteditable: 'plaintext-only',
                role: 'textbox',
                'aria-multiline': 'true',
                'aria-label': 'source code',
                spellcheck: 'false',
                autocorrect: 'off',
                autocapitalize: 'off',
                translate: 'no',
                dir: 'ltr'
            }
        });
        pre.appendChild(this.code);
        this.container.appendChild(this.banner);
        this.container.appendChild(pre);
        this.container.style.display = 'none';
        this.shellElement().appendChild(this.container);
        /* `contenteditable="plaintext-only"` is unsupported in Firefox; the
        `beforeinput` guard strips rich input there. */
        this.code.addEventListener('beforeinput', this.onBeforeInput);
        this.code.addEventListener('keydown', this.onViewKeydown);
    }

    /**
     * Strips non-plain-text insertions (drop, format-paste and similar input
     * types) from the editable source. Redundant where `plaintext-only` is
     * honoured, which is why the guard is cheap.
     *
     * @param {Event} evt - The `beforeinput` event.
     * @returns {void}
     */
    private onBeforeInput(evt: Event): void {
        const inputEvent: InputEvent = evt as InputEvent;
        if (inputEvent.inputType === 'insertFromDrop' || inputEvent.inputType === 'insertParagraph') {
            /* Allow the default: a newline is plain text inside the view. */
            return;
        }
        if (typeof inputEvent.dataTransfer !== 'undefined' && inputEvent.dataTransfer
            && inputEvent.dataTransfer.types && inputEvent.dataTransfer.types.indexOf('text/html') !== -1) {
            evt.preventDefault();
            document.execCommand('insertText', false, inputEvent.dataTransfer.getData('text/plain'));
        }
    }
}

/**
 * Minimal shape of the toolbar renderer used to disable/restore items.
 *
 * @hidden
 */
interface ToolbarRendererStub {
    enableToolbarItems(items: string[], enable: boolean): void;
    ej2Toolbar: { disable(disable: boolean): void };
}

/**
 * Structural alias for the headless `DocumentRoot` argument type.
 *
 * @hidden
 */
type DocumentRootStub = Parameters<typeof import('@syncfusion/ej2-headless-editor').HeadlessEditor.prototype.setDocument>[0];

/**
 * Result of parsing a JSON source text.
 *
 * @hidden
 */
interface ApplyStep {
    doc: LooseNode;
    error: string;
}

/**
 * Component `modelChanged` payload (subset the module consumes).
 *
 * @hidden
 */
interface ModelChangePayload {
    newProperties?: { enabled?: boolean; readOnly?: boolean; value?: unknown };
    newProp?: { enabled?: boolean; readOnly?: boolean; value?: unknown };
    oldProperties?: Object;
    oldProp?: Object;
}

/**
 * Component `editorKeydown` payload.
 *
 * @hidden
 */
interface EditorKeydownPayload {
    originalEvent?: KeyboardEvent;
    action?: string;
}

/**
 * Result of sanitizing a JSON document.
 *
 * @hidden
 */
interface SanitizeResult {
    doc: LooseNode;
    removed: SourceCodeSanitizedItem[];
}

/**
 * Parses a JSON source and checks the document root shape.
 *
 * @param {string} text - The raw JSON text.
 * @returns {ApplyStep} The parsed document, or an error message.
 */
function parseJsonSource(text: string): ApplyStep {
    let parsed: unknown;
    try {
        parsed = JSON.parse(text);
    } catch (e) {
        return { doc: null, error: 'Invalid JSON: ' + String(e && e.message ? e.message : e) };
    }
    if (isNullOrUndefined(parsed) || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { doc: null, error: 'Invalid JSON: the source must be an object.' };
    }
    const root: { type?: string; children?: unknown[]; schemaVersion?: number } = parsed as {
        type?: string; children?: unknown[]; schemaVersion?: number
    };
    if (root.type !== 'document') {
        return { doc: null, error: 'Invalid JSON: the root must have type "document".' };
    }
    if (!Array.isArray(root.children)) {
        return { doc: null, error: 'Invalid JSON: the root must have a children array.' };
    }
    return { doc: root as LooseNode, error: '' };
}

/**
 * Sanitizes a parsed JSON document: unknown nodes, empty text nodes and
 * unsafe attributes are removed and recorded. Deeply invalid structures are
 * left for `setDocument` to reject.
 *
 * @param {Object} doc - The parsed document.
 * @returns {SanitizeResult} The cleaned document and what was removed.
 */
function sanitizeJsonDocument(doc: LooseNode): SanitizeResult {
    const removed: SourceCodeSanitizedItem[] = [];
    const cleaned: LooseNode = cleanNode(doc, removed);
    return { doc: cleaned, removed: removed };
}

/**
 * Recursively cleans one node of the document tree.
 *
 * @param {Object} node - The node to clean.
 * @param {SourceCodeSanitizedItem[]} removed - Accumulated removals.
 * @returns {Object | null} The cleaned node, or `null` when the node must go.
 */
function cleanNode(node: LooseNode, removed: SourceCodeSanitizedItem[]): LooseNode | null {
    if (isNullOrUndefined(node) || typeof node !== 'object') {
        return null;
    }
    if (typeof node.type !== 'string' || node.type.length === 0) {
        removed[removed.length] = { kind: 'element', name: String(node.type), reason: 'unknown node type' };
        return null;
    }
    /* A text node without text carries nothing. */
    if (node.type === 'text' && typeof node.text !== 'string') {
        removed[removed.length] = { kind: 'element', name: 'text', reason: 'empty text node' };
        return null;
    }
    const clone: LooseNode = {
        type: node.type,
        attrs: sanitizeNodeAttributes(node.type, node.attrs, removed),
        marks: []
    };
    if (typeof node.text === 'string') {
        clone.text = node.text;
    }
    if (Array.isArray(node.marks)) {
        for (let i: number = 0; i < node.marks.length; i++) {
            const mark: LooseNode = node.marks[i];
            if (isNullOrUndefined(mark) || typeof mark.type !== 'string' || mark.type.length === 0) {
                removed[removed.length] = { kind: 'attribute', name: 'marks[' + i + ']', reason: 'invalid mark' };
                continue;
            }
            clone.marks[clone.marks.length] = {
                type: mark.type,
                attrs: sanitizeNodeAttributes(mark.type, mark.attrs, removed)
            };
        }
    }
    if (Array.isArray(node.children)) {
        const children: LooseNode[] = [];
        for (let i: number = 0; i < node.children.length; i++) {
            const child: LooseNode | null = cleanNode(node.children[i], removed);
            if (child !== null) {
                children[children.length] = child;
            }
        }
        clone.children = children;
    }
    return clone;
}

/**
 * Sanitizes the attribute bag of one node or mark.
 *
 * @param {string} type - The node or mark type, for the removal record.
 * @param {Object} attrs - The raw attribute bag.
 * @param {SourceCodeSanitizedItem[]} removed - Accumulated removals.
 * @returns {Object} The cleaned attribute bag.
 */
function sanitizeNodeAttributes(type: string, attrs: Object, removed: SourceCodeSanitizedItem[]): Object {
    const cleaned: { [key: string]: unknown } = {};
    if (isNullOrUndefined(attrs) || typeof attrs !== 'object') {
        return cleaned;
    }
    const keys: string[] = Object.keys(attrs);
    for (let i: number = 0; i < keys.length; i++) {
        const key: string = keys[i];
        const raw: unknown = (attrs as { [key: string]: unknown })[key];
        if (typeof raw === 'string') {
            const value: string | null = sanitizeAttributeValue(key, raw);
            if (value === null) {
                removed[removed.length] = { kind: 'attribute', name: type + '.' + key, reason: 'unsafe value' };
                continue;
            }
            cleaned[key] = value;
            continue;
        }
        cleaned[key] = raw;
    }
    return cleaned;
}
