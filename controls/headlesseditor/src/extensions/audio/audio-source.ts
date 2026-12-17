import type { AudioPreload, AudioSaveFormatType } from './types';

/**
 * Resolved playback options of an audio node.
 *
 * @hidden
 */
export interface AudioPlaybackState {
    /** Whether player controls are enabled. */
    controls: boolean;
    /** Whether playback starts automatically. */
    autoplay: boolean;
    /** Whether playback repeats. */
    loop: boolean;
    /** Whether playback starts muted. */
    muted: boolean;
    /** Player preload behavior. */
    preload: AudioPreload;
    /** Playback start time in seconds. */
    start: number;
}

/**
 * Result of {@link stripStartFragment}.
 *
 * @hidden
 */
export interface StrippedAudioSrc {
    /** Source URL without a trailing `#t=` media fragment. */
    src: string;
    /** Start time parsed from the fragment, or `null` when the source has none. */
    start: number | null;
}

/**
 * Result of {@link validateAudioPlaybackOptions}.
 *
 * @hidden
 */
export interface AudioPlaybackValidation {
    /** Validated playback option values, with `null` values replaced by their defaults. */
    values: Record<string, unknown>;
    /** Names of options that failed validation. */
    rejected: string[];
}

/**
 * Playback values used when a node does not carry one.
 *
 * @hidden
 */
export const AUDIO_PLAYBACK_DEFAULTS: AudioPlaybackState = {
    controls: true, autoplay: false, loop: false, muted: false, preload: 'metadata', start: 0
};

/**
 * Accepted `preload` values.
 *
 * @hidden
 */
export const AUDIO_PRELOAD_VALUES: readonly string[] = ['none', 'metadata', 'auto'];

const BOOLEAN_FLAGS: readonly string[] = ['controls', 'autoplay', 'loop', 'muted'];
const DATA_AUDIO: RegExp = /^data:audio\/[a-z0-9.+-]+;base64,/i;
const START_FRAGMENT: RegExp = /#t=(\d+)$/;

/**
 * Resolves the format a local audio file is stored in. `base64` needs both `saveFormat: 'base64'` and
 * `allowBase64`; every other combination (including an unknown value) is `blob`.
 *
 * @param {*} saveFormat - Configured format; values other than `base64` resolve to `blob`.
 * @param {boolean} allowBase64 - Whether base64 sources are allowed.
 * @returns {AudioSaveFormatType} The effective save format.
 * @hidden
 */
export function resolveAudioSaveFormat(saveFormat: unknown, allowBase64: boolean): AudioSaveFormatType {
    return allowBase64 && saveFormat === 'base64' ? 'base64' : 'blob';
}

/**
 * Whether a URL may be used as an audio source. http, https, blob and scheme-less relative paths are
 * always allowed; `data:audio/*;base64` only when `allowBase64` is true. Everything else is rejected.
 *
 * @param {string} value - URL text.
 * @param {boolean} allowBase64 - Whether base64 data URLs are accepted.
 * @returns {boolean} True when the URL may be used.
 * @hidden
 */
export function isAllowedAudioSrc(value: string, allowBase64: boolean): boolean {
    // Browsers ignore whitespace and control characters inside a scheme, so strip them before checking.
    // eslint-disable-next-line no-control-regex
    const text: string = String(value).replace(/[\u0000-\u0020]/g, '');
    if (!text) {
        return false;
    }
    const scheme: RegExpMatchArray | null = text.match(/^([a-z][a-z0-9+.-]*):/i);
    if (!scheme) {
        return !text.startsWith('//');
    }
    const name: string = scheme[1].toLowerCase();
    if (name === 'data') {
        return allowBase64 && DATA_AUDIO.test(text);
    }
    return name === 'http' || name === 'https' || name === 'blob';
}

/**
 * Resolves the MIME type of an audio URL from its extension. Returns an empty string for unknown
 * sources (blob and data URLs) so the browser detects the type itself.
 *
 * @param {string} src - Audio URL.
 * @returns {string} MIME type or an empty string.
 * @hidden
 */
