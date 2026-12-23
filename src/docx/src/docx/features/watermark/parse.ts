/**
 * Watermark parse.
 *
 * Recognizes conservative VML watermark shapes in a header or footer part, builds
 * {@link TextWatermark} / {@link PictureWatermark} models with residual capture and
 * resolves picture media via header-local relationships. The watermark is removed
 * from the part content; the owning header or footer holds it as `watermark`.
 *
 * @packageDocumentation
 */
import { elementChildren, isWml } from '../document/wml';
import { partByName, relationshipsForPart, OpcPackage, PackagePart } from '../../core/opc/package';
import { resolveInternalTarget, PartName } from '../../core/opc/part-name';
import { OpenXmlChild, OpenXmlElement } from '../../core/xml/index';
import { serializeXml } from '../../core/xml/serialize';
import { objectEntries, ownSet } from '../../core/compat/object-compat';
import { IMAGE_RELATIONSHIP_TYPE, JPEG_CONTENT_TYPE, PNG_CONTENT_TYPE, STRICT_IMAGE_RELATIONSHIP_TYPE } from '../images/index';
import { isPictureWatermarkShape, isTextWatermarkShape, isVml, parseVmlStyle, vmlAttribute, VML_NS } from './detect';
import { ImageType, PictureWatermark, TextWatermark, WatermarkLayout, SemitransparentState, Watermark, WatermarkShapeResidual } from './model';
import {
    applyPlacementStyle,
    parseCropPercent,
    parseFontSizePoints,
    parsePictureRotation,
    parsedPlacement,
    parseVmlBoolean,
    parseVmlPoints,
    WatermarkPlacement
} from './placement';
import { OpenXmlAttribute } from '../../core/xml/model';
import { OpcRelationship } from '../../core/opc/relationships';
/** Office namespace used by `o:title` / `o:spid` on VML. */
const OFFICE_NS: string = 'urn:schemas-microsoft-com:office:office';
/** Office document relationships namespace (`r:id` on `v:imagedata`). */
const R_NS: string = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const IMAGE_REL_TYPES: Set<string> = new Set<string>([
    IMAGE_RELATIONSHIP_TYPE,
    STRICT_IMAGE_RELATIONSHIP_TYPE
]);
/** Shape attributes consumed by the modeled text/picture surface (not residual). */
const MODELED_SHAPE_ATTRS: Set<string> = new Set([
    'id',
    'type',
    'style',
    'fillcolor',
    'stroked',
    'filled'
]);
/** Style keys consumed for text/picture models. */
const MODELED_STYLE_KEYS: Set<string> = new Set([
    'position',
    'margin-left',
    'margin-top',
    'width',
    'height',
    'rotation',
    'z-index',
    'mso-position-horizontal',
    'mso-position-horizontal-relative',
    'mso-position-vertical',
    'mso-position-vertical-relative',
    'visibility'
]);
/** textpath style keys consumed as fontName / size. */
const MODELED_TEXTPATH_STYLE_KEYS: Set<string> = new Set(['font-family', 'font-size']);
function attributeValue(el: OpenXmlElement, namespaceUri: string, localName: string): string | undefined {
    let ts332: any;
    return (
        (ts332 = el.attributes.find((a: OpenXmlAttribute) => a.namespaceUri === namespaceUri && a.localName === localName)),
        ts332 == null ? undefined : ts332.value
    );
}
function findVmlChild(parent: OpenXmlElement, localName: string): OpenXmlElement | undefined {
    for (const child of elementChildren(parent)) {
        if (isVml(child, localName)) {
            return child;
        }
    }
    return undefined;
}
function styleExtraRecord(style: ReadonlyMap<string, string>, modeled: ReadonlySet<string>): Record<string, string> | undefined {
    const out: Record<string, string> = {};
    let any: boolean = false;
    for (const [key, value] of style) {
        if (!modeled.has(key)) {
            ownSet(out, key, value);
            any = true;
        }
    }
    return any ? out : undefined;
}
function attrKey(attr: {
    prefix: string;
    localName: string;
    namespaceUri: string;
}): string {
    if (attr.prefix !== '') {
        return `${attr.prefix}:${attr.localName}`;
    }
    if (attr.namespaceUri !== '' && attr.namespaceUri !== VML_NS) {
        return `{${attr.namespaceUri}}${attr.localName}`;
    }
    return attr.localName;
}
function parsePt(raw: string | undefined): number | undefined {
    // DocIO `GetPointValue`: pt, mm, px, in, cm, emu (bare), 2 dp.
    return parseVmlPoints(raw);
}
function stripFontFamilyQuotes(raw: string): string {
    let s: string = raw.trim();
    if ((s.startsWith('"') && s.endsWith('"')) ||
        (s.startsWith('\'') && s.endsWith('\''))) {
        s = s.slice(1, -1);
    }
    return s;
}
function parseRotationDegrees(style: ReadonlyMap<string, string>): number | undefined {
    const raw: string = style.get('rotation');
    if (raw === undefined || raw.trim() === '') {
        return undefined;
    }
    const value: number = Number.parseFloat(raw);
    return Number.isFinite(value) ? value : undefined;
}
function layoutFromRotation(rotation: number | undefined): {
    layout: WatermarkLayout;
    customRotation: number | undefined;
} {
    if (rotation === undefined || rotation === 0) {
        return { layout: WatermarkLayout.Horizontal, customRotation: undefined };
    }
    if (rotation === 315) {
        return { layout: WatermarkLayout.Diagonal, customRotation: undefined };
    }
    return { layout: WatermarkLayout.Diagonal, customRotation: rotation };
}
/**
 * Opacity tri-state from `v:fill/@opacity` (and only that verified signal).
 * Gray fill alone is not proof. `.5` / values below full -> transparent; full -> opaque; absent -> opaque (DocIO parity); unparsable -> unknown.
 *
 * @param {OpenXmlElement} shape - The shape.
 * @returns {Object} The result.
 */
