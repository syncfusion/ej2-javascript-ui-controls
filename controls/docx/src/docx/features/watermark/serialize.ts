/**
 * Watermark serialization.
 *
 * Generates the watermark VML of each header or footer from its `watermark` on save.
 * Picture media + header-local image relationships are staged as a
 * {@link FeaturePackageLevelPart} applied after header multi-part writes.
 *
 * Canonical emit: the format specification. Washout tokens from
 * PictureWatermark.docx fixture: `gain="19661f"` `blacklevel="22938f"`.
 *
 * @packageDocumentation
 */
import { sha256Hex } from '../../core/compat/sha256';
import { WordDocument, FeaturePartState } from '../document/document';
import { FeaturePackageLevelPart } from '../document/feature-package-level-part';
import { serializeBodyBlocks } from '../document/body-blocks';
import { elementChildren, wmlElement } from '../document/wml';
import { DocxError } from '../../core/errors/docx-error';
import { objectEntries } from '../../core/compat/object-compat';
import { allocateRelationshipId, relationshipsForPart, relationshipsWith, resolveInternalTarget, withAddedPart, withContentTypeOverride, withPartRelationships, OpcPackage, OpcRelationship, PackagePart, PartName, RelationshipId } from '../../core/opc/index';
import { partName, partNameKey } from '../../core/opc/part-name';
import { featureId, FeatureId } from '../../core/registry/feature-registry';
import { parseXml, OpenXmlAttribute, OpenXmlChild, OpenXmlElement } from '../../core/xml/index';
import { headersFootersFor, HeadersFootersCatalog } from '../headers-footers/index';
import { IMAGE_RELATIONSHIP_TYPE, JPEG_CONTENT_TYPE, PNG_CONTENT_TYPE, STRICT_IMAGE_RELATIONSHIP_TYPE, ImageType as PackageImageContentType } from '../images/index';
import { sniffImageContentType, sniffImagePixelDimensions } from '../images/image-sniff';
import { isVml, PICTURE_WATERMARK_ID_PREFIX, PICTURE_WATERMARK_TYPE, TEXT_WATERMARK_ID_PREFIX, TEXT_WATERMARK_TYPE, VML_NS } from './detect';
import { ImageType, WatermarkLayout, WatermarkType, PictureWatermark, PictureWatermarkEffects, TextWatermark, WatermarkShapeResidual, Watermark } from './model';
import {
    cropPercentToVml,
    fontSizeToken,
    horizontalOriginToken,
    normalizeRotation,
    verticalOriginToken,
    WatermarkPlacement
} from './placement';
import { Relationships } from '../../core/opc/relationships';
import { ContentTypeRecord } from '../../core/opc/content-types';
const WATERMARK: FeatureId = featureId('watermark');
/** Office namespace used for `o:title` / washout attrs on `v:imagedata`. */
const OFFICE_NS: string = 'urn:schemas-microsoft-com:office:office';
/** Relationships namespace for `r:id` on `v:imagedata`. */
const R_NS: string = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
/** Image relationship types (transitional + strict). */
const IMAGE_RELATIONSHIP_TYPES: ReadonlyArray<string> = [
    IMAGE_RELATIONSHIP_TYPE,
    STRICT_IMAGE_RELATIONSHIP_TYPE
];
/** Text fallback dimensions (pt) when width/height unset â€” locked by spec. */
const TEXT_FALLBACK_WIDTH_PT: number = 250;
const TEXT_FALLBACK_HEIGHT_PT: number = 100;
/** Canonical dirty text z-index. */
const TEXT_Z_INDEX: string = '-251658752';
/** Canonical dirty picture z-index. */
const PICTURE_Z_INDEX: string = '-1';
/**
 * Verified Word washout tokens from PictureWatermark.docx fixture
 * (`v:imagedata` gain + blacklevel).
 */
const WASHOUT_GAIN: string = '19661f';
const WASHOUT_BLACKLEVEL: string = '22938f';
/** Pending media and relationship operations (mirrored on the feature part). */
interface PendingHeaderImageRel {
    readonly headerPartName: PartName;
    readonly relationship: OpcRelationship;
}
interface PendingHeaderRelRemoval {
    readonly headerPartName: PartName;
    readonly relationshipId: string;
}
interface PendingMediaPart {
    readonly partName: PartName;
    readonly contentType: PackageImageContentType;
    readonly data: Uint8Array;
}
/**
 * Package-level pending state for watermark picture media + header image rels
 * (adds) and post-strip GC (header image rel filters + media removals).
 *
 * Applied in `applyFeaturePackageParts` after HF multi-part writes header XML.
 */
