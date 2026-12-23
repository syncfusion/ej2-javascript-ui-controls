/**
 * insert-row.ts — Insert rows before or after the cursor row, or at an
 * index anchored to a target cell path (cursor may be outside the table).
 *
 * PM boundary: allowed inside src/extensions/table/commands/.
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { insertRowBefore, insertRowAfter, isCursorInTable } from '../adapters';
import { PMEditorState, PMTransaction } from '../../../pm/pm-guard';
import { TABLE_COMMAND_META_KEY } from '../table-constants';

// ── Payload ───────────────────────────────────────────────────────────────────

/**
 * Optional payload for the `insertRowBefore` / `insertRowAfter` commands.
 *
 * When supplied, the insertion is anchored to the cell identified by
 * `cellPath` instead of the cursor's cell. This enables index-based row
 * insertion when the cursor is outside the target table (e.g. a quick-insert
 * UI hovering a row).
 *
 * The `cellPath` must be a valid path from the document root to a
 * `tableCell`/`tableHeader` node of the form
 * `[..tablePath, rowIdx, colIdx]` — the same format as
 * `TableService.CellContext.cellPath`.
 *
 * When no payload is supplied, the existing cursor-based behavior applies.
 *
 * @example
 * ```typescript
 * // Cursor-based (unchanged behavior)
 * editor.commands.insertRowBefore();
 *
 * // Index-based: insert a row before the row containing the hovered cell
 * editor.commands.insertRowBefore({ cellPath: [0, 0, 1, 1] });
 * ```
 */
export interface InsertRowPayload {
    /** Path from the document root to the anchor cell. */
    cellPath: number[];
}

// ── insertRowBefore ───────────────────────────────────────────────────────────

/**
 * insertRowBeforeCommand — inserts a new empty row above the current row,
 * or above the row containing the anchor cell when a payload is supplied.
 */
export const insertRowBeforeCommand: PMCommandInternal<InsertRowPayload | void> = {
    name: 'insertRowBefore',
    meta: { label: 'Insert Row Before', category: 'table', focusAfterDispatch: true },

    canExecute(ctx: PMCommandContext, payload?: InsertRowPayload | void): boolean {
        const anchor: InsertRowPayload | undefined = payload || undefined;
        if (anchor && anchor.cellPath) {
            return true;
        }
        return isCursorInTable(ctx.pmState);
    },

    execute(ctx: PMCommandContext, payload?: InsertRowPayload | void): void {
        const pmState: PMEditorState = ctx.pmState;
        const anchor: InsertRowPayload | undefined = payload || undefined;

        // Collect the transaction without immediate dispatch
        const collected: { tr: PMTransaction | null } = { tr: null };

        const success: boolean = insertRowBefore(
            pmState,
            (tr: PMTransaction): void => {
                collected.tr = tr;  // Just collect, don't dispatch yet
            },
            anchor
        );

        // Dispatch AFTER the PM command completes
        if (success && collected.tr) {
            collected.tr.setMeta(TABLE_COMMAND_META_KEY, 'table-command');
            ctx.dispatch(wrapTransaction(collected.tr));
        }
    }
};

// ── insertRowAfter ────────────────────────────────────────────────────────────

/**
 * insertRowAfterCommand — inserts a new empty row below the current row,
 * or below the row containing the anchor cell when a payload is supplied.
 */
export const insertRowAfterCommand: PMCommandInternal<InsertRowPayload | void> = {
    name: 'insertRowAfter',
    meta: { label: 'Insert Row After', category: 'table', focusAfterDispatch: true },

    canExecute(ctx: PMCommandContext, payload?: InsertRowPayload | void): boolean {
        const anchor: InsertRowPayload | undefined = payload || undefined;
        if (anchor && anchor.cellPath) {
            return true;
        }
        return isCursorInTable(ctx.pmState);
    },

    execute(ctx: PMCommandContext, payload?: InsertRowPayload | void): void {
        const pmState: PMEditorState = ctx.pmState;
        const anchor: InsertRowPayload | undefined = payload || undefined;

        // Collect the transaction without immediate dispatch
        const collected: { tr: PMTransaction | null } = { tr: null };

        const success: boolean = insertRowAfter(
            pmState,
            (tr: PMTransaction): void => {
                collected.tr = tr;  // Just collect, don't dispatch yet
            },
            anchor
        );

        // Dispatch AFTER the PM command completes
        if (success && collected.tr) {
            collected.tr.setMeta(TABLE_COMMAND_META_KEY, 'table-command');
            ctx.dispatch(wrapTransaction(collected.tr));
        }
    }
};
