import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Configures the Markdown export settings of the Rich Text Editor.
 *
 * Used by the Export Markdown toolbar action to download the editor
 * content as a local `.md` file.
 *
 * @public
 */
export class ExportMarkdownSettings extends ChildProperty<ExportMarkdownSettings> {
    /**
     * File name used for the downloaded Markdown file. The `.md`
     * extension is appended automatically when missing.
     *
     * @type {string}
     * @default 'Sample.md'
     */
    @Property('Sample.md')
    public fileName: string;
}
