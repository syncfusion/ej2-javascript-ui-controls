/**
 * DrawingShape leaf — residual-preserving DrawingML/VML run child.
 *
 * @private
 */
import { WordDocument } from '../document/document';
import { EntityType } from '../document/entity-type';
import { FeatureRunLeaf } from '../document/feature-run-leaf';
import { Emus, pointToEmus, pointToCoordinateEmus, emuToPoint } from '../document/length';
import { Body } from '../document/body';
import { BodyItem } from '../document/body-item';
import { BlockContent, Paragraph } from '../document/paragraph';
import { FeatureRunParagraphItem, ParagraphItem } from '../document/text-range';
import { ParagraphItemOwner } from '../document/paragraph-item';
import { isWml, wmlElement } from '../document/wml';
import { DetachedObjectError, DocxError } from '../../core/errors/docx-error';
import { OpenXmlAttribute, OpenXmlChild, OpenXmlElement } from '../../core/xml/index';
import { assertEnumMember, HORIZONTAL_ALIGNMENT_SET, HORIZONTAL_ORIGIN_SET, TEXT_WRAPPING_STYLE_SET, TEXT_WRAPPING_TYPE_SET, TextWrappingStyle, TextWrappingType, VERTICAL_ALIGNMENT_SET, VERTICAL_ORIGIN_SET, HorizontalAlignment as HorizontalAlignmentType, HorizontalOrigin, TextWrappingStyle as TextWrappingStyleType, TextWrappingType as TextWrappingTypeType, VerticalAlignment as VerticalAlignmentType, VerticalOrigin } from '../images/layout-types';
import { Table as TableFeature } from '../tables/index';
import { isTableBlock, isTableBodyItem } from '../tables/index';
import { BlockContentControl } from '../content-controls/index';
import { isBlockContentControl } from '../content-controls/index';
import { FeatureBlock } from '../document/feature-block';

function bindFeatureBlockToDocument(value: FeatureBlock, document: WordDocument | undefined): void {
    if (document === undefined) {
        return;
    }
    if (typeof value !== 'object' || value === null || !('bindDocument' in value)) {
        return;
    }
    const bindDocument: (doc: WordDocument) => void = (value as {
        bindDocument: (doc: WordDocument) => void;
    }).bindDocument;
    bindDocument.call(value, document);
}
import {
    buildNestedWpsShape,
    buildDrawingMlHost,
    encodeAuthoredDrawingShape,
    encodeAuthoredGroup,
    findFirstElement,
    isNestedDrawingResidual,
    preferredDrawingElement,
    patchResidualCNvPr,
    patchResidualDocPr,
    patchResidualLayout,
    patchResidualHidden,
    readCNvPrIdentity,
    readDocPrIdentity,
    readResidualHidden,
    readDrawingLayout,
    readDrawingPositionState,
    readDrawingWrapState,
    VML_NS,
    WP_NS,
    WPG_NS,
    WPS_NS,
    attributeValue,
    parseTxbxContentBlocks,
    serializeTxbxContentBlocks,
    DrawingHostPlacement,
    DrawingDocPrIdentity,
    DrawingLayoutState,
    DrawingWrapState,
    DrawingPositionState
} from './host-codec';
import { BodyBlockParseContext } from '../../core/registry/block-handlers';
import { GradientStopInfo, readShapePropertiesState, ShapeFill, ShapeLine, ShapeLineKind, ShapePropertiesState, ShapeShadow } from './sp-pr';
import { themeFor } from '../styles/theme';
import { partByName, relationshipsForPart, OpcPackage, PackagePart } from '../../core/opc/package';
import { partName, resolveInternalTarget, PartName } from '../../core/opc/part-name';
import { OpcRelationship, TargetMode } from '../../core/opc/relationships';
import { ThemePart } from '../styles/theme';
import { readShapeThemeStyle, resolveShapeThemeStyle, ShapeThemeStyle, ResolvedShapeThemeStyle } from './theme-style';
import {
    buildCustomGeometry, cloneCustomGeometry, CustomGeometry, editingPointsOf, findShapeSpPr, HorizontalRuleFormat, isHorizontalRuleHost,
    isLineGeometry, LineTransform, lineEndpointsOf, patchShapeGeometry, readCustomGeometry, readHorizontalRule, readLineTransform,
    ShapePoint, transformForEndpoints
} from './geometry-extras';
import { buildBodyPrElement, findTxbxContentElement, findTxbxElement, readBodyPropertiesState, BodyInsets, BodyPropertiesState, TextAnchoring, TextAutoFit, TextBodyWrap, TextHorzOverflow, TextVerticalType, TextVertOverflow } from './body-pr';
import { AutoShapeType, autoShapeTypeToPreset, isPresetAutoShapeType, isStShapeType, presetToAutoShapeType } from './shape-types';
import { defaultAuthoredShapeFill, FillFormat, FillFormatOwner } from './fill-format';
import { defaultAuthoredShapeLine, LineFormat, LineFormatOwner } from './line-format';
import { WrapFormat, WrapFormatOwner } from './wrap-format';
import { TextFrame, TextFrameOwner } from './text-frame';
import { TextBoxFormat } from './text-box-format';
import { CharacterFormat } from '../document/character-format';
import { TextDirection, TextVerticalAlignment } from './body-pr';
import { ANCHOR_DEFAULT_SIDE_DIST_EMU, DRAWING, ShapeOptions, DrawingEncoding, DrawingExtent, DrawingPlacement, DrawingVariant } from './types';
import { dropStaleFallback, isForeignGroupChild, nestedGroupFromTopLevel, nestedShapeFromTopLevel } from './group-convert';
import { cloneResidualElement, collectRelationshipIds, detectDmlVariant, detectVmlVariant, elementChildren, emptyTxbxParagraphBlocks, findNestedDrawingContainer, isElement, remapResidualRelationshipIds, replaceTextBoxAltChunks, residualHasVmlFallback } from './residual-utils';
import { drawingShapeInit, encodeDrawingShapeInput, encodeGroupInput, modeledFillForEncode, modeledLineForEncode } from './encode-builders';
import { allocateDocPrId } from './parse-register';
import { createInitForDocument, isDocumentArgument, requireDocument } from './document-init';
import { SizeF } from '../document/page-setup';
import { Picture } from '../images/index';
import { decodeVmlGroupChildPicture } from '../images/host-codec';
import { PicturePlacement } from '../images/layout-types';
import { isNestedPictureModified, isPictureSlot, nestedPicFromPicture, pictureFromNestedPic } from './group-picture';
import {
    findVmlTextboxElement,
    patchVmlCoordinates,
    patchVmlShape,
    readVmlCoordinatePair,
    readVmlMargin,
    isVmlPositionAbsolute,
    parseVmlBoolean,
    parseVmlColor,
    parseVmlLength,
    isVmlLineShape, isVmlStrokeOff, readVmlFlip,
    readVmlGradientFill,
    readVmlConnectorEndpoints,
    readVmlLineEndpoints,
    readVmlShadow,
    VmlShadow,
    readVmlOfficeAttribute,
    readVmlPosition,
    readVmlRotation,
    readVmlShapeAttribute,
    readVmlStyleLength,
    readVmlStyleValue,
    readVmlTextInset,
    readVmlWrap,
    findVmlCoordinateElement,
    VML_DEFAULT_COORD_ORIGIN,
    VML_DEFAULT_COORD_SIZE,
    VmlCoordinateModel,
    VmlGradientFill,
    VmlPair,
    VmlShapePatch
} from './vml-coordinates';
import { resolveVmlGeometry, VmlGeometry } from './vml-geometry';
import { isHorizontalOriginToken, isVerticalOriginToken, loadedRelativeState, patchRelativeLayout, readRelativeLayout, readVmlRelativeLayout, RELATIVE_DEFAULTS, RelativeLayoutRead, RelativeLayoutState, vmlHorizontalOrigin, vmlHorizontalToken, vmlRelativeStyle, vmlVerticalOrigin, vmlVerticalToken } from './shape-relative';
import { DEFAULT_SHAPE_Z_ORDER_POSITION, MAX_SHAPE_Z_ORDER_POSITION, patchRelativeHeight, patchXfrmPoints, readNestedExtentPoints, readRelativeHeight, readXfrmPoints, XfrmPointsPatch } from './shape-transform';
const VML_CHILD_SHAPE_NAMES: ReadonlyArray<string> = ['group', 'shape', 'rect', 'roundrect', 'oval', 'line', 'polyline', 'curve', 'arc'];
/**
 * Modeled group-coordinate points of a shape.
 *
 * @private
 */
export interface ModeledXfrm {
    off: { x?: number; y?: number };
    chOff: { x?: number; y?: number };
    chExt: { x?: number; y?: number };
}
/**
 * Internal shape dirty-state token. Not part of the public API.
 *
 * @private
 */
export type DirtyMode = 'clean' | 'identity' | 'layout' | 'structure';
/**
 * Shape `w:txbxContent` story as a document {@link Body}.
 * Syncs the live block store back onto the parent shape on mutate.
 *
 * @private
 */
class ShapeTextBoxBody extends Body {
    private readonly hostShape: DrawingShape;
    constructor(
        hostShape: DrawingShape,
        document: WordDocument | undefined,
        items: ReadonlyArray<BlockContent>
    ) {
        super(document, items);
        this.hostShape = hostShape;
        this.setOwnerItem(hostShape);
        // The base constructor attached the paragraphs before the host shape existed, so
        // document-owned indexes (bookmarks) could not resolve a document; attach again now.
        this.rebindToDocument();
    }
    /**
     * Re-attaches the paragraphs when the host shape can resolve its document, so document-owned
     * indexes register their items.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    rebindToDocument(): void {
        try {
            this.setOwningDocument(this.hostShape.internalOwningDocument());
        } catch (e) {
            // Shape not anchored yet; bindAnchoringParagraph retries.
        }
    }
    /**
     * A text box story accepts content before its shape is anchored in a document (for example a clone).
     *
     * @returns {boolean} Always true.
     * @private
     */
    supportsDetachedInsert(): boolean {
        return true;
    }
    /**
     * Paragraph that anchors the hosting shape (document-order key for owned indexes).
     *
     * @returns {Paragraph | undefined} The anchoring paragraph.
     * @private
     */
    anchorParagraph(): Paragraph | undefined {
        return this.hostShape.getAnchoringParagraph();
    }
    /**
     * @returns {number} Position of the hosting shape among the anchoring paragraph items.
     * @private
     */
    anchorItemIndex(): number {
        const anchor: Paragraph | undefined = this.hostShape.getAnchoringParagraph();
        if (anchor === undefined) {
            return -1;
        }
        return anchor.items.toArray().findIndex((item: ParagraphItem) =>
            item === (this.hostShape as unknown) || (item as { value?: unknown }).value === this.hostShape);
    }
    /**
     * @param {ReadonlyArray<BlockContent>} blocks - The blocks.
     * @returns {void} Nothing is returned.
     * @private
     */
    replaceRawBlocks(blocks: ReadonlyArray<BlockContent>): void {
        super.replaceRawBlocks(blocks);
        this.hostShape.syncTxbxBlocksFromBody(this.rawBlocks());
    }
    /**
     * Prefer the shape anchor document when the body was constructed detached.
     *
     * @returns {WordDocument} The result.
     * @private
     */
    owningDocument(): WordDocument {
        try {
            return super.owningDocument();
        } catch (e) {
            return this.hostShape.internalOwningDocument();
        }
    }
}
/**
 * Cached `wps:spPr` MVP state read from residual (lazy).
 *
 * @private
 */
export interface ShapePropertiesStateCached {
    readonly presetGeometry: string | undefined;
    readonly useCustomGeometry: boolean;
    readonly fill: ShapeFill | undefined;
    readonly line: ShapeLine | undefined;
    readonly hasThemeStyle: boolean;
}
/**
 * Specifies the initialization options used to create a drawing shape from an existing DrawingML drawing,
 * including its encoding, placement, geometry, text wrapping, position, fill, and outline.
 *
 * @private
 */
export interface DrawingShapeInit {
    /**
     * Gets the encoding (inline or anchored) of the drawing that hosts the shape.
     */
    readonly encoding: DrawingEncoding;
    /**
     * Gets the preserved OpenXML element that holds the shape markup, which is not modeled by the library.
     */
    readonly residual: OpenXmlElement;
    /**
     * Gets the dirty state of the shape, which decides whether the markup is written back unchanged or re-serialized.
     */
    readonly dirty: DirtyMode;
    /**
     * Gets the non-visual drawing name of the shape (`wp:docPr/@name`).
     */
    readonly name?: string | undefined;
    /**
     * Gets the title of the shape (`wp:docPr/@title`).
     */
    readonly title?: string | undefined;
    /**
     * Gets the alternative text description of the shape (`wp:docPr/@descr`).
     */
    readonly description?: string | undefined;
    /**
     * Gets the drawing object identifier of the shape (`wp:docPr/@id`).
     */
    readonly docPrId?: number | undefined;
    /**
     * Gets the placement of the shape, either inline with the text or anchored.
     */
    readonly placement?: DrawingHostPlacement | undefined;
    /**
     * Gets the display width in points.
     */
    readonly width?: number | undefined;
    /**
     * Gets the display height in points.
     */
    readonly height?: number | undefined;
    /**
     * Gets the name of the preset geometry of the shape (`a:prstGeom/@prst`).
     */
    readonly presetGeometry?: string | undefined;
    /**
     * Gets the rotation angle of the shape, in degrees.
     */
    readonly rotation?: number | undefined;
    /**
     * Gets a value indicating whether the aspect ratio of the shape is locked when it is resized.
     */
    readonly lockAspectRatio?: boolean | undefined;
    /**
     * Gets a value indicating whether the shape is flipped horizontally.
     */
    readonly flipHorizontal?: boolean | undefined;
    /**
     * Gets a value indicating whether the shape is flipped vertically.
     */
    readonly flipVertical?: boolean | undefined;
    /**
     * Gets the text wrapping style of the shape.
     */
    readonly wrapping?: TextWrappingStyleType | undefined;
    /**
     * Gets the wrap type.
     */
    readonly wrapType?: TextWrappingTypeType | undefined;
    /**
     * Gets the top text distance in points.
     */
    readonly distanceTop?: number | undefined;
    /**
     * Gets the bottom text distance in points.
     */
    readonly distanceBottom?: number | undefined;
    /**
     * Gets the left text distance in points.
     */
    readonly distanceLeft?: number | undefined;
    /**
     * Gets the right text distance in points.
     */
    readonly distanceRight?: number | undefined;
    /**
     * Gets a value indicating whether the shape is placed behind the document text.
     */
    readonly behindDocument?: boolean | undefined;
    /**
     * Gets the horizontal origin that the shape position is relative to.
     */
    readonly horizontalOrigin?: HorizontalOrigin | undefined;
    /**
     * Gets the vertical origin that the shape position is relative to.
     */
    readonly verticalOrigin?: VerticalOrigin | undefined;
    /**
     * Gets the horizontal offset in points.
     */
    readonly horizontalPosition?: number | undefined;
    /**
     * Gets the vertical offset in points.
     */
    readonly verticalPosition?: number | undefined;
    /**
     * Gets the horizontal alignment of the shape relative to the horizontal origin.
     */
    readonly horizontalAlignment?: HorizontalAlignmentType | undefined;
    /**
     * Gets the vertical alignment of the shape relative to the vertical origin.
     */
    readonly verticalAlignment?: VerticalAlignmentType | undefined;
    /**
     * Gets a value indicating whether the anchor of the shape is locked to its paragraph.
     */
    readonly lockAnchor?: boolean | undefined;
    /**
     * Gets a value indicating whether the shape is allowed to overlap other shapes.
     */
    readonly allowOverlap?: boolean | undefined;
    /**
     * Gets a value indicating whether the shape is laid out inside the table cell that contains its anchor.
     */
    readonly layoutInCell?: boolean | undefined;
    /**
     * Gets the fill of the shape.
     */
    readonly fill?: ShapeFill | undefined;
    /**
     * Gets the outline of the shape.
     */
    readonly line?: ShapeLine | undefined;
    /**
     * Gets the txbx content.
     */
    readonly txbxContent?: ReadonlyArray<OpenXmlElement> | undefined;
    /**
     * Gets the body pr element.
     */
    readonly bodyPrElement?: OpenXmlElement | undefined;
    /**
     * Gets the nested group/canvas children. When defined, the shape is a modeled group host even if the array is empty.
     */
    readonly children?: ReadonlyArray<DrawingShape> | undefined;
}
/**
 * Cached `wps:txbx` body state (lazy).
 *
 * @private
 */
export interface TextBoxStateCached {
    /** True when a `wps:txbx` (WML body) exists under the residual host. */
    readonly present: boolean;
    /**
     * Internal ordered store for `w:txbxContent` (paragraphs/tables/SDTs).
     * Public lists project via adapters.
     */
    readonly blocks: BlockContent[];
    /** Residual `wps:txbx` element for verbatim clone when body is untouched. */
    readonly residualTxbx: OpenXmlElement | undefined;
    /** Residual `w:txbxContent` element (may be absent in odd fixtures). */
    readonly residualTxbxContent: OpenXmlElement | undefined;
}

/**
 *  Collects the paragraphs of a block list, descending into table cells and nested tables.
 *
 * @param {ReadonlyArray<BlockContent>} blocks - The blocks.
 * @returns {Paragraph[]} The paragraphs in document order.
 * @private
 */
function collectBlockParagraphs(blocks: ReadonlyArray<BlockContent>): Paragraph[] {
    const out: Paragraph[] = [];
    const walkTable: (table: TableFeature) => void = (table: TableFeature): void => {
        for (const row of table.rows.toArray()) {
            for (const cell of row.cells.toArray()) {
                out.push(...cell.listParagraphs());
                for (const nested of cell.nestedTables) {
                    walkTable(nested);
                }
            }
        }
    };
    for (const block of blocks) {
        if (block.type === 'paragraph') {
            out.push(block.paragraph);
        }
        else if (isTableBlock(block)) {
            walkTable(block.value);
        }
    }
    return out;
}
/**
 *  Deep membership check: direct or nested (table cell / SDT) paragraph.
 *
 * @param {ReadonlyArray<BlockContent>} blocks - The blocks.
 * @param {Paragraph} target - The target.
 * @returns {boolean} The result.
 * @private
 */
/**
 * A child of a {@link GroupShape}: a shape, text box or nested group, or a picture.
 *
 * @private
 */
export type GroupChild = DrawingShape | Picture;
/**
 * Serializes a group child as the bare element of the group container.
 *
 * @param {GroupChild} child - The child.
 * @returns {OpenXmlElement} The element.
 * @private
 */
/**
 * A fill can be written when it is solid, none, or a gradient / pattern that carries its content (the loaded
 * element or the gradient description). A bare `{ kind: 'gradient' }` has nothing to write and is rejected.
 *
 * @param {ShapeFill | undefined} value - The fill.
 * @returns {void} Nothing is returned.
 * @throws RangeError when the fill cannot be written.
 * @private
 */
function assertWritableFill(value: ShapeFill | undefined): void {
    if (value === undefined || value.kind === 'solid' || value.kind === 'none') {
        return;
    }
    if (value.kind === 'gradient' && (value.source !== undefined || (value.gradient !== undefined && value.gradient.stops !== undefined))) {
        return;
    }
    if (value.kind === 'pattern' && (value.source !== undefined || value.preset !== undefined)) {
        return;
    }
    throw new RangeError(`Fill kind "${String(value.kind)}" cannot be authored; use solid, none, or a gradient / pattern fill that carries its content`);
}
// The image of a relationship of the main part, or of the first other part that declares it (headers, footers).
function embeddedImageBytes(pkg: OpcPackage, relationshipId: string): Uint8Array | undefined {
    const main: PartName = partName('/word/document.xml');
    const sources: PartName[] = [main].concat(pkg.parts.map((part: PackagePart) => part.name));
    for (const source of sources) {
        const rel: OpcRelationship | undefined = relationshipsForPart(pkg, source).items.filter(
            (item: OpcRelationship) => item.id === relationshipId && item.targetMode !== TargetMode.External)[0];
        if (rel === undefined || !/\/image$/.test(rel.type)) {
            continue;
        }
        const image: PackagePart | undefined = partByName(pkg, resolveInternalTarget(rel.target, source));
        return image === undefined ? undefined : image.data.slice();
    }
    return undefined;
}
/**
 * A line can be written when it is solid, none, or a gradient / patterned line that carries its content.
 *
 * @param {ShapeLine | undefined} value - The line.
 * @returns {void} Nothing is returned.
 * @throws RangeError when the line cannot be written.
 * @private
 */
function assertWritableLine(value: ShapeLine | undefined): void {
    if (value === undefined || value.kind === 'none') {
        return;
    }
    if (value.kind === 'solid') {
        if (value.srgbColor === undefined) {
            throw new RangeError('Solid line requires an sRGB color');
        }
        return;
    }
    if (value.kind === 'gradient' && (value.fillSource !== undefined || value.gradient !== undefined)) {
        return;
    }
    if (value.kind === 'patterned' && (value.fillSource !== undefined || value.pattern !== undefined)) {
        return;
    }
    throw new RangeError(`Line kind "${String(value.kind)}" cannot be authored; use solid, none, or a gradient / patterned line that carries its content`);
}
/**
 * A chart child of a group: the nested `wpg:graphicFrame` and the group-local position. The chart class lives in the
 * charts feature, so the group reaches it through this shape (a chart has `entityType` {@link EntityType.Chart}).
 *
 * @private
 */
interface ChartGroupChild {
    groupLeft: number;
    groupTop: number;
    toNestedOpenXml(): OpenXmlElement;
}
function isChartChild(child: unknown): child is DrawingShape & ChartGroupChild {
    return child instanceof DrawingShape && (child as { entityType?: unknown }).entityType === EntityType.Chart;
}
// Chart frames (`wpg:graphicFrame`) of a loaded group that were turned into typed chart children: the frame stays in the
// residual as the slot of its chart (the order of the children is kept) and is no longer a foreign child.
const adoptedChartFrames: WeakMap<OpenXmlElement, GroupChild> = new WeakMap<OpenXmlElement, GroupChild>();
const CHART_GRAPHIC_URI: string = 'http://schemas.openxmlformats.org/drawingml/2006/chart';
function isChartFrame(node: OpenXmlElement): boolean {
    if (node.localName !== 'graphicFrame') {
        return false;
    }
    const data: OpenXmlElement | undefined = findFirstElement(node, 'http://schemas.openxmlformats.org/drawingml/2006/main', 'graphicData');
    return data !== undefined && data.attributes.some((a: { localName: string; value: string; }) => a.localName === 'uri' && a.value === CHART_GRAPHIC_URI);
}
// A residual child of a group that takes the next modeled child when the group is written again.
function isGroupChildSlot(node: OpenXmlElement): boolean {
    return isNestedDrawingResidual(node) || isPictureSlot(node) || adoptedChartFrames.has(node);
}
// The wrapping of a group child is not written inside the group (a nested child has no wp:anchor): the wrapping and
// the layer (BehindText, InFrontOfText) belong to the group. Only an inline object has no page position to group.
function groupChildToOpenXml(child: GroupChild): OpenXmlElement {
    if (isChartChild(child)) {
        return child.toNestedOpenXml();
    }
    return child instanceof Picture ? nestedPicFromPicture(child) : child.toOpenXml();
}
// The position of a group child in the coordinate space of its group (`a:off`; the child-space origin for a group).
function childOffset(child: GroupChild): { x: number; y: number; } {
    if (child instanceof Picture || isChartChild(child)) {
        return { x: child.groupLeft, y: child.groupTop };
    }
    return child instanceof GroupShape ? { x: child.offsetXValue, y: child.offsetYValue } : { x: child.x, y: child.y };
}
function setChildOffset(child: GroupChild, x: number, y: number): void {
    if (child instanceof Picture || isChartChild(child)) {
        child.groupLeft = x;
        child.groupTop = y;
    } else if (child instanceof GroupShape) {
        child.offsetXValue = x;
        child.offsetYValue = y;
    } else {
        child.x = x;
        child.y = y;
    }
}
function vmlZIndex(root: OpenXmlElement): number | undefined {
    const text: string | undefined = readVmlStyleValue(root, 'z-index');
    if (text === undefined || !/^-?\d+$/.test(text.trim())) {
        return undefined;
    }
    return Number.parseInt(text.trim(), 10);
}
// A shape that is not positioned absolutely stays in line with the text; otherwise its z-index (behind when not positive)
// or, without one, the front of the text decides, and an explicit `w10:wrap` overrides all of them.
function vmlWrappingStyle(root: OpenXmlElement): TextWrappingStyleType {
    const wrap: { type?: string; side?: string } | undefined = readVmlWrap(root);
    if (wrap !== undefined && wrap.type !== undefined) {
        switch (wrap.type.toLowerCase()) {
        case 'square': return TextWrappingStyle.Square;
        case 'tight': return TextWrappingStyle.Tight;
        case 'through': return TextWrappingStyle.Through;
        case 'topandbottom': return TextWrappingStyle.TopAndBottom;
        case 'none': return TextWrappingStyle.Inline;
        default: return TextWrappingStyle.InFrontOfText;
        }
    }
    if (!isVmlPositionAbsolute(root)) {
        return TextWrappingStyle.Inline;
    }
    const zIndex: number | undefined = vmlZIndex(root);
    return zIndex !== undefined && zIndex <= 0 ? TextWrappingStyle.BehindText : TextWrappingStyle.InFrontOfText;
}
function vmlWrappingType(side: string | undefined): TextWrappingTypeType {
    switch (side) {
    case 'left': return TextWrappingType.Left;
    case 'right': return TextWrappingType.Right;
    case 'largest': return TextWrappingType.Largest;
    default: return TextWrappingType.Both;
    }
}
function vmlHorizontalAlignment(token: string | undefined): HorizontalAlignmentType {
    switch (token) {
    case 'left': return HorizontalAlignmentType.Left;
    case 'center': return HorizontalAlignmentType.Center;
    case 'right': return HorizontalAlignmentType.Right;
    case 'inside': return HorizontalAlignmentType.Inside;
    case 'outside': return HorizontalAlignmentType.Outside;
    default: return HorizontalAlignmentType.None;
    }
}
function vmlVerticalAlignment(token: string | undefined): VerticalAlignmentType {
    switch (token) {
    case 'top': return VerticalAlignmentType.Top;
    case 'center': return VerticalAlignmentType.Center;
    case 'bottom': return VerticalAlignmentType.Bottom;
    case 'inside': return VerticalAlignmentType.Inside;
    case 'outside': return VerticalAlignmentType.Outside;
    default: return VerticalAlignmentType.None;
    }
}
function vmlTextAnchor(token: string | undefined): TextAnchoring | undefined {
    switch (token) {
    case 'top': return 't';
    case 'middle': return 'ctr';
    case 'bottom': return 'b';
    default: return undefined;
    }
}
// `filled="f"` is no fill; `fillcolor` is a solid fill; otherwise the fill is not written.
function vmlFill(root: OpenXmlElement): ShapeFill | undefined {
    const filled: boolean | undefined = parseVmlBoolean(readVmlShapeAttribute(root, 'filled'));
    if (filled === false) {
        return { kind: 'none' };
    }
    const color: string | undefined = parseVmlColor(readVmlShapeAttribute(root, 'fillcolor') || '');
    const gradient: ShapeFill | undefined = vmlGradientFill(root, color);
    if (gradient !== undefined) {
        return gradient;
    }
    return color === undefined ? undefined : { kind: 'solid', srgb: color };
}
// `v:fill type="gradient"`: `color` (else the shape `fillcolor`) to `color2`; `focus` 100/-100 swaps the colours and any other
// non-zero focus puts `color2` at that position between two `color` ends. A linear angle is clockwise from the vertical (0 = top to
// bottom), which is DrawingML 90 + angle.
function vmlGradientFill(root: OpenXmlElement, shapeColor: string | undefined): ShapeFill | undefined {
    const vml: VmlGradientFill | undefined = readVmlGradientFill(root);
    const first: string | undefined = vml === undefined ? undefined : (vml.color === undefined ? shapeColor : vml.color);
    if (vml === undefined || first === undefined) {
        return undefined;
    }
    const stop: (position: number, srgb: string) => GradientStopInfo = (position: number, srgb: string): GradientStopInfo =>
        ({ position, srgb, schemeColor: undefined, opacity: 100 });
    const magnitude: number = Math.abs(vml.focus);
    let stops: GradientStopInfo[];
    if (magnitude === 100) {
        stops = [stop(0, vml.color2), stop(100, first)];
    } else if (magnitude === 0) {
        stops = [stop(0, first), stop(100, vml.color2)];
    } else {
        stops = [stop(0, first), stop(magnitude, vml.color2), stop(100, first)];
    }
    return {
        kind: 'gradient',
        gradient: {
            stops,
            shade: vml.radial ? 'circle' : 'linear',
            angle: ((90 + vml.angle) % 360 + 360) % 360,
            scaled: false,
            rotateWithShape: true
        }
    };
}
// `stroked="f"` is no line; otherwise the `strokecolor` and `strokeweight` attributes describe a solid line (0.75 pt by default).
// A line or connector without any of them is stroked, as `stroked` defaults to true (ECMA-376-4 §19.1.2.19): without its
// outline it would not be visible at all. Other shapes without them describe no line.
function vmlLine(root: OpenXmlElement): ShapeLine | undefined {
    const stroked: boolean | undefined = parseVmlBoolean(readVmlShapeAttribute(root, 'stroked'));
    const colorText: string | undefined = readVmlShapeAttribute(root, 'strokecolor');
    const weightText: string | undefined = readVmlShapeAttribute(root, 'strokeweight');
    if (stroked === undefined && colorText === undefined && weightText === undefined && !isVmlLineShape(root)) {
        return undefined;
    }
    if (stroked === false || (stroked === undefined && isVmlStrokeOff(root))) {
        return {
            kind: ShapeLineKind.None, widthEmu: undefined, srgbColor: undefined, alpha: undefined, dash: undefined, cap: undefined,
            beginArrowType: undefined, beginArrowSize: undefined, endArrowType: undefined, endArrowSize: undefined, residual: false
        };
    }
    const weight: number | undefined = weightText === undefined ? undefined : parseVmlLength(weightText);
    const color: string | undefined = colorText === undefined ? undefined : parseVmlColor(colorText);
    return {
        kind: ShapeLineKind.Solid,
        // A VML `strokeweight="0"` is a valid zero-width (hairline) stroke; DocIO keeps it as weight 0.
        widthEmu: weight === 0 ? pointToCoordinateEmus(0) : pointToEmus(weight === undefined ? 0.75 : weight),
        srgbColor: color === undefined ? '000000' : color,
        alpha: undefined, dash: undefined, cap: undefined,
        beginArrowType: undefined, beginArrowSize: undefined, endArrowType: undefined, endArrowSize: undefined, residual: false
    };
}
export function blockListOwnsParagraph(blocks: ReadonlyArray<BlockContent>, target: Paragraph): boolean {
    for (const block of blocks) {
        if (block.type === 'paragraph' && block.paragraph === target) {
            return true;
        }
        if (isTableBlock(block)) {
            if (tableOwnsParagraph(block.value, target)) {
                return true;
            }
        }
        if (isBlockContentControl(block)) {
            const inner: ReadonlyArray<BodyItem> = block.value.blockContentControl;
            if (inner !== undefined && bodyItemsOwnParagraph(inner, target)) {
                return true;
            }
        }
    }
    return false;
}
/**
 *  Membership over projected public body items (nested SDT children).
 *
 * @param {ReadonlyArray<BodyItem>} items - Specifies the items.
 * @param {Paragraph} target - Specifies the target.
 * @returns {boolean} Returns the result.
 */
function bodyItemsOwnParagraph(items: ReadonlyArray<BodyItem>, target: Paragraph): boolean {
    for (const item of items) {
        if (item instanceof Paragraph && item === target) {
            return true;
        }
        if (isTableBodyItem(item)) {
            if (tableOwnsParagraph(item, target)) {
                return true;
            }
        }
        if (item instanceof BlockContentControl) {
            const nested: ReadonlyArray<BodyItem> = item.blockContentControl;
            if (nested !== undefined && bodyItemsOwnParagraph(nested, target)) {
                return true;
            }
        }
    }
    return false;
}
export function tableOwnsParagraph(table: TableFeature, target: Paragraph): boolean {
    for (const row of table.rows.toArray()) {
        for (const cell of row.cells.toArray()) {
            for (const cellParagraph of cell.listParagraphs()) {
                if (cellParagraph === target) {
                    return true;
                }
            }
            for (const nested of cell.nestedTables) {
                if (tableOwnsParagraph(nested, target)) {
                    return true;
                }
            }
        }
    }
    return false;
}
/**
 * Minimum `w:txbxContent` body: one empty paragraph (`EG_BlockLevelElts`
 * minOccurs=1 â€” `CT_TxbxContent` cannot be empty; Word authors a bare `w:p`).
 */
/**
 * @param {number} value - The scale factor in percent.
 * @returns {void} Nothing is returned.
 * @throws RangeError when the value is not greater than 0.
 * @private
 */
