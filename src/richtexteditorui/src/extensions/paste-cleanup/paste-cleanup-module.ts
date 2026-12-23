/**
 * Paste cleanup controller - the Rich Text Editor side of the paste pipeline.
 *
 * Responsibilities (UI and lifecycle only; all content rules live in `pipeline/`
 * and `normalizers/`):
 * - Reads the raw clipboard once, in a capture-phase `paste` listener, so the
 *   pipeline can use metadata the headless security sanitizer removes (style
 *   sheets, RTF pictures, IDE language) without ever parsing raw HTML into output.
 * - Hands HTML, prompt-resumed and plain-text-mode pastes to the headless
 *   `editor.paste()` API, so they go through ProseMirror's paste path once
 *   (`transformHTML` hook, block-container normalization, table-aware paste,
 *   one undo step). Text-only pastes without a mode keep the native event.
 * - Shows the paste-mode prompt (`pasteCleanupSettings.prompt`).
 * - Implements the headless `EditorConfig.clipboard.transformHTML` hook.
 * - Raises `beforePasteCleanup` / `afterPasteCleanup`.
 * - Starts the upload (or local finalization) of local images after insertion.
 */

import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { ClipboardContent, HeadlessEditor, imageUploadPluginKey } from '@syncfusion/ej2-headless-editor';
import { ImageSettingsModel } from '../../richtexteditor-ui/model/image-settings-model';
import { PasteCleanupArgs, PastedImageInfo } from '../../common/interface';
import * as constant from '../../common/constant';
import { RadioButton } from '@syncfusion/ej2-buttons';
import { EditorDialog } from '../../base/renderer/editor-dialog';
import {
    IClipboardContext, IImagePolicy, IPasteResult, IResolvedPasteSettings, PasteMode, PasteSource, ISourceNormalizer,
    IPasteDiagnostics, IPasteDiagnosticsReport, IProtectedSelectors
} from './pipeline/types';
import { NormalizerRegistry, IDetection } from './pipeline/source-detector';
import { createDefaultRegistry } from './normalizers/index';
import { runPastePipeline } from './pipeline/pipeline';
import { resolvePasteSettings, resolveMode } from './pipeline/paste-settings';
import { resolveInlineStyleProperties } from '../../common/inline-style-properties';
import { lengthToPixels } from './pipeline/unit-normalizer';
import { extractBaseUrl, parseInert } from './pipeline/parser';
import { sanitizeTree } from './pipeline/sanitizer';
import { createDiagnostics, redactSource } from './pipeline/diagnostics';
import { uploadExistingImage } from '../image/upload/headless-upload-api';
import { markPastedUpload } from '../image/upload/pasted-upload-tracker';

/**
 * Options of `pasteCleanupExtension`.
 * @hidden
 */
export interface PasteCleanupOptions {
    /** Collects diagnostics (source, rules, sanitizer actions, image classification, timings). */
    debug?: boolean;
    /** Receives diagnostics when `debug` is true. Without it, a redacted report is kept on `lastDiagnostics`. */
    onDiagnostics?: (diagnostics: IPasteDiagnostics) => void;
    /** Additional source normalizers registered on top of the built-in ones. */
    normalizers?: ISourceNormalizer[];
}

/** Marker for events re-dispatched by this module. */
const SYNTHETIC_EVENTS: WeakSet<Event> = new WeakSet<Event>();

/** Snapshot captured by the capture-phase listener for the next `transformHTML` call. */
interface IPendingPaste {
    readonly clipboard: IClipboardContext;
    readonly forcedSource?: PasteSource;
    readonly mode?: PasteMode;
    readonly time: number;
}

/**
 * Reads an `imageSettings` dimension in pixels.
 *
 * @param {number | string} value - Setting value.
 * @returns {number | null} Pixels.
 */
function pixels(value: unknown): number | null {
    if (value === null || value === undefined || value === 'auto') {
        return null;
    }
    const result: number | null = lengthToPixels(value as string | number);
    return result !== null && result > 0 ? result : null;
}

/**
 * Builds the image policy from `imageSettings`.
 *
 * @param {ImageSettingsModel} settings - Image settings.
 * @returns {IImagePolicy} Policy.
 * @hidden
 */
