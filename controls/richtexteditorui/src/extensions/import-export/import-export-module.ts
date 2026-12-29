/**
 * Import / Export module.
 *
 * Handles the file picker, upload, and Word / PDF / HTML / Markdown flows
 * for the import-export UI extension. Lives outside `EditorCore` and is
 * created by `import-export.ts` once the editor is fully initialized.
 *
 * The module subscribes to the `onImport` / `onExport` observer events
 * emitted by `toolbar-action-handler`. All paths run through the command
 * pipeline and raise the cancellable `beforeCommandExecute` /
 * `commandExecuted` events for the `importWord`, `importHtml`,
 * `importMarkdown`, `exportWord`, `exportPdf`, `exportHtml` or
 * `exportMarkdown` command, and dispatch only when the consumer does not
 * cancel them. The pipeline events are listed in
 * `docs/knowledge/core/command-lifecycle.md`.
 *
 * HTML import reads the selected `.html` / `.htm` file in the browser
 * and inserts the markup at the current selection through the
 * headless editor's `insertContent` command. HTML export serializes
 * the editor, wraps it in a complete HTML document, and triggers a
 * local Blob download — no conversion service is involved.
 *
 * Markdown import reads the selected `.md` file in the browser and
 * inserts the source at the current selection through the same
 * `insertContent` command. Markdown export serializes the editor with
 * `getMarkdown()` and triggers a local Blob download — no conversion
 * service is involved.
 */

import { isNullOrUndefined as isNOU, L10n } from '@syncfusion/ej2-base';
import { HtmlWithInlineStylesOptions } from '@syncfusion/ej2-headless-editor';
import { SuccessEventArgs, Uploader, UploadingEventArgs } from '@syncfusion/ej2-inputs';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import * as events from '../../common/constant';
import { ImportExportSettingsModel } from '../../richtexteditor-ui/model/import-export-settings-model';
import { ImportWordSettingsModel } from '../../richtexteditor-ui/model/import-word-settings-model';
import { ExportWordSettingsModel } from '../../richtexteditor-ui/model/export-word-settings-model';
import { ExportPDFSettingsModel } from '../../richtexteditor-ui/model/export-pdf-settings-model';
import { ExportHTMLSettingsModel } from '../../richtexteditor-ui/model/export-html-settings-model';
import { ExportMarkdownSettingsModel } from '../../richtexteditor-ui/model/export-markdown-settings-model';
import { WorkflowResult } from '../../controller/command-pipeline';
import { ExportingEventArgs } from '../../common/interface';

/**
 * Argument bag for the internal `onImport` / `onExport` observer events.
 *
 * @hidden
 */
export interface ImportExportNotifyArgs {
    /** Logical name of the toolbar entry that fired the event. */
    member?: string;
    /** Underlying editor command name. */
    command?: string;
    /** Original item click event, when available. */
    args?: Event;
}

/**
 * Owns the import and export flows of the import-export UI extension.
 *
 * @hidden
 */
export class ImportExportModule {
    /** Owning editor instance. */
    private parent: RichTextEditorUI;
    /** Active locale used for error messages. */
    private locale: L10n;
    /** Cached `Uploader` reused across Word import invocations. */
    private uploaderObj: Uploader;
    /** Track if a Word import request is in flight to prevent duplicates. */
    private isImportInProgress: boolean = false;
    private wordImportResolve: (result: WorkflowResult) => void = null;
    /** Track if an HTML import request is in flight to prevent duplicates. */
    private isHTMLImportInProgress: boolean = false;
    /** Track if a Markdown import request is in flight to prevent duplicates. */
    private isMarkdownImportInProgress: boolean = false;
    /** Track upload wrapper to enable cleanup. */
    private uploadWrapper: HTMLElement;
    /** Bound observer listeners (for `destroy()`). */
    private listeners: { event: string; handler: (...args: unknown[]) => void }[];

    public constructor(parent: RichTextEditorUI, locale: L10n) {
        this.parent = parent;
        this.locale = locale;
        this.listeners = [];
        this.addEventListener();
    }

