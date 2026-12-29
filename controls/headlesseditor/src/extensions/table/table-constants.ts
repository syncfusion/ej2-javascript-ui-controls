/**
 * table-meta.ts — Transaction metadata key for table commands.
 *
 * All table mutation commands tag their transactions with this key so
 * the integration layer can identify table-originated changes.
 */

/**
 * Metadata key written on every table command transaction via
 * `tr.setMeta(TABLE_COMMAND_META_KEY, 'table-command')`.
 *
 * Using a plain string key keeps PM-specific PluginKey out of the
 * commands layer while still providing a stable, unique identifier.
 */
export const TABLE_COMMAND_META_KEY: string = 'table-command';

/** Tracks the origin cell position during progressive Ctrl+A selection. */
export const TABLE_ACTIVE_CELL_META_KEY: string = 'table-active-cell';

export const ROW_GRIPPER_CLASS: string = 'e-table-gripper e-table-gripper-row';
export const COL_GRIPPER_CLASS: string = 'e-table-gripper e-table-gripper-col';
export const TABLE_GRIPPER_CLASS: string = 'e-table-gripper e-table-gripper-table';
export const GRIPPER_SIZE: number = 20;

export const DOT_CLASS: string = 'e-table-quick-insert-dot';
export const HIT_CLASS: string = 'e-table-quick-insert-hit';
export const LINE_CLASS: string = 'e-table-quick-insert-line';
export const BUTTON_CLASS: string = 'e-table-quick-insert-button';

/** Class set on every Header Row of a table whose header rows are frozen by `freezeRowMode: 'pushOff'`. */
export const FROZEN_ROW_CLASS: string = 'e-table-header-frozen';

export const ROW_NUMBERS_CLASS: string = 'e-table-row-numbers';
export const ROW_NUMBER_CLASS: string = 'e-table-row-number';
export const ROW_NUMBER_WIDTH_PROPERTY: string = '--e-table-row-number-width';

/** Custom property on the editor root: room beside the row numbers for the row gripper / quick insert strip. */
export const ROW_CONTROLS_GAP_PROPERTY: string = '--e-table-row-controls-gap';

/** Attribute set on the editor root while row numbers are shown. */
export const ROW_NUMBERS_ATTRIBUTE: string = 'data-e-row-numbers';
/** Attribute set on the rendered element of each table that shows row numbers; a theme moves only those tables. */
export const TABLE_ROW_NUMBERS_ATTRIBUTE: string = 'data-e-table-row-numbers';
/** Class on the label of a fully selected row; styled by the theme. */
export const ROW_NUMBER_SELECTED_CLASS: string = 'e-row-number-selected';

/** Attributes that carry `showRowNumbers` and `freezeRowMode` through an internal copy and paste (clipboard only, never in `getHtml()`). */
export const CLIPBOARD_ROW_NUMBERS_ATTRIBUTE: string = 'data-sf-show-row-numbers';
export const CLIPBOARD_FREEZE_ROW_MODE_ATTRIBUTE: string = 'data-sf-freeze-row-mode';
