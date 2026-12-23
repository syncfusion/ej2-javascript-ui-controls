/**
 * split-cell.ts — Split Cell command.
 *
 * PM boundary: allowed inside src/extensions/table/commands/.
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { canSplitCell, splitCellPM } from '../adapters';
import { PMTransaction } from '../../../pm/pm-guard';
import { TABLE_COMMAND_META_KEY } from '../table-constants';

// ── Payload ───────────────────────────────────────────────────────────────────

export type SplitDirection = 'horizontal' | 'vertical';

/**
 * Payload of `splitCell`. A merged cell needs no payload; a cell that is not
 * merged needs a direction; a merged cell can take one to split in two.
 */
export interface SplitCellPayload {
    /** `horizontal` splits into two side-by-side cells, `vertical` into two stacked cells. A merged cell splits in two along it; without a direction it splits into all its grid cells. A header cell can only be split along an axis it spans. */
    direction?: SplitDirection;
}

// ── Command ───────────────────────────────────────────────────────────────────

/**
 * splitCellCommand — split cell based on the current selection.
 */
export const splitCellCommand: PMCommandInternal<SplitCellPayload | void> = {
    name: 'splitCell',
    meta: { label: 'Split Cell', category: 'table', focusAfterDispatch: true },

    canExecute(ctx: PMCommandContext, payload: SplitCellPayload | void): boolean {
        return canSplitCell(ctx.pmState, payload || undefined);
    },

    execute(ctx: PMCommandContext, payload: SplitCellPayload | void): void {
        splitCellPM(
            ctx.pmState,
            (tr: PMTransaction): void => {
                tr.setMeta(TABLE_COMMAND_META_KEY, 'table-command');
                ctx.dispatch(wrapTransaction(tr));
            },
            payload || undefined
        );
    }
};
