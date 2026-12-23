/**
 * table-command-adapter.ts — PM table command functions.
 *
 * Exports PM-command-style functions that follow the standard
 * `(state: PMEditorState, dispatch?: PMDispatch, ...args) => boolean` pattern.
 *
 * Uses prosemirror-tables utilities (TableMap, row/column ops) internally.
 * All PM imports come through pm-guard. No Syncfusion types are imported here.
 *
 * Internal to the table extension; ProseMirror types remain behind pm-guard.
 */
import { appendTrailingParagraphIfFinal } from '../../common/insert-trailing-paragraph';
import { TABLE_ACTIVE_CELL_META_KEY } from '../table-constants';
import type { MergeDirection } from '../commands/merge-cells';
import type { SplitDirection } from '../commands/split-cell';
import {
    HeaderTarget,
    toggleHeaderAxis,
    updateHeaderColumns,
    finalizeHeaders
} from './table-header-helper';
import {
    PMEditorState,
    PMTransaction,
    PMNode,
    PMNodeType,
    PMResolvedPos,
    PMSchema,
    PMTableMap,
    PMTableRect,
    pmAddRow,
    pmAddColumn,
    pmAddColumnBefore,
    pmAddColumnAfter,
    pmDeleteColumn,
    pmAddRowBefore,
    pmAddRowAfter,
    pmDeleteRow,
    pmDeleteTable,
    pmSetCellAttr,
    pmGoToNextCell,
    pmMergeCells,
    pmSplitCell,
    pmAddColSpan,
    pmTableNodeTypes,
    PMSelection,
    TextSelection,
    AllSelection,
    PMCellSelection
} from '../../../pm/pm-guard';

type PMDispatch = (tr: PMTransaction) => void;

// ── Table insertion ───────────────────────────────────────────────────────────

interface TableCellContext {
    tablePos: number;
    table: PMNode;
    cellPos: number;
    tableMap: PMTableMap;
    cellRect: ReturnType<PMTableMap['findCell']>;
}

/**
 * Anchor for an index-based insertion.
 *
 * The `cellPath` identifies the anchor cell from the document root (same
 * path format as `TableService.CellContext.cellPath`). When no anchor is
 * supplied, the insertion is anchored to the cursor's cell.
 */
export interface InsertionAnchor {
    /** Path from the document root to the anchor cell. */
    cellPath: number[];
}

/**
 * Resolves the enclosing table and cell context for the current selection.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @returns {TableCellContext | null} Table and cell context, or `null`
 * when the selection is not inside a table cell.
 */
function findTableCellContext(
    state: PMEditorState
): TableCellContext | null {
    const { $from } = state.selection;
    let tableDepth: number = -1;
    let cellDepth: number = -1;
    for (let depth: number = $from.depth; depth > 0; depth--) {
        const node: PMNode = $from.node(depth);
        if (cellDepth === -1 && (node.type.name === 'tableCell' || node.type.name === 'tableHeader')) {
            cellDepth = depth;
        }
        if (node.type.name === 'table') {
            tableDepth = depth;
            break;
        }
    }
    if (tableDepth === -1 || cellDepth === -1) {
        return null;
    }
    const table: PMNode = $from.node(tableDepth);
    const tablePos: number = $from.before(tableDepth);
    const tableStart: number = $from.start(tableDepth);
    const cellDocPos: number = $from.before(cellDepth);
    const cellPos: number = cellDocPos - tableStart;
    const tableMap: PMTableMap = PMTableMap.get(table);
    return {
        tablePos,
        table,
        cellPos,
        tableMap,
        cellRect: tableMap.findCell(cellPos)
    };
}

/**
 * Sets a text cursor inside the specified table cell.
 *
 * @param {PMTransaction} tr - Current PM transaction.
 * @param {number} tablePos - Position before the table node.
 * @param {number} row - Zero-based target row.
 * @param {number} column - Zero-based target column.
 * @returns {void}
 */
function setCursorInTableCell(
    tr: PMTransaction,
    tablePos: number,
    row: number,
    column: number
): void {
    const mappedTablePos: number = tr.mapping.map(tablePos, 1);
    const table: PMNode | null = tr.doc.nodeAt(mappedTablePos);
    if (!table) {
        return;
    }
    const tableMap: PMTableMap = PMTableMap.get(table);
    const cellPos: number = tableMap.positionAt(row, column, table);
    const cellStart: number = mappedTablePos + 1 + cellPos;
    tr.setSelection(
        TextSelection.near(tr.doc.resolve(cellStart + 1))
    );
}

type PMTableCommand = (
    state: PMEditorState,
    dispatch?: PMDispatch
) => boolean;

/**
 * A resolved insertion anchor shared by both insertion paths.
 */
interface InsertionTarget {
    /** Position immediately before the target table node. */
    tablePos: number;
    /** The target table node. */
    table: PMNode;
    /** Zero-based grid row index anchoring the insertion. */
    row: number;
    /** Zero-based grid column index anchoring the insertion. */
    column: number;
    /** Grid row index just past the anchor cell (its top plus its rowspan). */
    rowEnd: number;
    /** Grid column index just past the anchor cell (its left plus its colspan). */
    columnEnd: number;
}

/**
 * Resolves a cell path `[..tablePath, rowIdx, colIdx]` to the absolute
 * document position before the target cell (the convention `TableMap.findCell`
 * expects after subtracting the table's start). The document root has no
 * opening token, so the first segment adds no `+1`; each nested level adds
 * `+1` for its parent's opening token.
 *
 * Returns null when the path is malformed, out of bounds, or does not end
 * at a table cell (e.g. a stale path after a document change).
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {number[]} cellPath - Path from the document root to the cell.
 * @returns {number | null} Absolute document position before the cell, or null.
 */
function resolveCellPath(state: PMEditorState, cellPath: readonly number[]): number | null {
    if (!cellPath || cellPath.length < 3) { return null; }

    let pos: number = 0;
    let node: PMNode = state.doc;
    for (let i: number = 0; i < cellPath.length; i++) {
        const index: number = cellPath[i as number];
        if (typeof index !== 'number' || !Number.isInteger(index) ||
            index < 0 || index >= node.childCount) {
            return null;
        }
        if (i > 0) {
            // Skip the opening token of the parent we are currently inside.
            // The document root has no opening token, so segment 0 adds none.
            pos += 1;
        }
        for (let c: number = 0; c < index; c++) {
            pos += node.child(c).nodeSize;
        }
        node = node.child(index);
    }

    // The final node must be a table cell (body or header) for the resolved
    // position to be a valid TableMap.findCell argument.
    const typeName: string = node.type.name;
    if (typeName !== 'tableCell' && typeName !== 'tableHeader') {
        return null;
    }
    return pos;
}

/**
 * Resolves the insertion target for an index-based insertion — locates the
 * table from the cell path and computes the anchor cell's grid coordinates.
 * The cursor need not be inside the target table.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {number[]} cellPath - Path from document root to an anchor cell.
 * @returns {InsertionTarget | null} Resolved target, or null when unresolvable.
 */
function resolveInsertionTarget(state: PMEditorState, cellPath: readonly number[]): InsertionTarget | null {
    const cellPos: number | null = resolveCellPath(state, cellPath);
    if (cellPos === null) {
        return null;
    }

    const $cellPos: PMResolvedPos = state.doc.resolve(cellPos);
    let tableDepth: number = -1;
    for (let depth: number = $cellPos.depth; depth > 0; depth--) {
        if ($cellPos.node(depth).type.name === 'table') {
            tableDepth = depth;
            break;
        }
    }
    if (tableDepth === -1) {
        return null;
    }

    const table: PMNode = $cellPos.node(tableDepth);
    const tablePos: number = $cellPos.before(tableDepth);
    const tableStart: number = $cellPos.start(tableDepth);
    const relativeCellPos: number = cellPos - tableStart;
    const tableMap: PMTableMap = PMTableMap.get(table);
    if (relativeCellPos < 0 || relativeCellPos >= table.content.size) {
        return null;
    }
    let cellRect: ReturnType<PMTableMap['findCell']>;
    try {
        cellRect = tableMap.findCell(relativeCellPos);
    } catch (_error) {
        // The offset does not land on a cell (e.g. a stale path after a
        // document change). Treat as unresolvable rather than crashing.
        return null;
    }
    return {
        tablePos,
        table,
        row: cellRect.top,
        column: cellRect.left,
        rowEnd: cellRect.bottom,
        columnEnd: cellRect.right
    };
}

/** Half-open range of logical columns. */
interface ColumnRange {
    left: number;
    right: number;
}

/**
 * Logical columns the structural command acts on: the selected cell range,
 * or the cursor cell (the same rectangle prosemirror-tables' commands use).
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {TableCellContext} context - Table and cursor-cell context.
 * @returns {ColumnRange} Half-open logical column range.
 */
