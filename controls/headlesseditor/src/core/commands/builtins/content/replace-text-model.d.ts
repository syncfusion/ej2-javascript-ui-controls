import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction } from '../../../../pm/pm-guard';

/**
* replace-text.ts — Internal command: replace text in a range with new text.
*
* Payload:
*   from — { offset }
*   to   — { offset }
*   text — replacement string
*
* PM boundary: allowed inside src/commands/builtins/.
*/

export interface ReplaceTextPayloadModel {
    /**
    * replace-text.ts — Internal command: replace text in a range with new text.
    *
    * Payload:
    *   from — { offset }
    *   to   — { offset }
    *   text — replacement string
    *
    * PM boundary: allowed inside src/commands/builtins/.
    */
    from: { offset: number };
    to: { offset: number };
    text: string;
}

