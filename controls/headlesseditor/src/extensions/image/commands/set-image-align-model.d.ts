import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, PMNode, NodeSelection } from '../../../pm/pm-guard';

/**
* Data used to update the alignment of the selected image.
*/

export interface SetImageAlignPayloadModel {
    /**
    * Data used to update the alignment of the selected image.
    */
    align: 'left' | 'center' | 'right' | 'none';
}

