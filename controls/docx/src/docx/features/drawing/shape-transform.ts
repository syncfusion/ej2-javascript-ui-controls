/**
 * Group coordinate-space and z-order helpers for DrawingML shapes.
 *
 * Reads and patches `a:xfrm` children (`a:off`, `a:ext`, `a:chOff`, `a:chExt`) of a
 * `wps:wsp` / `wpg:grpSp` / `wpg:wgp` element and the `relativeHeight` attribute of
 * `wp:anchor`. Unit conversion matches .NET `DocxFormatParser.GetPropertyValue` (EMU / 12700 =
 * points on read) and the .NET serializers (`Math.Round(points * 12700)` on write).
 *
 * @private
 */
import { OpenXmlAttribute, OpenXmlChild, OpenXmlElement } from '../../core/xml/index';
import { emuToPoint, pointToCoordinateEmus } from '../document/length';
import { A_NS, attributeValue, findFirstElement, preferredDrawingElement, WPG_NS, WPS_NS, WP_NS } from './host-codec';
import { findNestedDrawingContainer, elementChildren, isElement } from './residual-utils';
import { isWml } from '../document/wml';

/**
 * A pair of point coordinates.
 *
 * @private
 */
export interface PointPair {
    readonly x: number;
    readonly y: number;
}

/**
 * Point values of the `a:xfrm` children that define a group coordinate space.
 *
 * @private
 */
export interface XfrmPoints {
    /** `a:off` in points (position inside the parent group, or inside the page for a top-level group). */
    readonly off: PointPair | undefined;
    /** `a:chOff` in points (child coordinate-space origin of a group). */
    readonly chOff: PointPair | undefined;
    /** `a:chExt` in points (child coordinate-space size of a group). */
    readonly chExt: PointPair | undefined;
}

/**
 * Point values to patch. An omitted member keeps the element untouched.
 *
 * @private
 */
export interface XfrmPointsPatch {
    off?: { x?: number; y?: number };
    chOff?: { x?: number; y?: number };
    chExt?: { x?: number; y?: number };
}

/** Largest `wp:anchor/@relativeHeight` (xsd:unsignedInt). */
export const MAX_SHAPE_Z_ORDER_POSITION: number = 4294967295;
/** .NET `ShapeBase.ZOrderPosition` default (`int.MaxValue`). */
export const DEFAULT_SHAPE_Z_ORDER_POSITION: number = 2147483647;

// Direct child lookup (never descends into nested shapes).
function childOf(parent: OpenXmlElement, namespaceUri: string, localName: string): OpenXmlElement | undefined {
    return elementChildren(parent).find((c: OpenXmlElement) => isElement(c, namespaceUri, localName));
}

/**
 * Resolve the element that carries the `spPr` / `grpSpPr` for a shape residual: the bare nested
 * element itself, or the `wpg:wgp` group of a top-level drawing. Leaf top-level shapes and
 * canvases have no group coordinate space and resolve to `undefined`.
 *
 * @param {OpenXmlElement} residual - The shape residual.
 * @returns {OpenXmlElement | undefined} The shape element.
 * @private
 */
export function resolveTransformHost(residual: OpenXmlElement): OpenXmlElement | undefined {
    if ((residual.namespaceUri === WPS_NS && residual.localName === 'wsp') ||
        (residual.namespaceUri === WPG_NS && (residual.localName === 'grpSp' || residual.localName === 'wgp'))) {
        return residual;
    }
    if (preferredDrawingElement(residual) === undefined && !isWml(residual, 'drawing')) {
        return undefined;
    }
    const container: OpenXmlElement | undefined = findNestedDrawingContainer(residual);
    if (container !== undefined && container.namespaceUri === WPG_NS) {
        return container;
    }
    return undefined;
}

// `a:xfrm` of a resolved transform host.
function findXfrm(host: OpenXmlElement): OpenXmlElement | undefined {
    const props: OpenXmlElement | undefined = host.namespaceUri === WPS_NS
        ? childOf(host, WPS_NS, 'spPr')
        : childOf(host, WPG_NS, 'grpSpPr');
    return props === undefined ? undefined : childOf(props, A_NS, 'xfrm');
}

