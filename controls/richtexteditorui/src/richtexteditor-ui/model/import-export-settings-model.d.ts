import { ChildProperty, Complex } from '@syncfusion/ej2-base';import { ImportWordSettings } from './import-word-settings';import { ExportWordSettings } from './export-word-settings';import { ExportPDFSettings } from './export-pdf-settings';import { ExportHTMLSettings } from './export-html-settings';import { ExportMarkdownSettings } from './export-markdown-settings';import { ImportWordSettingsModel } from './import-word-settings-model';import { ExportWordSettingsModel } from './export-word-settings-model';import { ExportPDFSettingsModel } from './export-pdf-settings-model';import { ExportHTMLSettingsModel } from './export-html-settings-model';import { ExportMarkdownSettingsModel } from './export-markdown-settings-model';

/**
 * Interface for a class ImportExportSettings
 */
export interface ImportExportSettingsModel {

    /**
     * Configures the Word upload settings.
     *
     * @type {ImportWordSettingsModel}
     * @default { }
     */
    importWord?: ImportWordSettingsModel;

    /**
     * Configures the Word export settings.
     *
     * @type {ExportWordSettingsModel}
     * @default { }
     */
    exportWord?: ExportWordSettingsModel;

    /**
     * Configures the PDF export settings.
     *
     * @type {ExportPDFSettingsModel}
     * @default { }
     */
    exportPDF?: ExportPDFSettingsModel;

    /**
     * Configures the HTML export settings.
     *
     * @type {ExportHTMLSettingsModel}
     * @default { fileName: 'Sample.html', stylesheets: null, inlineCss: null }
     */
    exportHTML?: ExportHTMLSettingsModel;

    /**
     * Configures the Markdown export settings.
     *
     * @type {ExportMarkdownSettingsModel}
     * @default { fileName: 'Sample.md' }
     */
    exportMarkdown?: ExportMarkdownSettingsModel;

}