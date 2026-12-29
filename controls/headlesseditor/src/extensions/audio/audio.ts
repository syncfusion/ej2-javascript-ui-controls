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
    insertAudioCommand, removeAudioCommand, updateAudioCommand, setAudioAlignCommand, setAudioWrapCommand,
    setAudioDisplayCommand, updateAudioPlaybackOptionsCommand, toggleAudioCaptionCommand
} from './commands/index';
import { makeAudioAttrs, parseAudioAttributes, parseBlockAudioAttributes } from './schema';
import type { AudioOptions, AudioSaveFormatType, AudioUIContribution, AudioUINodeViewFactory } from './types';
import { getUploadIdAtPosition, IMAGE_UPLOAD_ASSOCIATED } from '../image/plugins/image-upload-plugin';
import type { UploadState } from '../../core/services/upload-state-registry';
import {
    isAllowedAudioSrc, guessAudioMimeType, withStartFragment, resolveAudioPlaybackState, resolveAudioSaveFormat
} from './audio-source';
import type { AudioPlaybackState } from './audio-source';

type AudioEditorSurface = {
    eventBus: {
        subscribe(type: string, handler: (event: { payload: unknown }) => void): { dispose(): void };
    };
    uploadStateRegistry?: {
        getState(uploadId: string): UploadState | undefined;
        subscribe(uploadId: string, listener: (state: UploadState) => void): () => void;
    };
};

/**
 * Storage exposed as `editor.storage.audio`.
 *
 * @public
 */
export interface AudioStorage {
    /** The effective `allowBase64` option. */
    readonly allowBase64: boolean;
    /** The effective save format of local audio files: `base64` only when `allowBase64` is also on. */
    readonly saveFormat: AudioSaveFormatType;
}

/**
 * The `e-audio-wrap-*` / `e-audio-align-*` classes for a node's layout attributes.
 *
 * @param {Record<string, *>} attrs - Node attribute values.
 * @returns {string[]} Class names; empty when neither wrap nor align is set.
 */
function layoutClasses(attrs: Record<string, unknown>): string[] {
    const classes: string[] = [];
    const wrap: string = String(attrs['wrap'] ?? 'none');
    const align: string = String(attrs['align'] ?? 'none');
    if (wrap !== 'none') {
        classes.push(`e-audio-wrap-${wrap}`);
    }
    if (align !== 'none') {
        classes.push(`e-audio-align-${align}`);
    }
    return classes;
}

/**
 * Whether the source of an audio may be rendered. A document loaded from JSON bypasses `parseDOM`,
 * so the check is repeated at render time.
 *
 * @param {string} src - Stored source.
 * @param {boolean} allowBase64 - Whether base64 sources are accepted.
 * @returns {boolean} True when `src` is non-empty and passes validation.
 */
function renderable(src: string, allowBase64: boolean): boolean {
    return src !== '' && isAllowedAudioSrc(src, allowBase64);
}

/**
 * Builds the `<source>` descriptor of an audio.
 *
 * @param {string} src - Stored source.
 * @param {number} start - Start time in seconds.
 * @returns {DOMOutputDescriptor} DOM output descriptor for the `<source>` element.
 */
function sourceDescriptor(src: string, start: number): unknown[] {
    const type: string = guessAudioMimeType(src);
    const url: string = withStartFragment(src, start);
    return ['source', type ? { src: url, type } : { src: url }];
}

/**
 * Creates the editing DOM for an audio node: a `<figure class="e-audio-figure">` (block) holding the audio
 * and an optional caption, or the inline `<audio>` element. Layout classes sit on the figure for block
 * and on the `<audio>` for inline.
 *
 * @param {'audio' | 'audioInline'} nodeType - Node type being rendered.
 * @param {AudioOptions | undefined} options - Extension options.
 * @param {AudioEditorSurface} editor - Editor event bus and upload registry.
 * @param {AudioUINodeViewFactory | null} uiFactory - Optional product upload UI factory.
 * @returns {NodeViewConstructor} Node view constructor.
 */