export function createImagePolicy(settings: ImageSettingsModel | null | undefined): IImagePolicy {
    const source: ImageSettingsModel = settings || {};
    const dimension: { [key: string]: unknown } = (source.dimension || {}) as { [key: string]: unknown };
    const allowed: string[] = (source.allowedTypes || []).map((type: string): string => {
        const value: string = String(type).trim().toLowerCase();
        return value.charAt(0) === '.' ? value : '.' + value;
    });
    return Object.freeze({
        allowedTypes: allowed,
        maxFileSize: typeof source.maxFileSize === 'number' ? source.maxFileSize : 30000000,
        saveFormat: source.saveFormat === 'Base64' ? 'Base64' : 'Blob',
        upload: !!source.uploadUrl,
        display: source.display === 'break' ? 'break' : 'inline',
        width: pixels(dimension.width),
        height: pixels(dimension.height),
        minWidth: pixels(dimension.minWidth),
        maxWidth: pixels(dimension.maxWidth),
        minHeight: pixels(dimension.minHeight),
        maxHeight: pixels(dimension.maxHeight)
    }) as IImagePolicy;
}

/** How long after Ctrl/Cmd+Shift+V a paste counts as a plain-text paste (ms). */
const PLAIN_PASTE_WINDOW: number = 1000;

/**
 * Tests whether the whole text is one URL (same rule as the link module, which
 * owns URL pastes).
 *
 * @param {string} text - Trimmed clipboard text.
 * @returns {boolean} True for a lone URL.
 */
