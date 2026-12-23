/**
 * Shape fragments: a library-owned, opaque, JSON-serializable copy of one shape (clipboard payload).
 *
 * @remarks
 * Export ({@link Shape.toFragment}) clones the shape element with its inherited namespace context, rewrites every
 * relationship reference to a fragment-local key and carries the image bytes (base64) and external hyperlink targets
 * the shape needs. Import ({@link ShapeCollection.addFragment}) parses the markup, allocates fresh drawing ids, adds
 * (or reuses) media parts and relationships on the target slide and appends the new shape.
 *
 * Supported kinds: text boxes and auto shapes (`p:sp`), connectors and lines (`p:cxnSp`), pictures (`p:pic`),
 * tables (inline `a:tbl` graphic frames) and groups of those. Refused: placeholders, charts, OLE objects, SmartArt,
 * content parts, any other graphic frame, shapes targeted by animation (unless allowed), and anything that references
 * a relationship other than an embedded image or an external hyperlink.
 *
 * Citation: Transitional `pml.xsd` `CT_GroupShape` child choice (`sp`, `grpSp`, `graphicFrame`, `cxnSp`, `pic`,
 * `contentPart`); `dml-main.xsd` `CT_NonVisualDrawingProps` (`@id`, `@name`), `CT_Connection` (`@id`), `CT_Blip`
 * (`r:embed`, `r:link`), `CT_Hyperlink` (`r:id`).
 *
 * @packageDocumentation
 */
import { _decode } from '../errors';
import { IMAGE_REL_TYPE } from '../package/constants';
import { PackagePart } from '../package/package-model';
import { allocateNextRelationshipId } from '../package/allocate-relationship-id';
import { PackageRelationship } from '../package/relationships';
import { relativeTarget } from '../package/paths';
import { enforcePictureMediaInsertLimits } from '../pictures/media-data';
import { findSlideRelationship, PictureMediaAccess, PictureMediaWriteAccess } from '../pictures/media-access';
import { readShapeXfrm } from '../resolve/read-xfrm';
import { InvalidPackageError, PackageLimitError } from '../security/errors';
import { SecurityLimits } from '../security/limits';
import { hasAnimationTargets } from '../slideimplementation/animation-targets';
import { OFFICE_REL_ATTR_NS, PML_NS } from '../presentation/constants';
import { DRAWINGML_TABLE_URI } from '../presentation/shapetype';
import { cloneScopedElement, ScopedCloneError } from '../xml/clone-scoped-element';
import { OoxmlAttribute, OoxmlElement, OoxmlText, parseXml, serializeXml } from '../xml/index';
import { findSpTree } from './add-text-box';
import { buildCreationIdExtLst, creationIdGuid } from './creation-id';
import { DML_NS } from './constants';
import { asMutable, findChild, getAttr } from './dom-utils';
import { allocateNextDrawingElementId, ST_DRAWING_ELEMENT_ID_MAX } from './drawing-element-id';
import { Shape, ShapeElementKind } from './shape';
import { walkElements } from './tree-detach';
import { walkSlideShapeTree } from './walk';
import { writeShapeXfrmPoints } from './write-xfrm';

/** Marker stored in {@link ShapeFragment.format}. */
export const SHAPE_FRAGMENT_FORMAT: string = 'ej2-pptx-shape-fragment';
/** Current fragment schema version. */
export const SHAPE_FRAGMENT_VERSION: number = 1;

/** Kinds of top-level shape a fragment can hold. */
export type ShapeFragmentKind = 'sp' | 'cxnSp' | 'pic' | 'grpSp' | 'graphicFrame';

/** One image payload carried by a fragment. */
export interface ShapeFragmentMedia {
    /** Fragment-local key referenced from the markup; never a package relationship id. */
    readonly key: string;
    /** Image content type, for example `image/png`. */
    readonly contentType: string;
    /** File extension without a dot, for example `png`. */
    readonly extension: string;
    /** Image octets as a base64 string. */
    readonly data: string;
}

/** One external hyperlink target carried by a fragment. */
export interface ShapeFragmentLink {
    /** Fragment-local key referenced from the markup. */
    readonly key: string;
    /** Hyperlink target as authored (never fetched). */
    readonly target: string;
}

