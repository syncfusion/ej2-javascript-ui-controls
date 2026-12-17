import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { toggleHeaderRowPM, isCursorInTable } from '../adapters';
import { PMEditorState, PMTransaction } from '../../../pm/pm-guard';
import { TABLE_COMMAND_META_KEY } from '../table-constants';

/**
* Optional payload for `toggleHeaderRow` / `toggleHeaderColumn`.
*
* @example
* ```typescript
* editor.commands.toggleHeaderRow({ target: 'first' });
* editor.commands.toggleHeaderColumn();
* ```
*/

export interface ToggleHeaderOptionsModel {
    /**
    * `first` toggles the first logical row or column regardless of the cursor;
    * `current` (default) toggles the row or column holding the selection.
    */
    target?: 'first' | 'current';
}