export function guessAudioMimeType(src: string): string {
    const path: string = src.split(/[?#]/)[0].toLowerCase();
    const types: Array<[string, string]> = [
        ['.mp3', 'audio/mpeg'], ['.wav', 'audio/wav'], ['.ogg', 'audio/ogg'], ['.oga', 'audio/ogg'],
        ['.m4a', 'audio/mp4'], ['.aac', 'audio/aac'], ['.flac', 'audio/flac'], ['.weba', 'audio/webm']
    ];
    for (const [extension, type] of types) {
        if (path.endsWith(extension)) {
            return type;
        }
    }
    return '';
}

/**
 * Appends `#t=<start>` to a non-data source when the start time is above zero. Data URLs are returned unchanged.
 *
 * @param {string} src - Audio URL without a start fragment.
 * @param {number} start - Start time in seconds.
 * @returns {string} The source URL with the start-time fragment when applicable.
 * @hidden
 */
export function withStartFragment(src: string, start: number): string {
    return start > 0 && !src.startsWith('data:') ? `${src}#t=${start}` : src;
}

/**
 * Splits a trailing `#t=<seconds>` fragment from a source URL.
 *
 * @param {string} src - Audio URL.
 * @returns {StrippedAudioSrc} URL without the fragment, and the start time if there was one.
 * @hidden
 */
export function stripStartFragment(src: string): StrippedAudioSrc {
    const match: RegExpMatchArray | null = src.match(START_FRAGMENT);
    return match ? { src: src.slice(0, match.index), start: Number(match[1]) } : { src, start: null };
}

/**
 * Reads the playback options of a node, falling back to the defaults.
 *
 * @param {Record<string, *>} attrs - Node attribute values.
 * @returns {AudioPlaybackState} Resolved options.
 * @hidden
 */
export function resolveAudioPlaybackState(attrs: Record<string, unknown>): AudioPlaybackState {
    const flag: (name: string, fallback: boolean) => boolean =
        (name: string, fallback: boolean): boolean => typeof attrs[name as string] === 'boolean' ? attrs[name as string] as boolean : fallback;
    const preload: unknown = attrs['preload'];
    const start: unknown = attrs['start'];
    return {
        controls: flag('controls', AUDIO_PLAYBACK_DEFAULTS.controls),
        autoplay: flag('autoplay', AUDIO_PLAYBACK_DEFAULTS.autoplay),
        loop: flag('loop', AUDIO_PLAYBACK_DEFAULTS.loop),
        muted: flag('muted', AUDIO_PLAYBACK_DEFAULTS.muted),
        preload: AUDIO_PRELOAD_VALUES.indexOf(String(preload)) !== -1 ? preload as AudioPreload : AUDIO_PLAYBACK_DEFAULTS.preload,
        start: typeof start === 'number' && isFinite(start) && start > 0 ? start : 0
    };
}

/**
 * Validates playback input. `null` resets a value to its default.
 *
 * @param {*} input - Playback option values to validate.
 * @returns {AudioPlaybackValidation | null} Accepted values and rejected keys, or null when the input is not an object.
 * @hidden
 */
export function validateAudioPlaybackOptions(input: unknown): AudioPlaybackValidation | null {
    if (!input || typeof input !== 'object') {
        return null;
    }
    const values: Record<string, unknown> = {};
    const rejected: string[] = [];
    const source: Record<string, unknown> = input as Record<string, unknown>;
    for (const key of Object.keys(source)) {
        const value: unknown = source[key as string];
        if (value === undefined) {
            continue;
        }
        const defaultValue: unknown = AUDIO_PLAYBACK_DEFAULTS[key as keyof AudioPlaybackState];
        if (value === null && defaultValue !== undefined) {
            values[key as string] = defaultValue;
        } else if (BOOLEAN_FLAGS.indexOf(key) !== -1 && typeof value === 'boolean') {
            values[key as string] = value;
        } else if (key === 'preload' && AUDIO_PRELOAD_VALUES.indexOf(String(value)) !== -1) {
            values[key as string] = value;
        } else if (key === 'start' && typeof value === 'number' && isFinite(value) && value >= 0) {
            values[key as string] = value;
        } else {
            rejected.push(key);
        }
    }
    return { values, rejected };
}
