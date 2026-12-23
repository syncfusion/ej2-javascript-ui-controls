/**
 * Table adapter barrel — ProseMirror internals used by the table extension.
 *
 * Exports only PM-free function signatures (no PM types on public API).
 * Used by the Table Extension's commands and services.
 *
 * Internal to the table extension.
 */
export { createTableEditingPlugin, createCellFocusPlugin } from './table-plugin-adapter';

export {
    insertTable,
    insertRowBefore,
    insertRowAfter,
    deleteRow,
    insertColumnBefore,
    insertColumnAfter,
    deleteColumn,
    deleteTablePM,
    toggleHeaderRowPM,
    toggleHeaderColumnPM,
    setCellAttributes,
    moveToNextCell,
    moveToPreviousCell,
    getTableMap,
    isCursorInTable,
    insertParagraphInCell,
    canMergeCells,
    mergeCellsPM,
    canSplitCell,
    splitCellPM
} from './table-command-adapter';

export type {
    InsertionAnchor,
    MergeCellsOptions,
    SplitCellOptions
} from './table-command-adapter';

export {
    toPMCellSelection,
    fromPMCellSelection,
    remapCellSelection
} from './cell-selection-adapter';

export {
    applyCellAttributeBatch,
    readCurrentCellAttrs,
    CellAttributeChange
} from './table-property-helper';

export {
    applyTableAttributeBatch,
    readCurrentTableAttrs,
    TableAttributeChange
} from './table-property-helper';

export { createTableCellPaddingPlugin, TABLE_CELL_PADDING_PLUGIN_KEY } from './table-cell-padding-plugin';
