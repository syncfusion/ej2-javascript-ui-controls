/**
 * Picture DrawingML host decode/encode helpers (`wp:inline` / `wp:anchor` + `pic:pic`).
 *
 * Schema cites (Transitional `dml-wordprocessingDrawing.xsd`):
 * - `CT_Inline`, `CT_Anchor`, `EG_WrapType`
 * - `CT_PosH` / `CT_PosV` (align XOR posOffset; relativeFrom required)
 * - `ST_RelFromH`, `ST_RelFromV`, `ST_AlignH`, `ST_AlignV`
 * DrawingML main: `a:xfrm` rot/flipH/flipV; `a:CT_NonVisualDrawingProps` name/descr/title
 * Locks: `a:graphicFrameLocks/@noChangeAspect`
 *
 * Anchor promotion defaults mirror ink host-codec minimal Word-like anchor
 * (distL/R 114300, relativeHeight 251658240, layoutInCell 1, allowOverlap 1,
 * positionH column posOffset 0, positionV paragraph posOffset 0, wrapNone).
 *
 * @packageDocumentation
 */
import { emuToPoint, pointToCoordinateEmus, emus, Emus, pointToEmus } from '../document/length';
import { isWml, wmlElement } from '../document/wml';
import { SVG_BLIP_EXTENSION_URI, SVG_NAMESPACE } from './image-sniff';
import { parseVmlBoolean, parseVmlColor } from '../drawing/vml-coordinates';
import { OpenXmlAttribute, OpenXmlChild, OpenXmlElement } from '../../core/xml/index';
import { HorizontalAlignment, HorizontalOrigin, PicturePlacement, TextWrappingStyle, TextWrappingType, isTextWrappingTypeWire, VerticalAlignment, VerticalOrigin, isHorizontalAlignment, isHorizontalOrigin, isTextWrappingStyle, isVerticalAlignment, isVerticalOrigin, HorizontalAlignment as HorizontalAlignmentType, HorizontalOrigin as HorizontalOriginType, PicturePlacement as PicturePlacementType, TextWrappingStyle as TextWrappingStyleType, VerticalAlignment as VerticalAlignmentType, VerticalOrigin as VerticalOriginType } from './layout-types';
const WP_NS: string = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
const A_NS: string = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const PIC_NS: string = 'http://schemas.openxmlformats.org/drawingml/2006/picture';
const R_NS: string = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
/** ST_Angle: 60000ths of a degree (ECMA-376 DrawingML). */
const ROTATION_UNITS_PER_DEGREE: number = 60000;
const PICTURE_GRAPHIC_DATA_URI: string = 'http://schemas.openxmlformats.org/drawingml/2006/picture';
/**
 * Picture crop in percent of the source image (`a:srcRect`, wire unit is thousandths of a percent).
 *
 * @private
 */
export interface PictureCrop {
    /** Percent cropped from the top edge. */
    top: number;
    /** Percent cropped from the bottom edge. */
    bottom: number;
    /** Percent cropped from the left edge. */
    left: number;
    /** Percent cropped from the right edge. */
    right: number;
}
/**
 * Anchor wrapping/placement properties that live on `wp:anchor` attributes,
 * `wrapSquare|wrapTight|wrapThrough/@wrapText` and `a:srcRect`.
 *
 * Defaults mirror the .NET WPicture field defaults (distance 0/0/9/9 pt, wrap both sides,
 * layoutInCell and allowOverlap true, behind-text false).
 *
 * @private
 */
export interface PictureLayoutProps {
    wrapText: TextWrappingType;
    distanceFromTop: number;
    distanceFromBottom: number;
    distanceFromLeft: number;
    distanceFromRight: number;
    behindDocument: boolean;
    allowOverlap: boolean;
    layoutInCell: boolean;
    zOrder: number;
    crop: PictureCrop;
}
/** Largest wrap distance (points) accepted by .NET `WPicture.DistanceFrom*`; larger or negative reads as 0. */
export const MAX_PICTURE_DISTANCE_PT: number = 1584;
/** Largest `wp:anchor/@relativeHeight` (xsd:unsignedInt). */
export const MAX_PICTURE_Z_ORDER: number = 4294967295;
/** Default `relativeHeight` written for new anchors. */
export const DEFAULT_PICTURE_Z_ORDER: number = 251658240;
/**
 * @returns {PictureLayoutProps} Fresh defaults.
 * @private
 */
export function defaultPictureLayoutProps(): PictureLayoutProps {
    return {
        wrapText: TextWrappingType.Both,
        distanceFromTop: 0,
        distanceFromBottom: 0,
        distanceFromLeft: 9,
        distanceFromRight: 9,
        behindDocument: false,
        allowOverlap: true,
        layoutInCell: true,
        zOrder: DEFAULT_PICTURE_Z_ORDER,
        crop: { top: 0, bottom: 0, left: 0, right: 0 }
    };
}
/**
 * @param {PictureLayoutProps} source - Source.
 * @returns {PictureLayoutProps} Deep copy.
 * @private
 */
export function clonePictureLayoutProps(source: PictureLayoutProps): PictureLayoutProps {
    return { ...source, crop: { ...source.crop } };
}
/**
 * Fill of a VML picture shape: no fill, or a solid colour as 6 lowercase hex digits.
 *
 * @private
 */
export type PictureShapeFill = { readonly kind: 'none' } | { readonly kind: 'solid'; readonly srgb: string };
/**
 * @private
 * Decoded picture host state. */
export interface PictureHostState {
    /** The picture was read from a supported VML `w:pict` (not from DrawingML with a VML fallback). */
    readonly vmlOrigin?: boolean | undefined;
    /** Fill of the VML picture shape (`filled`, `fillcolor`), when the markup describes one. */
    readonly vmlFill?: PictureShapeFill | undefined;
    readonly layoutProps: PictureLayoutProps;
    /** Relationship id of the linked image (`a:blip/@r:link`), when present. */
    readonly linkRelationshipId?: string | undefined;
    /** `wp:docPr/@hidden` is set (the picture is not visible). */
    readonly hidden?: boolean | undefined;
    readonly placement: PicturePlacementType;
    readonly wrapping: TextWrappingStyleType;
    readonly widthEmu: Emus;
    readonly heightEmu: Emus;
    readonly relationshipId: string;
    readonly name: string;
    readonly title: string | undefined;
    readonly description: string | undefined;
    readonly lockAspectRatio: boolean;
    readonly rotation: number;
    readonly flipHorizontal: boolean;
    readonly flipVertical: boolean;
    readonly horizontalOrigin: HorizontalOriginType | undefined;
    readonly verticalOrigin: VerticalOriginType | undefined;
    readonly horizontalPosition: number | undefined;
    readonly verticalPosition: number | undefined;
    readonly horizontalAlignment: HorizontalAlignmentType | undefined;
    readonly verticalAlignment: VerticalAlignmentType | undefined;
    readonly docPrId: number;
    /**
     * DrawingML picture hyperlink relationship id (`a:hlinkClick/@r:id` on
     * `wp:docPr` / `pic:cNvPr`), when present.
     */
    readonly hyperlinkRelationshipId: string | undefined;
    /** Relationship id of the SVG part (`asvg:svgBlip/@r:embed`), when present. */
    readonly svgRelationshipId?: string | undefined;
    /** Original drawing element for residual preservation on dirty rebuild. */
    readonly preservedHost: OpenXmlElement | undefined;
}
/**
 * Encode input for picture host serialization.
 *
 * @private
 */