function buildAudioNodeView(
    nodeType: 'audio' | 'audioInline', options: AudioOptions | undefined, editor: AudioEditorSurface,
    uiFactory: AudioUINodeViewFactory | null
): NodeViewConstructor {
    const isBlock: boolean = nodeType === 'audio';
    const allowBase64: boolean = options?.allowBase64 !== false;
    return (attrs: Record<string, unknown>, _view: unknown, _getPos: () => number | undefined, hasContent: boolean = false) => {
        const audio: HTMLAudioElement = document.createElement('audio');
        audio.classList.add('e-audio-core-element', isBlock ? 'e-audio-block' : 'e-audio-inline');
        audio.draggable = false;
        const applyPlayback: (next: Record<string, unknown>) => AudioPlaybackState =
        (next: Record<string, unknown>): AudioPlaybackState => {
            const state: AudioPlaybackState = resolveAudioPlaybackState(next);
            audio.controls = state.controls;
            audio.autoplay = state.autoplay;
            audio.loop = state.loop;
            audio.muted = state.muted;
            audio.preload = state.preload;
            audio.title = String(next['title'] ?? '');
            return state;
        };
        const initial: AudioPlaybackState = applyPlayback(attrs);
        let previousAutoplay: boolean = initial.autoplay;
        const initialSrc: string = String(attrs['src'] ?? '');
        if (renderable(initialSrc, allowBase64)) {
            const source: HTMLSourceElement = document.createElement('source');
            source.src = withStartFragment(initialSrc, initial.start);
            const type: string = guessAudioMimeType(initialSrc);
            if (type) {
                source.type = type;
            }
            audio.appendChild(source);
        }

        // The player is inert until selected (see the theme), so a click must land on an element the node owns:
        // the figure for block audio, and a host span for inline audio (as image and video do for their inline media).
        const dom: HTMLElement = document.createElement(isBlock ? 'figure' : 'span');
        dom.className = isBlock ? 'e-audio-figure' : 'e-audio-inline-host';
        dom.appendChild(audio);
        const updateLayoutClasses: (next: Record<string, unknown>) => void = (next: Record<string, unknown>): void => {
            const target: HTMLElement = dom;
            target.classList.remove('e-audio-align-left', 'e-audio-align-center', 'e-audio-align-right',
                                    'e-audio-wrap-left', 'e-audio-wrap-right');
            layoutClasses(next).forEach((name: string): void => target.classList.add(name));
        };
        updateLayoutClasses(attrs);

        let captionElement: HTMLElement | null = null;
        if (isBlock && (hasContent || attrs['caption'] === true)) {
            captionElement = document.createElement('figcaption');
            captionElement.className = 'e-audio-figcaption';
            dom.appendChild(captionElement);
        }

        const view: PMEditorView | undefined = _view as PMEditorView | undefined;
        const contribution: AudioUIContribution | null = isBlock && uiFactory ? uiFactory(attrs, _view, _getPos) : null;
        if (contribution) {
            contribution.dom.setAttribute('contenteditable', 'false');
            const slot: HTMLElement = document.createElement('div');
            slot.className = `e-audio-ui-slot e-audio-ui-${contribution.placement ?? 'top-right'}`;
            slot.appendChild(contribution.dom);
            dom.appendChild(slot);
        }
        let unsubscribeUpload: (() => void) | null = null;
        let associationListener: { dispose(): void } | null = null;
        if (isBlock && view && _getPos && editor.uploadStateRegistry) {
            const subscribeUpload: (uploadId: string) => void = (uploadId: string): void => {
                if (unsubscribeUpload) { return; }
                const progress: HTMLElement = contribution?.dom ?? document.createElement('div');
                if (!contribution) {
                    progress.className = 'e-audio-upload-progress';
                    progress.setAttribute('contenteditable', 'false');
                    dom.appendChild(progress);
                }
                const render: (state: UploadState) => void = (state: UploadState): void => {
                    if (contribution?.onUploadState) {
                        contribution.onUploadState(state);
                    } else {
                        progress.textContent = state.status === 'uploading' ? `Uploading ${state.percentage ?? 0}%` : '';
                        progress.style.display = state.status === 'uploading' ? '' : 'none';
                    }
                };
                unsubscribeUpload = editor.uploadStateRegistry!.subscribe(uploadId, render);
                render(editor.uploadStateRegistry!.getState(uploadId) ?? { status: 'uploading', percentage: 0 });
            };
            const uploadId: string | undefined = getUploadIdAtPosition(view.state, _getPos());
            if (uploadId) { subscribeUpload(uploadId); }
            associationListener = editor.eventBus.subscribe(IMAGE_UPLOAD_ASSOCIATED, (event: { payload: unknown }): void => {
                const payload: { uploadId?: string; nodePos?: number } = event.payload as { uploadId?: string; nodePos?: number };
                if (payload.nodePos === _getPos() && payload.uploadId) { subscribeUpload(payload.uploadId); }
            });
        }

        return {
            dom,
            contentDOM: captionElement,
            update: (newAttrs: Record<string, unknown>, nextHasContent: boolean = hasContent): boolean => {
                if (nextHasContent !== hasContent) {
                    return false;
                }
                const next: AudioPlaybackState = applyPlayback(newAttrs);
                const shouldStart: boolean = !previousAutoplay && next.autoplay;
                previousAutoplay = next.autoplay;
                const nextSrc: string = String(newAttrs['src'] ?? '');
                const nextUrl: string = renderable(nextSrc, allowBase64) ? withStartFragment(nextSrc, next.start) : '';
                const source: HTMLSourceElement | null = audio.querySelector('source');
                if ((source ? source.getAttribute('src') : '') !== nextUrl) {
                    audio.textContent = '';
                    if (nextUrl) {
                        const element: HTMLSourceElement = document.createElement('source');
                        element.src = nextUrl;
                        const type: string = guessAudioMimeType(nextSrc);
                        if (type) { element.type = type; }
                        audio.appendChild(element);
                    }
                    audio.load();
                }
                updateLayoutClasses(newAttrs);
                if (shouldStart && audio.paused) {
                    audio.play();
                }
                return true;
            },
            destroy: (): void => {
                if (unsubscribeUpload) {
                    unsubscribeUpload();
                }
                if (associationListener) {
                    associationListener.dispose();
                }
            },
            ignoreMutation: (mutation: unknown): boolean => {
                const target: Node | undefined = (mutation as { target?: Node }).target;
                return !!target && audio.contains(target);
            },
            selectNode: (): void => {
                audio.classList.add('ProseMirror-selectednode');
            },
            deselectNode: (): void => {
                audio.classList.remove('ProseMirror-selectednode');
            }
        };
    };
}

