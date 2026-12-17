/**
 * set-cell-attribute.ts — Set attributes on the selected table cell(s) in a
 * single ProseMirror transaction.
 *
 * PM boundary: allowed inside src/extensions/table/commands/.
 *
 * The command accepts one payload form: a flat map of attribute names to
 * values. A single attribute is a map with one property; several attributes
 * are a map with several properties:
 *
 *   1. `setCellAttributes({ backgroundColor: 'red' })` — one attribute.
 *   2. `setCellAttributes({ backgroundColor: 'red', align: 'center' })` —
 *      several attributes, applied in one transaction.
 *
 * The map is open-ended: any attribute registered on `tableCell` /
 * `tableHeader` may be supplied, including attributes contributed by other
 * extensions. Unknown names and values that do not match the declared
 * attribute type are rejected at runtime.
 *
 * Structural attributes:
 *   - `colspan`, `rowspan` and `colwidth` are REJECTED. They describe the
 *     table grid, not the cell's appearance: writing them through an
 *     attribute command makes the rows of a table add up to different
 *     totals and breaks the grid that merge, split and insert rely on.
 *     Changing the structure is the job of the merge, split, insert and
 *     delete row / column commands.
 *
 * Selection semantics:
 *   - CellSelection  → every cell in the rectangular range receives the patch
 *                       (single transaction, colspan-aware via PMCellSelection.forEachCell).
 *   - TextSelection   → the cell containing the cursor receives the patch.
 *
 * Clearing semantics:
 *   - A `null` value CLEARS the attribute (the cell's attr becomes `null`).
 *   - Attributes absent from the map are preserved.
 *
 * Empty / invalid payloads:
 *   - An empty map → canExecute false, execute no-op, no transaction dispatched.
 *   - An unregistered attribute name → canExecute false, execute throws.
 *   - A value that does not match the declared attribute type → canExecute
 *     false, execute throws.
 *   - A value outside the declared enumeration → canExecute false, execute throws.
 *   - A structural attribute name → canExecute false, execute throws.
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import {
    applyCellAttributeBatch,
    isCursorInTable
} from '../adapters';
import {
    collectPatchError,
    STRUCTURAL_CELL_ATTRIBUTES
} from '../adapters/table-attribute-validation';
import type { PMEditorState, PMTransaction } from '../../../pm/pm-guard';
import { TABLE_COMMAND_META_KEY } from '../table-constants';

// ── Payload ───────────────────────────────────────────────────────────────────

/**
 * The node types that carry the cell attributes. A header cell and a body
 * cell expose the same attribute set, so a patch that is valid for one is
 * valid for the other.
 */
const CELL_ATTRIBUTE_NODE_TYPES: readonly string[] = ['tableCell', 'tableHeader'];

/**
 * A map of attribute names to values.
 *
 * A `null` value clears the named attribute. The names are the attributes
 * declared on `tableCell` / `tableHeader` — the map is open-ended, so an
 * attribute contributed by another extension is accepted without changing
 * this type.
 *
 * Such an attribute is stored in the document and set by the command, but it
 * only reaches the HTML when the extension that contributed it also supplies
 * the DOM hooks — `renderHTML` and `parseHTML`. The inline-`style` mapping of
 * the table DOM spec covers the built-in attributes only, so a custom
 * attribute without DOM hooks stays in the document model and is not
 * serialised.
 */
export type SetCellAttributesPayload = Record<string, unknown>;

/**
 * The internal compiled-patch shape: `{ name, value }[]`.
 */
type CellPatch = { name: string; value: unknown }[];

/**
 * Compile the public map into an internal patch list.
 *
 * @param {SetCellAttributesPayload} attributes Public attribute map.
 * @returns {CellPatch} Internal patch list. May be empty.
 */
function compilePatch(attributes: SetCellAttributesPayload): CellPatch {
    const patch: CellPatch = [];
    const names: string[] = Object.keys(attributes);
    for (let i: number = 0; i < names.length; i++) {
        // The name originates from Object.keys() of the same map at runtime, so
        // object-injection risk is bounded by the caller.
        // eslint-disable-next-line security/detect-object-injection
        const name: string = names[i];
        // eslint-disable-next-line security/detect-object-injection
        const value: unknown = attributes[name];
        patch.push({ name, value });
    }
    return patch;
}

// ── Command ───────────────────────────────────────────────────────────────────

/**
 * setCellAttributesCommand — sets attributes on the cell(s) in the current
 * selection.
 *
 * Applies the supplied attribute patch to every selected cell in a single
 * ProseMirror transaction. Empty payloads are a no-op.
 */
export const setCellAttributesCommand: PMCommandInternal<SetCellAttributesPayload> = {
    name: 'setCellAttributes',
    meta: { label: 'Set Cell Attribute', category: 'table', focusAfterDispatch: true },

    canExecute(ctx: PMCommandContext, payload: SetCellAttributesPayload): boolean {
        if (!isCursorInTable(ctx.pmState)) { return false; }
        const patch: CellPatch = compilePatch(payload);
        if (patch.length === 0) { return false; }
        // `editor.can()` is a dry run, so the payload is validated here with the
        // same rules the execution path applies: `editor.can()` never promises
        // a payload that would be rejected, and never promises one that would
        // corrupt the table grid.
        //
        // A live execution is NOT short-circuited by a `false` here — the
        // framework skips `execute()` when the guard fails, which would turn
        // an invalid payload into a silent no-op instead of the error the
        // caller needs. Only the dry run answers "no"; a live run reaches
        // `execute()` and reports the problem there.
        if (ctx.dryRun !== true) { return true; }
        return collectPatchError(
            ctx.pmState.schema,
            CELL_ATTRIBUTE_NODE_TYPES,
            patch,
            'setCellAttributes',
            STRUCTURAL_CELL_ATTRIBUTES
        ) === null;
    },

    execute(ctx: PMCommandContext, payload: SetCellAttributesPayload): void {
        const pmState: PMEditorState = ctx.pmState;
        const patch: CellPatch = compilePatch(payload);
        if (patch.length === 0) { return; }

        const tr: PMTransaction = pmState.tr;
        const applied: boolean = applyCellAttributeBatch(pmState, tr, patch);
        if (!applied) { return; }

        tr.setMeta(TABLE_COMMAND_META_KEY, 'table-command');
        ctx.dispatch(wrapTransaction(tr));
    }
};
