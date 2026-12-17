import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMTransaction, NodeSelection } from '../../../pm/pm-guard';
import { validateAudioPlaybackOptions } from '../audio-source';
import type { AudioPreload } from '../types';
import { getSelectedAudio, SelectedAudio } from './audio-selection';

/**
* Playback options accepted by the `updateAudioPlaybackOptions` command.
*
* Only the supplied options are updated. Set an option to `null` to reset it to its default value.
*
* @example
* ```typescript
* editor.commands.updateAudioPlaybackOptions({ controls: false, loop: true, start: 5 });
* editor.commands.updateAudioPlaybackOptions({ controls: null, start: null });
* ```
*
* @public
*/

export interface UpdateAudioPlaybackOptionsPayloadModel {
    /** Whether to show player controls. Defaults to `true`; `null` resets to `true`. */
    controls?: boolean | null;
    /** Whether to start playback automatically. Defaults to `false`; `null` resets to `false`. */
    autoplay?: boolean | null;
    /** Whether to loop playback. Defaults to `false`; `null` resets to `false`. */
    loop?: boolean | null;
    /** Whether to start muted. Defaults to `false`; `null` resets to `false`. */
    muted?: boolean | null;
    /** Preload behavior: `none`, `metadata`, or `auto`. Defaults to `metadata`; `null` resets to `metadata`. */
    preload?: AudioPreload | null;
    /** Playback start time in seconds. Must be non-negative; defaults to `0`, and `null` resets to `0`. */
    start?: number | null;
}