/**
 * Builds the saved-HTML descriptor of the `<audio>` element shared by the block and inline serializers.
 *
 * @param {Record<string, *>} attrs - Node attribute values.
 * @param {boolean} allowBase64 - Whether base64 sources are accepted.
 * @param {string} mediaClass - Display-specific media class.
 * @returns {DOMOutputDescriptor} DOM output descriptor of the audio element.
 */
function mediaDescriptor(
    attrs: Record<string, unknown>, allowBase64: boolean, mediaClass: 'e-audio-block' | 'e-audio-inline'
): unknown[] {
    const state: AudioPlaybackState = resolveAudioPlaybackState(attrs);
    const src: string = String(attrs['src'] ?? '');
    const bag: Record<string, string | boolean> = { class: `e-audio-core-element ${mediaClass}`, preload: state.preload };
    if (state.controls) { bag['controls'] = true; }
    if (state.autoplay) { bag['autoplay'] = true; }
    if (state.loop) { bag['loop'] = true; }
    if (state.muted) { bag['muted'] = true; }
    if (attrs['title']) { bag['title'] = String(attrs['title']); }
    const audio: unknown[] = ['audio', bag];
    if (renderable(src, allowBase64)) {
        audio.push(sourceDescriptor(src, state.start));
    }
    return audio;
}

/**
 * Block audio DOM descriptor: `<figure><audio><source/></audio><figcaption/></figure>`.
 *
 * @param {boolean} allowBase64 - Whether base64 sources are accepted.
 * @returns {NodeDOMDescriptor} Descriptor for the `audio` node.
 * @hidden
 */
