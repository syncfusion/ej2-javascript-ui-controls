/**
 * Video source knowledge: URL detection, `src` validation, embed URLs and source-specific playback options.
 * The commands, `parseDOM`, `toDOM`, the NodeView and the demo dialogs all use this module.
 *
 * `src` always holds the URL the user supplied. The embed URL is derived when rendering.
 *
 * @hidden
 */

/** Source types that can be inserted by default. Vimeo and Twitch still render but are not offered. */
export const DEFAULT_VIDEO_SOURCE_TYPES: readonly string[] = ['html5', 'youtube'];

/** Playback flags stored as node attributes. */
export const VIDEO_PLAYBACK_FLAGS: readonly string[] = ['controls', 'autoplay', 'loop', 'muted'];

/** Default values for every playback attribute, including YouTube start time. */
export const VIDEO_PLAYBACK_DEFAULTS: Readonly<VideoPlaybackState> = {
    controls: true,
    autoplay: false,
    loop: false,
    muted: false,
    start: 0
};

/** Player options resolved for one video. `start` is in seconds (YouTube only). */
export interface VideoPlaybackState {
    controls: boolean;
    autoplay: boolean;
    loop: boolean;
    muted: boolean;
    start: number;
}

/** A player option offered for a source type.
 *
 * @hidden
 */
export interface VideoPlaybackOption {
    /** Stable key. */
    key: string;
    /** Label shown in the UI. */
    label: string;
    /** `flag` is a checkbox, `number` a numeric field. */
    type: 'flag' | 'number';
    /** Value used when nothing is stored. */
    default: boolean | number;
}

/** Result of analysing a user supplied URL.
 *
 * @hidden
 */
export interface ParsedVideoUrl {
    sourceType: string;
    /** Embedded video id; empty for `html5`. Never persisted separately. */
    embedId: string;
    /** Options carried by the URL itself (for example `t=30` or `autoplay=1`). */
    options: Partial<VideoPlaybackState>;
}

const FLAG_OPTIONS: VideoPlaybackOption[] = [
    { key: 'controls', label: 'Show controls', type: 'flag', default: true },
    { key: 'autoplay', label: 'Autoplay', type: 'flag', default: false },
    { key: 'loop', label: 'Loop', type: 'flag', default: false },
    { key: 'muted', label: 'Muted', type: 'flag', default: false }
];

const START_OPTION: VideoPlaybackOption = { key: 'start', label: 'Start at (seconds)', type: 'number', default: 0 };

/**
 * The curated option list for a source type. It drives rendering and the options UI.
 *
 * @param {string} sourceType - Source type.
 * @returns {VideoPlaybackOption[]} Options for the source type; empty for an unknown type.
 */
export function getVideoPlaybackOptions(sourceType: string): VideoPlaybackOption[] {
    switch (sourceType) {
    case 'html5':
        return FLAG_OPTIONS.slice();
    case 'youtube':
        return FLAG_OPTIONS.concat([START_OPTION]);
    case 'vimeo':
        return FLAG_OPTIONS.slice();
    case 'twitch':
        return FLAG_OPTIONS.filter((option: VideoPlaybackOption): boolean =>
            option.key === 'autoplay' || option.key === 'muted');
    default:
        return [];
    }
}

// ── URL helpers ─────────────────────────────────────────────────────────────

const YOUTUBE_HOSTS: readonly string[] = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be', 'youtube-nocookie.com', 'www.youtube-nocookie.com'];
const VIMEO_HOSTS: readonly string[] = ['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'];
const TWITCH_HOSTS: readonly string[] = ['twitch.tv', 'www.twitch.tv', 'player.twitch.tv', 'clips.twitch.tv'];
const YOUTUBE_ID: RegExp = /^[\w-]{11}$/;

/**
 * Removes whitespace and control characters. Browsers ignore them inside a URL scheme, so
 * `java\nscript:` must be treated as `javascript:`.
 *
 * @param {string} value - Raw URL text.
 * @returns {string} Compact URL text.
 */
function compact(value: string): string {
    // eslint-disable-next-line no-control-regex
    return value.replace(/[\u0000-\u0020\u007f-\u009f]/g, '');
}

/**
 * The canonical watch URL stored in `src` for an embedded video.
 *
 * @param {string} sourceType - 'youtube', 'vimeo' or 'twitch'.
 * @param {string} embedId - Embedded video id.
 * @returns {string} Watch URL.
 */
