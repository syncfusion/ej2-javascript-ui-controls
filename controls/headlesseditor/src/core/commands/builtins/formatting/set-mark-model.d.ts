import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMMark, PMMarkType, PMNode, PMTransaction, PMSchema, AddMarkStep, RemoveMarkStep, PMCellSelection } from '../../../../pm/pm-guard';

/**
* Payload for the `setMark` command.
*
*/

export interface SetMarkPayloadModel {
    /** The target mark type. */
    markType: string;
    /** Attributes to apply to the mark. */
    attrs?: Record<string, string | null>;
}