function createBlockDescriptor(allowBase64: boolean): NodeDOMDescriptor {
    return {
        toDOM(attrs: Record<string, unknown>, hasContent: boolean = false): DOMOutputDescriptor {
            const classes: string = ['e-audio-figure'].concat(layoutClasses(attrs)).join(' ');
            const descriptor: unknown[] = ['figure', { class: classes }, mediaDescriptor(attrs, allowBase64, 'e-audio-block')];
            if (hasContent || attrs['caption'] === true) {
                descriptor.push(['figcaption', { class: 'e-audio-figcaption' }, 0]);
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
                    const parsed: Record<string, unknown> | false = parseBlockAudioAttributes(figure, allowBase64);
                    return parsed ? Object.assign({}, parsed, { caption: true }) : false;
                }
            },
            {
                tag: 'figure',
                getAttrs: (dom: unknown): Record<string, unknown> | false => {
                    const figure: HTMLElement = dom as HTMLElement;
                    return figure.querySelector('figcaption') ? false : parseBlockAudioAttributes(figure, allowBase64);
                }
            }
        ]
    };
}

/**
 * Inline audio DOM descriptor: a standalone `<audio class="e-audio-inline">`.
 *
 * @param {boolean} allowBase64 - Whether base64 sources are accepted.
 * @returns {NodeDOMDescriptor} Descriptor for the `audioInline` node.
 * @hidden
 */
function createInlineDescriptor(allowBase64: boolean): NodeDOMDescriptor {
    return {
        toDOM(attrs: Record<string, unknown>): DOMOutputDescriptor {
            const descriptor: unknown[] = mediaDescriptor(attrs, allowBase64, 'e-audio-inline');
            const bag: Record<string, string | boolean> = descriptor[1] as Record<string, string | boolean>;
            bag['class'] = [String(bag['class'])].concat(layoutClasses(attrs)).join(' ');
            return descriptor as DOMOutputDescriptor;
        },

        parseDOM: [
            {
                tag: 'audio',
                getAttrs: (dom: unknown): Record<string, unknown> | false => {
                    const element: HTMLAudioElement = dom as HTMLAudioElement;
                    return element.closest('figure') ? false : parseAudioAttributes(element, allowBase64);
                }
            }
        ]
    };
}

/**
 * Audio Extension definition.
 *
 * @public
 */