/**
 * Opaque, plain-data copy of one shape, safe for `JSON.stringify` / `JSON.parse`.
 *
 * @remarks
 * Treat every member except `kind` and `name` as private to the library. A fragment is independent of the
 * presentation it came from and can be added to the same slide, another slide or another presentation.
 */
export interface ShapeFragment {
    readonly format: string;
    readonly version: number;
    /** Kind of the top-level shape. */
    readonly kind: ShapeFragmentKind;
    /** Name of the top-level shape (kept on import). */
    readonly name: string;
    /** Namespace URI of the shape element (transitional or strict PresentationML). */
    readonly namespace: string;
    /** Serialized shape markup. */
    readonly xml: string;
    /** Embedded images referenced by the markup. */
    readonly media: ReadonlyArray<ShapeFragmentMedia>;
    /** External hyperlink targets referenced by the markup. */
    readonly links: ReadonlyArray<ShapeFragmentLink>;
}

/** Options for {@link Shape.toFragment}. */
export interface ShapeFragmentOptions {
    /**
     * Copy a shape that animation targets. The animation itself is not carried.
     *
     * @defaultValue false
     */
    readonly allowAnimated?: boolean;
}

/** Options for {@link ShapeCollection.addFragment}. */
export interface AddFragmentOptions {
    /** Horizontal offset in points added to the shape's own position. @defaultValue 0 */
    readonly offsetX?: number;
    /** Vertical offset in points added to the shape's own position. @defaultValue 0 */
    readonly offsetY?: number;
}

const RELATIONSHIP_NAMESPACES: ReadonlyArray<string> = [
    OFFICE_REL_ATTR_NS,
    'http://purl.oclc.org/ooxml/officeDocument/relationships'
];
const HYPERLINK_REL_TYPE_SUFFIX: string = '/relationships/hyperlink';
const HYPERLINK_REL_TYPE: string = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink';
const SHAPE_ELEMENT_NAMES: ReadonlyArray<string> = ['sp', 'grpSp', 'pic', 'cxnSp', 'graphicFrame', 'contentPart'];
const TOP_LEVEL_KINDS: ReadonlyArray<string> = ['sp', 'cxnSp', 'pic', 'grpSp', 'graphicFrame'];
const MAX_FRAGMENT_XML_CHARS: number = 16 * 1024 * 1024;
const BASE64_ALPHABET: string = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/**
 * @param {Uint8Array} bytes - Octets.
 * @returns {string} Base64 text.
 */
function bytesToBase64(bytes: Uint8Array): string {
    const parts: string[] = [];
    for (let i: number = 0; i < bytes.length; i += 3) {
        const b0: number = bytes[i];
        const hasB1: boolean = i + 1 < bytes.length;
        const hasB2: boolean = i + 2 < bytes.length;
        const b1: number = hasB1 ? bytes[i + 1] : 0;
        const b2: number = hasB2 ? bytes[i + 2] : 0;
        parts.push(BASE64_ALPHABET.charAt(b0 >> 2));
        parts.push(BASE64_ALPHABET.charAt(((b0 & 3) << 4) | (b1 >> 4)));
        parts.push(hasB1 ? BASE64_ALPHABET.charAt(((b1 & 15) << 2) | (b2 >> 6)) : '=');
        parts.push(hasB2 ? BASE64_ALPHABET.charAt(b2 & 63) : '=');
    }
    return parts.join('');
}

/**
 * @param {OoxmlElement} el - Element.
 * @returns {boolean} Whether the element is a drawing-tree shape node.
 */
function isShapeNode(el: OoxmlElement): boolean {
    return SHAPE_ELEMENT_NAMES.indexOf(el.localName) >= 0 && (el.namespaceUri === PML_NS ||
        el.namespaceUri === 'http://purl.oclc.org/ooxml/presentationml/main');
}

/**
 * @param {OoxmlElement} el - Shape node.
 * @returns {boolean} Whether it carries a `p:ph` under its non-visual properties.
 */
