/**
 * Video Extension
 *
 * Provides schema definitions, commands, and DOM serialization for video nodes.
 *
 * @public
 */

import { defineExtension } from '../../core/extensions/define-extension';
import {
    NodeSelection, PMPlugin, PMEditorView, PMNode, PMNodeType, PMResolvedPos, PMSelection, PMTransaction, TextSelection
} from '../../pm/pm-guard';
import type { NodeDefinition } from '../../core/schema/types/node-definition';
import { NodeContent } from '../../core/schema/types/content-expression';
import type { Command } from '../../core/commands/types';
import type {
    ExtensionDefinition, NodeDOMDescriptor, DOMOutputDescriptor, ExtensionDOMSpecs, NodeViewConstructor, ExtensionScope
} from '../../core/extensions/types';
import {
    insertVideoCommand, removeVideoCommand, updateVideoCommand,
    setVideoDimensionCommand, setVideoAlignCommand, setVideoWrapCommand,
    setVideoDisplayCommand, updateVideoPlaybackOptionsCommand, toggleVideoCaptionCommand
} from './commands/index';
import { makeVideoAttrs, parseVideoAttributes, parseBlockVideoAttributes } from './schema';
import type { VideoOptions, VideoResizeOptions, VideoUIContribution, VideoUINodeViewFactory } from './types';
import { ResizableNodeView } from '../../core/nodeviews/resizable-node-view';
import { getUploadIdAtPosition, IMAGE_UPLOAD_ASSOCIATED } from '../image/plugins/image-upload-plugin';
import type { UploadState } from '../../core/services/upload-state-registry';
import type { ResizableNodeViewOptions } from '../../core/nodeviews/resizable-node-view.types';
import { RESIZE_START, RESIZING, RESIZE_STOP } from '../../core/events/event-names';
import type { ResizeStartEventArgs, ResizingEventArgs, ResizeStopEventArgs } from '../../core/events/public-events/user-events';
import { mergeIndentStyle } from '../common/indent-attributes';
import {
    buildEmbedUrl, resolveVideoPlaybackState, sanitizeCustomAttributes, parseVideoUrl, isAllowedVideoSrc, DEFAULT_VIDEO_SOURCE_TYPES
} from './video-source';
import type { VideoPlaybackState, ParsedVideoUrl } from './video-source';

type VideoEditorSurface = {
    config: { readOnly?: boolean };
    commands: { setVideoDimension: (payload: { width: number; height: number }) => boolean };
    eventBus: {
        publish<T>(event: { type: string; payload: T }): void;
        subscribe(type: string, handler: (event: { payload: unknown }) => void): { dispose(): void };
    };
    uploadStateRegistry?: {
        getState(uploadId: string): UploadState | undefined;
        subscribe(uploadId: string, listener: (state: UploadState) => void): () => void;
    };
};

/** Values accepted for the `preload` option and used when nothing valid is configured. */
const PRELOAD_VALUES: readonly string[] = ['none', 'metadata', 'auto'];

/**
 * The `preload` value to render, taken from the extension option.
 *
 * @param {VideoOptions | undefined} options - Extension options.
 * @returns {string} 'none', 'metadata' or 'auto'.
 */
function preloadFrom(options: VideoOptions | undefined): string {
    const value: string = String(options?.preload ?? 'metadata');
    return PRELOAD_VALUES.indexOf(value) !== -1 ? value : 'metadata';
}

/**
 * Applies the custom attributes stored on a node (`data-*`, `aria-*`, `class`) to a live element.
 *
 * @param {HTMLElement} element - Media element.
 * @param {unknown} stored - The node's `attributes` value.
 * @returns {void}
 */
function applyCustomAttributes(element: HTMLElement, stored: unknown): void {
    const custom: Record<string, string> = sanitizeCustomAttributes(stored);
    for (const name of Object.keys(custom)) {
        if (name === 'class') {
            custom[name as string].split(/\s+/).filter(Boolean).forEach((className: string): void => element.classList.add(className));
        } else {
            element.setAttribute(name, custom[name as string]);
        }
    }
}