export interface EncodePictureHostInput {
    readonly layoutProps: PictureLayoutProps;
    /** Relationship id of the linked image (`a:blip/@r:link`), when present. */
    readonly linkRelationshipId?: string | undefined;
    /** `wp:docPr/@hidden` is set (the picture is not visible). */
    readonly hidden?: boolean | undefined;
    readonly placement: PicturePlacementType;
    readonly wrapping: TextWrappingStyleType;
    readonly widthEmu: Emus;
    readonly heightEmu: Emus;
    readonly relationshipId: string;
    readonly name: string;
    readonly title: string | undefined;
    readonly description: string | undefined;
    readonly lockAspectRatio: boolean;
    readonly rotation: number;
    readonly flipHorizontal: boolean;
    readonly flipVertical: boolean;
    readonly horizontalOrigin: HorizontalOriginType;
    readonly verticalOrigin: VerticalOriginType;
    readonly horizontalPosition: number | undefined;
    readonly verticalPosition: number | undefined;
    readonly horizontalAlignment: HorizontalAlignmentType | undefined;
    readonly verticalAlignment: VerticalAlignmentType | undefined;
    readonly docPrId: number;
    readonly preservedHost: OpenXmlElement | undefined;
    /**
     * When true, rebuild position/wrap from modeled fields (user mutated layout).
     * When false and preservedHost has matching placement, reuse residual position/wrap.
     */
    readonly layoutDirty: boolean;
    /**
     * Optional external hyperlink relationship id emitted as
     * `a:hlinkClick/@r:id` under `wp:docPr` and `pic:cNvPr`.
     */
    readonly hyperlinkRelationshipId: string | undefined;
    /** Relationship id emitted as `asvg:svgBlip/@r:embed` inside the blip extension list. */
    readonly svgRelationshipId?: string | undefined;
}
function elementChildren(el: OpenXmlElement): ReadonlyArray<OpenXmlElement> {
    return el.children.filter((c: OpenXmlChild): c is OpenXmlElement => c.kind === 'element');
}
function isElement(el: OpenXmlElement, namespaceUri: string, localName: string): boolean {
    return el.namespaceUri === namespaceUri && el.localName === localName;
}
function findFirstElement(root: OpenXmlElement, namespaceUri: string, localName: string): OpenXmlElement | undefined {
    if (isElement(root, namespaceUri, localName)) {
        return root;
    }
    for (const child of elementChildren(root)) {
        const found: OpenXmlElement = findFirstElement(child, namespaceUri, localName);
        if (found !== undefined) {
            return found;
        }
    }
    return undefined;
}
function attributeValue(el: OpenXmlElement, namespaceUri: string, localName: string): string | undefined {
    let ts330: any;
    return (
        (ts330 = el.attributes.find((a: OpenXmlAttribute) => a.namespaceUri === namespaceUri && a.localName === localName)),
        ts330 == null ? undefined : ts330.value
    );
}
function textContent(el: OpenXmlElement): string {
    let out: string = '';
    for (const child of el.children) {
        if (child.kind === 'text') {
            out += child.value;
        }
    }
    return out;
}
function xmlElement(namespaceUri: string, prefix: string, localName: string, options?: {
    readonly attributes?: ReadonlyArray<OpenXmlAttribute>;
    readonly children?: ReadonlyArray<OpenXmlChild>;
    readonly namespaceDeclarations?: OpenXmlElement['namespaceDeclarations'];
}): OpenXmlElement {
    let ts331: any; let ts332: any; let ts333: any;
    return {
        kind: 'element',
        namespaceUri,
        localName,
        prefix,
        attributes: ((ts331 = options == null ? undefined : options.attributes), ts331 != null ? ts331 : []),
        namespaceDeclarations: ((ts332 = options == null ? undefined : options.namespaceDeclarations), ts332 != null ? ts332 : []),
        children: ((ts333 = options == null ? undefined : options.children), ts333 != null ? ts333 : [])
    };
}
function attr(localName: string, value: string, namespaceUri: string = '', prefix: string = ''): OpenXmlAttribute {
    return { namespaceUri, localName, prefix, value };
}
function blipEmbedAttribute(id: string): OpenXmlAttribute {
    return { namespaceUri: R_NS, localName: 'embed', prefix: 'r', value: id };
}
function extentAttributes(widthEmu: Emus, heightEmu: Emus): ReadonlyArray<OpenXmlAttribute> {
    return [attr('cx', String(widthEmu)), attr('cy', String(heightEmu))];
}
function parseOnOff(raw: string | undefined): boolean {
    return raw === '1' || raw === 'true';
}
function parseXfrm(picRoot: OpenXmlElement): {
    rotation: number;
    flipHorizontal: boolean;
    flipVertical: boolean;
} {
    const xfrm: OpenXmlElement = findFirstElement(picRoot, A_NS, 'xfrm');
    if (xfrm === undefined) {
        return { rotation: 0, flipHorizontal: false, flipVertical: false };
    }
    const rotRaw: string = attributeValue(xfrm, '', 'rot');
    const rotation: number = rotRaw !== undefined && /^-?\d+$/.test(rotRaw)
        ? Number.parseInt(rotRaw, 10) / ROTATION_UNITS_PER_DEGREE
        : 0;
    return {
        rotation,
        flipHorizontal: parseOnOff(attributeValue(xfrm, '', 'flipH')),
        flipVertical: parseOnOff(attributeValue(xfrm, '', 'flipV'))
    };
}
function parseHlinkClickRelId(parent: OpenXmlElement | undefined): string | undefined {
    if (parent === undefined) {
        return undefined;
    }
    for (const child of elementChildren(parent)) {
        if (isElement(child, A_NS, 'hlinkClick')) {
            const relId: string = attributeValue(child, R_NS, 'id');
            if (relId !== undefined && relId.length > 0) {
                return relId;
            }
        }
    }
    return undefined;
}
function parseDocPr(host: OpenXmlElement): {
    name: string;
    title: string | undefined;
    description: string | undefined;
    id: number;
    hidden: boolean;
    hyperlinkRelationshipId: string | undefined;
} {
    let ts334: any;
    const docPr: OpenXmlElement = findFirstElement(host, WP_NS, 'docPr');
    if (docPr === undefined) {
        return { name: 'Picture', title: undefined, description: undefined, id: 1, hidden: false, hyperlinkRelationshipId: undefined };
    }
    const hiddenRaw: string = attributeValue(docPr, '', 'hidden');
    const idRaw: string = attributeValue(docPr, '', 'id');
    const id: number = idRaw !== undefined && /^\d+$/.test(idRaw) ? Number.parseInt(idRaw, 10) : 1;
    return {
        name: ((ts334 = attributeValue(docPr, '', 'name')), ts334 != null ? ts334 : 'Picture'),
        title: attributeValue(docPr, '', 'title'),
        description: attributeValue(docPr, '', 'descr'),
        id,
        hidden: hiddenRaw === '1' || hiddenRaw === 'true' || hiddenRaw === 'on',
        hyperlinkRelationshipId: parseHlinkClickRelId(docPr)
    };
}
function parseLockAspect(host: OpenXmlElement): boolean {
    const locks: OpenXmlElement = findFirstElement(host, A_NS, 'graphicFrameLocks');
    if (locks === undefined) {
        return false;
    }
    return parseOnOff(attributeValue(locks, '', 'noChangeAspect'));
}
function parsePosOffset(parent: OpenXmlElement | undefined): number | undefined {
    if (parent === undefined) {
        return undefined;
    }
    const offset: OpenXmlElement = elementChildren(parent).find((c: OpenXmlElement) => isElement(c, WP_NS, 'posOffset'));
    if (offset === undefined) {
        return undefined;
    }
    const raw: string = textContent(offset).trim();
    if (!/^-?\d+$/.test(raw)) {
        return undefined;
    }
    return emuToPoint(Number.parseInt(raw, 10));
}
function parseAlignChild(parent: OpenXmlElement | undefined, axis: 'h' | 'v'): HorizontalAlignmentType | VerticalAlignmentType | undefined {
    if (parent === undefined) {
        return undefined;
    }
    const alignEl: OpenXmlElement = elementChildren(parent).find((c: OpenXmlElement) => isElement(c, WP_NS, 'align'));
    if (alignEl === undefined) {
        return undefined;
    }
    const raw: string = textContent(alignEl).trim();
    if (axis === 'h') {
        return isHorizontalAlignment(raw) ? raw : undefined;
    }
    return isVerticalAlignment(raw) ? raw : undefined;
}
// .NET DocxParser.GetPointValue for EMU text: emu / 12700 rounded to 2 decimals.
function parseDistancePoints(raw: string | undefined): number | undefined {
    if (raw === undefined || !/^-?\d+$/.test(raw.trim())) {
        return undefined;
    }
    const pt: number = Math.round(emuToPoint(Number.parseInt(raw.trim(), 10)) * 100) / 100;
    // WPicture.DistanceFrom* getters read 0 for <0 or >1584.
    return pt < 0 || pt > MAX_PICTURE_DISTANCE_PT ? 0 : pt;
}
function parseAnchorLayout(anchor: OpenXmlElement | undefined, host: OpenXmlElement): PictureLayoutProps {
    const props: PictureLayoutProps = defaultPictureLayoutProps();
    if (anchor !== undefined && anchor.attributes.length > 0) {
        props.behindDocument = parseOnOff(attributeValue(anchor, '', 'behindDoc'));
        props.layoutInCell = parseOnOff(attributeValue(anchor, '', 'layoutInCell'));
        const zRaw: string | undefined = attributeValue(anchor, '', 'relativeHeight');
        props.zOrder = zRaw !== undefined && /^\d+$/.test(zRaw.trim()) && Number(zRaw) <= MAX_PICTURE_Z_ORDER
            ? Number.parseInt(zRaw.trim(), 10)
            : 0;
        const t: number | undefined = parseDistancePoints(attributeValue(anchor, '', 'distT'));
        const b: number | undefined = parseDistancePoints(attributeValue(anchor, '', 'distB'));
        const l: number | undefined = parseDistancePoints(attributeValue(anchor, '', 'distL'));
        const r: number | undefined = parseDistancePoints(attributeValue(anchor, '', 'distR'));
        if (t !== undefined) { props.distanceFromTop = t; }
        if (b !== undefined) { props.distanceFromBottom = b; }
        if (l !== undefined) { props.distanceFromLeft = l; }
        if (r !== undefined) { props.distanceFromRight = r; }
        const overlap: string | undefined = attributeValue(anchor, '', 'allowOverlap');
        if (overlap !== undefined && overlap.length > 0) {
            props.allowOverlap = parseOnOff(overlap);
        }
    }
    if (anchor !== undefined) {
        const wrapEl: OpenXmlElement | undefined = ['wrapSquare', 'wrapTight', 'wrapThrough']
            .map((n: string) => findFirstElement(host, WP_NS, n))
            .find((e: OpenXmlElement | undefined) => e !== undefined);
        const wt: string | undefined = wrapEl !== undefined ? attributeValue(wrapEl, '', 'wrapText') : undefined;
        // Unrecognized wrapText values keep the default (.NET switch default: break).
        if (wt !== undefined && isTextWrappingTypeWire(wt)) {
            props.wrapText = wt as TextWrappingType;
        }
    }
    return props;
}
function parseCrop(pic: OpenXmlElement): PictureCrop {
    const crop: PictureCrop = { top: 0, bottom: 0, left: 0, right: 0 };
    const blipFill: OpenXmlElement | undefined = elementChildren(pic).find((c: OpenXmlElement) => isElement(c, PIC_NS, 'blipFill'));
    const src: OpenXmlElement | undefined = blipFill !== undefined
        ? elementChildren(blipFill).find((c: OpenXmlElement) => isElement(c, A_NS, 'srcRect'))
        : undefined;
    if (src === undefined) {
        return crop;
    }
    const read: (name: string) => number = (name: string): number => {
        const raw: string | undefined = attributeValue(src, '', name);
        // .NET float.TryParse(NumberStyles.Number): invalid values are skipped.
        return raw !== undefined && /^-?\d*\.?\d+$/.test(raw.trim()) ? Number(raw.trim()) / 1000 : 0;
    };
    crop.top = read('t');
    crop.bottom = read('b');
    crop.left = read('l');
    crop.right = read('r');
    return crop;
}
function parseWrapping(host: OpenXmlElement, placement: PicturePlacementType): TextWrappingStyleType {
    if (placement === PicturePlacement.Inline) {
        return TextWrappingStyle.Inline;
    }
    if (findFirstElement(host, WP_NS, 'wrapNone') !== undefined) {
        return TextWrappingStyle.None;
    }
    if (findFirstElement(host, WP_NS, 'wrapSquare') !== undefined) {
        return TextWrappingStyle.Square;
    }
    if (findFirstElement(host, WP_NS, 'wrapTight') !== undefined) {
        return TextWrappingStyle.Tight;
    }
    if (findFirstElement(host, WP_NS, 'wrapThrough') !== undefined) {
        return TextWrappingStyle.Through;
    }
    if (findFirstElement(host, WP_NS, 'wrapTopAndBottom') !== undefined) {
        return TextWrappingStyle.TopAndBottom;
    }
    return TextWrappingStyle.None;
}
/**
 * Decode a picture `w:drawing` (inline or anchor with `a:blip` embed).
 *
 * @param {OpenXmlElement} drawing - The drawing.
 * @returns {PictureHostState | undefined} The result.
 * @private
 */
