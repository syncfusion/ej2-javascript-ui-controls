/**
 * merge-cells.ts — Merge Cells command.
 *
 * PM boundary: allowed inside src/extensions/table/commands/.
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { canMergeCells, mergeCellsPM } from '../adapters';
import { PMTransaction } from '../../../pm/pm-guard';
import { TABLE_COMMAND_META_KEY } from '../table-constants';

// ── Payload ───────────────────────────────────────────────────────────────────

export type MergeDirection = 'right' | 'left' | 'top' | 'bottom';

/**
 * Payload of `mergeCells`. Omit it to merge the current cell selection.
 */
export interface MergeCellsPayload {
    /** Merge the current cell with its neighbours in this direction. Header and body cells can be merged together. */
    direction?: MergeDirection;
    /** Number of neighbouring cells to merge (default 1). Fewer are merged when fewer are eligible. */
    neighborCount?: number;
    /** Merge every eligible neighbouring cell in the direction. Takes precedence over `neighborCount`. */
    mergeAll?: boolean;
}

// ── Command ───────────────────────────────────────────────────────────────────

/**
 * mergeCellsCommand — merge the current cell selection, or the current cell with its neighbours
 * when a direction is given.
 */
export const mergeCellsCommand: PMCommandInternal<MergeCellsPayload | void> = {
    name: 'mergeCells',
    meta: { label: 'Merge Cells', category: 'table', focusAfterDispatch: true },

    canExecute(ctx: PMCommandContext, payload: MergeCellsPayload | void): boolean {
        return canMergeCells(ctx.pmState, payload || undefined);
    },

    execute(ctx: PMCommandContext, payload: MergeCellsPayload | void): void {
        mergeCellsPM(
            ctx.pmState,
            (tr: PMTransaction): void => {
                tr.setMeta(TABLE_COMMAND_META_KEY, 'table-command');
                ctx.dispatch(wrapTransaction(tr));
            },
            payload || undefined
        );
    }
};
