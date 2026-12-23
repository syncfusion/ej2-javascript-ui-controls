import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Interface for a class ExportHTMLSettings
 */
export interface ExportHTMLSettingsModel {

    /**
     * File name used for the downloaded HTML file. The `.html`
     * is appended automatically when missing.
     *
     * @type {string}
     * @default 'Sample.html'
     */
    fileName?: string;

    /**
     * Stylesheets applied to the exported HTML in order, later entries overriding earlier ones.
     * Each entry is CSS text, a local path or a CDN URL. When not set, the bundled tailwind3
     * content styles are applied.
     *
     * @type {string[]}
     * @default null
     */
    stylesheets?: string[];

    /**
     * Additional CSS text applied to the exported HTML after all `stylesheets`.
     *
     * @type {string}
     * @default null
     */
    inlineCss?: string;

}