export function decodePictureHost(drawing: OpenXmlElement): PictureHostState | undefined {
    let ts335: any;
    if (!isWml(drawing, 'drawing')) {
        return undefined;
    }
    // The outermost graphic decides: a group or shape that merely contains a picture (or a picture fill) is not
    // a picture itself.
    const outerGraphicData: OpenXmlElement = findFirstElement(drawing, A_NS, 'graphicData');
    const outerUri: string = outerGraphicData === undefined ? undefined : attributeValue(outerGraphicData, '', 'uri');
    if (outerUri !== undefined && outerUri !== PIC_NS) {
        return undefined;
    }
    const blip: OpenXmlElement = findFirstElement(drawing, A_NS, 'blip');
    if (blip === undefined) {
        return undefined;
    }
    const embedRaw: string = attributeValue(blip, R_NS, 'embed');
    const linkRaw: string = attributeValue(blip, R_NS, 'link');
    const linkRelationshipId: string | undefined = linkRaw !== undefined && linkRaw.length > 0 ? linkRaw : undefined;
    // A link-only picture (external image, no embedded media) decodes with an empty embed id.
    const embed: string = embedRaw !== undefined && embedRaw.length > 0 ? embedRaw : '';
    if (embed.length === 0 && linkRelationshipId === undefined) {
        return undefined;
    }
    const inline: OpenXmlElement = findFirstElement(drawing, WP_NS, 'inline');
    const anchor: OpenXmlElement = findFirstElement(drawing, WP_NS, 'anchor');
    const host: OpenXmlElement = inline != null ? inline : anchor;
    if (host === undefined) {
        return undefined;
    }
    const placement: PicturePlacementType = inline !== undefined ? PicturePlacement.Inline : PicturePlacement.Anchored;
    const extent: OpenXmlElement = findFirstElement(host, WP_NS, 'extent');
    if (extent === undefined) {
        return undefined;
    }
    const cxRaw: string = attributeValue(extent, '', 'cx');
    const cyRaw: string = attributeValue(extent, '', 'cy');
    // cx/cy=0 is invalid for DrawingML extents; keep the drawing opaque for round-trip.
    if (
        cxRaw === undefined ||
        cyRaw === undefined ||
        !/^\d+$/.test(cxRaw) ||
        !/^\d+$/.test(cyRaw) ||
        cxRaw === '0' ||
        cyRaw === '0'
    ) {
        return undefined;
    }
    const positionH: OpenXmlElement = findFirstElement(host, WP_NS, 'positionH');
    const positionV: OpenXmlElement = findFirstElement(host, WP_NS, 'positionV');
    const hOriginRaw: string = positionH !== undefined ? attributeValue(positionH, '', 'relativeFrom') : undefined;
    const vOriginRaw: string = positionV !== undefined ? attributeValue(positionV, '', 'relativeFrom') : undefined;
    const pic: OpenXmlElement = ((ts335 = findFirstElement(drawing, PIC_NS, 'pic')), ts335 != null ? ts335 : drawing);
    const xfrm: { rotation: number; flipHorizontal: boolean; flipVertical: boolean; } = parseXfrm(pic);
    const docPr: ReturnType<typeof parseDocPr> = parseDocPr(host);
    const cNvPr: OpenXmlElement = findFirstElement(pic, PIC_NS, 'cNvPr');
    const hyperlinkRelationshipId: string = docPr.hyperlinkRelationshipId != null
        ? docPr.hyperlinkRelationshipId
        : parseHlinkClickRelId(cNvPr);
    return {
        layoutProps: { ...parseAnchorLayout(anchor, host), crop: parseCrop(pic) },
        placement,
        wrapping: parseWrapping(host, placement),
        widthEmu: emus(Number.parseInt(cxRaw, 10)),
        heightEmu: emus(Number.parseInt(cyRaw, 10)),
        relationshipId: embed,
        linkRelationshipId,
        name: docPr.name,
        title: docPr.title,
        description: docPr.description,
        lockAspectRatio: parseLockAspect(host),
        rotation: xfrm.rotation,
        flipHorizontal: xfrm.flipHorizontal,
        flipVertical: xfrm.flipVertical,
        horizontalOrigin: hOriginRaw !== undefined && isHorizontalOrigin(hOriginRaw) ? hOriginRaw : undefined,
        verticalOrigin: vOriginRaw !== undefined && isVerticalOrigin(vOriginRaw) ? vOriginRaw : undefined,
        horizontalPosition: parsePosOffset(positionH),
        verticalPosition: parsePosOffset(positionV),
        horizontalAlignment: parseAlignChild(positionH, 'h') as HorizontalAlignmentType | undefined,
        verticalAlignment: parseAlignChild(positionV, 'v') as VerticalAlignmentType | undefined,
        docPrId: docPr.id,
        hidden: docPr.hidden,
        hyperlinkRelationshipId,
        svgRelationshipId: parseSvgBlipEmbed(blip),
        preservedHost: drawing
    };
}
function parseSvgBlipEmbed(blip: OpenXmlElement): string | undefined {
    const svgBlip: OpenXmlElement = findFirstElement(blip, SVG_NAMESPACE, 'svgBlip');
    if (svgBlip === undefined) {
        return undefined;
    }
    const embed: string = attributeValue(svgBlip, R_NS, 'embed');
    return embed !== undefined && embed.length > 0 ? embed : undefined;
}
function buildBlip(input: EncodePictureHostInput): OpenXmlElement {
    const children: OpenXmlElement[] = [];
    if (input.svgRelationshipId !== undefined && input.svgRelationshipId.length > 0) {
        children.push(xmlElement(A_NS, 'a', 'extLst', {
            children: [xmlElement(A_NS, 'a', 'ext', {
                attributes: [attr('uri', SVG_BLIP_EXTENSION_URI)],
                children: [xmlElement(SVG_NAMESPACE, 'asvg', 'svgBlip', {
                    attributes: [blipEmbedAttribute(input.svgRelationshipId)],
                    namespaceDeclarations: [{ prefix: 'asvg', namespaceUri: SVG_NAMESPACE }]
                })]
            })]
        }));
    }
    const blipAttributes: OpenXmlAttribute[] = [];
    // .NET writes r:embed when the picture has an image record reference or no external link.
    if (input.relationshipId.length > 0) {
        blipAttributes.push(blipEmbedAttribute(input.relationshipId));
    }
    if (input.linkRelationshipId !== undefined && input.linkRelationshipId.length > 0) {
        blipAttributes.push(attr('link', input.linkRelationshipId, R_NS, 'r'));
    }
    return xmlElement(A_NS, 'a', 'blip', { attributes: blipAttributes, children });
}
function buildHlinkClick(relationshipId: string): OpenXmlElement {
    return xmlElement(A_NS, 'a', 'hlinkClick', {
        attributes: [attr('id', relationshipId, R_NS, 'r')],
        children: [],
        namespaceDeclarations: []
    });
}
function buildDocPr(input: EncodePictureHostInput): OpenXmlElement {
    const attributes: OpenXmlAttribute[] = [
        attr('id', String(input.docPrId)),
        attr('name', input.name)
    ];
    if (input.description !== undefined && input.description.length > 0) {
        attributes.push(attr('descr', input.description));
    }
    if (input.title !== undefined && input.title.length > 0) {
        attributes.push(attr('title', input.title));
    }
    if (input.hidden === true) {
        attributes.push(attr('hidden', '1'));
    }
    const children: OpenXmlChild[] = [];
    if (input.hyperlinkRelationshipId !== undefined && input.hyperlinkRelationshipId.length > 0) {
        children.push(buildHlinkClick(input.hyperlinkRelationshipId));
    }
    return xmlElement(WP_NS, 'wp', 'docPr', { attributes, children });
}
function buildEffectExtent(): OpenXmlElement {
    return xmlElement(WP_NS, 'wp', 'effectExtent', {
        attributes: [attr('l', '0'), attr('t', '0'), attr('r', '0'), attr('b', '0')]
    });
}
function buildCNvGraphicFramePr(lockAspectRatio: boolean): OpenXmlElement {
    const lockAttrs: OpenXmlAttribute[] = lockAspectRatio
        ? [attr('noChangeAspect', '1')]
        : [];
    return xmlElement(WP_NS, 'wp', 'cNvGraphicFramePr', {
        children: [
            xmlElement(A_NS, 'a', 'graphicFrameLocks', {
                attributes: lockAttrs
            })
        ]
    });
}
function buildPic(input: EncodePictureHostInput): OpenXmlElement {
    const xfrmAttrs: OpenXmlAttribute[] = [];
    if (input.rotation !== 0) {
        xfrmAttrs.push(attr('rot', String(Math.round(input.rotation * ROTATION_UNITS_PER_DEGREE))));
    }
    if (input.flipHorizontal) {
        xfrmAttrs.push(attr('flipH', '1'));
    }
    if (input.flipVertical) {
        xfrmAttrs.push(attr('flipV', '1'));
    }
    const crop: PictureCrop = input.layoutProps.crop;
    const cropAttrs: OpenXmlAttribute[] = [];
    for (const [name, value] of [['l', crop.left], ['t', crop.top], ['r', crop.right], ['b', crop.bottom]] as ReadonlyArray<[string, number]>) {
        // .NET writes an offset only when non-zero: Math.Round(percent * 1000).
        if (value !== 0) {
            cropAttrs.push(attr(name, String(Math.round(value * 1000))));
        }
    }
    const blipFill: OpenXmlElement = xmlElement(PIC_NS, 'pic', 'blipFill', {
        children: [
            buildBlip(input),
            ...(cropAttrs.length > 0 ? [xmlElement(A_NS, 'a', 'srcRect', { attributes: cropAttrs })] : []),
            xmlElement(A_NS, 'a', 'stretch', {
                children: [xmlElement(A_NS, 'a', 'fillRect')]
            })
        ]
    });
    // Everything in the loaded `pic:spPr` after the geometry (fill, `a:ln`, effects, `extLst`) is the picture's own outline and
    // formatting; only the transform and preset geometry are regenerated from the modeled state.
    const preservedPic: OpenXmlElement = input.preservedHost !== undefined ? findFirstElement(input.preservedHost, PIC_NS, 'pic') : undefined;
    const preservedSpPr: OpenXmlElement = preservedPic === undefined ? undefined : elementChildren(preservedPic).find((c: OpenXmlElement) => isElement(c, PIC_NS, 'spPr'));
    const keptShapeProperties: OpenXmlElement[] = preservedSpPr === undefined ? [] : elementChildren(preservedSpPr).filter(
        (c: OpenXmlElement) => !isElement(c, A_NS, 'xfrm') && !isElement(c, A_NS, 'prstGeom') && !isElement(c, A_NS, 'custGeom'));
    const spPr: OpenXmlElement = xmlElement(PIC_NS, 'pic', 'spPr', {
        children: [
            xmlElement(A_NS, 'a', 'xfrm', {
                attributes: xfrmAttrs,
                children: [
                    xmlElement(A_NS, 'a', 'off', {
                        attributes: [attr('x', '0'), attr('y', '0')]
                    }),
                    xmlElement(A_NS, 'a', 'ext', {
                        attributes: extentAttributes(input.widthEmu, input.heightEmu)
                    })
                ]
            }),
            xmlElement(A_NS, 'a', 'prstGeom', {
                attributes: [attr('prst', 'rect')],
                children: [xmlElement(A_NS, 'a', 'avLst')]
            }),
            ...keptShapeProperties
        ]
    });
    return xmlElement(PIC_NS, 'pic', 'pic', {
        namespaceDeclarations: [
            { prefix: 'pic', namespaceUri: PIC_NS },
            { prefix: 'a', namespaceUri: A_NS },
            { prefix: 'r', namespaceUri: R_NS }
        ],
        children: [
            xmlElement(PIC_NS, 'pic', 'nvPicPr', {
                children: [
                    xmlElement(PIC_NS, 'pic', 'cNvPr', {
                        attributes: [attr('id', '0'), attr('name', input.name)],
                        children: (input.hyperlinkRelationshipId !== undefined && input.hyperlinkRelationshipId.length > 0)
                            ? [buildHlinkClick(input.hyperlinkRelationshipId)]
                            : []
                    }),
                    xmlElement(PIC_NS, 'pic', 'cNvPicPr')
                ]
            }),
            blipFill,
            spPr
        ]
    });
}
function buildGraphic(input: EncodePictureHostInput): OpenXmlElement {
    return xmlElement(A_NS, 'a', 'graphic', {
        children: [
            xmlElement(A_NS, 'a', 'graphicData', {
                attributes: [attr('uri', PICTURE_GRAPHIC_DATA_URI)],
                children: [buildPic(input)]
            })
        ]
    });
}
function buildPositionH(input: EncodePictureHostInput): OpenXmlElement {
    const origin: string = input.horizontalOrigin;
    let child: OpenXmlElement;
    if (input.horizontalAlignment !== undefined) {
        child = xmlElement(WP_NS, 'wp', 'align', {
            children: [{ kind: 'text', value: input.horizontalAlignment }]
        });
    }
    else {
        // posOffset is a coordinate (0 / negative allowed), not an extent.
        const emu: 0 | Emus = input.horizontalPosition !== undefined
            ? pointToCoordinateEmus(input.horizontalPosition)
            : 0;
        child = xmlElement(WP_NS, 'wp', 'posOffset', {
            children: [{ kind: 'text', value: String(emu) }]
        });
    }
    return xmlElement(WP_NS, 'wp', 'positionH', {
        attributes: [attr('relativeFrom', origin)],
        children: [child]
    });
}
function buildPositionV(input: EncodePictureHostInput): OpenXmlElement {
    const origin: string = input.verticalOrigin;
    let child: OpenXmlElement;
    if (input.verticalAlignment !== undefined) {
        child = xmlElement(WP_NS, 'wp', 'align', {
            children: [{ kind: 'text', value: input.verticalAlignment }]
        });
    }
    else {
        // posOffset is a coordinate (0 / negative allowed), not an extent.
        const emu: 0 | Emus = input.verticalPosition !== undefined
            ? pointToCoordinateEmus(input.verticalPosition)
            : 0;
        child = xmlElement(WP_NS, 'wp', 'posOffset', {
            children: [{ kind: 'text', value: String(emu) }]
        });
    }
    return xmlElement(WP_NS, 'wp', 'positionV', {
        attributes: [attr('relativeFrom', origin)],
        children: [child]
    });
}
/**
 * Build wrap element from modeled style.
 * tight/through require wrapPolygon; without residual, fall back is not invented —
 * callers should only dirty-author rectangular wraps unless residual provides polygon.
 *
 * @param {TextWrappingStyleType} wrapping - The wrapping.
 * @param {OpenXmlElement | undefined} residualWrap - The residual wrap.
 * @returns {OpenXmlElement} The result.
 */