    /**
     * Returns the public name of this module.
     *
     * @returns {string} Module name.
     *
     * @hidden
     */
    public getModuleName(): string {
        return 'importExport';
    }

    /**
     * Wires `onImport` and `onExport` observer events to the module handlers.
     *
     * @returns {void}
     */
    protected addEventListener(): void {
        this.bind(events.onImport, this.onImport);
        this.bind(events.onExport, this.onExport);
    }

    /**
     * Detaches every observer listener created by {@link addEventListener}.
     *
     * @returns {void}
     */
    protected removeEventListener(): void {
        for (let i: number = 0; i < this.listeners.length; i++) {
            const entry: { event: string; handler: (...args: unknown[]) => void } = this.listeners[parseInt(i.toString(), 10)];
            this.parent.off(entry.event, entry.handler);
        }
        this.listeners = [];
    }

    /**
     * Releases uploader and wrapper resources. Called from the editor's
     * `destroy()` path.
     *
     * @returns {void}
     *
     * @hidden
     */
    public destroyModule(): void {
        this.cleanupPreviousUploadWrapper();
        if (this.uploaderObj && !this.uploaderObj.isDestroyed) {
            this.uploaderObj.destroy();
            this.uploaderObj = null;
        }
        this.isImportInProgress = false;
        this.isHTMLImportInProgress = false;
        this.isMarkdownImportInProgress = false;
        this.removeEventListener();
    }

    /**
     * Routes the `onImport` observer event to the matching command.
     *
     * The `command` property of the payload is the preferred dispatch
     * key. The legacy `member` mapping (`'ImportWord'`) is also
     * supported so existing call-sites keep working.
     *
     * @param {ImportExportNotifyArgs} [args] - Payload from the toolbar.
     * @returns {void}
     */
    private onImport = (args?: ImportExportNotifyArgs): void => {
        const command: string = args && args.command ? args.command : '';
        const member: string = args && args.member ? args.member : '';
        if (command === 'importHTML' || member === 'ImportHTML') {
            this.importHTML();
            return;
        }
        if (command === 'importMarkdown' || member === 'ImportMarkdown') {
            this.importMarkdown();
            return;
        }
        if (command === 'importWord' || member === 'ImportWord' || member === 'Import' ||
                (!command && !member)) {
            this.importWord();
            return;
        }
    };

    /**
     * Triggers the native file picker for Word documents. The picked
     * file is POSTed to `importExportSettings.importWord.serviceUrl`;
     * the response is applied to the document as one undoable step.
     *
     * @returns {void}
     */
    private importWord(): void {
        if (this.isImportInProgress) {
            return;
        }
        if (this.parent.readOnly) {
            return;
        }
        const settings: ImportExportSettingsModel = this.parent.importExportSettings;
        const importWord: ImportWordSettingsModel | null | undefined = settings ? settings.importWord : null;
        const serviceUrl: string = importWord && importWord.serviceUrl ? importWord.serviceUrl : null;
        if (!serviceUrl) {
            const errorMsg: string = this.getLocaleText('ServiceUrlMissingImport');
            console.warn('Import error:', errorMsg);
            return;
        }
        this.parent.editorController.run(this.parent, {
            command: 'importWord', value: {}, source: 'toolbar',
            handler: {
                run: (): Promise<WorkflowResult> => new Promise<WorkflowResult>((resolve: (result: WorkflowResult) => void): void => {
                    this.wordImportResolve = resolve;
                    this.openWordPicker(serviceUrl);
                })
            }
        });
    }

    private settleWordImport(result: WorkflowResult): void {
        if (this.wordImportResolve) {
            this.wordImportResolve(result);
            this.wordImportResolve = null;
        }
    }

