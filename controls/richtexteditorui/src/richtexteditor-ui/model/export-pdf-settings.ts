import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Configures the export-PDF settings of the Rich Text Editor.
 *
 * The component serializes the current document, applies the
 * `stylesheets` and `inlineCss` of this format, and POSTs the resulting
 * HTML to `serviceUrl`. The returned file is downloaded using `fileName`.
 */
export class ExportPDFSettings extends ChildProperty<ExportPDFSettings> {
    /**
     * Conversion endpoint that produces the exported PDF file.
     *
     * @type {string}
     * @default null
     */
    @Property(null)
    public serviceUrl: string;

    /**
     * File name used for the downloaded PDF file. Include the
     * appropriate `.pdf`.
     *
     * @type {string}
     * @default 'Sample.pdf'
     */
    @Property('Sample.pdf')
    public fileName: string;

    /**
     * Stylesheets applied to the exported PDF content in order, later entries overriding earlier ones.
     * Each entry is CSS text, a local path or a CDN URL. When not set, the bundled tailwind3
     * content styles are applied.
     *
     * @type {string[]}
     * @default null
     */
    @Property(null)
    public stylesheets: string[];

    /**
     * Additional CSS text applied to the exported PDF content after all `stylesheets`.
     *
     * @type {string}
     * @default null
     */
    @Property(null)
    public inlineCss: string;
}
