import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, PMSchema, PMMarkType } from '../../../../pm/pm-guard';

/**
* remove-mark.ts — Internal infrastructure command: remove a mark type
* from the current selection.
*
* PM boundary: allowed inside src/commands/builtins/.
*/

export interface RemoveMarkPayloadModel {
    /**
    * remove-mark.ts — Internal infrastructure command: remove a mark type
    * from the current selection.
    *
    * PM boundary: allowed inside src/commands/builtins/.
    */
    markType: string;
}