    private openWordPicker(serviceUrl: string): void {
        this.cleanupPreviousUploadWrapper();
        this.ensureUploader(serviceUrl);
        this.uploadWrapper = this.parent.createElement('div', {
            className: 'e-import-uploadwrap e-droparea ' + this.parent.getCssClass(true)
        });
        const input: HTMLInputElement = this.parent.createElement('input', {
            id: this.parent.element.id + '_upload',
            attrs: { type: 'File', name: 'UploadFiles' },
            className: this.parent.getCssClass()
        }) as HTMLInputElement;
        this.uploadWrapper.appendChild(input);
        this.uploaderObj.appendTo(input);
        (this.uploaderObj.element as HTMLElement).click();
        const uploadContainer: HTMLElement = (this.uploaderObj.element as HTMLElement)
            .closest('.e-upload') as HTMLElement;
        if (uploadContainer) {
            uploadContainer.style.display = 'none';
        }
    }

    /**
     * Reads a local `.html` / `.htm` file and inserts its content at the current selection.
     * Runs as the `importHtml` command; failed or cancelled imports do not mutate the document.
     *
     * @returns {void}
     */
    private importHTML(): void {
        if (this.isHTMLImportInProgress) {
            return;
        }
        this.importTextFile({
            command: 'importHtml', accept: '.html,.htm', label: 'Import HTML error:', keyPrefix: 'htmlImport',
            isSupported: (file: File): boolean => this.isSupportedHTMLFile(file),
            setBusy: (busy: boolean): void => { this.isHTMLImportInProgress = busy; }
        });
    }

    /**
     * Verifies that the supplied file has one of the extensions
     * accepted by HTML import. Comparison is case-insensitive so
     * `.HTML` and `.HTM` are accepted.
     *
     * @param {File} file - File picked from the local file dialog.
     * @returns {boolean} `true` when the extension matches.
     */
    private isSupportedHTMLFile(file: File): boolean {
        const name: string = file && typeof file.name === 'string' ? file.name.toLowerCase() : '';
        if (!name) {
            return false;
        }
        if (name.endsWith('.html') || name.endsWith('.htm')) {
            return true;
        }
        return false;
    }

    /**
     * Reads a local `.md` file and inserts its content at the current selection.
     * Runs as the `importMarkdown` command; failed or cancelled imports do not mutate the document.
     *
     * @returns {void}
     */
    private importMarkdown(): void {
        if (this.isMarkdownImportInProgress) {
            return;
        }
        this.importTextFile({
            command: 'importMarkdown', accept: '.md', label: 'Import Markdown error:', keyPrefix: 'markdownImport',
            isSupported: (file: File): boolean => this.isSupportedMarkdownFile(file),
            setBusy: (busy: boolean): void => { this.isMarkdownImportInProgress = busy; }
        });
    }

    /**
     * Shared HTML / Markdown file import flow, run through the command pipeline.
     *
     * @param {Object} options - Command, picker filter, messages and busy flag setter.
     * @returns {void}
     */
    private importTextFile(options: {
        command: 'importHtml' | 'importMarkdown'; accept: string; label: string; keyPrefix: string;
        isSupported: (file: File) => boolean; setBusy: (busy: boolean) => void;
    }): void {
        if (this.parent.readOnly || this.parent.enabled === false) {
            return;
        }
        if (!this.parent.baseEditorCore || !this.parent.baseEditorCore.editor) {
            console.warn(options.label, this.getLocaleText(options.keyPrefix + 'Unavailable'));
            return;
        }
        options.setBusy(true);
        const input: HTMLInputElement = document.createElement('input');
        input.type = 'file';
        input.accept = options.accept;
        input.style.display = 'none';
        let settled: boolean = false;
        let resolveTask: (result: WorkflowResult) => void = null;
        const completeImport: (success: boolean, failure?: string) => void = (success: boolean, failure?: string): void => {
            if (settled) {
                return;
            }
            settled = true;
            options.setBusy(false);
            if (input.parentNode) {
                input.parentNode.removeChild(input);
            }
            if (success) {
                this.focusEditor();
            }
            if (resolveTask) {
                resolveTask({ status: success ? 'success' : (failure ? 'failed' : 'cancelled'), documentChanged: success, reason: failure });
            }
        };
        const handleFile: (file: File) => void = (file: File): void => {
            if (!file) {
                console.warn(options.label, this.getLocaleText(options.keyPrefix + 'ReadFailed'));
                completeImport(false, 'import failed');
                return;
            }
            if (!options.isSupported(file)) {
                console.warn(options.label, this.getLocaleText(options.keyPrefix + 'UnsupportedExtension'));
                completeImport(false, 'import failed');
                return;
            }
            file.text().then(
                (content: string): void => {
                    if (content === null || typeof content === 'undefined' || content === '') {
                        console.warn(options.label, this.getLocaleText(options.keyPrefix + 'EmptyContent'));
                        completeImport(false, 'import failed');
                        return;
                    }
                    this.applyImportedContent(content);
                    completeImport(true);
                },
                (): void => {
                    console.warn(options.label, this.getLocaleText(options.keyPrefix + 'ReadFailed'));
                    completeImport(false, 'import failed');
                }
            );
        };
        this.parent.editorController.run(this.parent, {
            command: options.command,
            value: {},
            source: 'toolbar',
            handler: {
                run: (): Promise<WorkflowResult> => new Promise<WorkflowResult>((resolve: (result: WorkflowResult) => void): void => {
                    resolveTask = resolve;
                    input.addEventListener('change', (): void => {
                        const files: FileList | null = input.files;
                        handleFile((files && files.length > 0 ? files[0] : null) as File);
                    });
                    input.addEventListener('cancel', (): void => {
                        completeImport(false);
                    });
                    document.body.appendChild(input);
                    input.click();
                })
            }
        }).then((): void => { completeImport(false); });
    }

