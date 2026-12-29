import { isAllowedAudioSrc, stripStartFragment, validateAudioPlaybackOptions, AUDIO_PLAYBACK_DEFAULTS } from '../audio-source';
import type { AudioPreload, InsertAudioPayload } from '../types';

/**
 * The validated values used to create an audio node.
 *
 * @hidden
 */
export interface ResolvedAudioSource {
    /** Accepted source URL without its `#t=` media fragment. */
    src: string;
    /** Playback start in seconds, taken from the payload, source fragment, or default. */
    start: number;
    /** Whether player controls are enabled. */
    controls: boolean;
    /** Whether playback starts automatically. */
    autoplay: boolean;
    /** Whether playback repeats. */
    loop: boolean;
    /** Whether playback starts muted. */
    muted: boolean;
    /** Preload behavior for the audio player. */
    preload: AudioPreload;
}

/**
 * Validates an audio source and its playback options and resolves the values to store.
 * Returns `null` when the source is empty or rejected, or any playback option is invalid.
 *
 * @param {Partial<InsertAudioPayload>} input - Payload fields.
 * @param {boolean} allowBase64 - Whether `data:audio/*;base64` sources are accepted.
 * @param {AudioPreload} [defaultPreload] - Preload used when the payload has none.
 * @returns {ResolvedAudioSource | null} The values to store, or null when the source or an option is rejected.
 * @hidden
 */
export function resolveAudioSource(
    input: Partial<InsertAudioPayload>, allowBase64: boolean, defaultPreload: AudioPreload = AUDIO_PLAYBACK_DEFAULTS.preload
): ResolvedAudioSource | null {
    const rawSrc: string = typeof input.src === 'string' ? input.src.trim() : '';
    if (rawSrc === '') {
        return null;
    }
    const { src, start: fragmentStart } = stripStartFragment(rawSrc);
    if (!isAllowedAudioSrc(src, allowBase64)) {
        return null;
    }
    const checked: { values: Record<string, unknown>; rejected: string[] } | null = validateAudioPlaybackOptions({
        controls: input.controls, autoplay: input.autoplay, loop: input.loop, muted: input.muted,
        preload: input.preload, start: input.start
    });
    if (!checked || checked.rejected.length > 0) {
        return null;
    }
    const values: Record<string, unknown> = checked.values;
    return {
        src,
        start: typeof values['start'] === 'number' ? values['start'] as number : (fragmentStart ?? AUDIO_PLAYBACK_DEFAULTS.start),
        controls: typeof values['controls'] === 'boolean' ? values['controls'] as boolean : AUDIO_PLAYBACK_DEFAULTS.controls,
        autoplay: values['autoplay'] === true,
        loop: values['loop'] === true,
        muted: values['muted'] === true,
        preload: (values['preload'] as AudioPreload | undefined) ?? defaultPreload
    };
}
