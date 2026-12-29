/**
 * select-all-in-table.ts — Progressive Ctrl+A selection for tables.
 *
 * When the selection is inside a table cell, consecutive `Ctrl+A` presses
 * expand the selection through five stages: cell content → whole cell →
 * row → table → entire document. Outside tables the command declines so
 * the base `selectAll` behavior is preserved.
 *
 * PM boundary: allowed inside src/extensions/table/commands/.
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import {
    advanceTableSelection,
    TableSelectionTracker
} from '../adapters/table-command-adapter';
import { PMEditorState, PMTransaction } from '../../../pm/pm-guard';
import { TABLE_COMMAND_META_KEY } from '../table-constants';

/**
 * Create the progressive Ctrl+A table selection command bound to a
 * per-editor stage tracker.
 *
 * The command is registered in the command registry so the table
 * extension's `Mod-a` keymap handler can dispatch it through the plain
 * `editor.execute('selectTable')` path. It is intentionally not exposed on
 * the public typed command surface: `selectTable` is an internal shortcut
 * command, not a public API.
 *
 * The five-stage progression is enforced inside
 * {@link advanceTableSelection}: any selection that does not match the
 * previous stage's output (moved cell, moved table, manual multi-cell
 * selection, or changed selection) restarts the sequence at the initial
 * stage.
 *
 * @param {TableSelectionTracker} tracker - The editor's stage tracker.
 * @returns {PMCommandInternal<void>} The bound command.
 * @hidden
 */
export function selectTableCommand(
    tracker: TableSelectionTracker
): PMCommandInternal<void> {
    return {
        name: 'selectTable',
        meta: { label: 'Table Select All', category: 'table', shortcut: 'Mod-a' },

        canExecute(ctx: PMCommandContext, _payload: void): boolean {
            return isSelectionInsideTable(ctx.pmState);
        },

        execute(ctx: PMCommandContext, _payload: void): void {
            const pmState: PMEditorState = ctx.pmState;
            advanceTableSelection(
                pmState,
                (tr: PMTransaction): void => {
                    tr.setMeta(TABLE_COMMAND_META_KEY, 'table-command');
                    ctx.dispatch(wrapTransaction(tr));
                },
                tracker
            );
        }
    };
}

/**
 * Check whether the current selection is anchored inside a table cell —
 * either a rectangular cell selection or a text cursor inside a cell.
 *
 * @param {PMEditorState} pmState - Current PM editor state snapshot.
 * @returns {boolean} `true` when the selection is inside a table.
 */
function isSelectionInsideTable(pmState: PMEditorState): boolean {
    const selection: { $anchorCell?: unknown } = pmState.selection as { $anchorCell?: unknown };
    if (typeof selection.$anchorCell === 'object') {
        return true;
    }
    const { $from } = pmState.selection;
    for (let d: number = $from.depth; d > 0; d--) {
        const name: string = $from.node(d).type.name;
        if (name === 'tableCell' || name === 'tableHeader') {
            return true;
        }
    }
    return false;
}