function actedColumns(state: PMEditorState, context: TableCellContext): ColumnRange {
    if (state.selection instanceof PMCellSelection) {
        const resolved: ReturnType<typeof resolveSelectedCells> = resolveSelectedCells(state);
        if (resolved) { return { left: resolved.rect.left, right: resolved.rect.right }; }
    }
    return { left: context.cellRect.left, right: context.cellRect.right };
}

/**
 * Moves the Header Columns at or after `index` one column to the right; the
 * inserted column itself stays unclassified.
 *
 * @param {PMTransaction} tr - Transaction holding the insertion.
 * @param {number} tablePos - Position before the table.
 * @param {number} index - Logical index of the inserted column.
 * @returns {void}
 */
function shiftHeaderColumnsForInsert(tr: PMTransaction, tablePos: number, index: number): void {
    updateHeaderColumns(tr, tablePos, (columns: number[]): number[] =>
        columns.map((c: number): number => c >= index ? c + 1 : c));
}

/**
 * Drops the Header Columns in `[from, to)` and closes the gap they leave.
 *
 * @param {PMTransaction} tr - Transaction holding the deletion.
 * @param {number} tablePos - Position before the table.
 * @param {number} from - First deleted logical column.
 * @param {number} to - Logical column after the last deleted one.
 * @returns {void}
 */
function shiftHeaderColumnsForDelete(tr: PMTransaction, tablePos: number, from: number, to: number): void {
    updateHeaderColumns(tr, tablePos, (columns: number[]): number[] => columns
        .filter((c: number): boolean => c < from || c >= to)
        .map((c: number): number => c >= to ? c - (to - from) : c));
}

/**
 * Inserts a row or column at a grid index, cursor-free. Delegates to
 * prosemirror-tables' `addRow` / `addColumn`, which widen or extend any
 * cell whose span crosses the insertion line, so merged cells keep a valid
 * grid.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {InsertionTarget} target - Resolved insertion target.
 * @param {'row' | 'column'} kind - A row or a column is being inserted.
 * @param {'before' | 'after'} placement - Relative to the anchor index.
 * @param {PMDispatch} [dispatch] - Dispatch function (optional for dry-run).
 * @returns {boolean} Always true when the target resolved (caller validated ranges).
 */
function insertAtIndex(
    state: PMEditorState,
    target: InsertionTarget,
    kind: 'row' | 'column',
    placement: 'before' | 'after',
    dispatch: PMDispatch | undefined
): boolean {
    if (!dispatch) { return true; }

    const isRow: boolean = kind === 'row';
    // Inserting after a merged cell goes past its far edge, not into the span.
    const insertIndex: number = placement === 'before'
        ? (isRow ? target.row : target.column)
        : (isRow ? target.rowEnd : target.columnEnd);

    const tr: PMTransaction = state.tr;
    const tableRect: PMTableRect = {
        map: PMTableMap.get(target.table),
        table: target.table,
        tableStart: target.tablePos + 1
    } as PMTableRect;
    if (isRow) {
        pmAddRow(tr, tableRect, insertIndex);
    } else {
        pmAddColumn(tr, tableRect, insertIndex);
        shiftHeaderColumnsForInsert(tr, target.tablePos, insertIndex);
    }
    finalizeHeaders(tr, target.tablePos, target.table);

    const mappedTablePos: number = tr.mapping.map(target.tablePos, 1);
    const tableAfter: PMNode | null = tr.doc.nodeAt(mappedTablePos);
    if (tableAfter) {
        const newMap: PMTableMap = PMTableMap.get(tableAfter);
        setCursorInTableCell(
            tr,
            target.tablePos,
            Math.min(isRow ? insertIndex : target.row, newMap.height - 1),
            Math.min(isRow ? target.column : insertIndex, newMap.width - 1)
        );
    }
    dispatch(tr);
    return true;
}

/**
 * Executes a table command and restores the cursor to the target cell
 * computed by `getTargetCell`.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {PMDispatch} [dispatch] - Optional transaction dispatch function.
 * @param {PMTableCommand} command - PM table command to execute.
 * @param {Function} getTargetCell - Computes the target row/column.
 * @param {Function} [adjust] - Updates header metadata inside the dispatched transaction.
 * @returns {boolean} `true` if the command was applicable and executed.
 */
function executeTableCellCommand(
    state: PMEditorState,
    dispatch: PMDispatch | undefined,
    command: PMTableCommand,
    getTargetCell: (
        context: TableCellContext
    ) => { row: number; column: number },
    adjust?: (tr: PMTransaction, context: TableCellContext) => void
): boolean {
    const context: TableCellContext | null = findTableCellContext(state);
    if (!context) {
        return false;
    }
    return command(
        state,
        dispatch
            ? (tr: PMTransaction): void => {
                if (adjust) {
                    adjust(tr, context);
                }
                finalizeHeaders(tr, context.tablePos, context.table);
                const target: { row: number; column: number } =
                    getTargetCell(context);
                setCursorInTableCell(
                    tr,
                    context.tablePos,
                    target.row,
                    target.column
                );
                dispatch(tr);
            }
            : undefined
    );
}

/**
 * Header classification applied to a newly created table.
 *
 * @hidden
 */
export interface NewTableHeaderOptions {
    /** Classify the first row as a Header Row. */
    withHeaderRow?: boolean;
    /** Classify the first logical column as a Header Column. */
    withHeaderColumn?: boolean;
}

/**
 * Inserts a new table at the current cursor position.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {PMDispatch} [dispatch] - Optional dispatch function.
 * @param {number} rows - Number of rows for the new table (≥ 1).
 * @param {number} columns - Number of columns for the new table (≥ 1).
 * @param {NewTableHeaderOptions} [headers] - Header Row / Column classification of the new table.
 * @returns {boolean} `true` if the operation was applicable.
 */
export function insertTable(
    state: PMEditorState,
    dispatch: PMDispatch | undefined,
    rows: number,
    columns: number,
    headers: NewTableHeaderOptions = {}
): boolean {
    const schema: PMSchema = state.schema;
    const headerType: PMNodeType | undefined = schema.nodes['tableHeader'];
    const withHeaderRow: boolean = headers.withHeaderRow === true && !!headerType;
    const withHeaderColumn: boolean = headers.withHeaderColumn === true && !!headerType;
    const tableType: PMNodeType | undefined = schema.nodes['table'];
    const rowType: PMNodeType | undefined = schema.nodes['tableRow'];
    const cellType: PMNodeType | undefined = schema.nodes['tableCell'];
    const paraType: PMNodeType | undefined = schema.nodes['paragraph'];

    if (!tableType || !rowType || !cellType || !paraType) { return false; }

    if (dispatch) {
        const tr: PMTransaction = state.tr;

        // Build table structure
        const tableRows: PMNode[] = [];
        for (let r: number = 0; r < rows; r++) {
            const cells: PMNode[] = [];
            for (let c: number = 0; c < columns; c++) {
                const para: PMNode = paraType.createAndFill() as PMNode;
                const isHeaderCell: boolean = (withHeaderRow && r === 0) || (withHeaderColumn && c === 0);
                const cell: PMNode = (isHeaderCell ? headerType : cellType).createAndFill(
                    { colspan: 1, rowspan: 1 },
                    para
                ) as PMNode;
                cells.push(cell);
            }
            const row: PMNode = rowType.createAndFill({ isHeader: withHeaderRow && r === 0 }, cells) as PMNode;
            tableRows.push(row);
        }

        const table: PMNode = tableType.createAndFill({ headerColumns: withHeaderColumn ? [0] : null }, tableRows) as PMNode;

        // Replace the trailing empty paragraph with the table (or insert at
        // the caret), then append a fresh paragraph for continued editing.
        const trailingPara: { start: number; size: number } | null = ((): { start: number; size: number } | null => {
            const doc: { childCount: number; content: { size: number }; child: (n: number) => PMNode } = state.doc;
            if (doc.childCount < 1) { return null; }
            const last: PMNode = doc.child(doc.childCount - 1);
            if (last.type.name !== 'paragraph' || last.childCount !== 0) { return null; }
            const endPos: number = doc.content.size;
            const startPos: number = endPos - last.nodeSize;
            const isSoleContent: boolean = doc.childCount === 1;
            if (!isSoleContent) {
                const caret: number = state.selection.from;
                if (caret < startPos || caret > endPos) { return null; }
            }
            return { start: startPos, size: last.nodeSize };
        })();

        let tablePos: number;

        if (trailingPara !== null) {
            const trailingParaStart: number = trailingPara.start;
            tr.replaceWith(
                trailingParaStart,
                trailingParaStart + trailingPara.size,
                table
            );
            tablePos = trailingParaStart;
        } else {
            tablePos = state.selection.to;
            tr.insert(tablePos, table);
        }

        appendTrailingParagraphIfFinal(tr, schema, tablePos);

        tr.setSelection(TextSelection.near(tr.doc.resolve(tablePos + 4)));
        dispatch(tr.scrollIntoView());
    }

    return true;
}

// ── Row operations ────────────────────────────────────────────────────────────

