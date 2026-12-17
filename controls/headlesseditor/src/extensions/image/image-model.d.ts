import { defineExtension } from '../../core/extensions/define-extension';
import { NodeSelection, PMEditorState, PMPlugin, PMSelection, TextSelection, PMEditorView, PMNode, PMNodeType, PMResolvedPos, PMTransaction } from '../../pm/pm-guard';
import type { NodeDefinition } from '../../core/schema/types/node-definition';
import type { AttributeDefinition } from '../../core/schema/types/attribute-definition';
import { NodeContent } from '../../core/schema/types/content-expression';
import type { Command } from '../../core/commands/types';
import type { ExtensionDefinition, NodeDOMDescriptor, DOMOutputDescriptor, ExtensionDOMSpecs, ExtensionScope, NodeViewConstructor } from '../../core/extensions/types';
import { insertImageCommand, removeImageCommand, updateImageCommand, setImageAlignCommand, setImageWrapCommand, setImageDisplayCommand, setImageDimensionCommand, addCaptionCommand, removeCaptionCommand, toggleCaptionCommand } from './commands/index';
import { ResizableNodeView } from '../../core/nodeviews/resizable-node-view';
import { getUploadIdAtPosition, IMAGE_UPLOAD_ASSOCIATED } from './plugins/image-upload-plugin';
import type { ResizableNodeViewOptions, ResizableNodeViewDirection } from '../../core/nodeviews/resizable-node-view.types';
import type { UploadState, UploadStatus, UploadStateRegistry } from '../../core/services/upload-state-registry';
import type { HeadlessEditor } from '../../headless-editor/headless-editor';
import { RESIZE_START, RESIZING, RESIZE_STOP } from '../../core/events/event-names';
import type { ResizeStartEventArgs, ResizingEventArgs, ResizeStopEventArgs } from '../../core/events/public-events/user-events';
import { indentAttribute } from '../common/indent-attributes';
import { readElementDimension } from '../../core/utils/css-declarations';
import { mergeIndentStyle } from '../common/indent-attributes';

/**
* Top-level configuration options consumed by the Image extension.
*/

export interface ImageOptionsModel {
    /** Allow pasted/dropped images to keep their base64 payload as `src`. */
    allowBase64?: boolean;
    /** Static HTML attributes merged onto every rendered `<img>` element. */
    htmlAttributes?: Record<string, string>;
    /** How inserted images should be persisted. */
    saveFormat?: SaveFormatType;
    /** Default display mode for newly inserted images. */
    display?: ImageDisplayMode;
    /** Default horizontal alignment for newly inserted images. */
    align?: ImageAlign;
    /** Default text wrapping for newly inserted images. */
    wrap?: ImageWrap;
    /**
    * Configures image resizing behavior for block and inline images.
    *
    * When enabled, resize handles are added to both `image` and `imageInline`
    * node views. Consumers can configure the available resize directions,
    * minimum dimensions, and aspect-ratio preservation.
    *
    * Resizing emits the `resizeStart`, `resizing`, and `resizeStop` lifecycle
    * events. The final width and height are persisted to the image attributes
    * when resizing is completed.
    *
    * @default
    * `{ enabled: true, alwaysPreserveAspectRatio: true }`
    *
    * @see ImageResizeOptions
    */
    resize?: ImageResizeOptions | false;
    /**
    * Optional custom NodeView UI factory for rendering product-supplied
    * status UI around block image nodes (upload progress, badges, etc.).
    *
    * Invoked once per editor mount (never per-node remount — same factory
    * discipline as the CodeBlock `addNodeView`). The returned record is
    * keyed by node type name; the `image` (block) and `imageInline`
    * entries are consumed. An inline image with a contribution is wrapped in
    * a `span.e-img-inline-host` that also holds the UI slot; without one the
    * inline DOM is unchanged.
    * The extension continues to own the `<img>` structure, composition,
    * and lifecycle — the product contributes only its UI subtree.
    */
    addNodeView?: () => Record<string, ImageUINodeViewFactory>;
}

/**
* Resizable behavior configuration supplied to the image extension.
*
* Lets consumers configure which directions are resizable, the lower size
* bound, and whether the image's aspect ratio should always be preserved.
*/

export interface ImageResizeOptionsModel {
    /**
    * Master switch. When `false`, the resizable engine never mounts handles
    * on image node views (no-op for that view).
    */
    enabled: boolean;
    /**
    * Whitelist of resize directions to render handles for. When omitted,
    * the engine default (`top-left`, `top-right`, `bottom-left`,
    * `bottom-right`) is used.
    */
    directions?: ResizableNodeViewDirection[];
    /**
    * Minimum allowed width in pixels during a resize drag.
    * Falls back to the engine default (8 px) when `undefined`.
    */
    minWidth?: number;
    /**
    * Minimum allowed height in pixels during a resize drag.
    * Falls back to the engine default (8 px) when `undefined`.
    */
    minHeight?: number;
    /**
    * When `true`, the engine preserves the image's aspect ratio on every
    * resize handle. When `false`, holding `Shift` toggles aspect lock
    * interactively.
    */
    alwaysPreserveAspectRatio?: boolean;
}

/**
* UI contribution returned by the product's per-node factory.
* The extension composes this into the final NodeView; the product never
* owns or recreates the image structure itself.
*/

export interface ImageUIContributionModel {
    /** Product-owned UI element (progress bar, status badge, controls, etc.). */
    dom: HTMLElement;
    /** Slot placement relative to the image. Default `'top-right'`. */
    placement?: ImageUIPlacement;
}

/**
* Payload for the `insertImage` command.
*
* Inserts one or more images at the current cursor position. Can accept a single
* image payload or an array of payloads for batch insertion.
*
* @example
* ```typescript
* // Insert a single image
* editor.commands.insertImage({
*   src: 'https://example.com/image.png',
*   alt: 'Example image',
*   width: 400,
*   height: 300
* });
*
* // Insert multiple images
* editor.commands.insertImage([
*   { src: 'image1.png', alt: 'First image' },
*   { src: 'image2.png', alt: 'Second image' }
* ]);
* ```
*/

export interface InsertImagePayloadModel {
    /** Image source URL (HTTP, HTTPS, or data URI). */
    src: string;
    /** Alternative text displayed when image fails to load (accessibility). */
    alt?: string;
    /** Title text shown in image tooltip. */
    title?: string;
    /** Image width in pixels (constrained by editor max-width). */
    width?: number;
    /** Image height in pixels. */
    height?: number;
    /** Display mode: 'block' (standalone line) or 'inline' (flows with text). */
    display?: ImageDisplayMode;
    /** Horizontal alignment for block images: 'left', 'center', 'right', 'none'. */
    align?: ImageAlign;
    /** Text wrapping: 'left', 'right' (float), or 'none' (standalone). */
    wrap?: ImageWrap;
    /** Optional caption text displayed below the image. */
    caption?: string;
    /** Custom HTML attributes applied to the image element (e.g., data-*, class). */
    attributes?: Record<string, string>;
}

/**
* Data used when updating an existing image.
*/

export interface UpdateImagePayloadModel {
    /**
    * Data used when updating an existing image.
    */
    src?: string;
    alt?: string;
    title?: string;
    attributes?: Record<string, string>;
    width?: number;
    height?: number;
}