function emuAttr(el: OpenXmlElement, name: string): number | undefined {
    const raw: string | undefined = attributeValue(el, '', name);
    if (raw === undefined) {
        return undefined;
    }
    const parsed: number = Number(raw.trim());
    return Number.isFinite(parsed) ? emuToPoint(parsed) : undefined;
}

function readPair(el: OpenXmlElement | undefined, xName: string, yName: string): PointPair | undefined {
    if (el === undefined) {
        return undefined;
    }
    const x: number | undefined = emuAttr(el, xName);
    const y: number | undefined = emuAttr(el, yName);
    return { x: x !== undefined ? x : 0, y: y !== undefined ? y : 0 };
}

/**
 * Read the group coordinate values of a shape residual.
 *
 * @param {OpenXmlElement} residual - The shape residual.
 * @returns {XfrmPoints} The values in points; `undefined` members are absent from the markup.
 * @private
 */
export function readXfrmPoints(residual: OpenXmlElement): XfrmPoints {
    const host: OpenXmlElement | undefined = resolveTransformHost(residual);
    const xfrm: OpenXmlElement | undefined = host === undefined ? undefined : findXfrm(host);
    if (xfrm === undefined) {
        return { off: undefined, chOff: undefined, chExt: undefined };
    }
    return {
        off: readPair(childOf(xfrm, A_NS, 'off'), 'x', 'y'),
        chOff: readPair(childOf(xfrm, A_NS, 'chOff'), 'x', 'y'),
        chExt: readPair(childOf(xfrm, A_NS, 'chExt'), 'cx', 'cy')
    };
}

function pairElement(localName: string, xName: string, yName: string, x: number, y: number): OpenXmlElement {
    return {
        kind: 'element',
        namespaceUri: A_NS,
        localName,
        prefix: 'a',
        attributes: [
            { namespaceUri: '', localName: xName, prefix: '', value: String(pointToCoordinateEmus(x)) },
            { namespaceUri: '', localName: yName, prefix: '', value: String(pointToCoordinateEmus(y)) }
        ],
        namespaceDeclarations: [],
        children: []
    };
}

// Replace (or create) one pair element; `current` keeps the untouched axis.
function patchedPair(
    existing: OpenXmlElement | undefined, localName: string, xName: string, yName: string,
    patch: { x?: number; y?: number } | undefined
): OpenXmlElement | undefined {
    if (patch === undefined || (patch.x === undefined && patch.y === undefined)) {
        return existing;
    }
    const current: PointPair | undefined = readPair(existing, xName, yName);
    const x: number = patch.x !== undefined ? patch.x : current === undefined ? 0 : current.x;
    const y: number = patch.y !== undefined ? patch.y : current === undefined ? 0 : current.y;
    if (existing === undefined) {
        return pairElement(localName, xName, yName, x, y);
    }
    const attrs: OpenXmlAttribute[] = existing.attributes.filter(
        (a: OpenXmlAttribute) => !(a.namespaceUri === '' && (a.localName === xName || a.localName === yName)));
    attrs.push({ namespaceUri: '', localName: xName, prefix: '', value: String(pointToCoordinateEmus(x)) });
    attrs.push({ namespaceUri: '', localName: yName, prefix: '', value: String(pointToCoordinateEmus(y)) });
    return { ...existing, attributes: attrs };
}

/**
 * Patch `a:off` / `a:chOff` / `a:chExt` in place on a (cloned) shape residual. The element order
 * `off, ext, chOff, chExt` of `CT_GroupTransform2D` is kept; unmodeled siblings are preserved.
 * Does nothing when the shape has no `a:xfrm` to patch.
 *
 * @param {OpenXmlElement} root - The cloned shape residual (mutated).
 * @param {XfrmPointsPatch} patch - The values to write, in points.
 * @returns {void} Nothing.
 * @private
 */