/**
 * Inserts a row before the cursor row or, with `target`, before the row
 * anchored by the cell path (cursor may be outside the table). Cell types
 * mirror the neighbouring row.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {PMDispatch} [dispatch] - Optional dispatch function.
 * @param {InsertionAnchor} [target] - Optional cellPath-anchored target.
 * @returns {boolean} `true` if the operation was applicable.
 */
export function insertRowBefore(
    state: PMEditorState,
    dispatch?: PMDispatch,
    target?: InsertionAnchor
): boolean {
    if (target && target.cellPath) {
        const resolved: InsertionTarget | null =
            resolveInsertionTarget(state, target.cellPath);
        if (!resolved) { return false; }
        return insertAtIndex(state, resolved, 'row', 'before', dispatch);
    }
    return executeTableCellCommand(
        state,
        dispatch,
        pmAddRowBefore,
        ({ cellRect }: { cellRect: ReturnType<PMTableMap['findCell']>; }) => ({
            row: cellRect.top,
            column: cellRect.left
        })
    );
}

/**
 * Inserts a row after the cursor row or, with `target`, after the anchored
 * row. See {@link insertRowBefore} for the two operating modes.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {PMDispatch} [dispatch] - Optional dispatch function.
 * @param {InsertionAnchor} [target] - Optional cellPath-anchored target.
 * @returns {boolean} `true` if the operation was applicable.
 */
export function insertRowAfter(
    state: PMEditorState,
    dispatch?: PMDispatch,
    target?: InsertionAnchor
): boolean {
    if (target && target.cellPath) {
        const resolved: InsertionTarget | null =
            resolveInsertionTarget(state, target.cellPath);
        if (!resolved) { return false; }
        return insertAtIndex(state, resolved, 'row', 'after', dispatch);
    }
    return executeTableCellCommand(
        state,
        dispatch,
        pmAddRowAfter,
        ({ cellRect }: { cellRect: ReturnType<PMTableMap['findCell']>; }) => ({
            // TableMap rectangles are half-open, so bottom is the
            // first row after the current cell.
            row: cellRect.bottom,
            column: 0
        })
    );
}

/**
 * Deletes the row containing the cursor.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {PMDispatch} [dispatch] - Optional dispatch function.
 * @returns {boolean} `true` if the operation was applicable.
 */
export function deleteRow(
    state: PMEditorState,
    dispatch?: PMDispatch
): boolean {
    const tableContext: TableCellContext | null =
        findTableCellContext(state);
    if (!tableContext) {
        return false;
    }
    const tableMap: PMTableMap = PMTableMap.get(tableContext.table);
    const cellRect: ReturnType<PMTableMap['findCell']> =
        tableMap.findCell(tableContext.cellPos);
    // Keep the same column.
    // After deletion, the next row takes the deleted row's index.
    // If the deleted row is the last row, use the previous row.
    const targetRow: number =
        Math.min(cellRect.top, tableMap.height - 2);
    return pmDeleteRow(
        state,
        dispatch
            ? (tr: PMTransaction): void => {
                finalizeHeaders(tr, tableContext.tablePos, tableContext.table);
                const mappedTablePos: number =
                    tr.mapping.map(tableContext.tablePos, 1);
                const table: PMNode | null =
                    tr.doc.nodeAt(mappedTablePos);
                if (table && targetRow >= 0) {
                    const newTableMap: PMTableMap =
                        PMTableMap.get(table);
                    if (targetRow < newTableMap.height) {
                        setCursorInTableCell(
                            tr,
                            tableContext.tablePos,
                            targetRow,
                            Math.min(
                                cellRect.left,
                                newTableMap.width - 1
                            )
                        );
                    }
                }
                dispatch(tr);
            }
            : undefined
    );
}

// ── Column operations ─────────────────────────────────────────────────────────

/**
 * Inserts a column before the cursor column or, with `target`, before the
 * anchored column. See {@link insertRowBefore} for the two operating modes.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {PMDispatch} [dispatch] - Optional dispatch function.
 * @param {InsertionAnchor} [target] - Optional cellPath-anchored target.
 * @returns {boolean} `true` if the operation was applicable.
 */
export function insertColumnBefore(
    state: PMEditorState,
    dispatch?: PMDispatch,
    target?: InsertionAnchor
): boolean {
    if (target && target.cellPath) {
        const resolved: InsertionTarget | null =
            resolveInsertionTarget(state, target.cellPath);
        if (!resolved) { return false; }
        return insertAtIndex(state, resolved, 'column', 'before', dispatch);
    }
    return executeTableCellCommand(
        state,
        dispatch,
        pmAddColumnBefore,
        ({ cellRect }: { cellRect: ReturnType<PMTableMap['findCell']>; }) => ({
            row: cellRect.top,
            column: cellRect.left
        }),
        (tr: PMTransaction, context: TableCellContext): void =>
            shiftHeaderColumnsForInsert(tr, context.tablePos, actedColumns(state, context).left)
    );
}

/**
 * Inserts a column after the cursor column or, with `target`, after the
 * anchored column. See {@link insertRowBefore} for the two operating modes.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {PMDispatch} [dispatch] - Optional dispatch function.
 * @param {InsertionAnchor} [target] - Optional cellPath-anchored target.
 * @returns {boolean} `true` if the operation was applicable.
 */
export function insertColumnAfter(
    state: PMEditorState,
    dispatch?: PMDispatch,
    target?: InsertionAnchor
): boolean {
    if (target && target.cellPath) {
        const resolved: InsertionTarget | null =
            resolveInsertionTarget(state, target.cellPath);
        if (!resolved) { return false; }
        return insertAtIndex(state, resolved, 'column', 'after', dispatch);
    }
    return executeTableCellCommand(
        state,
        dispatch,
        pmAddColumnAfter,
        ({ cellRect }: { cellRect: ReturnType<PMTableMap['findCell']>; }) => ({
            // TableMap rectangles are half-open, so right is the
            // first column after the current cell.
            row: cellRect.top,
            column: cellRect.right
        }),
        (tr: PMTransaction, context: TableCellContext): void =>
            shiftHeaderColumnsForInsert(tr, context.tablePos, actedColumns(state, context).right)
    );
}

/**
 * Deletes the column containing the cursor.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {PMDispatch} [dispatch] - Optional dispatch function.
 * @returns {boolean} `true` if the operation was applicable.
 */
export function deleteColumn(
    state: PMEditorState,
    dispatch?: PMDispatch
): boolean {
    const tableContext: TableCellContext | null =
        findTableCellContext(state);
    if (!tableContext) {
        return false;
    }
    const tableMap: PMTableMap = PMTableMap.get(tableContext.table);
    const cellRect: ReturnType<PMTableMap['findCell']> =
        tableMap.findCell(tableContext.cellPos);
    // Keep the same row.
    // After deletion, the next column takes the deleted column's index.
    // If the deleted column is the last column, use the previous column.
    const targetColumn: number =
        Math.min(cellRect.left, tableMap.width - 2);
    const deleted: ColumnRange = actedColumns(state, tableContext);
    return pmDeleteColumn(
        state,
        dispatch
            ? (tr: PMTransaction): void => {
                shiftHeaderColumnsForDelete(tr, tableContext.tablePos, deleted.left, deleted.right);
                finalizeHeaders(tr, tableContext.tablePos, tableContext.table);
                const mappedTablePos: number =
                    tr.mapping.map(tableContext.tablePos, 1);
                const table: PMNode | null =
                    tr.doc.nodeAt(mappedTablePos);
                if (table && targetColumn >= 0) {
                    const newTableMap: PMTableMap =
                        PMTableMap.get(table);
                    if (targetColumn < newTableMap.width) {
                        setCursorInTableCell(
                            tr,
                            tableContext.tablePos,
                            cellRect.top,
                            Math.min(
                                targetColumn,
                                newTableMap.width - 1
                            )
                        );
                    }
                }
                dispatch(tr);
            }
            : undefined
    );
}

// ── Table deletion ────────────────────────────────────────────────────────────

/**
 * Deletes the entire table containing the cursor.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {PMDispatch} [dispatch] - Optional dispatch function.
 * @returns {boolean} `true` if the operation was applicable.
 */
export function deleteTablePM(
    state: PMEditorState,
    dispatch?: PMDispatch
): boolean {
    return pmDeleteTable(state, dispatch);
}

// ── Header operations ─────────────────────────────────────────────────────────

/**
 * Toggles the Header Row classification of the first logical row or of the
 * row(s) holding the selection, then re-types the cells. Header Columns are
 * not touched, so an intersection cell stays a header while its column is.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {PMDispatch} [dispatch] - Optional dispatch function.
 * @param {HeaderTarget} [target] - `current` (default) or `first`.
 * @returns {boolean} `true` if the operation was applicable.
 */
