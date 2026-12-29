import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Interface for a class ExportMarkdownSettings
 */
export interface ExportMarkdownSettingsModel {

    /**
     * File name used for the downloaded Markdown file. The `.md`
     * extension is appended automatically when missing.
     *
     * @type {string}
     * @default 'Sample.md'
     */
    fileName?: string;

}