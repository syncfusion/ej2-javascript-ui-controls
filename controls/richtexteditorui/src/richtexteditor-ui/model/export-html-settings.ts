import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Configures the HTML export settings of the Rich Text Editor.
 *
 * Used by the Export HTML toolbar action to download the editor
 * content as a local `.html` file.
 */
export class ExportHTMLSettings extends ChildProperty<ExportHTMLSettings> {
    /**
     * File name used for the downloaded HTML file. The `.html`
     * is appended automatically when missing.
     *
     * @type {string}
     * @default 'Sample.html'
     */
    @Property('Sample.html')
    public fileName: string;

    /**
     * Stylesheets applied to the exported HTML in order, later entries overriding earlier ones.
     * Each entry is CSS text, a local path or a CDN URL. When not set, the bundled tailwind3
     * content styles are applied.
     *
     * @type {string[]}
     * @default null
     */
    @Property(null)
    public stylesheets: string[];

    /**
     * Additional CSS text applied to the exported HTML after all `stylesheets`.
     *
     * @type {string}
     * @default null
     */
    @Property(null)
    public inlineCss: string;
}