function parseSemitransparentState(shape: OpenXmlElement): {
    state: SemitransparentState;
    fillOpacity: string | undefined;
} {
    // DocIO: no `v:fill/@opacity` anywhere on the shape -> Semitransparent = false.
    const fill: OpenXmlElement = findVmlChild(shape, 'fill');
    if (fill === undefined) {
        return { state: 'opaque', fillOpacity: undefined };
    }
    const opacity: string = vmlAttribute(fill, 'opacity');
    if (opacity === undefined || opacity.trim() === '') {
        return { state: 'opaque', fillOpacity: undefined };
    }
    const normalized: string = opacity.trim().toLowerCase();
    if (normalized === '1' ||
        normalized === '1.0' ||
        normalized === '100%' ||
        normalized === '65536f') {
        return { state: 'opaque', fillOpacity: opacity };
    }
    const asNum: number = Number.parseFloat(normalized);
    if (Number.isFinite(asNum)) {
        if (asNum < 1) {
            return { state: 'transparent', fillOpacity: opacity };
        }
        if (asNum === 1) {
            return { state: 'opaque', fillOpacity: opacity };
        }
    }
    return { state: 'unknown', fillOpacity: opacity };
}
function buildResidual(
    shape: OpenXmlElement,
    style: ReadonlyMap<string, string>,
    textpath: OpenXmlElement | undefined,
    textpathStyle: ReadonlyMap<string, string>,
    fillOpacity: string | undefined,
    imagedata: OpenXmlElement | undefined,
    unresolvedImageNote: string | undefined
): WatermarkShapeResidual {
    const residualChildrenXml: string[] = [];
    let seenTextpath: boolean = false;
    let seenFill: boolean = false;
    let seenImagedata: boolean = false;
    for (const child of elementChildren(shape)) {
        if (isVml(child, 'textpath') && !seenTextpath) {
            seenTextpath = true;
            continue;
        }
        if (isVml(child, 'fill') && !seenFill) {
            seenFill = true;
            continue;
        }
        if (isVml(child, 'imagedata') && !seenImagedata) {
            seenImagedata = true;
            continue;
        }
        residualChildrenXml.push(serializeXml(child));
    }
    const extraShapeAttributes: Record<string, string> = {};
    for (const attr of shape.attributes) {
        const isVmlOrEmpty: boolean = attr.namespaceUri === '' || attr.namespaceUri === VML_NS;
        if (isVmlOrEmpty && MODELED_SHAPE_ATTRS.has(attr.localName)) {
            continue;
        }
        extraShapeAttributes[attrKey(attr)] = attr.value;
    }
    const extensions: Record<string, string> = {};
    const styleExtra: Record<string, string> = styleExtraRecord(style, MODELED_STYLE_KEYS);
    if (styleExtra !== undefined) {
        for (const [k, v] of objectEntries(styleExtra)) {
            extensions[`style.${k}`] = v;
        }
    }
    if (textpath !== undefined) {
        const textpathModeledAttrs: Set<string> = new Set(['string', 'on', 'style']);
        for (const attr of textpath.attributes) {
            const isVmlOrEmpty: boolean = attr.namespaceUri === '' || attr.namespaceUri === VML_NS;
            if (isVmlOrEmpty && textpathModeledAttrs.has(attr.localName)) {
                continue;
            }
            extensions[`textpath.${attrKey(attr)}`] = attr.value;
        }
        const tpStyleExtra: Record<string, string> = styleExtraRecord(textpathStyle, MODELED_TEXTPATH_STYLE_KEYS);
        if (tpStyleExtra !== undefined) {
            for (const [k, v] of objectEntries(tpStyleExtra)) {
                extensions[`textpathStyle.${k}`] = v;
            }
        }
    }
    if (imagedata !== undefined) {
        const imagedataModeled: Set<string> = new Set(['id', 'gain', 'blacklevel', 'title', 'grayscale', 'bilevel', 'croptop', 'cropbottom', 'cropleft', 'cropright']);
        for (const attr of imagedata.attributes) {
            if (attr.namespaceUri === R_NS && attr.localName === 'id') {
                continue;
            }
            const isLocal: boolean = attr.namespaceUri === '' ||
                attr.namespaceUri === VML_NS ||
                attr.namespaceUri === OFFICE_NS;
            if (isLocal && imagedataModeled.has(attr.localName)) {
                // gain/blacklevel modeled as washout; retain raw tokens for clean fidelity.
                if (attr.localName === 'gain' || attr.localName === 'blacklevel') {
                    extensions[`imagedata.${attr.localName}`] = attr.value;
                }
                continue;
            }
            extensions[`imagedata.${attrKey(attr)}`] = attr.value;
        }
    }
    const residual: {
        shapeId?: string;
        shapeType?: string;
        styleAttribute?: string;
        fillcolor?: string;
        extraShapeAttributes?: Record<string, string>;
        extraChildXml?: string[];
        fillOpacity?: string;
        imageRelationshipId?: string;
        unresolvedImageNote?: string;
        extensions?: Record<string, string>;
    } = {};
    const shapeId: string = vmlAttribute(shape, 'id');
    if (shapeId !== undefined) {
        residual.shapeId = shapeId;
    }
    const shapeType: string = vmlAttribute(shape, 'type');
    if (shapeType !== undefined) {
        residual.shapeType = shapeType;
    }
    const styleAttribute: string = vmlAttribute(shape, 'style');
    if (styleAttribute !== undefined) {
        residual.styleAttribute = styleAttribute;
    }
    const fillcolor: string = vmlAttribute(shape, 'fillcolor');
    if (fillcolor !== undefined) {
        residual.fillcolor = fillcolor;
    }
    if (Object.keys(extraShapeAttributes).length > 0) {
        residual.extraShapeAttributes = extraShapeAttributes;
    }
    if (residualChildrenXml.length > 0) {
        residual.extraChildXml = residualChildrenXml;
    }
    if (fillOpacity !== undefined) {
        residual.fillOpacity = fillOpacity;
    }
    if (imagedata !== undefined) {
        const rid: string = attributeValue(imagedata, R_NS, 'id');
        if (rid !== undefined) {
            residual.imageRelationshipId = rid;
        }
    }
    if (unresolvedImageNote !== undefined) {
        residual.unresolvedImageNote = unresolvedImageNote;
    }
    if (Object.keys(extensions).length > 0) {
        residual.extensions = extensions;
    }
    return residual;
}
function parseTextWatermark(shape: OpenXmlElement): TextWatermark {
    let ts333: any;
    const style: Map<string, string> = parseVmlStyle(vmlAttribute(shape, 'style'));
    const textpath: OpenXmlElement = findVmlChild(shape, 'textpath');
    const textpathStyle: Map<string, string> = parseVmlStyle(textpath === undefined ? undefined : vmlAttribute(textpath, 'style'));
    const text: string = textpath === undefined ? '' : (((ts333 = vmlAttribute(textpath, 'string')), ts333 != null ? ts333 : ''));
    const fontRaw: string = textpathStyle.get('font-family');
    const fontName: string = fontRaw === undefined ? undefined : stripFontFamilyQuotes(fontRaw);
    const size: number = parseFontSizePoints(textpathStyle.get('font-size'));
    const color: string = vmlAttribute(shape, 'fillcolor');
    const width: number = parsePt(style.get('width'));
    const height: number = parsePt(style.get('height'));
    const rotation: number = parseRotationDegrees(style);
    const { layout, customRotation } = layoutFromRotation(rotation);
    const { state, fillOpacity } = parseSemitransparentState(shape);
    const model: TextWatermark = new TextWatermark(text);
    model.layout = layout;
    if (fontName !== undefined && fontName.length > 0) {
        model.fontName = fontName;
    }
    if (size !== undefined && size > 0) {
        model.size = size;
    }
    if (color !== undefined) {
        model.color = color;
    }
    if (width !== undefined && width > 0) {
        model.width = width;
    }
    if (height !== undefined && height > 0) {
        model.height = height;
    }
    model.setSemitransparentState(state);
    model.setParseResidual(buildResidual(shape, style, textpath, textpathStyle, fillOpacity, undefined, undefined));
    if (customRotation !== undefined) {
        model.setCustomRotationDegrees(customRotation);
    }
    const placement: WatermarkPlacement = parsedPlacement(false);
    applyPlacementStyle(placement, style);
    model.setPlacement(placement);
    return model;
}
function washoutFromImagedata(imagedata: OpenXmlElement): boolean {
    let ts334: any; let ts335: any; let ts336: any; let ts337: any;
    // Verified Word washout on PictureWatermark.docx: gain + blacklevel on v:imagedata.
    const gain: string = ((ts335 = ((ts334 = vmlAttribute(imagedata, 'gain')), ts334 != null ? ts334 : attributeValue(imagedata, OFFICE_NS, 'gain'))), ts335 != null ? ts335 : attributeValue(imagedata, '', 'gain'));
    const blacklevel: string = ((ts337 = ((ts336 = vmlAttribute(imagedata, 'blacklevel')), ts336 != null ? ts336 : attributeValue(imagedata, OFFICE_NS, 'blacklevel'))), ts337 != null ? ts337 : attributeValue(imagedata, '', 'blacklevel'));
    return gain !== undefined && blacklevel !== undefined;
}
function imageTypeFromContentType(contentType: string | undefined): ImageType | undefined {
    if (contentType === undefined) {
        return undefined;
    }
    const ct: string = contentType.toLowerCase();
    if (ct === JPEG_CONTENT_TYPE || ct === 'image/jpg') {
        return ImageType.Jpeg;
    }
    if (ct === PNG_CONTENT_TYPE) {
        return ImageType.Png;
    }
    return undefined;
}
function resolvePictureBytes(pkg: OpcPackage | undefined, headerPartName: PartName, imagedata: OpenXmlElement): {
    bytes: Uint8Array | undefined;
    imageType: ImageType | undefined;
    unresolvedNote: string | undefined;
    relationshipId: string | undefined;
} {
    const rid: string = attributeValue(imagedata, R_NS, 'id');
    if (rid === undefined || rid.length === 0) {
        return {
            bytes: undefined,
            imageType: undefined,
            unresolvedNote: 'missing-r-id',
            relationshipId: undefined
        };
    }
    if (pkg === undefined) {
        return {
            bytes: undefined,
            imageType: undefined,
            unresolvedNote: 'no-package',
            relationshipId: rid
        };
    }
    let rels: any;
    try {
        rels = relationshipsForPart(pkg, headerPartName);
    }
    catch {
        return {
            bytes: undefined,
            imageType: undefined,
            unresolvedNote: 'no-header-rels',
            relationshipId: rid
        };
    }
    const rel: OpcRelationship = rels.items.find((item: OpcRelationship) => item.id === rid);
    if (rel === undefined) {
        return {
            bytes: undefined,
            imageType: undefined,
            unresolvedNote: `missing-rel:${rid}`,
            relationshipId: rid
        };
    }
    if (!IMAGE_REL_TYPES.has(rel.type)) {
        // Still attempt resolve; classification already matched other indicators.
    }
    if (/^https?:/i.test(rel.target) || /^mailto:/i.test(rel.target)) {
        return {
            bytes: undefined,
            imageType: undefined,
            unresolvedNote: 'external-target',
            relationshipId: rid
        };
    }
    let targetName: PartName;
    try {
        targetName = resolveInternalTarget(rel.target, headerPartName);
    }
    catch {
        return {
            bytes: undefined,
            imageType: undefined,
            unresolvedNote: 'bad-target',
            relationshipId: rid
        };
    }
    const part: PackagePart = partByName(pkg, targetName);
    if (part === undefined) {
        return {
            bytes: undefined,
            imageType: undefined,
            unresolvedNote: `missing-part:${targetName}`,
            relationshipId: rid
        };
    }
    return {
        bytes: part.data,
        imageType: imageTypeFromContentType(part.contentType),
        unresolvedNote: undefined,
        relationshipId: rid
    };
}
function parsePictureWatermark(shape: OpenXmlElement, pkg: OpcPackage | undefined, headerPartName: PartName): PictureWatermark {
    const style: Map<string, string> = parseVmlStyle(vmlAttribute(shape, 'style'));
    const imagedata: OpenXmlElement = findVmlChild(shape, 'imagedata');
    const width: number = parsePt(style.get('width'));
    const height: number = parsePt(style.get('height'));
    const washout: boolean = imagedata === undefined ? false : washoutFromImagedata(imagedata);
    const resolved: { bytes: Uint8Array; imageType: ImageType; unresolvedNote: string; relationshipId: string; } = imagedata === undefined
        ? {
            bytes: undefined,
            imageType: undefined,
            unresolvedNote: 'missing-imagedata',
            relationshipId: undefined
        }
        : resolvePictureBytes(pkg, headerPartName, imagedata);
    const options: {
        imageType?: ImageType;
        washout?: boolean;
        width?: number;
        height?: number;
    } = { washout };
    if (resolved.imageType !== undefined) {
        options.imageType = resolved.imageType;
    }
    if (width !== undefined && width > 0) {
        options.width = width;
    }
    if (height !== undefined && height > 0) {
        options.height = height;
    }
    const model: PictureWatermark = new PictureWatermark(resolved.bytes, options);
    if (resolved.bytes === undefined) {
        model.imageData = undefined;
    }
    const residual: WatermarkShapeResidual = buildResidual(
        shape,
        style,
        undefined,
        new Map(),
        undefined,
        imagedata,
        resolved.unresolvedNote
    );
    model.setParseResidual(residual);
    const placement: WatermarkPlacement = parsedPlacement(true);
    applyPlacementStyle(placement, style);
    model.setPlacement(placement);
    if (imagedata !== undefined) {
        const effectAttribute: (name: string) => string | undefined = (name: string): string | undefined => {
            let found: string | undefined = vmlAttribute(imagedata, name);
            if (found === undefined) {
                found = attributeValue(imagedata, OFFICE_NS, name);
            }
            return found;
        };
        const title: string | undefined = attributeValue(imagedata, OFFICE_NS, 'title');
        model.setEffects({
            grayscale: parseVmlBoolean(effectAttribute('grayscale')),
            bilevel: parseVmlBoolean(effectAttribute('bilevel')),
            title: title === undefined ? '' : title,
            cropTop: parseCropPercent(effectAttribute('croptop')),
            cropBottom: parseCropPercent(effectAttribute('cropbottom')),
            cropLeft: parseCropPercent(effectAttribute('cropleft')),
            cropRight: parseCropPercent(effectAttribute('cropright')),
            rotation: parsePictureRotation(style.get('rotation'))
        });
    }
    return model;
}
function shapesUnderPict(pict: OpenXmlElement): OpenXmlElement[] {
    return elementChildren(pict).filter((child: OpenXmlElement) => isVml(child, 'shape'));
}
/**
 * Result of {@link extractWatermark}.
 *
 * @private
 */
