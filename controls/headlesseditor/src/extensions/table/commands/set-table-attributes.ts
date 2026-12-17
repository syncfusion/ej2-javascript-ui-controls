/**
 * set-table-attributes.ts — Apply a batch of attribute changes to the
 * table containing the cursor, in a single ProseMirror transaction.
 *
 * PM boundary: allowed inside src/extensions/table/commands/.
 *
 * Target: the single table that owns the cursor's `$from`. Multi-table
 * semantics are not supported; the table property dialog always targets one
 * table at a time.
 *
 * The payload is a flat map of attribute names to values — the same shape
 * `setCellAttributes` accepts:
 *
 *   1. `setTableAttributes({ cellPadding: '6px' })` — one attribute.
 *   2. `setTableAttributes({ cellPadding: '6px', borderColor: '#ccc' })` —
 *      several attributes, applied in one transaction.
 *
 * Clearing semantics:
 *   - A key with a non-null value SETS the attribute.
 *   - A key with a `null` value CLEARS the attribute.
 *
 * The attribute map is open-ended: any attribute registered on the `table`
 * node may be supplied, including attributes contributed by other extensions.
 * Unknown names and values that do not match the declared attribute type are
 * rejected at runtime.
 *
 * A custom attribute reaches the HTML only when the extension that
 * contributed it also supplies `renderHTML` and `parseHTML`; the table DOM
 * spec maps the built-in attributes to inline styles only.
 *
 * Empty / invalid payloads:
 *   - An empty map → canExecute false, execute no-op, single transaction
 *     NOT dispatched.
 *   - Cursor outside any table → canExecute false.
 *   - Unknown attribute name or bad value type → canExecute false,
 *     execute throws.
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import {
    applyTableAttributeBatch,
    isCursorInTable
} from '../adapters';
import { collectPatchError } from '../adapters/table-attribute-validation';
import type { PMEditorState, PMTransaction } from '../../../pm/pm-guard';
import { TABLE_COMMAND_META_KEY } from '../table-constants';

// ── Payload ───────────────────────────────────────────────────────────────────

/**
 * A map of attribute names to values.
 *
 * A `null` value clears the named attribute. The names are the attributes
 * declared on the `table` node — the map is open-ended, so an attribute
 * contributed by another extension is accepted without changing this type.
 *
 * Such an attribute is stored in the document and set by the command, but it
 * only reaches the HTML when the extension that contributed it also supplies
 * the DOM hooks — `renderHTML` and `parseHTML`. The inline-`style` mapping of
 * the table DOM spec covers the built-in attributes only, so a custom
 * attribute without DOM hooks stays in the document model and is not
 * serialised.
 */
export type TableAttributeMap = Record<string, unknown>;

/**
 * Payload accepted by the `setTableAttributes` command.
 *
 * A flat map of attribute names to values — the same shape
 * `setCellAttributes` accepts. A `null` value clears the named attribute.
 */
export type SetTableAttributesPayload = TableAttributeMap;

/**
 * Internal compiled-patch shape: `{ name, value }[]`.
 */
type TablePatch = { name: string; value: unknown }[];

/**
 * Compile the public payload into an internal patch list.
 *
 * @param {SetTableAttributesPayload} payload Public payload.
 * @returns {TablePatch} Internal patch list. May be empty.
 */
function compilePatch(payload: SetTableAttributesPayload): TablePatch {
    const patch: TablePatch = [];
    if (!payload || typeof payload !== 'object') { return patch; }

    const keys: string[] = Object.keys(payload);
    for (let i: number = 0; i < keys.length; i++) {
        // The index is this loop's counter, so the access cannot be used
        // for object injection.
        // eslint-disable-next-line security/detect-object-injection
        const key: string = keys[i];
        // key originates from Object.keys() of the same record at runtime, so
        // object-injection risk is bounded by the caller.
        // eslint-disable-next-line security/detect-object-injection
        const value: unknown = payload[key];
        patch.push({ name: key, value: value });
    }
    return patch;
}

/**
 * Attributes owned by dedicated table commands; `setTableAttributes` refuses them.
 */
const RESERVED_TABLE_ATTRIBUTES: readonly string[] = ['headerColumns', 'freezeRowMode', 'showRowNumbers'];

/**
 * Returns the first reserved attribute name found in the patch, or null.
 *
 * @param {TablePatch} patch - The compiled attribute patch.
 * @returns {string | null} The reserved attribute name, or null when there is none.
 */
function findReservedAttribute(patch: TablePatch): string | null {
    for (let i: number = 0; i < patch.length; i++) {
        if (RESERVED_TABLE_ATTRIBUTES.indexOf(patch[parseInt(i.toString(), 10)].name) !== -1) {
            return patch[parseInt(i.toString(), 10)].name;
        }
    }
    return null;
}

// ── Command ───────────────────────────────────────────────────────────────────

/**
 * setTableAttributesCommand — batched table-attribute mutation.
 *
 * Applies the supplied attribute patch to the cursor's table in a single
 * ProseMirror transaction.
 */
export const setTableAttributesCommand: PMCommandInternal<SetTableAttributesPayload> = {
    name: 'setTableAttributes',
    meta: { label: 'Set Table Attributes', category: 'table', focusAfterDispatch: true },

    canExecute(ctx: PMCommandContext, payload: SetTableAttributesPayload): boolean {
        if (!isCursorInTable(ctx.pmState)) { return false; }
        const patch: TablePatch = compilePatch(payload);
        if (patch.length === 0) { return false; }
        if (findReservedAttribute(patch) !== null) { return ctx.dryRun !== true; }
        // `editor.can()` is a dry run, so the payload is validated here with the
        // same rules the execution path applies: `editor.can()` never promises
        // a payload that would be rejected.
        //
        // A live execution is NOT short-circuited by a `false` here — the
        // framework skips `execute()` when the guard fails, which would turn
        // an invalid payload into a silent no-op instead of the error the
        // caller needs. Only the dry run answers "no"; a live run reaches
        // `execute()` and reports the problem there.
        if (ctx.dryRun !== true) { return true; }
        return collectPatchError(
            ctx.pmState.schema,
            'table',
            patch,
            'setTableAttributes'
        ) === null;
    },

    execute(ctx: PMCommandContext, payload: SetTableAttributesPayload): void {
        const pmState: PMEditorState = ctx.pmState;
        const patch: TablePatch = compilePatch(payload);
        if (patch.length === 0) { return; }
        const reserved: string | null = findReservedAttribute(patch);
        if (reserved !== null) {
            throw new Error('Cannot set "' + reserved + '" using setTableAttributes. This is a reserved table attribute.');
        }

        const tr: PMTransaction = pmState.tr;
        const applied: boolean = applyTableAttributeBatch(pmState, tr, patch);
        if (!applied) { return; }

        tr.setMeta(TABLE_COMMAND_META_KEY, 'table-command');
        ctx.dispatch(wrapTransaction(tr));
    }
};