function requireScaleFactor(value: number): void {
    if (!(value > 0)) {
        throw new RangeError('Scale factor must be greater than 0');
    }
}
/**
 * Shared base for DrawingML / VML run leaves: identity, placement, size,
 * rotation/flip/lock, wrap/distances, position, residual dirty plumbing, and
 * `FeatureRunLeaf` serialization.
 *
 * Concrete leaves are {@link Shape}; group/canvas hosts are {@link GroupShape}.
 * Prefer those subclasses (and {@link createDrawingShape}) at construction time.
 * `instanceof DrawingShape` remains true for both subclasses so existing leaf
 * guards keep working.
 *
 * Clean load/save is residual pass-through. Identity mutators patch `wp:docPr`
 * only. Layout mutators (size/rotation/lock/flip) patch residual extent+xfrm+locks
 * without full dual-AC rebuild. Position mutators (H/V origin, offset vs align,
 * `lockAnchor`/`allowOverlap`/`layoutInCell`) mark the shape structure dirty:
 * the dual MC shell is re-encoded with residual position preserved per-axis
 * when a mode was not modeled. Authoring (`appendShape`) emits dual MC
 * AlternateContent (Choice wps + Fallback VML stub) â€” GO Policy B.
 * Text box leaves expose `wps:bodyPr` typed state and the `w:txbxContent`
 * block body (paragraphs / tables / nested tables / block SDTs â€” GO Q6);
 * non-textBox shapes throw on body APIs.
 *
 * @private
 */