/**
 * Adds the custom attributes stored on a node to a `toDOM` attribute bag. The extension's own class
 * and the `data-source-type` attribute wins over a stored value.
 *
 * @param {Record<string, string | boolean>} target - Attribute bag of the media element.
 * @param {unknown} stored - The node's `attributes` value.
 * @returns {void}
 */
function mergeCustomAttributes(target: Record<string, string | boolean>, stored: unknown): void {
    const custom: Record<string, string> = sanitizeCustomAttributes(stored);
    for (const name of Object.keys(custom)) {
        if (name === 'class') {
            target['class'] = `${String(target['class'] ?? '')} ${custom[name as string]}`.trim();
        } else if (!(name in target)) {
            target[name as string] = custom[name as string];
        }
    }
}

/**
 * Resolves the MIME type of a video URL from its extension. Query strings and
 * hashes are ignored. Returns an empty string for unknown sources (for example
 * blob URLs) so the browser sniffs the type itself.
 *
 * @param {string} src - Video URL.
 * @returns {string} MIME type or empty string.
 */
function guessMimeType(src: string): string {
    const path: string = src.split(/[?#]/)[0].toLowerCase();
    if (path.endsWith('.webm')) {
        return 'video/webm';
    }
    if (path.endsWith('.ogv') || path.endsWith('.ogg')) {
        return 'video/ogg';
    }
    if (path.endsWith('.mp4') || path.endsWith('.m4v')) {
        return 'video/mp4';
    }
    return '';
}

/**
 * The `e-video-wrap-*` / `e-video-align-*` classes for a node's layout attributes.
 *
 * @param {Record<string, unknown>} attrs - Node attributes.
 * @returns {string[]} Class names; empty when neither wrap nor align is set.
 */
function layoutClasses(attrs: Record<string, unknown>): string[] {
    const classes: string[] = [];
    const wrap: string = String(attrs['wrap'] ?? 'none');
    const align: string = String(attrs['align'] ?? 'none');
    if (wrap !== 'none') {
        classes.push(`e-video-wrap-${wrap}`);
    }
    if (align !== 'none') {
        classes.push(`e-video-align-${align}`);
    }
    return classes;
}

/**
 * Builds the `<source>` descriptor for an HTML5 video.
 *
 * @param {string} src - Video URL.
 * @returns {unknown[]} DOM output descriptor for the `<source>` element.
 */
function sourceDescriptor(src: string): unknown[] {
    const mimeType: string = guessMimeType(src);
    return ['source', mimeType ? { src, type: mimeType } : { src }];
}

/**
 * The embed URL of an embedded video. The embedded id is re-derived from `src`, which remains the
 * source of truth and is the only persisted source identifier.
 *
 * @param {Record<string, unknown>} attrs - Node attributes.
 * @param {VideoPlaybackState} state - Resolved player options.
 * @returns {string} Embed URL, or an empty string when the video cannot be embedded.
 */
function embedUrlFor(attrs: Record<string, unknown>, state: VideoPlaybackState): string {
    const sourceType: string = String(attrs['sourceType'] ?? 'html5');
    const parsed: ParsedVideoUrl | null = parseVideoUrl(String(attrs['src'] ?? ''));
    const embedId: string = parsed && parsed.sourceType === sourceType ? parsed.embedId : '';
    return buildEmbedUrl(sourceType, embedId, state);
}

/**
 * Whether the source of an HTML5 video may be rendered. A document loaded from JSON bypasses
 * `parseDOM`, so the check is repeated at render time.
 *
 * @param {Record<string, unknown>} attrs - Node attributes.
 * @returns {boolean} True when `src` is empty (a placeholder) or passes validation.
 */
function html5SrcRenderable(attrs: Record<string, unknown>): boolean {
    const src: string = String(attrs['src'] ?? '');
    return src === '' || isAllowedVideoSrc(src, 'html5');
}

/**
 * Applies the resolved playback settings to an HTML5 video element.
 *
 * @param {HTMLVideoElement} video - The video element to update.
 * @param {Record<string, *>} attrs - The video node attributes.
 * @returns {void} Nothing.
 */
function applyVideoPlaybackState(video: HTMLVideoElement, attrs: Record<string, unknown>): void {
    const state: VideoPlaybackState = resolveVideoPlaybackState(attrs);
    video.controls = state.controls;
    video.autoplay = state.autoplay;
    video.loop = state.loop;
    video.muted = state.muted;
}

/**
 * Creates the editing DOM for a video node: a `<figure class="e-video-figure">` (block) holding media
 * classed `e-video-block` and an optional caption, or an inline media element classed `e-video-inline`.
 * All static layout lives in the stylesheet (`e-video-*` classes); only values that vary per node (size,
 * indent) are set inline.
 *
 * @param {'video' | 'videoInline'} nodeType - Node type being rendered.
 * @param {VideoOptions | undefined} options - Extension options.
 * @param {VideoEditorSurface} editor - Editor commands and event bus.
 * @param {VideoUINodeViewFactory | null} uiFactory - Optional product upload UI factory.
 * @returns {NodeViewConstructor} Node view constructor.
 */
function buildVideoNodeView(
    nodeType: 'video' | 'videoInline', options: VideoOptions | undefined, editor: VideoEditorSurface,
    uiFactory: VideoUINodeViewFactory | null
): NodeViewConstructor {
    const isBlock: boolean = nodeType === 'video';
    return (attrs: Record<string, unknown>, _view: unknown, _getPos: () => number | undefined, hasContent: boolean = false) => {
        const sourceType: string = String(attrs['sourceType'] ?? 'html5');
        const src: string = String(attrs['src'] ?? '');
        const width: number | null = typeof attrs['width'] === 'number' ? attrs['width'] : null;
        const height: number | null = typeof attrs['height'] === 'number' ? attrs['height'] : null;
        const align: string = String(attrs['align'] ?? 'none');
        const wrap: string = String(attrs['wrap'] ?? 'none');
        const state: VideoPlaybackState = resolveVideoPlaybackState(attrs);
        let previousAutoplay: boolean = state.autoplay;

        let media: HTMLElement;
        if (sourceType === 'html5') {
            const video: HTMLVideoElement = document.createElement('video');
            applyVideoPlaybackState(video, attrs);
            video.preload = preloadFrom(options) as HTMLVideoElement['preload'];
            video.autoplay = state.autoplay;
            video.loop = state.loop;
            video.muted = state.muted;
            // Inline videos must remain in the document flow on iOS instead of opening fullscreen.
            video.playsInline = !isBlock;
            if (attrs['title']) {
                video.title = String(attrs['title']);
            }
            if (src && html5SrcRenderable(attrs)) {
                const source: HTMLSourceElement = document.createElement('source');
                source.src = src;
                const mimeType: string = guessMimeType(src);
                if (mimeType) {
                    source.type = mimeType;
                }
                video.appendChild(source);
            }
            media = video;
        } else {
            const iframe: HTMLIFrameElement = document.createElement('iframe');
            const embedUrl: string = embedUrlFor(attrs, state);
            if (embedUrl) {
                iframe.src = embedUrl;
            }
            iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture');
            iframe.setAttribute('allowfullscreen', '');
            if (attrs['title']) {
                iframe.title = String(attrs['title']);
            }
            media = iframe;
        }
        media.classList.add('e-video-core-element', isBlock ? 'e-video-block' : 'e-video-inline');
        applyCustomAttributes(media, attrs['attributes']);
        if (width) {
            media.style.width = `${width}px`;
        }
        if (height) {
            media.style.height = `${height}px`;
        }

        const resize: VideoResizeOptions | false | undefined = options?.resize;
        const hasResize: boolean = !!(resize && resize.enabled);
        let resizable: ResizableNodeView | null = null;
        let resizeOriginalWidth: number = 0;
        let resizeOriginalHeight: number = 0;
        let mediaHost: HTMLElement = media;
        if (hasResize) {
            const behavior: ResizableNodeViewOptions = {
                directions: (resize as VideoResizeOptions).directions,
                min: {
                    width: (resize as VideoResizeOptions).minWidth,
                    height: (resize as VideoResizeOptions).minHeight
                },
                preserveAspectRatio: (resize as VideoResizeOptions).alwaysPreserveAspectRatio
            };
            resizable = new ResizableNodeView({
                element: media,
                options: behavior,
                onResizeStart: (currentWidth: number, currentHeight: number): boolean => {
                    resizeOriginalWidth = currentWidth;
                    resizeOriginalHeight = currentHeight;
                    const args: ResizeStartEventArgs = { element: media, nodeType, currentWidth, currentHeight, cancel: false };
                    if (editor.config.readOnly) {
                        return true;
                    }
                    editor.eventBus.publish({ type: RESIZE_START, payload: args });
                    return args.cancel;
                },
                onResize: (currentWidth: number, currentHeight: number): void => {
                    editor.eventBus.publish({
                        type: RESIZING,
                        payload: {
                            element: media, nodeType, originalWidth: resizeOriginalWidth,
                            originalHeight: resizeOriginalHeight, currentWidth, currentHeight
                        } as ResizingEventArgs
                    });
                },
                onResizeStop: (currentWidth: number, currentHeight: number): void => {
                    editor.eventBus.publish({
                        type: RESIZE_STOP,
                        payload: {
                            element: media, nodeType, originalWidth: resizeOriginalWidth,
                            originalHeight: resizeOriginalHeight, currentWidth, currentHeight
                        } as ResizeStopEventArgs
                    });
                    editor.commands.setVideoDimension({ width: Math.round(currentWidth), height: Math.round(currentHeight) });
                }
            });
            mediaHost = resizable.dom;
        }

        const dom: HTMLElement = isBlock ? document.createElement('figure') : mediaHost;
        if (isBlock) {
            dom.className = 'e-video-figure';
            dom.appendChild(mediaHost);
        }
        const updateLayoutClasses: (newAttrs: Record<string, unknown>) => void = (newAttrs: Record<string, unknown>): void => {
            const layoutElement: HTMLElement = resizable ? resizable.dom : media;
            const nextAlign: string = String(newAttrs['align'] ?? 'none');
            const nextWrap: string = String(newAttrs['wrap'] ?? 'none');
            layoutElement.classList.remove('e-video-align-left', 'e-video-align-center', 'e-video-align-right', 'e-video-wrap-left', 'e-video-wrap-right');
            if (nextAlign !== 'none') { layoutElement.classList.add(`e-video-align-${nextAlign}`); }
            if (nextWrap !== 'none') { layoutElement.classList.add(`e-video-wrap-${nextWrap}`); }
        };
        updateLayoutClasses({ align, wrap });
        const indent: unknown = attrs['indent'];
        if (isBlock && typeof indent === 'number' && indent > 0) {
            dom.style.marginLeft = `${Math.floor(indent) * 20}px`;
        }

        let captionElement: HTMLElement | null = null;
        if (isBlock && (hasContent || attrs['caption'] === true)) {
            captionElement = document.createElement('figcaption');
            captionElement.className = 'e-video-figcaption';
            dom.appendChild(captionElement);
        }
        const view: PMEditorView | undefined = _view as PMEditorView | undefined;
        const contribution: VideoUIContribution | null = isBlock && uiFactory ? uiFactory(attrs, _view, _getPos) : null;
        if (contribution) {
            contribution.dom.setAttribute('contenteditable', 'false');
            const uiSlot: HTMLElement = document.createElement('div');
            uiSlot.className = `e-video-ui-slot e-video-ui-${contribution.placement ?? 'top-right'}`;
            uiSlot.appendChild(contribution.dom);
            dom.appendChild(uiSlot);
        }
        let unsubscribeUpload: (() => void) | null = null;
        let uploadAssociationListener: { dispose(): void } | null = null;
        if (isBlock && view && _getPos && editor.uploadStateRegistry) {
            const subscribeUpload: (uploadId: string) => void = (uploadId: string): void => {
                if (unsubscribeUpload) { return; }
                const progress: HTMLElement = contribution?.dom ?? document.createElement('div');
                if (!contribution) {
                    progress.className = 'e-video-upload-progress';
                    progress.setAttribute('contenteditable', 'false');
                    dom.appendChild(progress);
                }
                const renderProgress: (state: UploadState) => void = (state: UploadState): void => {
                    if (contribution?.onUploadState) {
                        contribution.onUploadState(state);
                    } else {
                        progress.textContent = state.status === 'uploading' ? `Uploading ${state.percentage ?? 0}%` : '';
                        progress.style.display = state.status === 'uploading' ? '' : 'none';
                    }
                };
                unsubscribeUpload = editor.uploadStateRegistry!.subscribe(uploadId, renderProgress);
                renderProgress(editor.uploadStateRegistry!.getState(uploadId) ?? { status: 'uploading', percentage: 0 });
            };
            const uploadId: string | undefined = getUploadIdAtPosition(view.state, _getPos());
            if (uploadId) { subscribeUpload(uploadId); }
            uploadAssociationListener = editor.eventBus.subscribe(IMAGE_UPLOAD_ASSOCIATED, (event: { payload: unknown }): void => {
                const payload: { uploadId?: string; nodePos?: number } = event.payload as { uploadId?: string; nodePos?: number };
                if (payload.nodePos === _getPos() && payload.uploadId) { subscribeUpload(payload.uploadId); }
            });
        }

        const syncMediaAttrs: (newAttrs: Record<string, unknown>) => boolean = (newAttrs: Record<string, unknown>): boolean => {
            if (String(newAttrs['sourceType'] ?? 'html5') !== sourceType) {
                return false;
            }
            const nextSrc: string = String(newAttrs['src'] ?? '');
            if (media instanceof HTMLVideoElement) {
                const source: HTMLSourceElement | null = media.querySelector('source');
                if (source && source.src !== nextSrc) {
                    source.src = nextSrc;
                    const mimeType: string = guessMimeType(nextSrc);
                    if (mimeType) { source.type = mimeType; } else { source.removeAttribute('type'); }
                    media.load();
                }
            } else if (media instanceof HTMLIFrameElement) {
                const nextEmbedUrl: string = embedUrlFor(newAttrs, resolveVideoPlaybackState(newAttrs));
                if (media.src !== nextEmbedUrl) {
                    media.src = nextEmbedUrl;
                }
            }
            media.title = String(newAttrs['title'] ?? '');
            return true;
        };

        return {
            dom,
            contentDOM: captionElement,
            update: (newAttrs: Record<string, unknown>, nextHasContent: boolean = hasContent): boolean => {
                if (nextHasContent !== hasContent || !syncMediaAttrs(newAttrs)) {
                    return false;
                }
                updateLayoutClasses(newAttrs);
                applyCustomAttributes(media, newAttrs['attributes']);
                if (media instanceof HTMLVideoElement) {
                    const nextState: VideoPlaybackState = resolveVideoPlaybackState(newAttrs);
                    const shouldStart: boolean = !previousAutoplay && nextState.autoplay;
                    applyVideoPlaybackState(media, newAttrs);
                    previousAutoplay = nextState.autoplay;
                    if (shouldStart && media.paused) {
                        media.play();
                    }
                }
                if (resizable) {
                    resizable.update(newAttrs);
                }
                return true;
            },
            destroy: (): void => {
                if (unsubscribeUpload) {
                    unsubscribeUpload();
                }
                if (uploadAssociationListener) {
                    uploadAssociationListener.dispose();
                }
                if (resizable) {
                    resizable.destroy();
                }
            },
            ignoreMutation: (mutation: unknown): boolean => {
                const target: Node | undefined = (mutation as { target?: Node }).target;
                return !!target && ((resizable && resizable.dom.contains(target)) || media.contains(target));
            },
            selectNode: (): void => {
                mediaHost.classList.add('ProseMirror-selectednode');
                if (resizable) {
                    resizable.selectNode();
                }
            },
            deselectNode: (): void => {
                mediaHost.classList.remove('ProseMirror-selectednode');
                if (resizable) {
                    resizable.deselectNode();
                }
            }
        };
    };
}

/**
 * Builds the saved-HTML descriptor of the media element (`<video>` with one `<source>`, or `<iframe>`).
 * Shared by the block and inline serializers so the two cannot drift apart.
 *
 * @param {Record<string, unknown>} attrs - Node attributes.
 * @param {VideoOptions | undefined} options - Extension options.
 * @param {'e-video-block' | 'e-video-inline'} mediaClass - Display-specific media class.
 * @returns {unknown[]} DOM output descriptor of the media element.
 */
function mediaDescriptor(
    attrs: Record<string, unknown>, options: VideoOptions | undefined, mediaClass: 'e-video-block' | 'e-video-inline'
): unknown[] {
    const sourceType: string = String(attrs['sourceType'] ?? 'html5');
    const src: string = String(attrs['src'] ?? '');
    const title: string = String(attrs['title'] ?? '');
    const width: string | null = attrs['width'] ? String(attrs['width']) : null;
    const height: string | null = attrs['height'] ? String(attrs['height']) : null;
    const state: VideoPlaybackState = resolveVideoPlaybackState(attrs);
    const bag: Record<string, string | boolean> = { class: `e-video-core-element ${mediaClass}` };

    if (sourceType === 'html5') {
        if (mediaClass === 'e-video-inline') {
            bag['playsinline'] = true;
        }
        if (state.controls) {
            bag['controls'] = true;
        }
        bag['preload'] = preloadFrom(options);
        if (state.autoplay) {
            bag['autoplay'] = true;
        }
        if (state.loop) {
            bag['loop'] = true;
        }
        if (state.muted) {
            bag['muted'] = true;
        }
    } else {
        const embedUrl: string = embedUrlFor(attrs, state);
        if (embedUrl) {
            bag['src'] = embedUrl;
        }
        bag['allow'] = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
        bag['allowfullscreen'] = true;
    }
    if (title) {
        bag['title'] = title;
    }
    if (width) {
        bag['width'] = width;
    }
    if (height) {
        bag['height'] = height;
    }
    bag['data-source-type'] = sourceType;
    mergeCustomAttributes(bag, attrs['attributes']);

    if (sourceType === 'html5') {
        const video: unknown[] = ['video', bag];
        if (src && html5SrcRenderable(attrs)) {
            video.push(sourceDescriptor(src));
        }
        return video;
    }
    return ['iframe', bag];
}

/**
 * Block video DOM descriptor.
 *
 * Renders:
 * - HTML5: `<figure><video><source .../></video><figcaption/></figure>`
 * - iframe-based (YouTube, Vimeo, Twitch): `<figure><iframe.../><figcaption/></figure>`
 *
 * @param {VideoOptions | undefined} options - Extension options.
 * @returns {NodeDOMDescriptor} Descriptor for the `video` node.
 * @hidden
 */
function createBlockDescriptor(options: VideoOptions | undefined): NodeDOMDescriptor {
    return {
        toDOM(videoAttributes: Record<string, unknown>, hasContent: boolean = false): DOMOutputDescriptor {
            const classes: string[] = ['e-video-figure'].concat(layoutClasses(videoAttributes));
            const containerAttrs: Record<string, unknown> = mergeIndentStyle(
                { class: classes.join(' ') },
                videoAttributes['indent']
            );
            const descriptor: unknown[] = ['figure', containerAttrs, mediaDescriptor(videoAttributes, options, 'e-video-block')];
            if (hasContent || videoAttributes['caption'] === true) {
                descriptor.push(['figcaption', { class: 'e-video-figcaption' }, 0]);
            }
            return descriptor as DOMOutputDescriptor;
        },

        parseDOM: [
            {
                tag: 'figure',
                contentElement: 'figcaption',
                getAttrs: (dom: unknown): Record<string, unknown> | false => {
                    const figure: HTMLElement = dom as HTMLElement;
                    if (!figure.querySelector('figcaption')) {
                        return false;
                    }
                    const parsedAttrs: Record<string, unknown> | false = parseBlockVideoAttributes(figure);
                    return parsedAttrs ? Object.assign({}, parsedAttrs, { display: 'block', caption: true }) : false;
                }
            },
            {
                tag: 'figure',
                getAttrs: (dom: unknown): Record<string, unknown> | false => {
                    const figure: HTMLElement = dom as HTMLElement;
                    if (figure.querySelector('figcaption')) {
                        return false;
                    }
                    const parsedAttrs: Record<string, unknown> | false = parseBlockVideoAttributes(figure);
                    return parsedAttrs ? Object.assign({}, parsedAttrs, { display: 'block' }) : false;
                }
            },
            {
                tag: 'video',
                getAttrs: (dom: unknown): Record<string, unknown> | false => {
                    const video: HTMLVideoElement = dom as HTMLVideoElement;
                    if (video.closest('figure') || video.style.display !== 'block') {
                        return false;
                    }
                    const container: HTMLDivElement = document.createElement('div');
                    container.appendChild(video.cloneNode(true));
                    const parsedAttrs: Record<string, unknown> | false = parseBlockVideoAttributes(container);
                    return parsedAttrs ? Object.assign({}, parsedAttrs, { display: 'block' }) : false;
                }
            }
        ]
    };
}

/**
 * Inline video DOM descriptor. An inline video has no caption and no indent.
 *
 * Renders the media directly, matching the Image extension's inline element pattern:
 * - HTML5: `<video class="e-video-inline"><source .../></video>`
 * - iframe-based (YouTube, Vimeo, Twitch): `<iframe class="e-video-inline">`.
 *
 * @param {VideoOptions | undefined} options - Extension options.
 * @returns {NodeDOMDescriptor} Descriptor for the `videoInline` node.
 * @hidden
 */
function createInlineDescriptor(options: VideoOptions | undefined): NodeDOMDescriptor {
    const parseStandalone: (dom: unknown) => Record<string, unknown> | false = (dom: unknown): Record<string, unknown> | false => {
        const element: HTMLVideoElement | HTMLIFrameElement = dom as HTMLVideoElement | HTMLIFrameElement;
        if (element.closest('figure')) {
            return false;
        }
        const parsedAttrs: Record<string, unknown> | false = parseVideoAttributes(element);
        return parsedAttrs ? Object.assign({}, parsedAttrs, { display: 'inline', caption: false }) : false;
    };
    return {
        toDOM(videoAttributes: Record<string, unknown>): DOMOutputDescriptor {
            const descriptor: unknown[] = mediaDescriptor(videoAttributes, options, 'e-video-inline');
            const attributes: Record<string, string | boolean> = descriptor[1] as Record<string, string | boolean>;
            attributes['class'] = [String(attributes['class'] ?? '')].concat(layoutClasses(videoAttributes)).join(' ');
            return descriptor as DOMOutputDescriptor;
        },

        parseDOM: [
            {
                // Documents written before the Image-equivalent inline form retain their span wrapper.
                tag: 'span.e-video-inline',
                getAttrs: (dom: unknown): Record<string, unknown> | false => {
                    const parsedAttrs: Record<string, unknown> | false = parseBlockVideoAttributes(dom as HTMLElement);
                    return parsedAttrs ? Object.assign({}, parsedAttrs, { display: 'inline', caption: false }) : false;
                }
            },
            { tag: 'video', getAttrs: parseStandalone },
            { tag: 'iframe', getAttrs: parseStandalone }
        ]
    };
}

/**
 * Video Extension definition.
 *
 * @public
 */
export const videoExtension: ExtensionDefinition = defineExtension({
    name: 'video',
    priority: 100,

    defineOptions(): VideoOptions {
        return {
            htmlAttributes: {},
            display: 'block',
            align: 'none',
            wrap: 'none',
            preload: 'metadata',
            sourceTypes: DEFAULT_VIDEO_SOURCE_TYPES,
            resize: {
                enabled: true,
                alwaysPreserveAspectRatio: true
            }
        };
    },

    nodes(): NodeDefinition[] {
        const blockVideoNode: NodeDefinition = {
            name: 'video',
            group: 'block',
            content: NodeContent.inline().zeroOrMore(),
            attrs: makeVideoAttrs()
        };

        // An inline video has no caption content and no indent.
        const inlineVideoNode: NodeDefinition = {
            name: 'videoInline',
            group: 'inline',
            inline: true,
            attrs: makeVideoAttrs(true)
        };

        return [blockVideoNode, inlineVideoNode];
    },

    commands(): Command[] {
        return [
            insertVideoCommand,
            removeVideoCommand,
            updateVideoCommand,
            setVideoDimensionCommand,
            setVideoAlignCommand,
            setVideoWrapCommand,
            setVideoDisplayCommand,
            updateVideoPlaybackOptionsCommand,
            toggleVideoCaptionCommand
        ];
    },

    domSpecs(this: ExtensionScope<VideoOptions>): ExtensionDOMSpecs {
        return {
            nodes: {
                video: createBlockDescriptor(this.options),
                videoInline: createInlineDescriptor(this.options)
            }
        };
    },

    /**
     * Selects a video node when the user clicks it, mirroring the image extension.
     *
     * @returns {PMPlugin[]} Plugins contributed by the video extension.
     */
    plugins(): readonly PMPlugin[] {
        return [new PMPlugin({
            props: {
                handleKeyDown(view: PMEditorView, event: KeyboardEvent): boolean {
                    if (event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) {
                        return false;
                    }
                    const selection: PMSelection = view.state.selection;
                    if (!(selection instanceof TextSelection) || !selection.empty) {
                        return false;
                    }
                    const $from: PMResolvedPos = selection.$from;
                    let videoDepth: number = -1;
                    for (let depth: number = $from.depth; depth >= 0; depth--) {
                        const ancestor: PMNode = $from.node(depth);
                        if (ancestor.type.name === 'video' && ancestor.attrs['caption'] === true) {
                            videoDepth = depth;
                            break;
                        }
                    }
                    if (videoDepth === -1) {
                        return false;
                    }
                    const videoPosition: number = $from.before(videoDepth);
                    const videoNode: PMNode | null = view.state.doc.nodeAt(videoPosition);
                    if (!videoNode) {
                        return false;
                    }
                    const afterVideo: number = videoPosition + videoNode.nodeSize;
                    let transaction: PMTransaction = view.state.tr;
                    if (afterVideo < transaction.doc.content.size) {
                        const nextBlock: PMNode | null = transaction.doc.nodeAt(afterVideo);
                        transaction.setSelection(nextBlock && nextBlock.isTextblock
                            ? TextSelection.create(transaction.doc, afterVideo + 1)
                            : PMSelection.near(transaction.doc.resolve(afterVideo), 1));
                    } else {
                        const paragraphType: PMNodeType | undefined = transaction.doc.type.schema.nodes['paragraph'];
                        const paragraph: PMNode | null = paragraphType?.createAndFill() ?? null;
                        if (!paragraph) {
                            return false;
                        }
                        transaction = transaction.insert(afterVideo, paragraph);
                        transaction.setSelection(PMSelection.near(transaction.doc.resolve(afterVideo + 1), 1));
                    }
                    view.dispatch(transaction);
                    event.preventDefault();
                    return true;
                },
                handleClickOn(
                    view: PMEditorView, _pos: number, node: PMNode, nodePos: number, event: MouseEvent, direct: boolean
                ): boolean {
                    if (!direct || (node.type.name !== 'video' && node.type.name !== 'videoInline')) {
                        return false;
                    }
                    const target: EventTarget | null = event.target;
                    const targetElement: Element | null = target instanceof Element
                        ? target : target instanceof Text ? target.parentElement : null;
                    // Caption clicks keep normal text editing.
                    if (targetElement && targetElement.closest('.e-video-figcaption')) {
                        return false;
                    }
                    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, nodePos)));
                    return true;
                }
            }
        })];
    },

    /**
     * Registers the editing NodeViews for block and inline videos.
     *
     * @param {ExtensionScope<VideoOptions>} this - Extension scope carrying the configured options.
     * @returns {Record<string, NodeViewConstructor>} NodeView constructors keyed by node type name.
     */
    nodeViews(this: ExtensionScope<VideoOptions>): Record<string, NodeViewConstructor> {
        const editor: VideoEditorSurface = (this as unknown as { editor: VideoEditorSurface }).editor;
        const uiFactories: Record<string, VideoUINodeViewFactory> | null = this.options?.addNodeView?.call(this) ?? null;
        return {
            video: buildVideoNodeView('video', this.options, editor, uiFactories?.['video'] ?? null),
            videoInline: buildVideoNodeView('videoInline', this.options, editor, uiFactories?.['videoInline'] ?? null)
        };
    }
});