function isUrlLike(text: string): boolean {
    if (!text || /\s/.test(text)) {
        return false;
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(text) || /^www\./i.test(text) || /^[/?#]/.test(text)) {
        return true;
    }
    // Bare domain with an optional path: `example.com/page`.
    const host: string = text.split(/[/?#]/)[0];
    const labels: string[] = host.split('.');
    if (labels.length < 2 || !/^[a-z]{2,}$/i.test(labels[labels.length - 1])) {
        return false;
    }
    for (let i: number = 0; i < labels.length; i++) {
        if (!/^[\w-]+$/.test(labels[i as number])) {
            return false;
        }
    }
    return true;
}

/**
 * Paste cleanup controller bound to one editor.
 * @hidden
 */
export class PasteCleanupModule {
    private parent: RichTextEditorUI;
    private readonly options: PasteCleanupOptions;
    private readonly registry: NormalizerRegistry;
    private settings: IResolvedPasteSettings;
    private pending: IPendingPaste | null = null;
    private dialog: EditorDialog | null = null;
    private radioInstances: RadioButton[] = [];
    private attachedElement: HTMLElement | null = null;
    private readonly objectUrls: string[] = [];
    private uploadTimer: number = 0;
    private fileReceivedBound: boolean = false;
    private isDestroyed: boolean = false;
    private readonly captureHandler: (event: ClipboardEvent) => void;
    private readonly keydownHandler: (event: KeyboardEvent) => void;
    /** Time of the last Ctrl/Cmd+Shift+V, which asks for a plain-text paste. */
    private plainPasteRequestedAt: number = 0;
    /** Schema hash the protected selectors below were read for. */
    private schemaHash: string = '';
    /** Schema-protected selectors, read once per schema. */
    private protectedSelectors: IProtectedSelectors | null = null;
    /**
     * Redacted report of the last paste when `debug` is on and no `onDiagnostics` callback is set.
     *
     * @hidden
     */
    public lastDiagnostics: IPasteDiagnosticsReport | null = null;

    constructor(parent: RichTextEditorUI, options?: PasteCleanupOptions) {
        this.parent = parent;
        this.options = options || {};
        this.registry = createDefaultRegistry();
        const extra: ISourceNormalizer[] = this.options.normalizers || [];
        for (let i: number = 0; i < extra.length; i++) {
            this.registry.register(extra[i as number]);
        }
        this.settings = resolvePasteSettings(parent.pasteCleanupSettings);
        this.captureHandler = (event: ClipboardEvent): void => {
            this.onPasteCapture(event);
        };
        this.keydownHandler = (event: KeyboardEvent): void => {
            if ((event.ctrlKey || event.metaKey) && event.shiftKey && !event.altKey && (event.key === 'v' || event.key === 'V')) {
                this.plainPasteRequestedAt = Date.now();
            } else if (!event.shiftKey) {
                this.plainPasteRequestedAt = 0;
            }
        };
    }

    /**
     * Registers an additional source normalizer.
     *
     * @param {ISourceNormalizer} normalizer - Normalizer.
     * @returns {void}
     * @hidden
     */
    public registerNormalizer(normalizer: ISourceNormalizer): void {
        this.registry.register(normalizer);
    }

    /**
     * Wires DOM listeners and settings notifications. Called once the editor core exists.
     *
     * @returns {void}
     * @hidden
     */
    public attach(): void {
        const input: HTMLElement | null = this.parent.inputElement as HTMLElement;
        if (!input) {
            return;
        }
        this.attachedElement = input;
        input.addEventListener('paste', this.captureHandler, true);
        input.addEventListener('keydown', this.keydownHandler, true);
        this.parent.on(constant.pasteCleanupModelChanged, this.onSettingsChanged, this);
        this.bindFileReceived();
    }

    /**
     * Claims screenshot pastes before the headless image plugin. That plugin
     * inserts the preview and starts the upload in one step, which skips this
     * module's settings and creates the badge before an upload id exists.
     * Starting the upload here, then tagging the transaction, lets the badge
     * subscribe when the node view is created.
     *
     * @returns {void}
     */
    private bindFileReceived(): void {
        const editor: IFileReceivedEditor | null = this.headlessEditor();
        if (!editor || !editor.eventBus || this.fileReceivedBound) {
            return;
        }
        this.fileReceivedBound = true;
        editor.eventBus.subscribe('fileReceived', (event: { payload?: { file?: File } }): void => {
            const file: File | undefined = event && event.payload ? event.payload.file : undefined;
            if (!file || this.isDestroyed) {
                return;
            }
            const live: IFileReceivedEditor | null = this.headlessEditor();
            if (!live || typeof live.getFileHandler !== 'function') {
                return;
            }
            const uploadId: string = live.getFileHandler().startUpload(file);
            const state: { selection: { from: number }; tr: IUploadTransaction } = live.integration.getState();
            const tr: IUploadTransaction = state.tr;
            tr.setMeta(imageUploadPluginKey, { add: { uploadId: uploadId, nodePos: state.selection.from } });
            live.integration.dispatch(tr);
        }, 0);
    }

    /**
     * Headless editor, once the core exists.
     *
     * @returns {IFileReceivedEditor | null} Editor.
     */
    private headlessEditor(): IFileReceivedEditor | null {
        const core: { editor: IFileReceivedEditor } | null =
            this.parent.baseEditorCore as unknown as { editor: IFileReceivedEditor } | null;
        return core && core.editor ? core.editor : null;
    }

    /**
     * Re-resolves settings after `pasteCleanupSettings` changed. Hooks are not re-registered.
     *
     * @returns {void}
     */
    private onSettingsChanged(): void {
        this.settings = resolvePasteSettings(this.parent.pasteCleanupSettings);
    }

    /**
     * Returns the live resolved settings (for tests and diagnostics).
     *
     * @returns {IResolvedPasteSettings} Settings.
     * @hidden
     */
    public getResolvedSettings(): IResolvedPasteSettings {
        return this.settings;
    }

    /**
     * Capture-phase paste listener.
     *
     * @param {ClipboardEvent} event - Paste event.
     * @returns {void}
     */
    private onPasteCapture(event: ClipboardEvent): void {
        if (this.isDestroyed || SYNTHETIC_EVENTS.has(event) || this.parent.readOnly || this.parent.enabled === false) {
            return;
        }
        const data: DataTransfer | null = event.clipboardData;
        if (!data) {
            return;
        }
        const clipboard: IClipboardContext = readClipboard(data);
        if (!clipboard.html && !clipboard.text) {
            // Files only (screenshots): the headless upload pipeline owns this path.
            this.pending = null;
            return;
        }
        // Ctrl/Cmd+Shift+V is an explicit plain-text paste: no prompt, plain text.
        // A synthetic paste event does not carry the modifier keys, so the shortcut
        // is only honoured when the paste event itself still has them.
        // The paste that follows the shortcut is dispatched without the modifier
        // keys (tests, and some platforms), so the recent keydown is enough.
        const plainShortcut: boolean = Date.now() - this.plainPasteRequestedAt < PLAIN_PASTE_WINDOW;
        this.plainPasteRequestedAt = 0;
        if (plainShortcut) {
            this.dispatchPaste(event, clipboard, 'plainText');
            return;
        }
        // The prompt covers HTML and text pastes alike (as the classic editor does); a lone
        // URL stays with the link module, which turns it into a link.
        if (this.settings.prompt && (clipboard.html || (clipboard.text && !isUrlLike(clipboard.text.trim())))) {
            event.preventDefault();
            event.stopImmediatePropagation();
            this.showPrompt(clipboard);
            return;
        }
        this.dispatchPaste(event, clipboard, null);
    }

    /**
     * Prepares the pending snapshot and, when needed, replaces the native event with a
     * synthetic one carrying generated HTML (text pastes) or no files (HTML + files).
     *
     * @param {ClipboardEvent | null} original - Native event, or `null` when resuming after the prompt.
     * @param {IClipboardContext} clipboard - Clipboard snapshot.
     * @param {PasteMode | null} mode - Mode chosen in the prompt.
     * @returns {void}
     */
    private dispatchPaste(original: ClipboardEvent | null, clipboard: IClipboardContext, mode: PasteMode | null): void {
        let html: string = clipboard.html;
        let forcedSource: PasteSource | undefined;
        let generated: boolean = false;
        // Word and other rich sources put tab-separated rows in text/plain
        // ("1.\tFirst"). That matches the headless Markdown detector, which
        // would replace the HTML paste with plain text. Clear the text flavour
        // when real HTML is present so the HTML path wins.
        const text: string = html && (mode === 'plainText' || looksLikeOfficePlainText(clipboard.text)) ? '' : clipboard.text;
        if (!html && clipboard.text) {
            const detection: IDetection = this.registry.detect(clipboard);
            const normalizer: ISourceNormalizer = detection.normalizer.fromText ? detection.normalizer :
                (this.registry.get('plainText') as ISourceNormalizer);
            const effectiveMode: PasteMode = resolveMode(this.settings, mode);
            const plainNormalizer: ISourceNormalizer = this.registry.get('plainText') as ISourceNormalizer;
            const useNormalizer: ISourceNormalizer = effectiveMode === 'plainText' ? plainNormalizer : normalizer;
            html = useNormalizer.fromText ? useNormalizer.fromText(clipboard.text, clipboard) : '';
            forcedSource = useNormalizer.name;
            generated = true;
        }
        const snapshot: IClipboardContext = generated ? copyClipboard(clipboard, html, true) : clipboard;
        // Plain text is left to the native paste (table cells, lone URLs) unless the
        // caller asked for a mode (the prompt, or Ctrl+Shift+V).
        if (!clipboard.html && !mode) {
            this.pending = { clipboard: snapshot, forcedSource: forcedSource, mode: undefined, time: Date.now() };
            return;
        }
        const editor: IPasteEditor | null = this.parent.baseEditorCore ?
            this.parent.baseEditorCore.editor as unknown as IPasteEditor : null;
        if (!editor) {
            return;
        }
        if (original) {
            original.preventDefault();
            original.stopImmediatePropagation();
        }
        // Plain-text mode keeps tabs and runs of spaces: the original text is pasted
        // as text, without the HTML pipeline.
        if (mode === 'plainText' && clipboard.text) {
            this.pending = null;
            if (typeof editor.paste === 'function') {
                editor.paste({ text: clipboard.text, plain: true });
            } else if (editor.commands && typeof editor.commands.insertText === 'function') {
                editor.commands.insertText({ text: clipboard.text });
            }
            return;
        }
        // One paste path: ProseMirror runs `transformHTML` (this module's hook, which reads
        // `pending`), block-container normalization, `transformPasted` and `handlePaste`,
        // then dispatches one transaction tagged as a paste. No event is forwarded, so a
        // Markdown handler does not read the text flavour of an HTML paste.
        this.pending = { clipboard: snapshot, forcedSource: forcedSource, mode: mode || undefined, time: Date.now() };
        const content: string = html || snapshot.html;
        if (typeof editor.paste === 'function') {
            editor.paste({ html: content });
            this.pending = null;
            return;
        }
        // Headless releases without `paste()`: clean here and insert.
        const cleaned: string = this.transformHTML(content);
        if (cleaned && editor.commands && typeof editor.commands.insertContent === 'function') {
            editor.commands.insertContent({ content: cleaned, contentType: 'html' });
        }
    }

    /**
     * Shows the paste-mode prompt.
     *
     * @param {IClipboardContext} clipboard - Clipboard snapshot.
     * @returns {void}
     */
    private showPrompt(clipboard: IClipboardContext): void {
        const l10n: (key: string, fallback: string) => string = (key: string, fallback: string): string => {
            try {
                return (this.parent.localeObj && this.parent.localeObj.getConstant(key)) || fallback;
            } catch (_e) {
                return fallback;
            }
        };
        const choose: (mode: PasteMode | null) => void = (mode: PasteMode | null): void => {
            if (this.dialog) {
                this.dialog.hide();
            }
            if (mode && !this.isDestroyed) {
                this.dispatchPaste(null, clipboard, mode);
            }
        };
        const destroyRadios: () => void = (): void => {
            for (let i: number = 0; i < this.radioInstances.length; i++) {
                this.radioInstances[i as number].destroy();
            }
            this.radioInstances.length = 0;
        };
        if (this.dialog) {
            this.dialog.destroy();
            this.dialog = null;
        }
        const doc: Document = this.parent.element.ownerDocument || document;
        const content: HTMLElement = doc.createElement('div');
        content.className = 'e-rte-paste-prompt-content';
        const message: HTMLElement = doc.createElement('div');
        message.className = 'e-rte-paste-prompt-message';
        message.textContent = l10n('pasteCleanupPromptMessage', 'How do you want to paste this content?');
        content.appendChild(message);
        const radioGroup: HTMLElement = doc.createElement('div');
        radioGroup.className = 'e-rte-paste-prompt-options';
        const options: { id: string; label: string; value: PasteMode; checked: boolean }[] = [
            { id: 'pasteKeepFormat', label: l10n('pasteCleanupKeepFormat', 'Keep formatting'), value: 'keepFormat', checked: true },
            { id: 'pasteCleanFormat', label: l10n('pasteCleanupCleanFormat', 'Clean formatting'), value: 'cleanFormat', checked: false },
            { id: 'pastePlainText', label: l10n('pasteCleanupPlainText', 'Plain text'), value: 'plainText', checked: false }
        ];
        const wrapElements: HTMLElement[] = [];
        for (let i: number = 0; i < options.length; i++) {
            const option: { id: string; label: string; value: PasteMode; checked: boolean } = options[i as number];
            const wrap: HTMLElement = doc.createElement('div');
            wrap.className = 'e-rte-paste-prompt-option';
            const input: HTMLInputElement = doc.createElement('input');
            input.type = 'radio';
            input.id = option.id;
            input.name = 'pasteOption';
            wrap.appendChild(input);
            radioGroup.appendChild(wrap);
            wrapElements.push(wrap);
        }
        content.appendChild(radioGroup);
        let selectedMode: PasteMode = 'keepFormat';
        // Same host and overlay rules as the insert-image dialog: modal dialogs mount on
        // document.body so a short editor cannot clip them, and the overlay follows
        // dialogSettings (non-modal by default on desktop, so the editor is not dimmed).
        const overlayOptions: { isModal: boolean; zIndex: number } = this.parent.getDialogOverlayOptions();
        const target: HTMLElement = overlayOptions.isModal ? document.body : this.parent.getDialogTarget();
        this.dialog = new EditorDialog(this.parent, this.parent.element.id + '_pasteCleanupDialog', target, {
            header: l10n('pasteCleanupPrompt', 'Paste options'),
            content: content,
            width: '300px',
            height: '265px',
            isModal: overlayOptions.isModal,
            cssClass: 'e-rte-paste-prompt e-rte-ui-dialog-minheight',
            source: 'PasteCleanup',
            buttons: [
                {
                    buttonModel: {
                        content: l10n('pasteCleanupOk', 'OK'),
                        isPrimary: true,
                        cssClass: 'e-paste-ok'
                    },
                    click: (): void => {
                        destroyRadios();
                        choose(selectedMode);
                    }
                },
                {
                    buttonModel: {
                        content: l10n('pasteCleanupCancel', 'Cancel'),
                        cssClass: 'e-paste-cancel'
                    },
                    click: (): void => {
                        destroyRadios();
                        choose(null);
                    }
                }
            ],
            beforeDialogClose: (): void => {
                destroyRadios();
            }
        });
        for (let i: number = 0; i < options.length; i++) {
            const option: { id: string; label: string; value: PasteMode; checked: boolean } = options[i as number];
            const wrap: HTMLElement = wrapElements[i as number];
            const input: HTMLInputElement = wrap.querySelector('input[name="pasteOption"]') as HTMLInputElement;
            const radio: RadioButton = new RadioButton({
                label: option.label,
                name: 'pasteOption',
                value: option.value,
                checked: option.checked,
                change: (): void => {
                    selectedMode = option.value;
                    wrap.setAttribute('data-selected', 'true');
                }
            });
            radio.appendTo(input);
            this.radioInstances.push(radio);
        }
        this.dialog.show();
    }

    /**
     * Headless `transformHTML` hook. ProseMirror calls it once per HTML paste or drop.
     *
     * The input is the HTML already sanitized by the headless security boundary (it
     * removes only XSS vectors and keeps `class` / `data-*`). The pipeline reads the
     * raw clipboard (style sheets, RTF pictures, source metadata) from the `pending`
     * snapshot taken by the capture-phase listener.
     *
     * @param {string} html - HTML already sanitized by the headless security boundary.
     * @returns {string} Cleaned HTML.
     * @hidden
     */
    public transformHTML(html: string): string {
        if (this.isDestroyed) {
            return html;
        }
        const pending: IPendingPaste | null = this.pending && Date.now() - this.pending.time < 2000 ? this.pending : null;
        this.pending = null;
        const clipboard: IClipboardContext = pending ? pending.clipboard : copyClipboard(EMPTY_CLIPBOARD, '', false);
        const mode: PasteMode = resolveMode(this.settings, pending && pending.mode ? pending.mode : null);
        let value: string = html;
        const beforeArgs: PasteCleanupArgs = { value: value, source: 'PasteCleanup', mode: mode };
        this.parent.trigger('beforePasteCleanup', beforeArgs);
        if (typeof beforeArgs.value === 'string') {
            value = beforeArgs.value;
        }
        this.refreshSchemaInfo();
        const result: IPasteResult = runPastePipeline({
            sanitizedHtml: value,
            clipboard: clipboard,
            settings: this.settings,
            allowedCssProperties: this.parent.allowedCssProperties,
            images: createImagePolicy(this.parent.imageSettings),
            mode: mode,
            debug: !!this.options.debug,
            forcedSource: pending ? pending.forcedSource : undefined,
            protectedSelectors: this.protectedSelectors,
            schemaHash: this.schemaHash,
            explicitMode: !!(pending && pending.mode)
        }, this.registry);
        for (let i: number = 0; i < result.objectUrls.length; i++) {
            this.objectUrls.push(result.objectUrls[i as number]);
        }
        const images: PastedImageInfo[] = collectImageInfo(result);
        const afterArgs: PasteCleanupArgs = {
            value: result.html, source: 'PasteCleanup', pasteSource: result.source, mode: result.mode, images: images,
            filesData: result.pendingImages.length ? result.pendingImages.map((p: { file: File }): File => p.file) : null
        };
        this.parent.trigger('afterPasteCleanup', afterArgs);
        let output: string = result.html;
        if (typeof afterArgs.value === 'string' && afterArgs.value !== result.html) {
            // A value replaced by the application is sanitized again.
            output = this.resanitize(afterArgs.value);
        }
        if (result.pendingImages.length) {
            this.scheduleUploads(result);
        }
        if (this.options.debug) {
            this.report(result.diagnostics);
        }
        return output;
    }

    /**
     * Headless `transformContent` hook. Registered as a pass-through: the Rich Text
     * Editor has no ProseMirror dependency, so every rule runs at the HTML level.
     *
     * @param {ClipboardContent} content - Parsed content.
     * @returns {ClipboardContent} The same content.
     * @hidden
     */
    public transformContent(content: ClipboardContent): ClipboardContent {
        return content;
    }

    /**
     * Sanitizes HTML supplied by `afterPasteCleanup` handlers.
     *
     * @param {string} html - HTML.
     * @returns {string} Sanitized HTML.
     */
    private resanitize(html: string): string {
        const root: HTMLElement = parseInert(html);
        const allowed: string[] = resolveInlineStyleProperties(this.parent.allowedCssProperties);
        sanitizeTree(root, {
            allowedCssProperties: allowed, baseUrl: '', diagnostics: createDiagnostics(false),
            protectedSelectors: this.protectedSelectors
        });
        return root.innerHTML;
    }

    /**
     * Reads the schema hash and, when the schema changed, the schema-protected selectors
     * from the headless editor. Older headless releases without these APIs leave both empty.
     *
     * @returns {void}
     */
    private refreshSchemaInfo(): void {
        const editor: IPasteEditor | null = this.parent.baseEditorCore ?
            this.parent.baseEditorCore.editor as unknown as IPasteEditor : null;
        if (!editor || typeof editor.getSchemaHash !== 'function') {
            this.schemaHash = '';
            this.protectedSelectors = null;
            return;
        }
        const hash: string = editor.getSchemaHash();
        if (hash !== this.schemaHash || !this.protectedSelectors) {
            this.schemaHash = hash;
            this.protectedSelectors = typeof editor.getSchemaProtectedSelectors === 'function' ?
                editor.getSchemaProtectedSelectors() : null;
        }
    }

    /**
     * Starts uploads (or local finalization) for the local images of a paste once
     * ProseMirror inserted the content (the insertion happens synchronously after
     * `transformHTML` returns, inside the same paste event).
     *
     * @param {IPasteResult} result - Pipeline result.
     * @returns {void}
     */
    private scheduleUploads(result: IPasteResult): void {
        const pendingImages: IPasteResult['pendingImages'] = result.pendingImages;
        this.uploadTimer = window.setTimeout((): void => {
            this.uploadTimer = 0;
            if (this.isDestroyed || !this.parent.baseEditorCore) {
                return;
            }
            const editor: HeadlessEditor = this.parent.baseEditorCore.editor;
            for (let i: number = 0; i < pendingImages.length; i++) {
                const image: { previewSrc: string; file: File } = pendingImages[i as number];
                if (!uploadExistingImage) {
                    result.diagnostics.error('Headless uploadExistingImage API is unavailable; local image kept as preview.');
                    continue;
                }
                if (this.parent.imageSettings && this.parent.imageSettings.uploadUrl) {
                    markPastedUpload(image.file);
                }
                const uploadId: string | null = uploadExistingImage(editor, image.previewSrc, image.file);
                if (!uploadId) {
                    result.diagnostics.error('Pasted image was not found in the document after insertion (upload skipped).');
                }
            }
        }, 0);
    }

    /**
     * Reports diagnostics. With an `onDiagnostics` callback the full report is
     * delivered to it; otherwise a redacted copy (image sources shortened, no
     * clipboard content) is kept on `lastDiagnostics`. Nothing is written to the
     * console, so clipboard contents never reach logs.
     *
     * @param {IPasteDiagnostics} diagnostics - Diagnostics.
     * @returns {void}
     */
    private report(diagnostics: IPasteDiagnostics): void {
        if (this.options.onDiagnostics) {
            this.options.onDiagnostics(diagnostics);
            return;
        }
        this.lastDiagnostics = {
            source: diagnostics.source, confidence: diagnostics.confidence, mode: diagnostics.mode,
            rules: diagnostics.rules.slice(), sanitizer: diagnostics.sanitizer,
            images: diagnostics.images.map((image: IPasteDiagnostics['images'][0]): IPasteDiagnostics['images'][0] => ({
                kind: image.kind, action: image.action, reason: image.reason, src: redactSource(image.src)
            })),
            errors: diagnostics.errors.slice(), timings: diagnostics.timings
        };
    }

    /**
     * Removes listeners, the prompt dialog and object URLs.
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.isDestroyed = true;
        if (this.attachedElement) {
            this.attachedElement.removeEventListener('paste', this.captureHandler, true);
            this.attachedElement.removeEventListener('keydown', this.keydownHandler, true);
            this.attachedElement = null;
        }
        if (!this.parent.isDestroyed) {
            this.parent.off(constant.pasteCleanupModelChanged, this.onSettingsChanged);
        }
        if (this.uploadTimer) {
            clearTimeout(this.uploadTimer);
            this.uploadTimer = 0;
        }
        if (this.dialog) {
            this.dialog.destroy();
            this.dialog = null;
        }
        for (let i: number = 0; i < this.radioInstances.length; i++) {
            this.radioInstances[i as number].destroy();
        }
        this.radioInstances.length = 0;
        for (let i: number = 0; i < this.objectUrls.length; i++) {
            URL.revokeObjectURL(this.objectUrls[i as number]);
        }
        this.objectUrls.length = 0;
        this.pending = null;
    }
}

/** Empty clipboard snapshot. */
const EMPTY_CLIPBOARD: IClipboardContext = Object.freeze({
    html: '', text: '', rtf: '', types: [], files: [], baseUrl: '', ideLanguage: '', generated: false
}) as IClipboardContext;

/**
 * Copies a snapshot, replacing its HTML.
 *
 * @param {IClipboardContext} source - Snapshot.
 * @param {string} html - New HTML.
 * @param {boolean} generated - True when the HTML was generated by the editor.
 * @returns {IClipboardContext} Copy.
 */
function copyClipboard(source: IClipboardContext, html: string, generated: boolean): IClipboardContext {
    return {
        html: html, text: source.text, rtf: source.rtf, types: source.types, files: source.files,
        baseUrl: source.baseUrl, ideLanguage: source.ideLanguage, generated: generated
    };
}

/**
 * Reads a `DataTransfer` into an immutable snapshot (one read per flavour).
 *
 * @param {DataTransfer} data - Clipboard data.
 * @returns {IClipboardContext} Snapshot.
 * @hidden
 */
export function readClipboard(data: DataTransfer): IClipboardContext {
    const types: string[] = [];
    for (let i: number = 0; i < data.types.length; i++) {
        types.push(String(data.types[i as number]).toLowerCase());
    }
    const html: string = types.indexOf('text/html') !== -1 ? data.getData('text/html') : '';
    const text: string = types.indexOf('text/plain') !== -1 ? data.getData('text/plain') : '';
    const rtf: string = types.indexOf('text/rtf') !== -1 ? data.getData('text/rtf') : '';
    const files: File[] = [];
    if (data.files) {
        for (let i: number = 0; i < data.files.length; i++) {
            const file: File = data.files[i as number];
            if (file && file.type && file.type.indexOf('image/') === 0) {
                files.push(file);
            }
        }
    }
    let ideLanguage: string = '';
    if (types.indexOf('vscode-editor-data') !== -1) {
        try {
            const parsed: { mode?: string } = JSON.parse(data.getData('vscode-editor-data'));
            ideLanguage = parsed && typeof parsed.mode === 'string' ? parsed.mode : '';
        } catch (_e) {
            ideLanguage = '';
        }
    }
    const head: string = html ? html.slice(0, 16384).toLowerCase() : '';
    return {
        html: html, text: text, rtf: rtf, types: types, files: files,
        baseUrl: head ? extractBaseUrl(head, html) : '', ideLanguage: ideLanguage, generated: false
    };
}

/**
 * Builds a synthetic paste event carrying the given flavours.
 *
 * @param {string} html - HTML flavour.
 * @param {string} text - Text flavour.
 * @param {string} rtf - RTF flavour.
 * @returns {ClipboardEvent | null} Event, or `null` when the platform cannot construct it.
 * @hidden
 */
/**
 * True when plain text is an Office/table export that the headless Markdown
 * detector would treat as a list (`1.\tFirst`) even though HTML is the content.
 *
 * @param {string} text - Plain-text flavour.
 * @returns {boolean} Whether the flavour should be dropped beside HTML.
 * @hidden
 */
/** Headless editor surface used to paste cleaned content. */
interface IPasteEditor {
    paste?(options: { html?: string; text?: string; plain?: boolean }): boolean;
    getSchemaHash?(): string;
    getSchemaProtectedSelectors?(): IProtectedSelectors;
    commands?: {
        insertContent?(payload: { content: string; contentType: string }): boolean;
        insertText?(payload: { text: string }): boolean;
    };
}

/** Editor surface used to claim a screenshot paste before the image plugin. */
interface IFileReceivedEditor {
    eventBus: { subscribe(type: string, handler: (event: { payload?: { file?: File } }) => void, priority?: number): unknown };
    getFileHandler(): { startUpload(file: File): string };
    integration: {
        getState(): { selection: { from: number }; tr: IUploadTransaction };
        dispatch(tr: IUploadTransaction): void;
    };
}

/** Transaction that can carry the upload association. */
interface IUploadTransaction {
    setMeta(key: typeof imageUploadPluginKey, value: { add: { uploadId: string; nodePos: number } }): IUploadTransaction;
}

/**
 * True when plain text is an Office/table export that the headless Markdown
 * detector would treat as a list (`1.\tFirst`) even though HTML is the content.
 *
 * @param {string} text - Plain-text flavour.
 * @returns {boolean} Whether the flavour should be dropped beside HTML.
 * @hidden
 */
export function looksLikeOfficePlainText(text: string): boolean {
    return !!text && /^\s*\d+\.\t/m.test(text);
}

/**
 * Builds a synthetic paste event carrying the given flavours.
 *
 * @param {string} html - HTML flavour.
 * @param {string} text - Text flavour.
 * @param {string} rtf - RTF flavour.
 * @returns {ClipboardEvent | null} Event, or `null` when the platform cannot construct it.
 * @hidden
 */
export function createPasteEvent(html: string, text: string, rtf: string): ClipboardEvent | null {
    try {
        const transfer: DataTransfer = new DataTransfer();
        if (text) {
            transfer.setData('text/plain', text);
        }
        if (html) {
            transfer.setData('text/html', html);
        }
        if (rtf) {
            transfer.setData('text/rtf', rtf);
        }
        const event: ClipboardEvent = new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true });
        return event.clipboardData ? event : null;
    } catch (_e) {
        return null;
    }
}

/**
 * Converts pipeline image reports into event args.
 *
 * @param {IPasteResult} result - Pipeline result.
 * @returns {PastedImageInfo[]} Image info.
 */
function collectImageInfo(result: IPasteResult): PastedImageInfo[] {
    const reports: IPasteResult['diagnostics']['images'] = result.diagnostics.images;
    const info: PastedImageInfo[] = [];
    for (let i: number = 0; i < reports.length; i++) {
        const report: IPasteResult['diagnostics']['images'][0] = reports[i as number];
        info.push({ kind: report.kind, src: report.src, action: report.action, reason: report.reason });
    }
    return info;
}
