import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { NodeSelection } from 'prosemirror-state';
import { PMNode, PMNodeType, PMSchema, PMTransaction, ResolvedPos, PMFragment, PMEditorState } from '../../../pm/pm-guard';

/**
* Data used to update the display mode of the selected image.
*/

export interface SetImageDisplayPayloadModel {
    /**
    * Data used to update the display mode of the selected image.
    */
    mode: 'block' | 'inline';
}