function hasPlaceholder(el: OoxmlElement): boolean {
    for (let i: number = 0; i < el.children.length; i++) {
        const nv: OoxmlElement | OoxmlText = el.children[i];
        if (nv.kind === 'element' && /^nv/.test(nv.localName)) {
            const nvPr: OoxmlElement | undefined = findChild(nv, nv.namespaceUri, 'nvPr');
            if (nvPr !== undefined && findChild(nvPr, nvPr.namespaceUri, 'ph') !== undefined) {
                return true;
            }
        }
    }
    return false;
}

/**
 * @param {OoxmlElement} frame - `p:graphicFrame`.
 * @returns {boolean} Whether it holds an inline table.
 */
function isTableFrame(frame: OoxmlElement): boolean {
    const graphic: OoxmlElement | undefined = findChild(frame, DML_NS, 'graphic');
    const data: OoxmlElement | undefined = graphic === undefined ? undefined : findChild(graphic, DML_NS, 'graphicData');
    return data !== undefined && getAttr(data, '', 'uri') === DRAWINGML_TABLE_URI;
}

/**
 * Throws when any shape node under `top` (inclusive) is not a supported kind.
 *
 * @param {OoxmlElement} top - Shape element.
 * @param {string | undefined} partName - Diagnostic part.
 * @returns {void} Nothing.
 */
function assertSupportedTree(top: OoxmlElement, partName: string | undefined): void {
    walkElements(top, (el: OoxmlElement): void => {
        if (!isShapeNode(el)) {
            return;
        }
        const where: string = el === top ? 'The shape' : 'A shape inside the group';
        if (el.localName === 'contentPart') {
            throw new InvalidPackageError(`${where} is an ink or content part and cannot be copied`, { partName });
        }
        if (el.localName === 'graphicFrame' && !isTableFrame(el)) {
            throw new InvalidPackageError(`${where} is a chart, SmartArt, OLE object or other graphic frame and cannot be copied; ` +
                'only tables are supported', { partName });
        }
        if (hasPlaceholder(el)) {
            throw new InvalidPackageError(`${where} is a placeholder; placeholders cannot be copied`, { partName });
        }
    });
}

/**
 * @param {OoxmlElement} top - Shape element.
 * @returns {string[]} Every `cNvPr/@id` under the shape, document order.
 */
function collectIds(top: OoxmlElement): string[] {
    const ids: string[] = [];
    walkElements(top, (el: OoxmlElement): void => {
        if (el.localName === 'cNvPr') {
            const id: string | undefined = getAttr(el, '', 'id');
            if (id !== undefined) {
                ids.push(id);
            }
        }
    });
    return ids;
}

/**
 * @param {OoxmlElement} node - Element to mutate.
 * @param {string} name - Unprefixed attribute name.
 * @param {string} value - New value.
 * @returns {void} Nothing.
 */
function replaceAttribute(node: OoxmlElement, name: string, value: string): void {
    const attributes: OoxmlAttribute[] = asMutable(node).attributes as OoxmlAttribute[];
    for (let i: number = 0; i < attributes.length; i++) {
        if (attributes[i].namespaceUri === '' && attributes[i].localName === name) {
            attributes[i] = { ...attributes[i], value };
        }
    }
}

/**
 * @param {OoxmlElement} parent - Parent.
 * @param {OoxmlElement} child - Child to remove.
 * @returns {void} Nothing.
 */
function detach(parent: OoxmlElement, child: OoxmlElement): void {
    const children: Array<OoxmlElement | OoxmlText> = asMutable(parent).children;
    const index: number = children.indexOf(child);
    if (index >= 0) {
        children.splice(index, 1);
    }
}

/**
 * @param {OoxmlAttribute} attribute - Attribute.
 * @returns {boolean} Whether the attribute is a relationship-id reference.
 */
function isRelationshipAttribute(attribute: OoxmlAttribute): boolean {
    return RELATIONSHIP_NAMESPACES.indexOf(attribute.namespaceUri) >= 0;
}

/**
 * @param {string} value - Hyperlink target.
 * @returns {boolean} Whether the target uses a script-like scheme.
 */
function isScriptLikeTarget(value: string): boolean {
    return /^\s*(javascript|vbscript|data):/i.test(value);
}