export function canonicalWatchUrl(sourceType: string, embedId: string): string {
    if (sourceType === 'youtube') {
        return `https://www.youtube.com/watch?v=${embedId}`;
    }
    if (sourceType === 'vimeo') {
        return `https://vimeo.com/${embedId}`;
    }
    return `https://www.twitch.tv/videos/${embedId}`;
}

/**
 * Parses an absolute http(s) URL. A bare host such as `youtu.be/ID` is accepted as https.
 *
 * @param {string} value - URL text.
 * @returns {URL | null} The URL, or null when it is not an absolute http(s) URL.
 */
function toWebUrl(value: string): URL | null {
    const text: string = compact(value);
    if (!text) {
        return null;
    }
    const candidate: string = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
    try {
        const url: URL = new URL(candidate);
        return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
    } catch {
        return null;
    }
}

/**
 * Whether a URL is safe to use as the source of an HTML5 video.
 * Allowed: http, https, blob and scheme-less relative paths. Everything else (javascript:, data:,
 * vbscript:, file:, ...) is rejected.
 *
 * @param {string} value - URL text.
 * @returns {boolean} True when the URL may be used as a video source.
 */
function isAllowedHtml5Src(value: string): boolean {
    const text: string = compact(value);
    if (!text) {
        return false;
    }
    const scheme: RegExpMatchArray | null = text.match(/^([a-z][a-z0-9+.-]*):/i);
    if (scheme) {
        const name: string = scheme[1].toLowerCase();
        return name === 'http' || name === 'https' || name === 'blob';
    }
    return !text.startsWith('//');
}

/**
 * Converts a YouTube `t` / `start` value (`90`, `90s`, `1m30s`) to seconds.
 *
 * @param {string | null} value - Raw value.
 * @returns {number} Seconds, or 0 when it cannot be read.
 */
function parseStartSeconds(value: string | null): number {
    if (!value) {
        return 0;
    }
    if (/^\d+$/.test(value)) {
        return parseInt(value, 10);
    }
    // `1h2m3s`: read number-unit pairs left to right. Units must appear in order (h, m, s) and at most once.
    const unitSeconds: Record<string, number> = { h: 3600, m: 60, s: 1 };
    const order: string = 'hms';
    let total: number = 0;
    let digits: string = '';
    let lastUnit: number = -1;
    for (const char of value.toLowerCase()) {
        if (char >= '0' && char <= '9') {
            digits += char;
        } else {
            const unit: number = order.indexOf(char);
            if (digits === '' || unit === -1 || unit <= lastUnit) {
                return 0;
            }
            total += parseInt(digits, 10) * unitSeconds[order.charAt(unit)];
            digits = '';
            lastUnit = unit;
        }
    }
    return digits === '' ? total : 0;
}

/**
 * Reads the options carried by an embed or watch URL.
 *
 * @param {string} sourceType - Source type.
 * @param {URLSearchParams} query - URL query.
 * @returns {Partial<VideoPlaybackState>} Options present in the URL.
 */
function readQueryOptions(sourceType: string, query: URLSearchParams): Partial<VideoPlaybackState> {
    const options: Partial<VideoPlaybackState> = {};
    const on: (name: string) => boolean = (name: string): boolean => query.get(name) === '1' || query.get(name) === 'true';
    if (query.has('autoplay')) {
        options.autoplay = on('autoplay');
    }
    if (query.has('loop')) {
        options.loop = on('loop');
    }
    if (sourceType === 'youtube') {
        if (query.has('mute')) {
            options.muted = on('mute');
        }
        if (query.has('controls')) {
            options.controls = on('controls');
        }
        const start: number = parseStartSeconds(query.get('start') ?? query.get('t'));
        if (start > 0) {
            options.start = start;
        }
    } else {
        if (query.has('muted')) {
            options.muted = on('muted');
        }
        if (query.has('controls')) {
            options.controls = on('controls');
        }
    }
    return options;
}

/**
 * Detects the source type and embedded video id of a user supplied URL.
 *
 * @param {string} url - URL text (a watch URL, an embed URL, a direct file URL or a blob URL).
 * @returns {ParsedVideoUrl | null} The source information, or null when the URL is not acceptable.
 */