function buildWrapElement(wrapping: TextWrappingStyleType, residualWrap: OpenXmlElement | undefined): OpenXmlElement {
    if (residualWrap !== undefined &&
        ((wrapping === TextWrappingStyle.Tight && residualWrap.localName === 'wrapTight') ||
            (wrapping === TextWrappingStyle.Through && residualWrap.localName === 'wrapThrough') ||
            (wrapping === TextWrappingStyle.Square && residualWrap.localName === 'wrapSquare') ||
            (wrapping === TextWrappingStyle.None && residualWrap.localName === 'wrapNone') ||
            (wrapping === TextWrappingStyle.TopAndBottom &&
                residualWrap.localName === 'wrapTopAndBottom'))) {
        return residualWrap;
    }
    switch (wrapping) {
    case TextWrappingStyle.None:
        return xmlElement(WP_NS, 'wp', 'wrapNone');
    case TextWrappingStyle.Square:
        return xmlElement(WP_NS, 'wp', 'wrapSquare', {
            attributes: [attr('wrapText', 'bothSides')]
        });
    case TextWrappingStyle.TopAndBottom:
        return xmlElement(WP_NS, 'wp', 'wrapTopAndBottom');
    case TextWrappingStyle.Tight:
        // Prefer residual polygon; without citeable default polygon, emit residual or square-safe fallback
        if (residualWrap !== undefined && residualWrap.localName === 'wrapTight') {
            return residualWrap;
        }
        // Authoring tight without polygon is not schema-complete; keep residual if any wrapTight
        return residualWrap != null ? residualWrap : xmlElement(WP_NS, 'wp', 'wrapNone');
    case TextWrappingStyle.Through:
        if (residualWrap !== undefined && residualWrap.localName === 'wrapThrough') {
            return residualWrap;
        }
        return residualWrap != null ? residualWrap : xmlElement(WP_NS, 'wp', 'wrapNone');
    default:
        return xmlElement(WP_NS, 'wp', 'wrapNone');
    }
}
function applyWrapText(wrap: OpenXmlElement, wrapText: TextWrappingType): OpenXmlElement {
    if (wrap.localName !== 'wrapSquare' && wrap.localName !== 'wrapTight' && wrap.localName !== 'wrapThrough') {
        return wrap;
    }
    // Unknown is model-only and never written; fall back to the .NET default.
    const token: string = isTextWrappingTypeWire(wrapText) ? wrapText : TextWrappingType.Both;
    const others: OpenXmlAttribute[] = wrap.attributes.filter((a: OpenXmlAttribute) => !(a.namespaceUri === '' && a.localName === 'wrapText'));
    return { ...wrap, attributes: [attr('wrapText', token), ...others] };
}
function findResidualWrap(anchor: OpenXmlElement | undefined): OpenXmlElement | undefined {
    if (anchor === undefined) {
        return undefined;
    }
    for (const name of [
        'wrapNone',
        'wrapSquare',
        'wrapTight',
        'wrapThrough',
        'wrapTopAndBottom'
    ]) {
        const found: OpenXmlElement = elementChildren(anchor).find((c: OpenXmlElement) => isElement(c, WP_NS, name));
        if (found !== undefined) {
            return found;
        }
    }
    return undefined;
}
function findResidualEffectExtent(host: OpenXmlElement | undefined): OpenXmlElement | undefined {
    if (host === undefined) {
        return undefined;
    }
    return elementChildren(host).find((c: OpenXmlElement) => isElement(c, WP_NS, 'effectExtent'));
}
function copyElementAttrs(source: OpenXmlElement | undefined, localNames: ReadonlyArray<string>): OpenXmlAttribute[] {
    if (source === undefined) {
        return [];
    }
    const out: OpenXmlAttribute[] = [];
    for (const name of localNames) {
        const value: string = attributeValue(source, '', name);
        if (value !== undefined) {
            out.push(attr(name, value));
        }
    }
    return out;
}
function buildInlineHost(input: EncodePictureHostInput): OpenXmlElement {
    let ts336: any;
    const preservedInline: OpenXmlElement = input.preservedHost !== undefined
        ? findFirstElement(input.preservedHost, WP_NS, 'inline')
        : undefined;
    const effect: OpenXmlElement = ((ts336 = findResidualEffectExtent(preservedInline)), ts336 != null ? ts336 : buildEffectExtent());
    return xmlElement(WP_NS, 'wp', 'inline', {
        namespaceDeclarations: [
            { prefix: 'wp', namespaceUri: WP_NS },
            { prefix: 'a', namespaceUri: A_NS },
            { prefix: 'pic', namespaceUri: PIC_NS },
            { prefix: 'r', namespaceUri: R_NS }
        ],
        attributes: [
            attr('distT', '0'),
            attr('distB', '0'),
            attr('distL', '0'),
            attr('distR', '0')
        ],
        children: [
            xmlElement(WP_NS, 'wp', 'extent', {
                attributes: extentAttributes(input.widthEmu, input.heightEmu)
            }),
            effect,
            buildDocPr(input),
            buildCNvGraphicFramePr(input.lockAspectRatio),
            buildGraphic(input)
        ]
    });
}
function buildAnchoredHost(input: EncodePictureHostInput): OpenXmlElement {
    let ts337: any;
    const preservedAnchor: OpenXmlElement = input.preservedHost !== undefined
        ? findFirstElement(input.preservedHost, WP_NS, 'anchor')
        : undefined;
    const lp: PictureLayoutProps = input.layoutProps;
    const preservedPassThrough: OpenXmlAttribute[] = copyElementAttrs(preservedAnchor, ['simplePos', 'locked', 'hidden']);
    const passThrough: (name: string, fallback: string) => OpenXmlAttribute = (name: string, fallback: string): OpenXmlAttribute =>
        preservedPassThrough.find((a: OpenXmlAttribute) => a.localName === name) || attr(name, fallback);
    const attrs: OpenXmlAttribute[] = [
        attr('distT', String(pointToCoordinateEmus(lp.distanceFromTop))),
        attr('distB', String(pointToCoordinateEmus(lp.distanceFromBottom))),
        attr('distL', String(pointToCoordinateEmus(lp.distanceFromLeft))),
        attr('distR', String(pointToCoordinateEmus(lp.distanceFromRight))),
        passThrough('simplePos', '0'),
        attr('relativeHeight', String(lp.zOrder)),
        attr('behindDoc', lp.behindDocument ? '1' : '0'),
        passThrough('locked', '0'),
        attr('layoutInCell', lp.layoutInCell ? '1' : '0'),
        attr('allowOverlap', lp.allowOverlap ? '1' : '0')
    ];
    const hiddenAttr: OpenXmlAttribute | undefined = preservedPassThrough.find((a: OpenXmlAttribute) => a.localName === 'hidden');
    if (hiddenAttr !== undefined) {
        attrs.push(hiddenAttr);
    }
    const residualWrap: OpenXmlElement = findResidualWrap(preservedAnchor);
    const residualEffect: OpenXmlElement =
        ((ts337 = findResidualEffectExtent(preservedAnchor)), ts337 != null ? ts337 : buildEffectExtent());
    const residualSimplePos: OpenXmlElement = preservedAnchor
        ? elementChildren(preservedAnchor).find((c: OpenXmlElement) => isElement(c, WP_NS, 'simplePos'))
        : undefined;
    const useModeledLayout: boolean = input.layoutDirty || preservedAnchor === undefined;
    let simplePos: OpenXmlElement;
    let positionH: OpenXmlElement;
    let positionV: OpenXmlElement;
    let wrap: OpenXmlElement;
    if (useModeledLayout) {
        simplePos = residualSimplePos != null ? residualSimplePos : xmlElement(WP_NS, 'wp', 'simplePos', {
            attributes: [attr('x', '0'), attr('y', '0')]
        });
        positionH = buildPositionH(input);
        positionV = buildPositionV(input);
        const modeledWrapping: TextWrappingStyleType =
            input.wrapping === TextWrappingStyle.Inline ? TextWrappingStyle.None : input.wrapping;
        wrap = applyWrapText(buildWrapElement(modeledWrapping, residualWrap), lp.wrapText);
    }
    else {
        const ph: OpenXmlElement = elementChildren(preservedAnchor).find((c: OpenXmlElement) => isElement(c, WP_NS, 'positionH'));
        const pv: OpenXmlElement = elementChildren(preservedAnchor).find((c: OpenXmlElement) => isElement(c, WP_NS, 'positionV'));
        simplePos = residualSimplePos != null ? residualSimplePos : xmlElement(WP_NS, 'wp', 'simplePos', {
            attributes: [attr('x', '0'), attr('y', '0')]
        });
        positionH = ph != null ? ph : xmlElement(WP_NS, 'wp', 'positionH', {
            attributes: [attr('relativeFrom', HorizontalOrigin.Column)],
            children: [
                xmlElement(WP_NS, 'wp', 'posOffset', { children: [{ kind: 'text', value: '0' }] })
            ]
        });
        positionV = pv != null ? pv : xmlElement(WP_NS, 'wp', 'positionV', {
            attributes: [attr('relativeFrom', VerticalOrigin.Paragraph)],
            children: [
                xmlElement(WP_NS, 'wp', 'posOffset', { children: [{ kind: 'text', value: '0' }] })
            ]
        });
        wrap = applyWrapText(residualWrap != null ? residualWrap : xmlElement(WP_NS, 'wp', 'wrapNone'), lp.wrapText);
    }
    return xmlElement(WP_NS, 'wp', 'anchor', {
        namespaceDeclarations: [
            { prefix: 'wp', namespaceUri: WP_NS },
            { prefix: 'a', namespaceUri: A_NS },
            { prefix: 'pic', namespaceUri: PIC_NS },
            { prefix: 'r', namespaceUri: R_NS }
        ],
        attributes: attrs,
        children: [
            simplePos,
            positionH,
            positionV,
            xmlElement(WP_NS, 'wp', 'extent', {
                attributes: extentAttributes(input.widthEmu, input.heightEmu)
            }),
            residualEffect,
            wrap,
            buildDocPr(input),
            buildCNvGraphicFramePr(input.lockAspectRatio),
            buildGraphic(input)
        ]
    });
}
/**
 * Encode a modeled picture host into `w:drawing`.
 *
 * @param {EncodePictureHostInput} input - The input.
 * @returns {OpenXmlElement} The result.
 * @private
 */