/**
 * Builds the fragment for one shape.
 *
 * @internal
 * @param {Shape} shape - Shape handle from a slide walk.
 * @param {ShapeFragmentOptions | undefined} options - Export options.
 * @returns {ShapeFragment} Plain-data fragment.
 */
export function exportShapeFragment(shape: Shape, options?: ShapeFragmentOptions): ShapeFragment {
    const partName: string | undefined = shape.getPartName();
    const root: OoxmlElement | undefined = shape.getHostRoot();
    const el: OoxmlElement = shape.getHostElement();
    if (root === undefined) {
        throw new InvalidPackageError('The shape is detached from a slide and cannot be copied', { partName });
    }
    const kind: ShapeElementKind = shape.elementKind;
    if (TOP_LEVEL_KINDS.indexOf(kind) < 0) {
        throw new InvalidPackageError(`Shape kind "${kind}" cannot be copied`, { partName });
    }
    assertSupportedTree(el, partName);
    const allowAnimated: boolean = options !== undefined && options.allowAnimated === true;
    if (!allowAnimated) {
        const ids: string[] = collectIds(el);
        for (let i: number = 0; i < ids.length; i++) {
            if (/^\d+$/.test(ids[i]) && hasAnimationTargets(root, Number(ids[i]))) {
                throw new InvalidPackageError(`Shape id "${ids[i]}" is targeted by an animation and cannot be copied; ` +
                    'pass allowAnimated to copy it without the animation', { partName });
            }
        }
    }
    let clone: OoxmlElement;
    try {
        clone = cloneScopedElement({ root, node: el, partName }, { partName, limits: shape.getSecurityLimits() });
    }
    catch (error) {
        if (error instanceof ScopedCloneError) {
            throw new InvalidPackageError(`The shape cannot be copied (${error.reason})`, { partName });
        }
        throw error;
    }
    const media: ShapeFragmentMedia[] = [];
    const links: ShapeFragmentLink[] = [];
    const access: PictureMediaAccess | undefined = shape.getMediaAccess();
    const keyByRelId: { [relId: string]: string } = {};
    const rewrite: (node: OoxmlElement, parent: OoxmlElement | undefined) => void = (node: OoxmlElement,
                                                                                    parent: OoxmlElement | undefined): void => {
        const attributes: OoxmlAttribute[] = asMutable(node).attributes as OoxmlAttribute[];
        for (let i: number = 0; i < attributes.length; i++) {
            const attribute: OoxmlAttribute = attributes[i];
            if (!isRelationshipAttribute(attribute)) {
                continue;
            }
            const rel: PackageRelationship | undefined = access === undefined ? undefined : findSlideRelationship(access, attribute.value);
            if (rel === undefined) {
                throw new InvalidPackageError(`The shape references relationship "${attribute.value}" which cannot be resolved`,
                                              { partName });
            }
            const known: string | undefined = keyByRelId[attribute.value];
            let key: string | undefined = known;
            if (key === undefined && rel.type === IMAGE_REL_TYPE && rel.targetMode === 'Internal' &&
                rel.targetPartName !== undefined && access !== undefined) {
                const part: PackagePart | undefined = access.getPart(rel.targetPartName);
                const extMatch: RegExpExecArray | null = /\.([A-Za-z0-9]{1,8})$/.exec(rel.targetPartName);
                if (part === undefined || extMatch === null || !/^image\//i.test(part.contentType)) {
                    throw new InvalidPackageError('The shape references an image that cannot be read', { partName });
                }
                key = `m${String(media.length)}`;
                media.push({ key, contentType: part.contentType, extension: extMatch[1].toLowerCase(),
                    data: bytesToBase64(part.data) });
            }
            else if (key === undefined && rel.type.slice(-HYPERLINK_REL_TYPE_SUFFIX.length) === HYPERLINK_REL_TYPE_SUFFIX &&
                rel.targetMode === 'External' && !isScriptLikeTarget(rel.target)) {
                key = `h${String(links.length)}`;
                links.push({ key, target: rel.target });
            }
            if (key === undefined) {
                if (/^hlink/.test(node.localName) && parent !== undefined) {
                    // Slide-jump and other internal hyperlink actions point at parts of the source deck; PowerPoint
                    // drops them when a shape is pasted elsewhere, and so does the fragment.
                    detach(parent, node);
                    return;
                }
                throw new InvalidPackageError(`The shape uses a relationship of type "${rel.type}" and cannot be copied`,
                                              { partName });
            }
            keyByRelId[attribute.value] = key;
            attributes[i] = { ...attribute, value: key };
        }
        const children: Array<OoxmlElement | OoxmlText> = asMutable(node).children.slice();
        for (let c: number = 0; c < children.length; c++) {
            const child: OoxmlElement | OoxmlText = children[c];
            if (child.kind === 'element') {
                rewrite(child, node);
            }
        }
    };
    rewrite(clone, undefined);
    const xml: string = serializeXml(clone);
    return {
        format: SHAPE_FRAGMENT_FORMAT,
        version: SHAPE_FRAGMENT_VERSION,
        kind: kind as ShapeFragmentKind,
        name: shape.name,
        namespace: el.namespaceUri,
        xml,
        media,
        links
    };
}

