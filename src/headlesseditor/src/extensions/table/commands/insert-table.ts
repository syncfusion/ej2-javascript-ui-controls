/**
 * insert-table.ts — Insert a new table at the current cursor position.
 *
 * PM boundary: allowed inside src/extensions/table/commands/.
 */
import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { insertTable as insertTablePM } from '../adapters';
import type { NewTableHeaderOptions } from '../adapters/table-command-adapter';
import { PMEditorState, PMTransaction } from '../../../pm/pm-guard';
import { TABLE_COMMAND_META_KEY } from '../table-constants';

// ── Payload ───────────────────────────────────────────────────────────────────

/**
 * Payload for the `insertTable` command.
 *
 * Inserts a new table at the current cursor position. Each cell is initialized
 * with an empty paragraph and inherits document alignment settings.
 *
 * @example
 * ```typescript
 * // Insert a 3x3 table
 * editor.commands.insertTable({ rows: 3, columns: 3 });
 *
 * // Insert a table with 5 rows and 2 columns
 * editor.commands.insertTable({ rows: 5, columns: 2 });
 * ```
 */
export interface InsertTablePayload {
    /** Number of rows in the new table (minimum 1). */
    rows: number;
    /** Number of columns in the new table (minimum 1). */
    columns: number;
}

// ── Command ───────────────────────────────────────────────────────────────────

/**
 * createInsertTableCommand — builds the `insertTable` command. The extension's
 * `withHeaderRow` / `withHeaderColumn` options decide the Header classification of
 * every table it creates; existing tables are never touched.
 *
 * Creates a fully-formed table with the specified number of rows and columns,
 * each cell containing an empty paragraph. Inserts after the current block.
 *
 * @param {NewTableHeaderOptions} [headers] - Header classification of new tables.
 * @returns {PMCommandInternal<InsertTablePayload>} The command definition.
 * @hidden
 */
export function createInsertTableCommand(headers: NewTableHeaderOptions = {}): PMCommandInternal<InsertTablePayload> {
    return {
        name: 'insertTable',
        meta: { label: 'Insert Table', category: 'table', focusAfterDispatch: true },

        canExecute(_ctx: PMCommandContext, _payload: InsertTablePayload): boolean {
            return true;
        },

        execute(ctx: PMCommandContext, payload: InsertTablePayload): void {
            const pmState: PMEditorState = ctx.pmState;
            const { rows, columns } = payload;

            const clampedRows: number = Math.max(1, rows || 1);
            const clampedColumns: number = Math.max(1, columns || 1);

            insertTablePM(
                pmState,
                (tr: PMTransaction): void => {
                    tr.setMeta(TABLE_COMMAND_META_KEY, 'table-command');
                    ctx.dispatch(wrapTransaction(tr));
                },
                clampedRows,
                clampedColumns,
                headers
            );
        }
    };
}

/**
 * insertTableCommand — {@link createInsertTableCommand} without header classification.
 */
export const insertTableCommand: PMCommandInternal<InsertTablePayload> = createInsertTableCommand();
