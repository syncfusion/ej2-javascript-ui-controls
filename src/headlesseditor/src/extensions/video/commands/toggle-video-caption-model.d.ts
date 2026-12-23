import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMNode, PMTransaction, NodeSelection, TextSelection } from '../../../pm/pm-guard';
import { convertToBlock } from '../../image/commands/set-image-display';
import { getSelectedVideo } from './video-selection';

/** @public */

export interface CaptionPayloadModel {
    /** @public */
    caption?: string;
}

