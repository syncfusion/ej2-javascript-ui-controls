import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { pmToggleMark } from '../../../../pm/pm-guard';
import { PMCommand, PMEditorState, PMTransaction, PMMarkType, PMSchema, PMNode, PMResolvedPos, TextSelection } from '../../../../pm/pm-guard';

/**
* toggle-mark.ts — Internal infrastructure command for toggling inline marks.
*
* This is NOT in typed-surface.d.ts. Public facades (toggle-bold, etc.)
* delegate to this command with a fixed markType.
*
* Supports the `removeWhenPresent` option from ProseMirror's `toggleMark`:
*   - `true` (default, "some" semantics): the mark is removed when ANY
*     node in the selection already carries it. This is the ProseMirror
*     default and means toggling over a partially formatted range strips
*     the mark from the affected span.
*   - `false` ("all" semantics): the mark is only removed when EVERY
*     node in the selection already carries it. On a mixed selection
*     the command instead applies the mark across the whole range.
*
* PM boundary: allowed inside src/commands/builtins/.
*/

export interface ToggleMarkPayloadModel {
    /**
    * toggle-mark.ts — Internal infrastructure command for toggling inline marks.
    *
    * This is NOT in typed-surface.d.ts. Public facades (toggle-bold, etc.)
    * delegate to this command with a fixed markType.
    *
    * Supports the `removeWhenPresent` option from ProseMirror's `toggleMark`:
    *   - `true` (default, "some" semantics): the mark is removed when ANY
    *     node in the selection already carries it. This is the ProseMirror
    *     default and means toggling over a partially formatted range strips
    *     the mark from the affected span.
    *   - `false` ("all" semantics): the mark is only removed when EVERY
    *     node in the selection already carries it. On a mixed selection
    *     the command instead applies the mark across the whole range.
    *
    * PM boundary: allowed inside src/commands/builtins/.
    */
    markType: string;
    attrs?: Record<string, unknown>;
    /**
    * When `true` (default), ProseMirror removes the mark if any node in
    * the selection already carries it. When `false`, the mark is only
    * removed when every node in the selection already carries it, so
    * a mixed selection will have the mark applied across the whole
    * range instead of stripped.
    */
    removeWhenPresent?: boolean;
}

