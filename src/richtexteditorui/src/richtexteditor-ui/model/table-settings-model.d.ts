import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Interface for a class TableSettings
 */
export interface TableSettingsModel {

    /**
     * Enables table resize drag handles when new tables are inserted into
     * the editor.
     *
     * @type {boolean}
     * @default true
     */
    resize?: boolean;

    /**
     * Specifies the freeze row behavior for table headers while scrolling.
     * Freeze Row works only when the editor has a fixed height with internal scrolling.
     *
     * @type {string}
     * @aspType string
     * @default 'pushOff'
     */
    freezeRowMode?: 'none' | 'pushOff';

    /**
     * Shows row numbers on tables inserted into the editor. Rows marked as
     * header rows are not numbered, and numbering starts at 1 for the first
     * data row. Changing this value affects only tables inserted afterwards.
     * A table's Row Numbers switch overrides it for that table.
     *
     * @type {boolean}
     * @default false
     */
    showRowNumbers?: boolean;

}