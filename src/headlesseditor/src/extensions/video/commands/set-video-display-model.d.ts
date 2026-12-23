import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMTransaction, PMNodeType } from '../../../pm/pm-guard';
import { convertToBlock, convertToInline } from '../../image/commands/set-image-display';
import { VideoDisplayMode } from '../types';
import { getSelectedVideo } from './video-selection';
import type { SelectedVideo } from './video-selection';

/**
* Payload that selects the block or inline representation of the current video.
*
* @public
*/

export interface SetVideoDisplayPayloadModel {
    /**
    * Payload that selects the block or inline representation of the current video.
    *
    * @public
    */
    display: VideoDisplayMode;
}