    /**
     * Verifies that the supplied file has one of the extensions
     * accepted by Markdown import. Comparison is case-insensitive so
     * `.MD` is accepted.
     *
     * @param {File} file - File picked from the local file dialog.
     * @returns {boolean} `true` when the extension matches.
     */
    private isSupportedMarkdownFile(file: File): boolean {
        const name: string = file && typeof file.name === 'string' ? file.name.toLowerCase() : '';
        if (!name) {
            return false;
        }
        return name.endsWith('.md');
    }

    /**
     * Routes the `onExport` observer event to the matching command.
     *
     * The `command` property of the payload is the preferred dispatch
     * key. The legacy `member` mapping (`'ExportWord'` /
     * `'ExportPDF'`) is also supported.
     *
     * @param {ImportExportNotifyArgs} [notifyArgs] - Routing args from the toolbar.
     * @returns {void}
     */
    private onExport = (notifyArgs?: ImportExportNotifyArgs): void => {
        const command: string = notifyArgs && notifyArgs.command ? notifyArgs.command : '';
        const member: string = notifyArgs && notifyArgs.member ? notifyArgs.member : '';
        if (command === 'exportHTML' || member === 'ExportHTML') {
            this.exportHTML();
            return;
        }
        if (command === 'exportMarkdown' || member === 'ExportMarkdown') {
            this.exportMarkdown();
            return;
        }
        if (command === 'exportWord' || member === 'ExportWord' || member === 'Export') {
            this.exportWord();
            return;
        }
        if (command === 'exportPdf' || member === 'ExportPDF') {
            this.exportPDF();
            return;
        }
    };

    /**
     * Serialises the current document and POSTs it to the
     * `serviceUrl`. The returned blob is downloaded with the matching
     * `fileName`. Both the wrapped HTML and the success / error
     * transition pass through the public `beforeCommandExecute` /
     * `commandExecuted` events.
     *
     * @returns {void}
     *
     * @private
     */
    public exportWord(): void {
        const settings: ImportExportSettingsModel = this.parent.importExportSettings;
        const cfg: ExportWordSettingsModel | null | undefined = settings ? settings.exportWord : null;
        if (!cfg) {
            return;
        }
        const fileName: string = this.getFileName(cfg.fileName, '.docx', 'Sample.docx');
        const serviceUrl: string = cfg.serviceUrl;
        this.exportViaService(serviceUrl, fileName, cfg, 'Word');
    }

