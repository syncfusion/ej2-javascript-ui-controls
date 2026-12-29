/**
 * Schema definitions for the Video Extension.
 *
 * Defines the video and videoInline node types and their attributes.
 *
 * @hidden
 */

import type { AttributeDefinition } from '../../core/schema/types/attribute-definition';
import { indentAttribute } from '../common/indent-attributes';
import { readElementDimension } from '../../core/utils/css-declarations';
import type { VideoAlign, VideoWrap } from './types';
import {
    parseVideoUrl, isAllowedVideoSrc, stringifyCustomAttributes, canonicalWatchUrl, VIDEO_PLAYBACK_DEFAULTS
} from './video-source';
import type { ParsedVideoUrl } from './video-source';

/**
 * Constructs the attribute definitions of the block (`video`) or inline (`videoInline`) node.
 * The inline node has no `indent`, and its `display` defaults to `inline`.
 *
 * @param {boolean} [inline] - Whether the attributes are for the inline node.
 * @returns {AttributeDefinition[]} Video node attribute definitions.
 */
export function makeVideoAttrs(inline: boolean = false): AttributeDefinition[] {
    const attrs: AttributeDefinition[] = [
        { name: 'src', type: 'string', default: '' },
        { name: 'sourceType', type: 'string', default: 'html5' },
        { name: 'start', type: 'number', default: 0 },
        { name: 'title', type: 'string', default: '' },
        { name: 'width', type: 'number', default: null },
        { name: 'height', type: 'number', default: null },
        { name: 'display', type: 'string', default: inline ? 'inline' : 'block' },
        { name: 'align', type: 'string', default: 'none' },
        { name: 'wrap', type: 'string', default: 'none' },
        { name: 'caption', type: 'boolean', default: false },
        { name: 'controls', type: 'boolean', default: true },
        { name: 'autoplay', type: 'boolean', default: false },
        { name: 'loop', type: 'boolean', default: false },
        { name: 'muted', type: 'boolean', default: false },
        { name: 'attributes', type: 'string', default: '' }
    ];
    if (!inline) {
        attrs.push(indentAttribute);
    }
    return attrs;
}

/**
 * Custom attributes of a rendered media element (`data-*`, `aria-*`, `class`) as stored JSON. The
 * extension's own classes and `data-source-type` / `data-id` attributes are not custom.
 *
 * @param {Element} element - Media element.
 * @returns {string} JSON text, or an empty string when there are none.
 */
function readCustomAttributes(element: Element): string {
    const found: Record<string, string> = {};
    for (let i: number = 0; i < element.attributes.length; i++) {
        const attribute: Attr = element.attributes[parseInt(i.toString(), 10)];
        const name: string = attribute.name;
        if (name !== 'data-id' && name !== 'data-source-type' &&
            (name === 'class' || name.indexOf('data-') === 0 || name.indexOf('aria-') === 0)) {
            found[name as string] = attribute.value;
        }
    }
    if (found['class'] !== undefined) {
        const rest: string = found['class'].split(/\s+/).filter((name: string): boolean =>
            name !== '' && name.indexOf('e-video-') !== 0 && name !== 'ProseMirror-selectednode').join(' ');
        if (rest) {
            found['class'] = rest;
        } else {
            delete found['class'];
        }
    }
    return stringifyCustomAttributes(found);
}

/**
 * Reads one layout value (`align` or `wrap`) from the `e-video-align-*` / `e-video-wrap-*` classes.
 *
 * @param {string} classes - The `class` attribute text.
 * @param {string} kind - 'align' or 'wrap'.
 * @param {string[]} values - Accepted values, checked in order.
 * @param {string} fallback - Result when no class matches.
 * @returns {string} The matching value, or the fallback.
 */
function readLayoutClass(classes: string, kind: 'align' | 'wrap', values: readonly string[], fallback: string): string {
    for (const value of values) {
        if (classes.indexOf(`e-video-${kind}-${value}`) !== -1) {
            return value;
        }
    }
    return fallback;
}

const ALIGN_VALUES: readonly string[] = ['left', 'center', 'right'];
const WRAP_VALUES: readonly string[] = ['left', 'right'];

