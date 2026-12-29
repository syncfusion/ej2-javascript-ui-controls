import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { insertRowBefore, insertRowAfter, isCursorInTable } from '../adapters';
import { PMEditorState, PMTransaction } from '../../../pm/pm-guard';
import { TABLE_COMMAND_META_KEY } from '../table-constants';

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

export interface InsertRowPayloadModel {
    /** Path from the document root to the anchor cell. */
    cellPath: number[];
}

