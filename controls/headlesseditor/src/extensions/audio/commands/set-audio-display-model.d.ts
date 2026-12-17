import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMTransaction, ResolvedPos } from '../../../pm/pm-guard';
import { convertToBlock, convertToInline } from '../../image/commands/set-image-display';
import type { AudioDisplayMode } from '../types';
import { getSelectedAudio, SelectedAudio } from './audio-selection';

/**
* Display mode for the `setAudioDisplay` command.
*
* @public
*/

export interface SetAudioDisplayPayloadModel {
    /** `block` places the audio on its own line; `inline` places it within text. */
    display: AudioDisplayMode;
}

