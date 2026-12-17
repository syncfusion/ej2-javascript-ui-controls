import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Interface for a class ExportWordSettings
 */
export interface ExportWordSettingsModel {

    /**
     * Conversion endpoint that produces the exported Word file.
     *
     * @type {string}
     * @default null
     */
    serviceUrl?: string;

    /**
     * File name used for the downloaded Word file. Include the
     * appropriate `.docx`.
     *
     * @type {string}
     * @default 'Sample.docx'
     */
    fileName?: string;

    /**
     * Stylesheets applied to the exported Word content in order, later entries overriding earlier ones.
     * Each entry is CSS text, a local path or a CDN URL. When not set, the bundled tailwind3
     * content styles are applied.
     *
     * @type {string[]}
     * @default null
     */
    stylesheets?: string[];

    /**
     * Additional CSS text applied to the exported Word content after all `stylesheets`.
     *
     * @type {string}
     * @default null
     */
    inlineCss?: string;

}