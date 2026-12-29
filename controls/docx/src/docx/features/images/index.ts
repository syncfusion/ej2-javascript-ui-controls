export * from './caption-authoring-api';
export * from './caption-enums';
export * from './caption-host';
export * from './captions';
export * from './host-codec';
export * from './image-sniff';
export * from './layout-types';
import { sha256Hex } from '../../core/compat/sha256';
import { DocxError } from '../../core/errors/docx-error';
import { registerAlwaysOnBodyFeatureBootstrap } from '../document/body-always-on';
import { FeatureRunLeaf } from '../document/feature-run-leaf';
import { WordDocument, FeaturePartState } from '../document/document';
import { FeatureMultiPackagePart } from '../document/feature-multi-package-part';
import { EntityType } from '../document/entity-type';
import { pointToEmus, emuToPoint, scalePoint, pxToPoint } from '../document/length';
import { Paragraph } from '../document/paragraph';
import { FeatureRunParagraphItem, ParagraphItem, WireRunGroup } from '../document/text-range';
import { CharacterFormat } from '../document/character-format';
import { allocateRelationshipId, relationshipsWith, TargetMode, OpcRelationship, RelationshipId, Relationships } from '../../core/opc/relationships';
import { partByName, relationshipsForPart, withPartRelationships, OpcPackage, PackagePart } from '../../core/opc/package';
import { partName, partNameKey, resolveInternalTarget, PartName } from '../../core/opc/part-name';
import { BlockContent } from '../document/paragraph';
import { featureId, registerFeature, registerFeatureMaterializeHandler, registerFeatureMultiPartHandler, registerFeatureRunLeafHandler, replaceOrAddPackagePart, usedMainDocumentRelationshipIds, visitBlocksInDocumentOrder, visitParagraphsInDocumentOrder } from '../../core/registry/index';
import { contentTypeForImageFormat, evaluateSvgImageBytes, extensionForMediaType, isSvgImageBytes, ImageFormat, sniffImageContentType, sniffImageFormat, sniffImagePixelDimensions, SVG_CONTENT_TYPE } from './image-sniff';
import { requirePictureCaptionAuthoring } from './caption-authoring-api';
import { CaptionNumberingFormat, CaptionPosition } from './caption-enums';
import { bindCaptionHostDocument, hostDocumentOf, resolvePictureHyperlinkExternal } from './caption-host';
import { decodeAlternateContentPictureHost, decodePictureHost, decodeVmlPictureHost, encodePictureHost, encodeVmlPictureHost, EncodePictureHostInput, PictureHostState, PictureLayoutProps, PictureCrop, PictureShapeFill, defaultPictureLayoutProps, clonePictureLayoutProps, MAX_PICTURE_DISTANCE_PT, MAX_PICTURE_Z_ORDER } from './host-codec';
import { assertEnumMember, HORIZONTAL_ALIGNMENT_SET, HORIZONTAL_ORIGIN_SET, HorizontalOrigin, PicturePlacement, PICTURE_PLACEMENT_SET, TEXT_WRAPPING_STYLE_SET, TEXT_WRAPPING_TYPE_WIRE_SET, TextWrappingStyle, TextWrappingType, VERTICAL_ALIGNMENT_SET, VERTICAL_ORIGIN_SET, VerticalOrigin, HorizontalAlignment as HorizontalAlignmentType, HorizontalOrigin as HorizontalOriginType, PicturePlacement as PicturePlacementType, TextWrappingStyle as TextWrappingStyleType, VerticalAlignment as VerticalAlignmentType, VerticalOrigin as VerticalOriginType } from './layout-types';
import { FillFormat } from '../drawing/fill-format';
import { CompatibilityMode } from '../settings/compat-settings';
import { getMaintainCompatibilityMode, saveCompatibilityMode } from '../settings/save-compat-context';
import { FeatureMultiPartLoadContext } from '../../core/registry/multi-part-handlers';
import { OpenXmlElement } from '../../core/xml/index';
import { FeatureId } from '../../core/registry/feature-registry';
import { ContentTypeRecord } from '../../core/opc/content-types';

const IMAGES: FeatureId = featureId('images');

/**
 *  Transitional image relationship (ECMA-376-4 Â§9.2.10).
 *
 * @private
 */
export const IMAGE_RELATIONSHIP_TYPE: string = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image';
/**
 *  Strict image relationship (ECMA-376-1 Â§11.3.10).
 *
 * @private
 */
export const STRICT_IMAGE_RELATIONSHIP_TYPE: string = 'http://purl.oclc.org/ooxml/officeDocument/relationships/image';
const IMAGE_RELATIONSHIP_TYPES: string[] = [IMAGE_RELATIONSHIP_TYPE, STRICT_IMAGE_RELATIONSHIP_TYPE];
/**
 *  PNG media type (ECMA-376-1 Â§15.2.14).
 *
 * @private
 */
const PNG_CONTENT_TYPE: string = 'image/png';
/**
 *  JPEG media type (ECMA-376-1 Â§15.2.14).
 *
 * @private
 */
const JPEG_CONTENT_TYPE: string = 'image/jpeg';
/** Media type of an image part (PNG, JPEG, GIF, BMP, TIFF, ICO, WMF, EMF); see the exported `ImageType`.
 *
 * @public
 */
type ImageType = string;
// Media type of the bytes: PNG/JPEG plus every other format the .NET ImageFormat enumeration covers.
function detectContentType(bytes: Uint8Array): ImageType | undefined {
    const basic: ImageType | undefined = sniffImageContentType(bytes);
    return basic !== undefined ? basic : contentTypeForImageFormat(sniffImageFormat(bytes));
}
/** Default display size (points) when intrinsic pixels cannot be sniffed. */
const DEFAULT_IMAGE_WIDTH_PT: number = 100;
const DEFAULT_IMAGE_HEIGHT_PT: number = 100;

/**
 * Options for {@link Paragraph.appendImage}.
 */
export interface ImageOptions {
    /**
     * Gets the display width in points.
     */
    readonly width?: number;
    /**
     * Gets the display height in points.
     */
    readonly height?: number;
    /**
     * Gets the image type.
     */
    readonly imageType?: ImageType;
    /**
     * Gets the name of the image.
     *
     * @defaultValue `'Picture'`
     */
    readonly name?: string;
    /**
     * Gets the title of the image.
     */
    readonly title?: string;
    /**
     * Gets the alternative text description of the image.
     */
    readonly description?: string;
    /**
     * Gets a value indicating whether the lock aspect ratio option is enabled.
     *
     * @defaultValue `true`
     */
    readonly lockAspectRatio?: boolean;
    /**
     * Gets the rotation angle of the image, in degrees.
     */
    readonly rotation?: number;
    /**
     * Gets a value indicating whether the flip horizontal option is enabled.
     */
    readonly flipHorizontal?: boolean;
    /**
     * Gets a value indicating whether the flip vertical option is enabled.
     */
    readonly flipVertical?: boolean;
    /**
     * Gets the host placement.
     */
    readonly placement?: PicturePlacementType;
    /**
     * Gets the text wrapping.
     *
     * @defaultValue `'inline'`
     */
    readonly textWrappingStyle?: TextWrappingStyleType;
    /**
     * Gets the wrapping.
     *
     * @deprecated Use {@link textWrappingStyle} instead.
     */
    readonly wrapping?: TextWrappingStyleType;
    /**
     * Gets the horizontal origin.
     */
    readonly horizontalOrigin?: HorizontalOriginType;
    /**
     * Gets the vertical origin.
     */
    readonly verticalOrigin?: VerticalOriginType;
    /**
     * Gets the horizontal position.
     */
    readonly horizontalPosition?: number;
    /**
     * Gets the vertical position.
     */
    readonly verticalPosition?: number;
    /**
     * Gets the horizontal alignment.
     */
    readonly horizontalAlignment?: HorizontalAlignmentType;
    /**
     * Gets the vertical alignment.
     */
    readonly verticalAlignment?: VerticalAlignmentType;
    /**
     * Gets the wrap side used by square, tight and through wrapping.
     *
     * @defaultValue `'bothSides'`
     */
    readonly wrapText?: TextWrappingType;
    /** Gets the distance in points between the text and the top edge of the picture. */
    readonly distanceFromTop?: number;
    /** Gets the distance in points between the text and the bottom edge of the picture. */
    readonly distanceFromBottom?: number;
    /** Gets the distance in points between the text and the left edge of the picture. */
    readonly distanceFromLeft?: number;
    /** Gets the distance in points between the text and the right edge of the picture. */
    readonly distanceFromRight?: number;
    /** Gets a value indicating whether the picture is placed behind the text. */
    readonly behindDocument?: boolean;
    /** Gets a value indicating whether the picture can overlap other floating objects. */
    readonly allowOverlap?: boolean;
    /** Gets a value indicating whether a picture anchored in a table cell is laid out inside the cell. */
    readonly layoutInCell?: boolean;
    /** Gets the z-order (`relativeHeight`) of the picture. */
    readonly zOrder?: number;
    /** Gets the crop of the picture, in percent. */
    readonly crop?: PictureCrop;
}
/** @deprecated Use {@link ImageOptions}. */
export type InsertImageOptions = ImageOptions;
function resolveImageLayout(bytes: Uint8Array, options: ImageOptions | undefined): {
    width: number;
    height: number;
    contentType: ImageType;
} {
    const opts: ImageOptions = options != null ? options : {};
    const pixels: { width: number; height: number; } = sniffImagePixelDimensions(bytes);
    const hasW: boolean = opts.width !== undefined;
    const hasH: boolean = opts.height !== undefined;
    let width: number;
    let height: number;
    if (hasW && hasH) {
        width = opts.width as number;
        height = opts.height as number;
    }
    else if (hasW && !hasH) {
        width = opts.width as number;
        if (pixels !== undefined && pixels.width > 0) {
            height = scalePoint(width, pixels.height / pixels.width);
        }
        else {
            height = DEFAULT_IMAGE_HEIGHT_PT;
        }
    }
    else if (!hasW && hasH) {
        height = opts.height as number;
        if (pixels !== undefined && pixels.height > 0) {
            width = scalePoint(height, pixels.width / pixels.height);
        }
        else {
            width = DEFAULT_IMAGE_WIDTH_PT;
        }
    }
    else if (pixels !== undefined && pixels.width > 0 && pixels.height > 0) {
        width = pxToPoint(pixels.width);
        height = pxToPoint(pixels.height);
    }
    else {
        width = DEFAULT_IMAGE_WIDTH_PT;
        height = DEFAULT_IMAGE_HEIGHT_PT;
    }
    const sniffed: ImageType = detectContentType(bytes);
    const contentType: ImageType = opts.imageType != null ? opts.imageType : sniffed;
    if (contentType === undefined) {
        if (isSvgImageBytes(bytes)) {
            const svgMessage: string = 'SVG images require a fallback raster image. Use appendImage(svgData, fallbackImageBytes).';
            throw new DocxError('content/invalid-image', svgMessage);
        }
        const unknownMessage: string = 'Image format is not recognized. Supported formats are PNG, JPEG, GIF, BMP, TIFF, ICO, WMF and EMF; ' +
            'set options.imageType for other raster data.';
        throw new DocxError('content/invalid-image', unknownMessage);
    }
    return { width, height, contentType };
}
interface ImagePartEntry {
    readonly partName: PartName;
    readonly relationshipId: RelationshipId;
    readonly relationshipType: string;
    /** Package content type (PNG/JPEG for authoring; other image/* on open). */
    contentType: string;
    data: Uint8Array;
    dirty: boolean;
    pendingRelationship: OpcRelationship | undefined;
}
interface ImageInit {
    readonly relationshipId: string;
    /** Display width in points (`wp:extent/@cx` EMU at host boundary). */
    readonly width: number;
    /** Display height in points (`wp:extent/@cy` EMU at host boundary). */
    readonly height: number;
    readonly name?: string;
    readonly title?: string;
    readonly description?: string;
    readonly lockAspectRatio?: boolean;
    readonly rotation?: number;
    readonly flipHorizontal?: boolean;
    readonly flipVertical?: boolean;
    readonly placement?: PicturePlacementType;
    readonly wrapping?: TextWrappingStyleType;
    readonly horizontalOrigin?: HorizontalOriginType;
    readonly verticalOrigin?: VerticalOriginType;
    readonly horizontalPosition?: number;
    readonly verticalPosition?: number;
    readonly horizontalAlignment?: HorizontalAlignmentType;
    readonly verticalAlignment?: VerticalAlignmentType;
    readonly docPrId?: number;
    readonly preservedHost?: OpenXmlElement;
    /** The picture comes from a supported VML `w:pict`; makes {@link Picture.isShape} true. */
    readonly vmlOrigin?: boolean;
    /** Fill of the VML picture shape. */
    readonly vmlFill?: PictureShapeFill;
    readonly layoutDirty?: boolean;
    readonly layoutProps?: PictureLayoutProps;
    /** DrawingML picture hyperlink relationship id (`a:hlinkClick/@r:id`). */
    readonly hyperlinkRelationshipId?: string;
    /** Runtime target URI for picture-backed hyperlinks (not serialized on the picture part). */
    readonly hyperlinkTarget?: string;
    /** Relationship id of the SVG part (`asvg:svgBlip/@r:embed`). */
    readonly svgRelationshipId?: string;
    /** Relationship id of the linked image (`a:blip/@r:link`). */
    readonly linkRelationshipId?: string;
    /** Web address of the linked image (target of the external relationship). */
    readonly externalLink?: string;
    /** The picture is hidden (`wp:docPr/@hidden`). */
    readonly hidden?: boolean;
}
/**
 * Build {@link ImageInit} without writing `undefined` into optional
 * fields (`exactOptionalPropertyTypes`).
 *
 * @param {Object} parts - Specifies the parts.
 * @returns {ImageInit} Returns the result.
 */
