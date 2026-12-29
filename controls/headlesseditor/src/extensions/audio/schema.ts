/**
 * Schema definitions and HTML parsing of the Audio Extension.
 *
 * @hidden
 */

import type { AttributeDefinition } from '../../core/schema/types/attribute-definition';
import { isAllowedAudioSrc, stripStartFragment, resolveAudioPlaybackState, AUDIO_PRELOAD_VALUES } from './audio-source';

/**
 * Constructs the attribute definitions of the block (`audio`) or inline (`audioInline`) node.
 * The inline node's `display` defaults to `inline`.
 *
 * @param {boolean} [inline] - Whether the attributes are for the inline node.
 * @returns {AttributeDefinition[]} Audio node attribute definitions.
 */
export function makeAudioAttrs(inline: boolean = false): AttributeDefinition[] {
    return [
        { name: 'src', type: 'string', default: '' },
        { name: 'title', type: 'string', default: '' },
        { name: 'start', type: 'number', default: 0 },
        { name: 'display', type: 'string', default: inline ? 'inline' : 'block' },
        { name: 'align', type: 'string', default: 'none' },
        { name: 'wrap', type: 'string', default: 'none' },
        { name: 'caption', type: 'boolean', default: false },
        { name: 'controls', type: 'boolean', default: true },
        { name: 'autoplay', type: 'boolean', default: false },
        { name: 'loop', type: 'boolean', default: false },
        { name: 'muted', type: 'boolean', default: false },
        { name: 'preload', type: 'string', default: 'metadata' }
    ];
}

/**
 * Reads one layout value (`align` or `wrap`) from the `e-audio-align-*` / `e-audio-wrap-*` classes.
 *
 * @param {string} classes - The `class` attribute text.
 * @param {string} kind - 'align' or 'wrap'.
 * @param {string[]} values - Accepted values.
 * @param {string} fallback - Result when no class matches.
 * @returns {string} The matching value, or the fallback.
 */
function readLayoutClass(classes: string, kind: 'align' | 'wrap', values: readonly string[], fallback: string): string {
    for (const value of values) {
        if (classes.indexOf(`e-audio-${kind}-${value}`) !== -1) {
            return value;
        }
    }
    return fallback;
}

const ALIGN_VALUES: readonly string[] = ['left', 'center', 'right'];
const WRAP_VALUES: readonly string[] = ['left', 'right'];

/**
 * Extracts node attributes from an `<audio>` element.
 *
 * @param {HTMLAudioElement} element - Audio element.
 * @param {boolean} allowBase64 - Whether `data:audio/*;base64` sources are accepted.
 * @returns {Record<string, *> | boolean} Parsed attributes, or `false` when the source is not acceptable.
 */
export function parseAudioAttributes(element: HTMLAudioElement, allowBase64: boolean): Record<string, unknown> | false {
    let rawSrc: string = element.getAttribute('src') ?? '';
    if (!rawSrc) {
        const firstSource: HTMLSourceElement | null = element.querySelector('source');
        rawSrc = firstSource ? (firstSource.getAttribute('src') ?? '') : '';
    }
    const { src, start } = stripStartFragment(rawSrc);
    if (src !== '' && !isAllowedAudioSrc(src, allowBase64)) {
        return false;
    }
    const classes: string = element.getAttribute('class') ?? '';
    const preload: string = element.getAttribute('preload') ?? '';
    return {
        src,
        title: element.getAttribute('title') ?? '',
        start: start ?? 0,
        display: 'inline',
        align: readLayoutClass(classes, 'align', ALIGN_VALUES, 'none'),
        wrap: readLayoutClass(classes, 'wrap', WRAP_VALUES, 'none'),
        controls: element.hasAttribute('controls'),
        autoplay: element.hasAttribute('autoplay'),
        loop: element.hasAttribute('loop'),
        muted: element.hasAttribute('muted'),
        preload: AUDIO_PRELOAD_VALUES.indexOf(preload) !== -1 ? preload : resolveAudioPlaybackState({}).preload
    };
}

/**
 * Parses a block audio container (`figure`). Layout classes on the container win over the ones on the media.
 *
 * @param {HTMLElement} container - The `figure` element.
 * @param {boolean} allowBase64 - Whether `data:audio/*;base64` sources are accepted.
 * @returns {Record<string, *> | boolean} Parsed attributes, or `false` when the figure does not hold exactly one acceptable audio.
 */
export function parseBlockAudioAttributes(container: HTMLElement, allowBase64: boolean): Record<string, unknown> | false {
    const audios: NodeListOf<HTMLAudioElement> = container.querySelectorAll('audio');
    if (audios.length !== 1) {
        return false;
    }
    const parsed: Record<string, unknown> | false = parseAudioAttributes(audios[0], allowBase64);
    if (!parsed) {
        return false;
    }
    const classes: string = container.getAttribute('class') ?? '';
    return Object.assign({}, parsed, {
        display: 'block',
        align: readLayoutClass(classes, 'align', ALIGN_VALUES, parsed['align'] as string),
        wrap: readLayoutClass(classes, 'wrap', WRAP_VALUES, parsed['wrap'] as string)
    });
}