export class DrawingShape extends ParagraphItem
    implements FeatureRunLeaf, FillFormatOwner, LineFormatOwner, WrapFormatOwner, TextFrameOwner {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @private
     */
    get entityType(): EntityType {
        return EntityType.Shape;
    }
    /**
     * Gets the kind of the shape element. Same as {@link entityType}; used when the shape is a child of a group shape.
     *
     * @returns {EntityType} The element type.
     * @private
     */
    get elementType(): EntityType {
        return this.entityType;
    }
    /**
     * Gets a value indicating whether the shape is a picture. A drawing shape is never a picture; a {@link Picture}
     * reports true.
     *
     * @defaultValue `false`
     * @private
     */
    get isPicture(): boolean {
        return false;
    }
    /**
     * Gets the z-order of the shape (`wp:anchor/@relativeHeight`). Same as {@link zOrderPosition}.
     *
     * @returns {number} The z-order.
     * @private
     */
    getZOrder(): number {
        return this.zOrderPosition;
    }
    /**
     * Sets the z-order of the shape. Same as setting {@link zOrderPosition}.
     *
     * @param {number} value - The z-order.
     * @returns {void} Nothing is returned.
     * @private
     */
    setZOrder(value: number): void {
        this.zOrderPosition = value;
    }
    /**
     * Gets a value indicating whether the shape is anchored.
     *
     * @returns {boolean} True when the shape is anchored.
     * @private
     */
    isFloatingItem(): boolean {
        return this.placement() === 'anchor';
    }
    /**
     * Gets the guide formulas of the custom geometry (`a:gdLst/a:gd`) as name to formula. Empty when the shape has no
     * custom geometry. The result is a copy.
     *
     * @returns {Object} The guide name to formula map.
     * @private
     */
    getGuideList(): { [name: string]: string } {
        const geometry: CustomGeometry | undefined = this.customGeometry;
        const list: { [name: string]: string } = {};
        if (geometry !== undefined) {
            geometry.guides.forEach((g: { name: string; formula: string }): void => { list[g.name] = g.formula; });
        }
        return list;
    }
    /**
     * Gets the adjust values of the custom geometry (`a:avLst/a:gd`) as name to formula. Empty when the shape has no
     * custom geometry. The result is a copy.
     *
     * @returns {Object} The adjust value name to formula map.
     * @private
     */
    getAvList(): { [name: string]: string } {
        const geometry: CustomGeometry | undefined = this.customGeometry;
        const list: { [name: string]: string } = {};
        if (geometry !== undefined) {
            geometry.adjustValues.forEach((g: { name: string; formula: string }): void => { list[g.name] = g.formula; });
        }
        return list;
    }
    /**
     * Gets or sets the x coordinate where a line starts. Same as {@link lineFromX}; reads 0 when the shape is not a line.
     *
     * @defaultValue `0`
     * @private
     */
    get lineFromXPosition(): number {
        const v: number | undefined = this.lineFromX;
        return v === undefined ? 0 : v;
    }
    set lineFromXPosition(value: number) {
        this.lineFromX = value;
    }
    /**
     * Gets or sets the y coordinate where a line starts. Same as {@link lineFromY}; reads 0 when the shape is not a line.
     *
     * @defaultValue `0`
     * @private
     */
    get lineFromYPosition(): number {
        const v: number | undefined = this.lineFromY;
        return v === undefined ? 0 : v;
    }
    set lineFromYPosition(value: number) {
        this.lineFromY = value;
    }
    /**
     * Gets or sets the x coordinate where a line ends. Same as {@link lineToX}; reads 0 when the shape is not a line.
     *
     * @defaultValue `0`
     * @private
     */
    get lineToXPosition(): number {
        const v: number | undefined = this.lineToX;
        return v === undefined ? 0 : v;
    }
    set lineToXPosition(value: number) {
        this.lineToX = value;
    }
    /**
     * Gets or sets the y coordinate where a line ends. Same as {@link lineToY}; reads 0 when the shape is not a line.
     *
     * @defaultValue `0`
     * @private
     */
    get lineToYPosition(): number {
        const v: number | undefined = this.lineToY;
        return v === undefined ? 0 : v;
    }
    set lineToYPosition(value: number) {
        this.lineToY = value;
    }
    private residual: OpenXmlElement;
    private encodingValue: DrawingEncoding;
    private dirtyMode: DirtyMode;
    private nameValue: string | undefined;
    private titleValue: string | undefined;
    private descriptionValue: string | undefined;
    private docPrIdValue: number | undefined;
    /** Width scale in percent; the serialized extent is `width * scale / 100`. */
    private widthScaleValue: number = 100;
    /** Height scale in percent; the serialized extent is `height * scale / 100`. */
    private heightScaleValue: number = 100;
    /** Modeled visibility (`wp:docPr/@hidden` inverted); `undefined` = not modeled, the residual wins. */
    private visibleValue: boolean | undefined;
    /** Modeled `wp:anchor/@relativeHeight` ({@link zOrderPosition}); `undefined` = not modeled. */
    private zOrderPositionValue: number | undefined;
    /** Modeled wp14 relative size / position ({@link relativeWidth} and friends); an absent member is not modeled. */
    private relativeLayoutModeled: RelativeLayoutState = {};
    /** Modeled group-coordinate points (`a:off`, `a:chOff`, `a:chExt`); an absent member is not modeled. */
    protected readonly xfrmModeled: ModeledXfrm = { off: {}, chOff: {}, chExt: {} };
    /** Modeled VML coordinate members (`coordsize`, `coordorigin`, margins); an absent member is not modeled. */
    private readonly vmlModeled: VmlCoordinateModel = {};
    private placementValue: DrawingHostPlacement | undefined;
    /** Display width in points. */
    private widthValue: number | undefined;
    /** Display height in points. */
    private heightValue: number | undefined;
    private presetGeometryValue: string | undefined;
    private rotationValue: number | undefined;
    private lockAspectRatioValue: boolean | undefined;
    private flipHorizontalValue: boolean | undefined;
    private flipVerticalValue: boolean | undefined;
    private wrappingValue: TextWrappingStyleType | undefined;
    /** Top text distance in points. */
    private distanceTopValue: number | undefined;
    /** Bottom text distance in points. */
    private distanceBottomValue: number | undefined;
    /** Left text distance in points. */
    private distanceLeftValue: number | undefined;
    /** Right text distance in points. */
    private distanceRightValue: number | undefined;
    private behindDocumentValue: boolean | undefined;
    private zOrderValue: number | undefined;
    /** Whether distance* fields were explicitly modeled (vs residual/default). */
    private distancesModeled: boolean;
    /** Whether behindDocument was explicitly modeled. */
    private behindDocumentModeled: boolean;
    private horizontalOriginValue: HorizontalOrigin | undefined;
    private verticalOriginValue: VerticalOrigin | undefined;
    /** Horizontal offset in points. */
    private horizontalPositionValue: number | undefined;
    /** Vertical offset in points. */
    private verticalPositionValue: number | undefined;
    private horizontalAlignmentValue: HorizontalAlignmentType | undefined;
    private verticalAlignmentValue: VerticalAlignmentType | undefined;
    /** Whether a horizontal position mode (offset or align) is explicitly modeled. */
    private horizontalModeled: boolean = false;
    /** Whether a vertical position mode (offset or align) is explicitly modeled. */
    private verticalModeled: boolean = false;
    private lockAnchorValue: boolean | undefined;
    private allowOverlapValue: boolean | undefined;
    private layoutInCellValue: boolean | undefined;
    /** Geometry/fill/line state. Defined after first read/mtate. */
    private spPrState: ShapePropertiesStateCached | undefined;
    private fillValue: ShapeFill | undefined;
    private fillModeled: boolean;
    private lineValue: ShapeLine | undefined;
    private lineModeled: boolean;
    /** The outer shadow set through {@link writeShapeShadowState}; `undefined` keeps the shadow of the file. */
    private shadowValue: ShapeShadow | undefined;
    /** Text box body state. Lazy; defined after first body access. */
    private txbxState: TextBoxStateCached | undefined;
    private txbxBlocksValue: BlockContent[] | undefined;
    private txbxBodyModeled: boolean;
    private bodyPrValue: BodyPropertiesState | undefined;
    private bodyPrModeled: boolean;
    /**
     * Nested DrawingML children under a group/canvas host.
     * Populated when {@link childrenModeled} is true (authored or materialised).
     */
    protected childrenValue: GroupChild[];
    /** True when nested children are owned by the model (including empty group). */
    protected childrenModeled: boolean;
    /** Lazy residual parse cache when children are not yet modeled. */
    protected childrenCache: GroupChild[] | undefined;
    /** True once children were added, removed or reordered (the preserved children no longer match the residual). */
    protected childrenStructureChanged: boolean = false;
    /**
     * Position of a group child against the origin of its group, in points. Set when the child is added to a group
     * (.NET `ChildShape.HorizontalPosition` / `VerticalPosition`); absent for a child that was parsed.
     *
     * @private
     */
    groupAbsolutePosition: { x: number; y: number; } | undefined;
    /** Parent group/canvas when this leaf is a nested child. */
    /**
     * Parent group when nested; package-visible for GroupShape reparenting.
     *
     * @private
     */
    parentGroup: DrawingShape | undefined;
    /** Modeled wrap type (square sides). Default Both when unset. */
    private wrappingTypeValue: TextWrappingTypeType | undefined;
    /** Modeled custom geometry (`a:custGeom`); `undefined` = the residual one (if any) is written verbatim. */
    private customGeometryOverride: CustomGeometry | undefined;
    /** Modeled line transform (end points); `undefined` = the residual `a:xfrm` is written verbatim. */
    private lineTransformOverride: LineTransform | undefined;
    private vmlLineEndpointOverride: { fromX: number; fromY: number; toX: number; toY: number; } | undefined;
    private fillFormatValue: FillFormat | undefined;
    private lineFormatValue: LineFormat | undefined;
    private wrapFormatValue: WrapFormat | undefined;
    private textFrameValue: TextFrame | undefined;
    private textBodyValue: Body | undefined;
    /**
     * @private
     */
    constructor(encoding: DrawingEncoding, element: OpenXmlElement);
    /**
     * @private
     */
    constructor(init: DrawingShapeInit);
    /**
     * @param {DrawingEncoding | DrawingShapeInit} encodingOrInit - The encoding or init.
     * @param {OpenXmlElement} element - The element.
     * @private
     */
    constructor(encodingOrInit: DrawingEncoding | DrawingShapeInit, element?: OpenXmlElement) {
        super();
        if (typeof encodingOrInit === 'string') {
            if (element === undefined) {
                throw new TypeError('DrawingShape residual element is required');
            }
            this.encodingValue = encodingOrInit;
            this.residual = element;
            this.dirtyMode = 'clean';
            const identity: DrawingDocPrIdentity = isNestedDrawingResidual(element)
                ? readCNvPrIdentity(element)
                : readDocPrIdentity(element);
            this.nameValue = identity.name;
            this.titleValue = identity.title;
            this.descriptionValue = identity.description;
            this.docPrIdValue = identity.docPrId;
            this.distancesModeled = false;
            this.behindDocumentModeled = false;
            this.fillModeled = false;
            this.lineModeled = false;
            this.txbxBodyModeled = false;
            this.bodyPrModeled = false;
            this.childrenValue = [];
            this.childrenModeled = false;
            this.childrenCache = undefined;
            this.parentGroup = undefined;
            // Layout / wrap / position / spPr fields stay undefined until first
            // read/mtate so clean residual path does not force modeled defaults onto wire.
            return;
        }
        this.encodingValue = encodingOrInit.encoding;
        this.residual = encodingOrInit.residual;
        this.dirtyMode = encodingOrInit.dirty;
        this.nameValue = encodingOrInit.name;
        this.titleValue = encodingOrInit.title;
        this.descriptionValue = encodingOrInit.description;
        this.docPrIdValue = encodingOrInit.docPrId;
        this.placementValue = encodingOrInit.placement;
        this.widthValue = encodingOrInit.width;
        this.heightValue = encodingOrInit.height;
        this.presetGeometryValue = encodingOrInit.presetGeometry;
        this.rotationValue = encodingOrInit.rotation;
        this.lockAspectRatioValue = encodingOrInit.lockAspectRatio;
        this.flipHorizontalValue = encodingOrInit.flipHorizontal;
        this.flipVerticalValue = encodingOrInit.flipVertical;
        this.wrappingValue = encodingOrInit.wrapping;
        this.wrappingTypeValue = encodingOrInit.wrapType;
        this.distanceTopValue = encodingOrInit.distanceTop;
        this.distanceBottomValue = encodingOrInit.distanceBottom;
        this.distanceLeftValue = encodingOrInit.distanceLeft;
        this.distanceRightValue = encodingOrInit.distanceRight;
        this.behindDocumentValue = encodingOrInit.behindDocument;
        this.distancesModeled =
            encodingOrInit.distanceTop !== undefined ||
                encodingOrInit.distanceBottom !== undefined ||
                encodingOrInit.distanceLeft !== undefined ||
                encodingOrInit.distanceRight !== undefined;
        this.behindDocumentModeled = encodingOrInit.behindDocument !== undefined;
        this.horizontalOriginValue = encodingOrInit.horizontalOrigin;
        this.verticalOriginValue = encodingOrInit.verticalOrigin;
        this.horizontalPositionValue = encodingOrInit.horizontalPosition;
        this.verticalPositionValue = encodingOrInit.verticalPosition;
        this.horizontalAlignmentValue = encodingOrInit.horizontalAlignment;
        this.verticalAlignmentValue = encodingOrInit.verticalAlignment;
        this.horizontalModeled =
            encodingOrInit.horizontalPosition !== undefined ||
                encodingOrInit.horizontalAlignment !== undefined ||
                encodingOrInit.horizontalOrigin !== undefined;
        this.verticalModeled =
            encodingOrInit.verticalPosition !== undefined ||
                encodingOrInit.verticalAlignment !== undefined ||
                encodingOrInit.verticalOrigin !== undefined;
        this.lockAnchorValue = encodingOrInit.lockAnchor;
        this.allowOverlapValue = encodingOrInit.allowOverlap;
        this.layoutInCellValue = encodingOrInit.layoutInCell;
        this.fillValue = encodingOrInit.fill;
        this.fillModeled = encodingOrInit.fill !== undefined;
        this.lineValue = encodingOrInit.line;
        this.lineModeled = encodingOrInit.line !== undefined;
        this.txbxBodyModeled = encodingOrInit.txbxContent !== undefined;
        this.bodyPrModeled = encodingOrInit.bodyPrElement !== undefined;
        if (encodingOrInit.bodyPrElement !== undefined) {
            this.bodyPrValue = readBodyPropertiesState(encodingOrInit.bodyPrElement);
        }
        this.childrenValue =
            encodingOrInit.children !== undefined ? [...encodingOrInit.children] : [];
        this.childrenModeled = encodingOrInit.children !== undefined;
        this.childrenCache = undefined;
        this.parentGroup = undefined;
        if (this.childrenModeled) {
            for (const child of this.childrenValue) {
                child.parentGroup = this;
            }
        }
    }
    /**
     * Whether this leaf is DrawingML (`w:drawing` / MC Choice) or VML (`w:pict`).
     *
     * @returns {DrawingEncoding} The result.
     * @private
     */
    encoding(): DrawingEncoding {
        return this.encodingValue;
    }
    /**
     * Whether the shape, group shape, child shape or child group shape is a Word 2007 (VML only) object.
     * Mirrors DocIO `Is2007Shape`: `true` for a `w:pict` shape or group that has no DrawingML counterpart; `false` for
     * DrawingML (`w:drawing`, or the DrawingML choice of `mc:AlternateContent` with a VML fallback). A child takes the
     * value of the group that holds it.
     *
     * @returns {boolean} `true` when the object is VML only.
     * @private
     */
    get is2007Shape(): boolean {
        if (this.encodingValue === 'vml') {
            return true;
        }
        const group: DrawingShape | undefined = this.parentGroup;
        return this.isNestedChild() && group !== undefined ? group.is2007Shape : false;
    }
    /**
     * Placement host for DrawingML leaves, or `unknown` for VML.
     *
     * @returns {DrawingPlacement} The result.
     * @private
     */
    placement(): DrawingPlacement {
        if (this.placementValue !== undefined) {
            return this.placementValue;
        }
        if (this.encodingValue === 'vml') {
            return 'unknown';
        }
        const drawing: OpenXmlElement = this.drawingRoot();
        if (drawing === undefined) {
            return 'unknown';
        }
        if (findFirstElement(drawing, WP_NS, 'anchor') !== undefined) {
            return 'anchor';
        }
        if (findFirstElement(drawing, WP_NS, 'inline') !== undefined) {
            return 'inline';
        }
        return 'unknown';
    }
    /**
     * Shape variant: kind of drawing object this leaf hosts.
     *
     * Detection is via `a:graphicData @uri` for DML and child element localName
     * for VML. Modeled empty groups (`childrenModeled`) read as `'group'` before
     * residual URI detection. Nested residual leaves (`wps:wsp` / `wpg:grpSp`)
     * are classified from their own element when no `w:drawing` host is present
     * Authored structure + presetGeometry still short-circuits to
     * `'shape'` / `'textBox'` after group/canvas checks so residual groups are
     * never misread as shapes.
     *
     * @returns {DrawingVariant} The result.
     * @private
     */
    variant(): DrawingVariant {
        if (this.encodingValue === 'vml') {
            return detectVmlVariant(this.residual);
        }
        // Authored empty groups (and residual materialised children lists).
        if (this.childrenModeled) {
            return DrawingVariant.Group;
        }
        // Nested residual shape/group hosts have no wp:docPr drawing root.
        if (isNestedDrawingResidual(this.residual)) {
            if (this.residual.localName === 'grpSp') {
                return DrawingVariant.Group;
            }
            if (this.txbxBodyModeled) {
                return DrawingVariant.TextBox;
            }
            if (this.presetGeometryValue !== undefined || this.dirtyMode === 'structure') {
                return DrawingVariant.Shape;
            }
            // Residual nested wsp: text box vs shape via local wps:txbx presence.
            if (findFirstElement(this.residual, WPS_NS, 'txbx') !== undefined) {
                return DrawingVariant.TextBox;
            }
            return DrawingVariant.Shape;
        }
        const drawing: OpenXmlElement = this.drawingRoot();
        if (drawing !== undefined) {
            const fromUri: DrawingVariant = detectDmlVariant(drawing);
            // Prefer residual group/canvas over structure+preset short-circuit so
            // loaded groups never flip to 'shape' when geometry is later modeled.
            if (fromUri === DrawingVariant.Group || fromUri === DrawingVariant.Canvas) {
                return fromUri;
            }
        }
        if (this.presetGeometryValue !== undefined && this.dirtyMode === 'structure') {
            return this.txbxBodyModeled ? DrawingVariant.TextBox : DrawingVariant.Shape;
        }
        if (drawing === undefined) {
            return DrawingVariant.Unknown;
        }
        return detectDmlVariant(drawing);
    }
    /**
     * Nested DrawingML children under a group or canvas host.
     *
     * Leaf shapes, VML, and unknown variants return `[]`. Residual group/canvas
     * hosts lazy-parse `wps:wsp` / `wpg:grpSp` under `wpg:wgp` or `wpc:wpc`.
     * Modeled groups (including empty authored groups) return the owned list.
     * Public consumers use {@link GroupShape.childShapes}.
     *
     * @returns {ReadonlyArray<GroupChild>} The result.
     * @private
     */
    children(): ReadonlyArray<GroupChild> {
        if (this.encodingValue === 'vml' && this.childrenModeled !== true && this.childrenCache === undefined) {
            this.childrenCache = this.parseVmlGroupChildren();
            return this.childrenCache;
        }
        if (this.childrenModeled) {
            return this.childrenValue;
        }
        if (this.childrenCache !== undefined) {
            return this.childrenCache;
        }
        const nested: GroupChild[] = this.parseNestedChildrenFromResidual();
        this.childrenCache = nested;
        return nested;
    }
    /**
     * Gets or sets the non-visual drawing name of the shape (`wp:docPr @name` or nested `cNvPr @name`).
     *
     * @public
     */
    get name(): string | undefined {
        return this.readNameValue();
    }
    set name(value: string | undefined) {
        this.writeNameValue(value);
    }
    /**
     * @returns {string | undefined} The drawing name.
     * @private
     */
    protected readNameValue(): string | undefined {
        if (this.nameValue !== undefined) {
            return this.nameValue;
        }
        return this.readResidualIdentity().name;
    }
    /**
     * @param {string | undefined} value - The drawing name.
     * @returns {void} Nothing is returned.
     * @private
     */
    protected writeNameValue(value: string | undefined): void {
        this.nameValue = value;
        this.markIdentityDirty();
    }
    /**
     * Gets or sets the title of the shape (`wp:docPr @title` or nested `cNvPr @title`).
     *
     * @public
     */
    get title(): string | undefined {
        if (this.dirtyMode !== 'clean' || this.titleValue !== undefined) {
            return this.titleValue;
        }
        return this.readResidualIdentity().title;
    }
    set title(value: string | undefined) {
        this.titleValue = value;
        this.markIdentityDirty();
    }
    /**
     * Gets or sets the alternative text of the shape (`wp:docPr @descr` or nested `cNvPr @descr`).
     *
     * @public
     */
    get alternativeText(): string | undefined {
        if (this.dirtyMode !== 'clean' || this.descriptionValue !== undefined) {
            return this.descriptionValue;
        }
        return this.readResidualIdentity().description;
    }
    set alternativeText(value: string | undefined) {
        this.descriptionValue = value;
        this.markIdentityDirty();
    }
    /**
     * Gets or sets the identifier of the shape (`wp:docPr/@id`, or the nested `cNvPr/@id`).
     * Matches .NET `ShapeCommon.ShapeID`; reads as 0 when the markup has no identifier.
     *
     * @throws RangeError when the value is not an integer from 0 to 4294967295.
     * @public
     */
    get shapeID(): number {
        if (this.docPrIdValue !== undefined) {
            return this.docPrIdValue;
        }
        const fromResidual: number | undefined = this.readResidualIdentity().docPrId;
        return fromResidual !== undefined ? fromResidual : 0;
    }
    set shapeID(value: number) {
        if (!Number.isInteger(value) || value < 0 || value > MAX_SHAPE_Z_ORDER_POSITION) {
            throw new RangeError(`Invalid shapeID "${String(value)}"; expected an integer from 0 to ${String(MAX_SHAPE_Z_ORDER_POSITION)}`);
        }
        this.docPrIdValue = value;
        this.markIdentityDirty();
    }
    /**
     * Gets or sets the height scale factor of the drawing element measured in percentage. The extent that is
     * written is `height * heightScale / 100`. Matches .NET `ShapeBase.HeightScale`.
     *
     * A document stores only the final extent, so a reopened shape reports 100 with its scaled height.
     *
     * @default 100
     * @throws RangeError when the value is not greater than 0.
     * @public
     */
    get heightScale(): number {
        return this.heightScaleValue;
    }
    set heightScale(value: number) {
        requireScaleFactor(value);
        if (value === this.heightScaleValue) {
            return;
        }
        this.heightScaleValue = value;
        this.markScaleDirty();
    }
    /**
     * Gets or sets the width scale factor of the drawing element measured in percentage. The extent that is
     * written is `width * widthScale / 100`. Matches .NET `ShapeBase.WidthScale`.
     *
     * A document stores only the final extent, so a reopened shape reports 100 with its scaled width.
     *
     * @default 100
     * @throws RangeError when the value is not greater than 0.
     * @public
     */
    get widthScale(): number {
        return this.widthScaleValue;
    }
    set widthScale(value: number) {
        requireScaleFactor(value);
        if (value === this.widthScaleValue) {
            return;
        }
        this.widthScaleValue = value;
        this.markScaleDirty();
    }
    /**
     * Gets or sets a value indicating whether the drawing element is visible (`wp:docPr/@hidden` inverted).
     * Matches .NET `ShapeBase.Visible`.
     *
     * @default true
     * @private
     */
    get visible(): boolean {
        if (this.visibleValue !== undefined) {
            return this.visibleValue;
        }
        if (this.encodingValue === 'vml') {
            const visibility: string | undefined = readVmlStyleValue(this.residual, 'visibility');
            return visibility === undefined || visibility.toLowerCase() !== 'hidden';
        }
        return readResidualHidden(this.residual) !== true;
    }
    set visible(value: boolean) {
        this.visibleValue = value;
        this.markIdentityDirty();
    }
    /**
     * Gets or sets the z-order position of the shape (`wp:anchor/@relativeHeight`; a larger value is drawn above a
     * smaller one. Matches .NET `ShapeBase.ZOrderPosition`; reads as 2147483647 (`int.MaxValue`) when the shape has
     * no anchor or no `relativeHeight`. Inline shapes have no anchor, so the value is not written for them.
     *
     * @throws RangeError when the value is not an integer from 0 to 4294967295.
     * @public
     */
    get zOrderPosition(): number {
        if (this.zOrderPositionValue !== undefined) {
            return this.zOrderPositionValue;
        }
        if (this.zOrderValue !== undefined) {
            return this.zOrderValue;
        }
        if (this.encodingValue === 'vml') {
            const zIndex: number | undefined = vmlZIndex(this.residual);
            return zIndex !== undefined && zIndex >= 0 ? zIndex : DEFAULT_SHAPE_Z_ORDER_POSITION;
        }
        const fromResidual: number | undefined = readRelativeHeight(this.residual);
        return fromResidual !== undefined ? fromResidual : DEFAULT_SHAPE_Z_ORDER_POSITION;
    }
    set zOrderPosition(value: number) {
        if (!Number.isInteger(value) || value < 0 || value > MAX_SHAPE_Z_ORDER_POSITION) {
            throw new RangeError(`Invalid zOrderPosition "${String(value)}"; expected an integer from 0 to ${String(MAX_SHAPE_Z_ORDER_POSITION)}`);
        }
        this.zOrderPositionValue = value;
        this.markIdentityDirty();
    }
    /**
     * Gets or sets whether the shape width is relative (`wp14:sizeRelH` present). Matches .NET `ShapeBase.IsRelativeWidth`; default `false`.
     *
     * @public
     */
    get isRelativeWidth(): boolean {
        const modeled: boolean | undefined = this.relativeLayoutModeled.isRelativeWidth;
        if (modeled !== undefined) {
            return modeled;
        }
        return this.readRelativeLayoutState().isRelativeWidth;
    }
    set isRelativeWidth(value: boolean) {
        if (typeof value !== 'boolean') {
            throw new RangeError(`Invalid isRelativeWidth "${String(value)}"; expected a boolean`);
        }
        this.relativeLayoutModeled = { ...this.relativeLayoutModeled, isRelativeWidth: value };
        this.markIdentityDirty();
    }
    /**
     * Gets or sets the relative width in percent (`wp14:sizeRelH/wp14:pctWidth`, thousandths of a percent on the wire: 40000 = 40). Matches .NET `ShapeBase.RelativeWidth`; default `0`.
     *
     * @public
     */
    get relativeWidth(): number {
        const modeled: number | undefined = this.relativeLayoutModeled.relativeWidth;
        if (modeled !== undefined) {
            return modeled;
        }
        return this.readRelativeLayoutState().relativeWidth;
    }
    set relativeWidth(value: number) {
        if (typeof value !== 'number' || !isFinite(value)) {
            throw new RangeError(`Invalid relativeWidth "${String(value)}"; expected a finite number`);
        }
        this.relativeLayoutModeled = { ...this.relativeLayoutModeled, relativeWidth: value };
        this.markIdentityDirty();
    }
    /**
     * Gets or sets the horizontal origin of the relative width (`wp14:sizeRelH/@relativeFrom`). Matches .NET `ShapeBase.RelativeWidthHorizontalOrigin`; default `Margin`.
     *
     * @public
     */
    get relativeWidthHorizontalOrigin(): HorizontalOrigin {
        const modeled: HorizontalOrigin | undefined = this.relativeLayoutModeled.relativeWidthHorizontalOrigin;
        if (modeled !== undefined) {
            return modeled;
        }
        return this.readRelativeLayoutState().relativeWidthHorizontalOrigin;
    }
    set relativeWidthHorizontalOrigin(value: HorizontalOrigin) {
        if (!isHorizontalOriginToken(value)) {
            throw new RangeError(`Invalid relativeWidthHorizontalOrigin "${String(value)}"`);
        }
        this.relativeLayoutModeled = { ...this.relativeLayoutModeled, relativeWidthHorizontalOrigin: value };
        this.markIdentityDirty();
    }
    /**
     * Gets or sets whether the shape height is relative (`wp14:sizeRelV` present). Matches .NET `ShapeBase.IsRelativeHeight`; default `false`.
     *
     * @public
     */
    get isRelativeHeight(): boolean {
        const modeled: boolean | undefined = this.relativeLayoutModeled.isRelativeHeight;
        if (modeled !== undefined) {
            return modeled;
        }
        return this.readRelativeLayoutState().isRelativeHeight;
    }
    set isRelativeHeight(value: boolean) {
        if (typeof value !== 'boolean') {
            throw new RangeError(`Invalid isRelativeHeight "${String(value)}"; expected a boolean`);
        }
        this.relativeLayoutModeled = { ...this.relativeLayoutModeled, isRelativeHeight: value };
        this.markIdentityDirty();
    }
    /**
     * Gets or sets the relative height in percent (`wp14:sizeRelV/wp14:pctHeight`). Matches .NET `ShapeBase.RelativeHeight`; default `0`.
     *
     * @public
     */
    get relativeHeight(): number {
        const modeled: number | undefined = this.relativeLayoutModeled.relativeHeight;
        if (modeled !== undefined) {
            return modeled;
        }
        return this.readRelativeLayoutState().relativeHeight;
    }
    set relativeHeight(value: number) {
        if (typeof value !== 'number' || !isFinite(value)) {
            throw new RangeError(`Invalid relativeHeight "${String(value)}"; expected a finite number`);
        }
        this.relativeLayoutModeled = { ...this.relativeLayoutModeled, relativeHeight: value };
        this.markIdentityDirty();
    }
    /**
     * Gets or sets the vertical origin of the relative height (`wp14:sizeRelV/@relativeFrom`). Matches .NET `ShapeBase.RelativeHeightVerticalOrigin`; default `Margin`.
     *
     * @public
     */
    get relativeHeightVerticalOrigin(): VerticalOrigin {
        const modeled: VerticalOrigin | undefined = this.relativeLayoutModeled.relativeHeightVerticalOrigin;
        if (modeled !== undefined) {
            return modeled;
        }
        return this.readRelativeLayoutState().relativeHeightVerticalOrigin;
    }
    set relativeHeightVerticalOrigin(value: VerticalOrigin) {
        if (!isVerticalOriginToken(value)) {
            throw new RangeError(`Invalid relativeHeightVerticalOrigin "${String(value)}"`);
        }
        this.relativeLayoutModeled = { ...this.relativeLayoutModeled, relativeHeightVerticalOrigin: value };
        this.markIdentityDirty();
    }
    /**
     * Gets or sets whether the horizontal position is relative (`wp14:pctPosHOffset` present). Matches .NET `ShapeBase.IsRelativeHorizontalPosition`; default `false`.
     *
     * @public
     */
    get isRelativeHorizontalPosition(): boolean {
        const modeled: boolean | undefined = this.relativeLayoutModeled.isRelativeHorizontalPosition;
        if (modeled !== undefined) {
            return modeled;
        }
        return this.readRelativeLayoutState().isRelativeHorizontalPosition;
    }
    set isRelativeHorizontalPosition(value: boolean) {
        if (typeof value !== 'boolean') {
            throw new RangeError(`Invalid isRelativeHorizontalPosition "${String(value)}"; expected a boolean`);
        }
        this.relativeLayoutModeled = { ...this.relativeLayoutModeled, isRelativeHorizontalPosition: value };
        this.markIdentityDirty();
    }
    /**
     * Gets or sets the relative horizontal position in percent (`wp14:pctPosHOffset`). Matches .NET `ShapeBase.RelativeHorizontalPosition`; default `0`.
     *
     * @public
     */
    get relativeHorizontalPosition(): number {
        const modeled: number | undefined = this.relativeLayoutModeled.relativeHorizontalPosition;
        if (modeled !== undefined) {
            return modeled;
        }
        return this.readRelativeLayoutState().relativeHorizontalPosition;
    }
    set relativeHorizontalPosition(value: number) {
        if (typeof value !== 'number' || !isFinite(value)) {
            throw new RangeError(`Invalid relativeHorizontalPosition "${String(value)}"; expected a finite number`);
        }
        this.relativeLayoutModeled = { ...this.relativeLayoutModeled, relativeHorizontalPosition: value };
        this.markIdentityDirty();
    }
    /**
     * Gets or sets the origin of the relative horizontal position (`wp:positionH/@relativeFrom` of the wp14 branch). Matches .NET `ShapeBase.RelativeHorizontalOrigin`; default `Margin`.
     *
     * @public
     */
    get relativeHorizontalOrigin(): HorizontalOrigin {
        const modeled: HorizontalOrigin | undefined = this.relativeLayoutModeled.relativeHorizontalOrigin;
        if (modeled !== undefined) {
            return modeled;
        }
        return this.readRelativeLayoutState().relativeHorizontalOrigin;
    }
    set relativeHorizontalOrigin(value: HorizontalOrigin) {
        if (!isHorizontalOriginToken(value)) {
            throw new RangeError(`Invalid relativeHorizontalOrigin "${String(value)}"`);
        }
        this.relativeLayoutModeled = { ...this.relativeLayoutModeled, relativeHorizontalOrigin: value };
        this.markIdentityDirty();
    }
    /**
     * Gets or sets whether the vertical position is relative (`wp14:pctPosVOffset` present). Matches .NET `ShapeBase.IsRelativeVerticalPosition`; default `false`.
     *
     * @public
     */
    get isRelativeVerticalPosition(): boolean {
        const modeled: boolean | undefined = this.relativeLayoutModeled.isRelativeVerticalPosition;
        if (modeled !== undefined) {
            return modeled;
        }
        return this.readRelativeLayoutState().isRelativeVerticalPosition;
    }
    set isRelativeVerticalPosition(value: boolean) {
        if (typeof value !== 'boolean') {
            throw new RangeError(`Invalid isRelativeVerticalPosition "${String(value)}"; expected a boolean`);
        }
        this.relativeLayoutModeled = { ...this.relativeLayoutModeled, isRelativeVerticalPosition: value };
        this.markIdentityDirty();
    }
    /**
     * Gets or sets the relative vertical position in percent (`wp14:pctPosVOffset`). Matches .NET `ShapeBase.RelativeVerticalPosition`; default `0`.
     *
     * @public
     */
    get relativeVerticalPosition(): number {
        const modeled: number | undefined = this.relativeLayoutModeled.relativeVerticalPosition;
        if (modeled !== undefined) {
            return modeled;
        }
        return this.readRelativeLayoutState().relativeVerticalPosition;
    }
    set relativeVerticalPosition(value: number) {
        if (typeof value !== 'number' || !isFinite(value)) {
            throw new RangeError(`Invalid relativeVerticalPosition "${String(value)}"; expected a finite number`);
        }
        this.relativeLayoutModeled = { ...this.relativeLayoutModeled, relativeVerticalPosition: value };
        this.markIdentityDirty();
    }
    /**
     * Gets or sets the origin of the relative vertical position (`wp:positionV/@relativeFrom` of the wp14 branch). Matches .NET `ShapeBase.RelativeVerticalOrigin`; default `Margin`.
     *
     * @public
     */
    get relativeVerticalOrigin(): VerticalOrigin {
        const modeled: VerticalOrigin | undefined = this.relativeLayoutModeled.relativeVerticalOrigin;
        if (modeled !== undefined) {
            return modeled;
        }
        return this.readRelativeLayoutState().relativeVerticalOrigin;
    }
    set relativeVerticalOrigin(value: VerticalOrigin) {
        if (!isVerticalOriginToken(value)) {
            throw new RangeError(`Invalid relativeVerticalOrigin "${String(value)}"`);
        }
        this.relativeLayoutModeled = { ...this.relativeLayoutModeled, relativeVerticalOrigin: value };
        this.markIdentityDirty();
    }
    // Relative layout as loaded from the markup.
    private readRelativeLayoutState(): RelativeLayoutRead {
        return this.encodingValue === 'vml' ? readVmlRelativeLayout(this.residual) : readRelativeLayout(this.residual);
    }
    /**
     * Gets or sets the X position, in points, of a shape inside its parent group (`a:off/@x`, in group coordinates),
     * independent of {@link horizontalPosition}. Matches .NET `ChildShape.X`; reads as 0 when absent. A group
     * shape overrides it with the child coordinate-space origin (`a:chOff`), as .NET `GroupShape.X`.
     *
     * @throws RangeError when the value is not a finite number.
     * @public
     */
    get x(): number {
        return this.readXfrmValue('off', 'x');
    }
    set x(value: number) {
        this.writeXfrmValue('off', 'x', value);
    }
    /**
     * Gets or sets the Y position, in points, of a shape inside its parent group (`a:off/@y`, in group coordinates),
     * independent of {@link verticalPosition}. Matches .NET `ChildShape.Y`; reads as 0 when absent.
     *
     * @throws RangeError when the value is not a finite number.
     * @public
     */
    get y(): number {
        return this.readXfrmValue('off', 'y');
    }
    set y(value: number) {
        this.writeXfrmValue('off', 'y', value);
    }
    /**
     * Reads one modeled-or-residual group coordinate in points (0 when absent).
     *
     * @param {string} member - The xfrm member.
     * @param {string} axis - The axis.
     * @returns {number} The value.
     * @private
     */
    protected readXfrmValue(member: 'off' | 'chOff' | 'chExt', axis: 'x' | 'y'): number {
        // eslint-disable-next-line security/detect-object-injection -- member comes from a fixed literal union
        const modeled: number | undefined = this.xfrmModeled[member][axis];
        if (modeled !== undefined) {
            return modeled;
        }
        if (this.encodingValue === 'vml') {
            return this.readVmlGroupCoordinate(member, axis);
        }
        // eslint-disable-next-line security/detect-object-injection -- member comes from a fixed literal union
        const pair: { x: number; y: number } | undefined = readXfrmPoints(this.residual)[member];
        // eslint-disable-next-line security/detect-object-injection -- axis comes from a fixed literal union
        return pair === undefined ? 0 : pair[axis];
    }
    /**
     * Reads a VML group coordinate: `off` is the `left`/`top` of the shape style (the position inside the parent group),
     * `chOff` is the group `coordorigin` and `chExt` is the group `coordsize` (the child coordinate space).
     *
     * @param {string} member - The xfrm member.
     * @param {string} axis - The axis.
     * @returns {number} The value, 0 when absent.
     * @private
     */
    private readVmlGroupCoordinate(member: 'off' | 'chOff' | 'chExt', axis: 'x' | 'y'): number {
        if (member === 'off') {
            const length: number | undefined = readVmlStyleLength(this.residual, axis === 'x' ? 'left' : 'top');
            return length === undefined ? 0 : length;
        }
        const pair: VmlPair | undefined = readVmlCoordinatePair(this.residual, member === 'chOff' ? 'coordorigin' : 'coordsize');
        if (pair === undefined) {
            return member === 'chExt' ? (axis === 'x' ? VML_DEFAULT_COORD_SIZE.x : VML_DEFAULT_COORD_SIZE.y) : 0;
        }
        return axis === 'x' ? pair.x : pair.y;
    }
    /**
     * Models one group coordinate (points) and marks the shape dirty.
     *
     * @param {string} member - The xfrm member.
     * @param {string} axis - The axis.
     * @param {number} value - The value in points.
     * @returns {void} Nothing.
     * @private
     */
    protected writeXfrmValue(member: 'off' | 'chOff' | 'chExt', axis: 'x' | 'y', value: number): void {
        if (typeof value !== 'number' || !Number.isFinite(value)) {
            throw new RangeError(`Invalid group coordinate "${String(value)}"; expected a finite number of points`);
        }
        // eslint-disable-next-line security/detect-object-injection -- member/axis come from fixed literal unions
        this.xfrmModeled[member][axis] = value;
        this.markIdentityDirty();
    }
    /**
     * Stable fill format facade (Shape.md).
     *
     * @public
     */
    get fillFormat(): FillFormat {
        if (this.fillFormatValue === undefined) {
            this.fillFormatValue = new FillFormat(this);
        }
        return this.fillFormatValue;
    }
    /**
     * Stable line format facade (Shape.md).
     *
     * @public
     */
    get lineFormat(): LineFormat {
        if (this.lineFormatValue === undefined) {
            this.lineFormatValue = new LineFormat(this);
        }
        return this.lineFormatValue;
    }
    /**
     * Stable wrap format facade (Shape.md).
     *
     * @public
     */
    get wrapFormat(): WrapFormat {
        if (this.wrapFormatValue === undefined) {
            this.wrapFormatValue = new WrapFormat(this);
        }
        return this.wrapFormatValue;
    }
    /**
     * Stable text frame facade (Shape.md).
     *
     * @public
     */
    get textFrame(): TextFrame {
        if (this.textFrameValue === undefined) {
            this.textFrameValue = new TextFrame(this);
        }
        return this.textFrameValue;
    }
    /**
     * Text-box story content as a document {@link Body} (`w:txbxContent`).
     * First access promotes the leaf to a text-box variant (`wps:txbx`).
     *
     * @public
     */
    get textBody(): Body {
        this.ensureTextBodyAccessible();
        if (this.textBodyValue === undefined) {
            const state: TextBoxStateCached = this.readTxbxState();
            let document: WordDocument | undefined;
            try {
                document = this.internalOwningDocument();
            } catch (e) {
                document = undefined;
            }
            this.textBodyValue = new ShapeTextBoxBody(this, document, state.blocks);
            this.textBodyValue.setOwnerItem(this);
            // Share the Body store with the txbx cache (constructor copies once). Reading the body is
            // not an edit: the host stays clean so an untouched shape still saves byte-stable.
            (state as { blocks: BlockContent[] }).blocks = this.textBodyValue.rawBlocks();
            this.markTxbxBodyModeled();
        }
        return this.textBodyValue;
    }
    /**
     * Auto shape type from preset geometry. Returns AutoShapeType.Unknown when missing/unrecognized/VML; Custom for custGeom.
     *
     * @public
     */
    get autoShapeType(): AutoShapeType {
        if (this.encodingValue === 'vml') {
            const geometry: VmlGeometry = resolveVmlGeometry(this.residual);
            if (geometry.kind === 'custom') {
                return AutoShapeType.Custom;
            }
            if (geometry.kind === 'preset' && isStShapeType(geometry.token)) {
                return presetToAutoShapeType(geometry.token);
            }
            return AutoShapeType.Unknown;
        }
        if (this.readSpPrState().useCustomGeometry) {
            return AutoShapeType.Custom;
        }
        const token: string = this.presetGeometryToken;
        if (token !== undefined && isStShapeType(token)) {
            return presetToAutoShapeType(token);
        }
        return AutoShapeType.Unknown;
    }
    set autoShapeType(value: AutoShapeType) {
        if (this.encodingValue === 'vml') {
            throw new DocxError('content/invalid-shape', 'autoShapeType cannot be set on a VML shape');
        }
        if (typeof value !== 'string' || !isPresetAutoShapeType(value)) {
            throw new RangeError(`Invalid autoShapeType "${String(value)}"; expected a preset AutoShapeType`);
        }
        this.presetGeometryToken = autoShapeTypeToPreset(value);
    }
    /**
     * Gets the document that owns the shape: the document of its paragraph, or the document the shape was
     * constructed with while it is not inserted.
     *
     * @throws DetachedObjectError when the shape belongs to no document.
     * @public
     */
    get document(): WordDocument {
        return this.internalOwningDocument();
    }
    /**
     * Gets or sets the X position, in points, of the shape in the coordinate space of its parent group (`a:off/@x`).
     * Only meaningful for a child of a {@link GroupShape}; it never changes the anchor position of a top-level
     * shape. Accepts negative values; rejects `NaN` and infinity with a `RangeError`.
     *
     * @default 0
     * @private
     */
    get groupLeft(): number {
        return this.readXfrmValue('off', 'x');
    }
    set groupLeft(value: number) {
        this.writeXfrmValue('off', 'x', value);
    }
    /**
     * Gets or sets the Y position, in points, of the shape in the coordinate space of its parent group (`a:off/@y`).
     * Only meaningful for a child of a {@link GroupShape}; it never changes the anchor position of a top-level
     * shape. Accepts negative values; rejects `NaN` and infinity with a `RangeError`.
     *
     * @default 0
     * @private
     */
    get groupTop(): number {
        return this.readXfrmValue('off', 'y');
    }
    set groupTop(value: number) {
        this.writeXfrmValue('off', 'y', value);
    }
    /**
     * Gets or sets the VML coordinate size (`coordsize`, both components). The width and height of the returned
     * value are kept in sync with the shape when they are changed. Written only when the active encoding is VML;
     * a DrawingML shape keeps the value in memory. Defaults to 1000 x 1000, the VML default.
     *
     * @throws RangeError when a component is not a finite number.
     * @private
     */
    get coordinateSize(): SizeF {
        const size: { x: number; y: number } = this.readVmlPair('coordSize');
        const view: SizeF = new SizeF(size.x, size.y);
        view.setChangeListener((width: number, height: number): void => {
            this.writeVmlPair('coordSize', width, height);
        });
        return view;
    }
    set coordinateSize(value: SizeF) {
        this.writeVmlPair('coordSize', value.width, value.height);
    }
    /**
     * Gets or sets the X component of the VML coordinate origin (`coordorigin`); the Y component is preserved.
     *
     * @default 0
     * @throws RangeError when the value is not a finite number.
     * @private
     */
    get coordinateXOrigin(): number {
        return this.readVmlPair('coordOrigin').x;
    }
    set coordinateXOrigin(value: number) {
        this.writeVmlPair('coordOrigin', value, this.readVmlPair('coordOrigin').y);
    }
    /**
     * Gets or sets the Y component of the VML coordinate origin (`coordorigin`); the X component is preserved.
     *
     * @default 0
     * @throws RangeError when the value is not a finite number.
     * @private
     */
    get coordinateYOrigin(): number {
        return this.readVmlPair('coordOrigin').y;
    }
    set coordinateYOrigin(value: number) {
        this.writeVmlPair('coordOrigin', this.readVmlPair('coordOrigin').x, value);
    }
    /**
     * Gets or sets the left margin, in points, of a VML shape or group (`margin-left` of the `style` attribute).
     * Written only when the active encoding is VML. Other style entries are preserved.
     *
     * @default 0
     * @throws RangeError when the value is not a finite number.
     * @private
     */
    get leftMargin(): number {
        return this.readVmlMargin('marginLeft');
    }
    set leftMargin(value: number) {
        this.writeVmlMargin('marginLeft', value);
    }
    /**
     * Gets or sets the top margin, in points, of a VML shape or group (`margin-top` of the `style` attribute).
     * Written only when the active encoding is VML. Other style entries are preserved.
     *
     * @default 0
     * @throws RangeError when the value is not a finite number.
     * @private
     */
    get topMargin(): number {
        return this.readVmlMargin('marginTop');
    }
    set topMargin(value: number) {
        this.writeVmlMargin('marginTop', value);
    }
    private readVmlPair(member: 'coordSize' | 'coordOrigin'): { x: number; y: number } {
        // eslint-disable-next-line security/detect-object-injection -- member comes from a fixed literal union
        const modeled: { x: number; y: number } | undefined = this.vmlModeled[member];
        if (modeled !== undefined) {
            return { x: modeled.x, y: modeled.y };
        }
        const defaults: { x: number; y: number } = member === 'coordSize' ? VML_DEFAULT_COORD_SIZE : VML_DEFAULT_COORD_ORIGIN;
        const loaded: { x: number; y: number } | undefined = this.encodingValue === 'vml'
            ? readVmlCoordinatePair(this.residual, member === 'coordSize' ? 'coordsize' : 'coordorigin')
            : undefined;
        return loaded !== undefined ? loaded : { x: defaults.x, y: defaults.y };
    }
    private writeVmlPair(member: 'coordSize' | 'coordOrigin', x: number, y: number): void {
        if (typeof x !== 'number' || typeof y !== 'number' || !isFinite(x) || !isFinite(y)) {
            throw new RangeError(`Invalid VML coordinate "${String(x)},${String(y)}"; expected finite numbers`);
        }
        // eslint-disable-next-line security/detect-object-injection -- member comes from a fixed literal union
        this.vmlModeled[member] = { x, y };
        this.markIdentityDirty();
    }
    private readVmlMargin(member: 'marginLeft' | 'marginTop'): number {
        // eslint-disable-next-line security/detect-object-injection -- member comes from a fixed literal union
        const modeled: number | undefined = this.vmlModeled[member];
        if (modeled !== undefined) {
            return modeled;
        }
        const loaded: number | undefined = this.encodingValue === 'vml'
            ? readVmlMargin(this.residual, member === 'marginLeft' ? 'margin-left' : 'margin-top')
            : undefined;
        return loaded === undefined ? 0 : loaded;
    }
    private writeVmlMargin(member: 'marginLeft' | 'marginTop', value: number): void {
        if (typeof value !== 'number' || !isFinite(value)) {
            throw new RangeError(`Invalid VML margin "${String(value)}"; expected a finite number of points`);
        }
        // eslint-disable-next-line security/detect-object-injection -- member comes from a fixed literal union
        this.vmlModeled[member] = value;
        this.markIdentityDirty();
    }
    /**
     * The group-space position written through {@link groupLeft} / {@link groupTop}; a member is undefined when it
     * was never set.
     *
     * @returns {Object} The modeled `a:off` members.
     * @private
     */
    modeledGroupOffset(): { x: number | undefined; y: number | undefined; } {
        return { x: this.xfrmModeled.off.x, y: this.xfrmModeled.off.y };
    }
    /**
     * Resolves a DrawingML scheme color name (`accent1`, `tx1`, `bg1`, …) to 6 hex digits through the theme of the
     * owning document; `undefined` when it cannot be resolved (detached shape, no theme, `phClr`).
     *
     * @param {string} scheme - The scheme color name.
     * @returns {string | undefined} The hex color.
     * @private
     */
    resolveThemeColor(scheme: string): string | undefined {
        const slotByScheme: { [key: string]: string } = { tx1: 'dk1', bg1: 'lt1', tx2: 'dk2', bg2: 'lt2' };
        const slot: string = Object.prototype.hasOwnProperty.call(slotByScheme, scheme) ? slotByScheme[scheme as string] : scheme;
        try {
            const document: WordDocument = this.internalOwningDocument();
            return document === undefined ? undefined : themeFor(document).colorFor(slot as never);
        } catch (e) {
            return undefined;
        }
    }
    /**
     *  @private
     *
     * @returns {ShapeFill | undefined} The result.
     */
    readShapeFillState(): ShapeFill | undefined {
        if (this.fillModeled) {
            return this.fillValue;
        }
        if (this.encodingValue === 'vml') {
            return vmlFill(this.residual);
        }
        return this.readSpPrState().fill;
    }
    /**
     * The fill that is painted. A group fill (`a:grpFill`) is the fill of the nearest parent group that does not
     * itself inherit one; when that group describes no fill, the style fill of the shape applies.
     *
     * @returns {ShapeFill | undefined} The result.
     * @private
     */
    readEffectiveShapeFillState(): ShapeFill | undefined {
        const own: ShapeFill | undefined = this.readShapeFillState();
        if (own === undefined || own.kind !== 'group') {
            return own;
        }
        const visited: DrawingShape[] = [this];
        let group: DrawingShape | undefined = this.parentGroup;
        while (group !== undefined && visited.indexOf(group) < 0) {
            const inherited: ShapeFill | undefined = group.readShapeFillState();
            if (inherited === undefined) {
                break;
            }
            if (inherited.kind !== 'group') {
                return inherited;
            }
            visited.push(group);
            group = group.parentGroup;
        }
        return own.styleFill;
    }
    /**
     * @param {string} relationshipId - The relationship of the image.
     * @returns {Uint8Array | undefined} A copy of the image bytes.
     * @private
     */
    readFillPictureBytes(relationshipId: string): Uint8Array | undefined {
        let document: WordDocument | undefined;
        try {
            document = this.internalOwningDocument();
        } catch (e) {
            return undefined;
        }
        if (document === undefined) {
            return undefined;
        }
        return embeddedImageBytes(document.opcPackage(), relationshipId);
    }
    /**
     *  @private
     *
     * @param {ShapeFill | undefined} value - The value.
     * @returns {void} Nothing is returned.
     */
    writeShapeFillState(value: ShapeFill | undefined): void {
        assertWritableFill(value);
        this.fillValue = value;
        this.fillModeled = true;
        this.markStructureDirty();
    }
    /**
     *  @private
     *
     * @returns {ShapeLine | undefined} The result.
     */
    readShapeLineState(): ShapeLine | undefined {
        if (this.lineModeled) {
            return this.lineValue;
        }
        if (this.encodingValue === 'vml') {
            return vmlLine(this.residual);
        }
        return this.readSpPrState().line;
    }
    /**
     *  @private
     *
     * @param {ShapeLine | undefined} value - The value.
     * @returns {void} Nothing is returned.
     */
    writeShapeLineState(value: ShapeLine | undefined): void {
        assertWritableLine(value);
        if (value !== undefined && value.kind === 'solid' && value.srgbColor === undefined) {
            throw new RangeError('Solid line requires an sRGB color');
        }
        this.lineValue = value;
        this.lineModeled = true;
        this.markStructureDirty();
    }
    /**
     * The outer shadow set on the shape, or `undefined` when none was set (a shadow in the file is kept as it is).
     *
     * @returns {ShapeShadow | undefined} The shadow.
     * @private
     */
    readShapeShadowState(): ShapeShadow | undefined {
        return this.shadowValue;
    }
    /**
     * Sets the outer shadow of the shape (`a:effectLst/a:outerShdw`). Pass `undefined` to keep the shadow of the file.
     *
     * @param {ShapeShadow | undefined} value - The shadow.
     * @returns {void} Nothing is returned.
     * @throws {RangeError} When a value is outside its range.
     * @private
     */
    writeShapeShadowState(value: ShapeShadow | undefined): void {
        if (value !== undefined) {
            if (!(isFinite(value.distanceEmu) && value.distanceEmu >= 0 && value.distanceEmu <= 27273042329600)) {
                throw new RangeError('Shadow distance must be 0 to 27273042329600 EMU');
            }
            if (!(isFinite(value.direction) && value.direction >= 0 && value.direction < 21600000)) {
                throw new RangeError('Shadow direction must be 0 to 21599999');
            }
            if (!(isFinite(value.alpha) && value.alpha >= 0 && value.alpha <= 100000)) {
                throw new RangeError('Shadow alpha must be 0 to 100000');
            }
            if (!/^[0-9a-fA-F]{6}$/.test(value.srgbColor)) {
                throw new RangeError('Shadow color must be RRGGBB');
            }
        }
        this.shadowValue = value;
        this.markStructureDirty();
    }
    /**
     *  @private
     *
     * @returns {TextWrappingStyleType} The result.
     */
    readWrapStyle(): TextWrappingStyleType {
        return this.wrappingStyleInternal;
    }
    /**
     *  @private
     *
     * @param {TextWrappingStyleType} value - The value.
     * @returns {void} Nothing is returned.
     */
    writeWrapStyle(value: TextWrappingStyleType): void {
        this.wrappingStyleInternal = value;
    }
    /**
     *  @private
     *
     * @returns {TextWrappingTypeType} The result.
     */
    readWrapType(): TextWrappingTypeType {
        if (this.wrappingTypeValue !== undefined) {
            return this.wrappingTypeValue;
        }
        if (this.encodingValue === 'vml') {
            const wrap: { type?: string; side?: string } | undefined = readVmlWrap(this.residual);
            return vmlWrappingType(wrap === undefined ? undefined : wrap.side);
        }
        return readDrawingWrapState(this.residual).wrapType;
    }
    /**
     *  @private
     *
     * @param {TextWrappingTypeType} value - The value.
     * @returns {void} Nothing is returned.
     */
    writeWrapType(value: TextWrappingTypeType): void {
        if (value === TextWrappingType.Unknown) {
            throw new RangeError('WrapFormat.textWrappingType cannot be set to TextWrappingType.Unknown');
        }
        assertEnumMember('wrapType', value, TEXT_WRAPPING_TYPE_SET);
        this.wrappingTypeValue = value;
        this.markStructureDirty();
    }
    /**
     *  @private
     *
     * @returns {boolean} The result.
     */
    readAllowOverlap(): boolean {
        return this.allowOverlapInternal;
    }
    /**
     *  @private
     *
     * @param {boolean} value - The value.
     * @returns {void} Nothing is returned.
     */
    writeAllowOverlap(value: boolean): void {
        this.allowOverlapInternal = value;
    }
    /**
     *  @private
     *
     * @returns {number} The result.
     */
    readDistanceTop(): number {
        return this.distanceTopInternal;
    }
    /**
     *  @private
     *
     * @param {number} value - The value.
     * @returns {void} Nothing is returned.
     */
    writeDistanceTop(value: number): void {
        this.distanceTopInternal = value;
    }
    /**
     *  @private
     *
     * @returns {number} The result.
     */
    readDistanceBottom(): number {
        return this.distanceBottomInternal;
    }
    /**
     *  @private
     *
     * @param {number} value - The value.
     * @returns {void} Nothing is returned.
     */
    writeDistanceBottom(value: number): void {
        this.distanceBottomInternal = value;
    }
    /**
     *  @private
     *
     * @returns {number} The result.
     */
    readDistanceLeft(): number {
        return this.distanceLeftInternal;
    }
    /**
     *  @private
     *
     * @param {number} value - The value.
     * @returns {void} Nothing is returned.
     */
    writeDistanceLeft(value: number): void {
        this.distanceLeftInternal = value;
    }
    /**
     *  @private
     *
     * @returns {number} The result.
     */
    readDistanceRight(): number {
        return this.distanceRightInternal;
    }
    /**
     *  @private
     *
     * @param {number} value - The value.
     * @returns {void} Nothing is returned.
     */
    writeDistanceRight(value: number): void {
        this.distanceRightInternal = value;
    }
    /**
     *  @private
     *
     * @returns {TextDirection | undefined} The result.
     */
    readTextFrameDirection(): TextDirection | undefined {
        return this.textDirection as TextDirection | undefined;
    }
    /**
     *  @private
     *
     * @param {TextDirection | undefined} value - The value.
     * @returns {void} Nothing is returned.
     */
    writeTextFrameDirection(value: TextDirection | undefined): void {
        this.textDirection = value as TextVerticalType | undefined;
    }
    /**
     *  @private
     *
     * @returns {TextVerticalAlignment | undefined} The result.
     */
    readTextFrameVerticalAlignment(): TextVerticalAlignment | undefined {
        return this.verticalAnchor as TextVerticalAlignment | undefined;
    }
    /**
     *  @private
     *
     * @param {TextVerticalAlignment | undefined} value - The value.
     * @returns {void} Nothing is returned.
     */
    writeTextFrameVerticalAlignment(value: TextVerticalAlignment | undefined): void {
        this.verticalAnchor = value as TextAnchoring | undefined;
    }

    /**
     *  @private
     *
     * @returns {number} The result.
     */
    readInternalMarginLeft(): number {
        return this.readInsetPoints('left', 91440);
    }
    /**
     *  @private
     *
     * @param {number} value - The value.
     * @returns {void} Nothing is returned.
     */
    writeInternalMarginLeft(value: number): void {
        this.writeInsetPoints('left', value);
    }
    /**
     *  @private
     *
     * @returns {number} The result.
     */
    readInternalMarginTop(): number {
        return this.readInsetPoints('top', 45720);
    }
    /**
     *  @private
     *
     * @param {number} value - The value.
     * @returns {void} Nothing is returned.
     */
    writeInternalMarginTop(value: number): void {
        this.writeInsetPoints('top', value);
    }
    /**
     *  @private
     *
     * @returns {number} The result.
     */
    readInternalMarginRight(): number {
        return this.readInsetPoints('right', 91440);
    }
    /**
     *  @private
     *
     * @param {number} value - The value.
     * @returns {void} Nothing is returned.
     */
    writeInternalMarginRight(value: number): void {
        this.writeInsetPoints('right', value);
    }
    /**
     *  @private
     *
     * @returns {number} The result.
     */
    readInternalMarginBottom(): number {
        return this.readInsetPoints('bottom', 45720);
    }
    /**
     *  @private
     *
     * @param {number} value - The value.
     * @returns {void} Nothing is returned.
     */
    writeInternalMarginBottom(value: number): void {
        this.writeInsetPoints('bottom', value);
    }
    /**
     *  @private
     *
     * @returns {BodyInsets | undefined} The result.
     */
    private readBodyInsets(): BodyInsets | undefined {
        if (this.insets === undefined && this.encodingValue === 'vml') {
            // A legacy text box writes its text margins as `v:textbox/@inset`.
            return readVmlTextInset(this.residual);
        }
        return this.insets;
    }
    /**
     *  @private
     *
     * @param {BodyInsets | undefined} value - The value.
     * @returns {void} Nothing is returned.
     */
    private writeBodyInsets(value: BodyInsets | undefined): void {
        this.insets = value;
    }
    /**
     * BodyInsets sides are **points** (body-pr parse/build converts at the
     * wire boundary). Defaults are Word bodyPr EMU constants converted once.
     *
     * @param {string | string | string | string} side - The side.
     * @param {number} defaultEmu - The default emu.
     * @returns {number} The result.
     * @private
     */
    private readInsetPoints(side: 'left' | 'top' | 'right' | 'bottom', defaultEmu: number): number {
        const insets: BodyInsets = this.readBodyInsets();
        let points: number | undefined;
        if (insets !== undefined) {
            if (side === 'left') { points = insets.left; }
            else if (side === 'top') { points = insets.top; }
            else if (side === 'right') { points = insets.right; }
            else { points = insets.bottom; }
        }
        if (points !== undefined) {
            return points;
        }
        return emuToPoint(defaultEmu);
    }
    /**
     * Store InternalMargin sides as points on BodyInsets (same unit as
     * body-pr model). Do not convert to EMU here — buildBodyPrElement does.
     *
     * @param {string | string | string | string} side - The side.
     * @param {number} points - The points.
     * @returns {void} Nothing is returned.
     * @private
     */
    private writeInsetPoints(side: 'left' | 'top' | 'right' | 'bottom', points: number): void {
        const prev: BodyInsets = this.readBodyInsets() || {};
        const next: { left: number; top: number; right: number; bottom: number; } = {
            left: prev.left,
            top: prev.top,
            right: prev.right,
            bottom: prev.bottom
        };
        if (side === 'left') { next.left = points; }
        else if (side === 'top') { next.top = points; }
        else if (side === 'right') { next.right = points; }
        else { next.bottom = points; }
        this.writeBodyInsets(next);
    }

    /**
     *  @private
     *
     * @returns {void} Nothing is returned.
     */
    ensureTextBodyAccessible(): void {
        // Keep the live DOM empty until the caller appends body content.
        // Wire format still requires CT_TxbxContent minOccurs=1: serialize paths
        // fall back to emptyTxbxParagraphBlocks() when blocks.length === 0.
        this.readTxbxState();
        // First textBody access promotes the leaf to a textBox variant (wps:txbx).
        this.markTxbxBodyModeled();
    }
    /**
     * Point the txbx cache at the Body block store after Body mutations.
     *
     * @param {BlockContent[]} blocks - The blocks.
     * @returns {void} Nothing is returned.
     * @private
     */
    syncTxbxBlocksFromBody(blocks: BlockContent[]): void {
        const state: TextBoxStateCached = this.readTxbxState();
        // TextBoxStateCached.blocks is readonly on the type but the cache is live.
        (state as { blocks: BlockContent[] }).blocks = blocks;
        this.markTxbxBodyModeled();
        this.markStructureDirty();
    }
    /**
     * Append a nested preset-geometry shape under this group or canvas.
     *
     * Only valid when {@link variant} is `'group'` or `'canvas'`. Nested children
     * serialize as bare `wps:wsp` (with `wps:cNvPr`) under `wpg:wgp` / `wpc:wpc`
     * â€” not as a second `w:drawing` host. Marks this host structure-dirty.
     *
     * @throws DocxError `content/invalid-shape` when the host is not a group/canvas,
     *   or when geometry/size options are invalid.
     *
     * Public consumers call {@link GroupShape.appendShape}.
     *
     * @private
     */
    /**
     * Append a nested preset-geometry {@link Shape} under this group or canvas.
     *
     * @param {AutoShapeType} autoShapeType - Specifies the auto shape type.
     * @param {number} width - Specifies the width.
     * @param {number} height - Specifies the height.
     * @returns {Shape} Returns the result.
     * @public
     */
    appendShape(autoShapeType: AutoShapeType, width: number, height: number): Shape {
        const hostVariant: string = this.variant();
        if (hostVariant !== 'group' && hostVariant !== 'canvas') {
            throw new DocxError('content/invalid-shape', `appendShape is only valid on group or canvas hosts; variant is "${hostVariant}"`);
        }
        if (!isPresetAutoShapeType(autoShapeType)) {
            throw new DocxError('content/invalid-shape', `Invalid autoShapeType "${String(autoShapeType)}"; expected a preset AutoShapeType token`);
        }
        let widthEmu: Emus;
        let heightEmu: Emus;
        try {
            widthEmu = pointToEmus(width);
            heightEmu = pointToEmus(height);
        }
        catch (error) {
            if (error instanceof RangeError) {
                throw new DocxError('content/invalid-shape', 'Shape width and height must be positive point values', { cause: error });
            }
            throw error;
        }
        if (!(widthEmu > 0) || !(heightEmu > 0)) {
            throw new DocxError('content/invalid-shape', 'Shape width and height must be positive point values');
        }
        const rotation: number = 0;
        const name: string = 'Shape';
        const lockAspectRatio: boolean = true;
        const flipHorizontal: boolean = false;
        const flipVertical: boolean = false;
        const docPrId: number = this.allocateNestedDocPrId();
        const defaultFill: { readonly kind: 'solid'; readonly srgb: string; } = defaultAuthoredShapeFill();
        const defaultLine: ShapeLine = defaultAuthoredShapeLine();
        const nestedWsp: OpenXmlElement = buildNestedWpsShape({
            placement: 'anchor',
            widthEmu,
            heightEmu,
            presetGeometry: autoShapeTypeToPreset(autoShapeType),
            docPrId,
            name,
            title: undefined,
            description: undefined,
            rotation,
            flipHorizontal,
            flipVertical,
            lockAspectRatio,
            txbxContent: undefined,
            bodyPr: undefined,
            fill: defaultFill,
            line: modeledLineForEncode(defaultLine)
        });
        this.ensureChildrenModeled();
        const child: Shape = new Shape(drawingShapeInit({
            encoding: 'drawingml',
            residual: nestedWsp,
            dirty: 'structure',
            name,
            title: undefined,
            description: undefined,
            docPrId,
            width,
            height,
            presetGeometry: autoShapeTypeToPreset(autoShapeType),
            rotation,
            lockAspectRatio,
            flipHorizontal,
            flipVertical,
            fill: defaultFill,
            line: defaultLine
        }));
        child.parentGroup = this;
        this.childrenValue.push(child);
        this.childrenModeled = true;
        this.childrenCache = undefined;
        this.markStructureDirty();
        this.notifyParentOfChildDirty();
        return child;
    }

    /**
     * Extent (width Ã— height) from modeled size or `wp:extent`, as point `number`.
     *
     * Returns `undefined` when no size is modeled and no `wp:extent` / `a:ext`
     * is reachable with numeric `cx`/`cy`. VML leaves return `undefined`.
     *
     * @returns {DrawingExtent | undefined} The result.
     * @private
     */
    extent(): DrawingExtent | undefined {
        if (this.widthValue !== undefined && this.heightValue !== undefined) {
            return { width: this.widthValue, height: this.heightValue };
        }
        if (this.encodingValue === 'vml') {
            const styleWidth: number | undefined = readVmlStyleLength(this.residual, 'width');
            const styleHeight: number | undefined = readVmlStyleLength(this.residual, 'height');
            return styleWidth !== undefined && styleHeight !== undefined ? { width: styleWidth, height: styleHeight } : undefined;
        }
        const layout: DrawingLayoutState = readDrawingLayout(this.residual);
        if (layout.widthEmu !== undefined && layout.heightEmu !== undefined) {
            return { width: emuToPoint(layout.widthEmu), height: emuToPoint(layout.heightEmu) };
        }
        if (isNestedDrawingResidual(this.residual)) {
            // A group child has no wp:extent; its size is the a:ext of its own transform (.NET ChildShape.Width/Height).
            const nestedExtent: { x: number; y: number; } | undefined = readNestedExtentPoints(this.residual);
            if (nestedExtent !== undefined) {
                return { width: nestedExtent.x, height: nestedExtent.y };
            }
        }
        return undefined;
    }
    /**
     * @returns {Object} The result.
     * @deprecated Use {@link DrawingShape.extent} instead. Returns raw EMU
     * numbers; kept for back-compat with existing feature-module tests.
     *
     * @private
     */
    extentEmu(): {
        readonly width: Emus;
        readonly height: Emus;
    } | undefined {
        const e: DrawingExtent = this.extent();
        if (e === undefined) {
            return undefined;
        }
        return { width: pointToEmus(e.width), height: pointToEmus(e.height) };
    }
    /**
     * Display width (`wp:extent/@cx` preferred; EMU-backed point `number`).
     * Setter marks layout dirty and updates both `wp:extent` and `a:xfrm/a:ext`
     * on save. Does **not** auto-adjust height when {@link lockAspectRatio} is true
     * (images parity â€” lock is a flag for consumers/Word).
     *
     * @public
     */
    get width(): number | undefined {
        return this.readWidthValue();
    }
    set width(value: number | undefined) {
        this.writeWidthValue(value);
    }
    /**
     * @param {number | undefined} value - The display width in points.
     * @returns {void} Nothing is returned.
     * @private
     */
    protected writeWidthValue(value: number | undefined): void {
        this.widthValue = value;
        this.markLayoutDirty();
    }
    /**
     * @returns {number | undefined} The display width in points.
     * @private
     */
    protected readWidthValue(): number | undefined {
        if (this.widthValue !== undefined) {
            return this.widthValue;
        }
        if (this.encodingValue === 'vml') {
            const styleWidth: number | undefined = readVmlStyleLength(this.residual, 'width');
            const lineWidth: { from: VmlPair; to: VmlPair; } | undefined =
                styleWidth === undefined ? readVmlLineEndpoints(this.residual) : undefined;
            return lineWidth === undefined ? styleWidth : Math.abs(lineWidth.to.x - lineWidth.from.x);
        }
        const layout: DrawingLayoutState = readDrawingLayout(this.residual);
        if (layout.widthEmu === undefined && isNestedDrawingResidual(this.residual)) {
            const nestedExtent: { x: number; y: number; } | undefined = readNestedExtentPoints(this.residual);
            return nestedExtent === undefined ? undefined : nestedExtent.x;
        }
        return layout.widthEmu !== undefined ? emuToPoint(layout.widthEmu) : undefined;
    }
    /**
     * Display height (`wp:extent/@cy` preferred). Same lock semantics as {@link width}.
     *
     * @public
     */
    get height(): number | undefined {
        return this.readHeightValue();
    }
    set height(value: number | undefined) {
        this.writeHeightValue(value);
    }
    /**
     * @param {number | undefined} value - The display height in points.
     * @returns {void} Nothing is returned.
     * @private
     */
    protected writeHeightValue(value: number | undefined): void {
        this.heightValue = value;
        this.markLayoutDirty();
    }
    /**
     * @returns {number | undefined} The display height in points.
     * @private
     */
    protected readHeightValue(): number | undefined {
        if (this.heightValue !== undefined) {
            return this.heightValue;
        }
        if (this.encodingValue === 'vml') {
            const styleHeight: number | undefined = readVmlStyleLength(this.residual, 'height');
            const lineHeight: { from: VmlPair; to: VmlPair; } | undefined =
                styleHeight === undefined ? readVmlLineEndpoints(this.residual) : undefined;
            return lineHeight === undefined ? styleHeight : Math.abs(lineHeight.to.y - lineHeight.from.y);
        }
        const layout: DrawingLayoutState = readDrawingLayout(this.residual);
        if (layout.heightEmu === undefined && isNestedDrawingResidual(this.residual)) {
            const nestedExtent: { x: number; y: number; } | undefined = readNestedExtentPoints(this.residual);
            return nestedExtent === undefined ? undefined : nestedExtent.y;
        }
        return layout.heightEmu !== undefined ? emuToPoint(layout.heightEmu) : undefined;
    }
    /**
     * Clockwise rotation in degrees (`a:xfrm/@rot`).
     * Wire uses ST_Angle = degrees Ã— 60000. Missing attribute reads as `0`.
     * `@rot` is omitted on encode when the value is `0`.
     *
     * @throws RangeError when the value is not finite.
     *
     * @public
     */
    get rotation(): number {
        if (this.rotationValue !== undefined) {
            return this.rotationValue;
        }
        if (this.encodingValue === 'vml') {
            const degrees: number | undefined = readVmlRotation(this.residual);
            return degrees === undefined ? 0 : degrees;
        }
        return readDrawingLayout(this.residual).rotation;
    }
    set rotation(value: number) {
        if (!Number.isFinite(value)) {
            throw new RangeError(`Invalid rotation value "${String(value)}"; expected a finite number`);
        }
        this.rotationValue = value;
        this.markLayoutDirty();
    }
    /**
     * Aspect-ratio lock (`a:graphicFrameLocks/@noChangeAspect`).
     * Authoring default is `true`; missing locks on load read as `false`.
     * Setting the flag does not recompute width/height (images parity).
     *
     * @public
     */
    get lockAspectRatio(): boolean {
        if (this.lockAspectRatioValue !== undefined) {
            return this.lockAspectRatioValue;
        }
        if (this.encodingValue === 'vml') {
            return false;
        }
        return readDrawingLayout(this.residual).lockAspectRatio;
    }
    set lockAspectRatio(value: boolean) {
        this.lockAspectRatioValue = value;
        this.markLayoutDirty();
    }
    /**
     * Horizontal flip (`a:xfrm/@flipH`). Missing attribute reads as `false`.
     *
     * @public
     */
    get flipHorizontal(): boolean {
        if (this.flipHorizontalValue !== undefined) {
            return this.flipHorizontalValue;
        }
        if (this.encodingValue === 'vml') {
            return readVmlFlip(this.residual).horizontal;
        }
        return readDrawingLayout(this.residual).flipHorizontal;
    }
    set flipHorizontal(value: boolean) {
        this.flipHorizontalValue = value;
        this.markLayoutDirty();
    }
    /**
     * Vertical flip (`a:xfrm/@flipV`). Missing attribute reads as `false`.
     *
     * @public
     */
    get flipVertical(): boolean {
        if (this.flipVerticalValue !== undefined) {
            return this.flipVerticalValue;
        }
        if (this.encodingValue === 'vml') {
            return readVmlFlip(this.residual).vertical;
        }
        return readDrawingLayout(this.residual).flipVertical;
    }
    set flipVertical(value: boolean) {
        this.flipVerticalValue = value;
        this.markLayoutDirty();
    }
    /**
     * Text wrapping style.
     *
     * - `'inline'` serializes as `wp:inline`. Collapsing an anchored shape to
     *   inline **drops** position and wrap residual by design (images parity).
     * - Other values promote to `wp:anchor` with the matching `wp:wrap*` child.
     *   Tight/through without a residual wrapPolygon get a default rectangular
     *   `wrapPolygon`. `behindText` / `inFrontOfText` write `wp:wrapNone` with
     *   `@behindDoc` `1` / `0`.
     *
     * VML leaves report `'none'`.
     *
     * @throws RangeError when `value` is not a known {@link TextWrappingStyle}.
     *
     * @public
     */
    /**
     * @private
     */
    private get wrappingStyleInternal(): TextWrappingStyleType {
        if (this.wrappingValue === TextWrappingStyle.BehindText || this.wrappingValue === TextWrappingStyle.InFrontOfText) {
            return this.behindDocumentValue === true ? TextWrappingStyle.BehindText : TextWrappingStyle.InFrontOfText;
        }
        if (this.wrappingValue !== undefined) {
            return this.wrappingValue;
        }
        if (this.encodingValue === 'vml') {
            return vmlWrappingStyle(this.residual);
        }
        return readDrawingWrapState(this.residual).wrapping;
    }
    /**
     *  @private
     *
     * @param {TextWrappingStyleType} value - The value.
     * @returns {void} Nothing is returned.
     */
    private set wrappingStyleInternal(value: TextWrappingStyleType) {
        assertEnumMember('wrappingStyle', value, TEXT_WRAPPING_STYLE_SET);
        this.wrappingValue = value;
        if (value === TextWrappingStyle.BehindText || value === TextWrappingStyle.InFrontOfText) {
            this.behindDocumentValue = value === TextWrappingStyle.BehindText;
            this.behindDocumentModeled = true;
        }
        if (value === TextWrappingStyle.Inline) {
            this.placementValue = 'inline';
        }
        else {
            this.placementValue = 'anchor';
        }
        this.markStructureDirty();
    }
    /**
     * Distance from text above the shape (`wp:inline|wp:anchor/@distT`).
     * Missing residual attribute reads as `emuToPoint(0)`.
     *
     * @public
     */
    /**
     * @private
     */
    private get distanceTopInternal(): number {
        return this.readDistancePoints('top');
    }
    /**
     *  @private
     *
     * @param {number} value - The value.
     * @returns {void} Nothing is returned.
     */
    private set distanceTopInternal(value: number) {
        this.distanceTopValue = value;
        this.distancesModeled = true;
        this.markStructureDirty();
    }
    /**
     * Distance from text below the shape (`wp:inline|wp:anchor/@distB`).
     * Missing residual attribute reads as `0` points.
     *
     * @public
     */
    /**
     * @private
     */
    private get distanceBottomInternal(): number {
        return this.readDistancePoints('bottom');
    }
    /**
     *  @private
     *
     * @param {number} value - The value.
     * @returns {void} Nothing is returned.
     */
    private set distanceBottomInternal(value: number) {
        this.distanceBottomValue = value;
        this.distancesModeled = true;
        this.markStructureDirty();
    }
    /**
     * Distance from text to the left of the shape (`wp:inline|wp:anchor/@distL`).
     * Missing residual on anchor reads as author default `emuToPoint(114300)`; inline `0` points.
     *
     * @public
     */
    /**
     * @private
     */
    private get distanceLeftInternal(): number {
        return this.readDistancePoints('left');
    }
    /**
     *  @private
     *
     * @param {number} value - The value.
     * @returns {void} Nothing is returned.
     */
    private set distanceLeftInternal(value: number) {
        this.distanceLeftValue = value;
        this.distancesModeled = true;
        this.markStructureDirty();
    }
    /**
     * Distance from text to the right of the shape (`wp:inline|wp:anchor/@distR`).
     * Missing residual on anchor reads as author default `emuToPoint(114300)`; inline `0` points.
     *
     * @public
     */
    /**
     * @private
     */
    private get distanceRightInternal(): number {
        return this.readDistancePoints('right');
    }
    /**
     *  @private
     *
     * @param {number} value - The value.
     * @returns {void} Nothing is returned.
     */
    private set distanceRightInternal(value: number) {
        this.distanceRightValue = value;
        this.distancesModeled = true;
        this.markStructureDirty();
    }
    /**
     * Whether the shape is behind document text (`wp:anchor/@behindDoc`).
     * Inline hosts always report `false`. VML leaves report `false`.
     *
     * @private
     */
    /**
     * Whether the shape is drawn below text (`wp:anchor/@behindDoc`).
     *
     * @public
     */
    get isBelowText(): boolean {
        if (this.behindDocumentValue !== undefined) {
            return this.behindDocumentValue;
        }
        if (this.encodingValue === 'vml') {
            const zIndex: number | undefined = vmlZIndex(this.residual);
            return zIndex !== undefined && zIndex <= 0;
        }
        return readDrawingWrapState(this.residual).behindDocument;
    }
    set isBelowText(value: boolean) {
        this.behindDocumentValue = value;
        this.behindDocumentModeled = true;
        this.markStructureDirty();
    }
    /**
     * Stacking order (`wp:anchor/@relativeHeight`); a larger value is drawn above a smaller one.
     * Reads the residual value when none was assigned, and 251658240 when there is none.
     *
     * @public
     */
    get zOrder(): number {
        if (this.zOrderValue !== undefined) {
            return this.zOrderValue;
        }
        const preferred: OpenXmlElement | undefined = this.residual === undefined ? undefined : preferredDrawingElement(this.residual);
        const drawing: OpenXmlElement | undefined = preferred !== undefined ? preferred : this.residual;
        const anchor: OpenXmlElement | undefined = drawing === undefined ? undefined : findFirstElement(drawing, WP_NS, 'anchor');
        const raw: string | undefined = anchor === undefined ? undefined : attributeValue(anchor, '', 'relativeHeight');
        return raw !== undefined && /^\d+$/.test(raw) ? Number.parseInt(raw, 10) : 251658240;
    }
    set zOrder(value: number) {
        if (!Number.isInteger(value) || value < 0 || value > 4294967295) {
            throw new RangeError('zOrder must be an unsigned 32-bit integer');
        }
        this.zOrderValue = value;
        this.markStructureDirty();
    }
    /**
     * Horizontal origin (`wp:positionH/@relativeFrom`, `ST_RelFromH`).
     * Missing residual position reads as {@link HorizontalOrigin.Column}.
     * Effective getter never returns `undefined` and does not dirty on read.
     *
     * @throws RangeError when `value` is not a known {@link HorizontalOrigin}.
     *
     * @public
     */
    get horizontalOrigin(): HorizontalOrigin {
        if (this.horizontalOriginValue !== undefined) {
            return this.horizontalOriginValue;
        }
        if (this.encodingValue === 'vml') {
            return vmlHorizontalOrigin(readVmlStyleValue(this.residual, 'mso-position-horizontal-relative'));
        }
        const fromResidual: HorizontalOrigin = readDrawingPositionState(this.residual).horizontalOrigin;
        return fromResidual !== undefined ? fromResidual : HorizontalOrigin.Column;
    }
    set horizontalOrigin(value: HorizontalOrigin | undefined) {
        if (value !== undefined) {
            assertEnumMember('horizontalOrigin', value, HORIZONTAL_ORIGIN_SET);
        }
        this.horizontalModeled = true;
        this.horizontalOriginValue = value;
        this.markStructureDirty();
    }
    /**
     * Vertical origin (`wp:positionV/@relativeFrom`, `ST_RelFromV`).
     * Missing residual position reads as {@link VerticalOrigin.Paragraph}.
     * Effective getter never returns `undefined` and does not dirty on read.
     *
     * @throws RangeError when `value` is not a known {@link VerticalOrigin}.
     *
     * @public
     */
    get verticalOrigin(): VerticalOrigin {
        if (this.verticalOriginValue !== undefined) {
            return this.verticalOriginValue;
        }
        if (this.encodingValue === 'vml') {
            return vmlVerticalOrigin(readVmlStyleValue(this.residual, 'mso-position-vertical-relative'));
        }
        const fromResidual: VerticalOrigin = readDrawingPositionState(this.residual).verticalOrigin;
        return fromResidual !== undefined ? fromResidual : VerticalOrigin.Paragraph;
    }
    set verticalOrigin(value: VerticalOrigin | undefined) {
        if (value !== undefined) {
            assertEnumMember('verticalOrigin', value, VERTICAL_ORIGIN_SET);
        }
        this.verticalModeled = true;
        this.verticalOriginValue = value;
        this.markStructureDirty();
    }
    /**
     * Horizontal offset (`wp:positionH/wp:posOffset`).
     * Setting a defined offset clears {@link horizontalAlignment} (align XOR
     * posOffset â€” CT_PosH schema choice). Setting `undefined` clears the modeled
     * offset (encoder then falls back to offset `0` unless align is modeled).
     *
     * @public
     */
    get horizontalPosition(): number | undefined {
        if (this.horizontalPositionValue !== undefined) {
            return this.horizontalPositionValue;
        }
        if (this.encodingValue === 'vml') {
            return readVmlPosition(this.residual, 'horizontal');
        }
        return readDrawingPositionState(this.residual).horizontalPosition;
    }
    set horizontalPosition(value: number | undefined) {
        this.horizontalModeled = true;
        this.horizontalPositionValue = value;
        if (value !== undefined) {
            this.horizontalAlignmentValue = undefined;
        }
        this.markStructureDirty();
    }
    /**
     * Vertical offset (`wp:positionV/wp:posOffset`).
     * Setting a defined offset clears {@link verticalAlignment} (align XOR
     * posOffset â€” CT_PosV schema choice). Setting `undefined` clears the modeled
     * offset (encoder then falls back to offset `0` unless align is modeled).
     *
     * @public
     */
    get verticalPosition(): number | undefined {
        if (this.verticalPositionValue !== undefined) {
            return this.verticalPositionValue;
        }
        if (this.encodingValue === 'vml') {
            return readVmlPosition(this.residual, 'vertical');
        }
        return readDrawingPositionState(this.residual).verticalPosition;
    }
    set verticalPosition(value: number | undefined) {
        this.verticalModeled = true;
        this.verticalPositionValue = value;
        if (value !== undefined) {
            this.verticalAlignmentValue = undefined;
        }
        this.markStructureDirty();
    }
    /**
     * Horizontal alignment (`wp:positionH/wp:align`, `ST_AlignH`).
     * Setting a defined alignment clears {@link horizontalPosition} (align XOR
     * posOffset — CT_PosH schema choice). Effective value is never undefined:
     * modeled alignment, else residual align, else {@link HorizontalAlignment.None}
     * when the axis uses posOffset or the leaf is VML.
     *
     * @throws RangeError when `value` is not a known {@link HorizontalAlignment}.
     *
     * @public
     */
    get horizontalAlignment(): HorizontalAlignmentType {
        if (this.horizontalAlignmentValue !== undefined) {
            return this.horizontalAlignmentValue;
        }
        if (this.horizontalPositionValue !== undefined) {
            return HorizontalAlignmentType.None;
        }
        if (this.encodingValue === 'vml') {
            return vmlHorizontalAlignment(readVmlStyleValue(this.residual, 'mso-position-horizontal'));
        }
        const fromResidual: HorizontalAlignmentType = readDrawingPositionState(this.residual).horizontalAlignment;
        return fromResidual !== undefined ? fromResidual : HorizontalAlignmentType.None;
    }
    set horizontalAlignment(value: HorizontalAlignmentType | undefined) {
        if (value !== undefined) {
            if (value === HorizontalAlignmentType.Unknown) {
                throw new RangeError(
                    'horizontalAlignment cannot be set to HorizontalAlignment.Unknown'
                );
            }
            assertEnumMember('horizontalAlignment', value, HORIZONTAL_ALIGNMENT_SET);
            this.horizontalPositionValue = undefined;
        }
        this.horizontalModeled = true;
        this.horizontalAlignmentValue = value;
        this.markStructureDirty();
    }
    /**
     * Vertical alignment (`wp:positionV/wp:align`, `ST_AlignV`).
     * Setting a defined alignment clears {@link verticalPosition} (align XOR
     * posOffset — CT_PosV schema choice). Effective value is never undefined:
     * modeled alignment, else residual align, else {@link VerticalAlignment.None}
     * when the axis uses posOffset or the leaf is VML.
     *
     * @throws RangeError when `value` is not a known {@link VerticalAlignment}.
     *
     * @public
     */
    get verticalAlignment(): VerticalAlignmentType {
        if (this.verticalAlignmentValue !== undefined) {
            return this.verticalAlignmentValue;
        }
        if (this.verticalPositionValue !== undefined) {
            return VerticalAlignmentType.None;
        }
        if (this.encodingValue === 'vml') {
            return vmlVerticalAlignment(readVmlStyleValue(this.residual, 'mso-position-vertical'));
        }
        const fromResidual: VerticalAlignmentType = readDrawingPositionState(this.residual).verticalAlignment;
        return fromResidual !== undefined ? fromResidual : VerticalAlignmentType.None;
    }
    set verticalAlignment(value: VerticalAlignmentType | undefined) {
        if (value !== undefined) {
            if (value === VerticalAlignmentType.Unknown) {
                throw new RangeError(
                    'verticalAlignment cannot be set to VerticalAlignment.Unknown'
                );
            }
            assertEnumMember('verticalAlignment', value, VERTICAL_ALIGNMENT_SET);
            this.verticalPositionValue = undefined;
        }
        this.verticalModeled = true;
        this.verticalAlignmentValue = value;
        this.markStructureDirty();
    }
    /**
     * Lock anchor (`wp:anchor/@locked`): the anchor location must not be modified
     * at runtime by an application editing the document (ECMA-376-1 Â§20.4.2.1).
     * Inline and VML leaves report `false`.
     *
     * @public
     */
    get lockAnchor(): boolean {
        if (this.lockAnchorValue !== undefined) {
            return this.lockAnchorValue;
        }
        if (this.encodingValue === 'vml') {
            return false;
        }
        return readDrawingWrapState(this.residual).lockAnchor;
    }
    set lockAnchor(value: boolean) {
        this.lockAnchorValue = value;
        this.markStructureDirty();
    }
    /**
     * Allow overlap (`wp:anchor/@allowOverlap`). Inline and VML leaves report
     * `false` (inline hosts have no anchor surface).
     *
     * @public
     */
    /**
     * @private
     */
    private get allowOverlapInternal(): boolean {
        if (this.allowOverlapValue !== undefined) {
            return this.allowOverlapValue;
        }
        if (this.encodingValue === 'vml') {
            const overlap: boolean | undefined = parseVmlBoolean(readVmlOfficeAttribute(this.residual, 'allowoverlap'));
            return overlap === undefined ? false : overlap;
        }
        return readDrawingWrapState(this.residual).allowOverlap;
    }
    /**
     *  @private
     *
     * @param {boolean} value - The value.
     * @returns {void} Nothing is returned.
     */
    private set allowOverlapInternal(value: boolean) {
        this.allowOverlapValue = value;
        this.markStructureDirty();
    }
    /**
     * Layout in table cell (`wp:anchor/@layoutInCell`). Inline and VML leaves
     * report `false` (inline hosts have no anchor surface).
     *
     * @public
     */
    get layoutInCell(): boolean {
        if (this.layoutInCellValue !== undefined) {
            return this.layoutInCellValue;
        }
        if (this.encodingValue === 'vml') {
            const inCell: boolean | undefined = parseVmlBoolean(readVmlOfficeAttribute(this.residual, 'allowincell'));
            return inCell === undefined ? false : inCell;
        }
        return readDrawingWrapState(this.residual).layoutInCell;
    }
    set layoutInCell(value: boolean) {
        this.layoutInCellValue = value;
        this.markStructureDirty();
    }
    // -------------------------------------------------------------------------
    // Geometry, fill, line MVP
    // -------------------------------------------------------------------------
    /**
     *  Lazy spPr state read (cached per instance; invalidated on structure dirty).
     *
     * @returns {ShapePropertiesStateCached} Returns the result.
     */
    private readSpPrState(): ShapePropertiesStateCached {
        if (this.spPrState === undefined) {
            let theme: ThemePart | undefined;
            try {
                const document: WordDocument = this.internalOwningDocument();
                theme = document === undefined ? undefined : themeFor(document);
            } catch (e) {
                theme = undefined;
            }
            const themePart: ThemePart | undefined = theme;
            const themeLineWidth: ((idx: number) => number | undefined) | undefined = themePart === undefined ? undefined
                : (idx: number): number | undefined => {
                    const ln: OpenXmlElement | undefined = themePart.formatStyleFor('line', idx);
                    const w: string | undefined = ln === undefined ? undefined : ln.attributes.filter(
                        (a: OpenXmlAttribute) => a.localName === 'w').map((a: OpenXmlAttribute) => a.value)[0];
                    return w !== undefined && /^\d+$/.test(w) ? Number(w) : undefined;
                };
            const state: ShapePropertiesState = readShapePropertiesState(this.residual, themeLineWidth);
            this.spPrState = {
                presetGeometry: state.presetGeometry,
                useCustomGeometry: state.useCustomGeometry,
                fill: state.fill,
                line: state.line,
                hasThemeStyle: state.hasThemeStyle
            };
        }
        return this.spPrState;
    }
    /**
     * Preset geometry token (`a:prstGeom/@prst`, `ST_ShapeType`).
     * `undefined` when spPr is absent, has `a:custGeom`, or the `@prst` token is
     * not in the schema set (residual passthrough). VML reads `undefined`.
     *
     * @throws RangeError when set to a value outside `ST_ShapeType`.
     *
     * @private
     */
    get presetGeometryToken(): string | undefined {
        if (this.presetGeometryValue !== undefined) {
            return this.presetGeometryValue;
        }
        if (this.encodingValue === 'vml') {
            return undefined;
        }
        return this.readSpPrState().presetGeometry;
    }
    set presetGeometryToken(value: string | undefined) {
        if (value !== undefined && !isStShapeType(value)) {
            throw new RangeError(`Invalid presetGeometry value "${value}"; expected an ST_ShapeType token`);
        }
        this.presetGeometryValue = value;
        this.markStructureDirty();
    }
    /**
     * Fill MVP (`CT_ShapeProperties` `EG_FillProperties`).
     *
     * Reads:
     * - `a:solidFill/a:srgbClr` â†’ `{ kind: 'solid', srgb }`
     * - `a:noFill` â†’ `{ kind: 'none' }`
     * - `a:pattFill` â†’ `{ kind: 'pattern', preset }` (residual-preserving slice)
     * - theme/absent/gradient/picture â†’ `undefined` or `{ kind: 'theme' }`
     *   (never an invented color); check {@link DrawingShape.hasThemeStyle}.
     *
     * Setting `solid`/`none` marks the shape structure dirty and replaces the
     * spPr fill child (`wps:style` theme refs stay residual per GO).
     *
     * @private
     */
    /**
     * Gets or sets the fill of the shape (`a:spPr` fill). The getter returns the same underlying object
     * held by the shape, not a copy. Only `solid` and `none` fills can be assigned.
     *
     * @defaultValue `undefined`
     * @private
     */
    get fillInternal(): ShapeFill | undefined {
        if (this.fillModeled) {
            return this.fillValue;
        }
        if (this.encodingValue === 'vml') {
            return vmlFill(this.residual);
        }
        return this.readSpPrState().fill;
    }
    /**
     * Sets the fill of the shape. See the getter.
     *
     * @param {ShapeFill | undefined} value - The fill.
     * @returns {void} Nothing is returned.
     * @private
     */
    set fillInternal(value: ShapeFill | undefined) {
        assertWritableFill(value);
        this.fillValue = value;
        this.fillModeled = true;
        this.markStructureDirty();
    }
    /**
     * Line MVP (`a:ln`). `kind: 'theme'` when absent/non-srgb (inherited from
     * `wps:style`); `kind: 'none'` when `a:ln/a:noFill`; `residual: true` flags a
     * line with unmodeled children (join/custDash/nknown dash) â€” mutating it
     * would drop those children, so serialization keeps the residual element
     * unless the caller models it explicitly.
     *
     * @public
     */
    /**
     * Gets or sets the line (`a:ln`) of the shape. The getter returns the same underlying object held by
     * the shape, not a copy. Only `solid` and `none` lines can be assigned.
     *
     * @defaultValue `undefined`
     * @private
     */
    get lineInternal(): ShapeLine | undefined {
        if (this.lineModeled) {
            return this.lineValue;
        }
        if (this.encodingValue === 'vml') {
            return vmlLine(this.residual);
        }
        return this.readSpPrState().line;
    }
    /**
     * Sets the line of the shape. See the getter.
     *
     * @param {ShapeLine | undefined} value - The line.
     * @returns {void} Nothing is returned.
     * @private
     */
    set lineInternal(value: ShapeLine | undefined) {
        assertWritableLine(value);
        this.lineValue = value;
        this.lineModeled = true;
        this.markStructureDirty();
    }
    /**
     * Whether theme formatting (`wps:style` with `lnRef`/`fillRef`/`effectRef`/
     * `fontRef`) is present on the shape. Theme-styled shapes without a solid
     * override read fill/line as `theme`/`undefined` â€” set {@link fill}/
     * {@link line} to replace.
     *
     * @private
     */
    get hasThemeStyle(): boolean {
        if (this.encodingValue === 'vml') {
            return false;
        }
        return this.readSpPrState().hasThemeStyle;
    }
    /**
     * Gets the theme style references of the shape (`wps:style`: `a:lnRef`, `a:fillRef`, `a:effectRef`, `a:fontRef`).
     * The references are read from the shape and are never changed by theme resolution.
     *
     * @defaultValue `undefined`
     * @private
     */
    get themeStyle(): ShapeThemeStyle | undefined {
        if (this.encodingValue === 'vml') {
            return undefined;
        }
        return readShapeThemeStyle(this.residual);
    }
    /**
     * Gets the effective fill, line, effect and font of the shape: explicit formatting wins over the theme style
     * (`wps:style` resolved against the document theme, including colour transforms), and values that cannot be resolved
     * (no theme, invalid style index) are `undefined`. The source references stay untouched.
     *
     * @defaultValue `undefined`
     * @private
     */
    get resolvedThemeStyle(): ResolvedShapeThemeStyle | undefined {
        if (this.encodingValue === 'vml') {
            return undefined;
        }
        let theme: ThemePart | undefined;
        try {
            const document: WordDocument = this.internalOwningDocument();
            theme = document === undefined ? undefined : themeFor(document);
        } catch (e) {
            theme = undefined;
        }
        const style: ShapeThemeStyle | undefined = this.themeStyle;
        const spPr: OpenXmlElement | undefined = findShapeSpPr(this.residual);
        if (style === undefined && spPr === undefined) {
            return undefined;
        }
        return resolveShapeThemeStyle(spPr, style, theme);
    }
    private lineTransform(): LineTransform | undefined {
        if (this.encodingValue === 'vml' || !isLineGeometry(this.residual)) {
            return undefined;
        }
        return this.lineTransformOverride !== undefined ? this.lineTransformOverride : readLineTransform(this.residual);
    }
    private lineEndpoint(member: 'fromX' | 'fromY' | 'toX' | 'toY'): number | undefined {
        if (this.encodingValue === 'vml') {
            if (this.vmlLineEndpointOverride !== undefined) {
                // eslint-disable-next-line security/detect-object-injection -- member comes from a fixed literal union
                return this.vmlLineEndpointOverride[member];
            }
            const vml: { from: VmlPair; to: VmlPair; } | undefined =
                readVmlLineEndpoints(this.residual) || readVmlConnectorEndpoints(this.residual);
            if (vml === undefined) {
                return undefined;
            }
            const point: VmlPair = member === 'fromX' || member === 'fromY' ? vml.from : vml.to;
            return member === 'fromX' || member === 'toX' ? point.x : point.y;
        }
        const transform: LineTransform | undefined = this.lineTransform();
        if (transform === undefined) {
            return undefined;
        }
        // eslint-disable-next-line security/detect-object-injection -- member comes from a fixed literal union
        return emuToPoint(lineEndpointsOf(transform)[member] as Emus);
    }
    private setLineEndpoint(member: 'fromX' | 'fromY' | 'toX' | 'toY', value: number): void {
        if (typeof value !== 'number' || !Number.isFinite(value)) {
            throw new RangeError('Line end point must be a finite number of points');
        }
        if (this.encodingValue === 'vml') {
            const current: { from: VmlPair; to: VmlPair; } | undefined = readVmlLineEndpoints(this.residual);
            if (current === undefined) {
                throw new DocxError('content/invalid-shape', 'Line end points can only be set on a VML line (v:line)');
            }
            const points: { fromX: number; fromY: number; toX: number; toY: number; } = this.vmlLineEndpointOverride !== undefined
                ? { ...this.vmlLineEndpointOverride }
                : { fromX: current.from.x, fromY: current.from.y, toX: current.to.x, toY: current.to.y };
            // eslint-disable-next-line security/detect-object-injection -- member comes from a fixed literal union
            points[member] = value;
            this.vmlLineEndpointOverride = points;
            this.markIdentityDirty();
            return;
        }
        const transform: LineTransform | undefined = this.lineTransform();
        if (transform === undefined) {
            throw new DocxError('content/invalid-shape', 'Line end points are only available on a line shape (a:prstGeom prst="line")');
        }
        const points: { fromX: number; fromY: number; toX: number; toY: number; } = lineEndpointsOf(transform);
        // eslint-disable-next-line security/detect-object-injection -- member comes from a fixed literal union
        points[member] = pointToCoordinateEmus(value);
        this.lineTransformOverride = transformForEndpoints(points, transform);
        this.markIdentityDirty();
    }
    /**
     * Gets or sets the x coordinate, in points, where the line starts (`a:xfrm`: the `a:off` x, or `a:off` x + `a:ext` cx
     * when `flipH` reverses the direction). Only available for `a:prstGeom prst="line"`; `undefined` otherwise.
     * Setting updates `a:off`, `a:ext` and the flips. For a VML shape the value is `v:line/@from` / `@to` (points, signed), or,
     * for a straight connector `v:shape`, derived from `style` position, size and `flip` (read-only); setting is supported on `v:line`.
     *
     * @defaultValue `undefined`
     * @throws RangeError when the value is not finite. DocxError when the shape is not a line.
     * @private
     */
    get lineFromX(): number | undefined {
        return this.lineEndpoint('fromX');
    }
    set lineFromX(value: number | undefined) {
        this.setLineEndpoint('fromX', value as number);
    }
    /**
     * Gets or sets the y coordinate, in points, where the line starts. See {@link lineFromX}.
     *
     * @defaultValue `undefined`
     * @private
     */
    get lineFromY(): number | undefined {
        return this.lineEndpoint('fromY');
    }
    set lineFromY(value: number | undefined) {
        this.setLineEndpoint('fromY', value as number);
    }
    /**
     * Gets or sets the x coordinate, in points, where the line ends. See {@link lineFromX}.
     *
     * @defaultValue `undefined`
     * @private
     */
    get lineToX(): number | undefined {
        return this.lineEndpoint('toX');
    }
    set lineToX(value: number | undefined) {
        this.setLineEndpoint('toX', value as number);
    }
    /**
     * Gets or sets the y coordinate, in points, where the line ends. See {@link lineFromX}.
     *
     * @defaultValue `undefined`
     * @private
     */
    get lineToY(): number | undefined {
        return this.lineEndpoint('toY');
    }
    set lineToY(value: number | undefined) {
        this.setLineEndpoint('toY', value as number);
    }
    /**
     * Gets the `v:shadow` settings of a VML shape: only the attributes written in the source (`on`, `type`, `color`, `offset`,
     * `offset2`, `opacity`, `obscured`, `matrix`) are present, and no default is invented. The shadow is preserved on save.
     *
     * @defaultValue `undefined`
     * @private
     */
    get vmlShadow(): VmlShadow | undefined {
        return this.encodingValue === 'vml' ? readVmlShadow(this.residual) : undefined;
    }
    /**
     * Gets a value indicating whether the shape is a horizontal rule: `true` only when the VML markup carries `o:hr`
     * (never inferred from the height). The `o:hr*` attributes are preserved on save.
     *
     * @defaultValue `false`
     * @private
     */
    get isHorizontalRule(): boolean {
        return this.encodingValue === 'vml' && isHorizontalRuleHost(this.residual);
    }
    /**
     * Gets the horizontal rule properties (`o:hrstd`, `o:hrnoshade`, `o:hrpct`, `o:hralign`); `undefined` when the
     * shape is not a horizontal rule.
     *
     * @defaultValue `undefined`
     * @private
     */
    get horizontalRuleFormat(): HorizontalRuleFormat | undefined {
        return this.encodingValue === 'vml' ? readHorizontalRule(this.residual) : undefined;
    }
    /**
     * Gets or sets the custom geometry (`a:custGeom`): guides, adjust handles, connection sites, text rectangle and
     * paths with their commands in source order. The getter returns a copy; assign a geometry to change the shape. A custom
     * geometry is never converted into a preset geometry (`a:prstGeom`).
     *
     * @defaultValue `undefined`
     * @private
     */
    get customGeometry(): CustomGeometry | undefined {
        if (this.encodingValue === 'vml') {
            return undefined;
        }
        if (this.customGeometryOverride !== undefined) {
            return cloneCustomGeometry(this.customGeometryOverride);
        }
        return readCustomGeometry(this.residual);
    }
    set customGeometry(value: CustomGeometry | undefined) {
        if (value === undefined) {
            throw new RangeError('customGeometry cannot be cleared; assign a preset geometry through the shape type instead');
        }
        if (this.encodingValue === 'vml') {
            throw new DocxError('content/invalid-shape', 'A VML shape has no DrawingML custom geometry');
        }
        buildCustomGeometry(value);
        this.customGeometryOverride = cloneCustomGeometry(value);
        this.markIdentityDirty();
    }
    /**
     * Gets or sets the editing points of the custom geometry: every `a:pt` of every path command, in command order. The getter
     * returns a copy. The setter replaces the points one for one, so the array length must equal the current number of points.
     *
     * @defaultValue `[]`
     * @throws RangeError when the shape has no custom geometry or the number of points differs.
     * @private
     */
    get editingPoints(): ShapePoint[] {
        const geometry: CustomGeometry | undefined = this.customGeometry;
        return geometry === undefined ? [] : editingPointsOf(geometry);
    }
    set editingPoints(value: ShapePoint[]) {
        const geometry: CustomGeometry | undefined = this.customGeometry;
        if (geometry === undefined) {
            throw new RangeError('The shape has no custom geometry');
        }
        if (!Array.isArray(value) || value.length !== editingPointsOf(geometry).length) {
            throw new RangeError('The number of editing points must match the custom geometry');
        }
        let next: number = 0;
        for (const path of geometry.paths) {
            for (const command of path.commands) {
                for (let i: number = 0; i < command.points.length; i++) {
                    const point: ShapePoint = value[next++];
                    // eslint-disable-next-line security/detect-object-injection -- index from a local, controlled loop
                    command.points[i] = { x: point.x, y: point.y };
                }
            }
        }
        this.customGeometry = geometry;
    }
    // -------------------------------------------------------------------------
    // Text box bodyPr + txbx body
    // -------------------------------------------------------------------------
    /**
     * Lazy residual txbx state read (cached per instance).
     *
     * @returns {TextBoxStateCached} The result.
     * @private
     */
    private readTxbxState(): TextBoxStateCached {
        if (this.txbxState === undefined) {
            if (this.encodingValue === 'vml') {
                // A legacy text box keeps its story in `v:textbox/w:txbxContent`; it loads into the same typed body.
                const vmlTextbox: OpenXmlElement = findVmlTextboxElement(this.residual);
                const vmlContent: OpenXmlElement = vmlTextbox !== undefined ? findTxbxContentElement(vmlTextbox) : undefined;
                this.txbxState = {
                    present: vmlTextbox !== undefined,
                    blocks: vmlContent !== undefined ? parseTxbxContentBlocks(vmlContent, this.textBoxOwnerForParse()) : [],
                    residualTxbx: vmlTextbox,
                    residualTxbxContent: vmlContent
                };
                return this.txbxState;
            }
            const residualTxbx: OpenXmlElement = findTxbxElement(this.residual);
            const residualTxbxContent: OpenXmlElement = residualTxbx !== undefined ? findTxbxContentElement(residualTxbx) : undefined;
            // Materialize lazily (spec: prefer lazy on first body access). Parse on
            // first access with a textbox-scoped paragraph owner so appended content
            // validates membership against this shape's body.
            const blocks: BlockContent[] = residualTxbxContent !== undefined
                ? parseTxbxContentBlocks(residualTxbxContent, this.textBoxOwnerForParse())
                : [];
            this.txbxState = {
                present: residualTxbx !== undefined,
                blocks,
                residualTxbx,
                residualTxbxContent
            };
        }
        return this.txbxState;
    }
    /**
     * Parse context for lazy textbox body initialization.
     * Provides BodyBlockParseContext implementation for txbx parsing.
     *
     * @returns {BodyBlockParseContext} The result.
     * @private
     */
    private textBoxOwnerForParse(): BodyBlockParseContext {
        // Object-literal methods below need the shape, not the literal, as `this`.
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        const shape: DrawingShape = this;
        return {
            assertAttachedParagraph(target: Paragraph): void {
                if (!blockListOwnsParagraph(shape.internalBlocks(), target)) {
                    throw new DetachedObjectError('Paragraph is not in this text box');
                }
            },
            owningDocument(): WordDocument {
                // Text box paragraphs live inside the run leaf; the owning document is the
                // document that owns the anchoring paragraph. Resolve lazily through the
                // shape's anchor paragraph when bound; otherwise detached.
                return shape.internalOwningDocument();
            }
        };
    }
    /**
     * Whether this shape hosts a WordprocessingShape text box
     * (`wps:txbx` child). Deep residual walk only â€” does **not** materialize
     * the body block state (reads stay byte-stable). `linkedTxbx` also reports
     * true for guard purposes â€” linked text boxes are out of scope (GO) but
     * body APIs still throw the documented non-textBox error only when no txbx
     * of any kind exists.
     *
     * @returns {boolean} The result.
     * @private
     */
    isTextBox(): boolean {
        if (this.encodingValue === 'vml') {
            return this.txbxBodyModeled || findVmlTextboxElement(this.residual) !== undefined;
        }
        if (this.txbxBodyModeled) {
            return true;
        }
        return findTxbxElement(this.residual) !== undefined;
    }
    /**
     * Whether the residual root carries a Markup Compatibility Fallback branch
     * with a VML `w:pict` tree (Policy B dual AC).
     *
     * True for authored dual AC and for residual Choice+Fallback fixtures.
     * Pure DrawingML-only or pure VML leaves return false. Does not execute VML.
     *
     * @returns {boolean} The result.
     * @private
     */
    hasVmlFallback(): boolean {
        if (this.encodingValue === 'vml') {
            return false;
        }
        return residualHasVmlFallback(this.residual);
    }
    /**
     *  Guard for body APIs on non-textBox shapes.
     *
     * @returns {TextBoxStateCached} Returns the result.
     */
    private requireTextBox(): TextBoxStateCached {
        if (!this.isTextBox()) {
            throw new DocxError('content/invalid-shape', 'Text box body APIs require a textBox variant shape (wps:txbx). ' +
                'Author one with appendShape({ textBox: true }) or edit a loaded text box.');
        }
        return this.readTxbxState();
    }
    /**
     * Lazy residual bodyPr state read (cached per instance).
     *
     * @returns {BodyPropertiesState} The result.
     * @private
     */
    private readBodyPrState(): BodyPropertiesState {
        if (this.bodyPrModeled && this.bodyPrValue !== undefined) {
            return this.bodyPrValue;
        }
        if (this.bodyPrValue === undefined) {
            if (this.encodingValue === 'vml') {
                this.bodyPrValue = {
                    verticalAnchor: vmlTextAnchor(readVmlStyleValue(this.residual, 'v-text-anchor')),
                    anchorCenter: undefined,
                    textDirection: undefined,
                    textWrapInside: undefined,
                    verticalOverflow: undefined,
                    horizontalOverflow: undefined,
                    fromWordArt: undefined,
                    insets: undefined,
                    autoFit: undefined,
                    hasPresetTextWarp: false,
                    residual: false
                };
            }
            else {
                this.bodyPrValue = readBodyPropertiesState(this.residual);
            }
        }
        return this.bodyPrValue;
    }
    /**
     * Persist a modeled bodyPr slice (marks structure dirty).
     *
     * @param {BodyPropertiesState} patch - The patch.
     * @returns {void} Nothing is returned.
     * @private
     */
    private writeBodyPrField(patch: BodyPropertiesState): void {
        this.bodyPrValue = patch;
        this.bodyPrModeled = true;
        this.markStructureDirty();
    }
    /**
     * Text anchor inside the shape (`wps:bodyPr/@anchor`,
     * `ST_TextAnchoringType`: `t|ctr|b|just|dist`). `undefined` = attribute
     * absent (Word default `t`).
     *
     * @throws DocxError `content/invalid-shape` on a VML leaf.
     *
     * @private
     */
    get verticalAnchor(): TextAnchoring | undefined {
        return this.readBodyPrState().verticalAnchor;
    }
    /**
     * Text anchor inside the shape (`wps:bodyPr/@anchor`,
     * `ST_TextAnchoringType`: `t|ctr|b|just|dist`). `undefined` = attribute
     * absent (Word default `t`).
     *
     * @param {TextAnchoring | undefined} value - The value.
     * @returns {void} Nothing is returned.
     * @throws DocxError `content/invalid-shape` on a VML leaf.
     *
     * @private
     */
    set verticalAnchor(value: TextAnchoring | undefined) {
        const current: BodyPropertiesState = this.readBodyPrState();
        this.writeBodyPrField({ ...current, verticalAnchor: value });
    }
    /**
     * Center anchoring (`wps:bodyPr/@anchorCtr`). `undefined` = attribute absent.
     *
     * @throws DocxError `content/invalid-shape` on a VML leaf.
     *
     * @private
     */
    get anchorCenter(): boolean | undefined {
        return this.readBodyPrState().anchorCenter;
    }
    /**
     * Center anchoring (`wps:bodyPr/@anchorCtr`). `undefined` = attribute absent.
     *
     * @param {boolean | undefined} value - The value.
     * @returns {void} Nothing is returned.
     * @throws DocxError `content/invalid-shape` on a VML leaf.
     *
     * @private
     */
    set anchorCenter(value: boolean | undefined) {
        const current: BodyPropertiesState = this.readBodyPrState();
        this.writeBodyPrField({ ...current, anchorCenter: value });
    }
    /**
     * Vertical text type (`wps:bodyPr/@vert`, `ST_TextVerticalType`).
     * `undefined` = attribute absent (horizontal).
     *
     * @throws DocxError `content/invalid-shape` on a VML leaf.
     *
     * @public
     */
    get textDirection(): TextVerticalType | undefined {
        return this.readBodyPrState().textDirection;
    }
    set textDirection(value: TextVerticalType | undefined) {
        const current: BodyPropertiesState = this.readBodyPrState();
        this.writeBodyPrField({ ...current, textDirection: value });
    }
    /**
     * The body properties as they are written: `wrap` is the internal text wrap only (`none` | `square`). An external
     * wrapping style (`inFrontOfText`, `tight`, ...) that reached the state is dropped, never mapped to `square`.
     *
     * @returns {BodyPropertiesState} The body properties to serialize.
     * @private
     */
    private normalizedBodyPrState(): BodyPropertiesState {
        const current: BodyPropertiesState = this.bodyPrValue != null ? this.bodyPrValue : {} as BodyPropertiesState;
        const wrap: unknown = current.textWrapInside;
        return wrap === undefined || wrap === 'none' || wrap === 'square' ? current : { ...current, textWrapInside: undefined };
    }
    /**
     * Text wrap inside the shape (`wps:bodyPr/@wrap`,
     * `ST_TextWrappingType`: `none|square` only per schema).
     * `undefined` = attribute absent (square).
     *
     * @throws DocxError `content/invalid-shape` on a VML leaf.
     *
     * @private
     */
    get textWrapInside(): TextBodyWrap | undefined {
        return this.readBodyPrState().textWrapInside;
    }
    /**
     * Text wrap inside the shape (`wps:bodyPr/@wrap`,
     * `ST_TextWrappingType`: `none|square` only per schema).
     * `undefined` = attribute absent (square).
     *
     * @param {TextBodyWrap | undefined} value - The value.
     * @returns {void} Nothing is returned.
     * @throws DocxError `content/invalid-shape` on a VML leaf.
     *
     * @private
     */
    set textWrapInside(value: TextBodyWrap | undefined) {
        if (value !== undefined && value !== 'none' && value !== 'square') {
            throw new DocxError(
                'content/invalid-body-wrap',
                `Invalid bodyPr wrap "${String(value)}". Allowed values: none | square`
            );
        }
        const current: BodyPropertiesState = this.readBodyPrState();
        this.writeBodyPrField({ ...current, textWrapInside: value });
    }
    /**
     * Vertical text overflow (`wps:bodyPr/@vertOverflow`,
     * `ST_TextVertOverflowType`). `undefined` = attribute absent.
     *
     * @throws DocxError `content/invalid-shape` on a VML leaf.
     *
     * @private
     */
    get verticalOverflow(): TextVertOverflow | undefined {
        return this.readBodyPrState().verticalOverflow;
    }
    /**
     * Vertical text overflow (`wps:bodyPr/@vertOverflow`,
     * `ST_TextVertOverflowType`). `undefined` = attribute absent.
     *
     * @param {TextVertOverflow | undefined} value - The value.
     * @returns {void} Nothing is returned.
     * @throws DocxError `content/invalid-shape` on a VML leaf.
     *
     * @private
     */
    set verticalOverflow(value: TextVertOverflow | undefined) {
        const current: BodyPropertiesState = this.readBodyPrState();
        this.writeBodyPrField({ ...current, verticalOverflow: value });
    }
    /**
     * Horizontal text overflow (`wps:bodyPr/@horzOverflow`,
     * `ST_TextHorzOverflowType`). `undefined` = attribute absent.
     *
     * @throws DocxError `content/invalid-shape` on a VML leaf.
     *
     * @private
     */
    get horizontalOverflow(): TextHorzOverflow | undefined {
        return this.readBodyPrState().horizontalOverflow;
    }
    /**
     * Horizontal text overflow (`wps:bodyPr/@horzOverflow`,
     * `ST_TextHorzOverflowType`). `undefined` = attribute absent.
     *
     * @param {TextHorzOverflow | undefined} value - The value.
     * @returns {void} Nothing is returned.
     * @throws DocxError `content/invalid-shape` on a VML leaf.
     *
     * @private
     */
    set horizontalOverflow(value: TextHorzOverflow | undefined) {
        const current: BodyPropertiesState = this.readBodyPrState();
        this.writeBodyPrField({ ...current, horizontalOverflow: value });
    }
    /**
     * WordArt source flag (`wps:bodyPr/@fromWordArt`). `undefined` = absent.
     * Flag only â€” no WordArt pipeline (GO).
     *
     * @throws DocxError `content/invalid-shape` on a VML leaf.
     *
     * @private
     */
    get fromWordArt(): boolean | undefined {
        return this.readBodyPrState().fromWordArt;
    }
    /**
     * WordArt source flag (`wps:bodyPr/@fromWordArt`). `undefined` = absent.
     * Flag only â€” no WordArt pipeline (GO).
     *
     * @param {boolean | undefined} value - The value.
     * @returns {void} Nothing is returned.
     * @throws DocxError `content/invalid-shape` on a VML leaf.
     *
     * @private
     */
    set fromWordArt(value: boolean | undefined) {
        const current: BodyPropertiesState = this.readBodyPrState();
        this.writeBodyPrField({ ...current, fromWordArt: value });
    }
    /**
     * Text insets (`wps:bodyPr/@lIns|tIns|rIns|bIns`, `ST_Coordinate32` EMU).
     * Non-negative EMU `Point`; `undefined` per side = attribute absent
     * (Word default 91440/45720/91440/45720). Absent insets object = no
     * inset attribute modeled.
     *
     * @throws DocxError `content/invalid-shape` on a VML leaf.
     *
     * @private
     */
    get insets(): BodyInsets | undefined {
        return this.readBodyPrState().insets;
    }
    /**
     * Text insets (`wps:bodyPr/@lIns|tIns|rIns|bIns`, `ST_Coordinate32` EMU).
     * Non-negative EMU `Point`; `undefined` per side = attribute absent
     * (Word default 91440/45720/91440/45720). Absent insets object = no
     * inset attribute modeled.
     *
     * @param {BodyInsets | undefined} value - The value.
     * @returns {void} Nothing is returned.
     * @throws DocxError `content/invalid-shape` on a VML leaf.
     *
     * @private
     */
    set insets(value: BodyInsets | undefined) {
        const current: BodyPropertiesState = this.readBodyPrState();
        this.writeBodyPrField({ ...current, insets: value });
    }
    /**
     * Autofit choice (`wps:bodyPr` child: `a:noAutofit` | `a:normAutofit` |
     * `a:spAutoFit`, `EG_TextAutofit`). `undefined` = no autofit child
     * (Word default noAutofit). Residual `a:prstTxWarp` / 3D / extLst stay
     * residual â€” setting any bodyPr field rebuilds bodyPr without them
     * (residual flag on read documents what was dropped).
     *
     * @throws DocxError `content/invalid-shape` on a VML leaf.
     *
     * @public
     */
    get autoFit(): TextAutoFit | undefined {
        return this.readBodyPrState().autoFit;
    }
    /**
     * Text insets (`wps:bodyPr/@lIns|tIns|rIns|bIns`, `ST_Coordinate32` EMU).
     * Non-negative EMU `Point`; `undefined` per side = attribute absent
     * (Word default 91440/45720/91440/45720). Absent insets object = no
     * inset attribute modeled.
     *
     * @param {TextAutoFit | undefined} value - The value.
     * @returns {void} Nothing is returned.
     * @throws DocxError `content/invalid-shape` on a VML leaf.
     *
     * @public
     */
    set autoFit(value: TextAutoFit | undefined) {
        const current: BodyPropertiesState = this.readBodyPrState();
        this.writeBodyPrField({ ...current, autoFit: value });
    }
    /**
     * Whether residual `wps:bodyPr` carries unmodeled content (`a:prstTxWarp`,
     * 3D children, `extLst`, unknown attributes). Read-only; mutating any
     * bodyPr field rebuilds `wps:bodyPr` from modeled state and drops the
     * residual children (documented in the mapping).
     *
     * @private
     */
    get bodyPrResidual(): boolean {
        if (this.encodingValue === 'vml') {
            return false;
        }
        return this.readBodyPrState().residual;
    }
    /**
     * Whether the residual bodyPr has WordArt warp (`a:prstTxWarp` child).
     * Read-only flag â€” warp is not modeled (never invented).
     *
     * @private
     */
    get hasPresetTextWarp(): boolean {
        if (this.encodingValue === 'vml') {
            return false;
        }
        return this.readBodyPrState().hasPresetTextWarp;
    }
    /**
     * Modeled blocks inside `w:txbxContent` (GO Q6). Public consumers use
     * {@link Shape.items} / {@link Shape.insertBodyItemAt}.
     * Projects internal {@link BlockContent} store via body-item adapters.
     *
     * @private
     */
    get blocks(): ReadonlyArray<BodyItem> {
        this.requireTextBox();
        return this.textBody.items.toArray();
    }
    /**
     * Insert a body item at `index` in the text box block list.
     * Public consumers use {@link Shape.insertBodyItemAt}.
     *
     * @param {number} index - The index.
     * @param {BodyItem} item - The item.
     * @returns {BodyItem} The result.
     * @private
     */
    insertBodyItemAt(index: number, item: BodyItem): BodyItem {
        this.requireTextBox();
        return this.textBody.items.insert(index, item);
    }
    /**
     * Remove the body item at `index` in the text box block list.
     * Public consumers use {@link Shape.removeBodyItemAt}.
     *
     * @param {number} index - The index.
     * @returns {void} Nothing is returned.
     * @private
     */
    removeBodyItemAt(index: number): void {
        this.requireTextBox();
        this.textBody.items.removeAt(index);
    }
    /**
     * Remove a body item from the text box block list by projected identity.
     * Public consumers use {@link Shape.removeBodyItem}.
     *
     * @param {BodyItem} item - The item.
     * @returns {void} Nothing is returned.
     * @private
     */
    removeBodyItem(item: BodyItem): void {
        this.requireTextBox();
        this.textBody.items.remove(item);
    }
    /**
     * Txbx block store for attach checks during lazy parsing.
     *
     * @returns {ReadonlyArray<BlockContent>} The result.
     * @private
     */
    internalBlocks(): ReadonlyArray<BlockContent> {
        if (this.textBodyValue !== undefined) {
            return this.textBodyValue.rawBlocks();
        }
        if (this.txbxState !== undefined) {
            return this.txbxState.blocks;
        }
        return this.readTxbxState().blocks;
    }
    /**
     * Owning document for textbox body paragraphs. Resolves through
     * the anchoring paragraph when bound; throws detached otherwise.
     *
     * @returns {WordDocument} The result.
     * @private
     */
    internalOwningDocument(): WordDocument {
        const paragraph: Paragraph = this.anchoringParagraph;
        if (paragraph !== undefined) {
            return paragraph.owningDocument();
        }
        if (this.documentContext !== undefined) {
            return this.documentContext as WordDocument;
        }
        if (this.parentGroup !== undefined) {
            // A group child is not anchored by a paragraph itself; it belongs to the document of its group, which is
            // needed to resolve the theme colors of wps:style/a:fillRef and a:lnRef.
            return this.parentGroup.internalOwningDocument();
        }
        throw new DetachedObjectError('This drawing shape is not attached to a document paragraph');
    }
    /**
     * Anchoring paragraph (bound at append/load time).
     *
     * @private
     */
    private anchoringParagraph: Paragraph | undefined;
    /**
     *  Anchoring paragraph accessor; package-visible for GroupShape reparenting.
     *
     * @returns {Paragraph | undefined} The result.
     * @private
     */
    getAnchoringParagraph(): Paragraph | undefined {
        return this.anchoringParagraph;
    }
    /**
     * Gets the owner of the shape. Shapes are wrapped by a run item of their paragraph, so the
     * anchoring paragraph stands in when the shape itself was not attached by a collection.
     *
     * @returns {ParagraphItemOwner | undefined} The owning paragraph.
     * @private
     */
    get owner(): ParagraphItemOwner | undefined {
        return this.ownerValue !== undefined ? this.ownerValue : this.anchoringParagraph;
    }
    /**
     * Gets the paragraph that anchors the shape; `undefined` when detached.
     *
     * @returns {Paragraph | undefined} The anchoring paragraph.
     * @public
     */
    get ownerParagraph(): Paragraph | undefined {
        const owner: ParagraphItemOwner | undefined = this.owner;
        return owner instanceof Paragraph ? owner : undefined;
    }
    /**
     * Re-establishes the ownership chain of this shape: its text box body, the paragraphs of that
     * body (including table cells) and every shape nested in those paragraphs. Runs after
     * binding, cloning, importing or inserting content.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    updateOwnerReferences(): void {
        const body: Body | undefined = this.textBodyValue;
        if (body === undefined) {
            return;
        }
        body.setOwnerItem(this);
        for (const paragraph of collectBlockParagraphs(body.rawBlocks())) {
            for (const item of paragraph.items.toArray()) {
                const leaf: unknown = item instanceof FeatureRunParagraphItem ? item.value : item;
                if (leaf instanceof DrawingShape) {
                    leaf.bindAnchoringParagraph(paragraph);
                }
            }
        }
    }
    /**
     * Binds the anchoring paragraph, which is used to resolve the owning document of the text box content.
     *
     * @param {Paragraph | undefined} paragraph - Specifies the paragraph that anchors the shape.
     * @returns {void} Nothing is returned.
     * @private
     */
    bindAnchoringParagraph(paragraph: Paragraph | undefined): void {
        this.anchoringParagraph = paragraph;
        if (paragraph !== undefined && this.isTextBox()) {
            // Create the story once the document is resolvable so its paragraphs register
            // with document-owned indexes (bookmarks).
            let resolvable: boolean = true;
            try {
                this.internalOwningDocument();
            } catch (e) {
                resolvable = false;
            }
            if (resolvable) {
                if (this.textBodyValue instanceof ShapeTextBoxBody) {
                    this.textBodyValue.rebindToDocument();
                } else {
                    this.textBodyValue = undefined;
                    // Only materialize a story that has content; an empty txbxContent must stay
                    // untouched so an unedited shape round-trips byte-identical.
                    if (this.readTxbxState().blocks.length > 0) {
                        this.textBody.rawBlocks();
                    }
                }
            }
        }
        this.updateOwnerReferences();
    }
    /**
     * Relationship ids referenced by `r:embed` or `r:link` in the preserved subtree.
     *
     * @returns {ReadonlyArray<string>} The result.
     * @private
     */
    relationshipIds(): ReadonlyArray<string> {
        return collectRelationshipIds(this.residual);
    }
    /**
     * Rewrites the relationship ids of the preserved subtree (embedded pictures, links) after the shape moved to
     * a package whose relationships use other ids. Ids that `map` does not know are kept.
     *
     * @param {Function} map - Gives the new id of an id, or `undefined` to keep it.
     * @returns {void} Nothing is returned.
     * @private
     */
    remapRelationshipIds(map: (id: string) => string | undefined): void {
        this.residual = remapResidualRelationshipIds(this.residual, map);
    }
    /**
     * Replaces the Alternate Chunks written in the text box of a VML shape. The text box content of a VML shape is
     * preserved XML, so the replacement is made on that XML.
     *
     * @param {Function} expand - Gives the elements that replace the chunk of a relationship id, or `undefined` to keep it.
     * @returns {void} Nothing is returned.
     * @private
     */
    replaceVmlAltChunks(expand: (id: string) => OpenXmlElement[] | undefined): void {
        if (this.encodingValue === 'vml') {
            this.residual = replaceTextBoxAltChunks(this.residual, expand);
        }
    }
    /**
     * @returns {OpenXmlElement} The result.
     * @private
     */
    toOpenXml(): OpenXmlElement {
        const withVisibility: OpenXmlElement = this.toOpenXmlWithGeometry();
        if (this.visibleValue === undefined || this.encodingValue === 'vml') {
            return withVisibility;
        }
        // The modeled visibility is written onto a copy so the preserved residual stays untouched.
        return patchResidualHidden(withVisibility, !this.visibleValue);
    }
    private toOpenXmlWithGeometry(): OpenXmlElement {
        const withPoints: OpenXmlElement = this.toOpenXmlWithModeledPoints();
        if (this.encodingValue === 'vml' || (this.customGeometryOverride === undefined && this.lineTransformOverride === undefined)) {
            return withPoints;
        }
        // Modeled custom geometry / line end points are written onto a copy so the preserved residual stays untouched.
        return patchShapeGeometry(cloneResidualElement(withPoints), {
            line: this.lineTransformOverride,
            custom: this.customGeometryOverride
        });
    }
    private toOpenXmlWithModeledPoints(): OpenXmlElement {
        const host: OpenXmlElement = this.toOpenXmlCore();
        if (this.encodingValue === 'vml') {
            if (Object.keys(this.vmlModeled).length === 0 && !this.hasVmlShapePatch()) {
                return host;
            }
            // Modeled VML members are written onto a copy so the preserved residual stays untouched.
            const vmlOut: OpenXmlElement = cloneResidualElement(host);
            patchVmlCoordinates(vmlOut, this.vmlModeled);
            patchVmlShape(vmlOut, this.vmlShapePatch());
            return vmlOut;
        }
        const patch: XfrmPointsPatch = {};
        const modeled: ModeledXfrm = this.xfrmModeled;
        let hasXfrm: boolean = false;
        for (const key of ['off', 'chOff', 'chExt'] as Array<'off' | 'chOff' | 'chExt'>) {
            // eslint-disable-next-line security/detect-object-injection -- key comes from a fixed literal tuple
            const pair: { x?: number; y?: number } = modeled[key];
            if (pair.x !== undefined || pair.y !== undefined) {
                // eslint-disable-next-line security/detect-object-injection -- key comes from a fixed literal tuple
                patch[key] = { ...pair };
                hasXfrm = true;
            }
        }
        if (this.dirtyMode === 'structure') {
            // A structure rebuild re-encodes the transform from scratch; carry the loaded group coordinates
            // over so the parent-child coordinate relationship survives (modeled axes still win).
            const loaded: ReturnType<typeof readXfrmPoints> = readXfrmPoints(this.residual);
            for (const key of ['off', 'chOff', 'chExt'] as Array<'off' | 'chOff' | 'chExt'>) {
                // eslint-disable-next-line security/detect-object-injection -- key comes from a fixed literal tuple
                const source: { x: number; y: number } | undefined = loaded[key];
                if (source === undefined) {
                    continue;
                }
                // eslint-disable-next-line security/detect-object-injection -- key comes from a fixed literal tuple
                const merged: { x?: number; y?: number } = patch[key] !== undefined ? patch[key] : {};
                if (merged.x === undefined) {
                    merged.x = source.x;
                }
                if (merged.y === undefined) {
                    merged.y = source.y;
                }
                // eslint-disable-next-line security/detect-object-injection -- key comes from a fixed literal tuple
                patch[key] = merged;
                hasXfrm = true;
            }
        }
        let relativeState: RelativeLayoutState = this.relativeLayoutModeled;
        if (this.dirtyMode === 'structure') {
            // A structure rebuild drops the wp14 size/position markup: carry the loaded one over (modeled members win).
            relativeState = { ...loadedRelativeState(this.readRelativeLayoutState()), ...this.relativeLayoutModeled };
        }
        const hasRelative: boolean = Object.keys(relativeState).length > 0;
        if (!hasXfrm && this.zOrderPositionValue === undefined && !hasRelative) {
            return host;
        }
        // Modeled group coordinates / z-order are written onto a copy so the preserved residual stays untouched.
        const out: OpenXmlElement = cloneResidualElement(host);
        if (this.zOrderPositionValue !== undefined) {
            patchRelativeHeight(out, this.zOrderPositionValue);
        }
        if (hasXfrm) {
            patchXfrmPoints(out, patch);
        }
        if (hasRelative) {
            patchRelativeLayout(out, relativeState);
        }
        return out;
    }
    /**
     * Serializes the shape from its dirty state (without the group-coordinate and z-order patch).
     *
     * @returns {OpenXmlElement} The result.
     * @private
     */
    private toOpenXmlCore(): OpenXmlElement {
        if (this.encodingValue === 'vml') {
            // A legacy shape keeps its markup: the modeled members and the story are patched onto a copy of it.
            return this.txbxState === undefined
                ? this.residual
                : this.replaceVmlTxbxContent(cloneResidualElement(this.residual), this.txbxState);
        }
        // Text box body serialization precedence: once the txbx block
        // state was materialized, the DOM owns `w:txbxContent` on every path â€”
        // nested table-cell/SDT mutations serialize even when the host stays
        // clean. The host shell is preserved (clone + txbxContent replacement on
        // clean/identity/layout; full dual-AC rebuild only on structure), so
        // unmodified bodies round-trip byte-stable (modeled paragraph
        // serialization is the same byte-stable path as the document body).
        if (this.txbxState !== undefined) {
            const state: TextBoxStateCached = this.readTxbxState();
            if (this.dirtyMode === 'clean') {
                let host: OpenXmlElement = this.replaceTxbxContentInResidual(cloneResidualElement(this.residual), state);
                if (this.hasDirtyNestedChildren()) {
                    host = this.rewriteResidualNestedChildren(host);
                }
                return host;
            }
            if (this.dirtyMode === 'identity') {
                const patchedIdentity: OpenXmlElement = isNestedDrawingResidual(this.residual)
                    ? patchResidualCNvPr(cloneResidualElement(this.residual), {
                        name: this.nameValue,
                        title: this.titleValue,
                        description: this.descriptionValue,
                        docPrId: this.docPrIdValue
                    })
                    : patchResidualDocPr(cloneResidualElement(this.residual), {
                        name: this.nameValue,
                        title: this.titleValue,
                        description: this.descriptionValue,
                        docPrId: this.docPrIdValue
                    });
                let host: OpenXmlElement = this.replaceTxbxContentInResidual(patchedIdentity, state);
                if (this.hasDirtyNestedChildren()) {
                    host = this.rewriteResidualNestedChildren(host);
                }
                return host;
            }
            if (this.dirtyMode === 'layout') {
                if (this.widthValue === undefined || this.heightValue === undefined) {
                    throw new DocxError('content/invalid-shape', 'Layout-dirty drawing shape is missing width or height');
                }
                const widthEmu: Emus = pointToEmus(this.scaledWidth());
                const heightEmu: Emus = pointToEmus(this.scaledHeight());
                let host: OpenXmlElement = patchResidualLayout(this.residual, {
                    widthEmu,
                    heightEmu,
                    rotation: this.rotationValue != null ? this.rotationValue : 0,
                    flipHorizontal: this.flipHorizontalValue != null ? this.flipHorizontalValue : false,
                    flipVertical: this.flipVerticalValue != null ? this.flipVerticalValue : false,
                    lockAspectRatio: this.lockAspectRatioValue != null ? this.lockAspectRatioValue : false,
                    name: this.nameValue,
                    title: this.titleValue,
                    description: this.descriptionValue,
                    docPrId: this.docPrIdValue
                });
                // DOM owns w:txbxContent once materialized — layout must not drop body edits.
                host = this.replaceTxbxContentInResidual(host, state);
                if (this.hasDirtyNestedChildren()) {
                    host = this.rewriteResidualNestedChildren(host);
                }
                return host;
            }
            // structure — falls through to the full rebuild below.
        }
        if (this.dirtyMode === 'clean') {
            // Parent group/canvas may stay clean while a nested child is dirty
            // (e.g. ChildA rename). Rewrite nested wsp/grpSp in-place, preserving
            // residual grpSpPr and unknown siblings.
            if (this.hasDirtyNestedChildren()) {
                return this.rewriteResidualNestedChildren(cloneResidualElement(this.residual));
            }
            return this.residual;
        }
        if (this.dirtyMode === 'identity') {
            const identity: { name: string; title: string; description: string; docPrId: number; } = {
                name: this.nameValue,
                title: this.titleValue,
                description: this.descriptionValue,
                docPrId: this.docPrIdValue
            };
            let host: OpenXmlElement = isNestedDrawingResidual(this.residual)
                ? patchResidualCNvPr(this.residual, identity)
                : patchResidualDocPr(this.residual, identity);
            if (this.hasDirtyNestedChildren()) {
                host = this.rewriteResidualNestedChildren(host === this.residual ? cloneResidualElement(this.residual) : host);
            }
            return host;
        }
        if (this.dirtyMode === 'layout') {
            if (this.widthValue === undefined || this.heightValue === undefined) {
                throw new DocxError('content/invalid-shape', 'Layout-dirty drawing shape is missing width or height');
            }
            const widthEmu: Emus = pointToEmus(this.scaledWidth());
            const heightEmu: Emus = pointToEmus(this.scaledHeight());
            let host: OpenXmlElement = patchResidualLayout(this.residual, {
                widthEmu,
                heightEmu,
                rotation: this.rotationValue != null ? this.rotationValue : 0,
                flipHorizontal: this.flipHorizontalValue != null ? this.flipHorizontalValue : false,
                flipVertical: this.flipVerticalValue != null ? this.flipVerticalValue : false,
                lockAspectRatio: this.lockAspectRatioValue != null ? this.lockAspectRatioValue : false,
                name: this.nameValue,
                title: this.titleValue,
                description: this.descriptionValue,
                docPrId: this.docPrIdValue
            });
            if (this.hasDirtyNestedChildren()) {
                host = this.rewriteResidualNestedChildren(host);
            }
            return host;
        }
        // structure — dual AC author / rebuild (host kind / wrap / geometry / group)
        const placement: DrawingHostPlacement = this.placementValue != null ? this.placementValue : 'anchor';
        const widthEmu: Emus = this.widthValue === undefined ? undefined : pointToEmus(this.scaledWidth());
        const heightEmu: Emus = this.heightValue === undefined ? undefined : pointToEmus(this.scaledHeight());
        // Coordinates/distances may be 0; do not wrap with emus() (positive-only).
        const distanceTopEmu: Emus = this.distanceTopValue === undefined ? undefined : pointToCoordinateEmus(this.distanceTopValue);
        const distanceBottomEmu: Emus =
            this.distanceBottomValue === undefined ? undefined : pointToCoordinateEmus(this.distanceBottomValue);
        const distanceLeftEmu: Emus = this.distanceLeftValue === undefined ? undefined : pointToCoordinateEmus(this.distanceLeftValue);
        const distanceRightEmu: Emus = this.distanceRightValue === undefined ? undefined : pointToCoordinateEmus(this.distanceRightValue);
        const horizontalPositionEmu: Emus =
            this.horizontalPositionValue === undefined ? undefined : pointToCoordinateEmus(this.horizontalPositionValue);
        const verticalPositionEmu: Emus =
            this.verticalPositionValue === undefined ? undefined : pointToCoordinateEmus(this.verticalPositionValue);
        const docPrId: number = this.docPrIdValue != null ? this.docPrIdValue : 1;
        const defaultWrapping: TextWrappingStyleType = placement === 'inline' ? TextWrappingStyle.Inline : TextWrappingStyle.None;
        const modeledWrapping: TextWrappingStyleType = this.wrappingValue != null ? this.wrappingValue : defaultWrapping;
        // BehindText / InFrontOfText are carried on the wire as wp:wrapNone + wp:anchor/@behindDoc.
        const isBehindOrInFront: boolean =
            modeledWrapping === TextWrappingStyle.BehindText || modeledWrapping === TextWrappingStyle.InFrontOfText;
        const wrapping: TextWrappingStyleType = isBehindOrInFront ? TextWrappingStyle.None : modeledWrapping;
        const behindDocument: boolean | undefined = isBehindOrInFront ? this.behindDocumentValue === true : this.behindDocumentValue;
        // group/canvas structure encode (empty children OK). Must run
        // before the leaf presetGeometry required check.
        const variant: string = this.variant();
        const isGroupOrCanvasHost: boolean = this.childrenModeled || variant === 'group' || variant === 'canvas';
        if (isGroupOrCanvasHost) {
            if (widthEmu === undefined || heightEmu === undefined) {
                throw new DocxError('content/invalid-shape', 'Authored drawing group is missing width or height');
            }
            this.ensureChildrenModeled();
            const childElements: OpenXmlElement[] = this.nestedChildElementsInOrder();
            return encodeAuthoredGroup(encodeGroupInput({
                placement,
                widthEmu,
                heightEmu,
                docPrId,
                name: this.nameValue != null ? this.nameValue : 'Group',
                title: this.titleValue,
                description: this.descriptionValue,
                rotation: this.rotationValue != null ? this.rotationValue : 0,
                flipHorizontal: this.flipHorizontalValue != null ? this.flipHorizontalValue : false,
                flipVertical: this.flipVerticalValue != null ? this.flipVerticalValue : false,
                lockAspectRatio: this.lockAspectRatioValue != null ? this.lockAspectRatioValue : true,
                wrapping,
                distanceTopEmu,
                distanceBottomEmu,
                distanceLeftEmu,
                distanceRightEmu,
                behindDocument,
                horizontalOrigin: this.horizontalOriginValue,
                verticalOrigin: this.verticalOriginValue,
                horizontalPositionEmu,
                verticalPositionEmu,
                horizontalAlignment: this.horizontalAlignmentValue,
                verticalAlignment: this.verticalAlignmentValue,
                horizontalModeled: this.horizontalModeled,
                verticalModeled: this.verticalModeled,
                lockAnchor: this.lockAnchorValue,
                allowOverlap: this.allowOverlapValue,
                layoutInCell: this.layoutInCellValue,
                preservedHost: this.residual,
                layoutDirty: true,
                children: childElements
            }));
        }
        // nested bare wsp structure rebuild (no second drawing host).
        if (isNestedDrawingResidual(this.residual)) {
            if (widthEmu === undefined || heightEmu === undefined) {
                throw new DocxError('content/invalid-shape', 'Authored nested drawing shape is missing width or height');
            }
            const presetGeometryNested: string = this.presetGeometryValue;
            if (presetGeometryNested === undefined) {
                throw new DocxError('content/invalid-shape', 'Authored nested drawing shape is missing presetGeometry');
            }
            let txbxContentNested: ReadonlyArray<OpenXmlElement> | undefined;
            if (this.txbxState !== undefined || this.txbxBodyModeled) {
                const state: TextBoxStateCached = this.readTxbxState();
                txbxContentNested = serializeTxbxContentBlocks(state.blocks.length > 0 ? state.blocks : emptyTxbxParagraphBlocks());
            }
            const bodyPrNested: OpenXmlElement = this.bodyPrModeled
                ? buildBodyPrElement(this.normalizedBodyPrState())
                : undefined;
            const encodeFillNested: ReturnType<typeof modeledFillForEncode> = this.fillModeled
                ? modeledFillForEncode(this.fillValue)
                : undefined;
            const encodeLineNested: ReturnType<typeof modeledLineForEncode> = this.lineModeled
                ? modeledLineForEncode(this.lineValue)
                : undefined;
            return buildNestedWpsShape({
                placement: 'anchor',
                widthEmu,
                heightEmu,
                presetGeometry: presetGeometryNested,
                docPrId,
                name: this.nameValue != null ? this.nameValue : 'Shape',
                title: this.titleValue,
                description: this.descriptionValue,
                rotation: this.rotationValue != null ? this.rotationValue : 0,
                flipHorizontal: this.flipHorizontalValue != null ? this.flipHorizontalValue : false,
                flipVertical: this.flipVerticalValue != null ? this.flipVerticalValue : false,
                lockAspectRatio: this.lockAspectRatioValue != null ? this.lockAspectRatioValue : true,
                txbxContent: txbxContentNested,
                bodyPr: bodyPrNested,
                fill: encodeFillNested,
                line: encodeLineNested
            });
        }
        const customGraphic: OpenXmlElement | undefined = this.preservedGraphic();
        const presetGeometry: string = this.presetGeometryValue !== undefined ? this.presetGeometryValue : (customGraphic !== undefined ? 'rect' : undefined);
        if (widthEmu === undefined || heightEmu === undefined || presetGeometry === undefined) {
            throw new DocxError('content/invalid-shape', 'Authored drawing shape is missing size or presetGeometry');
        }
        // text box body + bodyPr encode. The body is rebuilt from the
        // typed block state whenever it was materialized (any body access â€”
        // top-level or nested inside a table/SDT) or explicitly modeled; nested
        // mutations serialize because the materialized blocks reference the same
        // live Paragraph/Table/SDT objects. When the body was never accessed, the
        // residual txbx is cloned verbatim (structure dirt from layout/wrap
        // mutators must not drop textbox content). bodyPr emits when modeled.
        let txbxContent: ReadonlyArray<OpenXmlElement> | undefined;
        if (this.txbxState !== undefined || this.txbxBodyModeled) {
            const state: TextBoxStateCached = this.readTxbxState();
            txbxContent = serializeTxbxContentBlocks(state.blocks.length > 0 ? state.blocks : emptyTxbxParagraphBlocks());
        }
        const bodyPrElement: OpenXmlElement = this.bodyPrModeled
            ? buildBodyPrElement(this.normalizedBodyPrState())
            : undefined;
        const encoded: ReturnType<typeof encodeDrawingShapeInput> = encodeDrawingShapeInput({
            placement,
            widthEmu,
            heightEmu,
            presetGeometry,
            docPrId,
            name: this.nameValue != null ? this.nameValue : 'Shape',
            title: this.titleValue,
            description: this.descriptionValue,
            rotation: this.rotationValue != null ? this.rotationValue : 0,
            flipHorizontal: this.flipHorizontalValue != null ? this.flipHorizontalValue : false,
            flipVertical: this.flipVerticalValue != null ? this.flipVerticalValue : false,
            lockAspectRatio: this.lockAspectRatioValue != null ? this.lockAspectRatioValue : true,
            wrapping,
            wrapType: this.readWrapType(),
            distanceTopEmu,
            distanceBottomEmu,
            distanceLeftEmu,
            distanceRightEmu,
            behindDocument,
            zOrder: this.zOrderValue,
            horizontalOrigin: this.horizontalOriginValue,
            verticalOrigin: this.verticalOriginValue,
            horizontalPositionEmu,
            verticalPositionEmu,
            horizontalAlignment: this.horizontalAlignmentValue,
            verticalAlignment: this.verticalAlignmentValue,
            horizontalModeled: this.horizontalModeled,
            verticalModeled: this.verticalModeled,
            lockAnchor: this.lockAnchorValue,
            allowOverlap: this.allowOverlapValue,
            layoutInCell: this.layoutInCellValue,
            preservedHost: this.residual,
            layoutDirty: true,
            txbxContent: txbxContent,
            bodyPr: bodyPrElement,
            fill: this.fillModeled ? modeledFillForEncode(this.fillValue) : undefined,
            line: this.lineModeled ? modeledLineForEncode(this.lineValue) : undefined,
            shadow: this.shadowValue,
            graphic: customGraphic
        });
        // A graphic the shape model does not own (a chart) keeps its own `a:graphic`: only the host is rebuilt.
        return customGraphic !== undefined ? buildDrawingMlHost(encoded) : encodeAuthoredDrawingShape(encoded);
    }
    /**
     * The `a:graphic` of a host whose content is not an auto shape, text box or group (for example a chart). The
     * graphic is kept when the host is rebuilt for a wrapping or position change.
     *
     * @returns {OpenXmlElement | undefined} The graphic, or `undefined` for an ordinary shape.
     * @private
     */
    protected preservedGraphic(): OpenXmlElement | undefined {
        const graphic: OpenXmlElement | undefined = findFirstElement(this.residual, 'http://schemas.openxmlformats.org/drawingml/2006/main', 'graphic');
        const data: OpenXmlElement | undefined = graphic === undefined ? undefined : findFirstElement(graphic, 'http://schemas.openxmlformats.org/drawingml/2006/main', 'graphicData');
        if (graphic === undefined || data === undefined) {
            return undefined;
        }
        const uri: string | undefined = data.attributes.filter((a: { localName: string; }) => a.localName === 'uri').map((a: { value: string; }) => a.value)[0];
        const owned: boolean = uri === undefined || uri.indexOf('wordprocessingShape') >= 0 || uri.indexOf('wordprocessingGroup') >= 0 || uri.indexOf('wordprocessingCanvas') >= 0;
        return owned ? undefined : graphic;
    }
    /**
     * Replace the materialized `w:txbxContent` inside a cloned residual host
     * (identity / layout dirty paths keep everything else verbatim).
     *
     * @param {OpenXmlElement} host - Specifies the host.
     * @param {TextBoxStateCached} state - Specifies the state.
     * @returns {OpenXmlElement} Returns the result.
     */
    private hasVmlShapePatch(): boolean {
        const patch: VmlShapePatch = this.vmlShapePatch();
        return Object.keys(patch.style).length > 0 || Object.keys(patch.attributes).length > 0 ||
            Object.keys(patch.officeAttributes).length > 0 || patch.inset !== undefined || patch.wrap !== undefined;
    }
    /**
     * The members edited through the shape properties, as the style entries and attributes of the legacy markup.
     *
     * @returns {VmlShapePatch} The patch; empty when nothing was edited.
     */
    private vmlShapePatch(): VmlShapePatch {
        const patch: VmlShapePatch = { style: {}, attributes: {}, officeAttributes: {} };
        const style: { [property: string]: string | null } = patch.style;
        const points: (value: number) => string = (value: number): string => String(Math.round(value * 100) / 100) + 'pt';
        if (this.vmlLineEndpointOverride !== undefined) {
            const ends: { fromX: number; fromY: number; toX: number; toY: number; } = this.vmlLineEndpointOverride;
            patch.attributes.from = points(ends.fromX) + ',' + points(ends.fromY);
            patch.attributes.to = points(ends.toX) + ',' + points(ends.toY);
        }
        if (this.widthValue !== undefined) { style.width = points(this.widthValue); }
        if (this.heightValue !== undefined) { style.height = points(this.heightValue); }
        if (this.rotationValue !== undefined) { style.rotation = this.rotationValue === 0 ? null : String(this.rotationValue); }
        if (this.flipHorizontalValue !== undefined || this.flipVerticalValue !== undefined) {
            const horizontal: boolean = this.flipHorizontalValue !== undefined ? this.flipHorizontalValue : this.flipHorizontal;
            const vertical: boolean = this.flipVerticalValue !== undefined ? this.flipVerticalValue : this.flipVertical;
            style.flip = horizontal && vertical ? 'x y' : horizontal ? 'x' : vertical ? 'y' : null;
        }
        if (this.visibleValue !== undefined) { style.visibility = this.visibleValue ? null : 'hidden'; }
        if (this.horizontalAlignmentValue !== undefined && this.horizontalAlignmentValue !== HorizontalAlignmentType.None) {
            style['mso-position-horizontal'] = this.horizontalAlignmentValue;
            style['margin-left'] = null;
            style.left = null;
        } else if (this.horizontalPositionValue !== undefined) {
            style['margin-left'] = points(this.horizontalPositionValue);
            style.left = null;
            style['mso-position-horizontal'] = null;
        }
        if (this.verticalAlignmentValue !== undefined && this.verticalAlignmentValue !== VerticalAlignmentType.None) {
            style['mso-position-vertical'] = this.verticalAlignmentValue;
            style['margin-top'] = null;
            style.top = null;
        } else if (this.verticalPositionValue !== undefined) {
            style['margin-top'] = points(this.verticalPositionValue);
            style.top = null;
            style['mso-position-vertical'] = null;
        }
        if (this.horizontalOriginValue !== undefined) { style['mso-position-horizontal-relative'] = vmlHorizontalToken(this.horizontalOriginValue); }
        if (this.verticalOriginValue !== undefined) { style['mso-position-vertical-relative'] = vmlVerticalToken(this.verticalOriginValue); }
        if (this.distancesModeled) {
            const sides: Array<'top' | 'bottom' | 'left' | 'right'> = ['left', 'top', 'right', 'bottom'];
            for (const side of sides) {
                const value: number | undefined = side === 'top' ? this.distanceTopValue : side === 'bottom' ? this.distanceBottomValue
                    : side === 'left' ? this.distanceLeftValue : this.distanceRightValue;
                if (value !== undefined) {
                    style['mso-wrap-distance-' + side] = points(value);
                }
            }
        }
        this.patchVmlWrap(patch);
        if (this.fillModeled) {
            const fill: ShapeFill | undefined = this.fillValue;
            if (fill === undefined) {
                patch.attributes.filled = null;
                patch.attributes.fillcolor = null;
            } else if (fill.kind === 'none') {
                patch.attributes.filled = 'f';
                patch.attributes.fillcolor = null;
            } else if (fill.kind === 'solid') {
                patch.attributes.filled = 't';
                patch.attributes.fillcolor = '#' + fill.srgb;
            }
        }
        if (this.lineModeled) {
            const line: ShapeLine | undefined = this.lineValue;
            if (line === undefined) {
                patch.attributes.stroked = null;
                patch.attributes.strokecolor = null;
                patch.attributes.strokeweight = null;
            } else if (line.kind === ShapeLineKind.None) {
                patch.attributes.stroked = 'f';
            } else if (line.kind === ShapeLineKind.Solid) {
                patch.attributes.stroked = 't';
                patch.attributes.strokecolor = line.srgbColor === undefined ? null : '#' + line.srgbColor;
                patch.attributes.strokeweight = line.widthEmu === undefined ? null : points(emuToPoint(line.widthEmu));
            }
        }
        if (this.allowOverlapValue !== undefined) { patch.officeAttributes.allowoverlap = this.allowOverlapValue ? 't' : 'f'; }
        if (this.layoutInCellValue !== undefined) { patch.officeAttributes.allowincell = this.layoutInCellValue ? 't' : 'f'; }
        const relative: { [property: string]: string | null } = vmlRelativeStyle(this.residual, this.relativeLayoutModeled);
        for (const key of Object.keys(relative)) {
            // eslint-disable-next-line security/detect-object-injection -- key comes from Object.keys of the relative style
            style[key] = relative[key];
        }
        if (this.bodyPrModeled && this.bodyPrValue !== undefined) {
            const anchor: TextAnchoring | undefined = this.bodyPrValue.verticalAnchor;
            style['v-text-anchor'] = anchor === 't' ? 'top' : anchor === 'ctr' ? 'middle' : anchor === 'b' ? 'bottom' : null;
            const insets: BodyInsets | undefined = this.bodyPrValue.insets;
            if (insets !== undefined) {
                const side: (value: number | undefined, fallback: number) => string =
                    (value: number | undefined, fallback: number): string => points(value === undefined ? fallback : value);
                patch.inset = [side(insets.left, 7.2), side(insets.top, 3.6), side(insets.right, 7.2), side(insets.bottom, 3.6)].join(',');
            }
        }
        // The z-index carries both the stacking order and the behind-text flag.
        if (this.zOrderPositionValue !== undefined || this.behindDocumentValue !== undefined || this.isStackingWrap()) {
            const loadedOrder: number = Math.abs(vmlZIndex(this.residual) || 0);
            const order: number = this.zOrderPositionValue !== undefined ? this.zOrderPositionValue : loadedOrder;
            const behind: boolean = this.behindDocumentValue !== undefined ? this.behindDocumentValue
                : this.wrappingValue === TextWrappingStyle.BehindText ? true
                    : this.wrappingValue === TextWrappingStyle.InFrontOfText ? false : this.isBelowText;
            style['z-index'] = String(behind ? -Math.max(order, 1) : Math.max(order, 1));
        }
        return patch;
    }
    private isStackingWrap(): boolean {
        return this.wrappingValue === TextWrappingStyle.BehindText || this.wrappingValue === TextWrappingStyle.InFrontOfText;
    }
    private patchVmlWrap(patch: VmlShapePatch): void {
        const style: TextWrappingStyleType | undefined = this.wrappingValue;
        if (style === undefined && this.wrappingTypeValue === undefined) {
            return;
        }
        const current: { type?: string; side?: string } | undefined = readVmlWrap(this.residual);
        const sideOf: (type: TextWrappingTypeType) => string = (type: TextWrappingTypeType): string =>
            type === TextWrappingType.Left ? 'left' : type === TextWrappingType.Right ? 'right' : type === TextWrappingType.Largest ? 'largest' : 'both';
        const side: string | null = this.wrappingTypeValue !== undefined ? sideOf(this.wrappingTypeValue)
            : current !== undefined && current.side !== undefined ? current.side : null;
        if (style === undefined) {
            patch.wrap = { type: current !== undefined && current.type !== undefined ? current.type : 'square', side };
            return;
        }
        if (style === TextWrappingStyle.Inline) {
            patch.style.position = null;
            patch.wrap = { type: 'none', side: null };
            return;
        }
        patch.style.position = 'absolute';
        const type: string | null = style === TextWrappingStyle.Square ? 'square' : style === TextWrappingStyle.Tight ? 'tight'
            : style === TextWrappingStyle.Through ? 'through' : style === TextWrappingStyle.TopAndBottom ? 'topAndBottom' : null;
        patch.wrap = { type, side: type === null ? null : side };
    }
    private replaceVmlTxbxContent(host: OpenXmlElement, state: TextBoxStateCached): OpenXmlElement {
        const textbox: OpenXmlElement | undefined = findVmlTextboxElement(host);
        const content: OpenXmlElement | undefined = textbox !== undefined ? findTxbxContentElement(textbox) : undefined;
        if (content === undefined) {
            return host;
        }
        // An empty story that was never given content stays untouched so an unedited shape round-trips byte-identical.
        if (state.blocks.length === 0 && content.children.length === 0) {
            return host;
        }
        (content as { children: OpenXmlElement['children'] }).children = serializeTxbxContentBlocks(
            state.blocks.length > 0 ? state.blocks : emptyTxbxParagraphBlocks()
        );
        return host;
    }
    private replaceTxbxContentInResidual(host: OpenXmlElement, state: TextBoxStateCached): OpenXmlElement {
        const txbxContentHost: OpenXmlElement = findTxbxElement(host);
        if (txbxContentHost === undefined) {
            return host;
        }
        // An empty source w:txbxContent that was never given content stays untouched so an
        // unedited text box round-trips byte-identical.
        if (state.blocks.length === 0 && state.residualTxbxContent !== undefined && state.residualTxbxContent.children.length === 0) {
            return host;
        }
        const txbxContent: OpenXmlElement[] = serializeTxbxContentBlocks(
            state.blocks.length > 0 ? state.blocks : emptyTxbxParagraphBlocks()
        );
        // Replace the w:txbxContent child of the cloned wps:txbx (attributes
        // â€” e.g. @id for linked-box pairs â€” and linkedTxbx siblings stay).
        const children: OpenXmlChild[] = txbxContentHost.children.filter((c: OpenXmlChild) => !(c.kind === 'element' && c.localName === 'txbxContent'));
        (txbxContentHost as {
            children: OpenXmlElement['children'];
        }).children = [
            ...children,
            (() => {
                const el: OpenXmlElement = wmlElement('txbxContent', { children: txbxContent });
                return el;
            })()
        ];
        this.syncVmlFallbackTxbx(host, txbxContent);
        return host;
    }
    /**
     * Mirrors the text box story into the VML fallback (`v:textbox/w:txbxContent`) of a dual
     * `mc:AlternateContent` host so both representations stay equal.
     *
     * @param {OpenXmlElement} host - The cloned host.
     * @param {OpenXmlElement[]} txbxContent - The serialized story.
     * @returns {void} Nothing is returned.
     */
    private syncVmlFallbackTxbx(host: OpenXmlElement, txbxContent: OpenXmlElement[]): void {
        const visit: (node: OpenXmlElement, inVml: boolean) => void = (node: OpenXmlElement, inVml: boolean): void => {
            const vml: boolean = inVml || (node.namespaceUri === VML_NS && node.localName === 'textbox');
            if (vml && node.localName === 'txbxContent' && isWml(node, 'txbxContent')) {
                (node as { children: OpenXmlElement['children'] }).children = txbxContent;
                return;
            }
            if (node.localName === 'txbxContent' && isWml(node, 'txbxContent')) {
                // The story of the primary text box holds nested shapes with fallbacks of their own; those belong to
                // the nested shapes and must not be overwritten with this story (that made the tree cyclic).
                return;
            }
            for (const child of node.children) {
                if (child.kind === 'element') {
                    visit(child, vml);
                }
            }
        };
        visit(host, false);
    }
    private drawingRoot(): OpenXmlElement | undefined {
        let ts330: any;
        return ((ts330 = preferredDrawingElement(this.residual)), ts330 != null ? ts330 : (isWml(this.residual, 'drawing') ? this.residual : undefined));
    }
    private markIdentityDirty(): void {
        if (this.dirtyMode === 'structure' || this.dirtyMode === 'layout') {
            this.notifyParentOfChildDirty();
            return;
        }
        if (this.dirtyMode === 'clean') {
            const identity: { name: string; title: string; description: string; docPrId: number; } = this.readResidualIdentity();
            if (this.nameValue === undefined) {
                this.nameValue = identity.name;
            }
            if (this.titleValue === undefined) {
                this.titleValue = identity.title;
            }
            if (this.descriptionValue === undefined) {
                this.descriptionValue = identity.description;
            }
            if (this.docPrIdValue === undefined) {
                this.docPrIdValue = identity.docPrId;
            }
        }
        this.dirtyMode = 'identity';
        this.notifyParentOfChildDirty();
    }
    /**
     * Promote to layout dirty. Never demotes `structure`.
     * Hydrates size/transform/lock from residual when leaving `clean`/`identity`.
     *
     * @returns {void} Nothing.
     */
    private markScaleDirty(): void {
        if (this.encodingValue === 'vml') {
            return;
        }
        this.markLayoutDirty();
    }
    private scaledWidth(): number {
        return this.widthValue * this.widthScaleValue / 100;
    }
    private scaledHeight(): number {
        return this.heightValue * this.heightScaleValue / 100;
    }
    private markLayoutDirty(): void {
        if (this.dirtyMode === 'structure') {
            this.notifyParentOfChildDirty();
            return;
        }
        if (this.dirtyMode === 'clean' || this.dirtyMode === 'identity') {
            this.hydrateIdentityAndLayoutFromResidual();
        }
        this.dirtyMode = 'layout';
        this.notifyParentOfChildDirty();
    }
    /**
     * Promote the leaf to a textBox variant (`wps:txbx` modeled).
     * Never demotes; idempotent once set.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    private markTxbxBodyModeled(): void {
        this.txbxBodyModeled = true;
    }
    /**
     * Promote to structure dirty (host kind / wrap / distances / behindDoc).
     * Never demotes. Hydrates identity, layout, wrap, and presetGeometry from residual.
     */
    /**
     *  Promote dirty mode to structure; package-visible for GroupShape.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    markStructureDirty(): void {
        if (this.dirtyMode !== 'structure') {
            this.hydrateIdentityAndLayoutFromResidual();
            if (this.encodingValue !== 'vml') {
                const wrap: DrawingWrapState = readDrawingWrapState(this.residual);
                if (this.placementValue === undefined) {
                    this.placementValue = wrap.placement;
                }
                if (this.wrappingValue === undefined) {
                    this.wrappingValue = wrap.wrapping;
                }
                if (!this.distancesModeled) {
                    if (this.distanceTopValue === undefined && wrap.distanceTopEmu !== undefined) {
                        this.distanceTopValue = emuToPoint(wrap.distanceTopEmu);
                    }
                    if (this.distanceBottomValue === undefined && wrap.distanceBottomEmu !== undefined) {
                        this.distanceBottomValue = emuToPoint(wrap.distanceBottomEmu);
                    }
                    if (this.distanceLeftValue === undefined && wrap.distanceLeftEmu !== undefined) {
                        this.distanceLeftValue = emuToPoint(wrap.distanceLeftEmu);
                    }
                    if (this.distanceRightValue === undefined && wrap.distanceRightEmu !== undefined) {
                        this.distanceRightValue = emuToPoint(wrap.distanceRightEmu);
                    }
                }
                if (!this.behindDocumentModeled && this.behindDocumentValue === undefined) {
                    this.behindDocumentValue = wrap.behindDocument;
                }
                if (this.presetGeometryValue === undefined) {
                    this.presetGeometryValue = wrap.presetGeometry;
                }
                // Hydrate position values and anchor booleans from residual so structure
                // encode never invents tokens or silently flips residual option values.
                // Hydration fills missing fields on BOTH axes regardless of the per-axis
                // modeled flags â€” the flags only decide whether an axis is rebuilt from
                // model or preserved verbatim on the wire (host-codec).
                const position: DrawingPositionState = readDrawingPositionState(this.residual);
                if (this.horizontalOriginValue === undefined) {
                    this.horizontalOriginValue = position.horizontalOrigin;
                }
                if (this.horizontalPositionValue === undefined && position.horizontalPositionEmu !== undefined) {
                    this.horizontalPositionValue = emuToPoint(position.horizontalPositionEmu);
                }
                if (this.horizontalAlignmentValue === undefined) {
                    this.horizontalAlignmentValue = position.horizontalAlignment;
                }
                if (this.verticalOriginValue === undefined) {
                    this.verticalOriginValue = position.verticalOrigin;
                }
                if (this.verticalPositionValue === undefined && position.verticalPositionEmu !== undefined) {
                    this.verticalPositionValue = emuToPoint(position.verticalPositionEmu);
                }
                if (this.verticalAlignmentValue === undefined) {
                    this.verticalAlignmentValue = position.verticalAlignment;
                }
                if (this.lockAnchorValue === undefined) {
                    this.lockAnchorValue = wrap.lockAnchor;
                }
                if (this.allowOverlapValue === undefined) {
                    this.allowOverlapValue = wrap.allowOverlap;
                }
                if (this.layoutInCellValue === undefined) {
                    this.layoutInCellValue = wrap.layoutInCell;
                }
            }
            // Always invalidate cached residual spPr reads when structure dirtied â€”
            // including when already structure (geometry/fill/line mutators).
            this.spPrState = undefined;
        }
        // Re-reads of bodyPr residual after a modeled write must reflect the
        // modeled state, not the stale residual â€” only clear the residual-derived
        // cache when bodyPr was not modeled here.
        if (!this.bodyPrModeled) {
            this.bodyPrValue = undefined;
        }
        this.dirtyMode = 'structure';
        this.notifyParentOfChildDirty();
    }
    private hydrateIdentityAndLayoutFromResidual(): void {
        const identity: { name: string; title: string; description: string; docPrId: number; } = this.readResidualIdentity();
        if (this.nameValue === undefined) {
            this.nameValue = identity.name;
        }
        if (this.titleValue === undefined) {
            this.titleValue = identity.title;
        }
        if (this.descriptionValue === undefined) {
            this.descriptionValue = identity.description;
        }
        if (this.docPrIdValue === undefined) {
            this.docPrIdValue = identity.docPrId;
        }
        if (this.encodingValue !== 'vml') {
            const layout: DrawingLayoutState = readDrawingLayout(this.residual);
            if (this.widthValue === undefined && layout.widthEmu !== undefined) {
                this.widthValue = emuToPoint(layout.widthEmu);
            }
            if (this.heightValue === undefined && layout.heightEmu !== undefined) {
                this.heightValue = emuToPoint(layout.heightEmu);
            }
            if (this.rotationValue === undefined) {
                this.rotationValue = layout.rotation;
            }
            if (this.flipHorizontalValue === undefined) {
                this.flipHorizontalValue = layout.flipHorizontal;
            }
            if (this.flipVerticalValue === undefined) {
                this.flipVerticalValue = layout.flipVertical;
            }
            if (this.lockAspectRatioValue === undefined) {
                this.lockAspectRatioValue = layout.lockAspectRatio;
            }
        }
    }
    /**
     * Read identity from nested `wps:cNvPr` / `wpg:cNvPr` when residual is a bare
     * nested shape/group; otherwise from top-level `wp:docPr`.
     *
     * @returns {Object} Returns the result.
     */
    private readResidualIdentity(): {
        name: string | undefined;
        title: string | undefined;
        description: string | undefined;
        docPrId: number | undefined;
    } {
        if (isNestedDrawingResidual(this.residual)) {
            return readCNvPrIdentity(this.residual);
        }
        return readDocPrIdentity(this.residual);
    }
    /**
     * Parse nested `wps:wsp` / `wpg:grpSp` children under residual `wpg:wgp` or
     * `wpc:wpc`. Unknown residual siblings are not modeled as children.
     *
     * @returns {DrawingShape[]} Returns the result.
     */
    private parseVmlGroupChildren(): GroupChild[] {
        const group: OpenXmlElement | undefined = findVmlCoordinateElement(this.residual);
        if (group === undefined || group.localName !== 'group') {
            return [];
        }
        const children: GroupChild[] = [];
        for (const childEl of elementChildren(group)) {
            const decoded: ReturnType<typeof decodeVmlGroupChildPicture> = decodeVmlGroupChildPicture(childEl);
            if (decoded !== undefined) {
                // A `v:shape` with a `v:imagedata` is a picture positioned in the group's coordinate space.
                const picture: Picture = Picture.fromHostState(decoded.state);
                picture.groupLeft = decoded.left;
                picture.groupTop = decoded.top;
                picture.parentGroup = this;
                children.push(picture);
            } else if (childEl.namespaceUri === VML_NS && VML_CHILD_SHAPE_NAMES.indexOf(childEl.localName) >= 0) {
                const child: DrawingShape = createDrawingShape('vml', childEl);
                child.parentGroup = this;
                children.push(child);
            }
        }
        return children;
    }
    /**
     * @returns {GroupChild[]} The nested children.
     */
    private parseNestedChildrenFromResidual(): GroupChild[] {
        if (this.encodingValue === 'vml') {
            return this.parseVmlGroupChildren();
        }
        const container: OpenXmlElement = findNestedDrawingContainer(this.residual);
        if (container === undefined) {
            return [];
        }
        const children: GroupChild[] = [];
        for (const childEl of elementChildren(container)) {
            if (isNestedDrawingResidual(childEl)) {
                const child: DrawingShape = createDrawingShape('drawingml', childEl);
                child.parentGroup = this;
                children.push(child);
            } else if (childEl.localName === 'pic') {
                const picture: Picture | undefined = pictureFromNestedPic(childEl);
                if (picture !== undefined) {
                    picture.parentGroup = this;
                    children.push(picture);
                }
            } else if (adoptedChartFrames.has(childEl)) {
                const chart: GroupChild = adoptedChartFrames.get(childEl) as GroupChild;
                chart.parentGroup = this;
                children.push(chart);
            }
        }
        return children;
    }
    /**
     * Turns the chart frames of a loaded group into typed chart children (the charts feature builds the chart from its
     * part). A frame the loader cannot read stays a foreign child that is written back as it was. The chart takes the
     * place of its frame, so the order of the children is kept and the chart is not written twice.
     *
     * @param {Function} load - Builds the chart of a `wpg:graphicFrame`, or returns undefined when it cannot be read.
     * @returns {void} Nothing.
     * @private
     */
    adoptChartFrames(load: (frame: OpenXmlElement) => GroupChild | undefined): void {
        if (this.encodingValue === 'vml' || this.childrenModeled) {
            return;
        }
        const container: OpenXmlElement | undefined = findNestedDrawingContainer(this.residual);
        if (container === undefined) {
            return;
        }
        let slot: number = 0;
        for (const node of container.children) {
            if (node.kind !== 'element') {
                continue;
            }
            if (isChartFrame(node) && !adoptedChartFrames.has(node)) {
                const chart: GroupChild | undefined = load(node);
                if (chart !== undefined) {
                    adoptedChartFrames.set(node, chart);
                    chart.parentGroup = this;
                    if (this.childrenCache !== undefined) {
                        this.childrenCache.splice(slot, 0, chart);
                    }
                    slot += 1;
                }
                continue;
            }
            if (isGroupChildSlot(node)) {
                slot += 1;
            }
        }
    }
    /**
     * Materialize residual or cached children into {@link childrenValue} so nested
     * authoring can push without dropping lazy residual siblings.
     *
     * @returns {void} Nothing.
     */
    protected ensureChildrenModeled(): void {
        if (this.childrenModeled) {
            return;
        }
        const existing: GroupChild[] = this.childrenCache !== undefined
            ? this.childrenCache
            : this.parseNestedChildrenFromResidual();
        this.childrenValue = [...existing];
        for (const child of this.childrenValue) {
            child.parentGroup = this;
        }
        this.childrenModeled = true;
        this.childrenCache = undefined;
    }
    /**
     * Whether the shape is the bare nested element of a group (a child) rather than a top-level host.
     *
     * @returns {boolean} True for a group child.
     * @private
     */
    isNestedChild(): boolean {
        return this.encodingValue !== 'vml' && isNestedDrawingResidual(this.residual);
    }
    /**
     * Number of children of the group container the DOM does not model (pictures, graphic frames).
     *
     * @returns {number} The count.
     * @private
     */
    protected foreignChildCount(): number {
        const container: OpenXmlElement = this.encodingValue === 'vml' ? undefined : findNestedDrawingContainer(this.residual);
        if (container === undefined) {
            return 0;
        }
        return container.children.filter((c: OpenXmlChild) => c.kind === 'element' && isForeignGroupChild(c) && !isPictureSlot(c) && !adoptedChartFrames.has(c)).length;
    }
    /**
     * Whether this is a loaded DrawingML group that holds nothing: a `wpg:wgp` with no child shape at all (Word keeps
     * such a group when its content was deleted). It has nothing to model, so the paragraph keeps its run as it is.
     *
     * @returns {boolean} True for a group without any child element.
     * @private
     */
    isEmptyLoadedGroup(): boolean {
        if (this.encodingValue === 'vml') {
            return false;
        }
        const container: OpenXmlElement = findNestedDrawingContainer(this.residual);
        if (container === undefined || container.namespaceUri !== WPG_NS || container.localName !== 'wgp') {
            return false;
        }
        return !container.children.some((c: OpenXmlChild) =>
            c.kind === 'element' && c.localName !== 'cNvGrpSpPr' && c.localName !== 'grpSpPr');
    }
    private outermostGroup(): DrawingShape {
        return this.parentGroup === undefined ? this : (this.parentGroup as DrawingShape).outermostGroup();
    }
    // The ids of the chart children of the outermost group of this shape, at any depth.
    private groupedChartIds(): number[] {
        const top: DrawingShape = this.outermostGroup();
        const ids: number[] = [];
        const visit: (shape: DrawingShape) => void = (shape: DrawingShape): void => {
            for (const child of shape.children()) {
                if (isChartChild(child)) {
                    if (child.shapeID > 0) {
                        ids.push(child.shapeID);
                    }
                } else if (child instanceof GroupShape) {
                    visit(child);
                }
            }
        };
        visit(top);
        return ids;
    }
    /**
     * Allocate a package-unique cNvPr/docPr id for a nested child using the
     * top-level host's anchoring paragraph when available.
     *
     * @returns {number} Returns the result.
     */
    protected allocateNestedDocPrId(): number {
        const paragraph: Paragraph =
            this.anchoringParagraph != null
                ? this.anchoringParagraph
                : this.parentGroup == null
                    ? undefined
                    : this.parentGroup.anchoringParagraph;
        // The charts of the group already hold an id of the package; a nested child must not take the same one.
        const chartIds: number[] = this.groupedChartIds();
        if (paragraph !== undefined) {
            let next: number = allocateDocPrId(paragraph);
            while (chartIds.indexOf(next) >= 0) {
                next = allocateDocPrId(paragraph);
            }
            return next;
        }
        // Detached authoring path: walk already-modeled descendants only.
        let max: number = this.docPrIdValue != null ? this.docPrIdValue : 0;
        for (const id of chartIds) {
            max = Math.max(max, id);
        }
        for (const child of this.children()) {
            const id: number = child instanceof Picture ? child.docPrId : isChartChild(child) ? child.shapeID : child.docPrIdValue;
            if (id !== undefined && id > max) {
                max = id;
            }
        }
        return max + 1;
    }
    /**
     *  True when any nested child (direct) is not clean.
     *
     * @returns {boolean} Returns the result.
     */
    private hasDirtyNestedChildren(): boolean {
        if (this.encodingValue === 'vml') {
            return false;
        }
        if (this.childrenStructureChanged) {
            return true;
        }
        // Avoid infinite recursion via children() cache population while still
        // detecting dirt on already-modeled children without forcing parse.
        const kids: GroupChild[] = this.childrenModeled
            ? this.childrenValue
            : this.childrenCache !== undefined
                ? this.childrenCache
                : undefined;
        if (kids === undefined) {
            return false;
        }
        for (const child of kids) {
            if (child instanceof Picture) {
                if (isNestedPictureModified(child)) {
                    return true;
                }
            } else if (child.dirtyMode !== 'clean' || child.hasDirtyNestedChildren()) {
                return true;
            }
        }
        return false;
    }
    /**
     * Clone residual host and replace nested wsp/grpSp under wgp/wpc with each
     * child's {@link toOpenXml}, preserving grpSpPr and unknown residual siblings.
     *
     * @param {OpenXmlElement} host - Specifies the host.
     * @returns {OpenXmlElement} Returns the result.
     */
    private rewriteResidualNestedChildren(host: OpenXmlElement): OpenXmlElement {
        this.ensureChildrenModeled();
        const container: OpenXmlElement = findNestedDrawingContainer(host);
        if (container === undefined) {
            return host;
        }
        const modeled: GroupChild[] = this.childrenValue;
        let modelIndex: number = 0;
        const nextChildren: OpenXmlChild[] = [];
        for (const node of container.children) {
            if (node.kind !== 'element' || !isGroupChildSlot(node)) {
                nextChildren.push(node);
                continue;
            }
            // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length (loop counter or range-checked argument); not a user-controlled property name
            const child: GroupChild = modeled[modelIndex];
            if (child !== undefined) {
                nextChildren.push(groupChildToOpenXml(child));
                modelIndex += 1;
            }
            // Extra residual nested shapes beyond modeled list are dropped only when
            // the model intentionally no longer contains them (structure author path
            // rebuilds entirely). Preserve-by-model-order for dirty-child rewrite.
        }
        // Append any additional modeled children not matched to residual slots.
        while (modelIndex < modeled.length) {
            // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length (loop counter or range-checked argument); not a user-controlled property name
            const child: GroupChild = modeled[modelIndex];
            if (child === undefined) {
                break;
            }
            nextChildren.push(groupChildToOpenXml(child));
            modelIndex += 1;
        }
        (container as {
            children: ReadonlyArray<OpenXmlChild>;
        }).children = nextChildren;
        if (this.childrenStructureChanged) {
            dropStaleFallback(host);
        }
        return host;
    }
    /**
     * Serialized nested children in document order: modeled children fill the residual shape slots in order,
     * children the DOM does not model (pictures, graphic frames) keep their place, extra modeled children follow.
     *
     * @returns {OpenXmlElement[]} The child elements.
     */
    protected nestedChildElementsInOrder(): OpenXmlElement[] {
        this.ensureChildrenModeled();
        const modeled: GroupChild[] = this.childrenValue;
        const container: OpenXmlElement = this.encodingValue === 'vml' ? undefined : findNestedDrawingContainer(this.residual);
        const out: OpenXmlElement[] = [];
        let modelIndex: number = 0;
        if (container !== undefined) {
            for (const node of container.children) {
                if (node.kind !== 'element') {
                    continue;
                }
                if (isGroupChildSlot(node)) {
                    if (modelIndex < modeled.length) {
                        // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length
                        out.push(groupChildToOpenXml(modeled[modelIndex]));
                        modelIndex += 1;
                    }
                } else if (isForeignGroupChild(node)) {
                    out.push(cloneResidualElement(node));
                }
            }
        }
        while (modelIndex < modeled.length) {
            // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length
            out.push(groupChildToOpenXml(modeled[modelIndex]));
            modelIndex += 1;
        }
        return out;
    }
    /**
     * Nested child dirt must surface on save even when the parent residual stays
     * clean â€” notify by ensuring children are modeled (so hasDirtyNestedChildren
     * can see them). Parent dirtyMode is left alone; toOpenXml rewrites kids.
     *
     * @returns {void} Nothing.
     */
    protected notifyParentOfChildDirty(): void {
        const parent: DrawingShape = this.parentGroup;
        if (parent === undefined) {
            return;
        }
        parent.ensureChildrenModeled();
    }
    private readDistancePoints(side: 'top' | 'bottom' | 'left' | 'right'): number {
        const modeled: number = side === 'top'
            ? this.distanceTopValue
            : side === 'bottom'
                ? this.distanceBottomValue
                : side === 'left'
                    ? this.distanceLeftValue
                    : this.distanceRightValue;
        if (modeled !== undefined) {
            return modeled;
        }
        if (this.encodingValue === 'vml') {
            const distance: number | undefined = readVmlStyleLength(this.residual, 'mso-wrap-distance-' + side);
            return distance === undefined ? 0 : distance;
        }
        const wrap: DrawingWrapState = readDrawingWrapState(this.residual);
        const residual: Emus = side === 'top'
            ? wrap.distanceTopEmu
            : side === 'bottom'
                ? wrap.distanceBottomEmu
                : side === 'left'
                    ? wrap.distanceLeftEmu
                    : wrap.distanceRightEmu;
        if (residual !== undefined) {
            return emuToPoint(residual);
        }
        const placement: DrawingPlacement = this.placement();
        if ((side === 'left' || side === 'right') && placement === 'anchor') {
            return emuToPoint(ANCHOR_DEFAULT_SIDE_DIST_EMU);
        }
        return 0;
    }

    /**
     * Creates the duplicate copy of this drawing shape.
     *
     * @returns {DrawingShape} Cloned drawing shape.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
     * let shape: Shape = paragraph.appendShape(AutoShapeType.Rectangle, 100, 50);
     * let clonedShape: DrawingShape = shape.clone();
     * document.save('Result.docx');
     * ```
     * @public
     */
    clone(): DrawingShape {
        // Re-parse the shape's own wire form: it carries the geometry, fill, line, wrap and
        // text-box body (and group children), so every nested element is rebuilt independently.
        type ShapeCtor = new (encoding: DrawingEncoding, element: OpenXmlElement) => DrawingShape;
        const Ctor: ShapeCtor = this.constructor as ShapeCtor;
        const cloned: DrawingShape = new Ctor(this.encodingValue, cloneResidualElement(this.toOpenXml()));
        // Two shapes with the same id in one document corrupt the file: drop the id so a new
        // one is assigned when the clone is attached.
        cloned.docPrIdValue = undefined;
        if (this.widthScaleValue !== 100 || this.heightScaleValue !== 100) {
            // The re-parsed extent is already scaled: restore the unscaled size and the factors so the clone writes the same extent.
            cloned.widthScaleValue = this.widthScaleValue;
            cloned.heightScaleValue = this.heightScaleValue;
            cloned.widthValue = this.readWidthValue();
            cloned.heightValue = this.readHeightValue();
            cloned.markLayoutDirty();
        }
        // A detached clone keeps the document of its source so its text-box body can be authored before it is attached.
        let sourceDocument: WordDocument | undefined;
        try {
            sourceDocument = this.internalOwningDocument();
        } catch (e) {
            sourceDocument = undefined;
        }
        if (sourceDocument !== undefined) {
            cloned.setDocumentContext(sourceDocument);
        }
        return cloned;
    }
}
/**
 * Leaf DrawingML / VML shape (preset geometry, fill/line, optional text box).
 *
 * Inherits identity, placement, size, wrap, and position format from
 * {@link DrawingShape}. Text-box body content uses {@link Shape.items}.
 * Group hosts use {@link GroupShape}.
 *
 * @public
 */
