import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Interface for a class ImportWordSettings
 */
export interface ImportWordSettingsModel {

    /**
     * Conversion endpoint that receives the Word file upload and returns
     * HTML ready for the editor.
     *
     * @type {string}
     * @default null
     */
    serviceUrl?: string;

}