import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMEditorState, PMTransaction, NodeSelection } from '../../../pm/pm-guard';
import { getSelectedVideo, SelectedVideo } from './video-selection';

/** @public */

export interface SetVideoAlignPayloadModel {
    /** @public */
    align: 'left' | 'center' | 'right' | 'none';
}

