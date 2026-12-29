import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Configures the export-word settings of the Rich Text Editor.
 *
 * The component serializes the current document, applies the
 * `stylesheets` and `inlineCss` of this format, and POSTs the resulting
 * HTML to `serviceUrl`. The returned file is downloaded using `fileName`.
 */
export class ExportWordSettings extends ChildProperty<ExportWordSettings> {
    /**
     * Conversion endpoint that produces the exported Word file.
     *
     * @type {string}
     * @default null
     */
    @Property(null)
    public serviceUrl: string;

    /**
     * File name used for the downloaded Word file. Include the
     * appropriate `.docx`.
     *
     * @type {string}
     * @default 'Sample.docx'
     */
    @Property('Sample.docx')
    public fileName: string;

    /**
     * Stylesheets applied to the exported Word content in order, later entries overriding earlier ones.
     * Each entry is CSS text, a local path or a CDN URL. When not set, the bundled tailwind3
     * content styles are applied.
     *
     * @type {string[]}
     * @default null
     */
    @Property(null)
    public stylesheets: string[];

    /**
     * Additional CSS text applied to the exported Word content after all `stylesheets`.
     *
     * @type {string}
     * @default null
     */
    @Property(null)
    public inlineCss: string;
}
