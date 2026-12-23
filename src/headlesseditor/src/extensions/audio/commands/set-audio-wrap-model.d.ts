import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMTransaction, NodeSelection } from '../../../pm/pm-guard';
import type { AudioWrap } from '../types';
import { getSelectedAudio, SelectedAudio } from './audio-selection';

/**
* Text-wrapping setting for the `setAudioWrap` command.
*
* @public
*/

export interface SetAudioWrapPayloadModel {
    /** Text wrapping to apply. Setting `left` or `right` clears alignment. */
    wrap: AudioWrap;
}