export function toggleHeaderRowPM(
    state: PMEditorState,
    dispatch?: PMDispatch,
    target: HeaderTarget = 'current'
): boolean {
    const base: MergeBase | null = resolveMergeBase(state);
    if (!base) { return false; }
    return toggleHeaderAxis(state, dispatch, base, 'row', target);
}

/**
 * Toggles the Header Column classification of the first logical column or of
 * the column(s) holding the selection, then re-types the cells. Header Rows
 * are not touched.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {PMDispatch} [dispatch] - Optional dispatch function.
 * @param {HeaderTarget} [target] - `current` (default) or `first`.
 * @returns {boolean} `true` if the operation was applicable.
 */
export function toggleHeaderColumnPM(
    state: PMEditorState,
    dispatch?: PMDispatch,
    target: HeaderTarget = 'current'
): boolean {
    const base: MergeBase | null = resolveMergeBase(state);
    if (!base) { return false; }
    return toggleHeaderAxis(state, dispatch, base, 'column', target);
}

/**
 * Sets a declared cell attribute on the cell(s) in the current selection.
 * Schema-validated: PM rejects unknown keys at runtime.
 *
 * @param {string} attrName - Declared attribute name (e.g. 'backgroundColor').
 * @param {*} value - The attribute value.
 * @param {PMEditorState} state - Current PM editor state.
 * @param {PMDispatch} [dispatch] - Optional dispatch function.
 * @returns {boolean} `true` if the operation was applicable.
 */
export function setCellAttributes(
    attrName: string,
    value: unknown,
    state: PMEditorState,
    dispatch?: PMDispatch
): boolean {
    return pmSetCellAttr(attrName, value)(state, dispatch);
}

// ── Merge and split ───────────────────────────────────────────────────────────

/**
 * Places a text cursor at the start of the cell at `cellPos`. Falls back to
 * the nearest selection when the cell has no text position of its own.
 *
 * @param {PMTransaction} tr - Transaction whose selection is replaced.
 * @param {number} cellPos - Document position before the cell.
 * @returns {void}
 */
function setCursorAtCellStart(tr: PMTransaction, cellPos: number): void {
    const cell: PMNode | null = tr.doc.nodeAt(cellPos);
    if (!cell) { return; }
    const found: PMSelection | null = PMSelection.findFrom(tr.doc.resolve(cellPos + 1), 1, true);
    if (found && found instanceof TextSelection && found.from < cellPos + cell.nodeSize) {
        tr.setSelection(found);
        return;
    }
    tr.setSelection(TextSelection.near(tr.doc.resolve(cellPos + 1)));
}

/**
 * Resolves the cells covered by the current cell selection.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @returns {object | null} The table, its start, map, rectangle and distinct cell positions, or null.
 */
function resolveSelectedCells(state: PMEditorState): {
    table: PMNode; tableStart: number; map: PMTableMap;
    rect: ReturnType<PMTableMap['rectBetween']>; positions: number[];
} | null {
    const sel: PMSelection = state.selection;
    if (!(sel instanceof PMCellSelection)) { return null; }
    const tableStart: number = sel.$anchorCell.start(-1);
    const table: PMNode = sel.$anchorCell.node(-1);
    const map: PMTableMap = PMTableMap.get(table);
    const rect: ReturnType<PMTableMap['rectBetween']> =
        map.rectBetween(sel.$anchorCell.pos - tableStart, sel.$headCell.pos - tableStart);
    return { table, tableStart, map, rect, positions: map.cellsInRect(rect) };
}

/**
 * Options of {@link mergeCellsPM}. Without a `direction` the current cell
 * selection is merged.
 *
 * @hidden
 */
export interface MergeCellsOptions {
    /** Merge the current cell with the neighbouring cells in this direction. */
    direction?: MergeDirection;
    /** Number of neighbouring cells to merge (default 1). Fewer are merged when fewer are eligible. */
    neighborCount?: number;
    /** Merge every eligible neighbouring cell in the direction. Takes precedence over `neighborCount`. */
    mergeAll?: boolean;
}

/**
 * Options of {@link splitCellPM}.
 *
 * @hidden
 */
export interface SplitCellOptions {
    /**
     * Splits the cell in two: `horizontal` makes two cells side by side,
     * `vertical` makes two stacked cells. Required for a cell that is not
     * merged. A merged cell splits into two cells that share its span; without
     * a direction it is split back into all of its grid cells.
     */
    direction?: SplitDirection;
}

type TableRectangle = ReturnType<PMTableMap['findCell']>;

interface MergeBase {
    table: PMNode;
    tableStart: number;
    map: PMTableMap;
    rect: TableRectangle;
}

/**
 * Resolves the rectangle a directional merge starts from: the selected cell
 * range, or the cell holding the cursor.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @returns {MergeBase | null} The table geometry, or null outside a table.
 */
function resolveMergeBase(state: PMEditorState): MergeBase | null {
    if (state.selection instanceof PMCellSelection) {
        const resolved: ReturnType<typeof resolveSelectedCells> = resolveSelectedCells(state);
        return resolved ? { table: resolved.table, tableStart: resolved.tableStart, map: resolved.map, rect: resolved.rect } : null;
    }
    const context: TableCellContext | null = findTableCellContext(state);
    if (!context) { return null; }
    return { table: context.table, tableStart: context.tablePos + 1, map: context.tableMap, rect: context.cellRect };
}

/**
 * Whether every cell touching `rect` lies completely inside it.
 *
 * @param {PMTableMap} map - The table map.
 * @param {TableRectangle} rect - The rectangle to test.
 * @returns {boolean} `true` if no cell crosses the rectangle's edge.
 */
function isCleanRect(map: PMTableMap, rect: TableRectangle): boolean {
    // `cellsInRect` leaves out a cell that starts above or left of the
    // rectangle, so the cells on the top and left edges are checked directly.
    for (let col: number = rect.left; col < rect.right; col++) {
        if (rect.top > 0 && map.map[rect.top * map.width + col] === map.map[(rect.top - 1) * map.width + col]) { return false; }
    }
    for (let row: number = rect.top; row < rect.bottom; row++) {
        if (rect.left > 0 && map.map[row * map.width + rect.left] === map.map[row * map.width + rect.left - 1]) { return false; }
    }
    const positions: number[] = map.cellsInRect(rect);
    for (let i: number = 0; i < positions.length; i++) {
        const cell: TableRectangle = map.findCell(positions[i as number]);
        if (cell.right > rect.right || cell.bottom > rect.bottom) {
            return false;
        }
    }
    return true;
}

/**
 * Grows `rect` by the next neighbouring cell group in `direction`. The cells
 * in the adjacent line must fit within the rectangle's other dimension, and
 * the grown rectangle must not cut any cell.
 *
 * @param {MergeBase} base - Table geometry.
 * @param {TableRectangle} rect - The current rectangle.
 * @param {MergeDirection} direction - Direction to grow.
 * @returns {TableRectangle | null} The grown rectangle, or null when it cannot grow.
 */