export function encodePictureHost(input: EncodePictureHostInput): OpenXmlElement {
    const hasLink: boolean = input.linkRelationshipId !== undefined && input.linkRelationshipId.length > 0;
    if (input.relationshipId.length === 0 && !hasLink) {
        throw new Error('encodePictureHost: relationship id is not materialized');
    }
    const host: OpenXmlElement = input.placement === PicturePlacement.Anchored ||
        input.wrapping !== TextWrappingStyle.Inline
        ? buildAnchoredHost({
            ...input,
            placement: PicturePlacement.Anchored,
            wrapping: input.wrapping === TextWrappingStyle.Inline
                ? TextWrappingStyle.None
                : input.wrapping
        })
        : buildInlineHost(input);
    return wmlElement('drawing', { children: [host] });
}
/**
 * Whether wrapping requires an anchor host.
 *
 * @param {TextWrappingStyleType} wrapping - The wrapping.
 * @returns {boolean} The result.
 * @private
 */
export function wrappingRequiresAnchor(wrapping: TextWrappingStyleType): boolean {
    return wrapping !== TextWrappingStyle.Inline;
}

const VML_NS: string = 'urn:schemas-microsoft-com:vml';
const OFFICE_NS: string = 'urn:schemas-microsoft-com:office:office';
const W10_NS: string = 'urn:schemas-microsoft-com:office:word';
const POINTS_PER_UNIT: { [unit: string]: number } = { pt: 1, in: 72, cm: 72 / 2.54, mm: 72 / 25.4, px: 0.75 };
const VML_HORIZONTAL_ORIGINS: { [key: string]: HorizontalOriginType } = {
    margin: HorizontalOrigin.Margin,
    page: HorizontalOrigin.Page,
    text: HorizontalOrigin.Column,
    char: HorizontalOrigin.Character
};
const VML_VERTICAL_ORIGINS: { [key: string]: VerticalOriginType } = {
    margin: VerticalOrigin.Margin,
    page: VerticalOrigin.Page,
    text: VerticalOrigin.Paragraph,
    line: VerticalOrigin.Line
};
const VML_WRAPPING: { [key: string]: TextWrappingStyleType } = {
    topAndBottom: TextWrappingStyle.TopAndBottom,
    square: TextWrappingStyle.Square,
    tight: TextWrappingStyle.Tight,
    through: TextWrappingStyle.Through,
    none: TextWrappingStyle.None
};
function hasKey(table: object, key: string): boolean {
    return Object.prototype.hasOwnProperty.call(table, key);
}
function orElse<T>(value: T | undefined, fallback: T): T {
    return value === undefined ? fallback : value;
}
function parseVmlStyle(style: string): Map<string, string> {
    const map: Map<string, string> = new Map<string, string>();
    for (const entry of style.split(';')) {
        const at: number = entry.indexOf(':');
        if (at > 0) {
            map.set(entry.slice(0, at).trim().toLowerCase(), entry.slice(at + 1).trim());
        }
    }
    return map;
}
function vmlLengthToPoints(raw: string | undefined): number | undefined {
    if (raw === undefined) {
        return undefined;
    }
    const match: RegExpExecArray | null = /^(-?[0-9.]+)([a-z]*)$/.exec(raw);
    if (match === null) {
        return undefined;
    }
    const unit: string = match[2] === '' ? 'px' : match[2];
    const value: number = Number.parseFloat(match[1]);
    // eslint-disable-next-line security/detect-object-injection -- unit is looked up in a constant table
    return Number.isNaN(value) || !hasKey(POINTS_PER_UNIT, unit) ? undefined : value * POINTS_PER_UNIT[unit];
}
/**
 * Decode a simple VML picture (`w:pict` holding one `v:shape` with a `v:imagedata`) into picture host state.
 *
 * Returns `undefined` for anything else (shapes with text, fills, watermarks), so those stay with the drawing feature.
 *
 * @param {OpenXmlElement} pict - The `w:pict` element.
 * @returns {PictureHostState | undefined} The result.
 * @private
 */
