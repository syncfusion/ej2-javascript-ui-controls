/**
 * table-property-helper.ts — PM helper that applies a batch of table-level
 * attributes in a single transaction.
 *
 * Sealed inside src/pm/. Nothing outside src/pm/ may import from this file.
 *
 * Applies the patch to the single table node containing the cursor (no
 * multi-table semantics; a table-property command targets one table at a
 * time). Writes to `tr` in place. The caller is responsible for the
 * single dispatch.
 *
 * Validation mirrors the cell-attribute helper:
 *   - Every attribute name MUST be a declared attribute on `table`.
 *   - `null` clears the attribute.
 *   - Number-typed values must be finite; enum-typed values must be one of
 *     the declared set; string-typed values must be strings.
 *
 * Unspecified attributes are preserved (`{ ...node.attrs, ...patch }`).
 */
import {
    PMEditorState,
    PMTransaction,
    PMNode,
    PMResolvedPos,
    PMCellSelection
} from '../../../pm/pm-guard';
import { validatePatch, mergePatchedAttrs, STRUCTURAL_CELL_ATTRIBUTES } from './table-attribute-validation';

/**
 * One element of the table-attributes batch.
 * @hidden
 */
export interface TableAttributeChange {
    readonly name: string;
    readonly value: unknown;
}

/**
 * Locate the table containing the cursor.
 *
 * @param {PMEditorState} state Current PM state.
 * @returns {TableContext | null} Table context, or null.
 * @hidden
 */
export function findTableContext(state: PMEditorState): { table: PMNode; tablePos: number } | null {
    const $from: PMResolvedPos = state.selection.$from;
    for (let depth: number = $from.depth; depth > 0; depth--) {
        const node: PMNode = $from.node(depth);
        if (node.type.name === 'table') {
            return { table: node, tablePos: $from.before(depth) };
        }
    }
    return null;
}

/**
 * Apply a batch of table attribute changes in a single transaction.
 *
 * Writes to `tr` in place. Returns `true` if the patch was applied; `false`
 * when the cursor is not in a table, the patch is empty, or every change
 * failed validation.
 *
 * @param {PMEditorState} state Frozen PM state snapshot.
 * @param {PMTransaction} tr Pre-built transaction; mutated in place.
 * @param {TableAttributeChange[]} patch Attribute patch to apply.
 * @returns {boolean} `true` if `tr` was mutated.\
 * @hidden
 */
export function applyTableAttributeBatch(
    state: PMEditorState,
    tr: PMTransaction,
    patch: readonly TableAttributeChange[]
): boolean {
    if (patch.length === 0) { return false; }

    // ── Validate the patch ────────────────────────────────────────────────────
    // Every change is validated before anything is written, so a rejected
    // value never reaches the transaction. Validation is shared with the
    // cell-attribute helper.
    validatePatch(state.schema, 'table', patch, 'setTableAttributes');

    // ── Apply to the single table ─────────────────────────────────────────────
    const ctx: { table: PMNode; tablePos: number } | null = findTableContext(state);
    if (!ctx) { return false; }
    const newAttrs: Record<string, unknown> = mergePatchedAttrs(ctx.table.attrs, patch);
    tr.setNodeMarkup(ctx.tablePos, null, newAttrs);

    // ── Materialise the table-level cellPadding onto the cells ────────────────
    // `cellPadding` is a table-level schema attribute, but the rendered padding
    // lives on the individual cells (the legacy `cellpadding` HTML attribute is
    // only a user-agent presentational hint, and the editor theme's `td` rule
    // overrides it). The table value is therefore written into the `padding`
    // attribute of every cell that does not carry its own value — in THIS same
    // transaction, so the change is atomic and one undo step reverts it.
    //
    // Writing the model — not the rendered DOM — is what avoids the previous
    // DOM-observer → re-render → write loop: ProseMirror's table node view
    // ignores `<table>` mutations but observes the cells, so a DOM write
    // re-entered the observer. Model writes are ordinary transactions.
    const patchCellPadding: TableAttributeChange | undefined = patch.find(
        (change: TableAttributeChange): boolean => change.name === 'cellPadding'
    );
    if (patchCellPadding) {
        materialiseCellPadding(
            tr, ctx.table, ctx.tablePos, newAttrs['cellPadding'],
            ctx.table.attrs['cellPadding']
        );
    }
    return true;
}

