import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMNode, PMTransaction } from '../../../pm/pm-guard';

/**
* set-ordered-list-type.ts — Set the `listStyleType` marker style on the
* nearest enclosing `orderedList` node.
*
* Accepts CSS `list-style-type` values (`'decimal'`, `'lower-alpha'`,
* `'upper-roman'`, ...) as plain strings; the legacy HTML `<ol type>`
* values are no longer part of the public API — parsing converts them
* to CSS equivalents at import time.
*
* PM boundary: allowed inside src/commands/builtins/.
*/

export interface SetOrderedListTypePayloadModel {
    /** CSS `list-style-type` value to apply (e.g. `'decimal'`, `'lower-roman'`). */
    listStyleType: string;
}