/**
 * @param {unknown} value - Candidate.
 * @returns {boolean} Whether it is a non-null object.
 */
function isRecord(value: unknown): value is { [member: string]: unknown } {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Validates the plain-data shape of a fragment (it may come from JSON.parse of untrusted text).
 *
 * @param {unknown} value - Candidate fragment.
 * @param {string} partName - Diagnostic part.
 * @returns {ShapeFragment} The validated fragment.
 */
function validateFragment(value: unknown, partName: string): ShapeFragment {
    const bad: (why: string) => never = (why: string): never => {
        throw new InvalidPackageError(`Not a valid shape fragment: ${why}`, { partName });
    };
    if (!isRecord(value) || value.format !== SHAPE_FRAGMENT_FORMAT) {
        return bad('missing format marker');
    }
    if (value.version !== SHAPE_FRAGMENT_VERSION) {
        return bad(`unsupported version ${String(value.version)}`);
    }
    if (typeof value.kind !== 'string' || TOP_LEVEL_KINDS.indexOf(value.kind) < 0) {
        return bad('unknown kind');
    }
    if (typeof value.name !== 'string' || typeof value.namespace !== 'string' || typeof value.xml !== 'string') {
        return bad('name, namespace and xml must be strings');
    }
    if (value.xml.length > MAX_FRAGMENT_XML_CHARS) {
        return bad('markup is too large');
    }
    const mediaList: unknown = value.media;
    const linkList: unknown = value.links;
    if (!Array.isArray(mediaList) || !Array.isArray(linkList)) {
        return bad('media and links must be arrays');
    }
    for (let i: number = 0; i < mediaList.length; i++) {
        const m: unknown = mediaList[i];
        if (!isRecord(m) || typeof m.key !== 'string' || typeof m.contentType !== 'string' ||
            typeof m.extension !== 'string' || typeof m.data !== 'string' || !/^image\//i.test(m.contentType) ||
            !/^[A-Za-z0-9]{1,8}$/.test(m.extension)) {
            return bad(`media entry ${String(i)} is invalid`);
        }
    }
    for (let i: number = 0; i < linkList.length; i++) {
        const l: unknown = linkList[i];
        if (!isRecord(l) || typeof l.key !== 'string' || typeof l.target !== 'string' || isScriptLikeTarget(l.target)) {
            return bad(`link entry ${String(i)} is invalid`);
        }
    }
    return value as unknown as ShapeFragment;
}

/**
 * @param {Uint8Array} a - First.
 * @param {Uint8Array} b - Second.
 * @returns {boolean} Whether the octets are identical.
 */
function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
    if (a.length !== b.length) {
        return false;
    }
    for (let i: number = 0; i < a.length; i++) {
        if (a[i] !== b[i]) {
            return false;
        }
    }
    return true;
}

