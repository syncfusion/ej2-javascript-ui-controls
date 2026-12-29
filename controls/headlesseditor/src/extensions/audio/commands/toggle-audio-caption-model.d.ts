import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMNode, PMTransaction, NodeSelection, TextSelection } from '../../../pm/pm-guard';
import { convertToBlock } from '../../image/commands/set-image-display';
import { getSelectedAudio, SelectedAudio } from './audio-selection';

/**
* Optional text used to enable a caption on the selected audio.
*
* @public
*/

export interface AudioCaptionPayloadModel {
    /** Caption text. Blank or omitted text uses the `Insert caption` placeholder; ignored when removing a caption. */
    caption?: string;
}

