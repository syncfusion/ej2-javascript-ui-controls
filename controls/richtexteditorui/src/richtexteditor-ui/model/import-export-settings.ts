import { ChildProperty, Complex } from '@syncfusion/ej2-base';
import { ImportWordSettings } from './import-word-settings';
import { ExportWordSettings } from './export-word-settings';
import { ExportPDFSettings } from './export-pdf-settings';
import { ExportHTMLSettings } from './export-html-settings';
import { ExportMarkdownSettings } from './export-markdown-settings';
import { ImportWordSettingsModel } from './import-word-settings-model';
import { ExportWordSettingsModel } from './export-word-settings-model';
import { ExportPDFSettingsModel } from './export-pdf-settings-model';
import { ExportHTMLSettingsModel } from './export-html-settings-model';
import { ExportMarkdownSettingsModel } from './export-markdown-settings-model';

/**
 * Aggregates the sub-property settings used by the Word / PDF / HTML /
 * Markdown flows under `editor.importExportSettings`.
 *
 * Each sub-property is reachable on the public API, e.g.
 * `editor.importExportSettings.exportHTML.fileName`.
 */
export class ImportExportSettings extends ChildProperty<ImportExportSettings> {
    /**
     * Configures the Word upload settings.
     *
     * @type {ImportWordSettingsModel}
     * @default { }
     */
    @Complex<ImportWordSettingsModel>({}, ImportWordSettings)
    public importWord: ImportWordSettingsModel;

    /**
     * Configures the Word export settings.
     *
     * @type {ExportWordSettingsModel}
     * @default { }
     */
    @Complex<ExportWordSettingsModel>({}, ExportWordSettings)
    public exportWord: ExportWordSettingsModel;

    /**
     * Configures the PDF export settings.
     *
     * @type {ExportPDFSettingsModel}
     * @default { }
     */
    @Complex<ExportPDFSettingsModel>({}, ExportPDFSettings)
    public exportPDF: ExportPDFSettingsModel;

    /**
     * Configures the HTML export settings.
     *
     * @type {ExportHTMLSettingsModel}
     * @default { fileName: 'Sample.html', stylesheets: null, inlineCss: null }
     */
    @Complex<ExportHTMLSettingsModel>({}, ExportHTMLSettings)
    public exportHTML: ExportHTMLSettingsModel;

    /**
     * Configures the Markdown export settings.
     *
     * @type {ExportMarkdownSettingsModel}
     * @default { fileName: 'Sample.md' }
     */
    @Complex<ExportMarkdownSettingsModel>({}, ExportMarkdownSettings)
    public exportMarkdown: ExportMarkdownSettingsModel;
}

