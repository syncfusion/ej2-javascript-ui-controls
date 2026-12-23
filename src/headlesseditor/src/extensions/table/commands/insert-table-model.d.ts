import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { insertTable as insertTablePM } from '../adapters';
import type { NewTableHeaderOptions } from '../adapters/table-command-adapter';
import { PMEditorState, PMTransaction } from '../../../pm/pm-guard';
import { TABLE_COMMAND_META_KEY } from '../table-constants';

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

export interface InsertTablePayloadModel {
    /** Number of rows in the new table (minimum 1). */
    rows: number;
    /** Number of columns in the new table (minimum 1). */
    columns: number;
}