    /**
     * Serialises the current document and POSTs it to the
     * `serviceUrl`. The returned blob is downloaded with the matching
     * `fileName`. Both the wrapped HTML and the success / error
     * transition pass through the public `beforeCommandExecute` /
     * `commandExecuted` events.
     *
     * @returns {void}
     *
     * @private
     */
    public exportPDF(): void {
        const settings: ImportExportSettingsModel = this.parent.importExportSettings;
        const cfg: ExportPDFSettingsModel | null | undefined = settings ? settings.exportPDF : null;
        if (!cfg) {
            return;
        }
        const fileName: string = this.getFileName(cfg.fileName, '.pdf', 'Sample.pdf');
        const serviceUrl: string = cfg.serviceUrl;
        this.exportViaService(serviceUrl, fileName, cfg, 'PDF');
    }

    /**
     * Returns the editor content with the export styles written into the `style`
     * attribute of each element. Call-time `stylesheets` replace the configured
     * ones. Call-time `inlineCss` is applied after the configured `inlineCss`.
     *
     * @param {HtmlWithInlineStylesOptions} [options] - Call-time `stylesheets` and `inlineCss`.
     * @returns {Promise<string>} Styled HTML. Resolves an empty string when the export extension is not loaded.
     * Rejects when a stylesheet URL or path cannot be loaded.
     * @hidden
     */
    public getStyledHtml(options?: HtmlWithInlineStylesOptions): Promise<string> {
        const settings: ImportExportSettingsModel = this.parent.importExportSettings;
        return this.getStyledHtmlFor(settings ? settings.exportHTML : null, options);
    }

    /**
     * Returns the editor content styled with the given format's settings. Each format
     * uses only its own `stylesheets` and `inlineCss`.
     *
     * @param {ExportHTMLSettingsModel | ExportWordSettingsModel | ExportPDFSettingsModel} cfg - Settings of the format being exported.
     * @param {HtmlWithInlineStylesOptions} [options] - Call-time stylesheets to use instead of the configured ones.
     * @returns {Promise<string>} Styled HTML, or an empty string when the export extension is not loaded.
     * @private
     */
    private getStyledHtmlFor(
        cfg: { stylesheets?: string[]; inlineCss?: string } | null | undefined,
        options?: HtmlWithInlineStylesOptions
    ): Promise<string> {
        const stylesheets: string[] | undefined = options && options.stylesheets
            ? options.stylesheets
            : cfg && cfg.stylesheets ? cfg.stylesheets : undefined;
        const headless: { getHtmlWithInlineStyles(options?: HtmlWithInlineStylesOptions): Promise<string> } =
            this.parent.baseEditorCore.editor;
        const inlineCss: string = [cfg && cfg.inlineCss, options && options.inlineCss].filter(Boolean).join('\n');
        return headless.getHtmlWithInlineStyles({
            stylesheets: stylesheets,
            inlineCss: inlineCss || undefined
        });
    }

    /**
     * Serializes the current document as a complete HTML page and
     * triggers a local download with the configured file name.
     *
     * No conversion service is involved — the editor content is read
     * with `parent.getHtml()`, wrapped in a minimal `<!DOCTYPE html>`
     * document, encoded as a Blob with `text/html;charset=utf-8`, and
     * pushed to the user through a transient anchor click. The content is styled with the
     * `exportHTML` settings through `getStyledHtml()`.
     *
     * @returns {Promise<void>} Resolves once the download has been triggered, or without a download when
     * there is no styled content. Rejects when a stylesheet cannot be loaded.
     *
     * @private
     */
    public exportHTML(): Promise<void> {
        if (!this.parent.baseEditorCore || !this.parent.baseEditorCore.editor) {
            console.warn('Export HTML error:', this.getLocaleText('htmlExportUnavailable'));
            return Promise.resolve();
        }
        const settings: ImportExportSettingsModel = this.parent.importExportSettings;
        const cfg: ExportHTMLSettingsModel | null | undefined = settings ? settings.exportHTML : null;
        const fileName: string = this.getFileName(
            cfg && cfg.fileName ? cfg.fileName : '',
            '.html',
            'Sample.html'
        );
        return this.getStyledHtml().then((html: string): void => {
            if (!html) {
                return;
            }
            const documentContent: string =
                '<!DOCTYPE html>' + '<html>' + '<head>' + '<meta charset="UTF-8">' +
                '<title>Document</title>' + '</head>' + '<body>' + html + '</body>' + '</html>';
            this.parent.editorController.run(this.parent, {
                command: 'exportHtml',
                value: { html: documentContent, fileName: fileName },
                source: 'toolbar',
                handler: {
                    run: (value: unknown): void => {
                        const args: { html: string; fileName: string } = value as { html: string; fileName: string };
                        this.downloadLocalFile(args.html, args.fileName, 'text/html;charset=utf-8');
                        this.focusEditor();
                    }
                }
            });
        }).catch((error: Error): void => {
            console.error('Export HTML error:', error);
        });
    }

