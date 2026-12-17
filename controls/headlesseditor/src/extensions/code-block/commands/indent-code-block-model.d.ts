import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import {    PMEditorState,    PMNodeType,    PMTransaction} from '../../../pm/pm-guard';

/**
* indent-code-block.ts — Internal command: insert `tabSize` spaces at the
* start of the current line (empty selection) OR prefix every line in a
* non-empty range with `tabSize` spaces.
*
* Mirrors the Tab handler in `@tiptap/extension-code-block`. The `tabSize`
* value is provided in the payload so the keyboard handler can pass the
* extension's resolved option (consumers can configure `tabSize` per
* instance).
*
* Gating (canExecute): the immediate parent must be a `codeBlock`. This
* matches Tiptap: `$from.parent.type !== this.type` → return false.
*
* PM boundary: allowed inside src/commands/builtins/.
*/

export interface IndentCodeBlockPayloadModel {
    /** Number of spaces to insert at the line start(s). */
    tabSize?: number;
}

