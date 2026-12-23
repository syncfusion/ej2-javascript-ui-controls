/**
 * set-freeze-row-mode.ts — Per-table `freezeRowMode` commands.
 *
 * A table attribute of `null` inherits the Table extension option; any other
 * value is an explicit override for that table only.
 *
 * PM boundary: allowed inside src/extensions/table/commands/.
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMNode, PMTransaction } from '../../../pm/pm-guard';
import { findTableContext } from '../adapters/table-property-helper';
import { TABLE_COMMAND_META_KEY } from '../table-constants';
import { TableOptions } from '../table';

/** How header rows behave while a table scrolls. */
export type FreezeRowMode = 'pushOff' | 'none';

let options: FreezeRowMode ;
/**
 * Payload of `setFreezeRowMode`.
 *
 * @example
 * ```typescript
 * editor.commands.setFreezeRowMode({ freezeMode: 'pushOff' });
 * ```
 */
export interface FreezeRowPayload {
    freezeMode: FreezeRowMode;
}

/**
 * Whether a value is a supported freeze mode.
 *
 * @param {unknown} value - Value to test.
 * @returns {boolean} True for `'pushOff'` and `'none'`.
 * @hidden
 */
export function isFreezeRowMode(value: unknown): value is FreezeRowMode {
    return value === 'pushOff' || value === 'none';
}

/**
 * Reads the freeze mode of a table, falling back to the extension default.
 *
 * @param {PMNode} table - Table node.
 * @param {FreezeRowMode} fallback - Extension-level default.
 * @returns {FreezeRowMode} Effective mode.
 * @hidden
 */
export function effectiveFreezeRowMode(table: PMNode, fallback: FreezeRowMode): FreezeRowMode {
    const value: unknown = table.attrs['freezeRowMode'];
    return isFreezeRowMode(value) ? value : fallback;
}

/**
 * Updates an attribute of the table containing the current selection.
 *
 * Finds the table context, updates the specified table attribute while
 * preserving the existing attributes, and dispatches the change as a
 * ProseMirror transaction.
 *
 * @param {PMCommandContext} ctx - Command context containing the editor state and dispatch function.
 * @param {string} name - Name of the table attribute to update.
 * @param {unknown} value - New value to assign to the attribute.
 * @returns {void}
 * @hidden
 */
export function setTableAttribute(ctx: PMCommandContext, name: string, value: unknown): void {
    const state: PMEditorState = ctx.pmState;
    const found: { table: PMNode; tablePos: number } | null = findTableContext(state);
    if (!found) {
        return;
    }
    const tr: PMTransaction = state.tr.setNodeMarkup(found.tablePos, undefined, { ...found.table.attrs, [name]: value });
    tr.setMeta(TABLE_COMMAND_META_KEY, 'table-command');
    ctx.dispatch(wrapTransaction(tr));
}


/**
 * Creates `setFreezeRowMode`, which sets the freeze mode of the table holding the selection.
 *
 * @param {FreezeRowMode} defaultMode - Extension-level default used to decide whether the request is a no-op.
 * @returns {PMCommandInternal<FreezeRowPayload>} The command.
 * @hidden
 */
export function createSetFreezeRowModeCommand(defaultMode: FreezeRowMode): PMCommandInternal<FreezeRowPayload> {
    options = defaultMode;
    return {
        name: 'setFreezeRowMode',
        meta: { label: 'Set Freeze Row Mode', category: 'table', focusAfterDispatch: true },

        canExecute(ctx: PMCommandContext, payload: FreezeRowPayload): boolean {
            if (!payload || !isFreezeRowMode(payload.freezeMode)) {
                return false;
            }
            const found: { table: PMNode; tablePos: number } | null = findTableContext(ctx.pmState);
            return !!found && effectiveFreezeRowMode(found.table, defaultMode) !== payload.freezeMode;
        },

        execute(ctx: PMCommandContext, payload: FreezeRowPayload): void {
            setTableAttribute(ctx, 'freezeRowMode', payload.freezeMode);
        }
    };
}

/**
 * setFreezeRowModeCommand — {@link createSetFreezeRowModeCommand} with the default freeze mode.
 */
export const setFreezeRowModeCommand: PMCommandInternal<FreezeRowPayload> = createSetFreezeRowModeCommand(options);
