/**
 * insert-column.ts — Insert columns before or after the cursor column, or at
 * an index anchored to a target cell path (cursor may be outside the table).
 *
 * PM boundary: allowed inside src/extensions/table/commands/.
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { insertColumnBefore, insertColumnAfter, isCursorInTable } from '../adapters';
import { PMEditorState, PMTransaction } from '../../../pm/pm-guard';
import { TABLE_COMMAND_META_KEY } from '../table-constants';

// ── Payload ───────────────────────────────────────────────────────────────────

/**
 * Optional payload for the `insertColumnBefore` / `insertColumnAfter`
 * commands.
 *
 * When supplied, the insertion is anchored to the cell identified by
 * `cellPath` instead of the cursor's cell. This enables index-based column
 * insertion when the cursor is outside the target table (e.g. a quick-insert
 * UI hovering a column).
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
 * editor.commands.insertColumnBefore();
 *
 * // Index-based: insert a column after the column containing the hovered cell
 * editor.commands.insertColumnAfter({ cellPath: [0, 0, 1, 1] });
 * ```
 */
export interface InsertColumnPayload {
    /** Path from the document root to the anchor cell. */
    cellPath: number[];
}

// ── insertColumnBefore ────────────────────────────────────────────────────────

/**
 * insertColumnBeforeCommand — inserts a new empty column to the left of the
 * current column, or to the left of the column containing the anchor cell
 * when a payload is supplied.
 */
export const insertColumnBeforeCommand: PMCommandInternal<InsertColumnPayload | void> = {
    name: 'insertColumnBefore',
    meta: { label: 'Insert Column Before', category: 'table', focusAfterDispatch: true },

    canExecute(ctx: PMCommandContext, payload?: InsertColumnPayload | void): boolean {
        const anchor: InsertColumnPayload | undefined = payload || undefined;
        if (anchor && anchor.cellPath) {
            return true;
        }
        return isCursorInTable(ctx.pmState);
    },

    execute(ctx: PMCommandContext, payload?: InsertColumnPayload | void): void {
        const pmState: PMEditorState = ctx.pmState;
        const anchor: InsertColumnPayload | undefined = payload || undefined;

        insertColumnBefore(
            pmState,
            (tr: PMTransaction): void => {
                tr.setMeta(TABLE_COMMAND_META_KEY, 'table-command');
                ctx.dispatch(wrapTransaction(tr));
            },
            anchor
        );
    }
};

// ── insertColumnAfter ─────────────────────────────────────────────────────────

/**
 * insertColumnAfterCommand — inserts a new empty column to the right of the
 * current column, or to the right of the column containing the anchor cell
 * when a payload is supplied.
 */
export const insertColumnAfterCommand: PMCommandInternal<InsertColumnPayload | void> = {
    name: 'insertColumnAfter',
    meta: { label: 'Insert Column After', category: 'table', focusAfterDispatch: true },

    canExecute(ctx: PMCommandContext, payload?: InsertColumnPayload | void): boolean {
        const anchor: InsertColumnPayload | undefined = payload || undefined;
        if (anchor && anchor.cellPath) {
            return true;
        }
        return isCursorInTable(ctx.pmState);
    },

    execute(ctx: PMCommandContext, payload?: InsertColumnPayload | void): void {
        const pmState: PMEditorState = ctx.pmState;
        const anchor: InsertColumnPayload | undefined = payload || undefined;

        insertColumnAfter(
            pmState,
            (tr: PMTransaction): void => {
                tr.setMeta(TABLE_COMMAND_META_KEY, 'table-command');
                ctx.dispatch(wrapTransaction(tr));
            },
            anchor
        );
    }
};