export function decodeVmlPictureHost(pict: OpenXmlElement): PictureHostState | undefined {
    if (!isWml(pict, 'pict')) {
        return undefined;
    }
    // Word writes the shared `v:shapetype` for picture shapes (`_x0000_t75`) next to the shape; it carries no picture data.
    const children: ReadonlyArray<OpenXmlElement> = elementChildren(pict).filter((c: OpenXmlElement) =>
        !(isElement(c, VML_NS, 'shapetype') && attributeValue(c, '', 'id') === '_x0000_t75'));
    if (children.length !== 1 || !isElement(children[0], VML_NS, 'shape') || pict.children.some((c: OpenXmlChild) => c.kind === 'text' && c.value.trim().length > 0)) {
        return undefined;
    }
    const shape: OpenXmlElement = children[0];
    const type: string | undefined = attributeValue(shape, '', 'type');
    const id: string = orElse(attributeValue(shape, '', 'id'), '');
    const parts: ReadonlyArray<OpenXmlElement> = elementChildren(shape);
    const imageData: OpenXmlElement | undefined = parts.find((c: OpenXmlElement) => isElement(c, VML_NS, 'imagedata'));
    const wrap: OpenXmlElement | undefined = parts.find((c: OpenXmlElement) => isElement(c, W10_NS, 'wrap'));
    const lock: OpenXmlElement | undefined = parts.find((c: OpenXmlElement) => isElement(c, OFFICE_NS, 'lock'));
    if (type !== '#_x0000_t75' || imageData === undefined || /watermark/i.test(id) ||
        parts.some((c: OpenXmlElement) => c !== imageData && c !== wrap && c !== lock)) {
        return undefined;
    }
    const embed: string | undefined = attributeValue(imageData, R_NS, 'id');
    const style: Map<string, string> = parseVmlStyle(orElse(attributeValue(shape, '', 'style'), ''));
    const width: number | undefined = vmlLengthToPoints(style.get('width'));
    const height: number | undefined = vmlLengthToPoints(style.get('height'));
    if (embed === undefined || embed.length === 0 || width === undefined || height === undefined || width <= 0 || height <= 0 ||
        style.has('rotation') || style.has('flip')) {
        return undefined;
    }
    const anchored: boolean = style.get('position') === 'absolute';
    const wrapType: string | undefined = wrap === undefined ? undefined : attributeValue(wrap, '', 'type');
    const wrapping: TextWrappingStyleType = !anchored
        ? TextWrappingStyle.Inline
        // eslint-disable-next-line security/detect-object-injection -- wrapType is only used as a lookup key into a constant table
        : (wrapType !== undefined && hasKey(VML_WRAPPING, wrapType) ? VML_WRAPPING[wrapType] : TextWrappingStyle.None);
    const hRelative: string = orElse(style.get('mso-position-horizontal-relative'), 'text');
    const vRelative: string = orElse(style.get('mso-position-vertical-relative'), 'text');
    const alt: string | undefined = attributeValue(shape, '', 'alt');
    const fill: PictureShapeFill | undefined = readVmlPictureFill(shape, pict);
    return {
        placement: anchored ? PicturePlacement.Anchored : PicturePlacement.Inline,
        wrapping,
        widthEmu: pointToEmus(width),
        heightEmu: pointToEmus(height),
        relationshipId: embed,
        name: 'Picture',
        title: undefined,
        description: alt,
        lockAspectRatio: lock === undefined || attributeValue(lock, '', 'aspectratio') !== 'f',
        rotation: 0,
        flipHorizontal: false,
        flipVertical: false,
        // eslint-disable-next-line security/detect-object-injection -- lookup key into a constant table
        horizontalOrigin: anchored && hasKey(VML_HORIZONTAL_ORIGINS, hRelative) ? VML_HORIZONTAL_ORIGINS[hRelative] : undefined,
        // eslint-disable-next-line security/detect-object-injection -- lookup key into a constant table
        verticalOrigin: anchored && hasKey(VML_VERTICAL_ORIGINS, vRelative) ? VML_VERTICAL_ORIGINS[vRelative] : undefined,
        horizontalPosition: anchored ? orElse(vmlLengthToPoints(style.get('margin-left')), 0) : undefined,
        verticalPosition: anchored ? orElse(vmlLengthToPoints(style.get('margin-top')), 0) : undefined,
        horizontalAlignment: undefined,
        verticalAlignment: undefined,
        docPrId: 1,
        hyperlinkRelationshipId: undefined,
        preservedHost: undefined,
        vmlOrigin: true,
        ...(fill === undefined ? {} : { vmlFill: fill }),
        layoutProps: defaultPictureLayoutProps()
    };
}