export class Shape extends DrawingShape {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return this.type;
    }
    // (public constructors below)
    /**
     * Gets the entity type of the item: {@link EntityType.Shape}, {@link EntityType.GroupShape}
     * or {@link EntityType.TextBox}.
     *
     * @public
     */
    readonly type: EntityType.Shape | EntityType.GroupShape | EntityType.TextBox = EntityType.Shape;
    /**
     * @private
     */
    constructor(encoding: DrawingEncoding, element: OpenXmlElement);
    /**
     * @private
     */
    constructor(init: DrawingShapeInit);
    /**
     * Initializes a new auto shape (rectangle) that belongs to the specified document. The shape is not inserted
     * into a paragraph; add it with `paragraph.items.add(shape)` or {@link GroupShape.childShapes}.
     *
     * @param {WordDocument} document - The owning document.
     * @throws DocxError `argument/invalid` when the document is null or undefined.
     * @public
     */
    constructor(document: WordDocument);
    /**
     * @param {DrawingEncoding | DrawingShapeInit | WordDocument} encodingOrInit - The encoding, init or document.
     * @param {OpenXmlElement} element - The element.
     * @private
     */
    constructor(encodingOrInit: DrawingEncoding | DrawingShapeInit | WordDocument, element?: OpenXmlElement) {
        // Base constructor validates `element` for the string-encoding overload
        // (throws when undefined); super() must remain the first statement here
        // because this class has initialized properties (TS2376).
        super(resolveConstructorArgument(encodingOrInit, 'shape') as DrawingEncoding, element as OpenXmlElement);
        if (isDocumentArgument(encodingOrInit)) {
            this.setDocumentContext(encodingOrInit);
        }
    }
    /**
     * Gets the collection of body items, such as paragraphs and tables, in the text box of the shape.
     *
     * @throws DocxError `content/invalid-shape` when the shape is not a text box.
     * @public
     */
    get items(): ReadonlyArray<BodyItem> {
        return this.blocks;
    }
    /**
     * Inserts a body item at `index` in {@link Shape.items}
     * (`0â€¦length` inclusive â€” insert-before / append).
     *
     * Attaches paragraphs and binds feature blocks to the owning document.
     * Returns the same `item` reference for chaining.
     *
     * @returns {BodyItem} - Returns the inserted {@link BodyItem}.
     * @param {number} index - Specifies the index.
     * @param {BodyItem} item - Specifies the item.
     * @throws RangeError if `index` is out of range.
     * @throws DocxError `content/invalid-shape` when the shape is not a text box.
     *
     * @public
     */
    insertBodyItemAt(index: number, item: BodyItem): BodyItem {
        return super.insertBodyItemAt(index, item);
    }
    /**
     * Removes the body item at `index` in {@link Shape.items}
     * (`0â€¦length-1`). Paragraphs detach; feature blocks may release content.
     *
     * @returns {void}
     * @param {number} index - Specifies the index.
     * @throws RangeError if `index` is out of range.
     * @throws DocxError `content/invalid-shape` when the shape is not a text box.
     *
     * @public
     */
    removeBodyItemAt(index: number): void {
        super.removeBodyItemAt(index);
    }
    /**
     * Removes a body item from {@link Shape.items}.
     *
     * Matches by collection entry identity first, then by payload identity
     * (same {@link Paragraph}, feature value, or opaque XML node).
     *
     * @returns {void}
     * @param {BodyItem} item - Specifies the item.
     * @throws DetachedObjectError if `item` is not in this text box.
     * @throws DocxError `content/invalid-shape` when the shape is not a text box.
     *
     * @public
     */
    removeBodyItem(item: BodyItem): void {
        super.removeBodyItem(item);
    }

    /**
     * Creates the duplicate copy of this shape.
     *
     * @returns {Shape} Cloned shape.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
     * let shape: Shape = paragraph.appendShape(AutoShapeType.Rectangle, 100, 50);
     * let clonedShape: Shape = shape.clone();
     * paragraph.items.add(clonedShape);
     * document.save('Result.docx');
     * ```
     * @public
     */
    clone(): Shape {
        // Delegate to parent DrawingShape.clone() which handles all properties
        // Full implementation deferred to Phase B for fill/line/geometry cloning
        const cloned: DrawingShape = super.clone();
        return cloned as Shape;
    }
}
/**
 * A child of a group shape: a shape, a text box, a picture or a nested group shape.
 *
 * @private
 */