/** Arguments of {@link importShapeFragment}. @internal */
export interface ImportShapeFragmentArgs {
    readonly root: OoxmlElement;
    readonly limits: SecurityLimits;
    readonly partName: string;
    readonly media?: PictureMediaAccess;
    readonly fragment: ShapeFragment;
    readonly options?: AddFragmentOptions;
    readonly onMutate?: () => void;
}

/**
 * Adds the shape held by a fragment under the host `p:spTree`.
 *
 * Everything is validated and every package part is prepared in memory before the first mutation of the host, except
 * that media parts and relationships are written as they are resolved; a failure after that point leaves at most
 * unreferenced media, never a partial shape.
 *
 * @internal
 * @param {ImportShapeFragmentArgs} args - Host and fragment.
 * @returns {Shape} The new shape.
 */
export function importShapeFragment(args: ImportShapeFragmentArgs): Shape {
    const partName: string = args.partName;
    const fragment: ShapeFragment = validateFragment(args.fragment, partName);
    const spTree: OoxmlElement | undefined = findSpTree(args.root);
    if (spTree === undefined) {
        throw new InvalidPackageError('Slide has no p:spTree; cannot add a shape', { partName });
    }
    const offsetX: number = args.options !== undefined && args.options.offsetX !== undefined ? args.options.offsetX : 0;
    const offsetY: number = args.options !== undefined && args.options.offsetY !== undefined ? args.options.offsetY : 0;
    if (typeof offsetX !== 'number' || !isFinite(offsetX) || typeof offsetY !== 'number' || !isFinite(offsetY)) {
        throw new InvalidPackageError('offsetX and offsetY must be finite numbers of points', { partName });
    }
    const shape: OoxmlElement = parseXml(fragment.xml, { limits: args.limits, partName });
    if (shape.localName !== fragment.kind || shape.namespaceUri !== fragment.namespace || !isShapeNode(shape) ||
        shape.namespaceUri !== spTree.namespaceUri) {
        throw new InvalidPackageError('The fragment markup does not match its kind or the target presentation namespace', { partName });
    }
    assertSupportedTree(shape, partName);
    // Count the nodes the import adds against the per-slide limit.
    let added: number = 0;
    walkElements(shape, (el: OoxmlElement): void => {
        if (isShapeNode(el)) {
            added += 1;
        }
    });
    const existing: Shape[] = walkSlideShapeTree(args.root, args.limits, partName, args.media, args.onMutate);
    if (existing.length + added > args.limits.shapesPerSlide) {
        throw new PackageLimitError('shapesPerSlide', { partName, actual: existing.length + added });
    }
    // Relationship keys -> new relationship ids (adds or reuses media parts and links).
    const relIdByKey: { [key: string]: string } = {};
    const write: PictureMediaWriteAccess | undefined = args.media === undefined ? undefined : args.media.write;
    if (fragment.media.length > 0 || fragment.links.length > 0) {
        if (args.media === undefined || write === undefined) {
            throw new InvalidPackageError('Adding this shape requires package write access on the slide', { partName });
        }
        resolveRelationships(args.media, write, fragment, args.limits, partName, relIdByKey);
    }
    // Rewrite relationship attributes; unknown keys are refused so a fragment cannot smuggle relationship ids.
    walkElements(shape, (el: OoxmlElement): void => {
        const attributes: OoxmlAttribute[] = asMutable(el).attributes as OoxmlAttribute[];
        for (let i: number = 0; i < attributes.length; i++) {
            if (isRelationshipAttribute(attributes[i])) {
                const mapped: string | undefined = relIdByKey[attributes[i].value];
                if (mapped === undefined) {
                    throw new InvalidPackageError(`The fragment references unknown relationship key "${attributes[i].value}"`,
                                                  { partName });
                }
                attributes[i] = { ...attributes[i], value: mapped };
            }
        }
    });
    // Fresh drawing ids for every cNvPr; never touches existing shapes.
    const firstId: number = Number(allocateNextDrawingElementId(args.root));
    const idMap: { [oldId: string]: string } = {};
    let next: number = firstId;
    walkElements(shape, (el: OoxmlElement): void => {
        if (el.localName === 'cNvPr') {
            const oldId: string | undefined = getAttr(el, '', 'id');
            if (next > ST_DRAWING_ELEMENT_ID_MAX) {
                throw new RangeError('Cannot allocate a drawing element id: id space is exhausted');
            }
            const fresh: string = String(next);
            next += 1;
            if (oldId !== undefined && idMap[oldId] === undefined) {
                idMap[oldId] = fresh;
            }
            replaceAttribute(el, 'id', fresh);
            refreshCreationId(el, fresh);
        }
    });
    // Connector attachments: keep those inside the fragment (remapped), drop those pointing outside it.
    walkElements(shape, (el: OoxmlElement): void => {
        const children: Array<OoxmlElement | OoxmlText> = asMutable(el).children.slice();
        for (let i: number = 0; i < children.length; i++) {
            const child: OoxmlElement | OoxmlText = children[i];
            if (child.kind === 'element' && (child.localName === 'stCxn' || child.localName === 'endCxn')) {
                const target: string | undefined = getAttr(child, '', 'id');
                const mapped: string | undefined = target === undefined ? undefined : idMap[target];
                if (mapped === undefined) {
                    detach(el, child);
                }
                else {
                    replaceAttribute(child, 'id', mapped);
                }
            }
        }
    });
    asMutable(spTree).children.push(shape);
    if (offsetX !== 0 || offsetY !== 0) {
        applyOffset(shape, offsetX, offsetY, partName);
    }
    if (args.onMutate !== undefined) {
        args.onMutate();
    }
    const cNvPr: OoxmlElement | undefined = firstCNvPr(shape);
    const newId: string = cNvPr === undefined ? String(firstId) : getAttr(cNvPr, '', 'id');
    const newName: string = cNvPr === undefined ? fragment.name : getAttr(cNvPr, '', 'name');
    return Shape.create(shape, fragment.kind, newId, newName === undefined ? fragment.name : newName, args.limits, partName,
                        args.media, 0, args.onMutate, args.root, [spTree]);
}