/**
 * Reads the fill of a VML picture shape. As in DocIO, `filled="f"` on the shape or on its shape type means no fill.
 *
 * @param {OpenXmlElement} shape - The `v:shape` element.
 * @param {OpenXmlElement} pict - The `w:pict` element that may hold the `v:shapetype`.
 * @returns {PictureShapeFill | undefined} The fill, or undefined when the markup does not describe one.
 */
function readVmlPictureFill(shape: OpenXmlElement, pict: OpenXmlElement): PictureShapeFill | undefined {
    const shapeType: OpenXmlElement | undefined = elementChildren(pict).find((c: OpenXmlElement) => isElement(c, VML_NS, 'shapetype'));
    const typeFilled: string | undefined = shapeType === undefined ? undefined : attributeValue(shapeType, '', 'filled');
    if (parseVmlBoolean(attributeValue(shape, '', 'filled')) === false || parseVmlBoolean(typeFilled) === false) {
        return { kind: 'none' };
    }
    const color: string | undefined = parseVmlColor(orElse(attributeValue(shape, '', 'fillcolor'), ''));
    return color === undefined ? undefined : { kind: 'solid', srgb: color };
}

/**
 * Decode a picture `v:shape` (type `_x0000_t75` with a `v:imagedata`) that is a child of a VML `v:group`.
 *
 * `left`, `top`, `width` and `height` of the style are unitless values in the group's coordinate space
 * (`coordsize`); they are returned as they are, not converted to points.
 *
 * @param {OpenXmlElement} shape - The child `v:shape`.
 * @returns {{state: PictureHostState, left: number, top: number, width: number, height: number} | undefined} The picture, or undefined for anything else.
 * @private
 */
export function decodeVmlGroupChildPicture(shape: OpenXmlElement):
{ state: PictureHostState; left: number; top: number; width: number; height: number } | undefined {
    if (!isElement(shape, VML_NS, 'shape') || attributeValue(shape, '', 'type') !== '#_x0000_t75') {
        return undefined;
    }
    const imageData: OpenXmlElement | undefined = elementChildren(shape).find((c: OpenXmlElement) => isElement(c, VML_NS, 'imagedata'));
    const embed: string | undefined = imageData === undefined ? undefined : attributeValue(imageData, R_NS, 'id');
    if (embed === undefined || embed.length === 0) {
        return undefined;
    }
    const style: Map<string, string> = parseVmlStyle(orElse(attributeValue(shape, '', 'style'), ''));
    const number: (name: string) => number = (name: string): number => {
        const value: number = Number.parseFloat(orElse(style.get(name), '0'));
        return Number.isFinite(value) ? value : 0;
    };
    const width: number = number('width');
    const height: number = number('height');
    if (width <= 0 || height <= 0) {
        return undefined;
    }
    const alt: string | undefined = attributeValue(shape, '', 'alt');
    const state: PictureHostState = {
        placement: PicturePlacement.Inline,
        wrapping: TextWrappingStyle.Inline,
        widthEmu: pointToEmus(width),
        heightEmu: pointToEmus(height),
        relationshipId: embed,
        name: 'Picture',
        title: undefined,
        description: alt,
        lockAspectRatio: true,
        rotation: 0,
        flipHorizontal: false,
        flipVertical: false,
        horizontalOrigin: undefined,
        verticalOrigin: undefined,
        horizontalPosition: undefined,
        verticalPosition: undefined,
        horizontalAlignment: undefined,
        verticalAlignment: undefined,
        docPrId: 1,
        hyperlinkRelationshipId: undefined,
        preservedHost: undefined,
        vmlOrigin: true,
        layoutProps: defaultPictureLayoutProps()
    };
    return { state, left: number('left'), top: number('top'), width, height };
}