export type ChildShape = GroupChild;
/**
 * A group shape that is the child of another group shape.
 *
 * @public
 */
export type ChildGroupShape = GroupShape;
/**
 * The child shapes of a {@link GroupShape}. Matches .NET `GroupShape.ChildShapes` (`ChildShapeCollection`): an
 * indexed, counted collection that adds, removes and clears child shapes.
 *
 * @public
 */
export interface ChildShapeCollection extends ReadonlyArray<GroupChild> {
    /** Gets the number of child shapes. */
    readonly count: number;
    /**
     * Adds the specified shape to the group shape.
     *
     * @param {GroupChild} childShape - The shape or picture to add.
     * @returns {void} Nothing.
     */
    add(childShape: GroupChild): void;
    /**
     * Removes the specified child shape from the group shape.
     *
     * @param {GroupChild} childShape - The child shape or picture to remove.
     * @returns {void} Nothing.
     */
    remove(childShape: GroupChild): void;
    /**
     * Removes a child shape at the specified index.
     *
     * @param {number} index - The zero-based index of the child shape to remove.
     * @returns {void} Nothing.
     */
    removeAt(index: number): void;
    /**
     * Removes all the child shapes in the group shape.
     *
     * @returns {void} Nothing.
     */
    clear(): void;
}
/**
 * Represents a text box: a {@link Shape} whose content is a {@link Body} (`wps:txbx` /
 * `w:txbxContent`, or the VML `v:textbox` fallback).
 *
 * The text box is a regular {@link ParagraphItem} of {@link Paragraph.items}. Its layout lives in
 * {@link TextBox.textBoxFormat}, its content in {@link TextBox.body}. All DrawingML, VML and
 * Markup Compatibility (`mc:AlternateContent`) markup that is not modeled is kept verbatim and
 * written back on save, so open-save round-trips are lossless.
 *
 * ```typescript
 * let document: WordDocument = WordDocument.open(data);
 * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
 * let textBox: TextBox = paragraph.appendTextBox(200, 100);
 * textBox.body.appendParagraph().appendText('Textbox Content');
 * textBox.textBoxFormat.textWrappingStyle = TextWrappingStyle.Square;
 * document.save('Result.docx');
 * ```
 *
 * @public
 */
