import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { isValidRangePayload } from './range-validation';
import { TextSelection, PMEditorState, PMTransaction } from '../../../../pm/pm-guard';

/**
* delete-range.ts — Delete all content in a document-position range.
*
* Payload:
*   from — start document position (integer, same coordinates as getSelection())
*   to   — end document position (integer, inclusive-exclusive like PM ranges)
*
* Behavior:
* - validates the range (shared range-validation.ts)
* - tr.delete(from, to) — skipped for collapsed ranges (no content mutation)
* - cursor is placed at the position MAPPED through the transaction,
*   not the raw `from`, so structure-joining deletes leave a valid cursor
* - single dispatched transaction → one undo step, normal event lifecycle
*
* PM boundary: allowed inside src/commands/builtins/.
*/

export interface DeleteRangePayloadModel {
    /** Start document position (inclusive). */
    from: number;
    /** End document position (exclusive). */
    to: number;
}

