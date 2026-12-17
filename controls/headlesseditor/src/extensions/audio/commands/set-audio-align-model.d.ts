import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMTransaction, NodeSelection } from '../../../pm/pm-guard';
import type { AudioAlign } from '../types';
import { getSelectedAudio, SelectedAudio } from './audio-selection';

/**
* Alignment setting for the `setAudioAlign` command.
*
* @public
*/

export interface SetAudioAlignPayloadModel {
    /** Horizontal alignment to apply. Setting alignment clears text wrapping. */
    align: AudioAlign;
}