export class TextBox extends Shape {
    /**
     * Gets the entity type of the item, always {@link EntityType.TextBox}.
     *
     * @public
     */
    readonly type: EntityType.TextBox = EntityType.TextBox;
    private textBoxFormatValue: TextBoxFormat | undefined;
    private characterFormatValue: CharacterFormat | undefined;
    /**
     * Gets a value indicating whether the text box is stored as a drawing shape. A text box is always a drawing shape in
     * this model, so the value is always `true`.
     *
     * @returns {boolean} Always `true`.
     * @private
     */
    get isShape(): boolean {
        return true;
    }
    /**
     * Gets the shape that holds the drawing settings of the text box. A text box is its own shape in this model.
     *
     * @returns {Shape} This text box.
     * @private
     */
    get shape(): Shape {
        return this;
    }
    /**
     * @private
     */
    constructor(encoding: DrawingEncoding, element: OpenXmlElement);
    /**
     * @private
     */
    constructor(init: DrawingShapeInit);
    /**
     * Initializes a new text box that belongs to the specified document, with an empty {@link TextBox.body}. The
     * text box is not inserted into a paragraph; add it with `paragraph.items.add(textBox)` or
     * {@link GroupShape.childShapes}.
     *
     * @param {WordDocument} document - The owning document.
     * @throws DocxError `argument/invalid` when the document is null or undefined.
     * @public
     */
    constructor(document: WordDocument);
    /**
     * @param {DrawingEncoding | DrawingShapeInit | WordDocument} encodingOrInit - The encoding, init or document.
     * @param {OpenXmlElement} element - The element.
     * @private
     */
    constructor(encodingOrInit: DrawingEncoding | DrawingShapeInit | WordDocument, element?: OpenXmlElement) {
        super(resolveConstructorArgument(encodingOrInit, 'textBox') as DrawingEncoding, element as OpenXmlElement);
        if (isDocumentArgument(encodingOrInit)) {
            this.setDocumentContext(encodingOrInit);
            // First body access promotes the new shape to a wps:txbx host.
            void this.body;
        }
    }
    /**
     * Gets the content of the text box. It behaves like a document body: paragraphs, tables,
     * content controls and the other body items are owned by the text box.
     *
     * @public
     */
    get body(): Body {
        return this.textBody;
    }
    /**
     * Gets the text-box level character formatting. It is kept in memory and cloned with the
     * text box; the formatting of the run that hosts the text box is preserved unchanged on save.
     *
     * @public
     */
    get characterFormat(): CharacterFormat {
        if (this.characterFormatValue === undefined) {
            this.characterFormatValue = new CharacterFormat({ notifyCharacterFormatMutation: (): void => undefined });
        }
        return this.characterFormatValue;
    }
    /**
     * Gets the layout and rendering settings of the text box.
     *
     * @public
     */
    get textBoxFormat(): TextBoxFormat {
        if (this.textBoxFormatValue === undefined) {
            this.textBoxFormatValue = new TextBoxFormat(this);
        }
        return this.textBoxFormatValue;
    }
    /**
     * Creates a deep copy of this text box, including its body and formatting.
     *
     * @returns {TextBox} The cloned text box.
     * @public
     */
    clone(): TextBox {
        const cloned: TextBox = super.clone() as TextBox;
        if (this.characterFormatValue !== undefined) {
            cloned.characterFormat.hydrate(this.characterFormatValue.snapshot());
        }
        return cloned;
    }
}
/**
 * DrawingML group or canvas host with nested {@link Shape} / {@link GroupShape}
 * children.
 *
 * Inherits identity, placement, size, wrap, and position format from
 * {@link DrawingShape}. Nested children are exposed as {@link childShapes};
 * author nested leaves with {@link appendShape}.
 *
 *
 * @private
 */
