/**
 * Update Video Playback Options command.
 */

import { PMCommandInternal, PMCommandContext } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMTransaction, NodeSelection } from '../../../pm/pm-guard';
import {
    validateVideoPlaybackOptions,
    resolveVideoPlaybackState,
    VIDEO_PLAYBACK_DEFAULTS,
    VIDEO_PLAYBACK_FLAGS
} from '../video-source';
import type { VideoPlaybackInputResult, VideoPlaybackState } from '../video-source';
import { getSelectedVideo, SelectedVideo } from './video-selection';

/** @public */
export interface UpdateVideoPlaybackOptionsPayload {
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

/**
 * Update Video Playback Options command: changes the player options of the selected video.
 *
 * Every playback value, including the YouTube start time, is stored as a direct node attribute. A key that is
 * not an option of the video's source type makes `canExecute` false, so nothing is changed.
 *
 * @public
 */
export const updateVideoPlaybackOptionsCommand: PMCommandInternal<UpdateVideoPlaybackOptionsPayload> = {
    name: 'updateVideoPlaybackOptions',
    meta: { label: 'Update Video Playback Options', category: 'media' },

    canExecute(ctx: PMCommandContext, payload: UpdateVideoPlaybackOptionsPayload): boolean {
        const selected: SelectedVideo | null = getSelectedVideo(ctx.pmState);
        if (!selected) {
            return false;
        }
        const input: VideoPlaybackInputResult | null =
            validateVideoPlaybackOptions(payload, String(selected.node.attrs['sourceType']));
        return !!input && input.rejected.length === 0;
    },

    execute(ctx: PMCommandContext, payload: UpdateVideoPlaybackOptionsPayload): void {
        const selected: SelectedVideo | null = getSelectedVideo(ctx.pmState);
        if (!selected || !payload) {
            return;
        }
        const input: VideoPlaybackInputResult | null =
            validateVideoPlaybackOptions(payload, String(selected.node.attrs['sourceType']));
        if (!input || input.rejected.length > 0) {
            return;
        }
        const previous: VideoPlaybackState =
            resolveVideoPlaybackState(selected.node.attrs as Record<string, unknown>);
        const next: Record<string, boolean> = {
            controls: previous.controls, autoplay: previous.autoplay, loop: previous.loop, muted: previous.muted
        };
        let start: number = previous.start;
        const changes: Record<string, boolean | number | null> = input.values;
        for (const key of Object.keys(changes)) {
            const value: boolean | number | null = changes[key as string];
            if (key === 'start') {
                start = typeof value === 'number' ? value : 0;
            } else if (VIDEO_PLAYBACK_FLAGS.indexOf(key) !== -1) {
                next[key as string] = value === null
                    ? Boolean(VIDEO_PLAYBACK_DEFAULTS[key as keyof VideoPlaybackState])
                    : value === true;
            }
        }
        let transaction: PMTransaction = ctx.pmState.tr;
        for (const flag of VIDEO_PLAYBACK_FLAGS) {
            transaction = transaction.setNodeAttribute(selected.position, flag, next[flag as string]);
        }
        transaction = transaction.setNodeAttribute(selected.position, 'start', start);
        transaction.setSelection(NodeSelection.create(transaction.doc, selected.position));
        ctx.dispatch(wrapTransaction(transaction));
    }
};