const W10_WRAP_TYPES: { [key: string]: TextWrappingStyleType } = {
    topAndBottom: TextWrappingStyle.TopAndBottom,
    square: TextWrappingStyle.Square,
    tight: TextWrappingStyle.Tight,
    through: TextWrappingStyle.Through
};
function reverseLookup(table: { [key: string]: string }, value: string, fallback: string): string {
    for (const key of Object.keys(table)) {
        // eslint-disable-next-line security/detect-object-injection -- key comes from Object.keys of a constant table
        if (table[key] === value) {
            return key;
        }
    }
    return fallback;
}
function vmlPoints(value: number): string {
    return String(Math.round(value * 100) / 100) + 'pt';
}
/**
 * The shared `_x0000_t75` picture shape type Word writes beside every VML picture.
 *
 * @returns {OpenXmlElement} The `v:shapetype` element.
 */
function buildPictureShapeType(): OpenXmlElement {
    const formulas: string[] = ['if lineDrawn pixelLineWidth 0', 'sum @0 1 0', 'sum 0 0 @1', 'prod @2 1 2', 'prod @3 21600 pixelWidth',
        'prod @3 21600 pixelHeight', 'sum @0 0 1', 'prod @6 1 2', 'prod @7 21600 pixelWidth', 'sum @8 21600 0',
        'prod @7 21600 pixelHeight', 'sum @10 21600 0'];
    return xmlElement(VML_NS, 'v', 'shapetype', {
        attributes: [attr('id', '_x0000_t75'), attr('coordsize', '21600,21600'), attr('spt', '75', OFFICE_NS, 'o'),
            attr('preferrelative', 't', OFFICE_NS, 'o'), attr('path', 'm@4@5l@4@11@9@11@9@5xe'), attr('filled', 'f'), attr('stroked', 'f')],
        children: [
            xmlElement(VML_NS, 'v', 'stroke', { attributes: [attr('joinstyle', 'miter')] }),
            xmlElement(VML_NS, 'v', 'formulas', {
                children: formulas.map((eqn: string): OpenXmlElement => xmlElement(VML_NS, 'v', 'f', { attributes: [attr('eqn', eqn)] }))
            }),
            xmlElement(VML_NS, 'v', 'path', {
                attributes: [attr('extrusionok', 'f', OFFICE_NS, 'o'), attr('gradientshapeok', 't'), attr('connecttype', 'rect', OFFICE_NS, 'o')]
            }),
            xmlElement(OFFICE_NS, 'o', 'lock', { attributes: [attr('ext', 'edit', VML_NS, 'v'), attr('aspectratio', 't')] })
        ]
    });
}
/**
 * Encode a modeled picture host into a legacy VML `w:pict` (`v:shape` of type `_x0000_t75` holding a `v:imagedata`).
 * Used for the Word 2003 compatibility mode; `decodeVmlPictureHost` reads the result back.
 *
 * @param {EncodePictureHostInput} input - The input.
 * @returns {OpenXmlElement} The result.
 * @private
 */
export function encodeVmlPictureHost(input: EncodePictureHostInput): OpenXmlElement {
    const hasLink: boolean = input.linkRelationshipId !== undefined && input.linkRelationshipId.length > 0;
    if (input.relationshipId.length === 0 && !hasLink) {
        throw new Error('encodeVmlPictureHost: relationship id is not materialized');
    }
    const anchored: boolean = input.placement === PicturePlacement.Anchored || input.wrapping !== TextWrappingStyle.Inline;
    const style: string[] = [];
    if (anchored) {
        const hOrigin: { [key: string]: string } = {};
        for (const key of Object.keys(VML_HORIZONTAL_ORIGINS)) {
            // eslint-disable-next-line security/detect-object-injection -- key comes from Object.keys of a constant table
            hOrigin[key] = VML_HORIZONTAL_ORIGINS[key];
        }
        const vOrigin: { [key: string]: string } = {};
        for (const key of Object.keys(VML_VERTICAL_ORIGINS)) {
            // eslint-disable-next-line security/detect-object-injection -- key comes from Object.keys of a constant table
            vOrigin[key] = VML_VERTICAL_ORIGINS[key];
        }
        style.push('position:absolute');
        style.push('margin-left:' + vmlPoints(orElse(input.horizontalPosition, 0)));
        style.push('margin-top:' + vmlPoints(orElse(input.verticalPosition, 0)));
        style.push('width:' + vmlPoints(emuToPoint(input.widthEmu)));
        style.push('height:' + vmlPoints(emuToPoint(input.heightEmu)));
        style.push('z-index:251658240');
        style.push('mso-position-horizontal-relative:' + reverseLookup(hOrigin, input.horizontalOrigin, 'text'));
        style.push('mso-position-vertical-relative:' + reverseLookup(vOrigin, input.verticalOrigin, 'text'));
    }
    else {
        style.push('width:' + vmlPoints(emuToPoint(input.widthEmu)));
        style.push('height:' + vmlPoints(emuToPoint(input.heightEmu)));
    }
    if (input.rotation !== 0) {
        style.push('rotation:' + String(input.rotation));
    }
    if (input.flipHorizontal || input.flipVertical) {
        style.push('flip:' + (input.flipHorizontal ? 'x' : '') + (input.flipVertical ? 'y' : ''));
    }
    const shapeAttributes: OpenXmlAttribute[] = [
        attr('id', 'Picture ' + String(input.docPrId)),
        attr('type', '#_x0000_t75'),
        attr('style', style.join(';'))
    ];
    if (input.description !== undefined && input.description.length > 0) {
        shapeAttributes.push(attr('alt', input.description));
    }
    const imageAttributes: OpenXmlAttribute[] = [];
    if (input.relationshipId.length > 0) {
        imageAttributes.push(attr('id', input.relationshipId, R_NS, 'r'));
    }
    if (hasLink) {
        imageAttributes.push(attr('href', input.linkRelationshipId as string, R_NS, 'r'));
    }
    if (input.title !== undefined && input.title.length > 0) {
        imageAttributes.push(attr('title', input.title, OFFICE_NS, 'o'));
    }
    const children: OpenXmlElement[] = [xmlElement(VML_NS, 'v', 'imagedata', { attributes: imageAttributes })];
    if (!input.lockAspectRatio) {
        children.push(xmlElement(OFFICE_NS, 'o', 'lock', { attributes: [attr('ext', 'edit', VML_NS, 'v'), attr('aspectratio', 'f')] }));
    }
    if (anchored) {
        // The reference omits w10:wrap for in-front-of-text (`none`).
        const wrapType: string = reverseLookup(W10_WRAP_TYPES as unknown as { [key: string]: string }, input.wrapping, '');
        if (wrapType.length > 0) {
            children.push(xmlElement(W10_NS, 'w10', 'wrap', { attributes: [attr('type', wrapType)] }));
        }
    }
    return wmlElement('pict', {
        namespaceDeclarations: [
            { prefix: 'v', namespaceUri: VML_NS },
            { prefix: 'o', namespaceUri: OFFICE_NS },
            { prefix: 'w10', namespaceUri: W10_NS },
            { prefix: 'r', namespaceUri: R_NS }
        ],
        children: [buildPictureShapeType(), xmlElement(VML_NS, 'v', 'shape', { attributes: shapeAttributes, children: children })]
    });
}

const MARKUP_COMPATIBILITY_NS: string = 'http://schemas.openxmlformats.org/markup-compatibility/2006';

/**
 * Decodes a picture that is wrapped in `mc:AlternateContent`: the picture is the `w:drawing` of the `mc:Choice`, and the
 * `mc:Fallback` (the VML copy of the same picture) is not kept, as the picture is written as a plain `w:drawing`.
 *
 * @param {OpenXmlElement} element - The `mc:AlternateContent` run child.
 * @returns {PictureHostState | undefined} The picture state, or undefined when the choice does not hold a picture.
 * @private
 */
export function decodeAlternateContentPictureHost(element: OpenXmlElement): PictureHostState | undefined {
    if (element.namespaceUri !== MARKUP_COMPATIBILITY_NS || element.localName !== 'AlternateContent') {
        return undefined;
    }
    for (const choice of element.children) {
        if (choice.kind !== 'element' || choice.namespaceUri !== MARKUP_COMPATIBILITY_NS || choice.localName !== 'Choice') {
            continue;
        }
        for (const drawing of choice.children) {
            if (drawing.kind === 'element' && isWml(drawing, 'drawing')) {
                return decodePictureHost(drawing);
            }
        }
    }
    return undefined;
}
