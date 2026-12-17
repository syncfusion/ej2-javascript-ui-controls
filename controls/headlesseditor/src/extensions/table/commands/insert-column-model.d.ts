import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { insertColumnBefore, insertColumnAfter, isCursorInTable } from '../adapters';
import { PMEditorState, PMTransaction } from '../../../pm/pm-guard';
import { TABLE_COMMAND_META_KEY } from '../table-constants';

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

export interface InsertColumnPayloadModel {
    /** Path from the document root to the anchor cell. */
    cellPath: number[];
}