export class WatermarkPackageParts implements FeaturePackageLevelPart {
    private dirtyValue: boolean = false;
    private mediaParts: PendingMediaPart[] = [];
    private headerRels: PendingHeaderImageRel[] = [];
    private headerRelRemovals: PendingHeaderRelRemoval[] = [];
    private mediaRemovals: PartName[] = [];
    /**
     * @returns {boolean} The result.
     * @private
     */
    isDirty(): boolean {
        return this.dirtyValue;
    }
    /**
     * Stage a media part (dedupe by bytes+content type externally).
     *
     * @param {PendingMediaPart} part - The part.
     * @returns {void} Nothing is returned.
     * @private
     */
    stageMedia(part: PendingMediaPart): void {
        this.mediaParts.push(part);
        this.dirtyValue = true;
    }
    /**
     * Stage a header-local image relationship.
     *
     * @param {PartName} headerPartName - The header part name.
     * @param {OpcRelationship} relationship - The relationship.
     * @returns {void} Nothing is returned.
     * @private
     */
    stageHeaderRel(headerPartName: PartName, relationship: OpcRelationship): void {
        this.headerRels.push({ headerPartName, relationship });
        this.dirtyValue = true;
    }
    /**
     * Header-local image relationships staged for a header part (not yet in the package).
     *
     * @param {PartName} headerPartName - The header part name.
     * @returns {OpcRelationship[]} The result.
     * @private
     */
    stagedHeaderRels(headerPartName: PartName): OpcRelationship[] {
        const key: string = partNameKey(headerPartName);
        return this.headerRels.filter((item: PendingHeaderImageRel) => partNameKey(item.headerPartName) === key)
            .map((item: PendingHeaderImageRel) => item.relationship);
    }
    /**
     * Stage removal of a header-local image relationship that no longer has a watermark user.
     *
     * @param {PartName} headerPartName - The header part name.
     * @param {string} relationshipId - The relationship id.
     * @returns {void} Nothing is returned.
     * @private
     */
    stageHeaderRelRemoval(headerPartName: PartName, relationshipId: string): void {
        this.headerRelRemovals.push({ headerPartName, relationshipId });
        this.dirtyValue = true;
    }
    /**
     * Stage media part removal when package-wide unused (Removal rule 8).
     *
     * @param {PartName} name - The name.
     * @returns {void} Nothing is returned.
     * @private
     */
    stageMediaRemoval(name: PartName): void {
        const key: string = partNameKey(name);
        if (this.mediaRemovals.some((existing: PartName) => partNameKey(existing) === key)) {
            return;
        }
        this.mediaRemovals.push(name);
        this.dirtyValue = true;
    }
    /**
     * Clear after successful apply.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    clear(): void {
        this.mediaParts = [];
        this.headerRels = [];
        this.headerRelRemovals = [];
        this.mediaRemovals = [];
        this.dirtyValue = false;
    }
    /**
     * @param {OpcPackage} pkg - The pkg.
     * @returns {OpcPackage} The result.
     * @private
     */
    applyToPackage(pkg: OpcPackage): OpcPackage {
        if (!this.dirtyValue) {
            return pkg;
        }
        let next: OpcPackage = pkg;
        for (const media of this.mediaParts) {
            const packagePart: PackagePart = {
                name: media.partName,
                contentType: media.contentType,
                data: media.data
            };
            next = withAddedPart(next, packagePart);
            next = withContentTypeOverride(next, media.partName, media.contentType);
        }
        // Group header rels by part and merge.
        const byHeader: Map<string, { partName: PartName; rels: OpcRelationship[]; }> = new Map<string, {
            partName: PartName;
            rels: OpcRelationship[];
        }>();
        for (const item of this.headerRels) {
            const key: string = partNameKey(item.headerPartName);
            let bucket: { partName: PartName; rels: OpcRelationship[]; } = byHeader.get(key);
            if (bucket === undefined) {
                bucket = { partName: item.headerPartName, rels: [] };
                byHeader.set(key, bucket);
            }
            bucket.rels.push(item.relationship);
        }
        for (const bucket of byHeader.values()) {
            const existing: Relationships = relationshipsForPart(next, bucket.partName);
            const used: Set<RelationshipId> = new Set(existing.items.map((r: OpcRelationship) => r.id));
            const merged: OpcRelationship[] = [...existing.items];
            for (const rel of bucket.rels) {
                if (merged.some((item: OpcRelationship) => item.type === rel.type && item.target === rel.target)) {
                    continue;
                }
                let id: RelationshipId = rel.id;
                while (used.has(id)) {
                    id = allocateRelationshipId(used);
                }
                used.add(id);
                merged.push({ ...rel, id });
            }
            next = withPartRelationships(next, bucket.partName, relationshipsWith(merged, existing.opaque));
        }
        for (const removal of this.headerRelRemovals) {
            next = withFilteredPartRelationshipsLocal(
                next,
                removal.headerPartName,
                (rel: OpcRelationship) => rel.id !== removal.relationshipId
            );
        }
        // Drop media only when no relationship in the package references it.
        for (const mediaName of this.mediaRemovals) {
            if (mediaPartIsReferenced(next, mediaName)) {
                continue;
            }
            next = withRemovedPartLocal(next, mediaName);
            next = withRemovedContentTypeOverrideLocal(next, mediaName);
        }
        this.clear();
        return next;
    }
}
function isImageRelationshipType(type: string): boolean {
    return IMAGE_RELATIONSHIP_TYPES.indexOf(type) !== -1;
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
function mediaPartIsReferenced(pkg: OpcPackage, mediaName: PartName): boolean {
    const mediaKey: string = partNameKey(mediaName);
    const check: (rel: OpcRelationship, source?: PartName) => boolean = (rel: OpcRelationship, source?: PartName): boolean => {
        if (rel.targetMode === 'External') {
            return false;
        }
        try {
            // Package Relationships resolve with omitted source (not partName('/')).
            return partNameKey(resolveInternalTarget(rel.target, source)) === mediaKey;
        }
        catch {
            return false;
        }
    };
    for (const rel of pkg.packageRelationships.items) {
        if (check(rel)) {
            return true;
        }
    }
    for (const set of pkg.partRelationships) {
        for (const rel of set.relationships.items) {
            if (check(rel, set.source)) {
                return true;
            }
        }
    }
    return false;
}
function packagePartsFor(document: WordDocument): WatermarkPackageParts {
    const existing: FeaturePartState = document.featurePart(WATERMARK);
    if (existing instanceof WatermarkPackageParts) {
        return existing;
    }
    const created: WatermarkPackageParts = new WatermarkPackageParts();
    document.setFeaturePart(WATERMARK, created);
    return created;
}
/**
 * Part-name keys of every part in the package.
 *
 * @param {WordDocument} document - The document.
 * @returns {Set<string>} The keys.
 */
function usedPartNameKeys(document: WordDocument): Set<string> {
    const used: Set<string> = new Set<string>();
    for (const part of document.opcPackage().parts) {
        used.add(partNameKey(part.name));
    }
    return used;
}
function vAttr(localName: string, value: string): OpenXmlAttribute {
    return { namespaceUri: '', localName, prefix: '', value };
}
function vElement(localName: string, options?: {
    readonly attributes?: ReadonlyArray<OpenXmlAttribute>;
    readonly children?: ReadonlyArray<OpenXmlChild>;
    readonly namespaceDeclarations?: OpenXmlElement['namespaceDeclarations'];
}): OpenXmlElement {
    let ts330: any; let ts331: any; let ts332: any;
    return {
        kind: 'element',
        namespaceUri: VML_NS,
        localName,
        prefix: 'v',
        attributes: ((ts330 = options == null ? undefined : options.attributes), ts330 != null ? ts330 : []),
        namespaceDeclarations: ((ts331 = options == null ? undefined : options.namespaceDeclarations), ts331 != null ? ts331 : []),
        children: ((ts332 = options == null ? undefined : options.children), ts332 != null ? ts332 : [])
    };
}
function formatPt(value: number): string {
    if (Number.isInteger(value)) {
        return String(value);
    }
    // Trim excessive float noise while keeping precision for scaled sizes.
    return String(Math.round(value * 1000) / 1000);
}
function textRotationDegrees(model: TextWatermark): number {
    const custom: number = model.getCustomRotationDegrees();
    if (custom !== undefined) {
        return custom;
    }
    return model.layout === WatermarkLayout.Horizontal ? 0 : 315;
}
function textWidthHeight(model: TextWatermark): {
    width: number;
    height: number;
} {
    // DocIO: explicit size, else the measured size x 0.6934 / x 0.67 (2 dp). Empty text measures
    // to nothing, so the legacy 250 x 100 box keeps the shape well-formed.
    const measured: { width: number; height: number; } = model.getMeasuredBox();
    const measuredWidth: number = measured.width > 0 ? Math.round(measured.width * 100) / 100 : TEXT_FALLBACK_WIDTH_PT;
    const measuredHeight: number = measured.height > 0 ? Math.round(measured.height * 100) / 100 : TEXT_FALLBACK_HEIGHT_PT;
    const width: number = model.width != null ? model.width : measuredWidth;
    const height: number = model.height != null ? model.height : measuredHeight;
    return { width, height };
}
function buildTextStyle(model: TextWatermark): string {
    const { width, height } = textWidthHeight(model);
    const rotation: number = textRotationDegrees(model);
    const placement: WatermarkPlacement = model.getPlacement();
    // DocIO `SerializeTextStyleAttribute` order. `position` is always absolute (wrap Behind).
    const parts: string[] = [
        'position:absolute',
        `margin-left:${formatPt(placement.horizontalPosition)}pt`,
        `margin-top:${formatPt(placement.verticalPosition)}pt`,
        `width:${formatPt(width)}pt`,
        `height:${formatPt(height)}pt`
    ];
    if (rotation !== 0) {
        parts.push(`rotation:${formatPt(rotation)}`);
    }
    parts.push(`mso-position-horizontal-relative:${horizontalOriginToken(placement.horizontalOrigin)}`);
    parts.push(`mso-position-vertical-relative:${verticalOriginToken(placement.verticalOrigin)}`);
    if (placement.horizontalAlignment !== 'None') {
        parts.push(`mso-position-horizontal:${placement.horizontalAlignment.toLowerCase()}`);
    }
    if (placement.verticalAlignment !== 'None') {
        parts.push(`mso-position-vertical:${placement.verticalAlignment.toLowerCase()}`);
    }
    if (!placement.visible) {
        parts.push('visibility:hidden');
    }
    parts.push(`z-index:${placement.zIndex === undefined ? TEXT_Z_INDEX : String(placement.zIndex)}`);
    return parts.join(';');
}
function buildTextpathStyle(model: TextWatermark): string {
    const font: string = model.fontName.split(String.fromCharCode(0)).join('').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    return `font-family:"${font}";font-size:${fontSizeToken(model.size, formatPt)}`;
}
function mergeResidualShapeAttrs(
    base: OpenXmlAttribute[],
    residual: WatermarkShapeResidual | undefined,
    skip: ReadonlySet<string>
): OpenXmlAttribute[] {
    if ((residual == null ? undefined : residual.extraShapeAttributes) === undefined) {
        return base;
    }
    const out: OpenXmlAttribute[] = [...base];
    const present: Set<string> = new Set(base.map((a: OpenXmlAttribute) => a.localName));
    for (const [name, value] of objectEntries(residual.extraShapeAttributes)) {
        if (skip.has(name) || present.has(name)) {
            continue;
        }
        out.push(vAttr(name, value));
        present.add(name);
    }
    return out;
}
function residualExtraChildren(residual: WatermarkShapeResidual | undefined): OpenXmlChild[] {
    if ((residual == null ? undefined : residual.extraChildXml) === undefined || residual.extraChildXml.length === 0) {
        return [];
    }
    const children: OpenXmlChild[] = [];
    for (const xml of residual.extraChildXml) {
        try {
            children.push(parseXml(xml));
        }
        catch {
            // Skip unparsable residual fragments rather than fail save.
        }
    }
    return children;
}
function buildTextPict(model: TextWatermark, shapeId: string): OpenXmlElement {
    const residual: WatermarkShapeResidual = model.getParseResidual();
    const skip: Set<string> = new Set([
        'id',
        'type',
        'style',
        'fillcolor',
        'stroked',
        'filled'
    ]);
    const attrs: OpenXmlAttribute[] = mergeResidualShapeAttrs([
        vAttr('id', shapeId),
        vAttr('type', TEXT_WATERMARK_TYPE),
        vAttr('style', buildTextStyle(model)),
        vAttr('fillcolor', model.color),
        vAttr('stroked', 'f')
    ], residual, skip);
    const children: OpenXmlChild[] = [];
    // Dirty opacity: true â†’ exact .5; false â†’ verified full opacity="1" (overrides residual
    // transparency and round-trips through parse as Opaque, not Unknown/absent).
    // DocIO: Semitransparent writes `v:fill opacity=".5"`; otherwise no `v:fill` (parse reads absent as opaque).
    if (model.semitransparent) {
        children.push(vElement('fill', { attributes: [vAttr('opacity', '.5')] }));
    }
    // DocIO: `string` is omitted for blank text; NUL characters are stripped from text and font name.
    const textpathAttributes: OpenXmlAttribute[] = [vAttr('on', 't')];
    const cleanText: string = model.text.split(String.fromCharCode(0)).join('');
    if (cleanText.replace(/ /g, '') !== '') {
        textpathAttributes.push(vAttr('string', cleanText));
    }
    textpathAttributes.push(vAttr('style', buildTextpathStyle(model)));
    children.push(vElement('textpath', { attributes: textpathAttributes }));
    // Residual extra children that are not fill/textpath (already owned).
    for (const child of residualExtraChildren(residual)) {
        if (child.kind === 'element' && isVml(child, 'fill')) {
            // Owned by dirty semitransparent path â€” skip residual fill when dirty controls opacity.
            continue;
        }
        if (child.kind === 'element' && isVml(child, 'textpath')) {
            continue;
        }
        children.push(child);
    }
    const shape: OpenXmlElement = vElement('shape', {
        attributes: attrs,
        children,
        namespaceDeclarations: [
            { prefix: 'v', namespaceUri: VML_NS },
            { prefix: 'o', namespaceUri: OFFICE_NS },
            { prefix: 'r', namespaceUri: R_NS }
        ]
    });
    return wmlElement('pict', { children: [shape] });
}
function pictureBaseSizePt(model: PictureWatermark): {
    width: number;
    height: number;
} {
    const bytes: Uint8Array = model.imageData;
    if (bytes !== undefined) {
        const pixels: { width: number; height: number; } = sniffImagePixelDimensions(bytes);
        if (pixels !== undefined) {
            // 96 DPI: px * 72/96 = px * 0.75
            return { width: pixels.width * 0.75, height: pixels.height * 0.75 };
        }
    }
    // Fallback when dimensions unknown.
    return { width: 100, height: 100 };
}
/**
 * Scaling matrix (requirement):
 * - neither explicit W/H â†’ base * scaling/100
 * - only width â†’ width + height from aspect (no scale on width)
 * - only height â†’ symmetric
 * - both explicit â†’ neither scaled
 *
 * @param {PictureWatermark} model - The model.
 * @returns {Object} The result.
 */
function pictureWidthHeight(model: PictureWatermark): {
    width: number;
    height: number;
} {
    const base: { width: number; height: number; } = pictureBaseSizePt(model);
    const explicitWidth: number = model.width;
    const explicitHeight: number = model.height;
    if (explicitWidth !== undefined && explicitHeight !== undefined) {
        return { width: explicitWidth, height: explicitHeight };
    }
    if (explicitWidth !== undefined) {
        const aspect: number = base.height / (base.width === 0 ? 1 : base.width);
        return { width: explicitWidth, height: explicitWidth * aspect };
    }
    if (explicitHeight !== undefined) {
        const aspect: number = base.width / (base.height === 0 ? 1 : base.height);
        return { width: explicitHeight * aspect, height: explicitHeight };
    }
    const scale: number = model.scaling / 100;
    return { width: base.width * scale, height: base.height * scale };
}
function buildPictureStyle(model: PictureWatermark): string {
    const { width, height } = pictureWidthHeight(model);
    const placement: WatermarkPlacement = model.getPlacement();
    // DocIO `SerializeShapePictStyle` order; origins equal to the WPicture defaults are omitted.
    const parts: string[] = [
        'position:absolute',
        `margin-left:${formatPt(placement.horizontalPosition)}pt`,
        `margin-top:${formatPt(placement.verticalPosition)}pt`,
        `width:${formatPt(width)}pt`,
        `height:${formatPt(height)}pt`
    ];
    const rotation: number = model.getEffects().rotation;
    if (rotation !== 0) {
        parts.push(`rotation:${String(Math.trunc(normalizeRotation(rotation)))}`);
    }
    if (placement.horizontalOrigin !== 'Column') {
        parts.push(`mso-position-horizontal-relative:${horizontalOriginToken(placement.horizontalOrigin)}`);
    }
    if (placement.verticalOrigin !== 'Paragraph') {
        parts.push(`mso-position-vertical-relative:${verticalOriginToken(placement.verticalOrigin)}`);
    }
    if (placement.horizontalAlignment !== 'None') {
        parts.push(`mso-position-horizontal:${placement.horizontalAlignment.toLowerCase()}`);
    }
    if (placement.verticalAlignment !== 'None') {
        parts.push(`mso-position-vertical:${placement.verticalAlignment.toLowerCase()}`);
    }
    parts.push(`z-index:${placement.zIndex === undefined ? PICTURE_Z_INDEX : String(placement.zIndex)}`);
    parts.push(placement.visible ? 'visibility:visible' : 'visibility:hidden');
    return parts.join(';');
}
function resolvePictureContentType(model: PictureWatermark): PackageImageContentType {
    const bytes: Uint8Array = model.imageData;
    if (bytes === undefined || bytes.byteLength === 0) {
        throw new DocxError('content/invalid-image', 'Picture watermark has no image bytes to serialize');
    }
    const sniffed: PackageImageContentType = sniffImageContentType(bytes);
    if (sniffed !== undefined) {
        return sniffed;
    }
    if (model.imageType === ImageType.Jpeg) {
        return JPEG_CONTENT_TYPE;
    }
    if (model.imageType === ImageType.Png) {
        return PNG_CONTENT_TYPE;
    }
    throw new DocxError('content/invalid-image', 'Picture watermark image bytes are not a supported JPEG or PNG payload');
}
function sha256(data: Uint8Array): string {
    return sha256Hex(data);
}
function allocateImagePartName(contentType: PackageImageContentType, used: ReadonlySet<string>): PartName {
    const ext: string = contentType === JPEG_CONTENT_TYPE ? 'jpeg' : 'png';
    let index: number = 1;
    while (used.has(partNameKey(partName(`/word/media/image${String(index)}.${ext}`)))) {
        index += 1;
    }
    return partName(`/word/media/image${String(index)}.${ext}`);
}
function relativeMediaTarget(partNameValue: PartName): string {
    // Header is under /word/; media target is relative: media/imageN.ext
    return partNameValue.slice('/word/'.length);
}
function buildPicturePict(model: PictureWatermark, shapeId: string, imageRelId: string): OpenXmlElement {
    const residual: WatermarkShapeResidual = model.getParseResidual();
    const skip: Set<string> = new Set(['id', 'type', 'style', 'filled', 'stroked', 'fillcolor']);
    const attrs: OpenXmlAttribute[] = mergeResidualShapeAttrs([
        vAttr('id', shapeId),
        vAttr('type', PICTURE_WATERMARK_TYPE),
        vAttr('style', buildPictureStyle(model)),
        vAttr('filled', 'f'),
        vAttr('stroked', 'f')
    ], residual, skip);
    const effects: PictureWatermarkEffects = model.getEffects();
    const imageAttrs: OpenXmlAttribute[] = [
        { namespaceUri: R_NS, localName: 'id', prefix: 'r', value: imageRelId },
        { namespaceUri: OFFICE_NS, localName: 'title', prefix: 'o', value: effects.title }
    ];
    const cropAttributes: ReadonlyArray<[string, number]> = [
        ['croptop', effects.cropTop],
        ['cropbottom', effects.cropBottom],
        ['cropleft', effects.cropLeft],
        ['cropright', effects.cropRight]
    ];
    for (const [name, percent] of cropAttributes) {
        const cropValue: string | undefined = cropPercentToVml(percent);
        if (cropValue !== undefined) {
            imageAttrs.push(vAttr(name, cropValue));
        }
    }
    if (model.washout) {
        imageAttrs.push(vAttr('gain', WASHOUT_GAIN));
        imageAttrs.push(vAttr('blacklevel', WASHOUT_BLACKLEVEL));
    }
    if (effects.grayscale) {
        imageAttrs.push(vAttr('grayscale', 't'));
    }
    if (effects.bilevel) {
        imageAttrs.push(vAttr('bilevel', 't'));
    }
    const children: OpenXmlChild[] = [
        vElement('imagedata', { attributes: imageAttrs })
    ];
    for (const child of residualExtraChildren(residual)) {
        if (child.kind === 'element' && isVml(child, 'imagedata')) {
            continue;
        }
        children.push(child);
    }
    const shape: OpenXmlElement = vElement('shape', {
        attributes: attrs,
        children,
        namespaceDeclarations: [
            { prefix: 'v', namespaceUri: VML_NS },
            { prefix: 'o', namespaceUri: OFFICE_NS },
            { prefix: 'r', namespaceUri: R_NS }
        ]
    });
    return wmlElement('pict', { children: [shape] });
}
function allocateShapeId(prefix: string, used: Set<string>): string {
    let n: number = 1;
    while (used.has(`${prefix}${String(n)}`)) {
        n += 1;
    }
    const id: string = `${prefix}${String(n)}`;
    used.add(id);
    return id;
}
interface MediaState {
    readonly usedPartNames: Set<string>;
    readonly stagedByKey: Map<string, PartName>;
}
/**
 * Resolves the header-local image relationship of a picture watermark, staging the media part and
 * the relationship when the package does not have them yet.
 *
 * @param {WordDocument} document - The document.
 * @param {MediaState} media - The media staging state.
 * @param {PictureWatermark} model - The picture watermark.
 * @param {PartName} headerPartName - The header part name.
 * @returns {RelationshipId} The relationship id.
 */
function pictureRelationshipId(
    document: WordDocument,
    media: MediaState,
    model: PictureWatermark,
    headerPartName: PartName
): RelationshipId {
    const contentType: PackageImageContentType = resolvePictureContentType(model);
    const data: Uint8Array = model.imageData;
    const pkg: OpcPackage = document.opcPackage();
    const packageParts: WatermarkPackageParts = packagePartsFor(document);
    const hash: string = sha256(data);
    const mediaKey: string = `${contentType}:${hash}`;
    let mediaPartName: PartName | undefined = media.stagedByKey.get(mediaKey);
    if (mediaPartName === undefined) {
        // Reuse an existing media part with the same bytes.
        for (const part of pkg.parts) {
            if (part.contentType === contentType && String(part.name).includes('/word/media/') &&
                part.data.byteLength === data.byteLength && sha256(part.data) === hash) {
                mediaPartName = part.name;
                break;
            }
        }
    }
    if (mediaPartName === undefined) {
        mediaPartName = allocateImagePartName(contentType, media.usedPartNames);
        media.usedPartNames.add(partNameKey(mediaPartName));
        packageParts.stageMedia({ partName: mediaPartName, contentType, data });
    }
    media.stagedByKey.set(mediaKey, mediaPartName);
    const target: string = relativeMediaTarget(mediaPartName);
    const existing: ReadonlyArray<OpcRelationship> = relationshipsForPart(pkg, headerPartName).items;
    const staged: OpcRelationship[] = packageParts.stagedHeaderRels(headerPartName);
    const match: OpcRelationship | undefined = [...existing, ...staged].find(
        (r: OpcRelationship) => r.type === IMAGE_RELATIONSHIP_TYPE && r.target === target
    );
    if (match !== undefined) {
        return match.id;
    }
    const used: Set<RelationshipId> = new Set<RelationshipId>([...existing, ...staged].map((r: OpcRelationship) => r.id));
    const relId: RelationshipId = allocateRelationshipId(used);
    packageParts.stageHeaderRel(headerPartName, {
        id: relId,
        type: IMAGE_RELATIONSHIP_TYPE,
        target,
        extraAttributes: [],
        children: []
    });
    return relId;
}
function referencesRelationship(node: OpenXmlElement, relationshipId: string): boolean {
    for (const a of node.attributes) {
        if (a.namespaceUri === R_NS && a.value === relationshipId) {
            return true;
        }
    }
    return elementChildren(node).some((child: OpenXmlElement) => referencesRelationship(child, relationshipId));
}
/**
 * Drops the image relationship (and, when nothing else uses it, the media part) of a watermark picture that
 * the part no longer holds.
 *
 * @param {WordDocument} document - The document.
 * @param {WatermarkPart} part - The watermark part.
 * @param {string} relationshipId - The relationship id.
 * @returns {void} Nothing is returned.
 */
function stageRelationshipRemoval(
    document: WordDocument,
    part: WatermarkPart,
    relationshipId: string
): void {
    if (serializeBodyBlocks(part.blocks).some((element: OpenXmlElement) => referencesRelationship(element, relationshipId))) {
        return;
    }
    const pkg: OpcPackage = document.opcPackage();
    const packageParts: WatermarkPackageParts = packagePartsFor(document);
    const relationship: OpcRelationship | undefined = relationshipsForPart(pkg, part.partName).items.find(
        (r: OpcRelationship) => r.id === relationshipId && isImageRelationshipType(r.type)
    );
    if (relationship === undefined) {
        return;
    }
    packageParts.stageHeaderRelRemoval(part.partName, relationshipId);
    try {
        packageParts.stageMediaRemoval(resolveInternalTarget(relationship.target, part.partName));
    }
    catch {
        // Unresolvable target: the relationship is dropped, there is no media part to remove.
    }
}
type WatermarkPart = ReturnType<HeadersFootersCatalog['watermarkParts']>[number];
/**
 * Generates the watermark VML of every header and footer from its `watermark`.
 *
 * Called from the feature materialize handler before multi-part apply. A part without a
 * watermark is written without watermark VML; the image relationship and media of a removed or
 * replaced picture watermark are dropped when nothing else uses them.
 *
 * @param {WordDocument} document - The document.
 * @returns {void} Nothing is returned.
 * @private
 */
export function materializeWatermarks(document: WordDocument): void {
    let catalog: HeadersFootersCatalog;
    try {
        catalog = headersFootersFor(document);
    }
    catch {
        // Headers/footers are not registered: there is no header or footer to write.
        return;
    }
    const media: MediaState = { usedPartNames: usedPartNameKeys(document), stagedByKey: new Map<string, PartName>() };
    const usedShapeIds: Set<string> = new Set<string>();
    for (const part of catalog.watermarkParts()) {
        const watermark: Watermark | undefined = part.watermark;
        let relationshipId: RelationshipId | undefined;
        if (watermark !== undefined && watermark.type === WatermarkType.TextWatermark) {
            part.watermarkPict = buildTextPict(watermark as TextWatermark, allocateShapeId(TEXT_WATERMARK_ID_PREFIX, usedShapeIds));
        }
        else if (watermark !== undefined && watermark.type === WatermarkType.PictureWatermark) {
            const picture: PictureWatermark = watermark as PictureWatermark;
            relationshipId = pictureRelationshipId(document, media, picture, part.partName);
            part.watermarkPict = buildPicturePict(picture, allocateShapeId(PICTURE_WATERMARK_ID_PREFIX, usedShapeIds), relationshipId);
        }
        else {
            part.watermarkPict = undefined;
        }
        const loaded: string | undefined = part.loadedWatermarkImageRelId;
        if (loaded !== undefined && loaded !== relationshipId) {
            stageRelationshipRemoval(document, part, loaded);
        }
        part.loadedWatermarkImageRelId = relationshipId;
    }
}
/**
 * Load empty/clean package parts for registration.
 *
 * @param {OpcPackage} _pkg - The  pkg.
 * @returns {WatermarkPackageParts} The result.
 * @private
 */
export function loadWatermarkPackageParts(_pkg: OpcPackage): WatermarkPackageParts {
    void _pkg;
    return new WatermarkPackageParts();
}
