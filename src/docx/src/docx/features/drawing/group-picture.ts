/**
 * Pictures as group children: the bare `pic:pic` of a `wpg:wgp` becomes a public {@link Picture}, and a
 * picture is written back as a bare `pic:pic` at its slot in the group. The picture host decoder / encoder of
 * the images feature does the work; this module only converts between the nested and the hosted form.
 *
 * @private
 */
import { emuToPoint, pointToCoordinateEmus, pointToEmus } from '../document/length';
import { WML_TRANSITIONAL_NAMESPACE } from '../../core/xml/index';
import { OpenXmlAttribute, OpenXmlChild, OpenXmlElement } from '../../core/xml/model';
import { decodePictureHost, PictureHostState } from '../images/host-codec';
import { Picture } from '../images/index';
import { A_NS, attributeValue, findFirstElement, WP_NS } from './host-codec';
import { cloneResidualElement, elementChildren } from './residual-utils';

/**
 * Namespace of `pic:pic`.
 *
 * @private
 */
export const PIC_NS: string = 'http://schemas.openxmlformats.org/drawingml/2006/picture';

interface LoadedPictureGeometry {
    readonly width: number;
    readonly height: number;
    readonly x: number;
    readonly y: number;
}

// The geometry a picture child had when it was read from the markup; an edit shows as a difference.
const loadedGeometry: WeakMap<Picture, LoadedPictureGeometry> = new WeakMap<Picture, LoadedPictureGeometry>();
// Pictures that were parsed from a group slot (as opposed to added through the API).
const parsedPictures: WeakSet<Picture> = new WeakSet<Picture>();

function el(
    namespaceUri: string, prefix: string, localName: string,
    attributes: OpenXmlAttribute[], children: OpenXmlChild[]
): OpenXmlElement {
    return { kind: 'element', namespaceUri, localName, prefix, attributes, namespaceDeclarations: [], children };
}

function plainAttribute(localName: string, value: string): OpenXmlAttribute {
    return { namespaceUri: '', localName, prefix: '', value };
}

function pair(parent: OpenXmlElement | undefined, name: string, a: string, b: string): { x: number; y: number } | undefined {
    const node: OpenXmlElement | undefined = parent === undefined ? undefined : elementChildren(parent).find(
        (c: OpenXmlElement) => c.namespaceUri === A_NS && c.localName === name);
    if (node === undefined) {
        return undefined;
    }
    const x: string | undefined = attributeValue(node, '', a);
    const y: string | undefined = attributeValue(node, '', b);
    return x !== undefined && y !== undefined && /^-?\d+$/.test(x) && /^-?\d+$/.test(y) ? { x: Number(x), y: Number(y) } : undefined;
}

function spPrXfrm(pic: OpenXmlElement): OpenXmlElement | undefined {
    const spPr: OpenXmlElement | undefined = elementChildren(pic).find((c: OpenXmlElement) => c.localName === 'spPr');
    return spPr === undefined ? undefined : elementChildren(spPr).find((c: OpenXmlElement) => c.namespaceUri === A_NS && c.localName === 'xfrm');
}

/**
 * Whether a group child is a `pic:pic` that can be surfaced as a {@link Picture}: an embedded or linked
 * image with a non-zero `a:ext`.
 *
 * @param {OpenXmlElement} node - The group child.
 * @returns {boolean} True for a surfaced picture slot.
 * @private
 */
export function isPictureSlot(node: OpenXmlElement): boolean {
    return node.namespaceUri === PIC_NS && node.localName === 'pic' && buildHostedPicture(node) !== undefined;
}

function buildHostedPicture(pic: OpenXmlElement): { state: PictureHostState; geometry: LoadedPictureGeometry } | undefined {
    const xfrm: OpenXmlElement | undefined = spPrXfrm(pic);
    const ext: { x: number; y: number } | undefined = pair(xfrm, 'ext', 'cx', 'cy');
    if (ext === undefined || ext.x <= 0 || ext.y <= 0) {
        return undefined;
    }
    const off: { x: number; y: number } = pair(xfrm, 'off', 'x', 'y') || { x: 0, y: 0 };
    const nv: OpenXmlElement | undefined = elementChildren(pic).find((c: OpenXmlElement) => c.localName === 'nvPicPr');
    const cNvPr: OpenXmlElement | undefined = nv === undefined ? undefined : elementChildren(nv).find((c: OpenXmlElement) => c.localName === 'cNvPr');
    const docPrAttributes: OpenXmlAttribute[] = [];
    for (const name of ['id', 'name', 'descr', 'title', 'hidden']) {
        const value: string | undefined = cNvPr === undefined ? undefined : attributeValue(cNvPr, '', name);
        if (value !== undefined) {
            docPrAttributes.push(plainAttribute(name, value));
        }
    }
    if (!docPrAttributes.some((a: OpenXmlAttribute) => a.localName === 'id')) {
        docPrAttributes.push(plainAttribute('id', '0'));
    }
    if (!docPrAttributes.some((a: OpenXmlAttribute) => a.localName === 'name')) {
        docPrAttributes.push(plainAttribute('name', ''));
    }
    const inline: OpenXmlElement = el(WP_NS, 'wp', 'inline', [], [
        el(WP_NS, 'wp', 'extent', [plainAttribute('cx', String(ext.x)), plainAttribute('cy', String(ext.y))], []),
        el(WP_NS, 'wp', 'docPr', docPrAttributes, []),
        el(A_NS, 'a', 'graphic', [], [el(A_NS, 'a', 'graphicData', [plainAttribute('uri', PIC_NS)], [pic])])
    ]);
    const state: PictureHostState | undefined = decodePictureHost(el(WML_TRANSITIONAL_NAMESPACE, 'w', 'drawing', [], [inline]));
    return state === undefined ? undefined : {
        state,
        geometry: { width: emuToPoint(ext.x), height: emuToPoint(ext.y), x: emuToPoint(off.x), y: emuToPoint(off.y) }
    };
}

