import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction } from '../../../../pm/pm-guard';

/**
* delete-text.ts — Internal command: delete text in a given range.
*
* Payload:
*   from — { offset } start of range
*   to   — { offset } end of range
*
* PM boundary: allowed inside src/commands/builtins/.
*/

export interface DeleteTextPayloadModel {
    /**
    * delete-text.ts — Internal command: delete text in a given range.
    *
    * Payload:
    *   from — { offset } start of range
    *   to   — { offset } end of range
    *
    * PM boundary: allowed inside src/commands/builtins/.
    */
    from: { offset: number };
    to: { offset: number };
}