export class GroupShape extends Shape {
    /**
     * Public discriminant for {@link Paragraph.items} ({@link EntityType.GroupShape}).
     *
     * @public
     */
    readonly type: EntityType.GroupShape = EntityType.GroupShape;
    /**
     * @private
     */
    constructor(encoding: DrawingEncoding, element: OpenXmlElement);
    /**
     * @private
     */
    constructor(init: DrawingShapeInit);
    /**
     * Initializes a new, empty group that belongs to the specified document. The group is not inserted into a
     * paragraph; add children to {@link GroupShape.childShapes} and the group with `paragraph.items.add(group)`.
     *
     * @param {WordDocument} document - The owning document.
     * @throws DocxError `argument/invalid` when the document is null or undefined.
     * @public
     */
    constructor(document: WordDocument);
    /**
     * @param {DrawingEncoding | DrawingShapeInit | WordDocument} encodingOrInit - The encoding, init or document.
     * @param {OpenXmlElement} element - The element.
     * @private
     */
    constructor(encodingOrInit: DrawingEncoding | DrawingShapeInit | WordDocument, element?: OpenXmlElement) {
        // Base constructor validates `element` for the string-encoding overload
        // (throws when undefined); super() must remain the first statement here
        // because this class has initialized properties (TS2376).
        super(resolveConstructorArgument(encodingOrInit, 'group') as DrawingEncoding, element as OpenXmlElement);
        if (isDocumentArgument(encodingOrInit)) {
            this.setDocumentContext(encodingOrInit);
        }
    }
    /**
     * Gets or sets the horizontal origin, in points, of the child coordinate system (`a:chOff/@x`). Not the outer
     * position of the group. Alias of {@link GroupShape.x}.
     *
     * @default 0
     * @throws RangeError when the value is not a finite number.
     * @private
     */
    get childOffsetX(): number {
        return this.x;
    }
    set childOffsetX(value: number) {
        this.x = value;
    }
    /**
     * Gets or sets the vertical origin, in points, of the child coordinate system (`a:chOff/@y`). Alias of
     * {@link GroupShape.y}.
     *
     * @default 0
     * @throws RangeError when the value is not a finite number.
     * @private
     */
    get childOffsetY(): number {
        return this.y;
    }
    set childOffsetY(value: number) {
        this.y = value;
    }
    /**
     * Gets or sets the width, in points, of the child coordinate system (`a:chExt/@cx`); distinct from the outer
     * width of the group. Alias of {@link GroupShape.extentXValue}.
     *
     * @default 0
     * @throws RangeError when the value is not a finite number.
     * @private
     */
    get childExtentX(): number {
        return this.extentXValue;
    }
    set childExtentX(value: number) {
        this.extentXValue = value;
    }
    /**
     * Gets or sets the height, in points, of the child coordinate system (`a:chExt/@cy`); distinct from the outer
     * height of the group. Alias of {@link GroupShape.extentYValue}.
     *
     * @default 0
     * @throws RangeError when the value is not a finite number.
     * @private
     */
    get childExtentY(): number {
        return this.extentYValue;
    }
    set childExtentY(value: number) {
        this.extentYValue = value;
    }
    /**
     * Gets or sets the width as a percentage of the reference chosen by {@link widthRelativeFrom}
     * (`wp14:sizeRelH/wp14:pctWidth`; 50 is 50 %, written as 50000). Alias of {@link relativeWidth}.
     *
     * @default 0
     * @private
     */
    get widthRelativePercent(): number {
        return this.relativeWidth;
    }
    set widthRelativePercent(value: number) {
        this.relativeWidth = value;
        this.isRelativeWidth = true;
    }
    /**
     * Gets or sets the horizontal reference of the relative width (`wp14:sizeRelH/@relativeFrom`). Alias of
     * {@link relativeWidthHorizontalOrigin}.
     *
     * @default HorizontalOrigin.Margin
     * @throws RangeError for an unsupported value.
     * @private
     */
    get widthRelativeFrom(): HorizontalOrigin {
        return this.relativeWidthHorizontalOrigin;
    }
    set widthRelativeFrom(value: HorizontalOrigin) {
        this.relativeWidthHorizontalOrigin = value;
        this.isRelativeWidth = true;
    }
    /**
     * Gets or sets the height as a percentage of the reference chosen by {@link heightRelativeFrom}
     * (`wp14:sizeRelV/wp14:pctHeight`). Alias of {@link relativeHeight}.
     *
     * @default 0
     * @private
     */
    get heightRelativePercent(): number {
        return this.relativeHeight;
    }
    set heightRelativePercent(value: number) {
        this.relativeHeight = value;
        this.isRelativeHeight = true;
    }
    /**
     * Gets or sets the vertical reference of the relative height (`wp14:sizeRelV/@relativeFrom`). Alias of
     * {@link relativeHeightVerticalOrigin}.
     *
     * @default VerticalOrigin.Margin
     * @throws RangeError for an unsupported value.
     * @private
     */
    get heightRelativeFrom(): VerticalOrigin {
        return this.relativeHeightVerticalOrigin;
    }
    set heightRelativeFrom(value: VerticalOrigin) {
        this.relativeHeightVerticalOrigin = value;
        this.isRelativeHeight = true;
    }
    /**
     * Gets or sets the horizontal position as a percentage of its reference (`wp14:pctPosHOffset`). Alias of
     * {@link relativeHorizontalPosition}.
     *
     * @default 0
     * @private
     */
    get horizontalRelativePercent(): number {
        return this.relativeHorizontalPosition;
    }
    set horizontalRelativePercent(value: number) {
        this.relativeHorizontalPosition = value;
        this.isRelativeHorizontalPosition = true;
    }
    /**
     * Gets or sets the vertical position as a percentage of its reference (`wp14:pctPosVOffset`). Alias of
     * {@link relativeVerticalPosition}.
     *
     * @default 0
     * @private
     */
    get verticalRelativePercent(): number {
        return this.relativeVerticalPosition;
    }
    set verticalRelativePercent(value: number) {
        this.relativeVerticalPosition = value;
        this.isRelativeVerticalPosition = true;
    }
    /**
     * Gets or sets the X origin, in points, of the child coordinate space (`a:chOff/@x`). Matches .NET
     * `GroupShape.X`; reads as 0 when absent.
     *
     * @throws RangeError when the value is not a finite number.
     * @public
     */
    get x(): number {
        return this.readXfrmValue('chOff', 'x');
    }
    set x(value: number) {
        this.writeXfrmValue('chOff', 'x', value);
    }
    /**
     * Gets or sets the Y origin, in points, of the child coordinate space (`a:chOff/@y`). Matches .NET
     * `GroupShape.Y`; reads as 0 when absent.
     *
     * @throws RangeError when the value is not a finite number.
     * @public
     */
    get y(): number {
        return this.readXfrmValue('chOff', 'y');
    }
    set y(value: number) {
        this.writeXfrmValue('chOff', 'y', value);
    }
    /**
     * Gets or sets the width, in points, of the child coordinate space (`a:chExt/@cx`). Matches .NET
     * `GroupShape.ExtentXValue`; reads as 0 when absent.
     *
     * @throws RangeError when the value is not a finite number.
     * @public
     */
    get extentXValue(): number {
        return this.readXfrmValue('chExt', 'x');
    }
    set extentXValue(value: number) {
        this.writeXfrmValue('chExt', 'x', value);
    }
    /**
     * Gets or sets the height, in points, of the child coordinate space (`a:chExt/@cy`). Matches .NET
     * `GroupShape.ExtentYValue`; reads as 0 when absent.
     *
     * @throws RangeError when the value is not a finite number.
     * @public
     */
    get extentYValue(): number {
        return this.readXfrmValue('chExt', 'y');
    }
    set extentYValue(value: number) {
        this.writeXfrmValue('chExt', 'y', value);
    }
    /**
     * Gets or sets the X position, in points, of a nested group inside its parent group (`a:off/@x`). Matches .NET
     * `ChildGroupShape.OffsetXValue`; reads as 0 when absent.
     *
     * @throws RangeError when the value is not a finite number.
     * @public
     */
    get offsetXValue(): number {
        return this.readXfrmValue('off', 'x');
    }
    set offsetXValue(value: number) {
        this.writeXfrmValue('off', 'x', value);
    }
    /**
     * Gets or sets the Y position, in points, of a nested group inside its parent group (`a:off/@y`). Matches .NET
     * `ChildGroupShape.OffsetYValue`; reads as 0 when absent.
     *
     * @throws RangeError when the value is not a finite number.
     * @public
     */
    get offsetYValue(): number {
        return this.readXfrmValue('off', 'y');
    }
    set offsetYValue(value: number) {
        this.writeXfrmValue('off', 'y', value);
    }
    /**
     * Gets the child shapes of the group shape, in document order. Matches .NET `GroupShape.ChildShapes`
     * (`ChildShapeCollection`): items are read by index, counted with `count`, and added, removed or cleared
     * through the collection. Items that were parsed as pictures or graphic frames are preserved on save
     * but are not part of the collection.
     *
     * @public
     */
    get childShapes(): ChildShapeCollection {
        return this.buildChildShapeCollection();
    }
    /**
     * Nested child items (collection surface).
     *
     * @public
     */
    get childItems(): ReadonlyArray<GroupChild> {
        return this.children();
    }
    /**
     * Nested DrawingML children under this group or canvas.
     *
     * @returns {ReadonlyArray<DrawingShape>} The result.
     * @private
     */
    children(): ReadonlyArray<GroupChild> {
        return super.children();
    }
    // Live view over the children: the mutators go through the group and refresh the view in place.
    private buildChildShapeCollection(): ChildShapeCollection {
        const view: GroupChild[] = [...this.children()];
        const refresh: () => void = (): void => {
            view.length = 0;
            for (const child of this.children()) {
                view.push(child);
            }
        };
        Object.defineProperty(view, 'count', { get: (): number => view.length, enumerable: false });
        Object.defineProperty(view, 'add', {
            value: (childShape: GroupChild): void => { this.add(childShape); refresh(); }, enumerable: false
        });
        Object.defineProperty(view, 'remove', {
            value: (childShape: GroupChild): void => { this.removeChild(childShape); refresh(); }, enumerable: false
        });
        Object.defineProperty(view, 'removeAt', {
            value: (index: number): void => { this.removeChildAt(index); refresh(); }, enumerable: false
        });
        Object.defineProperty(view, 'clear', {
            value: (): void => { this.clearChildren(); refresh(); }, enumerable: false
        });
        return view as unknown as ChildShapeCollection;
    }
    /**
     * Removes the child at the index (.NET `ChildShapeCollection.RemoveAt`).
     *
     * @param {number} index - The zero-based index of the child shape to remove.
     * @returns {void} Nothing.
     * @throws RangeError when the index is out of range.
     * @private
     */
    removeChildAt(index: number): void {
        this.ensureChildrenModeled();
        if (!Number.isInteger(index) || index < 0 || index >= this.childrenValue.length) {
            throw new RangeError(`Index "${String(index)}" is out of the child shape range`);
        }
        const removed: GroupChild = this.childrenValue.splice(index, 1)[0];
        removed.parentGroup = undefined;
        this.childrenChanged();
    }
    /**
     * Removes the child from the group (.NET `ChildShapeCollection.Remove`); nothing happens when it is not a child.
     *
     * @param {GroupChild} childShape - The child shape.
     * @returns {void} Nothing.
     * @private
     */
    removeChild(childShape: GroupChild): void {
        this.ensureChildrenModeled();
        const index: number = this.childrenValue.indexOf(childShape);
        if (index >= 0) {
            this.removeChildAt(index);
        }
    }
    /**
     * Removes all the children (.NET `ChildShapeCollection.Clear`).
     *
     * @returns {void} Nothing.
     * @private
     */
    clearChildren(): void {
        this.ensureChildrenModeled();
        while (this.childrenValue.length > 0) {
            this.removeChildAt(this.childrenValue.length - 1);
        }
    }
    // The children list changed: preserved children no longer match the residual.
    private childrenChanged(): void {
        this.childrenModeled = true;
        this.childrenCache = undefined;
        this.childrenStructureChanged = true;
        this.notifyParentOfChildDirty();
    }
    /**
     * Adds the specified shape (shape, group shape) to the group shape. Matches .NET `GroupShape.Add`: an inline
     * item is rejected, a top-level item is converted into a child of the group (and removed from its paragraph),
     * and the group bounds and the child offsets are recalculated.
     *
     * @param {GroupChild|Object} paragraphItem - Specifies the paragraph item (shape, text box, group or picture).
     * @returns {void} Nothing.
     * @throws DocxError `content/invalid-shape` when the item is inline, is not a shape, or is the group itself.
     * @public
     */
    add(paragraphItem: GroupChild | { readonly type?: string; readonly value?: unknown }): void {
        let child: DrawingShape | undefined;
        if (isChartChild(paragraphItem)) {
            this.addChart(paragraphItem);
            return;
        }
        if (paragraphItem instanceof FeatureRunParagraphItem && isChartChild(paragraphItem.value)) {
            this.addChart(paragraphItem.value);
            return;
        }
        if (paragraphItem instanceof Picture) {
            this.addPicture(paragraphItem);
            return;
        }
        if (paragraphItem instanceof FeatureRunParagraphItem && paragraphItem.value instanceof Picture) {
            this.addPicture(paragraphItem.value);
            return;
        }
        if (paragraphItem instanceof DrawingShape) {
            child = paragraphItem;
        } else if (paragraphItem instanceof FeatureRunParagraphItem &&
            paragraphItem.value instanceof DrawingShape) {
            child = paragraphItem.value;
        }
        if (child === undefined) {
            throw new DocxError('content/invalid-shape', 'GroupShape.add requires a drawing shape paragraph item');
        }
        if (child === this) {
            throw new DocxError('content/invalid-shape', 'GroupShape cannot add itself');
        }
        for (let ancestor: DrawingShape | undefined = this.parentGroup; ancestor !== undefined; ancestor = ancestor.parentGroup) {
            if (ancestor === child) {
                throw new DocxError('content/invalid-shape', 'GroupShape cannot add one of its ancestors');
            }
        }
        this.ensureChildrenModeled();
        let nested: DrawingShape = child;
        if (child.isNestedChild()) {
            // A child of another group moves over as it is (.NET `EntityType.ChildShape` / `ChildGroupShape`).
            if (child.parentGroup !== undefined) {
                (child.parentGroup as GroupShape).removeChild(child);
            }
        } else {
            if (child.encoding() === 'vml') {
                throw new DocxError('content/invalid-shape', 'Cannot add a VML shape to a group shape');
            }
            if (child.readWrapStyle() === TextWrappingStyle.Inline) {
                throw new DocxError('content/invalid-shape', 'Inline objects cannot be grouped');
            }
            const isGroup: boolean = child instanceof GroupShape;
            const host: OpenXmlElement = child.toOpenXml();
            const docPrId: number = child.shapeID > 0 ? child.shapeID : this.allocateNestedDocPrId();
            const identity: { id: number; name: string | undefined; title: string | undefined; description: string | undefined; } = {
                id: docPrId, name: child.name, title: child.title, description: child.alternativeText
            };
            const element: OpenXmlElement | undefined = isGroup
                ? nestedGroupFromTopLevel(host, identity)
                : nestedShapeFromTopLevel(host, identity);
            if (element === undefined) {
                throw new DocxError('content/invalid-shape', 'Cannot add this object to a group shape');
            }
            // A position assigned through groupLeft / groupTop before the child joined the group wins.
            const modeledOffset: { x: number | undefined; y: number | undefined; } = child.modeledGroupOffset();
            const fallbackX: number = child.horizontalPosition !== undefined ? child.horizontalPosition : 0;
            const fallbackY: number = child.verticalPosition !== undefined ? child.verticalPosition : 0;
            const x: number = modeledOffset.x !== undefined ? modeledOffset.x : fallbackX;
            const y: number = modeledOffset.y !== undefined ? modeledOffset.y : fallbackY;
            nested = createDrawingShape('drawingml', element);
            if (isGroup) {
                (nested as GroupShape).offsetXValue = x;
                (nested as GroupShape).offsetYValue = y;
            } else {
                nested.x = x;
                nested.y = y;
            }
            nested.groupAbsolutePosition = { x, y };
            const para: Paragraph = child.getAnchoringParagraph();
            if (para !== undefined) {
                para.removeFeatureRunItem(child);
            }
        }
        nested.parentGroup = this;
        this.childrenValue.push(nested);
        this.childrenChanged();
        this.updatePositionForGroupShapeAndChildShape();
    }
    /**
     * Adds the shapes, pictures and charts to the group, in order. TypeScript convenience over {@link GroupShape.add}
     * (.NET has no batch overload): every item is added exactly as `add` does, and the first item that cannot be
     * grouped stops the call with the error of `add`.
     *
     * @param {ReadonlyArray<GroupChild>} children - The shapes, pictures and charts to add.
     * @returns {void} Nothing.
     * @throws DocxError the error of {@link GroupShape.add} for the first item that cannot be grouped.
     * @public
     */
    addRange(children: ReadonlyArray<GroupChild>): void {
        for (const child of children.slice()) {
            this.add(child);
        }
    }
    // A chart joins the group as it is (its instance and chart part stay), as a graphic frame at its group position.
    private addChart(chart: DrawingShape & ChartGroupChild): void {
        if (this.encoding() === 'vml') {
            throw new DocxError('content/invalid-shape', 'Cannot add a chart to a VML group shape');
        }
        if (chart.parentGroup === this) {
            throw new DocxError('content/invalid-shape', 'The chart is already a child of this group shape');
        }
        if (chart.parentGroup === undefined && chart.readWrapStyle() === TextWrappingStyle.Inline) {
            throw new DocxError('content/invalid-shape', 'Inline objects cannot be grouped');
        }
        this.ensureChildrenModeled();
        if (chart.parentGroup !== undefined) {
            (chart.parentGroup as GroupShape).removeChild(chart);
        }
        const para: Paragraph = chart.getAnchoringParagraph();
        if (para !== undefined) {
            try {
                para.removeFeatureRunItem(chart);
            } catch (e) {
                // The chart is not in the paragraph of the group.
            }
        }
        const pageX: number = chart.horizontalPosition !== undefined ? chart.horizontalPosition : 0;
        const pageY: number = chart.verticalPosition !== undefined ? chart.verticalPosition : 0;
        const x: number = chart.groupLeft !== 0 ? chart.groupLeft : pageX;
        const y: number = chart.groupTop !== 0 ? chart.groupTop : pageY;
        chart.groupLeft = x;
        chart.groupTop = y;
        chart.groupAbsolutePosition = { x, y };
        chart.parentGroup = this;
        this.childrenValue.push(chart);
        this.childrenChanged();
        this.updatePositionForGroupShapeAndChildShape();
    }
    // A picture joins the group as it is (its instance and image reference stay), at its group position.
    private addPicture(picture: Picture): void {
        if (this.encoding() === 'vml') {
            throw new DocxError('content/invalid-shape', 'Cannot add a picture to a VML group shape');
        }
        this.ensureChildrenModeled();
        if (this.childrenValue.indexOf(picture) >= 0) {
            throw new DocxError('content/invalid-shape', 'The picture is already a child of this group shape');
        }
        if (picture.parentGroup !== undefined) {
            (picture.parentGroup as GroupShape).removeChild(picture);
        }
        const para: Paragraph = this.getAnchoringParagraph();
        if (para !== undefined) {
            try {
                para.removeFeatureRunItem(picture);
            } catch (e) {
                // The picture is not in the paragraph of the group.
            }
        }
        const pageX: number = picture.horizontalPosition !== undefined ? picture.horizontalPosition : 0;
        const pageY: number = picture.verticalPosition !== undefined ? picture.verticalPosition : 0;
        const x: number = picture.groupLeft !== 0 ? picture.groupLeft : pageX;
        const y: number = picture.groupTop !== 0 ? picture.groupTop : pageY;
        picture.groupLeft = x;
        picture.groupTop = y;
        picture.groupAbsolutePosition = { x, y };
        picture.parentGroup = this;
        this.childrenValue.push(picture);
        this.childrenChanged();
        this.updatePositionForGroupShapeAndChildShape();
    }
    // The position of the child against the page-side origin of the group (.NET `ChildShape.HorizontalPosition`).
    private childAbsolutePosition(child: GroupChild, groupX: number, groupY: number): { x: number; y: number; } {
        if (child.groupAbsolutePosition !== undefined) {
            return child.groupAbsolutePosition;
        }
        const width: number = this.width !== undefined ? this.width : 0;
        const height: number = this.height !== undefined ? this.height : 0;
        const scaleX: number = this.extentXValue !== 0 ? width / this.extentXValue : 1;
        const scaleY: number = this.extentYValue !== 0 ? height / this.extentYValue : 1;
        const offX: number = childOffset(child).x;
        const offY: number = childOffset(child).y;
        return { x: groupX + (offX - this.x) * scaleX, y: groupY + (offY - this.y) * scaleY };
    }
    /**
     * Updates the group bounds from the children and the children offsets from the group (.NET
     * `GroupShape.UpdatePositionForGroupShapeAndChildShape` / `CalculateGroupShapeBounds`).
     *
     * @returns {void} Nothing.
     * @private
     */
    updatePositionForGroupShapeAndChildShape(): void {
        const kids: ReadonlyArray<GroupChild> = this.children();
        const groupX: number = this.horizontalPosition !== undefined ? this.horizontalPosition : 0;
        const groupY: number = this.verticalPosition !== undefined ? this.verticalPosition : 0;
        const positions: Array<{ x: number; y: number; }> = kids.map((c: GroupChild) => this.childAbsolutePosition(c, groupX, groupY));
        let minX: number = 0;
        let minY: number = 0;
        let maxRight: number = 0;
        let maxBottom: number = 0;
        kids.forEach((c: GroupChild, i: number) => {
            // eslint-disable-next-line security/detect-object-injection -- integer index of the forEach callback
            const p: { x: number; y: number; } = positions[i];
            const right: number = p.x + (c.width !== undefined ? c.width : 0);
            const bottom: number = p.y + (c.height !== undefined ? c.height : 0);
            if (i === 0 || p.x < minX) {
                minX = p.x;
            }
            if (i === 0 || p.y < minY) {
                minY = p.y;
            }
            if (i === 0 || right > maxRight) {
                maxRight = right;
            }
            if (i === 0 || bottom > maxBottom) {
                maxBottom = bottom;
            }
        });
        this.horizontalPosition = minX;
        this.verticalPosition = minY;
        this.width = maxRight - minX;
        this.height = maxBottom - minY;
        this.extentXValue = maxRight - minX;
        this.extentYValue = maxBottom - minY;
        kids.forEach((c: GroupChild, i: number) => {
            // eslint-disable-next-line security/detect-object-injection -- integer index of the forEach callback
            const p: { x: number; y: number; } = positions[i];
            c.groupAbsolutePosition = { x: p.x, y: p.y };
            setChildOffset(c, p.x - minX, p.y - minY);
        });
    }
    /**
     * Ungroups the child shapes of the group shape: each child becomes a top-level shape positioned from the group
     * transform, inserted into the paragraph at the index of the group, and the group is removed. Matches .NET
     * `GroupShape.Ungroup`. A group that is not in a paragraph only returns the converted shapes.
     *
     * @returns {ReadonlyArray<GroupChild>} Returns the ungrouped shapes and pictures, in their original order.
     * @throws DocxError `content/invalid-shape` when the group holds graphic frames (charts and other
     *   frames), which have no typed child model yet.
     * @public
     */
    unGroup(): ReadonlyArray<GroupChild> {
        const kids: ReadonlyArray<GroupChild> = this.children();
        if (this.hasForeignChildren()) {
            throw new DocxError('content/invalid-shape', 'Ungroup is not supported for a group that contains pictures or graphic frames');
        }
        const groupX: number = this.horizontalPosition !== undefined ? this.horizontalPosition : 0;
        const groupY: number = this.verticalPosition !== undefined ? this.verticalPosition : 0;
        const width: number = this.width !== undefined ? this.width : 0;
        const height: number = this.height !== undefined ? this.height : 0;
        // .NET divides by the extent as is; a zero extent has no scale, so it is taken as 1 here.
        const scaleX: number = this.extentXValue !== 0 ? width / this.extentXValue : 1;
        const scaleY: number = this.extentYValue !== 0 ? height / this.extentYValue : 1;
        const ungrouped: GroupChild[] = [];
        for (const child of kids) {
            if (isChartChild(child)) {
                const posX: number = scaleX * child.groupLeft - scaleX * this.x + groupX;
                const posY: number = scaleY * child.groupTop - scaleY * this.y + groupY;
                ungrouped.push(this.convertChartToTopLevel(child, posX, posY, scaleX, scaleY));
                continue;
            }
            if (child instanceof Picture) {
                const posX: number = scaleX * child.groupLeft - scaleX * this.x + groupX;
                const posY: number = scaleY * child.groupTop - scaleY * this.y + groupY;
                ungrouped.push(this.convertPictureToTopLevel(child, posX, posY, scaleX, scaleY));
                continue;
            }
            // .NET reads `ChildShape.X` / `Y` for every child, a nested group included (its child-space origin).
            const posX: number = scaleX * child.x - scaleX * this.x + groupX;
            const posY: number = scaleY * child.y - scaleY * this.y + groupY;
            ungrouped.push(this.convertChildToTopLevel(child, posX, posY, scaleX, scaleY));
        }
        const para: Paragraph = this.getAnchoringParagraph();
        if (para !== undefined) {
            let at: number = para.items.toArray().findIndex((item: ParagraphItem) =>
                item === (this as unknown) || (item as { value?: unknown }).value === this);
            para.removeFeatureRunItem(this);
            at = at < 0 ? para.items.toArray().length : at;
            for (const item of ungrouped) {
                para.items.insert(at, item);
                at += 1;
            }
        }
        return ungrouped;
    }
    // A chart child becomes an anchored, wrap-none chart of the paragraph at its place in the page.
    private convertChartToTopLevel(
        chart: DrawingShape & ChartGroupChild, posX: number, posY: number, scaleX: number, scaleY: number
    ): DrawingShape {
        chart.parentGroup = undefined;
        chart.groupAbsolutePosition = undefined;
        chart.width = (chart.width !== undefined ? chart.width : 0) * scaleX;
        chart.height = (chart.height !== undefined ? chart.height : 0) * scaleY;
        chart.wrapFormat.textWrappingStyle = TextWrappingStyle.None;
        chart.horizontalOrigin = this.horizontalOrigin;
        chart.verticalOrigin = this.verticalOrigin;
        chart.horizontalPosition = posX;
        chart.verticalPosition = posY;
        return chart;
    }
    // A picture child becomes an anchored, wrap-none picture of the paragraph at its place in the page.
    private convertPictureToTopLevel(picture: Picture, posX: number, posY: number, scaleX: number, scaleY: number): Picture {
        picture.parentGroup = undefined;
        picture.groupAbsolutePosition = undefined;
        picture.width = picture.width * scaleX;
        picture.height = picture.height * scaleY;
        picture.placement = PicturePlacement.Anchored;
        picture.textWrappingStyle = TextWrappingStyle.None;
        picture.horizontalOrigin = this.horizontalOrigin;
        picture.verticalOrigin = this.verticalOrigin;
        picture.horizontalPosition = posX;
        picture.verticalPosition = posY;
        return picture;
    }
    private hasForeignChildren(): boolean {
        return this.encoding() !== 'vml' && this.foreignChildCount() > 0;
    }
    // .NET `ConvertChildShapeToShape` / `ConvertChildGroupShapeToGroupShape`.
    private convertChildToTopLevel(child: DrawingShape, posX: number, posY: number, scaleX: number, scaleY: number): DrawingShape {
        const widthPt: number = (child.width !== undefined ? child.width : 0) * scaleX;
        const heightPt: number = (child.height !== undefined ? child.height : 0) * scaleY;
        const nestedEl: OpenXmlElement = child.toOpenXml();
        const docPrId: number = child.shapeID > 0 ? child.shapeID : this.allocateNestedDocPrId();
        const widthEmu: Emus = pointToEmus(widthPt > 0 ? widthPt : 1);
        const heightEmu: Emus = pointToEmus(heightPt > 0 ? heightPt : 1);
        const name: string = child.name !== undefined ? child.name : (child instanceof GroupShape ? 'Group' : 'Shape');
        // .NET `(int)childShape.Rotation`.
        const rotation: number = Math.trunc(child.rotation);
        const horizontalPositionEmu: Emus = pointToCoordinateEmus(posX);
        const verticalPositionEmu: Emus = pointToCoordinateEmus(posY);
        if (child instanceof GroupShape) {
            const groupHost: OpenXmlElement = encodeAuthoredGroup(encodeGroupInput({
                placement: 'anchor',
                widthEmu,
                heightEmu,
                docPrId,
                name,
                title: child.title,
                description: child.alternativeText,
                rotation,
                flipHorizontal: child.flipHorizontal,
                flipVertical: child.flipVertical,
                lockAspectRatio: child.lockAspectRatio,
                wrapping: TextWrappingStyle.None,
                behindDocument: false,
                horizontalOrigin: this.horizontalOrigin,
                verticalOrigin: this.verticalOrigin,
                horizontalPositionEmu,
                verticalPositionEmu,
                horizontalModeled: true,
                verticalModeled: true,
                allowOverlap: true,
                layoutDirty: true,
                children: child.nestedChildElementsInOrder()
            }));
            const group: GroupShape = createDrawingShape('drawingml', groupHost) as GroupShape;
            group.x = child.x;
            group.y = child.y;
            group.extentXValue = child.extentXValue;
            group.extentYValue = child.extentYValue;
            return group;
        }
        const geometry: string = child.presetGeometryToken !== undefined ? child.presetGeometryToken : 'rect';
        const shapeHost: OpenXmlElement = encodeAuthoredDrawingShape(encodeDrawingShapeInput({
            placement: 'anchor',
            widthEmu,
            heightEmu,
            presetGeometry: geometry,
            docPrId,
            name,
            title: child.title,
            description: child.alternativeText,
            rotation,
            flipHorizontal: child.flipHorizontal,
            flipVertical: child.flipVertical,
            lockAspectRatio: child.lockAspectRatio,
            wrapping: TextWrappingStyle.None,
            behindDocument: false,
            horizontalOrigin: this.horizontalOrigin,
            verticalOrigin: this.verticalOrigin,
            horizontalPositionEmu,
            verticalPositionEmu,
            horizontalModeled: true,
            verticalModeled: true,
            allowOverlap: true,
            preservedHost: nestedEl,
            layoutDirty: true
        }));
        return createDrawingShape('drawingml', shapeHost);
    }
    /**
     * Append a nested preset-geometry {@link Shape} under this group.
     *
     * @param {AutoShapeType} autoShapeType - Specifies the auto shape type.
     * @param {number} width - Specifies the width.
     * @param {number} height - Specifies the height.
     * @returns {Shape} Returns the result.
     * @public
     */
    appendShape(autoShapeType: AutoShapeType, width: number, height: number): Shape {
        return super.appendShape(autoShapeType, width, height);
    }
    /**
     *  @private
     *
     * @param {ShapeFill | undefined} _value - The  value.
     * @returns {void} Nothing is returned.
     */
    writeShapeFillState(_value: ShapeFill | undefined): void {
        throw new DocxError('content/invalid-shape', 'Fill is not supported on GroupShape');
    }
    /**
     *  @private
     *
     * @param {ShapeLine | undefined} _value - The  value.
     * @returns {void} Nothing is returned.
     */
    writeShapeLineState(_value: ShapeLine | undefined): void {
        throw new DocxError('content/invalid-shape', 'Line is not supported on GroupShape');
    }
    /**
     *  @private
     *
     * @param {TextDirection | undefined} _value - The  value.
     * @returns {void} Nothing is returned.
     */
    writeTextFrameDirection(_value: TextDirection | undefined): void {
        throw new DocxError('content/invalid-shape', 'Text frame is not supported on GroupShape');
    }
    /**
     *  @private
     *
     * @param {TextVerticalAlignment | undefined} _value - The  value.
     * @returns {void} Nothing is returned.
     */
    writeTextFrameVerticalAlignment(_value: TextVerticalAlignment | undefined): void {
        throw new DocxError('content/invalid-shape', 'Text frame is not supported on GroupShape');
    }
    /**
     * A group never has a text body of its own, even when a nested child is a text box.
     *
     * @returns {boolean} Always false.
     * @private
     */
    isTextBox(): boolean {
        return false;
    }
    /**
     *  @private
     *
     * @returns {void} Nothing is returned.
     */
    ensureTextBodyAccessible(): void {
        throw new DocxError('content/invalid-shape', 'Text body is not supported on GroupShape');
    }
}

