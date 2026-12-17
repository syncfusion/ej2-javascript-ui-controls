import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import {    PMEditorState,    PMNodeType,    PMTransaction,    TextSelection} from '../../../pm/pm-guard';

/**
* outdent-code-block.ts — Internal command: strip up to `tabSize` leading
* spaces from the start of the current line (empty selection) OR from the
* start of every line in a non-empty range.
*
* Mirrors the Shift-Tab handler in `@tiptap/extension-code-block`. When a
* line has fewer than `tabSize` leading spaces, ALL leading spaces are
* removed (we never leave a partially-dedented line).
*
* Gating (canExecute): the immediate parent must be a `codeBlock`.
*
* PM boundary: allowed inside src/commands/builtins/.
*/

export interface OutdentCodeBlockPayloadModel {
    /** Number of spaces to remove (capped per line). */
    tabSize?: number;
}

