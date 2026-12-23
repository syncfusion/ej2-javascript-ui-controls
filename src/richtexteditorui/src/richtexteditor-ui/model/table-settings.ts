import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Configures the table insertion behavior of the Rich Text Editor.
 */
export class TableSettings extends ChildProperty<TableSettings> {
    /**
     * Enables table resize drag handles when new tables are inserted into
     * the editor.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public resize: boolean;

    /**
     * Specifies the freeze row behavior for table headers while scrolling.
     * Freeze Row works only when the editor has a fixed height with internal scrolling.
     *
     * @type {string}
     * @aspType string
     * @default 'pushOff'
     */
    @Property('pushOff')
    public freezeRowMode: 'none' | 'pushOff';

    /**
     * Shows row numbers on tables inserted into the editor. Rows marked as
     * header rows are not numbered, and numbering starts at 1 for the first
     * data row. Changing this value affects only tables inserted afterwards.
     * A table's Row Numbers switch overrides it for that table.
     *
     * @type {boolean}
     * @default false
     */
    @Property(false)
    public showRowNumbers: boolean;
}
