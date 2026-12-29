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
 * Image display modes supported by image nodes.
 * - `block`:  image occupies its own line, like a standalone figure
 * - `inline`: image flows with surrounding text
 */
export type ImageDisplayMode = 'block' | 'inline';

/**
 * Horizontal alignment for block images. `none` honors the editor's default
 * text-align (typically left).
 */
export type ImageAlign = 'left' | 'center' | 'right' | 'none';

/**
 * Text wrapping behavior. Wrapped images float so surrounding text flows
 * around them; `none` keeps the image on its own line.
 */
export type ImageWrap = 'left' | 'right' | 'none';

/**
 * Persistence format used when the editor saves an image reference.
 * - `blob`:   store as a Blob URL (recommended; survives serialization)
 * - `base64`: inline as `data:image/...;base64,...` (portable but heavy)
 */
export type SaveFormatType = 'blob' | 'base64';

/** Event published by the upload plugin when an existing image is associated with an upload. */
type AssociationEvent = { type: string; payload: unknown };

/**
 * Top-level configuration options consumed by the Image extension.
 */
export interface ImageOptions {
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
export interface ImageResizeOptions {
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
 * Placement of the product UI slot relative to the image.
 * Applied by the extension via a stable CSS class on the UI slot element.
 */
export type ImageUIPlacement =
    'top-left' | 'top-center' | 'top-right'
    | 'center-left' | 'center' | 'center-right'
    | 'bottom-left' | 'bottom-center' | 'bottom-right';

/**
 * Upload state delivered to product image UI.
 * Image-specific re-export of the generic runtime `UploadState` — the
 * registry itself stays image-agnostic.
 */
export type ImageUploadState = UploadState;

/**
 * Upload status lifecycle delivered to product image UI.
 */
export type ImageUploadStatus = UploadStatus;

/**
 * UI contribution returned by the product's per-node factory.
 * The extension composes this into the final NodeView; the product never
 * owns or recreates the image structure itself.
 */
export interface ImageUIContribution {
    /** Product-owned UI element (progress bar, status badge, controls, etc.). */
    dom: HTMLElement;
    /** Slot placement relative to the image. Default `'top-right'`. */
    placement?: ImageUIPlacement;
    /**
     * Push callback invoked on every upload-state change for this image.
     * Receives an immediate snapshot at NodeView construction and every
     * subsequent runtime update. Progress updates never touch the document.
     */
    onUploadState?(state: ImageUploadState): void;
    /** Called when the NodeView is destroyed so the product can clean up widgets. */
    destroy?(): void;
}

/**
 * Per-node factory supplied through `ImageOptions.addNodeView`.
 * Same shape as the extension NodeView constructor contract.
 */
export type ImageUINodeViewFactory = (
    attrs: Record<string, unknown>,
    view: unknown,
    getPos: () => number | undefined
) => ImageUIContribution;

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
export interface InsertImagePayload {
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
export interface UpdateImagePayload {
    // Updated image source URL.
    src?: string;
    // Updated alternative text.
    alt?: string;
    // Updated image title text.
    title?: string;
    // Updated custom HTML attributes.
    attributes?: Record<string, string>;
    // Updated image width.
    width?: number;
    // Updated image height.
    height?: number;
}

/**
 * Creates the schema attributes shared by block and inline image nodes.
 *
 * @returns {AttributeDefinition[]} Image node attribute definitions.
 */
function makeImageAttrs(): AttributeDefinition[] {
    return [
        { name: 'id', type: 'string', default: '' },
        { name: 'src', type: 'string', default: '' },
        { name: 'alt', type: 'string', default: '' },
        { name: 'title', type: 'string', default: '' },
        { name: 'width', type: 'number', default: null },
        { name: 'height', type: 'number', default: null },
        { name: 'display', type: 'string', default: 'block' },
        { name: 'align', type: 'string', default: 'none' },
        { name: 'wrap', type: 'string', default: 'none' },
        { name: 'caption', type: 'boolean', default: false },
        { name: 'attributes', type: 'string', default: '' },
        indentAttribute
    ];
}

/**
 * Shared attribute extraction for the figure and inline image parse rules.
 * Extracts image attributes from an image element.
 *
 * @param {HTMLImageElement} imageElement Image element to inspect.
 * @returns {object} Parsed image attributes. The `display` value is always
 * `'inline'`; block-image callers override it with `'block'`.
 */
function parseImageAttributes(imageElement: HTMLImageElement): Record<string, unknown> {
    // Get the CSS classes applied to the image.
    const imageClassNames: string = imageElement.getAttribute('class') ?? '';
    // Resolve the image wrapping mode from the applied CSS classes.
    let imageWrap: ImageWrap = 'none';
    if (imageClassNames.indexOf('e-img-wrap-left') !== -1) {
        imageWrap = 'left';
    } else if (imageClassNames.indexOf('e-img-wrap-right') !== -1) {
        imageWrap = 'right';
    }
    // Resolve the image alignment from the applied CSS classes.
    let imageAlignment: ImageAlign = 'none';
    if (imageClassNames.indexOf('e-img-align-left') !== -1) {
        imageAlignment = 'left';
    } else if (imageClassNames.indexOf('e-img-align-center') !== -1) {
        imageAlignment = 'center';
    } else if (imageClassNames.indexOf('e-img-align-right') !== -1) {
        imageAlignment = 'right';
    }
    return {
        // Image source URL.
        src: imageElement.getAttribute('src') ?? '',
        // Alternative text for accessibility.
        alt: imageElement.getAttribute('alt') ?? '',
        // Image width.
        width: readElementDimension(imageElement, 'width'),
        // Image height.
        height: readElementDimension(imageElement, 'height'),
        // Image title text.
        title: imageElement.getAttribute('title') ?? '',
        // Parsed image display mode.
        display: 'inline',
        // Parsed image alignment.
        align: imageAlignment,
        // Parsed image wrapping.
        wrap: imageWrap
    };
}

/**
 * Parses a block image and preserves layout classes from its container.
 *
 * @param {*} container Block image container element.
 * @returns {*} Parsed block image attributes, or false when no image exists.
 */
function parseBlockImageAttributes(container: HTMLElement): Record<string, unknown> | false {
    const images: NodeListOf<HTMLImageElement> = container.querySelectorAll('img');
    if (images.length !== 1) {
        return false;
    }
    const imageElement: HTMLImageElement = images[0];
    const parsedAttrs: Record<string, unknown> = parseImageAttributes(imageElement);
    const containerClassNames: string = container.getAttribute('class') ?? '';
    let imageAlignment: ImageAlign = parsedAttrs['align'] as ImageAlign;
    if (containerClassNames.indexOf('e-img-align-left') !== -1) {
        imageAlignment = 'left';
    } else if (containerClassNames.indexOf('e-img-align-center') !== -1) {
        imageAlignment = 'center';
    } else if (containerClassNames.indexOf('e-img-align-right') !== -1) {
        imageAlignment = 'right';
    }
    let imageWrap: ImageWrap = parsedAttrs['wrap'] as ImageWrap;
    if (containerClassNames.indexOf('e-img-wrap-left') !== -1) {
        imageWrap = 'left';
    } else if (containerClassNames.indexOf('e-img-wrap-right') !== -1) {
        imageWrap = 'right';
    }
    return {
        ...parsedAttrs,
        display: 'block',
        align: imageAlignment,
        wrap: imageWrap
    };
}

/**
 * DOM serializer and parser for block image nodes.
 *
 * Converts image nodes to their DOM representation and back, preserving
 * `src`, `alt`, `width`, `height`, and alignment/wrap metadata.
 */
const imageBlockDescriptor: NodeDOMDescriptor = {
    /**
     * Converts a block image node into its DOM representation.
     *
     * @param {*} imageAttributes Image node attributes.
     * @param {boolean} hasContent Whether the image contains caption content.
     * @returns {DOMOutputDescriptor} DOM descriptor for the block image.
     */
    toDOM(imageAttributes: Record<string, unknown>, hasContent: boolean = false): DOMOutputDescriptor {
        // Get the image source.
        const imageSource: string = String(imageAttributes['src'] ?? '');
        // Get the image alternative text.
        const imageAltText: string = String(imageAttributes['alt'] ?? '');
        // Get the image title.
        const imageTitle: string = String(imageAttributes['title'] ?? '');
        // Get the image width.
        const imageWidth: string | null = imageAttributes['width'] ? String(imageAttributes['width']) : null;
        // Get the image height.
        const imageHeight: string | null = imageAttributes['height'] ? String(imageAttributes['height']) : null;
        // Get the image alignment.
        const imageAlignment: string = String(imageAttributes['align'] ?? 'none');
        // Get the image wrapping mode.
        const imageWrap: string = String(imageAttributes['wrap'] ?? 'none');
        // Build figure CSS classes from image layout attributes.
        const figureClassNames: string[] = ['e-img-figure'];
        if (imageWrap !== 'none') {
            figureClassNames.push(`e-img-wrap-${imageWrap}`);
        }
        if (imageAlignment !== 'none') {
            figureClassNames.push(`e-img-align-${imageAlignment}`);
        }
        // Build the image HTML attributes.
        const imageHtmlAttributes: Record<string, string> = {
            class: 'e-img-core-element e-img-block'
        };
        if (imageSource) {
            imageHtmlAttributes['src'] = imageSource;
        }
        if (imageAltText) {
            imageHtmlAttributes['alt'] = imageAltText;
        }
        if (imageTitle) {
            imageHtmlAttributes['title'] = imageTitle;
        }
        if (imageWidth) {
            imageHtmlAttributes['width'] = imageWidth;
        }
        if (imageHeight) {
            imageHtmlAttributes['height'] = imageHeight;
        }
        // Render the image inside a figure element, optionally with a figcaption.
        const figureAttrs: Record<string, unknown> = mergeIndentStyle(
            { class: figureClassNames.join(' ') },
            imageAttributes['indent']
        );
        const figureDescriptor: unknown[] = [
            'figure',
            figureAttrs,
            ['img', imageHtmlAttributes]
        ];
        if (hasContent || imageAttributes['caption'] === true) {
            figureDescriptor.push(['figcaption', { class: 'e-img-figcaption' }, 0]);
        }
        return figureDescriptor as DOMOutputDescriptor;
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
                const parsedAttrs: Record<string, unknown> | false = parseBlockImageAttributes(figure);
                return parsedAttrs ? { ...parsedAttrs, display: 'block', caption: true } : false;
            }
        },
        {
            tag: 'figure',
            getAttrs: (dom: unknown): Record<string, unknown> | false => {
                const figure: HTMLElement = dom as HTMLElement;
                const images: NodeListOf<HTMLImageElement> = figure.querySelectorAll('img');
                if (images.length !== 1 || figure.querySelector('figcaption')) {
                    return false;
                }
                const parsedAttrs: Record<string, unknown> | false = parseBlockImageAttributes(figure);
                return parsedAttrs ? { ...parsedAttrs, display: 'block' } : false;
            }
        },
        {
            tag: 'img',
            getAttrs: (dom: unknown): Record<string, unknown> | false => {
                const image: HTMLImageElement = dom as HTMLImageElement;

                const displayProperty: string = image.style.display;
                if (image.closest('figure') || displayProperty !== 'block') {
                    return false;
                }

                const container: HTMLDivElement = document.createElement('div');
                container.appendChild(image.cloneNode(true));

                const parsedAttrs: Record<string, unknown> | false = parseBlockImageAttributes(container);

                return parsedAttrs
                    ? { ...parsedAttrs, display: 'block' }
                    : false;
            }
        }
    ]
};

/**
 * DOM serializer and parser for inline image nodes.
 *
 * Inline images are emitted directly as `<img>` elements (no wrapper),
 * relying on CSS classes to apply layout plus wrapping behavior.
 */
const imageInlineDescriptor: NodeDOMDescriptor = {
    /**
     * Converts an inline image node into its DOM representation.
     *
     * @param {*} imageAttributes Image node attributes.
     * @returns {DOMOutputDescriptor} DOM descriptor for the inline image.
     */
    toDOM(imageAttributes: Record<string, unknown>): DOMOutputDescriptor {
        // Get the image source.
        const imageSource: string = String(imageAttributes['src'] ?? '');
        // Get the image alternative text.
        const imageAltText: string = String(imageAttributes['alt'] ?? '');
        // Get the image title.
        const imageTitle: string = String(imageAttributes['title'] ?? '');
        // Get the image width.
        const imageWidth: string | null = imageAttributes['width'] ? String(imageAttributes['width']) : null;
        // Get the image height.
        const imageHeight: string | null = imageAttributes['height'] ? String(imageAttributes['height']) : null;
        // Get the image alignment.
        const imageAlignment: string = String(imageAttributes['align'] ?? 'none');
        // Get the image wrapping mode.
        const imageWrap: string = String(imageAttributes['wrap'] ?? 'none');
        // Build CSS classes for the inline image element.
        const imageClassNames: string[] = [
            'e-img-inline',
            'e-img-core-element'
        ];
        if (imageAlignment !== 'none') {
            imageClassNames.push(`e-img-align-${imageAlignment}`);
        }
        if (imageWrap !== 'none') {
            imageClassNames.push(`e-img-wrap-${imageWrap}`);
        }
        // Build the image HTML attributes.
        const imageHtmlAttributes: Record<string, string> = {
            class: imageClassNames.join(' ')
        };
        if (imageSource) {
            imageHtmlAttributes['src'] = imageSource;
        }
        if (imageAltText) {
            imageHtmlAttributes['alt'] = imageAltText;
        }
        if (imageTitle) {
            imageHtmlAttributes['title'] = imageTitle;
        }
        if (imageWidth) {
            imageHtmlAttributes['width'] = imageWidth;
        }
        if (imageHeight) {
            imageHtmlAttributes['height'] = imageHeight;
        }
        // Render the inline image element.
        return ['img', imageHtmlAttributes];
    },
    parseDOM: [
        {
            tag: 'img',

            /**
             * Converts an inline image element into image node attributes.
             *
             * @param {*} dom Inline image element.
             * @returns {*} Parsed image attributes.
             */
            getAttrs: (dom: unknown): Record<string, unknown> | false => {
                const displayProperty: string = (dom as HTMLElement).style.display;
                if ((dom as HTMLElement).closest('figure') || displayProperty === 'block') {
                    return false;
                }
                return parseImageAttributes(dom as HTMLImageElement);
            }
        }
    ]
};

/**
 * Image extension for the Syncfusion Headless Editor.
 *
 * Registers the schema, commands, DOM serializers, and optional NodeView-backed
 * resize behavior for both block and inline images. Supports display modes
 * (block/inline), alignment, text wrapping, captions, and persistence formats
 * (blob/base64).
 *
 * **Contributes:**
 * - `image` node — block image rendering with optional caption support
 * - `imageInline` node — inline image flowing with surrounding text
 * - `insertImage` command for adding images to the document
 * - `updateImage` / `removeImage` commands for lifecycle management
 * - `setImageAlign` / `setImageWrap` / `setImageDisplay` commands for layout control
 * - `setDimension` command for resizing images programmatically
 * - `addCaption` / `removeCaption` / `toggleCaption` commands for figure captions
 * - Optional drag-to-resize handles when `resize.enabled` is true
 *
 * **Resize events:**
 * - `resize-start` → ResizeStartEventArgs
 * - `resizing`     → ResizingEventArgs
 * - `resize-stop`  → ResizeStopEventArgs
 *
 * @type {ExtensionDefinition}
 *
 * @example
 * ```typescript
 * // Create editor with image extension and resize support
 * const editor = HeadlessEditor.create({
 *   extensions: [basicExtensions, imageExtension.configure({
 *     display: 'block',
 *     resize: { enabled: true, directions: ['corner', 'side'] }
 *   })]
 * });
 *
 * // Insert image at current position
 * editor.commands.insertImage({
 *   src: 'https://example.com/photo.png',
 *   alt: 'Example photo',
 *   width: 400
 * });
 *
 * // Update image attributes
 * editor.commands.updateImage({ alt: 'Updated alt text' });
 *
 * // Set alignment and wrap
 * editor.commands.setImageAlign({ align: 'center' });
 * editor.commands.setImageWrap({ wrap: 'left' });
 *
 * // Toggle caption on selected image
 * editor.commands.toggleCaption();
 * ```
 *
 * @see ImageOptions for configuration options
 * @see insertImageCommand for direct command usage
 */
export const imageExtension: ExtensionDefinition = defineExtension({
    /**
     * Unique extension identifier used by the registry/dependency graph.
     */
    name: 'image',
    /** Extension execution priority. Higher values run first. */
    priority: 100,
    /**
     * Provides default {@link ImageOptions} when the host doesn't supply them.
     *
     * @returns {ImageOptions} Default image extension options.
     */
    defineOptions(): ImageOptions {
        return {
            allowBase64: true,
            htmlAttributes: {},
            saveFormat: 'blob',
            display: 'block',
            align: 'none',
            wrap: 'none',
            resize: {
                enabled: true,
                alwaysPreserveAspectRatio: true
            }
        };
    },

    /**
     * Registers block (`image`) and inline (`imageInline`) image node definitions.
     *
     * @returns {NodeDefinition[]} Array of node definitions registered by this extension.
     */
    nodes(): NodeDefinition[] {
        // Create the shared image node attributes.
        const imageAttributes: AttributeDefinition[] = makeImageAttrs();
        // Block Image Schema Node Definition
        const blockImageNode: NodeDefinition = {
            name: 'image',
            group: 'block',
            content: NodeContent.inline().zeroOrMore(),
            attrs: imageAttributes
        };
        // Inline Image Schema Node Definition
        const inlineImageNode: NodeDefinition = {
            name: 'imageInline',
            group: 'inline',
            inline: true,
            attrs: imageAttributes
        };
        // Return both node definitions.
        return [
            blockImageNode,
            inlineImageNode
        ];
    },

    /**
     * Returns the commands provided by this extension: insert, remove, update,
     * align, and wrap. Used by the toolbar to wire image-related actions.
     *
     * @returns {Command[]} Command list registered by the image extension.
     */
    commands(): Command[] {
        return [
            insertImageCommand,
            removeImageCommand,
            updateImageCommand,
            setImageAlignCommand,
            setImageWrapCommand,
            setImageDisplayCommand,
            setImageDimensionCommand,
            addCaptionCommand,
            removeCaptionCommand,
            toggleCaptionCommand
        ];
    },

    plugins(): readonly PMPlugin[] {
        // Register ProseMirror event handlers for image and caption interaction.
        return [new PMPlugin({
            props: {
                // Move the cursor out of an image caption when Enter is pressed.
                handleKeyDown(view: PMEditorView, event: KeyboardEvent): boolean {
                    // Continue only for plain Enter; leave modified Enter shortcuts to the editor.
                    if (event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) {
                        return false;
                    }
                    // Read the current editor selection.
                    const selection: PMSelection = view.state.selection;
                    // Caption navigation applies only to an empty text cursor selection.
                    if (!(selection instanceof TextSelection) || !selection.empty) {
                        return false;
                    }
                    // Start from the cursor position and search upward for a captioned image.
                    const $from: PMResolvedPos = selection.$from;
                    // Store the depth of the nearest captioned image ancestor.
                    let imageDepth: number = -1;
                    // Walk from the cursor's deepest ancestor toward the document root.
                    for (let depth: number = $from.depth; depth >= 0; depth--) {
                        // Read the node at the current ancestor depth.
                        const ancestor: PMNode = $from.node(depth);
                        // Stop when the ancestor is a block image with captions enabled.
                        if (ancestor.type.name === 'image' && ancestor.attrs['caption'] === true) {
                            imageDepth = depth;
                            break;
                        }
                    }
                    // If the cursor is not inside a captioned image, do nothing.
                    if (imageDepth === -1) {
                        return false;
                    }
                    // Resolve the document position immediately before the image node.
                    const imagePosition: number = $from.before(imageDepth);
                    // Read the image node at that position.
                    const imageNode: PMNode | null = view.state.doc.nodeAt(imagePosition);
                    // Abort if the document no longer contains the expected image node.
                    if (!imageNode) {
                        return false;
                    }
                    // Calculate the position immediately after the image node.
                    const afterImage: number = imagePosition + imageNode.nodeSize;
                    // Begin a transaction that will move the cursor after the image.
                    let transaction: PMTransaction = view.state.tr;
                    // If content already follows the image, inspect the next block.
                    if (afterImage < transaction.doc.content.size) {
                        // Read the node immediately after the image.
                        const nextBlock: PMNode | null = transaction.doc.nodeAt(afterImage);
                        // Place the cursor at the start of the next text block when possible.
                        if (nextBlock && nextBlock.isTextblock) {
                            transaction.setSelection(TextSelection.create(transaction.doc, afterImage + 1));
                        } else {
                            // Otherwise find the nearest valid selection position after the image.
                            transaction.setSelection(PMSelection.near(transaction.doc.resolve(afterImage), 1));
                        }
                    } else {
                        // No node follows the image, so create a paragraph for continued editing.
                        const paragraphType: PMNodeType | undefined = transaction.doc.type.schema.nodes['paragraph'];
                        // The schema must provide a paragraph node to continue after the image.
                        if (!paragraphType) {
                            return false;
                        }
                        // Create an empty valid paragraph node.
                        const paragraph: PMNode | null = paragraphType.createAndFill();
                        // Abort if the schema cannot create a valid paragraph.
                        if (!paragraph) {
                            return false;
                        }
                        // Insert the paragraph immediately after the image.
                        transaction = transaction.insert(afterImage, paragraph);
                        // Place the cursor inside the newly inserted paragraph.
                        transaction.setSelection(PMSelection.near(transaction.doc.resolve(afterImage + 1), 1));
                    }
                    // Apply the cursor movement to the editor.
                    view.dispatch(transaction);
                    // Prevent the browser from inserting a line break inside the caption.
                    event.preventDefault();
                    // Report that this key event was handled by the plugin.
                    return true;
                },
                // Select the complete image node when the user clicks its image element.
                handleClickOn(
                    // Current editor view used to dispatch the node selection.
                    view: PMEditorView,
                    // Position supplied by ProseMirror for the clicked descendant.
                    _pos: number,
                    // Node that was clicked.
                    node: PMNode,
                    // Document position of the clicked node.
                    nodePos: number,
                    // Browser mouse event that triggered the click.
                    event: MouseEvent,
                    // Whether the click directly targeted the image node.
                    direct: boolean
                ): boolean {
                    // Handle only direct clicks on block or inline image nodes.
                    if (!direct || (node.type.name !== 'image' && node.type.name !== 'imageInline')) {
                        return false;
                    }
                    // Read the original click target so caption clicks can remain editable.
                    const target: EventTarget | null = event.target;
                    // Caption clicks can target the element or its text node. Normalize
                    // either target so the image is not selected while editing text.
                    const targetElement: Element | null = target instanceof Element
                        ? target : target instanceof Text ? target.parentElement : null;
                    // Keep normal caption text selection instead of selecting the image.
                    if (targetElement && targetElement.closest('.e-img-figcaption')) {
                        return false;
                    }
                    // Select the entire image node in ProseMirror.
                    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, nodePos)));
                    // Report that this click event was handled.
                    return true;
                }
            }
        })];
    },

    /**
     * Registers DOM serializers and parsers for image nodes.
     *
     * @param {ExtensionScope<ImageOptions>} this - Extension scope carrying configured options.
     * @returns {ExtensionDOMSpecs} DOM specs to merge into the editor's DOM handling.
     */
    domSpecs(this: ExtensionScope<ImageOptions>): ExtensionDOMSpecs {
        const extra: Readonly<Record<string, string>> = this.options?.htmlAttributes ?? {};
        // Merge user attributes onto the <img> element (generated attributes win; classes are combined).
        const withExtra: (spec: unknown) => unknown = (spec: unknown): unknown => {
            if (!Array.isArray(spec)) {
                return spec;
            }
            if (spec[0] === 'img') {
                const generated: Record<string, string> = spec[1] as Record<string, string>;
                const merged: Record<string, string> = { ...extra, ...generated };
                if (extra['class']) {
                    merged['class'] = `${extra['class']} ${generated['class'] ?? ''}`.trim();
                }
                if (extra['style'] && generated['style']) {
                    merged['style'] = `${extra['style']}; ${generated['style']}`;
                }
                return ['img', merged];
            }
            return spec.map(withExtra);
        };
        const wrap: (descriptor: NodeDOMDescriptor) => NodeDOMDescriptor = (descriptor: NodeDOMDescriptor): NodeDOMDescriptor => ({
            ...descriptor,
            toDOM: (attrs: Record<string, unknown>, hasContent?: boolean): DOMOutputDescriptor =>
                withExtra((descriptor.toDOM as (a: Record<string, unknown>, c?: boolean) =>
                DOMOutputDescriptor)(attrs, hasContent)) as DOMOutputDescriptor
        });
        return {
            nodes: {
                image: wrap(imageBlockDescriptor),
                imageInline: wrap(imageInlineDescriptor)
            }
        };
    },

    /**
     * Registers custom node views.
     *
     * @param {ExtensionScope<ImageOptions>} this - Extension scope carrying the editor instance.
     * @returns {Record<string, NodeViewConstructor>} Node view constructors keyed by node
     * type name.
     */
    nodeViews(this: ExtensionScope<ImageOptions>): Record<string, NodeViewConstructor> {
        const resize: ImageResizeOptions | false | undefined = this.options?.resize;
        const uiFactories: Record<string, ImageUINodeViewFactory> | null = this.options?.addNodeView?.call(this) ?? null;
        const blockUiFactory: ImageUINodeViewFactory | null = (uiFactories && uiFactories['image']) || null;
        const inlineUiFactory: ImageUINodeViewFactory | null = (uiFactories && uiFactories['imageInline']) || null;
        const hasResize: boolean = !!(resize && resize.enabled);
        if (!hasResize && !blockUiFactory && !inlineUiFactory) {
            return {};
        }
        const readOnlyRef: () => boolean = (): boolean => {
            try {
                return !!(this as unknown as { editor: { config: { readOnly?: boolean } } }).editor.config?.readOnly;
            } catch {
                return false;
            }
        };
        type EditorSurface = {
            config: { readOnly?: boolean };
            commands: { updateImage: (payload: { width: number; height: number }) => boolean };
            eventBus: {
                publish<T>(event: { type: string; payload: T }): void;
                subscribe(eventType: string, handler: (event: { type: string; payload: unknown }) => void): { dispose(): void };
            };
        };
        const editor: EditorSurface = (this as unknown as { editor: EditorSurface }).editor;
        const buildCtor: (nodeType: string) => NodeViewConstructor = (nodeType: string): NodeViewConstructor => {
            return (attrs: Record<string, unknown>, _view: unknown, _getPos: () => number | undefined, hasContent: boolean = false) => {
                hasContent = hasContent || attrs['caption'] === true;
                const img: HTMLImageElement = document.createElement('img');
                if (nodeType === 'imageInline') {
                    img.classList.add('e-img-inline', 'e-img-core-element');
                } else {
                    img.classList.add('e-img-core-element', 'e-img-block');
                }
                img.draggable = false;

                // Helper to sync standard image attributes (src, alt, title, width, height).
                const syncImageAttrs: (attrSet: Record<string, unknown>) => void = (attrSet: Record<string, unknown>): void => {
                    if (typeof attrSet['src'] === 'string') {
                        img.setAttribute('src', attrSet['src']);
                    }
                    if (typeof attrSet['alt'] === 'string') {
                        img.setAttribute('alt', attrSet['alt']);
                    }
                    if (typeof attrSet['title'] === 'string') {
                        img.setAttribute('title', attrSet['title']);
                    }

                    const imageWidth: number | null | undefined = attrSet['width'] as number | null | undefined;
                    const imageHeight: number | null | undefined = attrSet['height'] as number | null | undefined;
                    if (typeof imageWidth === 'number' && imageWidth > 0) {
                        img.style.width = `${imageWidth}px`;
                    }
                    if (typeof imageHeight === 'number' && imageHeight > 0) {
                        img.style.height = `${imageHeight}px`;
                    }
                };

                const configuredAttrs: Readonly<Record<string, string>> = this.options?.htmlAttributes ?? {};
                for (const key of Object.keys(configuredAttrs)) {
                    if (key === 'class') {
                        img.classList.add(...configuredAttrs[key as string].split(/\s+/).filter(Boolean));
                    } else if (key === 'style') {
                        img.style.cssText = `${img.style.cssText} ${configuredAttrs[key as string]}`;
                    } else {
                        img.setAttribute(key, configuredAttrs[key as string]);
                    }
                }

                const htmlAttrs: Record<string, unknown> = (attrs['attributes'] as Record<string, unknown> | undefined) ?? {};
                for (const key of Object.keys(htmlAttrs)) {
                    const value: unknown = htmlAttrs[key as string];
                    if (value !== null && value !== undefined) {
                        img.setAttribute(key, String(value));
                    }
                }

                syncImageAttrs(attrs);

                // ── Product UI contribution (block and inline images) ──
                let contribution: ImageUIContribution | null = null;
                let unsubscribe: (() => void) | null = null;
                const uiFactory: ImageUINodeViewFactory | null = nodeType === 'image' ? blockUiFactory : inlineUiFactory;
                if (uiFactory) {
                    contribution = uiFactory(attrs, _view, _getPos);
                    const uiElement: HTMLElement = contribution.dom;
                    // Non-editable UI chrome so interactions never reach PM.
                    uiElement.setAttribute('contenteditable', 'false');
                }

                // ── Image host element: resize engine DOM or the bare <img> ──
                let imageHost: HTMLElement;
                let resizable: ResizableNodeView | null = null;
                let resizeOriginalWidth: number = 0;
                let resizeOriginalHeight: number = 0;
                if (hasResize) {
                    const behavior: ResizableNodeViewOptions = {
                        directions: (resize as ImageResizeOptions).directions,
                        min: {
                            width: (resize as ImageResizeOptions).minWidth,
                            height: (resize as ImageResizeOptions).minHeight
                        },
                        preserveAspectRatio: (resize as ImageResizeOptions).alwaysPreserveAspectRatio
                    };
                    resizable = new ResizableNodeView({
                        element: img,
                        options: behavior,
                        onResizeStart: (width: number, height: number): boolean => {
                            resizeOriginalWidth = width;
                            resizeOriginalHeight = height;
                            const args: ResizeStartEventArgs = {
                                element: img,
                                nodeType,
                                currentWidth: width,
                                currentHeight: height,
                                cancel: false
                            };
                            if (editor.config.readOnly) {
                                return true;
                            }
                            editor.eventBus.publish({ type: RESIZE_START, payload: args });
                            return args.cancel;
                        },
                        onResize: (width: number, height: number): void => {
                            const args: ResizingEventArgs = {
                                element: img,
                                nodeType,
                                originalWidth: resizeOriginalWidth,
                                originalHeight: resizeOriginalHeight,
                                currentWidth: width,
                                currentHeight: height
                            };
                            editor.eventBus.publish({ type: RESIZING, payload: args });
                        },
                        onResizeStop: (width: number, height: number): void => {
                            const args: ResizeStopEventArgs = {
                                element: img,
                                nodeType,
                                originalWidth: resizeOriginalWidth,
                                originalHeight: resizeOriginalHeight,
                                currentWidth: width,
                                currentHeight: height
                            };
                            editor.eventBus.publish({ type: RESIZE_STOP, payload: args });
                            try {
                                editor.commands.updateImage({
                                    width: Math.round(width),
                                    height: Math.round(height)
                                });
                            } catch {
                                // editor destroyed or command unavailable; tolerate.
                            }
                        },
                        onUpdate: (newAttrs: Record<string, unknown>): void => {
                            syncImageAttrs(newAttrs);
                        }
                    });
                    imageHost = resizable.dom;
                } else {
                    imageHost = img;
                }

                // ── Upload state bridge ──
                // The image upload plugin maintains a runtime-only
                // uploadId ↔ currentPosition map keyed through a PM PluginKey.
                // The NodeView resolves its own uploadId by position — no
                // node attr or DOM marker is involved. If the image was not
                // created through the upload path, no uploadId is found and
                // the contribution simply gets an `idle` snapshot.
                /*
                 * Subscribes the product UI to the upload associated with this
                 * node, if any. Returns true when a subscription was made. Called
                 * at construction and again from `update()`, because an upload can
                 * be associated with an image that is already in the document
                 * (see `uploadExistingImage`).
                 */
                let subscribedUploadId: string | undefined;
                const resolveUploadSubscription: () => boolean = (): boolean => {
                    if (!contribution || !contribution.onUploadState) {
                        return false;
                    }
                    const registry: UploadStateRegistry | undefined =
                        (this.editor as HeadlessEditor | undefined)?.uploadStateRegistry;
                    const view: { state: { doc: unknown } } | undefined = _view as { state: { doc: unknown } };
                    const pos: number | undefined = _getPos?.();
                    if (!registry || pos === undefined || !view) {
                        return false;
                    }
                    const pmState: PMEditorState = view.state as PMEditorState;
                    const uploadId: string | undefined = getUploadIdAtPosition(pmState, pos);
                    if (!uploadId || uploadId === subscribedUploadId) {
                        return false;
                    }
                    if (unsubscribe) {
                        // A new upload (for example a retry) replaces the previous one.
                        unsubscribe();
                    }
                    const callback: (state: ImageUploadState) => void =
                        contribution.onUploadState.bind(contribution);
                    subscribedUploadId = uploadId;
                    unsubscribe = registry.subscribe(uploadId, callback);
                    const snapshot: ImageUploadState | undefined = registry.getState(uploadId);
                    callback(snapshot ?? { status: 'idle' });
                    return true;
                };
                if (contribution && contribution.onUploadState && !resolveUploadSubscription()) {
                    contribution.onUploadState({ status: 'idle' });
                }
                // An upload can be associated with this node after it was rendered
                // (`uploadExistingImage`). The association does not change the node,
                // so ProseMirror does not call `update()`: listen for it instead.
                let associationListener: { dispose(): void } | null = null;
                if (contribution && contribution.onUploadState && editor && editor.eventBus && editor.eventBus.subscribe) {
                    const onAssociated: (event: AssociationEvent) => void = (event: AssociationEvent): void => {
                        const payload: { nodePos?: number } = (event && event.payload) as { nodePos?: number };
                        if (payload && payload.nodePos === _getPos?.()) {
                            resolveUploadSubscription();
                        }
                    };
                    associationListener = editor.eventBus.subscribe(IMAGE_UPLOAD_ASSOCIATED, onAssociated);
                }

                // ── Composition: block figure > [resizable|img] + caption + UI slot ──
                const uiSlot: HTMLElement | null = contribution
                    ? (() => {
                        // Inline images live inside text blocks, so their slot is a span.
                        const slot: HTMLElement = document.createElement(nodeType === 'image' ? 'div' : 'span');
                        slot.className = `e-img-ui-slot e-img-ui-${contribution.placement ?? 'top-right'}`;
                        slot.appendChild(contribution.dom);
                        return slot;
                    })()
                    : null;

                let nodeDom: HTMLElement;
                let captionElement: HTMLElement | null = null;
                if (nodeType === 'image') {
                    const figure: HTMLElement = document.createElement('figure');
                    figure.className = 'e-img-figure';
                    figure.appendChild(imageHost);
                    if (hasContent) {
                        captionElement = document.createElement('figcaption');
                        captionElement.className = 'e-img-figcaption';
                        figure.appendChild(captionElement);
                    }
                    if (uiSlot) {
                        figure.appendChild(uiSlot);
                    }
                    nodeDom = figure;
                } else if (uiSlot) {
                    const inlineHost: HTMLElement = document.createElement('span');
                    inlineHost.className = 'e-img-inline-host';
                    inlineHost.appendChild(imageHost);
                    inlineHost.appendChild(uiSlot);
                    nodeDom = inlineHost;
                } else {
                    nodeDom = imageHost;
                }

                /*
                 * Updates alignment and text-wrapping classes on the element
                 * owned by this NodeView.
                 */
                const updateLayoutClasses: (newAttrs: Record<string, unknown>) => void = (newAttrs: Record<string, unknown>): void => {
                    const layoutElements: HTMLElement[] = resizable ? [resizable.dom] : [img];
                    for (const layoutElement of layoutElements) {
                        layoutElement.classList.remove('e-img-align-left', 'e-img-align-center', 'e-img-align-right', 'e-img-wrap-left', 'e-img-wrap-right');
                    }
                    const align: string = String(newAttrs['align'] ?? 'none');
                    const wrap: string = String(newAttrs['wrap'] ?? 'none');
                    for (const layoutElement of layoutElements) {
                        if (align !== 'none') {
                            layoutElement.classList.add(`e-img-align-${align}`);
                        }
                        if (wrap !== 'none') {
                            layoutElement.classList.add(`e-img-wrap-${wrap}`);
                        }
                    }
                };
                updateLayoutClasses(attrs);

                return {
                    dom: nodeDom,
                    contentDOM: captionElement,
                    update: (newAttrs: Record<string, unknown>, nextHasContent: boolean = hasContent): boolean => {
                        if (nextHasContent !== hasContent) {
                            return false;
                        }
                        updateLayoutClasses(newAttrs);
                        syncImageAttrs(newAttrs);
                        if (resizable) {
                            resizable.update(newAttrs);
                        }
                        resolveUploadSubscription();
                        return true;
                    },

                    destroy: (): void => {
                        if (associationListener) {
                            associationListener.dispose();
                            associationListener = null;
                        }
                        // Release the registry subscription immediately — never
                        // deferred to editor destruction.
                        if (unsubscribe) {
                            unsubscribe();
                            unsubscribe = null;
                        }
                        if (contribution && contribution.destroy) {
                            contribution.destroy();
                        }
                        if (resizable) {
                            resizable.destroy();
                        }
                    },
                    ignoreMutation: (mutation: unknown): boolean => {
                        // Product UI subtree mutations are widget noise — silence
                        // them (same bridge as the CodeBlock header pattern).
                        if (contribution) {
                            const mutationRecord: { target?: Node } = mutation as { target?: Node };
                            const target: Node | undefined = mutationRecord && mutationRecord.target;
                            if (target && contribution.dom.contains(target)) {
                                return true;
                            }
                        }
                        if (resizable) {
                            const mutationRecord: { target?: Node } = mutation as { target?: Node };
                            const target: Node | undefined = mutationRecord && mutationRecord.target;
                            if (target && resizable.dom.contains(target)) {
                                return true;
                            }
                            return false;
                        }
                        return false;
                    },
                    selectNode: (): void => {
                        imageHost.classList.add('ProseMirror-selectednode');
                        if (resizable) {
                            resizable.selectNode();
                        }
                    },
                    deselectNode: (): void => {
                        imageHost.classList.remove('ProseMirror-selectednode');
                        if (resizable) {
                            resizable.deselectNode();
                        }
                    }
                };
            };
        };
        return {
            image: buildCtor('image'),
            imageInline: buildCtor('imageInline')
        };
    }
});