/**
 * Turns a public `WordDocument` constructor argument into the init of a new drawing; encodings and inits pass
 * through unchanged.
 *
 * @param {DrawingEncoding | DrawingShapeInit | WordDocument} argument - The constructor argument.
 * @param {string} kind - The kind of drawing to create for a document.
 * @returns {DrawingEncoding | DrawingShapeInit} The encoding or init for the base constructor.
 * @private
 */
function resolveConstructorArgument(
    argument: DrawingEncoding | DrawingShapeInit | WordDocument, kind: 'shape' | 'textBox' | 'group'
): DrawingEncoding | DrawingShapeInit {
    if (typeof argument === 'string') {
        return argument;
    }
    if (isDocumentArgument(argument)) {
        return createInitForDocument(requireDocument(argument), kind);
    }
    return requireDocument(argument) as unknown as DrawingShapeInit;
}
/**
 * Construct {@link Shape} or {@link GroupShape} from a residual host element.
 * Nested `wps:wsp` / `wpg:grpSp` residuals and top-level dual-AC trees are
 * classified by residual localName / Choice URI.
 *
 * @param {DrawingEncoding} encoding - The encoding.
 * @param {OpenXmlElement} element - The element.
 * @returns {DrawingShape} The result.
 * @private
 */
export function createDrawingShape(encoding: DrawingEncoding, element: OpenXmlElement): DrawingShape {
    let ts331: any;
    if (encoding === 'vml') {
        return detectVmlVariant(element) === DrawingVariant.Group ? new GroupShape(encoding, element) : new Shape(encoding, element);
    }
    if (isNestedDrawingResidual(element)) {
        if (element.localName === 'grpSp') {
            return new GroupShape(encoding, element);
        }
        return findTxbxElement(element) !== undefined ? new TextBox(encoding, element) : new Shape(encoding, element);
    }
    const drawing: OpenXmlElement = ((ts331 = preferredDrawingElement(element)), ts331 != null ? ts331 : (isWml(element, 'drawing') ? element : undefined));
    if (drawing !== undefined) {
        const fromUri: string = detectDmlVariant(drawing);
        if (fromUri === 'group' || fromUri === 'canvas') {
            return new GroupShape(encoding, element);
        }
    }
    // Unknown / picture-declined / bare fragments still surface as Shape leaves so
    // residual pass-through and identity APIs remain available.
    return findTxbxElement(element) !== undefined ? new TextBox(encoding, element) : new Shape(encoding, element);
}
/**
 * Construct {@link Shape} or {@link GroupShape} from an authored / modeled init.
 * Modeled `children` (including `[]`) always yields {@link GroupShape}.
 *
 * @param {DrawingShapeInit} init - The init.
 * @returns {DrawingShape} The result.
 * @private
 */
export function createDrawingShapeFromInit(init: DrawingShapeInit): DrawingShape {
    let ts332: any;
    if (init.children !== undefined) {
        return new GroupShape(init);
    }
    if (init.encoding === 'vml') {
        return new Shape(init);
    }
    if (isNestedDrawingResidual(init.residual)) {
        if (init.residual.localName === 'grpSp') {
            return new GroupShape(init);
        }
        return findTxbxElement(init.residual) !== undefined ? new TextBox(init) : new Shape(init);
    }
    const drawing: OpenXmlElement = ((ts332 = preferredDrawingElement(init.residual)), ts332 != null ? ts332 : (isWml(init.residual, 'drawing') ? init.residual : undefined));
    if (drawing !== undefined) {
        const fromUri: string = detectDmlVariant(drawing);
        if (fromUri === 'group' || fromUri === 'canvas') {
            return new GroupShape(init);
        }
    }
    return findTxbxElement(init.residual) !== undefined ? new TextBox(init) : new Shape(init);
}
/**
 * Type guard for leaf {@link Shape} instances (not group/canvas hosts).
 *
 * @param {DrawingShape} value - The value.
 * @returns {*} The result.
 * @private
 */
export function isShape(value: DrawingShape): value is Shape {
    return value instanceof Shape;
}
/**
 * Type guard for {@link GroupShape} group/canvas hosts.
 *
 * @param {DrawingShape} value - The value.
 * @returns {*} The result.
 * @private
 */
export function isGroupShape(value: DrawingShape): value is GroupShape {
    return value instanceof GroupShape;
}
