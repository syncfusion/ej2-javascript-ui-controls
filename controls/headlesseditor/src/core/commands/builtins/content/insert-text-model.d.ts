import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction } from '../../../../pm/pm-guard';

/**
* insert-text.ts — Internal command: insert a plain text string at the
* current selection (or at an explicit position when `at` is given).
*
* Payload:
*   text — the string to insert
*   at   — optional { offset }; defaults to selection anchor
*
* PM boundary: allowed inside src/commands/builtins/.
*/

export interface InsertTextPayloadModel {
    /**
    * insert-text.ts — Internal command: insert a plain text string at the
    * current selection (or at an explicit position when `at` is given).
    *
    * Payload:
    *   text — the string to insert
    *   at   — optional { offset }; defaults to selection anchor
    *
    * PM boundary: allowed inside src/commands/builtins/.
    */
    text: string;
    at?: { offset: number };
}