export const audioExtension: ExtensionDefinition = defineExtension({
    /** Unique extension identifier used by the registry and dependency graph. */
    name: 'audio',
    /** Extension execution priority. Higher values run first. */
    priority: 100,

    /**
     * Provides the default {@link AudioOptions} when the host does not supply them.
     *
     * @returns {AudioOptions} Default audio extension options.
     */
    defineOptions(): AudioOptions {
        return { allowBase64: true, saveFormat: 'blob', display: 'block', align: 'none', wrap: 'none', preload: 'metadata' };
    },

    /**
     * Exposes the effective audio options through `editor.storage.audio`.
     *
     * @param {ExtensionScope<AudioOptions, AudioStorage>} this - Extension scope carrying the configured options.
     * @returns {AudioStorage} Storage containing the effective audio options.
     */
    addStorage(this: ExtensionScope<AudioOptions, AudioStorage>): AudioStorage {
        const allowBase64: boolean = this.options?.allowBase64 !== false;
        return { allowBase64, saveFormat: resolveAudioSaveFormat(this.options?.saveFormat, allowBase64) };
    },

    /**
     * Registers the block (`audio`) and inline (`audioInline`) audio node definitions.
     *
     * @returns {NodeDefinition[]} Node definitions registered by the audio extension.
     */
    nodes(): NodeDefinition[] {
        return [
            { name: 'audio', group: 'block', content: NodeContent.inline().zeroOrMore(), attrs: makeAudioAttrs() },
            { name: 'audioInline', group: 'inline', inline: true, attrs: makeAudioAttrs(true) }
        ];
    },

    /**
     * Returns the commands provided by this extension: insert, remove, update, align, wrap,
     * display, playback options, and caption.
     *
     * @param {ExtensionScope<AudioOptions>} this - Extension scope carrying the configured options.
     * @returns {Command[]} Commands registered by the audio extension.
     */
    commands(this: ExtensionScope<AudioOptions>): Command[] {
        return [
            insertAudioCommand(this.options),
            removeAudioCommand,
            updateAudioCommand(this.options),
            setAudioAlignCommand,
            setAudioWrapCommand,
            setAudioDisplayCommand,
            updateAudioPlaybackOptionsCommand,
            toggleAudioCaptionCommand
        ];
    },

    /**
     * Registers the DOM parsers and serializers for block and inline audio nodes.
     *
     * @param {ExtensionScope<AudioOptions>} this - Extension scope carrying the configured options.
     * @returns {ExtensionDOMSpecs} DOM specs contributed by the audio extension.
     */
    domSpecs(this: ExtensionScope<AudioOptions>): ExtensionDOMSpecs {
        const allowBase64: boolean = this.options?.allowBase64 !== false;
        return {
            nodes: {
                audio: createBlockDescriptor(allowBase64),
                audioInline: createInlineDescriptor(allowBase64)
            }
        };
    },

    /**
     * Leaves a captioned audio on Enter and selects the audio when it is clicked.
     *
     * @returns {PMPlugin[]} Plugins contributed by the audio extension.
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
                    let audioDepth: number = -1;
                    for (let depth: number = $from.depth; depth > 0; depth--) {
                        if ($from.node(depth).type.name === 'audio') {
                            audioDepth = depth;
                            break;
                        }
                    }
                    if (audioDepth === -1) {
                        return false;
                    }
                    const after: number = $from.after(audioDepth);
                    let transaction: PMTransaction = view.state.tr;
                    if (after < transaction.doc.content.size) {
                        const next: PMNode | null = transaction.doc.nodeAt(after);
                        transaction.setSelection(next && next.isTextblock
                            ? TextSelection.create(transaction.doc, after + 1)
                            : PMSelection.near(transaction.doc.resolve(after), 1));
                    } else {
                        const paragraphType: PMNodeType | undefined = transaction.doc.type.schema.nodes['paragraph'];
                        const paragraph: PMNode | null = paragraphType?.createAndFill() ?? null;
                        if (!paragraph) {
                            return false;
                        }
                        transaction = transaction.insert(after, paragraph);
                        transaction.setSelection(PMSelection.near(transaction.doc.resolve(after + 1), 1));
                    }
                    view.dispatch(transaction);
                    event.preventDefault();
                    return true;
                },
                handleClickOn(
                    view: PMEditorView, _pos: number, node: PMNode, nodePos: number, event: MouseEvent, direct: boolean
                ): boolean {
                    if (!direct || (node.type.name !== 'audio' && node.type.name !== 'audioInline')) {
                        return false;
                    }
                    const target: EventTarget | null = event.target;
                    const element: Element | null = target instanceof Element
                        ? target : target instanceof Text ? target.parentElement : null;
                    // Caption clicks keep normal text editing.
                    if (element && element.closest('.e-audio-figcaption')) {
                        return false;
                    }
                    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, nodePos)));
                    return true;
                }
            }
        })];
    },

    /**
     * Registers the editing NodeViews for block and inline audio.
     *
     * @param {ExtensionScope<AudioOptions>} this - Extension scope carrying the configured options.
     * @returns {Record<string, NodeViewConstructor>} NodeView constructors keyed by node type name.
     */
    nodeViews(this: ExtensionScope<AudioOptions>): Record<string, NodeViewConstructor> {
        const editor: AudioEditorSurface = (this as unknown as { editor: AudioEditorSurface }).editor;
        const factories: Record<string, AudioUINodeViewFactory> | null = this.options?.addNodeView?.call(this) ?? null;
        return {
            audio: buildAudioNodeView('audio', this.options, editor, factories?.['audio'] ?? null),
            audioInline: buildAudioNodeView('audioInline', this.options, editor, null)
        };
    }
});