/**
 * Builds the {@link Picture} of a nested `pic:pic`.
 *
 * @param {OpenXmlElement} pic - The nested picture element.
 * @returns {Picture | undefined} The picture, or undefined when the element cannot be surfaced.
 * @private
 */
export function pictureFromNestedPic(pic: OpenXmlElement): Picture | undefined {
    const built: { state: PictureHostState; geometry: LoadedPictureGeometry } | undefined = buildHostedPicture(pic);
    if (built === undefined) {
        return undefined;
    }
    const picture: Picture = Picture.fromHostState(built.state);
    picture.groupLeft = built.geometry.x;
    picture.groupTop = built.geometry.y;
    loadedGeometry.set(picture, built.geometry);
    parsedPictures.add(picture);
    return picture;
}

/**
 * Whether the picture changed since it was read from the group markup (or was never read from it).
 *
 * @param {Picture} picture - The picture child.
 * @returns {boolean} True when the nested markup must be regenerated.
 * @private
 */
export function isNestedPictureModified(picture: Picture): boolean {
    const loaded: LoadedPictureGeometry | undefined = loadedGeometry.get(picture);
    return loaded === undefined || picture.hasPendingLayoutChanges() || picture.width !== loaded.width ||
        picture.height !== loaded.height || picture.groupLeft !== loaded.x || picture.groupTop !== loaded.y;
}

function setPair(parent: OpenXmlElement, name: string, a: string, b: string, x: number, y: number): void {
    const existing: OpenXmlElement | undefined = elementChildren(parent).find(
        (c: OpenXmlElement) => c.namespaceUri === A_NS && c.localName === name);
    const attributes: OpenXmlAttribute[] = (existing === undefined ? [] : existing.attributes.filter(
        (at: OpenXmlAttribute) => at.localName !== a && at.localName !== b)).concat([
        plainAttribute(a, String(x)), plainAttribute(b, String(y))
    ]);
    const next: OpenXmlElement = el(A_NS, 'a', name, attributes, existing === undefined ? [] : existing.children.slice());
    const children: OpenXmlChild[] = parent.children.slice();
    const at: number = existing === undefined ? -1 : children.indexOf(existing);
    if (at >= 0) {
        children.splice(at, 1, next);
    } else if (name === 'off') {
        children.unshift(next);
    } else {
        const offAt: number = children.findIndex((c: OpenXmlChild) => c.kind === 'element' && c.localName === 'off');
        children.splice(offAt + 1, 0, next);
    }
    (parent as { children: ReadonlyArray<OpenXmlChild> }).children = children;
}

/**
 * Serializes a picture child as the bare `pic:pic` of a group. A picture that was read from the group and not
 * edited is written back exactly as it was read.
 *
 * @param {Picture} picture - The picture child.
 * @returns {OpenXmlElement} The `pic:pic` element.
 * @private
 */
export function nestedPicFromPicture(picture: Picture): OpenXmlElement {
    const drawing: OpenXmlElement = picture.toOpenXml();
    const found: OpenXmlElement | undefined = findFirstElement(drawing, PIC_NS, 'pic');
    if (found === undefined) {
        throw new Error('Picture host has no pic:pic');
    }
    if (!isNestedPictureModified(picture)) {
        return found;
    }
    const pic: OpenXmlElement = cloneResidualElement(found);
    const spPr: OpenXmlElement | undefined = elementChildren(pic).find((c: OpenXmlElement) => c.localName === 'spPr');
    if (spPr === undefined) {
        return pic;
    }
    let xfrm: OpenXmlElement | undefined = elementChildren(spPr).find((c: OpenXmlElement) => c.namespaceUri === A_NS && c.localName === 'xfrm');
    if (xfrm === undefined) {
        xfrm = el(A_NS, 'a', 'xfrm', [], []);
        (spPr as { children: ReadonlyArray<OpenXmlChild> }).children = [xfrm as OpenXmlChild].concat(spPr.children.slice());
    }
    setPair(xfrm, 'off', 'x', 'y', pointToCoordinateEmus(picture.groupLeft), pointToCoordinateEmus(picture.groupTop));
    setPair(xfrm, 'ext', 'cx', 'cy', pointToEmus(picture.width), pointToEmus(picture.height));
    return pic;
}

/**
 * Whether the picture was read from a group slot.
 *
 * @param {Picture} picture - The picture.
 * @returns {boolean} True for a parsed group picture.
 * @private
 */
export function isParsedGroupPicture(picture: Picture): boolean {
    return parsedPictures.has(picture);
}