/**
 * Write the effective table-level `cellPadding` into the `padding` attribute
 * of every cell of the table that does not declare its own.
 *
 * Runs inside the caller's transaction. The precedence is:
 *
 *   1. An explicit cell-level padding — always wins.
 *   2. The table-level `cellPadding` — applied to every other cell.
 *   3. Nothing — the cell renders with the browser's / theme's default.
 *
 * A cell that currently carries the *previous* table-level padding is reset
 * when the table-level padding changes or is cleared: the materialised value
 * is recognised by comparing it with the table's previous padding value.
 *
 * LIMITATION — the comparison cannot tell a materialised value apart from an
 * explicit one that happens to be identical. A cell whose own padding was set
 * by the user to exactly the table's current `cellPadding` looks materialised,
 * so the next table-level change overwrites it. The model stores a single
 * `padding` attribute per cell and keeps no record of where the value came
 * from, so an explicit value that matches the table's is indistinguishable
 * from an inherited one. Tracking the provenance would require a second
 * attribute on every cell; until that exists, this is the documented
 * behaviour of the command.
 *
 * @param {PMTransaction} tr The transaction to write into.
 * @param {PMNode} table The table node (pre-transaction state).
 * @param {number} tablePos Absolute position of the table node.
 * @param {unknown} tablePadding The new table-level padding value.
 * @param {unknown} previousTablePadding The table-level padding before this change.
 * @returns {boolean} `true` when at least one cell was written.
 * @hidden
 */
export function materialiseCellPadding(
    tr: PMTransaction,
    table: PMNode,
    tablePos: number,
    tablePadding: unknown,
    previousTablePadding: unknown
): boolean {
    const padding: string | null = tablePadding === null || tablePadding === undefined || tablePadding === ''
        ? null
        : String(tablePadding);
    const previous: string | null = previousTablePadding === null || previousTablePadding === undefined
        || previousTablePadding === ''
        ? null
        : String(previousTablePadding);
    let written: boolean = false;

    // The document is updated in document order; the cell positions move as
    // the earlier writes land, so each cell is located from the transaction's
    // own document. `descendants` cannot be used because its callback cannot
    // write, so the rows are walked explicitly.
    let rowPos: number = tablePos + 1;
    for (let r: number = 0; r < table.childCount; r++) {
        const row: PMNode = table.child(r);
        let cellPos: number = rowPos + 1;
        for (let c: number = 0; c < row.childCount; c++) {
            const cell: PMNode = row.child(c);
            // The cell's own padding is read from the PRE-transaction row:
            // an explicit cell padding is only "explicit" if the user set it
            // before this command, or set it in this same patch.
            const own: unknown = cell.attrs['padding'];
            const ownPadding: string | null = own === null || own === undefined || own === ''
                ? null
                : String(own);
            // A cell that carries the PREVIOUS table-level value was
            // materialised by an earlier command — it follows the table.
            const followsTable: boolean = ownPadding !== null && ownPadding === previous;
            // A cell that declares a padding of its own keeps it.
            const explicit: boolean = ownPadding !== null && !followsTable;
            if (!explicit && ownPadding !== padding) {
                const nextCell: PMNode | undefined = tr.doc.nodeAt(cellPos);
                if (nextCell) {
                    tr.setNodeMarkup(cellPos, null, { ...nextCell.attrs, padding: padding });
                    written = true;
                }
            }
            cellPos += cell.nodeSize;
        }
        rowPos += row.nodeSize;
    }
    return written;
}

/**
 * Read the table-level attribute bag for the cursor's table.
 *
 * Used by the RTE Table Properties dialog to initialise its form.
 *
 * @param {PMEditorState} state Current PM state.
 * @returns {Record<string, unknown> | null} Table attrs, or null if not in a table.
 * @hidden
 */
export function readCurrentTableAttrs(state: PMEditorState): Record<string, unknown> | null {
    const ctx: { table: PMNode; tablePos: number } | null = findTableContext(state);
    return ctx ? { ...ctx.table.attrs } : null;
}


/**
 * One element of the cell-attributes batch. The `name` MUST be a declared
 * attribute on `tableCell` / `tableHeader`. The `value` may be `null` to
 * clear the attribute.
 * @hidden
 */
export interface CellAttributeChange {
    readonly name: string;
    readonly value: unknown;
}

/**
 * @typedef {Object} CellContext
 * @property {PMNode} table - The enclosing table node.
 * @property {number} tablePos - Absolute position of the table's open token.
 * @property {number} cellPos - Position of the cell relative to the table's
 *           content start.
 * @property {number} cellDocPos - Absolute document position of the cell's
 *           open token.
 * @property {PMNode} cell - The cell node itself.
 * @property {PMResolvedPos} $cell - Resolved position at the cursor.
 */

