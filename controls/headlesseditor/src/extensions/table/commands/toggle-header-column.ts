/**
 * toggle-header-column.ts — Toggle the header status of the current column.
 *
 * PM boundary: allowed inside src/extensions/table/commands/.
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { toggleHeaderColumnPM, isCursorInTable } from '../adapters';
import { PMEditorState, PMTransaction } from '../../../pm/pm-guard';
import type { ToggleHeaderOptions } from './toggle-header-row';
import { TABLE_COMMAND_META_KEY } from '../table-constants';

// ── Command ───────────────────────────────────────────────────────────────────

/**
 * toggleHeaderColumnCommand — toggles the column containing the cursor into header.
 */
export const toggleHeaderColumnCommand: PMCommandInternal<ToggleHeaderOptions | void> = {
    name: 'toggleHeaderColumn',
    meta: { label: 'Toggle Header Column', category: 'table', focusAfterDispatch: true },

    canExecute(ctx: PMCommandContext, _payload?: ToggleHeaderOptions | void): boolean {
        return isCursorInTable(ctx.pmState);
    },

    execute(ctx: PMCommandContext, payload?: ToggleHeaderOptions | void): void {
        const pmState: PMEditorState = ctx.pmState;

        toggleHeaderColumnPM(
            pmState,
            (tr: PMTransaction): void => {
                tr.setMeta(TABLE_COMMAND_META_KEY, 'table-command');
                ctx.dispatch(wrapTransaction(tr));
            },
            payload && payload.target === 'first' ? 'first' : 'current'
        );
    }
};
