import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMNode, PMTransaction } from '../../../pm/pm-guard';

/**
* set-bullet-list-type.ts — Set the `listStyleType` marker style on the
* nearest enclosing `bulletList` node.
*
* Accepts CSS `list-style-type` values (`'disc'`, `'circle'`, `'square'`,
* ...) as plain strings; custom values pass through untouched so future
* CSS values need no library change.
*
*/

export interface SetBulletListTypePayloadModel {
    /** CSS `list-style-type` value to apply (e.g. `'disc'`, `'circle'`). */
    listStyleType: string;
}