/**
 * @param {OoxmlElement} shape - Shape element.
 * @returns {OoxmlElement | undefined} The shape's own `cNvPr`.
 */
function firstCNvPr(shape: OoxmlElement): OoxmlElement | undefined {
    let found: OoxmlElement | undefined;
    walkElements(shape, (el: OoxmlElement): void => {
        if (found === undefined && el.localName === 'cNvPr') {
            found = el;
        }
    });
    return found;
}

/**
 * @param {OoxmlElement} cNvPr - `cNvPr` of a pasted shape.
 * @param {string} id - New drawing id.
 * @returns {void} Nothing.
 */
function refreshCreationId(cNvPr: OoxmlElement, id: string): void {
    let hadCreationId: boolean = false;
    walkElements(cNvPr, (el: OoxmlElement): void => {
        if (el.localName === 'creationId') {
            hadCreationId = true;
            replaceAttribute(el, 'id', creationIdGuid(Number(id) || 1));
        }
    });
    if (!hadCreationId) {
        const children: Array<OoxmlElement | OoxmlText> = asMutable(cNvPr).children;
        const hasExtLst: boolean = children.some((c: OoxmlElement | OoxmlText): boolean => c.kind === 'element' && c.localName === 'extLst');
        if (!hasExtLst) {
            children.push(buildCreationIdExtLst(creationIdGuid(Number(id) || 1)));
        }
    }
}

/**
 * @param {OoxmlElement} shape - Appended shape.
 * @param {number} offsetX - Points.
 * @param {number} offsetY - Points.
 * @param {string} partName - Diagnostic part.
 * @returns {void} Nothing.
 */
function applyOffset(shape: OoxmlElement, offsetX: number, offsetY: number, partName: string): void {
    const direct: { readonly x?: number; readonly y?: number } | undefined = readShapeXfrm(shape);
    if (direct === undefined || direct.x === undefined || direct.y === undefined) {
        return;
    }
    writeShapeXfrmPoints(shape, { x: direct.x / 12700 + offsetX, y: direct.y / 12700 + offsetY }, partName);
}

/**
 * @param {PictureMediaAccess} access - Media access.
 * @param {PictureMediaWriteAccess} write - Write access.
 * @param {ShapeFragment} fragment - Validated fragment.
 * @param {SecurityLimits} limits - Limits.
 * @param {string} partName - Slide part.
 * @param {*} relIdByKey - Output map.
 * @returns {void} Nothing.
 */