    /**
     * Serializes the current document as a Markdown string and
     * triggers a local download with the configured file name.
     *
     * No conversion service is involved — the editor content is read
     * with `parent.getMarkdown()`, encoded as a Blob with
     * `text/markdown;charset=utf-8`, and pushed to the user through a
     * transient anchor click.
     *
     * @returns {void}
     *
     * @private
     */
    public exportMarkdown(): void {
        if (!this.parent.baseEditorCore || !this.parent.baseEditorCore.editor) {
            console.warn('Export Markdown error:', this.getLocaleText('markdownExportUnavailable'));
            return;
        }
        const settings: ImportExportSettingsModel = this.parent.importExportSettings;
        const cfg: ExportMarkdownSettingsModel | null | undefined = settings ? settings.exportMarkdown : null;
        const fileName: string = this.getFileName(
            cfg && cfg.fileName ? cfg.fileName : '',
            '.md',
            'Sample.md'
        );
        let markdown: string;
        try {
            markdown = this.parent.getMarkdown();
        } catch (error) {
            console.error('Export Markdown error:', error);
            return;
        }
        this.parent.editorController.run(this.parent, {
            command: 'exportMarkdown',
            value: { markdown: markdown, fileName: fileName },
            source: 'toolbar',
            handler: {
                run: (value: unknown): void => {
                    const args: { markdown: string; fileName: string } = value as { markdown: string; fileName: string };
                    this.downloadLocalFile(args.markdown, args.fileName, 'text/markdown;charset=utf-8');
                    this.focusEditor();
                }
            }
        });
    }

    /**
     * Shared filename normalizer.
     *
     * Trims the configured value, falls back to `defaultName` when
     * missing or empty, and appends `extension` when the configured
     * value (case-insensitive) does not already end with it.
     *
     * @param {string} fileName - Configured file name.
     * @param {string} extension - Required extension including the leading dot.
     * @param {string} defaultName - Default file name when the configured value is empty.
     * @returns {string} Normalized file name.
     */
    private getFileName(fileName: string, extension: string, defaultName: string): string {
        const trimmed: string = fileName && fileName.trim ? fileName.trim() : '';
        const resolved: string = trimmed ? trimmed : defaultName;
        return resolved.toLowerCase().endsWith(extension)
            ? resolved
            : resolved + extension;
    }

    /**
     * Downloads the supplied content through a transient anchor and
     * an object URL.
     *
     * The anchor is appended to the document body so Firefox and
     * Safari honour the click. The object URL is revoked on the next
     * tick so the download has time to start.
     *
     * @param {string} content - File content.
     * @param {string} fileName - Download file name.
     * @param {string} mimeType - MIME type used to build the Blob.
     * @returns {void}
     */
    private downloadLocalFile(content: string, fileName: string, mimeType: string): void {
        const blob: Blob = new Blob([content], { type: mimeType });
        const url: string = URL.createObjectURL(blob);
        const anchor: HTMLAnchorElement = document.createElement('a');
        anchor.href = url;
        anchor.download = fileName;
        try {
            document.body.appendChild(anchor);
            anchor.click();
        } finally {
            if (anchor.parentNode) {
                anchor.parentNode.removeChild(anchor);
            }
            window.setTimeout((): void => {
                URL.revokeObjectURL(url);
            }, 0);
        }
    }