/**
 * Shared attribute extraction for video/iframe elements.
 *
 * The source type and embed id are derived from the element's own URL, not from `data-*` attributes, so a
 * forged attribute cannot change what is embedded. Returns false for a source that fails validation
 * (the node is then not created).
 *
 * @param {HTMLVideoElement | HTMLIFrameElement} element Video or iframe element.
 * @returns {object | false} Parsed video attributes, or false when the source is not acceptable.
 */
export function parseVideoAttributes(element: HTMLVideoElement | HTMLIFrameElement): Record<string, unknown> | false {
    const classList: string = element.getAttribute('class') ?? '';
    const wrap: VideoWrap = readLayoutClass(classList, 'wrap', WRAP_VALUES, 'none') as VideoWrap;
    const align: VideoAlign = readLayoutClass(classList, 'align', ALIGN_VALUES, 'none') as VideoAlign;

    const common: Record<string, unknown> = {
        title: element.getAttribute('title') ?? '',
        width: readElementDimension(element, 'width'),
        height: readElementDimension(element, 'height'),
        display: 'inline',
        align,
        wrap,
        attributes: readCustomAttributes(element)
    };

    if (element.tagName === 'IFRAME') {
        const parsed: ParsedVideoUrl | null = parseVideoUrl(element.getAttribute('src') ?? '');
        if (!parsed || parsed.sourceType === 'html5') {
            return false;
        }
        const state: typeof VIDEO_PLAYBACK_DEFAULTS = Object.assign({}, VIDEO_PLAYBACK_DEFAULTS, parsed.options);
        return Object.assign({}, common, {
            src: canonicalWatchUrl(parsed.sourceType, parsed.embedId),
            sourceType: parsed.sourceType,
            start: state.start,
            controls: state.controls,
            autoplay: state.autoplay,
            loop: state.loop,
            muted: state.muted
        });
    }

    let src: string = element.getAttribute('src') ?? '';
    if (!src) {
        const firstSource: HTMLSourceElement | null = element.querySelector('source');
        src = firstSource ? (firstSource.getAttribute('src') ?? '') : '';
    }
    if (src !== '' && !isAllowedVideoSrc(src, 'html5')) {
        return false;
    }
    return Object.assign({}, common, {
        src,
        sourceType: 'html5',
        start: 0,
        controls: element.hasAttribute('controls'),
        autoplay: element.hasAttribute('autoplay'),
        loop: element.hasAttribute('loop'),
        muted: element.hasAttribute('muted')
    });
}

/**
 * Parses a block or inline video container (video or iframe inside) and preserves layout classes from it.
 *
 * @param {HTMLElement} container Container element (`figure` or `span`).
 * @returns {Record<string, unknown> | false} Parsed video attributes, or false when no acceptable media exists.
 */
export function parseBlockVideoAttributes(container: HTMLElement): Record<string, unknown> | false {
    const videos: NodeListOf<HTMLVideoElement> = container.querySelectorAll('video');
    const iframes: NodeListOf<HTMLIFrameElement> = container.querySelectorAll('iframe');

    let mediaElement: HTMLVideoElement | HTMLIFrameElement | null = null;
    if (videos.length === 1 && iframes.length === 0) {
        mediaElement = videos[0];
    } else if (iframes.length === 1 && videos.length === 0) {
        mediaElement = iframes[0];
    }

    if (!mediaElement) {
        return false;
    }

    const parsedAttrs: Record<string, unknown> | false = parseVideoAttributes(mediaElement);
    if (!parsedAttrs) {
        return false;
    }
    // Layout classes on the container win over the ones on the media element.
    const containerClasses: string = container.getAttribute('class') ?? '';
    const align: string = readLayoutClass(containerClasses, 'align', ALIGN_VALUES, parsedAttrs['align'] as string);
    const wrap: string = readLayoutClass(containerClasses, 'wrap', WRAP_VALUES, parsedAttrs['wrap'] as string);

    return Object.assign({}, parsedAttrs, { display: 'block', align, wrap });
}
