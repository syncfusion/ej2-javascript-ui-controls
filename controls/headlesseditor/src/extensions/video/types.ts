/**
 * Type definitions for the Video Extension.
 *
 * @hidden
 */

/**
 * Video display modes supported by video nodes.
 * - `block`:  video occupies its own line, like a standalone element
 * - `inline`: video flows with surrounding text
 *
 * @public
 */
export type VideoDisplayMode = 'block' | 'inline';

/**
 * Horizontal alignment for block videos. `none` honors the editor's default
 * text-align (typically left).
 *
 * @public
 */
export type VideoAlign = 'left' | 'center' | 'right' | 'none';

/**
 * Text wrapping behavior. Wrapped videos float so surrounding text flows
 * around them; `none` keeps the video on its own line.
 *
 * @public
 */
export type VideoWrap = 'left' | 'right' | 'none';

/**
 * Video source types.
 * - `html5`: Local HTML5 `<video>` with `<source>` tags
 * - `youtube`: Embedded YouTube iframe
 * - `vimeo`: Embedded Vimeo iframe
 * - `twitch`: Embedded Twitch iframe
 *
 * @public
 */
export type VideoSourceType = 'html5' | 'youtube' | 'vimeo' | 'twitch';

/**
 * Payload to insert a new video node into the document.
 *
 * @public
 */
export interface InsertVideoPayload {
    /** Video source URL: a direct file or blob URL for HTML5, the watch URL for an embedded source. */
    src: string;
    /** Source type. A plain string so documents with a newer source type still load. */
    sourceType: string;
    /** Accessible name. */
    title?: string;
    /** Display mode ('block' or 'inline'). Defaults to 'block'. */
    display?: VideoDisplayMode;
    /** Horizontal alignment. Defaults to 'none'. */
    align?: VideoAlign;
    /** Text wrapping behavior. Defaults to 'none'. */
    wrap?: VideoWrap;
    /** Initial width in pixels */
    width?: number;
    /** Initial height in pixels */
    height?: number;
    /** Caption text (block videos only). A non-empty value sets `caption: true`. */
    caption?: string | boolean;
    /** Show the player controls. Defaults to true. */
    controls?: boolean;
    /** Start playing automatically (subject to browser policy). */
    autoplay?: boolean;
    /** Loop the video. */
    loop?: boolean;
    /** Start muted. */
    muted?: boolean;
    /** Start time in seconds for sources that support it (YouTube). */
    start?: number;
    /** Custom attributes. Only `data-*`, `aria-*` and `class` are kept. */
    attributes?: Record<string, string>;
}

/**
 * Payload to update an existing video node's properties.
 *
 * Only supplied properties are updated; others are left unchanged.
 *
 * @public
 */
export interface UpdateVideoPayload {
    /** Replace the source URL. The source type is always re-derived from it. */
    src?: string;
    /** Update the accessible name. */
    title?: string;
    /** Replace the custom attributes. Only `data-*`, `aria-*` and `class` are kept. */
    attributes?: Record<string, string>;
}

/**
 * Top-level configuration options consumed by the Video extension.
 *
 * @public
 */
export interface VideoOptions {
    /** Static HTML attributes merged onto every rendered `<video>` element */
    htmlAttributes?: Record<string, string>;
    /** Default display mode for newly inserted videos */
    display?: VideoDisplayMode;
    /** Default horizontal alignment for newly inserted videos */
    align?: VideoAlign;
    /** Default text wrapping for newly inserted videos */
    wrap?: VideoWrap;
    /**
     * Configures video resizing behavior for block and inline videos.
     *
     * When enabled, resize handles are added to both `video` and `videoInline`
     * node views. Consumers can configure the available resize directions,
     * minimum dimensions, and aspect-ratio preservation.
     *
     * Resizing emits the `resizeStart`, `resizing`, and `resizeStop` lifecycle
     * events. The final width and height are persisted to the video attributes
     * when resizing is completed.
     *
     * @default `{ enabled: true, alwaysPreserveAspectRatio: true }`
     */
    resize?: VideoResizeOptions | false;
    /**
     * Optional custom NodeView UI factory for rendering product-supplied
     * status UI around block video nodes (upload progress, badges, etc.).
     */
    addNodeView?: () => Record<string, VideoUINodeViewFactory>;
    /**
     * Default `preload` for HTML5 videos: 'none' | 'metadata' | 'auto'.
     *
     * @default 'metadata'
     */
    preload?: 'none' | 'metadata' | 'auto';
    /**
     * Source types that can be inserted or switched to. Videos already in a document keep rendering their
     * stored source type.
     *
     * @default ['html5', 'youtube']
     */
    sourceTypes?: ReadonlyArray<string>;
}

/**
 * Resizable behavior configuration supplied to the video extension.
 *
 * @public
 */
export interface VideoResizeOptions {
    /** Master switch for resize handles */
    enabled: boolean;
    /** Whitelist of resize directions; defaults to all four corners */
    directions?: Array<'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'>;
    /** Minimum allowed width in pixels; defaults to 8 px */
    minWidth?: number;
    /** Minimum allowed height in pixels; defaults to 8 px */
    minHeight?: number;
    /** When true, aspect ratio is preserved during resize */
    alwaysPreserveAspectRatio?: boolean;
}

/**
 * UI factory called once per editor mount to supply custom video node views.
 *
 * The returned descriptor is merged into the video nodeview's render context
 * and supports upload progress, status badges, or other product UI.
 *
 * @public
 */
export interface VideoUIContribution {
    dom: HTMLElement;
    placement?: 'top-right';
    onUploadState?(state: import('../../core/services/upload-state-registry').UploadState): void;
}

/**
 * Creates a custom UI contribution for a rendered video node.
 *
 * @public
 */
export type VideoUINodeViewFactory = (
    attrs: Record<string, unknown>, view: unknown, getPos: () => number | undefined
) => VideoUIContribution;