    /**
     * POSTs the serialized document to a conversion service and
     * triggers a file download with the response blob.
     *
     * @param {string} serviceUrl - Conversion endpoint.
     * @param {string} fileName - Download file name.
     * @param {ExportWordSettingsModel | ExportPDFSettingsModel} cfg - Settings of the format being exported.
     * @param {'Word' | 'PDF'} exportType - Logical export type used to fire `documentExporting`.
     * @returns {void}
     */
    private exportViaService(
        serviceUrl: string,
        fileName: string,
        cfg: { stylesheets?: string[]; inlineCss?: string },
        exportType: 'Word' | 'PDF'
    ): void {
        if (!serviceUrl || !fileName) {
            const errorMsg: string = this.getLocaleText('ServiceUrlMissingExport');
            console.warn('Export error:', errorMsg);
            return;
        }
        this.getStyledHtmlFor(cfg).then((styledHtml: string): void => {
            if (!styledHtml) {
                return;
            }
            const html: string = '<html><body><div class="e-content">' + styledHtml + '</div></body></html>';
            this.parent.editorController.run(this.parent, {
                command: exportType === 'Word' ? 'exportWord' : 'exportPdf',
                value: { html: html, fileName: fileName },
                source: 'toolbar',
                handler: {
                    run: (value: unknown): Promise<WorkflowResult> => {
                        const args: { html: string; fileName: string } = value as { html: string; fileName: string };
                        const exportingArgs: ExportingEventArgs = {
                            name: 'documentExporting',
                            exportType: exportType
                        };
                        this.parent.trigger(events.documentExporting, exportingArgs);
                        const headers: { [key: string]: string } = { 'Content-Type': 'application/json' };
                        if (exportingArgs.currentRequest) {
                            for (let i: number = 0; i < exportingArgs.currentRequest.length; i++) {
                                // why: i is a bounded array index over the handler's own request list, not a user-supplied key
                                /* eslint-disable-next-line security/detect-object-injection */
                                Object.assign(headers, exportingArgs.currentRequest[i]);
                            }
                        }
                        const payload: { html: string; formData?: { [key: string]: Object }[] } =
                            exportingArgs.customFormData
                                ? { html: args.html, formData: exportingArgs.customFormData }
                                : { html: args.html };
                        return this.downloadExport(serviceUrl, args.fileName, headers, payload);
                    }
                }
            });
        }).catch((error: Error): void => {
            console.error('Export error:', error);
        });
    }

    /**
     * Lazily creates the Word-import `Uploader` configured with the
     * current `serviceUrl`. Reused for the lifetime of the editor.
     *
     * @param {string} serviceUrl - Conversion endpoint to receive the Word file.
     * @returns {void}
     */
    private ensureUploader(serviceUrl: string): void {
        if (!isNOU(this.uploaderObj)) {
            this.uploaderObj.asyncSettings.saveUrl = serviceUrl;
            return;
        }
        this.uploaderObj = new Uploader({
            allowedExtensions: '.doc,.docx,.rtf,.dot,.dotx,.docm,.dotm',
            asyncSettings: { saveUrl: serviceUrl },
            uploading: (e: UploadingEventArgs): void => {
                this.isImportInProgress = true;
                this.parent.trigger(events.wordImporting, e);
            },
            success: (args: SuccessEventArgs): void => {
                this.isImportInProgress = false;
                const xhr: XMLHttpRequest = ((args.e as { currentTarget: XMLHttpRequest }).currentTarget);
                const response: string = xhr.response;
                if (!response) {
                    console.warn('Import error: Empty response from service');
                    return;
                }
                const parsedContent: string = this.parseImportResponse(response);
                if (!parsedContent) {
                    console.warn('Import error: Unable to parse response content');
                    return;
                }
                this.applyImportedContent(parsedContent);
                this.settleWordImport({ status: 'success', documentChanged: true });
            },
            failure: (): void => {
                this.isImportInProgress = false;
                console.warn('Import error: Upload failed');
                this.settleWordImport({ status: 'failed', reason: 'upload failed' });
            },
            removing: (): void => {
                this.isImportInProgress = false;
                this.settleWordImport({ status: 'cancelled' });
            }
        });
    }

