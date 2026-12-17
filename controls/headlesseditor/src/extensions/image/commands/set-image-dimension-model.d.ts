import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMNode, PMTransaction, NodeSelection } from '../../../pm/pm-guard';

/**
* Data used to update the width/height of the selected image.
*/

export interface SetImageDimensionPayloadModel {
    /**
    * Data used to update the width/height of the selected image.
    */
    width?: number | null;
    height?: number | null;
}