function imageInit(parts: {
    readonly relationshipId: string;
    readonly width: number;
    readonly height: number;
    readonly name?: string | undefined;
    readonly title?: string | undefined;
    readonly description?: string | undefined;
    readonly lockAspectRatio?: boolean | undefined;
    readonly rotation?: number | undefined;
    readonly flipHorizontal?: boolean | undefined;
    readonly flipVertical?: boolean | undefined;
    readonly placement?: PicturePlacementType | undefined;
    readonly wrapping?: TextWrappingStyleType | undefined;
    readonly horizontalOrigin?: HorizontalOriginType | undefined;
    readonly verticalOrigin?: VerticalOriginType | undefined;
    readonly horizontalPosition?: number | undefined;
    readonly verticalPosition?: number | undefined;
    readonly horizontalAlignment?: HorizontalAlignmentType | undefined;
    readonly verticalAlignment?: VerticalAlignmentType | undefined;
    readonly docPrId?: number | undefined;
    readonly preservedHost?: OpenXmlElement | undefined;
    readonly vmlOrigin?: boolean | undefined;
    readonly vmlFill?: PictureShapeFill | undefined;
    readonly layoutDirty?: boolean | undefined;
    readonly layoutProps?: PictureLayoutProps | undefined;
    readonly hyperlinkRelationshipId?: string | undefined;
    readonly hyperlinkTarget?: string | undefined;
    readonly svgRelationshipId?: string | undefined;
    readonly linkRelationshipId?: string | undefined;
    readonly externalLink?: string | undefined;
    readonly hidden?: boolean | undefined;
}): ImageInit {
    // Copy only the optional members that are defined. This is written as a loop on purpose: a chain of
    // conditional object spreads here makes the TypeScript 3.3 compiler run out of memory.
    const source: { [key: string]: unknown } = parts as { [key: string]: unknown };
    const init: { [key: string]: unknown } = {
        relationshipId: parts.relationshipId,
        width: parts.width,
        height: parts.height
    };
    for (const key of Object.keys(source)) {
        // eslint-disable-next-line security/detect-object-injection -- key comes from Object.keys of the same object
        const value: unknown = source[key];
        if (value !== undefined) {
            // eslint-disable-next-line security/detect-object-injection -- key comes from Object.keys of the same object
            init[key] = value;
        }
    }
    return init as unknown as ImageInit;
}
function requireScale(value: number): void {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 10675) {
        throw new RangeError('Scale factor must be between 0 and 10675');
    }
}
function requireDistance(name: string, value: number): number {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > MAX_PICTURE_DISTANCE_PT) {
        throw new RangeError(`Invalid ${name} value "${String(value)}"; expected a finite number from 0 to ${String(MAX_PICTURE_DISTANCE_PT)} points`);
    }
    return value;
}
function requireCropEdge(name: string, value: number | undefined): number {
    if (value === undefined) {
        return 0;
    }
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new RangeError(`Invalid crop.${name} value "${String(value)}"; expected a finite number`);
    }
    return value;
}
function requireBoolean(name: string, value: boolean): boolean {
    if (typeof value !== 'boolean') {
        throw new RangeError(`Invalid ${name} value "${String(value)}"; expected a boolean`);
    }
    return value;
}
function resolvePlacementAndWrapping(placement: PicturePlacementType | undefined, wrapping: TextWrappingStyleType | undefined): {
    placement: PicturePlacementType;
    wrapping: TextWrappingStyleType;
} {
    const wrap: TextWrappingStyleType = wrapping != null ? wrapping : TextWrappingStyle.Inline;
    if (wrap !== TextWrappingStyle.Inline) {
        return { placement: PicturePlacement.Anchored, wrapping: wrap };
    }
    if (placement === PicturePlacement.Anchored) {
        return { placement: PicturePlacement.Anchored, wrapping: TextWrappingStyle.None };
    }
    return { placement: PicturePlacement.Inline, wrapping: TextWrappingStyle.Inline };
}
/**
 * Represents a picture in a paragraph.
 *
 * Setting {@link Image.textWrappingStyle} to a value other than inline positions the picture relative to the text. Setting it back to inline discards the position and wrapping settings.
 *
 * @public
 */
