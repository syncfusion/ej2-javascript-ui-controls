/**
 * Type definitions for the Audio Extension.
 *
 * @hidden
 */

import type { UploadState } from '../../core/services/upload-state-registry';

/**
 * Audio display modes supported by audio nodes.
 * - `block`:  audio occupies its own line inside a figure
 * - `inline`: audio flows with surrounding text
 *
 * @public
 */
export type AudioDisplayMode = 'block' | 'inline';

/**
 * Horizontal alignment of an audio player. `none` honors the editor's default text-align.
 *
 * @public
 */
export type AudioAlign = 'left' | 'center' | 'right' | 'none';

/**
 * Text wrapping behavior. Wrapped audio floats so surrounding text flows around it.
 *
 * @public
 */
export type AudioWrap = 'left' | 'right' | 'none';

/**
 * Values of the HTML `preload` attribute.
 *
 * @public
 */
export type AudioPreload = 'none' | 'metadata' | 'auto';

/**
 * Payload to insert a new audio node into the document.
 *
 * @public
 */
export interface InsertAudioPayload {
    /** Audio source: an http(s) or blob URL, a relative path, or a `data:audio/*;base64` URL when `allowBase64` is on. */
    src: string;
    /** Accessible title displayed by the audio player. */
    title?: string;
    /** Display mode. Defaults to the configured `display` option, or `block` when it is not set. */
    display?: AudioDisplayMode;
    /** Horizontal alignment. Defaults to the configured `align` option, or `none` when it is not set. */
    align?: AudioAlign;
    /** Text wrapping. Defaults to the configured `wrap` option, or `none` when it is not set. */
    wrap?: AudioWrap;
    /** Caption text for block audio. Non-blank text enables the caption; inline audio ignores this property. */
    caption?: string;
    /** Whether to show player controls. Defaults to `true`. */
    controls?: boolean;
    /** Whether to start playback automatically. Defaults to `false` and is subject to browser policy. */
    autoplay?: boolean;
    /** Whether to loop playback. Defaults to `false`. */
    loop?: boolean;
    /** Whether to start muted. Defaults to `false`. */
    muted?: boolean;
    /** Preload behavior. Defaults to the configured `preload` option, or `metadata` when it is not set. */
    preload?: AudioPreload;
    /** Non-negative playback start time in seconds. Defaults to the source URL's `#t=` fragment, or `0`. */
    start?: number;
}

/**
 * Payload to update the source or title of the selected audio. Only supplied properties change.
 *
 * @public
 */
export interface UpdateAudioPayload {
    /** Replace the source with a valid audio URL accepted by the extension's `allowBase64` option. */
    src?: string;
    /** Replace the accessible title displayed by the audio player. */
    title?: string;
}

/**
 * How a local audio file (paste, drop, file upload dialog) is stored in the document.
 * - `blob`: a `blob:` object URL (default).
 * - `base64`: a `data:audio/*;base64` URL. Only honoured when `allowBase64` is on.
 *
 * @public
 */
export type AudioSaveFormatType = 'blob' | 'base64';

/**
 * Configuration options of the Audio extension.
 *
 * @public
 */
export interface AudioOptions {
    /**
     * Allow `data:audio/*;base64` sources. When false, local files are stored as blob URLs and base64 sources
     * are rejected by the commands and dropped from loaded content.
     *
     * @default true
     */
    allowBase64?: boolean;
    /**
     * Format a local audio file is stored in. `base64` is only honoured when `allowBase64` is true; otherwise
     * the file is stored as a blob URL. Sources passed to `insertAudio` / `updateAudio` are not converted.
     *
     * @default 'blob'
     */
    saveFormat?: AudioSaveFormatType;
    /**
     * Default display mode for newly inserted audio.
     *
     * @default 'block'
     */
    display?: AudioDisplayMode;
    /**
     * Default alignment for newly inserted audio.
     *
     * @default 'none'
     */
    align?: AudioAlign;
    /**
     * Default text wrapping for newly inserted audio.
     *
     * @default 'none'
     */
    wrap?: AudioWrap;
    /**
     * Default `preload` for newly inserted audio.
     *
     * @default 'metadata'
     */
    preload?: AudioPreload;
    /**
     * Optional factory for product-supplied UI around block audio, such as upload progress.
     * Return a record keyed by node type; only the `audio` factory is used.
     */
    addNodeView?: () => Record<string, AudioUINodeViewFactory>;
}

/**
 * Product UI returned by an {@link AudioUINodeViewFactory}.
 *
 * @public
 */
export interface AudioUIContribution {
    /** Product-owned DOM element rendered in the audio UI slot. */
    dom: HTMLElement;
    /** UI slot position relative to the audio player. Defaults to `top-right`. */
    placement?: 'top-right';
    /** Called with the upload state snapshot and whenever the upload state changes. */
    onUploadState?(state: UploadState): void;
}

/**
 * Creates product-supplied UI for a rendered block audio node.
 *
 * @param attrs - Attributes of the audio node.
 * @param view - Opaque editor view reference; do not cast or modify it.
 * @param getPos - Returns the current node position, or `undefined` if the node was removed.
 * @returns The UI contribution to render with the audio node.
 *
 * @public
 */
export type AudioUINodeViewFactory = (
    attrs: Record<string, unknown>, view: unknown, getPos: () => number | undefined
) => AudioUIContribution;
