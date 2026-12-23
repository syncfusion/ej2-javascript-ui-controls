/**
 * toggle-header-row.ts — Toggle the header status of the current row.
 *
 * PM boundary: allowed inside src/extensions/table/commands/.
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { toggleHeaderRowPM, isCursorInTable } from '../adapters';
import { PMEditorState, PMTransaction } from '../../../pm/pm-guard';
import { TABLE_COMMAND_META_KEY } from '../table-constants';

// ── Payload ───────────────────────────────────────────────────────────────────

/**
 * Optional payload for `toggleHeaderRow` / `toggleHeaderColumn`.
 *
 * @example
 * ```typescript
 * editor.commands.toggleHeaderRow({ target: 'first' });
 * editor.commands.toggleHeaderColumn();
 * ```
 */
export interface ToggleHeaderOptions {
    /**
     * `first` toggles the first logical row or column regardless of the cursor;
     * `current` (default) toggles the row or column holding the selection.
     */
    target?: 'first' | 'current';
}

// ── Command ───────────────────────────────────────────────────────────────────

/**
 * toggleHeaderRowCommand — toggles the row containing the cursor into header.
 */
export const toggleHeaderRowCommand: PMCommandInternal<ToggleHeaderOptions | void> = {
    name: 'toggleHeaderRow',
    meta: { label: 'Toggle Header Row', category: 'table', focusAfterDispatch: true },

    canExecute(ctx: PMCommandContext, _payload?: ToggleHeaderOptions | void): boolean {
        return isCursorInTable(ctx.pmState);
    },

    execute(ctx: PMCommandContext, payload?: ToggleHeaderOptions | void): void {
        const pmState: PMEditorState = ctx.pmState;

        toggleHeaderRowPM(
            pmState,
            (tr: PMTransaction): void => {
                tr.setMeta(TABLE_COMMAND_META_KEY, 'table-command');
                ctx.dispatch(wrapTransaction(tr));
            },
            payload && payload.target === 'first' ? 'first' : 'current'
        );
    }
};
