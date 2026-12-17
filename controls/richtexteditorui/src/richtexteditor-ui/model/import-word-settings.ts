import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Configures the import-word settings of the Rich Text Editor.
 *
 * The component sends the selected Word file to `serviceUrl` and converts
 * the response into the document's schema.
 */
export class ImportWordSettings extends ChildProperty<ImportWordSettings> {
    /**
     * Conversion endpoint that receives the Word file upload and returns
     * HTML ready for the editor.
     *
     * @type {string}
     * @default null
     */
    @Property(null)
    public serviceUrl: string;
}