function resolveRelationships(access: PictureMediaAccess, write: PictureMediaWriteAccess, fragment: ShapeFragment,
                              limits: SecurityLimits, partName: string, relIdByKey: { [key: string]: string }): void {
    for (let i: number = 0; i < fragment.media.length; i++) {
        const entry: ShapeFragmentMedia = fragment.media[i];
        const decoded: Uint8Array | number[] = _decode(entry.data, false);
        const data: Uint8Array = decoded instanceof Uint8Array ? decoded.slice() : new Uint8Array(decoded);
        if (data.length === 0) {
            throw new InvalidPackageError(`Fragment media "${entry.key}" is empty`, { partName });
        }
        const contentType: string = entry.contentType.toLowerCase();
        let target: PackagePart | undefined;
        const parts: PackagePart[] = Array.from(write.iterateParts());
        for (let p: number = 0; p < parts.length; p++) {
            if (parts[p].name.indexOf('/ppt/media/') === 0 && parts[p].contentType.toLowerCase() === contentType &&
                sameBytes(parts[p].data, data)) {
                target = parts[p];
                break;
            }
        }
        if (target === undefined) {
            enforcePictureMediaInsertLimits({ limits, write, slidePartName: partName, dataByteLength: data.length });
            let n: number = 1;
            while (write.getPart(`/ppt/media/image${String(n)}.${entry.extension.toLowerCase()}`) !== undefined) {
                n += 1;
            }
            const mediaPartName: string = `/ppt/media/image${String(n)}.${entry.extension.toLowerCase()}`;
            target = { name: mediaPartName, contentType, data };
            write.setPart(target);
            write.ensureContentTypeDefault(entry.extension.toLowerCase(), contentType);
            write.ensureContentTypeOverride(mediaPartName, contentType);
        }
        relIdByKey[entry.key] = ensureRelationship(access, write, limits, partName, {
            type: IMAGE_REL_TYPE, target: relativeTarget(partName, target.name), targetMode: 'Internal',
            targetPartName: target.name
        });
    }
    for (let i: number = 0; i < fragment.links.length; i++) {
        const entry: ShapeFragmentLink = fragment.links[i];
        relIdByKey[entry.key] = ensureRelationship(access, write, limits, partName, {
            type: HYPERLINK_REL_TYPE, target: entry.target, targetMode: 'External', targetPartName: undefined
        });
    }
}

/**
 * Reuses an equal slide relationship or appends one.
 *
 * @param {PictureMediaAccess} access - Media access.
 * @param {PictureMediaWriteAccess} write - Write access.
 * @param {SecurityLimits} limits - Limits.
 * @param {string} partName - Slide part.
 * @param {Omit<PackageRelationship, 'id'>} wanted - Relationship without id.
 * @returns {string} Relationship id.
 */
function ensureRelationship(access: PictureMediaAccess, write: PictureMediaWriteAccess, limits: SecurityLimits, partName: string,
                            wanted: { readonly type: string; readonly target: string; readonly targetMode: 'Internal' | 'External';
                                readonly targetPartName: string | undefined; }): string {
    const rels: ReadonlyArray<PackageRelationship> = access.getSlideRelationships();
    for (let i: number = 0; i < rels.length; i++) {
        const rel: PackageRelationship = rels[i];
        if (rel.type === wanted.type && rel.targetMode === wanted.targetMode &&
            (wanted.targetMode === 'Internal' ? rel.targetPartName === wanted.targetPartName : rel.target === wanted.target)) {
            return rel.id;
        }
    }
    if (rels.length + 1 > limits.relationshipsPerPart) {
        throw new PackageLimitError('relationshipsPerPart', { partName, actual: rels.length + 1 });
    }
    const id: string = allocateNextRelationshipId(rels);
    write.setSlideRelationships(rels.concat([{ id, type: wanted.type, target: wanted.target, targetMode: wanted.targetMode,
        targetPartName: wanted.targetPartName }]));
    return id;
}