/**
 * Locate the cell containing the cursor and the table that owns it.
 *
 * Walks up `$from` until it finds a `table` ancestor (mirrors the algorithm
 * in `table-command-adapter.ts`'s `findTableCellContext`, reproduced here so
 * this helper does not depend on internal helpers).
 *
 * @param {PMEditorState} state Current PM state.
 * @returns {CellContext | null} Cell context, or null if not inside a table cell.
 */
function findCellContext(
    state: PMEditorState
): { table: PMNode; tablePos: number; cellPos: number; cellDocPos: number; cell: PMNode; $cell: PMResolvedPos } | null {
    const $from: PMResolvedPos = state.selection.$from;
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
    return {
        table: $from.node(tableDepth),
        tablePos: $from.before(tableDepth),
        cellPos: $from.before(cellDepth) - $from.start(tableDepth),
        cellDocPos: $from.before(cellDepth),
        cell: $from.node(cellDepth),
        $cell: $from
    };
}

/**
 * Iterate every cell in the current selection, applying the same patch to
 * each. For a CellSelection, every cell in the rectangular range is updated.
 * For a TextSelection, only the single cell containing the cursor is updated.
 *
 * Writes to `tr` in place. Returns `true` if at least one cell was mutated.
 *
 * @param {PMEditorState} state Frozen PM state snapshot.
 * @param {PMTransaction} tr Pre-built transaction; mutated in place.
 * @param {CellAttributeChange[]} patch Attribute patch to apply per cell.
 * @returns {boolean} `true` if `tr` was mutated.
 * @hidden
 */
export function applyCellAttributeBatch(
    state: PMEditorState,
    tr: PMTransaction,
    patch: readonly CellAttributeChange[]
): boolean {
    if (patch.length === 0) { return false; }

    // ── Collect the affected cells ────────────────────────────────────────────
    // The cells are collected first so that every one of them can be
    // validated before the first write happens — a rejected value must never
    // leave the document partially updated.
    const targets: { node: PMNode; pos: number }[] = [];
    const sel: unknown = state.selection;
    if (sel instanceof PMCellSelection) {
        const cellSel: PMCellSelection = sel as PMCellSelection;
        cellSel.forEachCell((node: PMNode, pos: number): void => {
            targets.push({ node, pos });
        });
    } else {
        const ctx: {
            table: PMNode;
            tablePos: number;
            cellPos: number;
            cellDocPos: number;
            cell: PMNode;
            $cell: PMResolvedPos;
        } | null = findCellContext(state);
        if (!ctx) { return false; }
        targets.push({ node: ctx.cell, pos: ctx.cellDocPos });
    }
    if (targets.length === 0) { return false; }

    // ── Validate the patch against every affected cell ────────────────────────
    // Each cell is validated against its own node type — `tableCell` and
    // `tableHeader` may declare different attributes. Validation is shared
    // with the table-attribute helper.
    //
    // The structural grid attributes are refused here: they are declared on
    // the node type, so the type check alone would accept them, but writing
    // them would desynchronise the rows of the table.
    for (let i: number = 0; i < targets.length; i++) {
        // eslint-disable-next-line security/detect-object-injection
        const target: { node: PMNode; pos: number } = targets[i];
        validatePatch(
            state.schema,
            target.node.type.name,
            patch,
            'setCellAttributes',
            STRUCTURAL_CELL_ATTRIBUTES
        );
    }

    // ── Apply to every selected cell ──────────────────────────────────────────
    for (let i: number = 0; i < targets.length; i++) {
        // eslint-disable-next-line security/detect-object-injection
        const target: { node: PMNode; pos: number } = targets[i];
        const newAttrs: Record<string, unknown> = mergePatchedAttrs(target.node.attrs, patch);
        tr.setNodeMarkup(target.pos, null, newAttrs);
    }
    return true;
}

/**
 * Read the current cell's attribute bag for the cursor's table.
 *
 * Used by the RTE Table Properties / Cell Properties dialogs to initialise
 * their forms. Returns the live `attrs` of the cell containing the cursor.
 *
 * @param {PMEditorState} state Current PM state.
 * @returns {Record<string, unknown> | null} Cell attrs, or null if not in a table.
 * @hidden
 */
export function readCurrentCellAttrs(state: PMEditorState): Record<string, unknown> | null {
    const ctx: { table: PMNode; tablePos: number; cellPos: number; cellDocPos: number; cell: PMNode; $cell: PMResolvedPos } | null =
        findCellContext(state);
    if (!ctx) { return null; }
    return { ...ctx.cell.attrs };
}
