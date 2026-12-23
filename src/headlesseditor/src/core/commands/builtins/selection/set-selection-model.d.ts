import { PMCommandInternal, PMCommandContext } from '../../internal/pm-command-context';
import { wrapTransaction } from '../../../../pm/adapters/editor-state-adapter';
import { PMNode, TextSelection, PMEditorState, PMTransaction } from '../../../../pm/pm-guard';

/**
* Payload for setSelection command.
*
* @property {number} from - Start position (0-indexed)
* @property {number} to - End position (0-indexed)
*/

export interface SetSelectionPayloadModel {
    /**
    * Payload for setSelection command.
    *
    * @property {number} from - Start position (0-indexed)
    * @property {number} to - End position (0-indexed)
    */
    from: number;
    to: number;
}