export interface WatermarkExtraction {
    /** The first recognized watermark, when any. */
    readonly watermark: Watermark | undefined;
    /** Whether any recognized watermark shape was found (including discarded extras). */
    readonly found: boolean;
    /** Header-local image relationship id of the parsed picture watermark, when any. */
    readonly imageRelationshipId: string | undefined;
    /** The part content without watermark markup. */
    readonly children: ReadonlyArray<OpenXmlChild>;
}
interface ExtractionState {
    watermark: Watermark | undefined;
    found: boolean;
    imageRelationshipId: string | undefined;
}
function isBlankOrFormatOnly(children: ReadonlyArray<OpenXmlChild>, formatName: string): boolean {
    return children.every((child: OpenXmlChild) => child.kind === 'element' ? isWml(child, formatName) : child.value.trim() === '');
}
function stripWatermarks(
    node: OpenXmlElement,
    insideCell: boolean,
    state: ExtractionState,
    pkg: OpcPackage | undefined,
    partName: PartName
): OpenXmlElement | undefined {
    if (isWml(node, 'pict')) {
        for (const shape of shapesUnderPict(node)) {
            const text: boolean = isTextWatermarkShape(shape);
            if (!text && !isPictureWatermarkShape(shape)) {
                continue;
            }
            state.found = true;
            if (state.watermark === undefined) {
                state.watermark = text ? parseTextWatermark(shape) : parsePictureWatermark(shape, pkg, partName);
                if (state.watermark instanceof PictureWatermark) {
                    state.imageRelationshipId = state.watermark.getParseResidual().imageRelationshipId;
                }
            }
            return undefined;
        }
        return node;
    }
    const kept: OpenXmlChild[] = [];
    let changed: boolean = false;
    for (const child of node.children) {
        if (child.kind !== 'element') {
            kept.push(child);
            continue;
        }
        const next: OpenXmlElement | undefined = stripWatermarks(child, insideCell || isWml(node, 'tc'), state, pkg, partName);
        if (next !== child) {
            changed = true;
        }
        if (next !== undefined) {
            kept.push(next);
        }
    }
    if (!changed) {
        return node;
    }
    if (isWml(node, 'r') && isBlankOrFormatOnly(kept, 'rPr')) {
        return undefined;
    }
    if (isWml(node, 'p') && !insideCell && isBlankOrFormatOnly(kept, 'pPr')) {
        return undefined;
    }
    return { ...node, children: kept };
}
/**
 * Removes recognized watermark shapes from the content of a header or footer part and
 * builds the watermark model from the first one. Further watermark shapes are discarded,
 * and a paragraph or run left without content is dropped.
 *
 * @param {ReadonlyArray<OpenXmlChild>} children - The children of the `w:hdr` / `w:ftr` root.
 * @param {OpcPackage | undefined} pkg - The package used to resolve a picture watermark.
 * @param {PartName} partName - The header or footer part name.
 * @returns {WatermarkExtraction} The watermark and the remaining content.
 * @private
 */
export function extractWatermark(
    children: ReadonlyArray<OpenXmlChild>,
    pkg: OpcPackage | undefined,
    partName: PartName
): WatermarkExtraction {
    const state: ExtractionState = { watermark: undefined, found: false, imageRelationshipId: undefined };
    const root: OpenXmlElement = {
        kind: 'element', namespaceUri: '', localName: '', prefix: '', attributes: [], namespaceDeclarations: [], children
    };
    const stripped: OpenXmlElement | undefined = stripWatermarks(root, false, state, pkg, partName);
    return {
        watermark: state.watermark,
        found: state.found,
        imageRelationshipId: state.imageRelationshipId,
        children: stripped === undefined ? children : stripped.children
    };
}
