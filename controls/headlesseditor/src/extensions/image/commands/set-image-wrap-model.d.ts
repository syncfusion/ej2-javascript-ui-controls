import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, PMNode, NodeSelection } from '../../../pm/pm-guard';

/**
* Data used to update the text wrapping of the selected image.
*/

export interface SetImageWrapPayloadModel {
    /**
    * Data used to update the text wrapping of the selected image.
    */
    wrap: 'left' | 'right' | 'none';
}