function growRect(base: MergeBase, rect: TableRectangle, direction: MergeDirection): TableRectangle | null {
    const { map } = base;
    const horizontal: boolean = direction === 'right' || direction === 'left';
    const line: number = direction === 'right' ? rect.right : direction === 'left' ? rect.left - 1
        : direction === 'bottom' ? rect.bottom : rect.top - 1;
    if (line < 0 || line >= (horizontal ? map.width : map.height)) { return null; }

    const grown: TableRectangle = { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
    const from: number = horizontal ? rect.top : rect.left;
    const to: number = horizontal ? rect.bottom : rect.right;
    for (let i: number = from; i < to; i++) {
        const pos: number = horizontal ? map.map[i * map.width + line] : map.map[line * map.width + i];
        const cell: TableRectangle = map.findCell(pos);
        const fits: boolean = horizontal
            ? cell.top >= rect.top && cell.bottom <= rect.bottom
            : cell.left >= rect.left && cell.right <= rect.right;
        if (!fits) { return null; }
        if (direction === 'right') { grown.right = Math.max(grown.right, cell.right); }
        if (direction === 'left') { grown.left = Math.min(grown.left, cell.left); }
        if (direction === 'bottom') { grown.bottom = Math.max(grown.bottom, cell.bottom); }
        if (direction === 'top') { grown.top = Math.min(grown.top, cell.top); }
    }
    return isCleanRect(map, grown) ? grown : null;
}

/**
 * Returns a copy of `state` whose selection is a cell selection covering `rect`.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {MergeBase} base - Table geometry.
 * @param {TableRectangle} rect - The rectangle to select.
 * @returns {PMEditorState} The state with the cell selection applied.
 */
function withCellSelection(state: PMEditorState, base: MergeBase, rect: TableRectangle): PMEditorState {
    const { map, tableStart } = base;
    const anchor: number = tableStart + map.map[rect.top * map.width + rect.left];
    const head: number = tableStart + map.map[(rect.bottom - 1) * map.width + rect.right - 1];
    return state.apply(state.tr.setSelection(new PMCellSelection(state.doc.resolve(anchor), state.doc.resolve(head))));
}

/**
 * Works out which cells a merge applies to and returns a state selecting
 * exactly those cells.
 *
 *  - With a `direction`, the current cell (or selected range) grows over
 *    `neighborCount` neighbouring cells (all of them with `mergeAll`), stopping early
 *    when a neighbour would make the area non-rectangular. Header and body
 *    cells can take part.
 *  - Without a `direction`, the cell selection is used as it is, so selecting
 *    the whole table merges every cell, header cells included.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {MergeCellsOptions} [options] - Merge options.
 * @returns {PMEditorState | null} A state with the cells to merge selected, or null.
 */
function prepareMergeState(state: PMEditorState, options?: MergeCellsOptions): PMEditorState | null {
    const base: MergeBase | null = resolveMergeBase(state);
    if (!base) { return null; }

    const direction: MergeDirection | undefined = options ? options.direction : undefined;
    if (direction === undefined) {
        return state.selection instanceof PMCellSelection ? state : null;
    }

    if (['right', 'left', 'top', 'bottom'].indexOf(direction) === -1) { return null; }
    const mergeAll: boolean = !!(options && options.mergeAll);
    const neighborCount: number = options && options.neighborCount !== undefined ? options.neighborCount : 1;
    if (!mergeAll && (!Number.isInteger(neighborCount) || neighborCount < 1)) { return null; }

    let rect: TableRectangle = base.rect;
    let merged: number = 0;
    while (mergeAll || merged < neighborCount) {
        const grown: TableRectangle | null = growRect(base, rect, direction);
        if (!grown) { break; }
        rect = grown;
        merged++;
    }
    return merged === 0 ? null : withCellSelection(state, base, rect);
}

/**
 * Checks whether cells can be merged: a cell selection of at least two
 * distinct cells (header and body cells may be mixed) that prosemirror-tables
 * accepts (no partial overlap with an existing merged cell), or a directional
 * merge from the current cell. Never changes the document or the selection.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {MergeCellsOptions} [options] - Directional merge options.
 * @returns {boolean} `true` if the cells can be merged.
 * @hidden
 */
export function canMergeCells(state: PMEditorState, options?: MergeCellsOptions): boolean {
    const prepared: PMEditorState | null = prepareMergeState(state, options);
    if (!prepared) { return false; }
    const resolved: ReturnType<typeof resolveSelectedCells> = resolveSelectedCells(prepared);
    if (!resolved || resolved.positions.length < 2) { return false; }
    return pmMergeCells(prepared);
}

/**
 * Merges cells into the top-left cell in a single transaction.
 *
 * `colwidth` keeps every known column width (unknown ones are `0`), `width`
 * is cleared when the merged cell spans several columns, `height` is cleared
 * when it spans several rows, and the cursor is placed at the start of the
 * merged cell.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {PMDispatch} [dispatch] - Optional dispatch function.
 * @param {MergeCellsOptions} [options] - Directional merge options.
 * @returns {boolean} `true` if the cells were (or can be) merged.
 * @hidden
 */
export function mergeCellsPM(state: PMEditorState, dispatch?: PMDispatch, options?: MergeCellsOptions): boolean {
    if (!canMergeCells(state, options)) { return false; }
    if (!dispatch) { return true; }

    const prepared: PMEditorState = prepareMergeState(state, options) as PMEditorState;
    const resolved: NonNullable<ReturnType<typeof resolveSelectedCells>> =
        resolveSelectedCells(prepared) as NonNullable<ReturnType<typeof resolveSelectedCells>>;
    const { map, rect, table, tableStart } = resolved;
    const colspan: number = rect.right - rect.left;
    const rowspan: number = rect.bottom - rect.top;

    // Known widths of the columns in the destination row, read before merging.
    const widths: number[] = [];
    for (let col: number = rect.left; col < rect.right; col++) {
        const cellPos: number = map.map[rect.top * map.width + col];
        const cell: PMNode = table.nodeAt(cellPos) as PMNode;
        const known: number[] | null = cell.attrs.colwidth as number[] | null;
        widths.push(known && known[col - map.colCount(cellPos)] ? known[col - map.colCount(cellPos)] : 0);
    }
    const mergedPos: number = tableStart + map.map[rect.top * map.width + rect.left];

    const captured: PMTransaction[] = [];
    pmMergeCells(prepared, (mergeTr: PMTransaction): void => { captured.push(mergeTr); });
    if (captured.length === 0) { return false; }
    const tr: PMTransaction = captured[0];

    const mergedCell: PMNode = tr.doc.nodeAt(mergedPos) as PMNode;
    tr.setNodeMarkup(mergedPos, null, {
        ...mergedCell.attrs,
        colwidth: widths.some((w: number): boolean => w > 0) ? widths : null,
        width: colspan > 1 ? null : mergedCell.attrs.width,
        height: rowspan > 1 ? null : mergedCell.attrs.height
    });
    finalizeHeaders(tr, tableStart - 1, table);
    setCursorAtCellStart(tr, mergedPos);
    dispatch(tr);
    return true;
}

/**
 * Resolves the cell a split applies to: the cell holding the cursor, or the
 * single cell of a one-cell selection.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @returns {object | null} The cell node, its document position and table, or null.
 */
function resolveSplitTarget(state: PMEditorState): {
    cell: PMNode; cellPos: number; table: PMNode; tableStart: number; fromCellSelection: boolean;
} | null {
    const sel: PMSelection = state.selection;
    if (sel instanceof PMCellSelection) {
        if (sel.$anchorCell.pos !== sel.$headCell.pos || !sel.$anchorCell.nodeAfter) { return null; }
        return {
            cell: sel.$anchorCell.nodeAfter,
            cellPos: sel.$anchorCell.pos,
            table: sel.$anchorCell.node(-1),
            tableStart: sel.$anchorCell.start(-1),
            fromCellSelection: true
        };
    }
    const context: TableCellContext | null = findTableCellContext(state);
    if (!context) { return null; }
    const tableStart: number = context.tablePos + 1;
    const cell: PMNode | null = context.table.nodeAt(context.cellPos);
    if (!cell) { return null; }
    return { cell, cellPos: tableStart + context.cellPos, table: context.table, tableStart, fromCellSelection: false };
}

/**
 * Checks whether the cell under the cursor can be split. A merged cell can
 * always be split: without a direction back into its grid cells, with a
 * direction into two cells. A cell that is not merged needs a direction and
 * must not be a header cell.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {SplitCellOptions} [options] - Split options.
 * @returns {boolean} `true` if the cell can be split.
 * @hidden
 */
export function canSplitCell(state: PMEditorState, options?: SplitCellOptions): boolean {
    const target: ReturnType<typeof resolveSplitTarget> = resolveSplitTarget(state);
    if (!target) { return false; }
    const direction: SplitDirection | undefined = options ? options.direction : undefined;
    const merged: boolean = target.cell.attrs.colspan !== 1 || target.cell.attrs.rowspan !== 1;
    if (direction === undefined) {
        return merged && pmSplitCell(state);
    }
    if (direction !== 'horizontal' && direction !== 'vertical') { return false; }
    // A header cell can only be split along an axis it has been merged across.
    const spansAxis: boolean = direction === 'horizontal' ? target.cell.attrs.colspan > 1 : target.cell.attrs.rowspan > 1;
    return target.cell.type.name === 'tableCell' || spansAxis;
}

/**
 * Splits a cell that spans a single column (horizontal) or a single row
 * (vertical) into two by adding a column or a row to the table: the original
 * keeps its content and formatting, the new cell is empty and copies the
 * formatting and the span of the other axis. Other cells crossing the split
 * line are widened (horizontal) or made taller (vertical), so the grid stays
 * valid. `width` is cleared on a horizontal split and `height` on a vertical
 * one; neither is copied to the new cell.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {object} target - The cell to split (as resolved by resolveSplitTarget).
 * @param {SplitDirection} direction - Split direction.
 * @returns {PMTransaction} The transaction holding the split.
 */
function splitUnmergedCell(
    state: PMEditorState,
    target: NonNullable<ReturnType<typeof resolveSplitTarget>>,
    direction: SplitDirection
): PMTransaction {
    const { table, tableStart, cell } = target;
    const map: PMTableMap = PMTableMap.get(table);
    const cellRel: number = target.cellPos - tableStart;
    const rect: TableRectangle = map.findCell(cellRel);
    const tr: PMTransaction = state.tr;
    const seen: Set<number> = new Set<number>();
    const horizontal: boolean = direction === 'horizontal';

    if (horizontal) {
        for (let row: number = 0; row < map.height; row++) {
            const pos: number = map.map[row * map.width + rect.left];
            if (seen.has(pos)) { continue; }
            seen.add(pos);
            if (pos === cellRel) { continue; }
            const spanned: Parameters<typeof pmAddColSpan>[0] = (table.nodeAt(pos) as PMNode).attrs as Parameters<typeof pmAddColSpan>[0];
            tr.setNodeMarkup(tr.mapping.map(tableStart + pos), null, pmAddColSpan(spanned, rect.right - map.colCount(pos)));
        }
    } else {
        for (let col: number = 0; col < map.width; col++) {
            const pos: number = map.map[rect.top * map.width + col];
            if (seen.has(pos)) { continue; }
            seen.add(pos);
            if (pos === cellRel) { continue; }
            const attrs: { [key: string]: unknown } = (table.nodeAt(pos) as PMNode).attrs;
            tr.setNodeMarkup(tr.mapping.map(tableStart + pos), null, { ...attrs, rowspan: (attrs.rowspan as number) + 1 });
        }
    }

    const newCell: PMNode = cell.type.createAndFill({
        ...cell.attrs,
        colspan: horizontal ? 1 : cell.attrs.colspan,
        rowspan: horizontal ? cell.attrs.rowspan : 1,
        colwidth: null, width: null, height: null
    }) as PMNode;
    const originalPos: number = tr.mapping.map(target.cellPos);
    tr.setNodeMarkup(originalPos, null, {
        ...cell.attrs,
        width: horizontal || cell.attrs.colspan > 1 ? null : cell.attrs.width,
        height: !horizontal || cell.attrs.rowspan > 1 ? null : cell.attrs.height
    });
    if (horizontal) {
        tr.insert(originalPos + cell.nodeSize, newCell);
    } else {
        let rowEnd: number = tableStart;
        for (let i: number = 0; i <= rect.top; i++) { rowEnd += table.child(i).nodeSize; }
        tr.insert(tr.mapping.map(rowEnd), pmTableNodeTypes(state.schema).row.create(null, newCell));
    }
    if (horizontal) {
        // A body cell is never in a Header Column, so only later columns move right.
        updateHeaderColumns(tr, tableStart - 1, (columns: number[]): number[] =>
            columns.map((c: number): number => c > rect.left ? c + 1 : c));
    }
    finalizeHeaders(tr, tableStart - 1, table);
    return tr;
}

/**
 * Splits a merged cell in two along `direction` without touching the rest of
 * the table: a cell spanning several columns becomes two side-by-side cells
 * that share its rows, a cell spanning several rows becomes two stacked cells
 * that share its columns. The first cell keeps the content and the larger half
 * of the span. Formatting is copied to the new cell; `width` is cleared on a
 * horizontal split and `height` on a vertical one, and neither is copied to the
 * new cell.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {object} target - The merged cell (as resolved by resolveSplitTarget).
 * @param {SplitDirection} direction - Split direction.
 * @returns {PMTransaction} The transaction holding the split.
 */
function splitMergedCellInTwo(
    state: PMEditorState,
    target: NonNullable<ReturnType<typeof resolveSplitTarget>>,
    direction: SplitDirection
): PMTransaction {
    const { table, tableStart, cell } = target;
    const map: PMTableMap = PMTableMap.get(table);
    const rect: TableRectangle = map.findCell(target.cellPos - tableStart);
    const tr: PMTransaction = state.tr;
    const attrs: { [key: string]: unknown } = cell.attrs;
    let first: { [key: string]: unknown };
    let second: { [key: string]: unknown };
    let insertAt: number;

    if (direction === 'horizontal') {
        const total: number = cell.attrs.colspan as number;
        const firstSpan: number = Math.ceil(total / 2);
        const widths: number[] | null = attrs.colwidth as number[] | null;
        const slice: (from: number, to: number) => number[] | null = (from: number, to: number): number[] | null => {
            const part: number[] = widths ? widths.slice(from, to) : [];
            return part.some((w: number): boolean => w > 0) ? part : null;
        };
        const height: unknown = (cell.attrs.rowspan as number) > 1 ? null : attrs.height;
        first = { ...attrs, colspan: firstSpan, colwidth: slice(0, firstSpan), width: null, height };
        second = { ...attrs, colspan: total - firstSpan, colwidth: slice(firstSpan, total), width: null, height: null };
        insertAt = target.cellPos + cell.nodeSize;
    } else {
        const total: number = cell.attrs.rowspan as number;
        const firstSpan: number = Math.ceil(total / 2);
        const keepWidth: unknown = (cell.attrs.colspan as number) > 1 ? null : attrs.width;
        first = { ...attrs, rowspan: firstSpan, width: keepWidth, height: null };
        second = { ...attrs, rowspan: total - firstSpan, width: null, height: null };
        insertAt = tableStart + map.positionAt(rect.top + firstSpan, rect.left, table);
    }
    tr.setNodeMarkup(target.cellPos, null, first);
    tr.insert(tr.mapping.map(insertAt), cell.type.createAndFill(second) as PMNode);
    finalizeHeaders(tr, tableStart - 1, table);
    return tr;
}

/**
 * Splits a cell in a single transaction. A merged cell is split back into
 * its grid cells: new cells keep the original formatting; `width` is cleared
 * everywhere when the cell spanned several columns and `height` when it
 * spanned several rows. Neither is ever copied to a new cell. An unmerged
 * body cell is split in two when a `direction` is given. The cursor ends up
 * in the original cell.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {PMDispatch} [dispatch] - Optional dispatch function.
 * @param {SplitCellOptions} [options] - Split options.
 * @returns {boolean} `true` if the cell was (or can be) split.
 * @hidden
 */
export function splitCellPM(state: PMEditorState, dispatch?: PMDispatch, options?: SplitCellOptions): boolean {
    if (!canSplitCell(state, options)) { return false; }
    if (!dispatch) { return true; }

    const target: NonNullable<ReturnType<typeof resolveSplitTarget>> =
        resolveSplitTarget(state) as NonNullable<ReturnType<typeof resolveSplitTarget>>;

    const direction: SplitDirection | undefined = options ? options.direction : undefined;
    if (direction !== undefined) {
        const colspan: number = target.cell.attrs.colspan;
        const rowspan: number = target.cell.attrs.rowspan;
        const single: PMTransaction = (direction === 'horizontal' ? colspan > 1 : rowspan > 1)
            ? splitMergedCellInTwo(state, target, direction)
            : splitUnmergedCell(state, target, direction);
        if (target.fromCellSelection) {
            setCursorAtCellStart(single, single.mapping.map(target.cellPos, -1));
        }
        dispatch(single);
        return true;
    }

    const rect: TableRectangle = PMTableMap.get(target.table).findCell(target.cellPos - target.tableStart);
    const wasWide: boolean = target.cell.attrs.colspan > 1;
    const wasTall: boolean = target.cell.attrs.rowspan > 1;

    const captured: PMTransaction[] = [];
    pmSplitCell(state, (splitTr: PMTransaction): void => { captured.push(splitTr); });
    if (captured.length === 0) { return false; }
    const tr: PMTransaction = captured[0];

    const tablePos: number = target.tableStart - 1;
    const tableAfter: PMNode = tr.doc.nodeAt(tablePos) as PMNode;
    const mapAfter: PMTableMap = PMTableMap.get(tableAfter);
    for (let row: number = rect.top; row < rect.bottom; row++) {
        for (let col: number = rect.left; col < rect.right; col++) {
            const pos: number = target.tableStart + mapAfter.positionAt(row, col, tableAfter);
            const node: PMNode = tr.doc.nodeAt(pos) as PMNode;
            const isOriginal: boolean = row === rect.top && col === rect.left;
            tr.setNodeMarkup(pos, null, {
                ...node.attrs,
                width: !isOriginal || wasWide ? null : node.attrs.width,
                height: !isOriginal || wasTall ? null : node.attrs.height
            });
        }
    }
    finalizeHeaders(tr, target.tableStart - 1, target.table);
    if (target.fromCellSelection) {
        setCursorAtCellStart(tr, target.cellPos);
    }
    dispatch(tr);
    return true;
}

// ── Navigation ────────────────────────────────────────────────────────────────

/**
 * Navigates to the next cell (Tab key).
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {PMDispatch} [dispatch] - Optional dispatch function.
 * @returns {boolean} `true` if the cursor moved.
 */
export function moveToNextCell(
    state: PMEditorState,
    dispatch?: PMDispatch
): boolean {
    return pmGoToNextCell(1)(state, dispatch);
}

/**
 * Navigates to the previous cell (Shift+Tab key).
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {PMDispatch} [dispatch] - Optional dispatch function.
 * @returns {boolean} `true` if the cursor moved.
 */
export function moveToPreviousCell(
    state: PMEditorState,
    dispatch?: PMDispatch
): boolean {
    return pmGoToNextCell(-1)(state, dispatch);
}

// ── TableMap access ───────────────────────────────────────────────────────────

/**
 * Gets the {@link PMTableMap} for a table PM node.
 *
 * @param {PMNode} tableNode - The table PM node.
 * @returns {PMTableMap} The computed table map.
 */
export function getTableMap(tableNode: PMNode): PMTableMap {
    return PMTableMap.get(tableNode);
}

/**
 * Checks whether the cursor is inside a table node.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @returns {boolean} `true` if the cursor is inside a table node.
 */
export function isCursorInTable(state: PMEditorState): boolean {
    const { $from } = state.selection;
    for (let d: number = $from.depth; d >= 0; d--) {
        if ($from.node(d).type.name === 'table') { return true; }
    }
    return false;
}

/**
 * Inserts a paragraph in the current cell (Enter key — does not split the cell).
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {PMDispatch} [dispatch] - Optional dispatch function.
 * @returns {boolean} `true` if a paragraph was inserted.
 */
export function insertParagraphInCell(
    state: PMEditorState,
    dispatch?: PMDispatch
): boolean {
    const schema: PMSchema = state.schema;
    const paraType: PMNodeType | undefined = schema.nodes['paragraph'];
    if (!paraType) { return false; }

    // Only applies when cursor is inside a table cell
    if (!isCursorInTable(state)) { return false; }

    if (dispatch) {
        const tr: PMTransaction = state.tr;
        const para: PMNode = paraType.createAndFill() as PMNode;
        const { from } = tr.selection;
        tr.replaceSelectionWith(para, false);
        const insertedParagraphPos: number = from;
        tr.setSelection(TextSelection.near(tr.doc.resolve(insertedParagraphPos + 1)));
        dispatch(tr.scrollIntoView());
    }

    return true;
}

// ── Progressive Ctrl+A selection ─────────────────────────────────────────────

/**
 * Progressive table selection stages, applied in order by consecutive
 * `Ctrl+A` presses while the selection is inside a table cell.
 *
 * @hidden
 */
export enum TableSelectionStage {
    /** No progressive sequence in progress. */
    None = 0,
    /** Select the content of the active cell. */
    CellContent = 1,
    /** Select the entire active cell. */
    Cell,
    /** Select the entire row containing the active cell. */
    Row,
    /** Select the entire table containing the active cell. */
    Table,
    /** Select the entire editor document. */
    Document
}

/**
 * Bookkeeping for one editor's progressive Ctrl+A sequence.
 * The stage is only advanced when the previous stage's selection is still
 * active for the same table and cell; any other selection resets it.
 *
 * @hidden
 */
export interface TableSelectionTracker {
    stage: TableSelectionStage;
    tablePos: number;
    cellPos: number;
    /**
     * The cell the sequence started in (relative to the table content),
     * preserved while the sequence continues. Unlike `cellPos` (which follows
     * the resolved active cell for stage-continuity matching), this stays on
     * the origin cell so row/table stage decorations (placeholder, cell focus
     * highlight) anchor where the caret was when Ctrl+A was first pressed.
     */
    originCellPos: number;
}

/**
 * Create a fresh tracker starting at stage `None` (no sequence in progress).
 *
 * @returns {TableSelectionTracker} A new tracker.
 * @hidden
 */
export function initTableSelectionTracker(): TableSelectionTracker {
    return { stage: TableSelectionStage.None, tablePos: -1, cellPos: -1, originCellPos: -1 };
}

/**
 * Check whether a tracked cell position still refers to a table cell of the
 * given table. A position recorded before an edit can be stale: it may fall
 * outside the table content or resolve to a non-cell node after rows,
 * columns, or cells were removed.
 *
 * @param {PMNode} table - The table PM node.
 * @param {PMTableMap} tableMap - The table's map.
 * @param {number} cellPos - Tracked cell position relative to table content.
 * @returns {boolean} `true` when the position resolves to a table cell.
 */
function isValidTrackedCellPos(
    table: PMNode,
    tableMap: PMTableMap,
    cellPos: number
): boolean {
    if (cellPos < 0 || cellPos >= table.content.size) {
        return false;
    }
    const cell: PMNode | null = table.nodeAt(cellPos);
    if (!cell || (cell.type.name !== 'tableCell' && cell.type.name !== 'tableHeader')) {
        return false;
    }
    // A valid cell must be known to the table map; findCell throws on
    // positions that do not belong to a cell start.
    try {
        tableMap.findCell(cellPos);
    } catch {
        return false;
    }
    return true;
}

/**
 * Resolve the active table cell from any selection shape.
 *
 * - TextSelection / AllSelection: the cell containing `$from`.
 * - CellSelection: the anchor cell (via `$anchorCell`).
 * - NodeSelection: the cell containing the selected node.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @returns {Object | null} `{ tablePos, tableStart, table, cellPos, cellRect }`
 * with `cellPos` relative to the table content start, or `null` when the
 * selection is not inside a table cell.
 */
function resolveActiveCell(state: PMEditorState): {
    tablePos: number;
    tableStart: number;
    table: PMNode;
    cellPos: number;
    tableMap: PMTableMap;
    cellRect: ReturnType<PMTableMap['findCell']>;
} | null {
    const selection: PMEditorState['selection'] = state.selection;
    let probe: PMResolvedPos;
    if (selection instanceof PMCellSelection) {
        // CellSelection positions point at the cell boundary inside the row;
        // resolve just inside the cell so the walk below finds the cell node.
        probe = state.doc.resolve(selection.$anchorCell.pos + 1);
    } else {
        probe = selection.$from;
    }
    for (let depth: number = probe.depth; depth > 0; depth--) {
        const node: PMNode = probe.node(depth);
        if (node.type.name === 'tableCell' || node.type.name === 'tableHeader') {
            // The cell's parent is a tableRow; keep walking up to the table node.
            for (let tableDepth: number = depth - 1; tableDepth > 0; tableDepth--) {
                if (probe.node(tableDepth).type.name === 'table') {
                    const tablePos: number = probe.before(tableDepth);
                    const table: PMNode = probe.node(tableDepth);
                    const tableStart: number = probe.start(tableDepth);
                    const cellPos: number = probe.before(depth) - tableStart;
                    const tableMap: PMTableMap = PMTableMap.get(table);
                    return {
                        tablePos,
                        tableStart,
                        table,
                        cellPos,
                        tableMap,
                        cellRect: tableMap.findCell(cellPos)
                    };
                }
            }
        }
    }
    return null;
}

/**
 * Check whether the cell at the given document position holds selectable
 * content. A cell whose content is a single empty block (e.g. an empty
 * paragraph) has no content to select, so the content-selection stage is
 * skipped for it.
 *
 * @param {PMNode | null} doc - The editor document (nullable for safety).
 * @param {number} cellDocPos - Document position of the cell node.
 * @returns {boolean} `true` when the cell contains selectable content.
 */
function hasSelectableCellContent(doc: PMNode | null, cellDocPos: number): boolean {
    const cell: PMNode | null = doc ? doc.nodeAt(cellDocPos) : null;
    if (!cell) {
        return false;
    }
    for (let i: number = 0; i < cell.childCount; i++) {
        if (cell.child(i).content.size > 0) {
            return true;
        }
    }
    return false;
}

/**
 * Compute the anchor and head cell positions (relative to the table content
 * start) that the given stage produces for the active cell.
 *
 * @param {TableSelectionStage} stage - Progressive stage to compute.
 * @param {PMTableMap} tableMap - The table's map.
 * @param {PMNode} table - The table PM node.
 * @param {Object} cellRect - The active cell's rectangle in the table map.
 * @returns {Object} `{ anchorCell, headCell }` relative positions.
 */
function stageCellRange(
    stage: TableSelectionStage,
    tableMap: PMTableMap,
    table: PMNode,
    cellRect: ReturnType<PMTableMap['findCell']>
): { anchorCell: number; headCell: number } {
    if (stage === TableSelectionStage.Row) {
        // Select from one row edge to the other, keeping the prior
        // direction when the active cell is already at an edge.
        const startsAtFirstColumn: boolean = cellRect.left === 0;
        const anchorCol: number = startsAtFirstColumn ? 0 : tableMap.width - 1;
        const headCol: number = startsAtFirstColumn ? tableMap.width - 1 : 0;
        return {
            anchorCell: tableMap.positionAt(cellRect.top, anchorCol, table),
            headCell: tableMap.positionAt(cellRect.top, headCol, table)
        };
    }
    if (stage === TableSelectionStage.Table) {
        // The whole table, including the header row: from the first cell to
        // the last cell, regardless of where the active cell is.
        return {
            anchorCell: tableMap.positionAt(0, 0, table),
            headCell: tableMap.positionAt(tableMap.height - 1, tableMap.width - 1, table)
        };
    }
    // Cell stage: the active cell only.
    const cell: number = tableMap.positionAt(cellRect.top, cellRect.left, table);
    return { anchorCell: cell, headCell: cell };
}

/**
 * Advance the progressive `Ctrl+A` selection inside a table.
 *
 * Stages: cell content → whole cell → row → table → whole document.
 * When the active cell has no selectable content (an empty cell), the
 * content stage is skipped: the first press selects the whole cell and the
 * sequence continues from there. The caller owns the
 * {@link TableSelectionTracker} bookkeeping so each editor instance tracks
 * its own sequence. When the current selection does not match the
 * previously applied stage (different cell, table, a manual multi-cell
 * selection, or any non-matching selection shape), the sequence restarts at
 * the initial stage.
 *
 * Degenerate table structures can produce identical selections for adjacent
 * stages (row == table in a one-row table, cell == row in a one-column
 * table, and all three in a 1×1 table). Duplicate stages are skipped
 * automatically so every press yields a meaningful selection change whenever
 * a larger selection is available.
 *
 * @param {PMEditorState} state - Current PM editor state.
 * @param {PMDispatch} [dispatch] - Optional dispatch function.
 * @param {TableSelectionTracker} tracker - Mutable per-editor stage tracker.
 * @returns {boolean} `true` when a progressive stage was applied; `false`
 * when the selection is not inside a table (caller should fall through to
 * the base select-all behavior).
 * @hidden
 */
export function advanceTableSelection(
    state: PMEditorState,
    dispatch: PMDispatch | undefined,
    tracker: TableSelectionTracker
): boolean {
    const context: ReturnType<typeof resolveActiveCell> = resolveActiveCell(state);
    if (!context) {
        tracker.stage = TableSelectionStage.None;
        tracker.tablePos = -1;
        tracker.cellPos = -1;
        return false;
    }

    const { table, tableStart, cellPos, tableMap, cellRect } = context;

    // A stale tracked cell position (table edited between presses) must not
    // reach findCell: validate it against the current table first. An
    // invalid or absent tracker restarts the progression at the initial
    // stage below.
    const trackedCellIsValid: boolean =
        tracker.tablePos === context.tablePos &&
        isValidTrackedCellPos(table, tableMap, tracker.cellPos);

    // An empty active cell has no content to select: the content stage is
    // skipped and the sequence starts at the whole-cell stage.
    const cellDocPos: number = tableStart + cellPos;
    const cellHasContent: boolean = hasSelectableCellContent(state.doc, cellDocPos);
    const firstStage: TableSelectionStage = cellHasContent
        ? TableSelectionStage.CellContent
        : TableSelectionStage.Cell;

    // Stage continuity: only advance when the previous press produced the
    // current selection for the same table and cell. The content stage
    // selects the cell content (a text selection spanning the whole cell
    // content); the later stages produce cell selections anchored on the
    // same cell or covering its row/table.
    let stage: TableSelectionStage = firstStage;
    const currentSelection: PMEditorState['selection'] = state.selection;
    if (trackedCellIsValid && tracker.stage === TableSelectionStage.Document) {
        // After the whole-document stage the selection is an AllSelection
        // anchored inside a cell of the same table: stay at the document
        // stage so repeated presses keep the whole-document selection.
        if (currentSelection instanceof AllSelection) {
            stage = TableSelectionStage.Document;
        }
    } else if (tracker.stage === TableSelectionStage.Table && tracker.tablePos === context.tablePos) {
        // After the whole-table stage the CellSelection is anchored at the
        // first cell, not the originally active cell, so match the selection
        // shape the table stage produced instead of the tracked cell.
        if (currentSelection instanceof PMCellSelection) {
            const firstCell: number = tableStart + tableMap.positionAt(0, 0, table);
            const lastCell: number = tableStart + tableMap.positionAt(tableMap.height - 1, tableMap.width - 1, table);
            const anchor: number = currentSelection.$anchorCell.pos;
            const head: number = currentSelection.$headCell.pos;
            if ((anchor === firstCell && head === lastCell) ||
                (anchor === lastCell && head === firstCell)) {
                stage = TableSelectionStage.Document;
            }
        }
    } else if (tracker.stage === TableSelectionStage.Row && trackedCellIsValid) {
        // A whole-row CellSelection is anchored at a row edge, which may
        // differ from the cell where the sequence started. Match the row
        // endpoints against the tracked cell's row before advancing.
        if (currentSelection instanceof PMCellSelection) {
            const trackedCellRect: ReturnType<PMTableMap['findCell']> = tableMap.findCell(tracker.cellPos);
            const firstCell: number = tableStart + tableMap.positionAt(trackedCellRect.top, 0, table);
            const lastCell: number = tableStart + tableMap.positionAt(trackedCellRect.top, tableMap.width - 1, table);
            const anchor: number = currentSelection.$anchorCell.pos;
            const head: number = currentSelection.$headCell.pos;
            if ((anchor === firstCell && head === lastCell) ||
                (anchor === lastCell && head === firstCell)) {
                stage = TableSelectionStage.Table;
            }
        }
    } else if (trackedCellIsValid && tracker.cellPos === cellPos) {
        if (tracker.stage === TableSelectionStage.CellContent && cellHasContent &&
            currentSelection instanceof TextSelection) {
            // The previous press selected the cell content: a text selection
            // spanning exactly the cell's content range.
            const cell: PMNode | null = state.doc.nodeAt(cellDocPos);
            const from: number = cellDocPos + 1;
            const to: number = cell ? cellDocPos + 1 + cell.content.size : from;
            if (currentSelection.from === from && currentSelection.to === to) {
                stage = TableSelectionStage.Cell;
            }
        } else if (tracker.stage === TableSelectionStage.Cell &&
            currentSelection instanceof PMCellSelection) {
            // Continuity from the whole-cell stage requires a single-cell
            // CellSelection anchored and headed exactly at the tracked cell.
            // A manual multi-cell drag selection does not match and restarts
            // the progression at the initial stage.
            const singleCellPos: number = tableStart + cellPos;
            if (currentSelection.$anchorCell.pos === singleCellPos &&
                currentSelection.$headCell.pos === singleCellPos) {
                stage = TableSelectionStage.Row;
            }
        }
    }

    // Degenerate tables produce identical cell selections for adjacent
    // stages (row == table in a one-row table, cell == row in a
    // one-column table, all of them in a 1×1 table). Skip forward until
    // the stage yields a selection different from the current one so
    // every press produces a meaningful change whenever a larger
    // selection is available.
    if (stage >= TableSelectionStage.Cell && stage !== TableSelectionStage.Document &&
        currentSelection instanceof PMCellSelection) {
        const currentAnchor: number = currentSelection.$anchorCell.pos - tableStart;
        const currentHead: number = currentSelection.$headCell.pos - tableStart;
        while (stage !== TableSelectionStage.Document) {
            const range: { anchorCell: number; headCell: number } =
                stageCellRange(stage, tableMap, table, cellRect);
            // The row stage anchors at the far edge (direction-preserving),
            // so compare unordered cell pairs: a degenerate row/table stage
            // can cover the same cells with swapped anchor/head.
            const sameRange: boolean =
                (range.anchorCell === currentAnchor && range.headCell === currentHead) ||
                (range.anchorCell === currentHead && range.headCell === currentAnchor);
            if (!sameRange) {
                break;
            }
            stage = (stage + 1) as TableSelectionStage;
        }
    }

    if (!dispatch) {
        return true;
    }

    const tr: PMTransaction = state.tr;
    // Stamp the sequence's origin cell on the transaction: the cell the
    // sequence started in. The resolved active cell moves to a range edge
    // during the row/table stages, so it cannot identify the origin; the
    // tracker preserves it for the life of the sequence. Consumers
    // (placeholder, cell focus highlight) read this meta value. A stage
    // different from the initial one means a continuity branch matched, so
    // the sequence continues and the tracked origin carries over; otherwise
    // this press starts a new sequence at the resolved cell.
    const originCellPos: number = stage !== firstStage && tracker.originCellPos >= 0
        ? tracker.originCellPos
        : cellPos;
    tr.setMeta(TABLE_ACTIVE_CELL_META_KEY, tableStart + originCellPos);
    if (stage === TableSelectionStage.Document) {
        tr.setSelection(new AllSelection(tr.doc));
    } else if (stage === TableSelectionStage.CellContent) {
        // Select only the content inside the active cell, excluding the cell
        // boundaries: a text selection spanning the cell's full content range.
        const cell: PMNode | null = tr.doc.nodeAt(cellDocPos);
        const from: number = cellDocPos + 1;
        const to: number = cell ? cellDocPos + 1 + cell.content.size : from;
        if (to > from) {
            tr.setSelection(TextSelection.create(tr.doc, from, to));
        } else {
            tr.setSelection(TextSelection.near(tr.doc.resolve(from)));
        }
    } else {
        const range: { anchorCell: number; headCell: number } =
            stageCellRange(stage, tableMap, table, cellRect);
        // CellSelection.create expects positions pointing at the cell boundary
        // inside the row (parent of the resolved position is the row).
        tr.setSelection(PMCellSelection.create(tr.doc, tableStart + range.anchorCell, tableStart + range.headCell));
    }

    dispatch(tr);
    tracker.stage = stage;
    tracker.tablePos = context.tablePos;
    tracker.cellPos = cellPos;
    // The origin cell is fixed for the life of the sequence; a fresh sequence
    // (tracked cell invalid or absent) starts a new origin.
    tracker.originCellPos = originCellPos;
    return true;
}
