import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Interface for a class ExportPDFSettings
 */
export interface ExportPDFSettingsModel {

    /**
     * Conversion endpoint that produces the exported PDF file.
     *
     * @type {string}
     * @default null
     */
    serviceUrl?: string;

    /**
     * File name used for the downloaded PDF file. Include the
     * appropriate `.pdf`.
     *
     * @type {string}
     * @default 'Sample.pdf'
     */
    fileName?: string;

    /**
     * Stylesheets applied to the exported PDF content in order, later entries overriding earlier ones.
     * Each entry is CSS text, a local path or a CDN URL. When not set, the bundled tailwind3
     * content styles are applied.
     *
     * @type {string[]}
     * @default null
     */
    stylesheets?: string[];

    /**
     * Additional CSS text applied to the exported PDF content after all `stylesheets`.
     *
     * @type {string}
     * @default null
     */
    inlineCss?: string;

}