export function patchXfrmPoints(root: OpenXmlElement, patch: XfrmPointsPatch): void {
    const host: OpenXmlElement | undefined = resolveTransformHost(root);
    const xfrm: OpenXmlElement | undefined = host === undefined ? undefined : findXfrm(host);
    if (xfrm === undefined) {
        return;
    }
    const off: OpenXmlElement | undefined = patchedPair(childOf(xfrm, A_NS, 'off'), 'off', 'x', 'y', patch.off);
    const ext: OpenXmlElement | undefined = childOf(xfrm, A_NS, 'ext');
    const chOff: OpenXmlElement | undefined = patchedPair(childOf(xfrm, A_NS, 'chOff'), 'chOff', 'x', 'y', patch.chOff);
    const chExt: OpenXmlElement | undefined = patchedPair(childOf(xfrm, A_NS, 'chExt'), 'chExt', 'cx', 'cy', patch.chExt);
    const known: ReadonlyArray<string> = ['off', 'ext', 'chOff', 'chExt'];
    const ordered: OpenXmlChild[] = [];
    for (const el of [off, ext, chOff, chExt]) {
        if (el !== undefined) {
            ordered.push(el);
        }
    }
    for (const child of xfrm.children) {
        if (child.kind === 'element' && child.namespaceUri === A_NS && known.indexOf(child.localName) >= 0) {
            continue;
        }
        ordered.push(child);
    }
    (xfrm as { children: ReadonlyArray<OpenXmlChild> }).children = ordered;
}

// Resolve the `wp:anchor` of a top-level drawing residual.
function findAnchor(residual: OpenXmlElement): OpenXmlElement | undefined {
    const drawing: OpenXmlElement | undefined = preferredDrawingElement(residual) !== undefined
        ? preferredDrawingElement(residual)
        : isWml(residual, 'drawing') ? residual : undefined;
    return drawing === undefined ? undefined : findFirstElement(drawing, WP_NS, 'anchor');
}

/**
 * Read `wp:anchor/@relativeHeight` of a top-level drawing residual.
 *
 * @param {OpenXmlElement} residual - The shape residual.
 * @returns {number | undefined} The value, or `undefined` when there is no anchor or the attribute is
 * absent / not an unsigned integer.
 * @private
 */
export function readRelativeHeight(residual: OpenXmlElement): number | undefined {
    const anchor: OpenXmlElement | undefined = findAnchor(residual);
    const raw: string | undefined = anchor === undefined ? undefined : attributeValue(anchor, '', 'relativeHeight');
    if (raw === undefined || !/^\d+$/.test(raw.trim())) {
        return undefined;
    }
    const value: number = Number(raw);
    return value <= MAX_SHAPE_Z_ORDER_POSITION ? value : undefined;
}

/**
 * Write `wp:anchor/@relativeHeight` on a (cloned) top-level drawing residual. Inline hosts have no
 * anchor and are left unchanged.
 *
 * @param {OpenXmlElement} root - The cloned residual (mutated).
 * @param {number} value - The z-order position.
 * @returns {void} Nothing.
 * @private
 */
export function patchRelativeHeight(root: OpenXmlElement, value: number): void {
    const anchor: OpenXmlElement | undefined = findAnchor(root);
    if (anchor === undefined) {
        return;
    }
    const attrs: OpenXmlAttribute[] = anchor.attributes.filter(
        (a: OpenXmlAttribute) => !(a.namespaceUri === '' && a.localName === 'relativeHeight'));
    attrs.push({ namespaceUri: '', localName: 'relativeHeight', prefix: '', value: String(value) });
    (anchor as { attributes: ReadonlyArray<OpenXmlAttribute> }).attributes = attrs;
}

/**
 * Reads the size (`a:xfrm/a:ext`) of a nested group child (`wps:wsp` / `wpg:grpSp`), in points.
 *
 * @param {OpenXmlElement} residual - The nested shape residual.
 * @returns {PointPair | undefined} The width (`x`) and height (`y`); undefined when absent.
 * @private
 */
export function readNestedExtentPoints(residual: OpenXmlElement): PointPair | undefined {
    const host: OpenXmlElement | undefined = resolveTransformHost(residual);
    const xfrm: OpenXmlElement | undefined = host === undefined ? undefined : findXfrm(host);
    return xfrm === undefined ? undefined : readPair(childOf(xfrm, A_NS, 'ext'), 'cx', 'cy');
}
