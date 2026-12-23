/**
 * Table commands barrel.
 *
 * Re-exports all table command definitions and their payload types.
 */
export { insertTableCommand, createInsertTableCommand } from './insert-table';
export type { InsertTablePayload } from './insert-table';

export { deleteTableCommand } from './delete-table';

export { insertRowBeforeCommand, insertRowAfterCommand } from './insert-row';
export type { InsertRowPayload } from './insert-row';

export { deleteRowCommand } from './delete-row';

export { insertColumnBeforeCommand, insertColumnAfterCommand } from './insert-column';
export type { InsertColumnPayload } from './insert-column';

export { deleteColumnCommand } from './delete-column';

export { insertParagraphInCellCommand } from './insert-paragraph-in-cell';

export { toggleHeaderRowCommand } from './toggle-header-row';
export type { ToggleHeaderOptions } from './toggle-header-row';

export { toggleHeaderColumnCommand } from './toggle-header-column';

export { mergeCellsCommand } from './merge-cells';
export type { MergeCellsPayload, MergeDirection } from './merge-cells';
export { splitCellCommand } from './split-cell';
export type { SplitCellPayload, SplitDirection } from './split-cell';

export { setCellAttributesCommand } from './set-cell-attribute';
export type { SetCellAttributesPayload } from './set-cell-attribute';

export { setTableAttributesCommand } from './set-table-attributes';
export type { SetTableAttributesPayload, TableAttributeMap } from './set-table-attributes';

export { moveToNextCellCommand, moveToPreviousCellCommand } from './navigate-cell';

export { TABLE_COMMAND_META_KEY } from '../table-constants';

export { setFreezeRowModeCommand } from './set-freeze-row-mode';
export type { FreezeRowMode, FreezeRowPayload } from './set-freeze-row-mode';

export { toggleRowNumbersCommand } from './toggle-row-number';