export class Picture extends ParagraphItem implements FeatureRunLeaf {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.Picture;
    }
    /**
     * Gets a value indicating whether the item is a picture; always true.
     *
     * @defaultValue `true`
     * @private
     */
    get isPicture(): boolean {
        return true;
    }
    /**
     * Gets the kind of the element. Same as {@link entityType}.
     *
     * @returns {EntityType} The element type.
     * @private
     */
    get elementType(): EntityType {
        return this.entityType;
    }
    /**
     * Gets the z-order of the picture. Same as {@link zOrder}.
     *
     * @returns {number} The z-order.
     * @private
     */
    getZOrder(): number {
        return this.zOrder;
    }
    /**
     * Sets the z-order of the picture. Same as setting {@link zOrder}.
     *
     * @param {number} value - The z-order.
     * @returns {void} Nothing is returned.
     * @private
     */
    setZOrder(value: number): void {
        this.zOrder = value;
    }
    /**
     * Gets a value indicating whether the picture is anchored.
     *
     * @returns {boolean} True when the picture is anchored.
     * @private
     */
    isFloatingItem(): boolean {
        return this.placementValue === PicturePlacement.Anchored;
    }
    /**
     * Gets the entity type of the item. Always {@link EntityType.Picture}.
     *
     * @public
     */
    readonly type: EntityType.Picture = EntityType.Picture;
    private relationshipIdValue: string;
    /** Display width in points. */
    private widthValue: number;
    /** Display height in points. */
    private heightValue: number;
    private nameValue: string;
    private titleValue: string | undefined;
    private descriptionValue: string | undefined;
    private lockAspectRatioValue: boolean;
    private rotationValue: number;
    private flipHorizontalValue: boolean;
    private flipVerticalValue: boolean;
    private placementValue: PicturePlacementType;
    private wrappingValue: TextWrappingStyleType;
    private horizontalOriginValue: HorizontalOriginType | undefined;
    private verticalOriginValue: VerticalOriginType | undefined;
    private horizontalPositionValue: number | undefined;
    private verticalPositionValue: number | undefined;
    private horizontalAlignmentValue: HorizontalAlignmentType | undefined;
    private verticalAlignmentValue: VerticalAlignmentType | undefined;
    private docPrIdValue: number;
    private preservedHostValue: OpenXmlElement | undefined;
    private is2007ShapeValue: boolean = false;
    private vmlFillValue: PictureShapeFill | undefined;
    private layoutDirtyValue: boolean;
    private layoutPropsValue: PictureLayoutProps;
    private hyperlinkRelationshipIdValue: string | undefined;
    private hyperlinkTargetValue: string | undefined;
    /** Result of {@link hasExternalHyperlink} captured when the picture was cloned out of a document. */
    private externalHyperlinkSnapshot: boolean | undefined;
    private cloneSourceBytes: Uint8Array | undefined;
    /** Bytes read from the header/footer part's own relationships on load. */
    private loadedPartBytes: Uint8Array | undefined;
    private cloneSourceSvg: Uint8Array | undefined;
    private svgRelationshipIdValue: string | undefined;
    private linkRelationshipIdValue: string | undefined;
    private externalLinkValue: string | undefined;
    private hiddenValue: boolean;
    private groupLeftValue: number = 0;
    private groupTopValue: number = 0;
    /**
     * Group that holds the picture as a child, or undefined for a picture in a paragraph.
     *
     * @private
     */
    parentGroup: object | undefined;
    /**
     * Position of a group child against the origin of its group, in points (set when it joins a group).
     *
     * @private
     */
    groupAbsolutePosition: { x: number; y: number; } | undefined;
    /**
     * Gets or sets the X position, in points, of the picture in the coordinate space of its parent group
     * (`pic:spPr/a:xfrm/a:off/@x`). Only meaningful for a child of a group shape.
     *
     * @default 0
     * @throws RangeError when the value is not a finite number.
     * @private
     */
    get groupLeft(): number {
        return this.groupLeftValue;
    }
    set groupLeft(value: number) {
        if (typeof value !== 'number' || !isFinite(value)) {
            throw new RangeError(`Invalid groupLeft "${String(value)}"; expected a finite number of points`);
        }
        this.groupLeftValue = value;
    }
    /**
     * Gets or sets the Y position, in points, of the picture in the coordinate space of its parent group
     * (`pic:spPr/a:xfrm/a:off/@y`). Only meaningful for a child of a group shape.
     *
     * @default 0
     * @throws RangeError when the value is not a finite number.
     * @private
     */
    get groupTop(): number {
        return this.groupTopValue;
    }
    set groupTop(value: number) {
        if (typeof value !== 'number' || !isFinite(value)) {
            throw new RangeError(`Invalid groupTop "${String(value)}"; expected a finite number of points`);
        }
        this.groupTopValue = value;
    }
    /**
     * Whether a property that changes the written picture markup was edited since the picture was loaded.
     *
     * @returns {boolean} True when the picture no longer matches its loaded markup.
     * @private
     */
    hasPendingLayoutChanges(): boolean {
        return this.layoutDirtyValue;
    }
    private anchoringParagraphValue: Paragraph | undefined;
    private runGroupValue: WireRunGroup | undefined;
    private detachedCharacterFormat: CharacterFormat | undefined;
    /**
     * Binds the run that stores the picture. Formatting set on {@link Picture.characterFormat} before the picture was
     * stored in a paragraph moves to the run.
     *
     * @param {WireRunGroup} group - The run group of the item that stores the picture.
     * @returns {void} Nothing is returned.
     * @private
     */
    bindRunGroup(group: WireRunGroup): void {
        if (this.detachedCharacterFormat !== undefined) {
            group.characterFormat.hydrate(this.detachedCharacterFormat.snapshot());
            this.detachedCharacterFormat = undefined;
        }
        this.runGroupValue = group;
    }
    /**
     * Gets the character formatting of the run that holds the picture (`w:rPr`), for example the revision, hidden or
     * highlight state of the run.
     *
     * @returns {CharacterFormat} The character format of the picture run.
     * @public
     */
    get characterFormat(): CharacterFormat {
        if (this.runGroupValue !== undefined) {
            return this.runGroupValue.characterFormat;
        }
        if (this.detachedCharacterFormat === undefined) {
            this.detachedCharacterFormat = new CharacterFormat({ notifyCharacterFormatMutation: (): void => undefined });
        }
        return this.detachedCharacterFormat;
    }
    /**
     * Binds the paragraph that holds the picture. A picture is stored through a run wrapper, so this keeps
     * {@link Picture.ownerParagraph} valid for the picture itself.
     *
     * @param {Paragraph | undefined} paragraph - The paragraph that holds the picture.
     * @returns {void} Nothing is returned.
     * @private
     */
    bindAnchoringParagraph(paragraph: Paragraph | undefined): void {
        this.anchoringParagraphValue = paragraph;
    }
    /**
     * @returns {Paragraph | undefined} The paragraph that holds the picture.
     * @private
     */
    protected fallbackOwnerParagraph(): Paragraph | undefined {
        return this.anchoringParagraphValue;
    }
    /**
     * Whether the picture was read from a Word 2007 VML `w:pict` that has no DrawingML counterpart. Mirrors DocIO
     * `WPicture.IsShape`, which a group child takes as its `Is2007Shape`.
     *
     * @returns {boolean} `true` when the picture comes from VML only.
     * @private
     */
    get is2007Shape(): boolean {
        return this.is2007ShapeValue;
    }
    /**
     * Gets the fill of the shape that holds a VML picture. It has no fill state for any other picture, and it cannot be changed.
     *
     * @returns {FillFormat} The fill of the picture shape.
     * @private
     */
    get fillFormat(): FillFormat {
        return new FillFormat({
            readShapeFillState: (): PictureShapeFill | undefined => this.vmlFillValue,
            writeShapeFillState: (): void => {
                throw new RangeError('The fill of a picture cannot be changed');
            }
        });
    }
    /**
     * The drawing id (`pic:cNvPr/@id` / `wp:docPr/@id`).
     *
     * @private
     */
    get docPrId(): number {
        return this.docPrIdValue;
    }
    set docPrId(value: number) {
        this.docPrIdValue = value;
        this.layoutDirtyValue = true;
    }
    /**
     * Initializes a new instance of the Picture class.
     *
     * Call {@link loadImage} to supply the image bytes before the document is saved.
     *
     * @example
     * ```typescript
     * const picture = new Picture(document);
     * picture.loadImage(imageBytes);
     * ```
     *
     * @param {WordDocument} document - Specifies the owning {@link WordDocument}.
     * @public
     */
    constructor(document: WordDocument);
    /**
     * @private
     */
    constructor(relationshipId: string, width: number, height: number);
    /**
     * @private
     */
    constructor(init: ImageInit);
    /**
     * Initializes a new instance of the Picture class.
     *
     * @param {WordDocument | string | ImageInit} documentOrRelationshipIdOrInit - Specifies the document or relationship id or init.
     * @param {number} width - Specifies the width.
     * @param {number} height - Specifies the height.
     */
    constructor(documentOrRelationshipIdOrInit: WordDocument | string | ImageInit, width?: number, height?: number) {
        super();
        if (documentOrRelationshipIdOrInit instanceof WordDocument) {
            this.relationshipIdValue = '';
            this.widthValue = DEFAULT_IMAGE_WIDTH_PT;
            this.heightValue = DEFAULT_IMAGE_HEIGHT_PT;
            this.nameValue = 'Picture';
            this.titleValue = undefined;
            this.descriptionValue = undefined;
            this.lockAspectRatioValue = true;
            this.rotationValue = 0;
            this.flipHorizontalValue = false;
            this.flipVerticalValue = false;
            this.placementValue = PicturePlacement.Inline;
            this.wrappingValue = TextWrappingStyle.Inline;
            this.horizontalOriginValue = undefined;
            this.verticalOriginValue = undefined;
            this.horizontalPositionValue = undefined;
            this.verticalPositionValue = undefined;
            this.horizontalAlignmentValue = undefined;
            this.verticalAlignmentValue = undefined;
            this.docPrIdValue = 1;
            this.preservedHostValue = undefined;
            this.layoutDirtyValue = true;
            this.layoutPropsValue = defaultPictureLayoutProps();
            this.hyperlinkRelationshipIdValue = undefined;
            this.hyperlinkTargetValue = undefined;
            this.svgRelationshipIdValue = undefined;
            this.linkRelationshipIdValue = undefined;
            this.externalLinkValue = undefined;
            this.hiddenValue = false;
            bindCaptionHostDocument(this, documentOrRelationshipIdOrInit);
            return;
        }
        const init: ImageInit = typeof documentOrRelationshipIdOrInit === 'string'
            ? {
                relationshipId: documentOrRelationshipIdOrInit,
                width: width as number,
                height: height as number
            }
            : documentOrRelationshipIdOrInit;
        const resolved: { placement: PicturePlacementType; wrapping: TextWrappingStyleType; } =
            resolvePlacementAndWrapping(init.placement, init.wrapping);
        this.relationshipIdValue = init.relationshipId;
        this.widthValue = init.width;
        this.heightValue = init.height;
        this.nameValue = init.name != null ? init.name : 'Picture';
        this.titleValue = init.title;
        this.descriptionValue = init.description;
        this.lockAspectRatioValue = init.lockAspectRatio != null ? init.lockAspectRatio : true;
        this.rotationValue = init.rotation != null ? init.rotation : 0;
        this.flipHorizontalValue = init.flipHorizontal != null ? init.flipHorizontal : false;
        this.flipVerticalValue = init.flipVertical != null ? init.flipVertical : false;
        this.placementValue = resolved.placement;
        this.wrappingValue = resolved.wrapping;
        this.horizontalOriginValue = init.horizontalOrigin;
        this.verticalOriginValue = init.verticalOrigin;
        this.horizontalPositionValue = init.horizontalPosition;
        this.verticalPositionValue = init.verticalPosition;
        this.horizontalAlignmentValue = init.horizontalAlignment;
        this.verticalAlignmentValue = init.verticalAlignment;
        this.docPrIdValue = init.docPrId != null ? init.docPrId : 1;
        this.preservedHostValue = init.preservedHost;
        this.is2007ShapeValue = init.vmlOrigin === true || (init.preservedHost !== undefined && init.preservedHost.localName === 'pict');
        this.vmlFillValue = init.vmlFill;
        this.layoutDirtyValue = init.layoutDirty != null ? init.layoutDirty : init.preservedHost === undefined;
        this.layoutPropsValue = init.layoutProps !== undefined ? clonePictureLayoutProps(init.layoutProps) : defaultPictureLayoutProps();
        this.hyperlinkRelationshipIdValue = init.hyperlinkRelationshipId;
        this.hyperlinkTargetValue = init.hyperlinkTarget;
        this.svgRelationshipIdValue = init.svgRelationshipId;
        this.linkRelationshipIdValue = init.linkRelationshipId;
        this.externalLinkValue = init.externalLink;
        this.hiddenValue = init.hidden === true;
    }
    /**
     *   Build from decoded host state.
     *
     * @param {PictureHostState} state - The state.
     * @returns {Picture} The result.
     * @private
     */
    static fromHostState(state: PictureHostState): Picture {
        return new Picture(imageInit({
            relationshipId: state.relationshipId,
            width: emuToPoint(state.widthEmu),
            height: emuToPoint(state.heightEmu),
            name: state.name,
            title: state.title,
            description: state.description,
            lockAspectRatio: state.lockAspectRatio,
            rotation: state.rotation,
            flipHorizontal: state.flipHorizontal,
            flipVertical: state.flipVertical,
            placement: state.placement,
            wrapping: state.wrapping,
            horizontalOrigin: state.horizontalOrigin,
            verticalOrigin: state.verticalOrigin,
            horizontalPosition: state.horizontalPosition,
            verticalPosition: state.verticalPosition,
            horizontalAlignment: state.horizontalAlignment,
            verticalAlignment: state.verticalAlignment,
            docPrId: state.docPrId,
            preservedHost: state.preservedHost,
            ...(state.vmlOrigin === true ? { vmlOrigin: true } : {}),
            ...(state.vmlFill !== undefined ? { vmlFill: state.vmlFill } : {}),
            layoutProps: state.layoutProps,
            layoutDirty: state.preservedHost === undefined,
            hyperlinkRelationshipId: state.hyperlinkRelationshipId,
            svgRelationshipId: state.svgRelationshipId,
            linkRelationshipId: state.linkRelationshipId,
            ...(state.hidden === true ? { hidden: true } : {})
        }));
    }
    /**
     * Gets or sets the display width in points.
     */
    get width(): number {
        return this.widthValue;
    }
    set width(value: number) {
        this.widthValue = value;
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the display height in points.
     */
    get height(): number {
        return this.heightValue;
    }
    set height(value: number) {
        this.heightValue = value;
        this.layoutDirtyValue = true;
    }
    /**
     * DrawingML picture hyperlink relationship id (`a:hlinkClick/@r:id`).
     *
     * @private
     */
    get hyperlinkRelationshipId(): string | undefined {
        return this.hyperlinkRelationshipIdValue;
    }
    set hyperlinkRelationshipId(value: string | undefined) {
        this.hyperlinkRelationshipIdValue = value;
        this.layoutDirtyValue = true;
    }
    /**
     * Runtime target URI for a picture-backed hyperlink. Not written to the
     * picture DrawingML tree; the package relationship carries the target.
     *
     * @private
     */
    get hyperlinkTarget(): string | undefined {
        return this.hyperlinkTargetValue;
    }
    set hyperlinkTarget(value: string | undefined) {
        this.hyperlinkTargetValue = value;
    }
    /**
     * Relationship id for the image media part; empty until materialized at save.
     *
     * @private
     */
    get relationshipId(): string {
        return this.relationshipIdValue;
    }
    /**
     * Gets or sets the non-visual picture name.
     *
     * @defaultValue `'Picture'` on authoring.
     */
    get name(): string {
        return this.nameValue;
    }
    set name(value: string) {
        this.nameValue = value;
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the caption / accessibility title.
     */
    get title(): string | undefined {
        return this.titleValue;
    }
    set title(value: string | undefined) {
        this.titleValue = value;
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the alternative text.
     */
    get description(): string | undefined {
        return this.descriptionValue;
    }
    set description(value: string | undefined) {
        this.descriptionValue = value;
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the aspect-ratio lock.
     */
    get lockAspectRatio(): boolean {
        return this.lockAspectRatioValue;
    }
    set lockAspectRatio(value: boolean) {
        this.lockAspectRatioValue = value;
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the clockwise rotation of the picture, in degrees.
     */
    get rotation(): number {
        return this.rotationValue;
    }
    set rotation(value: number) {
        if (!Number.isFinite(value)) {
            throw new RangeError(`Invalid rotation value "${String(value)}"; expected a finite number`);
        }
        this.rotationValue = value;
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the horizontal flip.
     */
    get flipHorizontal(): boolean {
        return this.flipHorizontalValue;
    }
    set flipHorizontal(value: boolean) {
        this.flipHorizontalValue = value;
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the vertical flip.
     */
    get flipVertical(): boolean {
        return this.flipVerticalValue;
    }
    set flipVertical(value: boolean) {
        this.flipVerticalValue = value;
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the host placement.
     */
    get placement(): PicturePlacementType {
        return this.placementValue;
    }
    set placement(value: PicturePlacementType) {
        assertEnumMember('placement', value, PICTURE_PLACEMENT_SET);
        this.placementValue = value;
        if (value === PicturePlacement.Inline) {
            this.wrappingValue = TextWrappingStyle.Inline;
        }
        else if (this.wrappingValue === TextWrappingStyle.Inline) {
            this.wrappingValue = TextWrappingStyle.None;
        }
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets how text wraps around the picture.
     *
     * Setting the value back to inline discards the position and wrapping settings of the picture.
     *
     * @throws RangeError when `value` is not a known {@link TextWrappingStyle}.
     */
    get textWrappingStyle(): TextWrappingStyleType {
        return this.wrappingValue;
    }
    set textWrappingStyle(value: TextWrappingStyleType) {
        assertEnumMember('textWrappingStyle', value, TEXT_WRAPPING_STYLE_SET);
        this.wrappingValue = value;
        if (value === TextWrappingStyle.Inline) {
            this.placementValue = PicturePlacement.Inline;
        }
        else {
            this.placementValue = PicturePlacement.Anchored;
        }
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets how text wraps around the picture.
     *
     * @deprecated Use {@link textWrappingStyle} instead.
     */
    get wrapping(): TextWrappingStyleType {
        return this.textWrappingStyle;
    }
    /**
     * @param {TextWrappingStyleType} value - Specifies the value.
     * @returns {void} Nothing.
     * @deprecated Use {@link textWrappingStyle} instead.
     */
    set wrapping(value: TextWrappingStyleType) {
        this.textWrappingStyle = value;
    }
    /**
     * Gets or sets the horizontal origin.
     */
    get horizontalOrigin(): HorizontalOriginType | undefined {
        return this.horizontalOriginValue;
    }
    set horizontalOrigin(value: HorizontalOriginType | undefined) {
        if (value !== undefined) {
            assertEnumMember('horizontalOrigin', value, HORIZONTAL_ORIGIN_SET);
        }
        this.horizontalOriginValue = value;
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the vertical origin.
     */
    get verticalOrigin(): VerticalOriginType | undefined {
        return this.verticalOriginValue;
    }
    set verticalOrigin(value: VerticalOriginType | undefined) {
        if (value !== undefined) {
            assertEnumMember('verticalOrigin', value, VERTICAL_ORIGIN_SET);
        }
        this.verticalOriginValue = value;
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the horizontal offset.
     */
    get horizontalPosition(): number | undefined {
        return this.horizontalPositionValue;
    }
    set horizontalPosition(value: number | undefined) {
        this.horizontalPositionValue = value;
        if (value !== undefined) {
            this.horizontalAlignmentValue = undefined;
        }
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the vertical offset.
     */
    get verticalPosition(): number | undefined {
        return this.verticalPositionValue;
    }
    set verticalPosition(value: number | undefined) {
        this.verticalPositionValue = value;
        if (value !== undefined) {
            this.verticalAlignmentValue = undefined;
        }
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the horizontal alignment.
     *
     * @throws RangeError when `value` is not a known {@link HorizontalAlignment}.
     */
    get horizontalAlignment(): HorizontalAlignmentType | undefined {
        return this.horizontalAlignmentValue;
    }
    set horizontalAlignment(value: HorizontalAlignmentType | undefined) {
        if (value !== undefined) {
            assertEnumMember('horizontalAlignment', value, HORIZONTAL_ALIGNMENT_SET);
            this.horizontalPositionValue = undefined;
        }
        this.horizontalAlignmentValue = value;
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the vertical alignment.
     *
     * @throws RangeError when `value` is not a known {@link VerticalAlignment}.
     */
    get verticalAlignment(): VerticalAlignmentType | undefined {
        return this.verticalAlignmentValue;
    }
    set verticalAlignment(value: VerticalAlignmentType | undefined) {
        if (value !== undefined) {
            assertEnumMember('verticalAlignment', value, VERTICAL_ALIGNMENT_SET);
            this.verticalPositionValue = undefined;
        }
        this.verticalAlignmentValue = value;
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets how text wraps beside the picture for square, tight and through wrapping
     * (`wrapText` on `wp:wrapSquare`, `wp:wrapTight` and `wp:wrapThrough`).
     *
     * @defaultValue `TextWrappingType.Both`
     * @throws RangeError when `value` is not one of the schema tokens (the model-only `Unknown` is rejected).
     */
    get wrapText(): TextWrappingType {
        return this.layoutPropsValue.wrapText;
    }
    set wrapText(value: TextWrappingType) {
        if (!TEXT_WRAPPING_TYPE_WIRE_SET.has(value)) {
            throw new RangeError(`Invalid wrapText value "${String(value)}"; expected one of: ${[...TEXT_WRAPPING_TYPE_WIRE_SET].join(', ')}`);
        }
        this.layoutPropsValue.wrapText = value;
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the distance in points between the text and the top edge of the picture (`distT`).
     *
     * @defaultValue `0`
     * @throws RangeError when the value is not a finite number from 0 to 1584.
     */
    get distanceFromTop(): number {
        return this.layoutPropsValue.distanceFromTop;
    }
    set distanceFromTop(value: number) {
        this.layoutPropsValue.distanceFromTop = requireDistance('distanceFromTop', value);
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the distance in points between the text and the bottom edge of the picture (`distB`).
     *
     * @defaultValue `0`
     * @throws RangeError when the value is not a finite number from 0 to 1584.
     */
    get distanceFromBottom(): number {
        return this.layoutPropsValue.distanceFromBottom;
    }
    set distanceFromBottom(value: number) {
        this.layoutPropsValue.distanceFromBottom = requireDistance('distanceFromBottom', value);
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the distance in points between the text and the left edge of the picture (`distL`).
     *
     * @defaultValue `9`
     * @throws RangeError when the value is not a finite number from 0 to 1584.
     */
    get distanceFromLeft(): number {
        return this.layoutPropsValue.distanceFromLeft;
    }
    set distanceFromLeft(value: number) {
        this.layoutPropsValue.distanceFromLeft = requireDistance('distanceFromLeft', value);
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the distance in points between the text and the right edge of the picture (`distR`).
     *
     * @defaultValue `9`
     * @throws RangeError when the value is not a finite number from 0 to 1584.
     */
    get distanceFromRight(): number {
        return this.layoutPropsValue.distanceFromRight;
    }
    set distanceFromRight(value: number) {
        this.layoutPropsValue.distanceFromRight = requireDistance('distanceFromRight', value);
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets a value indicating whether the picture is placed behind the text (`behindDoc`).
     *
     * @defaultValue `false`
     */
    get behindDocument(): boolean {
        return this.layoutPropsValue.behindDocument;
    }
    set behindDocument(value: boolean) {
        this.layoutPropsValue.behindDocument = requireBoolean('behindDocument', value);
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets a value indicating whether the picture can overlap other floating objects (`allowOverlap`).
     *
     * @defaultValue `true`
     */
    get allowOverlap(): boolean {
        return this.layoutPropsValue.allowOverlap;
    }
    set allowOverlap(value: boolean) {
        this.layoutPropsValue.allowOverlap = requireBoolean('allowOverlap', value);
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets a value indicating whether a picture anchored in a table cell is displayed inside the cell (`layoutInCell`).
     *
     * @defaultValue `true`
     */
    get layoutInCell(): boolean {
        return this.layoutPropsValue.layoutInCell;
    }
    set layoutInCell(value: boolean) {
        this.layoutPropsValue.layoutInCell = requireBoolean('layoutInCell', value);
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the z-order of the picture (`relativeHeight`); a larger value is drawn above a smaller one.
     *
     * @defaultValue `251658240`
     * @throws RangeError when the value is not an integer from 0 to 4294967295.
     */
    get zOrder(): number {
        return this.layoutPropsValue.zOrder;
    }
    set zOrder(value: number) {
        if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > MAX_PICTURE_Z_ORDER) {
            throw new RangeError(`Invalid zOrder value "${String(value)}"; expected an integer from 0 to ${String(MAX_PICTURE_Z_ORDER)}`);
        }
        this.layoutPropsValue.zOrder = value;
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the crop of the picture as percentages of the source image (`a:srcRect`).
     * The getter returns a copy; assign a new object to change it.
     *
     * @throws RangeError when an edge is not a finite number.
     */
    get crop(): PictureCrop {
        return { ...this.layoutPropsValue.crop };
    }
    set crop(value: PictureCrop) {
        // null/undefined resets the crop.
        const source: Partial<PictureCrop> = value != null ? value : {};
        this.layoutPropsValue.crop = {
            top: requireCropEdge('top', source.top),
            bottom: requireCropEdge('bottom', source.bottom),
            left: requireCropEdge('left', source.left),
            right: requireCropEdge('right', source.right)
        };
        this.layoutDirtyValue = true;
    }
    /**
     * Gets or sets the text wrapping type. Same as {@link wrapText}; matches the .NET `WPicture.TextWrappingType` name.
     */
    get textWrappingType(): TextWrappingType {
        return this.wrapText;
    }
    set textWrappingType(value: TextWrappingType) {
        this.wrapText = value;
    }
    /**
     * Gets or sets whether the picture is below the text. Same as {@link behindDocument}; matches the .NET `WPicture.IsBelowText` name.
     */
    get isBelowText(): boolean {
        return this.behindDocument;
    }
    set isBelowText(value: boolean) {
        this.behindDocument = value;
    }
    /**
     * Gets or sets the z-order index. Same as {@link zOrder}; matches the .NET `WPicture.OrderIndex` name.
     */
    get orderIndex(): number {
        return this.zOrder;
    }
    set orderIndex(value: number) {
        this.zOrder = value;
    }
    /**
     * Gets or sets the crop offsets in percent. Same data as {@link crop}; matches the .NET `WPicture.FillRectangle` member names.
     */
    get fillRectangle(): { topOffset: number; bottomOffset: number; leftOffset: number; rightOffset: number; } {
        const c: PictureCrop = this.crop;
        return { topOffset: c.top, bottomOffset: c.bottom, leftOffset: c.left, rightOffset: c.right };
    }
    set fillRectangle(value: { topOffset: number; bottomOffset: number; leftOffset: number; rightOffset: number; }) {
        const v: Partial<typeof value> = value != null ? value : {};
        this.crop = { top: v.topOffset, bottom: v.bottomOffset, left: v.leftOffset, right: v.rightOffset } as PictureCrop;
    }
    /**
     * Gets or sets the alternative text. Same as {@link description}; matches the .NET `WPicture.AlternativeText` name.
     */
    get alternativeText(): string | undefined {
        return this.description;
    }
    set alternativeText(value: string | undefined) {
        this.description = value;
    }
    /**
     * Gets or sets the web address of the linked image (`a:blip/@r:link`, an external image relationship).
     *
     * A picture that has both embedded image bytes and an external link keeps both (the embedded image is the
     * fallback). Setting `undefined` or an empty string removes the link. The link is read from the document
     * relationships when it is opened.
     *
     * @defaultValue `undefined`
     * @throws TypeError when `value` is neither a string nor undefined.
     */
    get externalLink(): string | undefined {
        return this.externalLinkValue;
    }
    set externalLink(value: string | undefined) {
        if (value != null && typeof value !== 'string') {
            throw new TypeError('externalLink must be a string or undefined');
        }
        this.externalLinkValue = value != null && value.length > 0 ? value : undefined;
        if (this.externalLinkValue === undefined) {
            // Removing the address removes `a:blip/@r:link`; the relationship is dropped with it.
            this.linkRelationshipIdValue = undefined;
        }
    }
    /**
     * Gets a value indicating whether the picture hyperlink (`a:hlinkClick/@r:id`) targets an external web address.
     *
     * The value is `true` only when the hyperlink relationship resolves to a non-empty target with
     * `TargetMode="External"`. It is `false` when the picture has no hyperlink, the relationship id is empty,
     * the relationship is internal, or the relationship cannot be resolved.
     *
     * @defaultValue `false`
     * @private
     */
    get hasExternalHyperlink(): boolean {
        const id: string | undefined = this.hyperlinkRelationshipIdValue;
        if (id === undefined || id.trim().length === 0) {
            return false;
        }
        const authored: string | undefined = this.hyperlinkTargetValue;
        if (authored !== undefined && authored.trim().length > 0) {
            return true;
        }
        const host: WordDocument | undefined = hostDocumentOf(this);
        if (host === undefined) {
            return this.externalHyperlinkSnapshot === true;
        }
        const resolved: boolean | undefined = resolvePictureHyperlinkExternal(host, id);
        if (resolved !== undefined) {
            return resolved;
        }
        const rels: Relationships = relationshipsForPart(host.opcPackage(), partName('/word/document.xml'));
        for (const rel of rels.items) {
            if (rel.id === id) {
                return rel.targetMode === TargetMode.External && rel.target.trim().length > 0;
            }
        }
        return false;
    }
    /**
     * Gets or sets the raw image bytes of the picture (the bytes behind `a:blip/@r:embed`).
     *
     * Matches .NET `WPicture.ImageBytes`. The getter returns a copy, so mutating the returned array never changes
     * the picture. The setter stores a copy of the supplied bytes: on a picture that belongs to a document it loads the
     * image (like {@link loadImage}); on a picture that is not yet attached to a document the bytes are kept and registered
     * when the picture is imported into a document. Empty arrays are ignored and never produce an image part.
     *
     * @defaultValue `undefined`
     * @throws TypeError when the value is neither a Uint8Array nor undefined.
     * @public
     */
    get imageBytes(): Uint8Array | undefined {
        const host: WordDocument | undefined = hostDocumentOf(this);
        let bytes: Uint8Array | undefined = this.loadedPartBytes !== undefined ? this.loadedPartBytes
            : host === undefined ? undefined : inlinePictureBytes(host, this);
        if (bytes === undefined || bytes.length === 0) {
            bytes = this.cloneSourceBytes;
        }
        return bytes === undefined || bytes.length === 0 ? undefined : bytes.slice();
    }
    set imageBytes(value: Uint8Array | undefined) {
        if (value != null && !(value instanceof Uint8Array)) {
            throw new TypeError('imageBytes must be a Uint8Array or undefined');
        }
        if (value == null || value.length === 0) {
            return;
        }
        const copy: Uint8Array = value.slice();
        if (hostDocumentOf(this) === undefined) {
            this.cloneSourceBytes = copy;
            return;
        }
        this.loadImage(copy);
    }
    /**
     * Gets or sets a value indicating whether the picture is visible (`wp:docPr/@hidden` absent). The default
     * value is `true`. Matches .NET `WPicture.Visible`.
     *
     * @throws TypeError when `value` is not a boolean.
     */
    get visible(): boolean {
        return !this.hiddenValue;
    }
    set visible(value: boolean) {
        if (typeof value !== 'boolean') {
            throw new TypeError('visible must be a boolean');
        }
        if (this.hiddenValue === !value) {
            return;
        }
        this.hiddenValue = !value;
        this.layoutDirtyValue = true;
    }
    /**
     * Gets a value indicating whether the picture is a VML shape picture (read from a supported VML `w:pict`).
     * It is not inferred from missing image data. Matches .NET `WPicture.IsShape`.
     *
     * @private
     */
    get isShape(): boolean {
        return this.is2007ShapeValue;
    }
    /**
     * Gets a value indicating whether the image is a Windows metafile (EMF or WMF).
     * Matches .NET `WPicture.IsMetaFile`; `false` when the image bytes are unavailable.
     *
     * @private
     */
    get isMetaFile(): boolean {
        const bytes: Uint8Array | undefined = this.imageBytesForScale();
        if (bytes === undefined) {
            return false;
        }
        const format: ImageFormat = sniffImageFormat(bytes);
        return format === ImageFormat.Emf || format === ImageFormat.Wmf;
    }
    /**
     * Gets or sets the width scale factor of the picture in percent (display width relative to the intrinsic
     * image width; 100 when the intrinsic size is unknown). Matches .NET `WPicture.WidthScale`.
     *
     * @throws RangeError when the value is not between 0 and 10675.
     */
    get widthScale(): number {
        const native: { width: number; height: number; } | undefined = this.nativeSizePoints();
        return native === undefined || native.width <= 0 ? 100 : (this.widthValue / native.width) * 100;
    }
    set widthScale(value: number) {
        requireScale(value);
        const native: { width: number; height: number; } | undefined = this.nativeSizePoints();
        if (native !== undefined && native.width > 0) {
            this.width = native.width * value / 100;
        } else {
            this.width = this.widthValue * value / 100;
        }
    }
    /**
     * Gets or sets the height scale factor of the picture in percent (display height relative to the intrinsic
     * image height; 100 when the intrinsic size is unknown). Matches .NET `WPicture.HeightScale`.
     *
     * @throws RangeError when the value is not between 0 and 10675.
     */
    get heightScale(): number {
        const native: { width: number; height: number; } | undefined = this.nativeSizePoints();
        return native === undefined || native.height <= 0 ? 100 : (this.heightValue / native.height) * 100;
    }
    set heightScale(value: number) {
        requireScale(value);
        const native: { width: number; height: number; } | undefined = this.nativeSizePoints();
        if (native !== undefined && native.height > 0) {
            this.height = native.height * value / 100;
        } else {
            this.height = this.heightValue * value / 100;
        }
    }
    /**
     * A clone or scratch picture that carries its own bytes registers them with the document of the paragraph it is
     * added to, so the image part exists before the document is saved. No-op when the picture already has a relationship.
     *
     * @param {WordDocument} document - The document that now owns this picture.
     * @returns {void} Nothing is returned.
     * @private
     */
    adoptPendingCloneBytes(document: WordDocument): void {
        if (this.relationshipIdValue.length === 0 && this.cloneSourceBytes !== undefined) {
            this.adoptCloneBytes(document);
        }
    }
    private imageBytesForScale(): Uint8Array | undefined {
        if (this.cloneSourceBytes !== undefined) {
            return this.cloneSourceBytes;
        }
        if (this.loadedPartBytes !== undefined) {
            return this.loadedPartBytes;
        }
        const host: WordDocument | undefined = hostDocumentOf(this);
        return host === undefined ? undefined : inlinePictureBytes(host, this);
    }
    /**
     * Records the image bytes of a picture loaded from a header/footer part, whose relationship
     * lives in that part's own rels rather than the main document's.
     *
     * @param {Uint8Array} bytes - The image bytes.
     * @returns {void} Nothing is returned.
     * @private
     */
    setLoadedPartBytes(bytes: Uint8Array): void {
        this.loadedPartBytes = bytes;
    }
    private nativeSizePoints(): { width: number; height: number; } | undefined {
        const bytes: Uint8Array | undefined = this.imageBytesForScale();
        const pixels: { width: number; height: number; } | undefined = bytes === undefined ? undefined : sniffImagePixelDimensions(bytes);
        return pixels === undefined ? undefined : { width: pxToPoint(pixels.width), height: pxToPoint(pixels.height) };
    }
    /**
     * @returns {string | undefined} The relationship id written as `a:blip/@r:link`.
     * @private
     */
    get linkRelationshipId(): string | undefined {
        return this.linkRelationshipIdValue;
    }
    /**
     * @param {string} relationshipId - The external image relationship id.
     * @param {string} target - The web address of the relationship.
     * @returns {void} Nothing is returned.
     * @private
     */
    resolveLinkRelationship(relationshipId: string, target: string | undefined): void {
        this.linkRelationshipIdValue = relationshipId;
        if (target !== undefined) {
            this.externalLinkValue = target;
        }
    }
    /**
     *  @private
     *
     * @returns {boolean} The result.
     */
    isPendingRelationship(): boolean {
        return this.relationshipIdValue.length === 0;
    }
    /**
     *  @private
     *
     * @param {string} relationshipId - The relationship id.
     * @returns {void} Nothing is returned.
     */
    resolveRelationshipId(relationshipId: string): void {
        this.relationshipIdValue = relationshipId;
    }
    /**
     *   Apply the wrapping, distance, z-order and crop fields of {@link ImageOptions}.
     *
     * @param {ImageOptions} options - The options.
     * @returns {void} Nothing is returned.
     * @private
     */
    applyLayoutOptions(options: ImageOptions): void {
        if (options.wrapText !== undefined) {
            this.wrapText = options.wrapText;
        }
        if (options.distanceFromTop !== undefined) {
            this.distanceFromTop = options.distanceFromTop;
        }
        if (options.distanceFromBottom !== undefined) {
            this.distanceFromBottom = options.distanceFromBottom;
        }
        if (options.distanceFromLeft !== undefined) {
            this.distanceFromLeft = options.distanceFromLeft;
        }
        if (options.distanceFromRight !== undefined) {
            this.distanceFromRight = options.distanceFromRight;
        }
        if (options.behindDocument !== undefined) {
            this.behindDocument = options.behindDocument;
        }
        if (options.allowOverlap !== undefined) {
            this.allowOverlap = options.allowOverlap;
        }
        if (options.layoutInCell !== undefined) {
            this.layoutInCell = options.layoutInCell;
        }
        if (options.zOrder !== undefined) {
            this.zOrder = options.zOrder;
        }
        if (options.crop !== undefined) {
            this.crop = options.crop;
        }
    }
    /**
     * @param {ImageOptions} options - The options.
     * @returns {void} Nothing is returned.
     * @private
     */
    applyAppendOptions(options: ImageOptions): void {
        if (options.name !== undefined) {
            this.name = options.name;
        }
        if (options.title !== undefined) {
            this.title = options.title;
        }
        if (options.description !== undefined) {
            this.description = options.description;
        }
        if (options.lockAspectRatio !== undefined) {
            this.lockAspectRatio = options.lockAspectRatio;
        }
        if (options.rotation !== undefined) {
            this.rotation = options.rotation;
        }
        if (options.flipHorizontal !== undefined) {
            this.flipHorizontal = options.flipHorizontal;
        }
        if (options.flipVertical !== undefined) {
            this.flipVertical = options.flipVertical;
        }
        const wrap: TextWrappingStyleType = options.textWrappingStyle !== undefined
            ? options.textWrappingStyle
            : options.wrapping;
        if (wrap !== undefined) {
            this.textWrappingStyle = wrap;
        }
        else if (options.placement !== undefined) {
            this.placement = options.placement;
        }
        if (options.horizontalOrigin !== undefined) {
            this.horizontalOrigin = options.horizontalOrigin;
        }
        if (options.verticalOrigin !== undefined) {
            this.verticalOrigin = options.verticalOrigin;
        }
        // Apply align before position so a simultaneous position wins XOR clear.
        if (options.horizontalAlignment !== undefined) {
            this.horizontalAlignment = options.horizontalAlignment;
        }
        if (options.verticalAlignment !== undefined) {
            this.verticalAlignment = options.verticalAlignment;
        }
        if (options.horizontalPosition !== undefined) {
            this.horizontalPosition = options.horizontalPosition;
        }
        if (options.verticalPosition !== undefined) {
            this.verticalPosition = options.verticalPosition;
        }
        this.applyLayoutOptions(options);
    }
    /**
     * Add a Word-style caption paragraph next to this picture.
     *
     * Creates a separate caption paragraph (built-in `Caption` style, centered,
     * spacing 30/240 twips) containing a `SEQ <captionName> \* <switch>` complex
     * field, inserted immediately before
     * ({@link CaptionPosition.Above}) or after ({@link CaptionPosition.Below})
     * the paragraph containing this picture. The picture and its paragraph are not
     * moved or modified. The initial field result is the next number in the
     * caption-name sequence; Microsoft Word remains authoritative on refresh.
     *
     * @returns {Paragraph} - Returns the new caption {@link Paragraph}; append additional caption text.
     * or adjust its formatting on the returned object.
     * @param {string} captionName - Specifies the caption name.
     * @param {CaptionNumberingFormat} numberingFormat - Specifies the numbering format.
     * @param {CaptionPosition} position - Specifies the position.
     * @throws DocxError `content/invalid-caption-name` when the name is empty or
     * whitespace-only.
     * @throws DocxError `content/invalid-caption-format` /
     * `content/invalid-caption-position` for unknown enum values.
     * @throws DetachedObjectError when this picture is not attached to a paragraph
     * in a main document body.
     */
    addCaption(captionName: string, numberingFormat: CaptionNumberingFormat, position: CaptionPosition): Paragraph {
        // Caption authoring reuses fields + styles. Those modules must not enter the
        // always-on core graph; load `./captions.js` (via `@syncfusion/ej2-docx/images` public
        // entry or a direct import) so the provider is installed first.
        return requirePictureCaptionAuthoring()(this, captionName, numberingFormat, position);
    }
    /**
     * Load image bytes into this picture instance.
     *
     * Loads image content into the current `Picture` instance, supporting:
     * - Newly created pictures
     * - Pictures loaded from existing documents
     *
     * If the picture already contains image data, calling `loadImage()` replaces
     * the existing image with the newly supplied image bytes. The replacement
     * occurs within the same `Picture` instance — no remove-and-add operation
     * is required.
     *
     * The Picture instance remains attached to its parent container after image
     * replacement. Parent references, collection indexes, and existing object
     * references remain unchanged. Only the underlying image data is replaced.
     *
     * @returns {void}
     * @param {Uint8Array} imageBytes - Specifies the image bytes.
     * @example
     * ```typescript
     * // Load image into a newly created picture
     * const picture = new Picture(document);
     * picture.loadImage(imageBytes);
     *
     * // Replace existing picture content (same instance / collection index)
     * const picture = paragraph.items[0] as Picture;
     * picture.loadImage(newImageBytes);
     * ```
     *
     * @throws DocxError when the picture is not attached to a document
     * @public
     */
    loadImage(imageBytes: Uint8Array): void;
    /**
     * Loads the SVG image and the fallback raster image of the picture.
     *
     * @param {Uint8Array} svgData - The byte array that specifies the SVG image as bytes.
     * @param {Uint8Array} imageBytes - The byte array that specifies the fallback image as bytes.
     * @returns {void} Nothing is returned.
     * @throws TypeError when `svgData` is null or undefined, or is not a *svg format
     * @public
     */
    loadImage(svgData: Uint8Array, imageBytes: Uint8Array): void;
    /**
     * Loads the image bytes (or the SVG data together with the fallback image bytes).
     *
     * @param {Uint8Array} imageOrSvgBytes - The image bytes, or the SVG bytes when a fallback image is also given.
     * @param {Uint8Array} fallbackImageBytes - The fallback image bytes for the SVG data.
     * @returns {void} Nothing is returned.
     * @private
     */
    loadImage(imageOrSvgBytes: Uint8Array, fallbackImageBytes?: Uint8Array): void {
        if (fallbackImageBytes !== undefined) {
            evaluateSvgImageBytes(imageOrSvgBytes);
            this.loadRasterImage(fallbackImageBytes);
            this.loadSvgImage(imageOrSvgBytes);
            return;
        }
        this.loadRasterImage(imageOrSvgBytes);
    }
    /**
     * Registers SVG bytes with the document this picture is bound to (used by `Paragraph.appendImage(svgData, fallback)`).
     *
     * @param {Uint8Array} svgData - The SVG bytes.
     * @returns {void} Nothing is returned.
     * @private
     */
    attachSvgData(svgData: Uint8Array): void {
        this.loadSvgImage(svgData);
    }
    // Registers the SVG bytes of this picture with the owning document.
    private loadSvgImage(svgData: Uint8Array): void {
        const document: WordDocument = hostDocumentOf(this);
        if (document === undefined) {
            throw new DocxError('model/detached-object', 'Picture is not attached to a document; cannot load SVG data');
        }
        const catalog: ImagesCatalog = imagesFor(document);
        const existingSvgId: string | undefined = this.svgRelationshipIdValue;
        if (existingSvgId !== undefined && existingSvgId.length > 0 && catalog.bytesForRelationship(existingSvgId) !== undefined) {
            catalog.replaceSvgBytes(existingSvgId, svgData);
        }
        else {
            this.svgRelationshipIdValue = undefined;
            catalog.registerPendingSvg(this, svgData);
        }
        this.layoutDirtyValue = true;
    }
    /**
     * Gets the SVG image as byte array. Read-only.
     *
     * @returns {Uint8Array | undefined} The byte array that represents SVG image bytes; undefined when the picture has no SVG image.
     * @public
     */
    get svgData(): Uint8Array | undefined {
        const document: WordDocument = hostDocumentOf(this);
        if (document === undefined) {
            return this.cloneSourceSvg;
        }
        const catalog: ImagesCatalog = imagesFor(document);
        const pending: Uint8Array | undefined = catalog.pendingSvgFor(this);
        if (pending !== undefined) {
            return pending;
        }
        if (this.svgRelationshipIdValue === undefined || this.svgRelationshipIdValue.length === 0) {
            return this.cloneSourceSvg;
        }
        return catalog.bytesForRelationship(this.svgRelationshipIdValue);
    }
    /**
     * @returns {string | undefined} The relationship id of the SVG part.
     * @private
     */
    get svgRelationshipId(): string | undefined {
        return this.svgRelationshipIdValue;
    }
    /**
     * @param {string} relationshipId - The relationship id.
     * @returns {void} Nothing is returned.
     * @private
     */
    resolveSvgRelationshipId(relationshipId: string): void {
        this.svgRelationshipIdValue = relationshipId;
    }
    // Loads the raster (fallback) image bytes.
    private loadRasterImage(imageBytes: Uint8Array): void {
        const document: WordDocument = hostDocumentOf(this);
        if (document === undefined) {
            throw new DocxError('model/detached-object', 'Picture is not attached to a document; cannot load image bytes');
        }
        const catalog: ImagesCatalog = imagesFor(document);
        const sniffed: ImageType = detectContentType(imageBytes);
        const contentType: ImageType = sniffed != null ? sniffed : PNG_CONTENT_TYPE;
        if (this.isPendingRelationship()) {
            if (catalog.pendingBytesFor(this) !== undefined) {
                catalog.updatePendingBytes(this, imageBytes);
            }
            else {
                catalog.registerPendingImage(this, imageBytes, contentType);
            }
            return;
        }
        // Materialized relationship: replace media bytes in place (layout / rId unchanged).
        catalog.replaceBytes(this.relationshipId, imageBytes);
    }
    /**
     * @returns {OpenXmlElement} The result.
     * @private
     */
    toOpenXml(): OpenXmlElement {
        // If relationship is still pending, try to materialize it on-demand
        if (this.relationshipIdValue.length === 0) {
            const document: WordDocument = hostDocumentOf(this);
            if (document !== undefined) {
                const catalog: ImagesCatalog = imagesFor(document);
                const pending: Uint8Array = catalog.pendingBytesFor(this);
                if (pending !== undefined) {
                    // Materialize the relationship by allocating a part for this picture
                    const usedKeys: Set<string> = usedPartNameKeys(document, catalog);
                    const allocated: { entry: ImagePartEntry; relationshipId: string; } = catalog.allocatePart(
                        pending,
                        (detectContentType(pending) || PNG_CONTENT_TYPE),
                        usedMainDocumentRelationshipIds(document),
                        usedKeys
                    );
                    this.resolveRelationshipId(allocated.relationshipId);
                    catalog.discardPendingImage(this);
                }
            }
        }

        const isLinkOnly: boolean = this.linkRelationshipIdValue !== undefined && this.linkRelationshipIdValue.length > 0;
        if (this.relationshipIdValue.length === 0 && !isLinkOnly) {
            throw new DocxError('model/detached-object', 'Inline image relationship id is not materialized; save the document first');
        }
        const svgOwner: WordDocument = hostDocumentOf(this);
        if (svgOwner !== undefined && imagesFor(svgOwner).pendingSvgFor(this) !== undefined) {
            imagesFor(svgOwner).materializeSvgFor(this, svgOwner);
        }
        const input: EncodePictureHostInput = {
            placement: this.placementValue,
            wrapping: this.wrappingValue,
            widthEmu: pointToEmus(this.widthValue),
            heightEmu: pointToEmus(this.heightValue),
            relationshipId: this.relationshipIdValue,
            name: this.nameValue,
            title: this.titleValue,
            description: this.descriptionValue,
            lockAspectRatio: this.lockAspectRatioValue,
            rotation: this.rotationValue,
            flipHorizontal: this.flipHorizontalValue,
            flipVertical: this.flipVerticalValue,
            horizontalOrigin: this.horizontalOriginValue != null ? this.horizontalOriginValue : HorizontalOrigin.Column,
            verticalOrigin: this.verticalOriginValue != null ? this.verticalOriginValue : VerticalOrigin.Paragraph,
            horizontalPosition: this.horizontalPositionValue,
            verticalPosition: this.verticalPositionValue,
            horizontalAlignment: this.horizontalAlignmentValue,
            verticalAlignment: this.verticalAlignmentValue,
            docPrId: this.docPrIdValue,
            preservedHost: this.preservedHostValue,
            layoutDirty: this.layoutDirtyValue,
            layoutProps: this.layoutPropsValue,
            hyperlinkRelationshipId: this.hyperlinkRelationshipIdValue,
            svgRelationshipId: this.svgRelationshipIdValue,
            linkRelationshipId: this.linkRelationshipIdValue,
            hidden: this.hiddenValue
        };
        // DocIO dispatch: a VML shape picture stays VML, and Word 2003 mode that is maintained writes VML as well.
        const saveHost: WordDocument | undefined = hostDocumentOf(this);
        const maintained2003: boolean = saveHost !== undefined && getMaintainCompatibilityMode(saveHost)
            && saveCompatibilityMode(saveHost) === CompatibilityMode.Word2003;
        return this.isShape || maintained2003 ? encodeVmlPictureHost(input) : encodePictureHost(input);
    }

    /**
     * Creates the duplicate copy of this picture.
     *
     * @returns {Picture} Cloned picture.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
     * let picture: Picture = paragraph.appendImage(imageBytes);
     * let clonedPicture: Picture = picture.clone();
     * paragraph.items.add(clonedPicture);
     * document.save('Result.docx');
     * ```
     * @public
     */
    clone(): Picture {
        const init: ImageInit = {
            relationshipId: this.relationshipIdValue,
            width: this.widthValue,
            height: this.heightValue,
            name: this.nameValue,
            title: this.titleValue,
            description: this.descriptionValue,
            lockAspectRatio: this.lockAspectRatioValue,
            rotation: this.rotationValue,
            flipHorizontal: this.flipHorizontalValue,
            flipVertical: this.flipVerticalValue,
            placement: this.placementValue,
            wrapping: this.wrappingValue,
            horizontalOrigin: this.horizontalOriginValue,
            verticalOrigin: this.verticalOriginValue,
            horizontalPosition: this.horizontalPositionValue,
            verticalPosition: this.verticalPositionValue,
            horizontalAlignment: this.horizontalAlignmentValue,
            verticalAlignment: this.verticalAlignmentValue,
            docPrId: this.docPrIdValue,
            preservedHost: this.preservedHostValue,
            ...(this.is2007ShapeValue ? { vmlOrigin: true } : {}),
            ...(this.vmlFillValue !== undefined ? { vmlFill: this.vmlFillValue } : {}),
            layoutDirty: this.layoutDirtyValue,
            layoutProps: this.layoutPropsValue,
            hyperlinkRelationshipId: this.hyperlinkRelationshipIdValue,
            hyperlinkTarget: this.hyperlinkTargetValue,
            ...(this.svgRelationshipIdValue !== undefined ? { svgRelationshipId: this.svgRelationshipIdValue } : {}),
            ...(this.linkRelationshipIdValue !== undefined ? { linkRelationshipId: this.linkRelationshipIdValue } : {}),
            ...(this.externalLinkValue !== undefined ? { externalLink: this.externalLinkValue } : {}),
            ...(this.hiddenValue ? { hidden: true } : {})
        };
        const copy: Picture = new Picture(init);
        copy.externalHyperlinkSnapshot = this.hasExternalHyperlink;
        const host: WordDocument | undefined = hostDocumentOf(this);
        const sourceBytes: Uint8Array | undefined = this.loadedPartBytes !== undefined ? this.loadedPartBytes
            : host !== undefined ? inlinePictureBytes(host, this) : this.cloneSourceBytes;
        copy.cloneSourceBytes = sourceBytes === undefined || sourceBytes.length === 0 ? undefined : sourceBytes.slice();
        if (host !== undefined) {
            const svg: Uint8Array | undefined = this.svgData;
            copy.cloneSourceSvg = svg === undefined ? undefined : svg.slice();
        }
        return copy;
    }
    /**
     * Registers explicit image `bytes` with `document` for this picture (header/footer imports,
     * where the source media lives under the part's own relationships).
     *
     * @param {WordDocument} document - The document that now owns this picture.
     * @param {Uint8Array} bytes - The image bytes.
     * @returns {void} Nothing is returned.
     * @private
     */
    adoptBytes(document: WordDocument, bytes: Uint8Array): void {
        this.cloneSourceBytes = bytes;
        this.adoptCloneBytes(document);
    }
    /**
     * Re-registers the image bytes captured by {@link clone} with `document`, giving this picture
     * its own media part there. Used when content is imported into another document.
     *
     * @param {WordDocument} document - The document that now owns this picture.
     * @returns {void} Nothing is returned.
     * @private
     */
    adoptCloneBytes(document: WordDocument): void {
        const bytes: Uint8Array | undefined = this.cloneSourceBytes;
        if (this.externalLinkValue !== undefined) {
            // The link relationship id belongs to the source package; the web address is re-registered on save.
            this.linkRelationshipIdValue = undefined;
        }
        if (bytes === undefined) {
            if (this.externalLinkValue !== undefined) {
                bindCaptionHostDocument(this, document);
            }
            return;
        }
        const svg: Uint8Array | undefined = this.cloneSourceSvg;
        this.cloneSourceBytes = undefined;
        this.cloneSourceSvg = undefined;
        this.relationshipIdValue = '';
        this.svgRelationshipIdValue = undefined;
        bindCaptionHostDocument(this, document);
        if (svg !== undefined) {
            this.loadImage(svg, bytes);
            return;
        }
        this.loadImage(bytes);
    }
}
/**
 * Image media parts linked from the Main Document.
 *
 * @private
 */
export class ImagesCatalog implements FeatureMultiPackagePart {
    private readonly entries: Map<PartName, ImagePartEntry>;
    private readonly byRelationshipId: Map<string, ImagePartEntry>;
    private readonly pendingRemovals: ImagePartEntry[];
    /** Extra relationship ids that point to a media part already held by an entry (read only). */
    private readonly aliasBytes: Map<string, Uint8Array>;
    /** Media parts referenced from non-main parts (headers/footers), applied on save. */
    private readonly scopedMedia: Array<{
        readonly source: PartName;
        readonly relationship: OpcRelationship;
        readonly media: ImagePartEntry;
    }> = [];
    private readonly pendingSvgs: Map<Picture, Uint8Array> = new Map<Picture, Uint8Array>();
    /** External image relationships (picture `externalLink`) waiting to be written on save. */
    private readonly pendingExternalLinks: Array<{
        readonly source: PartName;
        readonly relationship: OpcRelationship;
    }> = [];
    private readonly pendingImages: Map<Picture, {
        readonly bytes: Uint8Array;
        readonly contentType: ImageType;
    }>;
    /**
     *  @private
     *
     * @param {Map<PartName, ImagePartEntry>} entries - The entries.
     * @param {Map<string, Uint8Array>} aliases - Extra relationship ids that point to a media part already held by an entry.
     */
    constructor(entries: Map<PartName, ImagePartEntry>, aliases?: Map<string, Uint8Array>) {
        this.entries = entries;
        this.aliasBytes = aliases === undefined ? new Map<string, Uint8Array>() : aliases;
        this.byRelationshipId = new Map<string, ImagePartEntry>(
            [...entries.values()].map((entry: ImagePartEntry): [string, ImagePartEntry] => [entry.relationshipId, entry])
        );
        this.pendingRemovals = [];
        this.pendingImages = new Map();
    }
    /**
     *  @private
     *
     * @param {string} relationshipId - The relationship id.
     * @returns {void} Nothing is returned.
     */
    removeEntry(relationshipId: string): void {
        const entry: ImagePartEntry = this.byRelationshipId.get(relationshipId);
        if (entry === undefined) {
            return;
        }
        this.entries.delete(entry.partName);
        this.byRelationshipId.delete(relationshipId);
        this.pendingRemovals.push(entry);
    }
    /**
     *  @private
     *
     * @returns {boolean} The result.
     */
    isDirty(): boolean {
        if (this.pendingRemovals.length > 0 || this.pendingImages.size > 0 || this.pendingSvgs.size > 0 || this.scopedMedia.length > 0
            || this.pendingExternalLinks.length > 0) {
            return true;
        }
        for (const entry of this.entries.values()) {
            if (entry.dirty || entry.pendingRelationship !== undefined) {
                return true;
            }
        }
        return false;
    }
    /**
     *  @private
     *
     * @param {OpcPackage} pkg - The pkg.
     * @param {PartName} mainPartName - The main part name.
     * @returns {OpcPackage} The result.
     */
    applyToPackage(pkg: OpcPackage, mainPartName: PartName): OpcPackage {
        let next: OpcPackage = pkg;
        for (const entry of this.entries.values()) {
            if (!entry.dirty && entry.pendingRelationship === undefined) {
                continue;
            }
            const rel: OpcRelationship =
                entry.pendingRelationship != null
                    ? entry.pendingRelationship
                    : relationshipsForPart(next, mainPartName).items.find((item: OpcRelationship) => item.id === entry.relationshipId);
            next = replaceOrAddPackagePart(next, mainPartName, entry.partName, entry.contentType, entry.data, rel);
            entry.dirty = false;
            entry.pendingRelationship = undefined;
        }
        for (const entry of this.pendingRemovals) {
            next = removeImagePartFromPackage(next, mainPartName, entry);
        }
        this.pendingRemovals.length = 0;
        const written: Set<string> = new Set<string>();
        const bySource: Map<PartName, OpcRelationship[]> = new Map<PartName, OpcRelationship[]>();
        for (const item of this.scopedMedia) {
            if (!written.has(partNameKey(item.media.partName))) {
                written.add(partNameKey(item.media.partName));
                next = replaceOrAddPackagePart(next, item.source, item.media.partName, item.media.contentType, item.media.data, undefined);
            }
            const list: OpcRelationship[] = bySource.get(item.source);
            if (list === undefined) {
                bySource.set(item.source, [item.relationship]);
            }
            else {
                list.push(item.relationship);
            }
        }
        for (const item of this.pendingExternalLinks) {
            const list: OpcRelationship[] = bySource.get(item.source);
            if (list === undefined) {
                bySource.set(item.source, [item.relationship]);
            }
            else {
                list.push(item.relationship);
            }
        }
        for (const [source, added] of bySource) {
            const existing: Relationships = relationshipsForPart(next, source);
            const addedIds: Set<string> = new Set<string>(added.map((rel: OpcRelationship) => rel.id));
            const kept: OpcRelationship[] = existing.items.filter((rel: OpcRelationship) => !addedIds.has(rel.id));
            next = withPartRelationships(next, source, relationshipsWith([...kept, ...added], existing.opaque));
        }
        this.scopedMedia.length = 0;
        this.pendingExternalLinks.length = 0;
        return next;
    }
    /**
     *  Image bytes for a loaded relationship id.
     *
     * @param {string} relationshipId - Specifies the relationship id.
     * @returns {Uint8Array | undefined} Returns the result.
     */
    bytesForRelationship(relationshipId: string): Uint8Array | undefined {
        const entry: ImagePartEntry | undefined = this.byRelationshipId.get(relationshipId);
        return entry === undefined ? this.aliasBytes.get(relationshipId) : entry.data;
    }
    /**
     *   Pending picture bytes before save-time materialization.
     *
     * @param {Picture} picture - The picture.
     * @returns {Uint8Array | undefined} The result.
     * @private
     */
    pendingBytesFor(picture: Picture): Uint8Array | undefined {
        let ts331: any;
        return ((ts331 = this.pendingImages.get(picture)), ts331 == null ? undefined : ts331.bytes);
    }
    /**
     *   Record picture intent without allocating package ids.
     *
     * @param {Picture} picture - The picture.
     * @param {Uint8Array} bytes - The bytes.
     * @param {ImageType} contentType - The content type.
     * @returns {void} Nothing is returned.
     * @private
     */
    registerPendingImage(picture: Picture, bytes: Uint8Array, contentType: ImageType): void {
        this.pendingImages.set(picture, { bytes, contentType });
    }
    /**
     *   Drop a pending picture that was removed before save.
     *
     * @param {Picture} picture - The picture.
     * @returns {void} Nothing is returned.
     * @private
     */
    discardPendingImage(picture: Picture): void {
        this.pendingImages.delete(picture);
        this.pendingSvgs.delete(picture);
    }
    /**
     * @param {Picture} picture - The picture.
     * @returns {Uint8Array | undefined} The SVG bytes waiting for save-time materialization.
     * @private
     */
    pendingSvgFor(picture: Picture): Uint8Array | undefined {
        return this.pendingSvgs.get(picture);
    }
    /**
     * @param {Picture} picture - The picture.
     * @param {Uint8Array} svgData - The SVG bytes.
     * @returns {void} Nothing is returned.
     * @private
     */
    registerPendingSvg(picture: Picture, svgData: Uint8Array): void {
        this.pendingSvgs.set(picture, svgData);
    }
    /**
     * @param {string} relationshipId - The SVG relationship id.
     * @param {Uint8Array} svgData - The SVG bytes.
     * @returns {void} Nothing is returned.
     * @private
     */
    replaceSvgBytes(relationshipId: string, svgData: Uint8Array): void {
        const entry: ImagePartEntry = this.byRelationshipId.get(relationshipId);
        if (entry === undefined) {
            throw new DocxError('content/unknown-image', `Image relationship ${relationshipId} is not loaded`);
        }
        entry.data = svgData;
        entry.dirty = true;
    }
    /**
     * Allocates the SVG package part and relationship of a picture in the main document.
     *
     * @param {Picture} picture - The picture.
     * @param {WordDocument} document - The owning document.
     * @returns {void} Nothing is returned.
     * @private
     */
    materializeSvgFor(picture: Picture, document: WordDocument): void {
        const svg: Uint8Array | undefined = this.pendingSvgs.get(picture);
        if (svg === undefined) {
            return;
        }
        const allocated: { entry: ImagePartEntry; relationshipId: string; } = this.allocatePart(
            svg,
            SVG_CONTENT_TYPE,
            usedMainDocumentRelationshipIds(document),
            usedPartNameKeys(document, this)
        );
        picture.resolveSvgRelationshipId(allocated.relationshipId);
        this.pendingSvgs.delete(picture);
    }
    /**
     *   Replace bytes on a not-yet-materialized picture.
     *
     * @param {Picture} picture - The picture.
     * @param {Uint8Array} bytes - The bytes.
     * @returns {void} Nothing is returned.
     * @private
     */
    updatePendingBytes(picture: Picture, bytes: Uint8Array): void {
        const pending: { readonly bytes: Uint8Array; readonly contentType: ImageType; } = this.pendingImages.get(picture);
        if (pending === undefined) {
            throw new DocxError('content/unknown-image', 'Pending inline image was not found');
        }
        this.pendingImages.set(picture, { ...pending, bytes });
    }
    /**
     *  @private
     *
     * @param {WordDocument} document - The document.
     * @returns {void} Nothing is returned.
     */
    materializePending(document: WordDocument): void {
        this.materializeExternalLinks(document);
        if (this.pendingImages.size === 0 && this.pendingSvgs.size === 0) {
            return;
        }
        this.materializeHeaderFooterPending(document);
        if (this.pendingImages.size === 0 && this.pendingSvgs.size === 0) {
            return;
        }
        const hashToRelationshipId: Map<string, string> = new Map<string, string>();
        visitParagraphsInDocumentOrder(document, (paragraph: Paragraph) => {
            for (const picture of picturesInParagraph(paragraph)) {
                if (!picture.isPendingRelationship()) {
                    continue;
                }
                if (!picture.isPendingRelationship()) {
                    this.materializeSvgFor(picture, document);
                    continue;
                }
                const pending: { readonly bytes: Uint8Array; readonly contentType: ImageType; } = this.pendingImages.get(picture);
                if (pending === undefined) {
                    continue;
                }
                this.materializeSvgFor(picture, document);
                const hash: string = sha256(pending.bytes);
                let relationshipId: string = hashToRelationshipId.get(hash);
                if (relationshipId === undefined) {
                    const allocated: { entry: ImagePartEntry; relationshipId: string } = this.allocatePart(
                        pending.bytes,
                        pending.contentType,
                        usedRelationshipIds(document, this),
                        usedPartNameKeys(document, this)
                    );
                    relationshipId = allocated.relationshipId;
                    hashToRelationshipId.set(hash, relationshipId);
                }
                picture.resolveRelationshipId(relationshipId);
                this.pendingImages.delete(picture);
            }
        });
    }
    /**
     *  Registers the external image relationship of every picture whose `externalLink` has no matching
     *  relationship yet (main story and header/footer parts), reusing an existing one with the same address.
     *
     * @param {WordDocument} document - Specifies the document.
     * @returns {void} Nothing.
     */
    private materializeExternalLinks(document: WordDocument): void {
        const pkg: OpcPackage = document.opcPackage();
        const process: (paragraph: Paragraph, source: PartName, usedIds: Set<string>) => void =
            (paragraph: Paragraph, source: PartName, usedIds: Set<string>): void => {
                for (const picture of picturesInParagraph(paragraph)) {
                    const url: string | undefined = picture.externalLink;
                    if (url === undefined) {
                        continue;
                    }
                    const currentId: string | undefined = picture.linkRelationshipId;
                    if (currentId !== undefined && this.externalImageTarget(pkg, source, currentId) === url) {
                        continue;
                    }
                    let id: string | undefined = this.findExternalImageId(pkg, source, url);
                    if (id === undefined) {
                        id = allocateRelationshipId(usedIds);
                        usedIds.add(id);
                        this.pendingExternalLinks.push({
                            source,
                            relationship: {
                                id: id as RelationshipId,
                                type: IMAGE_RELATIONSHIP_TYPE,
                                target: url,
                                targetMode: TargetMode.External,
                                extraAttributes: [],
                                children: []
                            }
                        });
                    }
                    picture.resolveLinkRelationship(id, undefined);
                }
            };
        const mainSource: PartName = partName('/word/document.xml');
        const mainUsed: Set<string> = usedRelationshipIds(document, this);
        visitParagraphsInDocumentOrder(document, (paragraph: Paragraph) => process(paragraph, mainSource, mainUsed));
        for (const part of headerFooterPartBlocks(document)) {
            const used: Set<string> = new Set<string>(relationshipsForPart(pkg, part.partName).items.map((rel: OpcRelationship) => rel.id));
            for (const item of this.scopedMedia) {
                if (item.source === part.partName) {
                    used.add(item.relationship.id);
                }
            }
            for (const item of this.pendingExternalLinks) {
                if (item.source === part.partName) {
                    used.add(item.relationship.id);
                }
            }
            visitBlocksInDocumentOrder(part.blocks, (paragraph: Paragraph) => process(paragraph, part.partName, used));
        }
    }
    // Target of an external image relationship of `source`, from pending links first, then the package.
    private externalImageTarget(pkg: OpcPackage, source: PartName, id: string): string | undefined {
        const key: string = partNameKey(source);
        for (const item of this.pendingExternalLinks) {
            if (item.relationship.id === id && partNameKey(item.source) === key) {
                return item.relationship.target;
            }
        }
        const rel: OpcRelationship | undefined = relationshipsForPart(pkg, source).items.find((item: OpcRelationship) => item.id === id);
        return rel !== undefined && rel.targetMode === TargetMode.External ? rel.target : undefined;
    }
    // Id of an existing (or pending) external image relationship of `source` that points to `url`.
    private findExternalImageId(pkg: OpcPackage, source: PartName, url: string): string | undefined {
        const key: string = partNameKey(source);
        for (const item of this.pendingExternalLinks) {
            if (item.relationship.target === url && partNameKey(item.source) === key) {
                return item.relationship.id;
            }
        }
        const rel: OpcRelationship | undefined = relationshipsForPart(pkg, source).items.find((item: OpcRelationship) =>
            item.targetMode === TargetMode.External && item.target === url
            && IMAGE_RELATIONSHIP_TYPES.indexOf(item.type as (typeof IMAGE_RELATIONSHIP_TYPES)[number]) !== -1);
        return rel !== undefined ? rel.id : undefined;
    }
    /**
     *  Reads the web address of each picture's `a:blip/@r:link` from the relationships of the part it lives in.
     *
     * @param {WordDocument} document - Specifies the document.
     * @returns {void} Nothing.
     */
    private resolveExternalLinks(document: WordDocument): void {
        const pkg: OpcPackage = document.opcPackage();
        const resolve: (paragraph: Paragraph, rels: Relationships) => void = (paragraph: Paragraph, rels: Relationships): void => {
            for (const picture of picturesInParagraph(paragraph)) {
                const id: string | undefined = picture.linkRelationshipId;
                if (id === undefined || picture.externalLink !== undefined) {
                    continue;
                }
                const rel: OpcRelationship | undefined = rels.items.find((item: OpcRelationship) => item.id === id);
                if (rel !== undefined && rel.targetMode === TargetMode.External) {
                    picture.resolveLinkRelationship(id, rel.target);
                }
            }
        };
        const mainRels: Relationships = relationshipsForPart(pkg, partName('/word/document.xml'));
        visitParagraphsInDocumentOrder(document, (paragraph: Paragraph) => resolve(paragraph, mainRels));
        for (const part of headerFooterPartBlocks(document)) {
            const rels: Relationships = relationshipsForPart(pkg, part.partName);
            visitBlocksInDocumentOrder(part.blocks, (paragraph: Paragraph) => resolve(paragraph, rels));
        }
    }
    /**
     *  Resolve pending pictures that live in header/footer parts (relationships are part-scoped).
     *
     * @param {WordDocument} document - Specifies the document.
     * @returns {void} Nothing.
     */
    private materializeHeaderFooterPending(document: WordDocument): void {
        const catalog: { partBlocks?: () => ReadonlyArray<{ partName: PartName; blocks: ReadonlyArray<BlockContent>; }>; } = document.featurePart(featureId('headers-footers')) as {
            partBlocks?: () => ReadonlyArray<{
                partName: PartName;
                blocks: ReadonlyArray<BlockContent>;
            }>;
        } | undefined;
        if (catalog === undefined || catalog === null || typeof catalog.partBlocks !== 'function') {
            return;
        }
        const hashToMedia: Map<string, ImagePartEntry> = new Map<string, ImagePartEntry>();
        const usedNames: Set<string> = usedPartNameKeys(document, this);
        for (const item of this.scopedMedia) {
            usedNames.add(partNameKey(item.media.partName));
        }
        for (const part of catalog.partBlocks()) {
            const usedIds: Set<string> = new Set<string>(
                relationshipsForPart(document.opcPackage(), part.partName).items.map((rel: OpcRelationship) => rel.id)
            );
            for (const item of this.scopedMedia) {
                if (item.source === part.partName) {
                    usedIds.add(item.relationship.id);
                }
            }
            visitBlocksInDocumentOrder(part.blocks, (paragraph: Paragraph) => {
                for (const picture of picturesInParagraph(paragraph)) {
                    const pending: { readonly bytes: Uint8Array; readonly contentType: ImageType } = picture.isPendingRelationship()
                        ? this.pendingImages.get(picture)
                        : undefined;
                    this.materializeScopedSvg(picture, part.partName, usedIds, usedNames);
                    if (pending === undefined) {
                        continue;
                    }
                    const hash: string = sha256(pending.bytes);
                    let media: ImagePartEntry = hashToMedia.get(hash);
                    if (media === undefined) {
                        const name: PartName = allocateImagePartName(pending.contentType, usedNames);
                        usedNames.add(partNameKey(name));
                        media = {
                            partName: name,
                            relationshipId: allocateRelationshipId(new Set()),
                            relationshipType: IMAGE_RELATIONSHIP_TYPE,
                            contentType: pending.contentType,
                            data: pending.bytes,
                            dirty: true,
                            pendingRelationship: undefined
                        };
                        hashToMedia.set(hash, media);
                    }
                    const relId: RelationshipId = allocateRelationshipId(usedIds);
                    usedIds.add(relId);
                    this.scopedMedia.push({
                        source: part.partName,
                        media,
                        relationship: {
                            id: relId,
                            type: IMAGE_RELATIONSHIP_TYPE,
                            target: relativeTarget(media.partName),
                            extraAttributes: [],
                            children: []
                        }
                    });
                    picture.resolveRelationshipId(relId);
                    this.pendingImages.delete(picture);
                }
            });
        }
    }
    // Allocates the SVG media part and a part-scoped relationship for a header/footer picture.
    private materializeScopedSvg(picture: Picture, source: PartName, usedIds: Set<string>, usedNames: Set<string>): void {
        const svg: Uint8Array | undefined = this.pendingSvgs.get(picture);
        if (svg === undefined) {
            return;
        }
        const name: PartName = allocateImagePartName(SVG_CONTENT_TYPE, usedNames);
        usedNames.add(partNameKey(name));
        const media: ImagePartEntry = {
            partName: name,
            relationshipId: allocateRelationshipId(new Set()),
            relationshipType: IMAGE_RELATIONSHIP_TYPE,
            contentType: SVG_CONTENT_TYPE,
            data: svg,
            dirty: true,
            pendingRelationship: undefined
        };
        const relId: RelationshipId = allocateRelationshipId(usedIds);
        usedIds.add(relId);
        this.scopedMedia.push({
            source,
            media,
            relationship: {
                id: relId,
                type: IMAGE_RELATIONSHIP_TYPE,
                target: relativeTarget(media.partName),
                extraAttributes: [],
                children: []
            }
        });
        picture.resolveSvgRelationshipId(relId);
        this.pendingSvgs.delete(picture);
    }
    /**
     *  @private
     *
     * @returns {ReadonlyArray<string>} The result.
     */
    pendingRelationshipIds(): ReadonlyArray<string> {
        const mainSource: string = partNameKey(partName('/word/document.xml'));
        const external: string[] = this.pendingExternalLinks
            .filter((item: { source: PartName; relationship: OpcRelationship; }) => partNameKey(item.source) === mainSource)
            .map((item: { source: PartName; relationship: OpcRelationship; }) => item.relationship.id);
        return [...this.byRelationshipId.keys(), ...external];
    }
    /**
     *  @private
     *
     * @returns {ReadonlyArray<PartName>} The result.
     */
    pendingPartNames(): ReadonlyArray<PartName> {
        return [...this.entries.keys()];
    }
    /**
     *  @private
     *
     * @param {Uint8Array} data - The data.
     * @param {ImageType} contentType - The content type.
     * @param {ReadonlySet<string>} usedRelIds - The used rel ids.
     * @param {ReadonlySet<string>} usedPartNames - The used part names.
     * @returns {Object} The result.
     */
    allocatePart(data: Uint8Array, contentType: ImageType, usedRelIds: ReadonlySet<string>, usedPartNames: ReadonlySet<string>): {
        entry: ImagePartEntry;
        relationshipId: string;
    } {
        const partNameValue: PartName = allocateImagePartName(contentType, usedPartNames);
        let relId: RelationshipId = allocateRelationshipId(usedRelIds);
        while (this.byRelationshipId.has(relId)) {
            relId = allocateRelationshipId(new Set([...usedRelIds, relId]));
        }
        const entry: ImagePartEntry = {
            partName: partNameValue,
            relationshipId: relId,
            relationshipType: IMAGE_RELATIONSHIP_TYPE,
            contentType,
            data,
            dirty: true,
            pendingRelationship: {
                id: relId,
                type: IMAGE_RELATIONSHIP_TYPE,
                target: relativeTarget(partNameValue),
                extraAttributes: [],
                children: []
            }
        };
        this.entries.set(partNameValue, entry);
        this.byRelationshipId.set(relId, entry);
        return { entry, relationshipId: relId };
    }
    /**
     *  @private
     *
     * @param {string} relationshipId - The relationship id.
     * @param {Uint8Array} data - The data.
     * @returns {void} Nothing is returned.
     */
    replaceBytes(relationshipId: string, data: Uint8Array): void {
        const entry: ImagePartEntry = this.byRelationshipId.get(relationshipId);
        if (entry === undefined) {
            throw new DocxError('content/unknown-image', `Image relationship ${relationshipId} is not loaded`);
        }
        entry.data = data;
        const sniffed: ImageType = detectContentType(data);
        if (sniffed !== undefined) {
            entry.contentType = sniffed;
        }
        entry.dirty = true;
    }
    /**
     * Bind every inline picture in the main story to this document after body parse
     * so {@link Picture.loadImage} works when pictures are taken from
     * {@link Paragraph.items} without a prior {@link picturesInParagraph} walk.
     *
     * Invoked from {@link WordDocument.fromPackage} via duck-typed
     * `afterMainDocumentLoad` (same pattern as comments).
     *
     * @param {WordDocument} document - The document.
     * @returns {void} Nothing is returned.
     * @private
     */
    afterMainDocumentLoad(document: WordDocument): void {
        visitParagraphsInDocumentOrder(document, (paragraph: Paragraph) => {
            // Side effect: picturesInParagraph binds hostDocumentOf for each leaf.
            picturesInParagraph(paragraph);
        });
        this.resolveExternalLinks(document);
    }
}
function headerFooterPartBlocks(document: WordDocument): ReadonlyArray<{ partName: PartName; blocks: ReadonlyArray<BlockContent>; }> {
    const catalog: { partBlocks?: () => ReadonlyArray<{ partName: PartName; blocks: ReadonlyArray<BlockContent>; }>; } | undefined =
        document.featurePart(featureId('headers-footers')) as {
            partBlocks?: () => ReadonlyArray<{ partName: PartName; blocks: ReadonlyArray<BlockContent>; }>;
        } | undefined;
    if (catalog === undefined || catalog === null || typeof catalog.partBlocks !== 'function') {
        return [];
    }
    return catalog.partBlocks();
}
function extensionForContentType(contentType: ImageType): string {
    const extension: string | undefined = extensionForMediaType(contentType);
    return extension !== undefined ? extension : 'png';
}
function sha256(data: Uint8Array): string {
    return sha256Hex(data);
}
function relativeTarget(partNameValue: PartName): string {
    return partNameValue.slice('/word/'.length);
}
function allocateImagePartName(contentType: ImageType, used: ReadonlySet<string>): PartName {
    const ext: string = extensionForContentType(contentType);
    let index: number = 1;
    while (used.has(partNameKey(partName(`/word/media/image${String(index)}.${ext}`)))) {
        index += 1;
    }
    return partName(`/word/media/image${String(index)}.${ext}`);
}
/**
 * Resolve media content type for an image relationship target.
 * Keep non-PNG/JPEG types (e.g. GIF) so {@link ImagesCatalog.replaceBytes} can
 * find the relationship when replacing an existing picture.
 *
 * @param {PackagePart} part - Specifies the part.
 * @returns {string} Returns the result.
 */
function contentTypeForPart(part: PackagePart): string {
    if (part.contentType === PNG_CONTENT_TYPE || part.contentType === JPEG_CONTENT_TYPE) {
        return part.contentType;
    }
    if (part.contentType.startsWith('image/')) {
        return part.contentType;
    }
    const lower: string = part.name.toLowerCase();
    if (lower.endsWith('.png')) {
        return PNG_CONTENT_TYPE;
    }
    if (lower.endsWith('.jpeg') || lower.endsWith('.jpg')) {
        return JPEG_CONTENT_TYPE;
    }
    if (lower.endsWith('.gif')) {
        return 'image/gif';
    }
    for (const extension of ['svg', 'bmp', 'emf', 'wmf', 'ico', 'tif', 'tiff']) {
        if (lower.endsWith('.' + extension)) {
            const mapped: string | undefined = extension === 'tiff' ? 'image/tiff' : [SVG_CONTENT_TYPE, 'image/bmp', 'image/x-emf', 'image/x-wmf', 'image/x-icon', 'image/tiff'][['svg', 'bmp', 'emf', 'wmf', 'ico', 'tif'].indexOf(extension)];
            return mapped as string;
        }
    }
    if (part.contentType.length > 0) {
        return part.contentType;
    }
    return 'application/octet-stream';
}
function loadCatalog(pkg: OpcPackage, mainPartName: PartName): ImagesCatalog {
    const rels: Relationships = relationshipsForPart(pkg, mainPartName);
    const entries: Map<PartName, ImagePartEntry> = new Map<PartName, ImagePartEntry>();
    const aliases: Map<string, Uint8Array> = new Map<string, Uint8Array>();
    for (const rel of rels.items) {
        if (IMAGE_RELATIONSHIP_TYPES.indexOf(rel.type as (typeof IMAGE_RELATIONSHIP_TYPES)[number]) === -1) {
            continue;
        }
        // External image links are valid OPC; keep the relationship as-is and skip part load.
        if (rel.targetMode === TargetMode.External || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rel.target.trim())) {
            continue;
        }
        const target: PartName = resolveInternalTarget(rel.target, mainPartName);
        const part: PackagePart = partByName(pkg, target);
        if (part === undefined) {
            continue;
        }
        const contentType: string = contentTypeForPart(part);
        if (entries.has(part.name)) {
            // Several relationships may point to one media part; the entry keeps the first id, the others only read.
            aliases.set(rel.id, part.data);
            continue;
        }
        entries.set(part.name, {
            partName: part.name,
            relationshipId: rel.id,
            relationshipType: rel.type,
            contentType,
            data: part.data,
            dirty: false,
            pendingRelationship: undefined
        });
    }
    return new ImagesCatalog(entries, aliases);
}
function removeImagePartFromPackage(pkg: OpcPackage, mainPartName: PartName, entry: ImagePartEntry): OpcPackage {
    let next: OpcPackage = withRemovedPartLocal(pkg, entry.partName);
    next = withRemovedContentTypeOverrideLocal(next, entry.partName);
    next = withFilteredPartRelationshipsLocal(next, mainPartName, (rel: OpcRelationship) => rel.id !== entry.relationshipId);
    return next;
}
function withRemovedPartLocal(pkg: OpcPackage, name: PartName): OpcPackage {
    const key: string = partNameKey(name);
    const parts: PackagePart[] = pkg.parts.filter((part: PackagePart) => partNameKey(part.name) !== key);
    if (parts.length === pkg.parts.length) {
        return pkg;
    }
    return { ...pkg, parts };
}
function withRemovedContentTypeOverrideLocal(pkg: OpcPackage, logicalPartName: PartName): OpcPackage {
    return {
        ...pkg,
        contentTypes: {
            records: pkg.contentTypes.records.filter((record: ContentTypeRecord) => !(record.kind === 'override' && record.partName === logicalPartName))
        }
    };
}
function withFilteredPartRelationshipsLocal(pkg: OpcPackage, source: PartName, keep: (rel: OpcRelationship) => boolean): OpcPackage {
    const existing: Relationships = relationshipsForPart(pkg, source);
    const kept: OpcRelationship[] = existing.items.filter(keep);
    if (kept.length === existing.items.length) {
        return pkg;
    }
    return withPartRelationships(pkg, source, relationshipsWith(kept, existing.opaque));
}
function usedRelationshipIds(document: WordDocument, _catalog: ImagesCatalog): Set<string> {
    // Shared across multi-part features so concurrent pending allocations cannot
    // emit the same main-document rId (ink + images materialize independently).
    return usedMainDocumentRelationshipIds(document);
}
function usedPartNameKeys(document: WordDocument, catalog: ImagesCatalog): Set<string> {
    const used: Set<string> = new Set<string>();
    for (const part of document.opcPackage().parts) {
        used.add(partNameKey(part.name));
    }
    for (const name of catalog.pendingPartNames()) {
        used.add(partNameKey(name));
    }
    return used;
}
let registered: boolean = false;
/**
 *   Test hook
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function resetImagesFeatureForTests(): void {
    registered = false;
}
/**
 *   Register the images multi-part and inline drawing handlers. Idempotent.
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerImagesFeature(): void {
    if (registered) {
        return;
    }
    registered = true;
    registerFeature({ id: IMAGES });
    registerFeatureMultiPartHandler({
        featureId: IMAGES,
        relationshipTypes: IMAGE_RELATIONSHIP_TYPES,
        loadParts(pkg: OpcPackage, ctx: FeatureMultiPartLoadContext): ImagesCatalog {
            return loadCatalog(pkg, ctx.mainPartName);
        }
    });
    registerFeatureMaterializeHandler({
        featureId: IMAGES,
        materialize(document: WordDocument): void {
            const part: FeaturePartState = document.featurePart(IMAGES);
            if (part instanceof ImagesCatalog) {
                part.materializePending(document);
            }
        }
    });
    registerFeatureRunLeafHandler({
        featureId: IMAGES,
        wmlLocalName: 'drawing',
        tryParse(element: OpenXmlElement): Picture | undefined {
            const state: PictureHostState = decodePictureHost(element);
            if (state === undefined) {
                return undefined;
            }
            return Picture.fromHostState(state);
        }
    });
    // A picture wrapped in mc:AlternateContent (the Choice holds the drawing, the Fallback its VML copy) becomes a Picture.
    registerFeatureRunLeafHandler({
        featureId: IMAGES,
        wmlLocalName: 'AlternateContent',
        namespaceUri: 'http://schemas.openxmlformats.org/markup-compatibility/2006',
        tryParse(element: OpenXmlElement): Picture | undefined {
            const state: PictureHostState = decodeAlternateContentPictureHost(element);
            return state === undefined ? undefined : Picture.fromHostState(state);
        }
    });
    // A plain VML picture (compatibility mode) becomes a Picture, not a drawing shape.
    registerFeatureRunLeafHandler({
        featureId: IMAGES,
        wmlLocalName: 'pict',
        tryParse(element: OpenXmlElement): Picture | undefined {
            const state: PictureHostState = decodeVmlPictureHost(element);
            return state === undefined ? undefined : Picture.fromHostState(state);
        }
    }, { prepend: true });
}
/**
 * Image media catalog for a document.
 *
 * @param {WordDocument} document - The document.
 * @returns {ImagesCatalog} The result.
 * @throws DocxError `UNKNOWN_FEATURE` when the module was not registered before load.
 * @private
 */
export function imagesFor(document: WordDocument): ImagesCatalog {
    const part: FeaturePartState = document.featurePart(IMAGES);
    if (part === undefined || !(part instanceof ImagesCatalog)) {
        throw new DocxError('feature/not-registered', 'Images catalog was not loaded; call registerImagesFeature() before WordDocument.open');
    }
    return part;
}
/**
 * Inline pictures in a paragraph, in document order (including nested inline content controls).
 *
 * @param {Paragraph} paragraph - The paragraph.
 * @returns {ReadonlyArray<Picture>} The result.
 * @private
 */
export function picturesInParagraph(paragraph: Paragraph): ReadonlyArray<Picture> {
    const found: Picture[] = [];
    let host: WordDocument | undefined;
    collectPicturesFromParagraphItems(paragraph.items.snapshot(), found, () => {
        if (host === undefined) {
            host = tryParagraphDocument(paragraph);
        }
        return host;
    });
    return found;
}
/**
 * @param {Paragraph} paragraph - The paragraph.
 * @returns {ReadonlyArray<Picture>} The result.
 * @deprecated Use {@link picturesInParagraph} instead.
 * @private
 */
export function imagesInParagraph(paragraph: Paragraph): ReadonlyArray<Picture> {
    return picturesInParagraph(paragraph);
}
function collectPicturesFromParagraphItems(
    items: ReadonlyArray<ParagraphItem>,
    found: Picture[],
    hostOf: () => WordDocument | undefined
): void {
    for (const item of items) {
        if (item instanceof Picture) {
            const resolvedHost: WordDocument = hostDocumentOf(item);
            const host: WordDocument = resolvedHost !== undefined ? resolvedHost : hostOf();
            if (host !== undefined) {
                bindCaptionHostDocument(item, host);
            }
            found.push(item);
            continue;
        }
        if (item instanceof FeatureRunParagraphItem && isPictureLeaf(item)) {
            const leaf: Picture = item.value as Picture;
            const resolvedLeafHost: WordDocument = hostDocumentOf(leaf);
            const host: WordDocument = resolvedLeafHost !== undefined ? resolvedLeafHost : hostOf();
            if (host !== undefined) {
                bindCaptionHostDocument(leaf, host);
            }
            found.push(leaf);
            continue;
        }
        const nested: ReadonlyArray<ParagraphItem> = nestedParagraphItemsOf(item);
        if (nested !== undefined) {
            collectPicturesFromParagraphItems(nested, found, hostOf);
        }
    }
}
/**
 *  Nested run-level items under an inline content control (public or wrapper).
 *
 * @param {ParagraphItem} item - Specifies the item.
 * @returns {ReadonlyArray<ParagraphItem> | undefined} Returns the result.
 */
function nestedParagraphItemsOf(item: ParagraphItem): ReadonlyArray<ParagraphItem> | undefined {
    return nestedParagraphItemsOfValue(item);
}
function nestedParagraphItemsOfValue(value: unknown): ReadonlyArray<ParagraphItem> | undefined {
    if (value === null || typeof value !== 'object') {
        return undefined;
    }
    const candidate: {
        entityType?: EntityType;
        paragraphItems?: { snapshot?: () => ReadonlyArray<ParagraphItem> } | Iterable<ParagraphItem>;
    } = value as {
        entityType?: EntityType;
        paragraphItems?: { snapshot?: () => ReadonlyArray<ParagraphItem> } | Iterable<ParagraphItem>;
    };
    if (candidate.entityType !== EntityType.InlineContentControl) {
        return undefined;
    }
    const collection: { snapshot?: () => ReadonlyArray<ParagraphItem>; } | Iterable<ParagraphItem> = candidate.paragraphItems;
    if (collection === undefined) {
        return undefined;
    }
    if (typeof (collection as { snapshot?: unknown }).snapshot === 'function') {
        return (collection as { snapshot: () => ReadonlyArray<ParagraphItem> }).snapshot();
    }
    return [...(collection as Iterable<ParagraphItem>)];
}
function tryParagraphDocument(paragraph: Paragraph): WordDocument | undefined {
    try {
        return paragraph.owningDocument();
    }
    catch {
        return undefined;
    }
}
/**
 * Inline picture bytes for a picture relationship.
 *
 * @param {WordDocument} document - The document.
 * @param {Picture} picture - The picture.
 * @returns {Uint8Array | undefined} The result.
 * @private
 */
export function inlinePictureBytes(document: WordDocument, picture: Picture): Uint8Array | undefined {
    const catalog: ImagesCatalog = imagesFor(document);
    const pending: Uint8Array = catalog.pendingBytesFor(picture);
    if (pending !== undefined) {
        return pending;
    }
    if (picture.relationshipId.length === 0) {
        return undefined;
    }
    return catalog.bytesForRelationship(picture.relationshipId);
}
/**
 * @param {WordDocument} document - The document.
 * @param {Picture} image - The image.
 * @returns {Uint8Array | undefined} The result.
 * @deprecated Use {@link inlinePictureBytes} instead.
 * @private
 */
export function inlineImageBytes(document: WordDocument, image: Picture): Uint8Array | undefined {
    return inlinePictureBytes(document, image);
}
/**
 * Replace picture media bytes without changing layout markup.
 *
 * @param {WordDocument} document - The document.
 * @param {Picture} picture - The picture.
 * @param {Uint8Array} bytes - The bytes.
 * @returns {void} Nothing is returned.
 * @private
 */
export function replaceInlinePictureBytes(document: WordDocument, picture: Picture, bytes: Uint8Array): void {
    const catalog: ImagesCatalog = imagesFor(document);
    if (picture.isPendingRelationship()) {
        catalog.updatePendingBytes(picture, bytes);
        return;
    }
    catalog.replaceBytes(picture.relationshipId, bytes);
}
/**
 * @param {WordDocument} document - The document.
 * @param {Picture} image - The image.
 * @param {Uint8Array} bytes - The bytes.
 * @returns {void} Nothing is returned.
 * @deprecated Use {@link replaceInlinePictureBytes} instead.
 * @private
 */
export function replaceInlineImageBytes(document: WordDocument, image: Picture, bytes: Uint8Array): void {
    replaceInlinePictureBytes(document, image, bytes);
}
// Drops the SVG media of a removed picture.
function removePictureSvg(document: WordDocument, picture: Picture): void {
    const svgId: string | undefined = picture.svgRelationshipId;
    imagesFor(document).discardPendingImage(picture);
    if (svgId !== undefined && svgId.length > 0) {
        imagesFor(document).removeEntry(svgId);
    }
}
/**
 * Remove an inline picture run from its paragraph and drop its media on the next save.
 *
 * @param {WordDocument} document - The document.
 * @param {Paragraph} paragraph - The paragraph.
 * @param {Picture} picture - The picture.
 * @returns {void} Nothing is returned.
 * @private
 */
export function removeInlinePicture(document: WordDocument, paragraph: Paragraph, picture: Picture): void {
    for (const item of paragraph.items.snapshot()) {
        if (item instanceof Picture && item === picture) {
            paragraph.removeFeatureRunItem(picture);
            if (!picture.isPendingRelationship()) {
                imagesFor(document).removeEntry(picture.relationshipId);
            }
            else {
                imagesFor(document).discardPendingImage(picture);
            }
            removePictureSvg(document, picture);
            return;
        }
        if (item instanceof FeatureRunParagraphItem && isPictureLeaf(item) && (item.value as Picture) === picture) {
            paragraph.removeFeatureRunItem(picture);
            if (!picture.isPendingRelationship()) {
                imagesFor(document).removeEntry(picture.relationshipId);
            }
            else {
                imagesFor(document).discardPendingImage(picture);
            }
            removePictureSvg(document, picture);
            return;
        }
    }
    throw new DocxError('content/unknown-image', 'Inline picture is not in this paragraph');
}
/**
 * @param {WordDocument} document - The document.
 * @param {Paragraph} paragraph - The paragraph.
 * @param {Picture} image - The image.
 * @returns {void} Nothing is returned.
 * @deprecated Use {@link removeInlinePicture} instead.
 * @private
 */
export function removeInlineImage(document: WordDocument, paragraph: Paragraph, image: Picture): void {
    removeInlinePicture(document, paragraph, image);
}
/**
 * Whether a paragraph item is a modeled inline picture from this module.
 *
 * @param {ParagraphItem | Picture} item - The item.
 * @returns {Object} The result.
 * @private
 */
export function isPictureLeaf(item: ParagraphItem | Picture): item is (FeatureRunParagraphItem & { value: Picture }) | Picture {
    if (item instanceof Picture) {
        return true;
    }
    return item instanceof FeatureRunParagraphItem && item.featureId === IMAGES && item.value instanceof Picture;
}
/**
 * @param {ParagraphItem | Picture} item - The item.
 * @returns {Object} The result.
 * @deprecated Use {@link isPictureLeaf} instead.
 * @private
 */
export function isImageLeaf(item: ParagraphItem | Picture): item is (FeatureRunParagraphItem & { value: Picture }) | Picture {
    return isPictureLeaf(item);
}
type AppendImageArgument = ImageOptions | Uint8Array;
Paragraph.prototype.appendImage = function (
    this: Paragraph, bytes: Uint8Array, optionsOrFallback?: AppendImageArgument, svgOptions?: ImageOptions
): Picture {
    // appendImage(svgData, fallbackImageBytes, options?) mirrors DocIO AppendPicture(svgData, imageBytes).
    const svgData: Uint8Array | undefined = optionsOrFallback instanceof Uint8Array ? bytes : undefined;
    if (svgData !== undefined) {
        evaluateSvgImageBytes(svgData);
        bytes = optionsOrFallback as Uint8Array;
    }
    const options: ImageOptions | undefined = svgData !== undefined ? svgOptions : optionsOrFallback as ImageOptions | undefined;
    const opts: ImageOptions = options != null ? options : {};
    const catalog: ImagesCatalog = imagesFor(this.owningDocument());
    const layout: { width: number; height: number; contentType: ImageType; } = resolveImageLayout(bytes, opts);
    const wrap: TextWrappingStyleType = opts.textWrappingStyle !== undefined ? opts.textWrappingStyle : opts.wrapping;
    const picture: Picture = new Picture(imageInit({
        relationshipId: '',
        width: layout.width,
        height: layout.height,
        name: opts.name != null ? opts.name : 'Picture',
        title: opts.title,
        description: opts.description,
        lockAspectRatio: opts.lockAspectRatio != null ? opts.lockAspectRatio : true,
        rotation: opts.rotation != null ? opts.rotation : 0,
        flipHorizontal: opts.flipHorizontal != null ? opts.flipHorizontal : false,
        flipVertical: opts.flipVertical != null ? opts.flipVertical : false,
        placement: opts.placement,
        wrapping: wrap,
        horizontalOrigin: opts.horizontalOrigin,
        verticalOrigin: opts.verticalOrigin,
        horizontalPosition: opts.horizontalPosition,
        verticalPosition: opts.verticalPosition,
        horizontalAlignment: opts.horizontalAlignment,
        verticalAlignment: opts.verticalAlignment,
        layoutDirty: true
    }));
    picture.applyLayoutOptions(opts);
    catalog.registerPendingImage(picture, bytes, layout.contentType);
    bindCaptionHostDocument(picture, this.owningDocument());
    if (svgData !== undefined) {
        picture.attachSvgData(svgData);
    }
    this.appendFeatureRunItem(IMAGES, picture);
    return picture;
};
registerAlwaysOnBodyFeatureBootstrap(() => {
    registerImagesFeature();
});
registerImagesFeature();
/**
 * @deprecated Use {@link Picture} instead.
 * @public
 */
export type Image = Picture;