    /**
     * Applies the imported content through the headless editor's `insertContent` command.
     * The `insertContent` command accepts HTML and Markdown directly and preserves all styles.
     *
     * @param {string} content - Content to insert at the current selection.
     * @returns {void}
     */
    private applyImportedContent(content: string): void {
        if (!this.parent.baseEditorCore || !this.parent.baseEditorCore.editor) {
            return;
        }
        this.parent.baseEditorCore.editor.commands.insertContent({
            content: content
        });
    }

    /**
     * POSTs the export payload to the configured service and triggers a
     * file download with the response blob. Mirrors the legacy RTE
     * behaviour: download the file, refocus the editor, and report the
     * outcome through `commandExecuted` (`success`, or `failed` with the
     * reason when the request fails; errors are logged).
     *
     * @param {string} serviceUrl - Conversion endpoint.
     * @param {string} fileName - Download file name.
     * @param {Object} headers - Request headers.
     * @param {Object} payload - Request body.
     * @param {string} payload.html - Wrapped HTML sent to the service.
     * @param {Object[]} payload.formData - Optional extra form fields.
     * @returns {Promise<WorkflowResult>} Resolves with the outcome once the download ends.
     */
    private downloadExport(
        serviceUrl: string,
        fileName: string,
        headers: { [key: string]: string },
        payload: { html: string; formData?: { [key: string]: Object }[] }
    ): Promise<WorkflowResult> {
        return fetch(serviceUrl, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(payload)
        })
            .then((response: Response) => {
                if (!response.ok) {
                    throw new Error('HTTP error! Status: ' + response.status);
                }
                return response.blob().then((blob: Blob) => ({ blob: blob, filename: fileName }));
            })
            .then((data: { blob: Blob; filename: string }) => {
                const url: string = window.URL.createObjectURL(data.blob);
                const anchor: HTMLAnchorElement = document.createElement('a');
                anchor.href = url;
                anchor.download = data.filename;
                document.body.appendChild(anchor);
                anchor.click();
                document.body.removeChild(anchor);
                window.URL.revokeObjectURL(url);
            })
            .then((): WorkflowResult => {
                this.focusEditor();
                return { status: 'success' };
            }, (error: Error): WorkflowResult => {
                console.error('Export error:', error);
                this.focusEditor();
                return { status: 'failed', reason: error.message };
            });
    }

    /**
     * Returns focus to the editable area after the export flow finishes.
     *
     * @returns {void}
     */
    private focusEditor(): void {
        const editor: HTMLElement | null = this.parent.baseEditorCore
            ? this.parent.baseEditorCore.getInputElement()
            : null;
        if (editor) {
            editor.focus();
        }
    }

    /**
     * Parses the import response, handling both JSON and HTML formats.
     *
     * @param {string} response - Response from the conversion service.
     * @returns {string} Parsed HTML content or empty string if parsing fails.
     */
    private parseImportResponse(response: string): string {
        if (!response) {
            return '';
        }
        try {
            const parsed: { [key: string]: string } = JSON.parse(response);
            return parsed.html || parsed.content || '';
        } catch (e) {
            return response;
        }
    }

    /**
     * Cleans up the previous upload wrapper to prevent memory leaks.
     *
     * @returns {void}
     */
    private cleanupPreviousUploadWrapper(): void {
        if (this.uploadWrapper && this.uploadWrapper.parentElement) {
            this.uploadWrapper.parentElement.removeChild(this.uploadWrapper);
        }
        this.uploadWrapper = null;
    }

    /**
     * Helper to get localized text for error messages.
     *
     * @param {string} key - Locale key.
     * @returns {string} Localized text or key if not found.
     */
    private getLocaleText(key: string): string {
        return this.locale ? this.locale.getConstant(key) : key;
    }

    /**
     * Registers an observer listener and stores the binding for `destroy()`.
     *
     * @param {string} event - Event name.
     * @param {Function} handler - Listener.
     * @returns {void}
     */
    private bind(event: string, handler: (...args: unknown[]) => void): void {
        this.parent.on(event, handler, this);
        this.listeners.push({ event: event, handler: handler });
    }
}