export function parseVideoUrl(url: string): ParsedVideoUrl | null {
    const web: URL | null = toWebUrl(url);
    if (web) {
        const host: string = web.hostname.toLowerCase();
        const path: string = web.pathname;
        if (YOUTUBE_HOSTS.indexOf(host) !== -1) {
            const match: RegExpMatchArray | null = host === 'youtu.be'
                ? path.match(/^\/([\w-]+)/)
                : path.match(/^\/(?:embed|shorts|live|v)\/([\w-]+)/);
            const id: string | null = match ? match[1] : (host === 'youtu.be' ? null : web.searchParams.get('v'));
            return id && YOUTUBE_ID.test(id)
                ? { sourceType: 'youtube', embedId: id, options: readQueryOptions('youtube', web.searchParams) }
                : null;
        }
        if (VIMEO_HOSTS.indexOf(host) !== -1) {
            const match: RegExpMatchArray | null = path.match(/^\/(?:video\/)?(\d+)/);
            return match ? { sourceType: 'vimeo', embedId: match[1], options: readQueryOptions('vimeo', web.searchParams) } : null;
        }
        if (TWITCH_HOSTS.indexOf(host) !== -1) {
            const match: RegExpMatchArray | null = path.match(/^\/videos\/(\d+)/);
            const id: string | null = match ? match[1] : web.searchParams.get('video');
            return id && /^v?\d+$/.test(id)
                ? { sourceType: 'twitch', embedId: id.replace(/^v/, ''), options: readQueryOptions('twitch', web.searchParams) }
                : null;
        }
    }
    return isAllowedHtml5Src(url) ? { sourceType: 'html5', embedId: '', options: {} } : null;
}

/**
 * Validates `src` against the scheme and host allowlist.
 *
 * @param {string} url - The `src` value.
 * @param {string} sourceType - The source type the video claims.
 * @returns {boolean} True when `src` may be stored and rendered.
 */
export function isAllowedVideoSrc(url: string, sourceType: string): boolean {
    if (typeof url !== 'string' || url === '') {
        return false;
    }
    if (sourceType === 'html5') {
        return isAllowedHtml5Src(url);
    }
    const parsed: ParsedVideoUrl | null = parseVideoUrl(url);
    return !!parsed && parsed.sourceType === sourceType;
}

// ── Options and embed URL ───────────────────────────────────────────────────

/**
 * Interprets a value as a boolean flag (`true`, `1`, `"1"`, `"true"`).
 *
 * @param {unknown} value - Raw value.
 * @returns {boolean} Whether the flag is on.
 */
export function parsePlaybackFlag(value: unknown): boolean {
    if (typeof value === 'string') {
        return value === '1' || value.toLowerCase() === 'true';
    }
    return value === true || value === 1;
}

/**
 * Resolves the player options of a video from its direct node attributes.
 *
 * @param {Record<string, unknown>} attrs - Node attributes.
 * @returns {VideoPlaybackState} The resolved options.
 */
export function resolveVideoPlaybackState(attrs: Record<string, unknown>): VideoPlaybackState {
    const state: VideoPlaybackState = Object.assign({}, VIDEO_PLAYBACK_DEFAULTS);
    for (const flag of VIDEO_PLAYBACK_FLAGS) {
        const value: unknown = attrs[flag as string];
        if (typeof value === 'boolean') {
            (state as unknown as Record<string, boolean>)[flag as string] = value;
        }
    }
    const start: unknown = attrs['start'];
    if (typeof start === 'number' && isFinite(start) && start >= 0) {
        state.start = Math.floor(start);
    }
    return state;
}

/**
 * Builds the embed URL for rendering. Only options that differ from the player default are added.
 *
 * @param {string} sourceType - Source type.
 * @param {string} embedId - Embedded video id derived from the source URL.
 * @param {VideoPlaybackState} state - Resolved player options.
 * @returns {string} The embed URL, or an empty string for an unknown source type or a missing id.
 *
 * @hidden
 */
export function buildEmbedUrl(sourceType: string, embedId: string, state: VideoPlaybackState): string {
    if (!embedId) {
        return '';
    }
    const query: URLSearchParams = new URLSearchParams();
    let base: string;
    if (sourceType === 'youtube') {
        base = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(embedId)}`;
        if (state.autoplay) {
            query.set('autoplay', '1');
        }
        if (state.muted) {
            query.set('mute', '1');
        }
        if (state.loop) {
            // YouTube only loops a single video when it is also given as the playlist.
            query.set('loop', '1');
            query.set('playlist', embedId);
        }
        if (!state.controls) {
            query.set('controls', '0');
        }
        if (state.start > 0) {
            query.set('start', String(state.start));
        }
    } else if (sourceType === 'vimeo') {
        base = `https://player.vimeo.com/video/${encodeURIComponent(embedId)}`;
        if (state.autoplay) {
            query.set('autoplay', '1');
        }
        if (state.muted) {
            query.set('muted', '1');
        }
        if (state.loop) {
            query.set('loop', '1');
        }
        if (!state.controls) {
            query.set('controls', '0');
        }
    } else if (sourceType === 'twitch') {
        base = 'https://player.twitch.tv/';
        query.set('video', embedId);
        query.set('parent', window.location.hostname);
        // Twitch plays automatically unless told otherwise, so the off state is sent explicitly.
        query.set('autoplay', state.autoplay ? 'true' : 'false');
        if (state.muted) {
            query.set('muted', 'true');
        }
    } else {
        return '';
    }
    const text: string = query.toString();
    return text ? `${base}?${text}` : base;
}

