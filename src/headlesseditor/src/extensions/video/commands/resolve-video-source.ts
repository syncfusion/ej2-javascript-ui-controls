/**
 * Resolves and validates the source of a video for the insert and update commands.
 */

import {
    parseVideoUrl, isAllowedVideoSrc, validateVideoPlaybackOptions,
    stringifyCustomAttributes, canonicalWatchUrl, VIDEO_PLAYBACK_DEFAULTS
} from '../video-source';
import type { ParsedVideoUrl, VideoPlaybackInputResult } from '../video-source';
import type { InsertVideoPayload } from '../types';

/**
 * The validated values used to create or update a video node.
 *
 * @hidden
 */
export interface ResolvedVideoSource {
    src: string;
    sourceType: string;
    start: number;
    controls: boolean;
    autoplay: boolean;
    loop: boolean;
    muted: boolean;
    /** JSON text of the custom attributes, or an empty string. */
    attributes: string;
}

/**
 * The source-related fields of an insert payload. An update passes only `src`.
 *
 * @hidden
 */
export type VideoSourceInput = Partial<Pick<InsertVideoPayload,
'src' | 'sourceType' | 'controls' | 'autoplay' | 'loop' | 'muted' | 'start' | 'attributes'>>;

/**
 * Validates a source and derives its source type from the URL.
 *
 * `src` is the URL the user supplied. The source type is derived from that URL, so a forged
 * `sourceType` in the payload cannot change what is embedded: if the payload names a source type,
 * the URL must belong to it.
 *
 * @param {VideoSourceInput} input - Payload fields.
 * @returns {ResolvedVideoSource | null} The values to store, or null when the source is rejected.
 * @hidden
 */
export function resolveVideoSource(input: VideoSourceInput): ResolvedVideoSource | null {
    const rawSrc: string = typeof input.src === 'string' ? input.src.trim() : '';
    if (rawSrc === '') {
        return null;
    }
    const parsed: ParsedVideoUrl | null = parseVideoUrl(rawSrc);
    if (!parsed) {
        return null;
    }
    if (input.sourceType !== undefined && input.sourceType !== parsed.sourceType) {
        return null;
    }
    if (!isAllowedVideoSrc(rawSrc, parsed.sourceType)) {
        return null;
    }

    // Options carried by the URL (a pasted `?t=30`) are the starting point; explicit payload values win.
    const fromUrl: ParsedVideoUrl['options'] = parsed.options;
    let start: number = fromUrl.start ?? 0;
    if (input.start !== undefined) {
        const given: VideoPlaybackInputResult | null = validateVideoPlaybackOptions({ start: input.start }, parsed.sourceType);
        if (!given || given.rejected.length > 0) {
            return null;
        }
        start = typeof given.values['start'] === 'number' ? given.values['start'] as number : 0;
    }

    // An explicit payload value wins, then a value carried by the URL, then the default.
    const flag: (explicit: boolean | undefined, fromQuery: boolean | undefined, fallback: boolean) => boolean =
        (explicit: boolean | undefined, fromQuery: boolean | undefined, fallback: boolean): boolean =>
            typeof explicit === 'boolean' ? explicit : (typeof fromQuery === 'boolean' ? fromQuery : fallback);

    return {
        src: parsed.sourceType === 'html5' ? rawSrc : canonicalWatchUrl(parsed.sourceType, parsed.embedId),
        sourceType: parsed.sourceType,
        start: parsed.sourceType === 'youtube' ? start : 0,
        controls: flag(input.controls, fromUrl.controls, VIDEO_PLAYBACK_DEFAULTS.controls),
        autoplay: flag(input.autoplay, fromUrl.autoplay, VIDEO_PLAYBACK_DEFAULTS.autoplay),
        loop: flag(input.loop, fromUrl.loop, VIDEO_PLAYBACK_DEFAULTS.loop),
        muted: flag(input.muted, fromUrl.muted, VIDEO_PLAYBACK_DEFAULTS.muted),
        attributes: stringifyCustomAttributes(input.attributes)
    };
}
