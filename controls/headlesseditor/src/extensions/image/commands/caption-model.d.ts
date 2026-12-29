import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMNode, PMTransaction, NodeSelection, TextSelection } from '../../../pm/pm-guard';
import { convertToBlock } from './set-image-display';

/**
* Payload for caption commands.
*/

export interface CaptionPayloadModel {
    /**
    * Payload for caption commands.
    */
    caption?: string;
}