/** Result of reading option input from the UI or an API call.
 *
 * @hidden
 */
export interface VideoPlaybackInputResult {
    /** Recognised options. A `null` value means "reset to the default". */
    values: Record<string, boolean | number | null>;
    /** Keys that are not options of this source type. */
    rejected: string[];
}

/**
 * Reads option input (`{ autoplay: 1, start: 30 }`) against a source type's catalog.
 *
 * @param {unknown} input - Candidate object.
 * @param {string} sourceType - Source type.
 * @returns {VideoPlaybackInputResult | null} The recognised and rejected keys, or null when the input is not a flat object.
 *
 * @hidden
 */
export function validateVideoPlaybackOptions(input: unknown, sourceType: string): VideoPlaybackInputResult | null {
    if (input === null || typeof input !== 'object' || Array.isArray(input)) {
        return null;
    }
    const catalog: VideoPlaybackOption[] = getVideoPlaybackOptions(sourceType);
    const source: Record<string, unknown> = input as Record<string, unknown>;
    const result: VideoPlaybackInputResult = { values: {}, rejected: [] };
    for (const key of Object.keys(source)) {
        const option: VideoPlaybackOption | undefined =
            catalog.filter((item: VideoPlaybackOption): boolean => item.key === key)[0];
        const value: unknown = source[key as string];
        if (!option) {
            result.rejected.push(key);
        } else if (value === null) {
            result.values[key as string] = null;
        } else if (option.type === 'flag' && (typeof value === 'boolean' || typeof value === 'number' || typeof value === 'string')) {
            result.values[key as string] = parsePlaybackFlag(value);
        } else if (option.type === 'number' && typeof value === 'number' && isFinite(value) && value >= 0) {
            result.values[key as string] = Math.floor(value);
        } else {
            result.rejected.push(key);
        }
    }
    return result;
}

// ── Custom attributes ───────────────────────────────────────────────────────

const CUSTOM_ATTRIBUTE: RegExp = /^(?:data-|aria-)[a-z0-9_.:-]+$/i;
const RESERVED_DATA_ATTRIBUTES: readonly string[] = [
    'data-source-type'
];

/**
 * Filters custom attributes to `data-*`, `aria-*` and `class`. The `data-source-type` attribute is reserved.
 *
 * @param {unknown} input - Object, or JSON text of an object.
 * @returns {Record<string, string>} The accepted attributes.
 *
 * @hidden
 */
export function sanitizeCustomAttributes(input: unknown): Record<string, string> {
    let source: unknown = input;
    if (typeof input === 'string') {
        if (input === '') {
            return {};
        }
        try {
            source = JSON.parse(input);
        } catch {
            return {};
        }
    }
    const accepted: Record<string, string> = {};
    if (source === null || typeof source !== 'object' || Array.isArray(source)) {
        return accepted;
    }
    const bag: Record<string, unknown> = source as Record<string, unknown>;
    for (const name of Object.keys(bag)) {
        const value: unknown = bag[name as string];
        if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
            continue;
        }
        const key: string = name.toLowerCase();
        if (key === 'class' || (CUSTOM_ATTRIBUTE.test(key) && RESERVED_DATA_ATTRIBUTES.indexOf(key) === -1)) {
            Object.defineProperty(accepted, key, { value: String(value), enumerable: true, writable: true, configurable: true });
        }
    }
    return accepted;
}

/**
 * Filters custom attributes (see `sanitizeCustomAttributes`) and returns them as the JSON text stored in the
 * `attributes` node attribute.
 *
 * @param {unknown} input - Object, or JSON text of an object.
 * @returns {string} JSON text, or an empty string when nothing is accepted.
 *
 * @hidden
 */
export function stringifyCustomAttributes(input: unknown): string {
    const accepted: Record<string, string> = sanitizeCustomAttributes(input);
    return Object.keys(accepted).length > 0 ? JSON.stringify(accepted) : '';
}
