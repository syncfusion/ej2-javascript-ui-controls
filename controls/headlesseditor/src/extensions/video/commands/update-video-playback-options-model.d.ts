import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMTransaction, NodeSelection } from '../../../pm/pm-guard';
import {    validateVideoPlaybackOptions,    resolveVideoPlaybackState,    VIDEO_PLAYBACK_DEFAULTS,    VIDEO_PLAYBACK_FLAGS} from '../video-source';
import type { VideoPlaybackInputResult, VideoPlaybackState } from '../video-source';
import { getSelectedVideo, SelectedVideo } from './video-selection';

/** @public */

export interface UpdateVideoPlaybackOptionsPayloadModel {
    /** Show the player controls. `null` resets to the source default. */
    controls?: boolean | null;
    /** Start playing automatically. `null` resets to the source default. */
    autoplay?: boolean | null;
    /** Loop playback. `null` resets to the source default. */
    loop?: boolean | null;
    /** Start muted. `null` resets to the source default. */
    muted?: boolean | null;
    /** Start time in seconds for YouTube. `null` resets to zero. */
    start?: number | null;
}

