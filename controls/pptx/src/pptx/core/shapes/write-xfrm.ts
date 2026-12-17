import { OoxmlElement, OoxmlAttribute } from '../xml/dom';
import { asMutable, findChild } from './dom-utils';
import { ShapeTransformError } from './errors';
import { findShapeXfrm } from '../resolve/read-xfrm';
import { getGradientDrawingNamespace } from '../theme/read-gradient';
import { EMU_PER_POINT } from '../util/length-units';
import { arrayAt } from '../util/es5-compat';

/** Largest absolute coordinate `ST_Coordinate` allows, in EMU. */
const MAX_COORDINATE_EMU: number = 27273042329600;

/** Requested change of a shape box, in points. Omitted members are left as they are. */
export interface XfrmPointChange {
    readonly x?: number;
    readonly y?: number;
    readonly width?: number;
    readonly height?: number;
}

/**
 * @param {number} value - Points.
 * @param {string} label - Member name for messages.
 * @param {boolean} nonNegative - Whether negative values are rejected (extents).
 * @param {string | undefined} partName - Diagnostic owner.
 * @returns {number} Whole EMU.
 */
function toEmu(value: number, label: string, nonNegative: boolean, partName: string | undefined): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new ShapeTransformError(`${label} must be a finite number of points`, { partName });
    }
    if (nonNegative && value < 0) {
        throw new ShapeTransformError(`${label} cannot be negative`, { partName });
    }
    const emu: number = Math.round(value * EMU_PER_POINT);
    if (Math.abs(emu) > MAX_COORDINATE_EMU) {
        throw new ShapeTransformError(`${label} is outside the range a presentation can hold`, { partName });
    }
    return emu;
}

/**
 * @param {OoxmlElement} element - `a:off` or `a:ext`.
 * @param {string} name - Unprefixed attribute name.
 * @param {number} emu - New value.
 * @returns {boolean} Whether the value changed.
 */
function setEmu(element: OoxmlElement, name: string, emu: number): boolean {
    const attributes: OoxmlAttribute[] = asMutable(element).attributes as OoxmlAttribute[];
    for (let i: number = 0; i < attributes.length; i++) {
        const attribute: OoxmlAttribute = arrayAt(attributes, i);
        if (attribute.namespaceUri === '' && attribute.localName === name) {
            if (attribute.value === String(emu)) {
                return false;
            }
            attributes[i] = { ...attribute, value: String(emu) };
            return true;
        }
    }
    throw new ShapeTransformError(`The shape transform has no ${name} to change`);
}

/**
 * Writes a position and/or size, in points, into the shape's direct `a:xfrm`.
 *
 * Everything is validated and located before the first attribute changes, so a failure changes nothing. Rotation,
 * flips, child space and all other markup are left untouched.
 *
 * @param {OoxmlElement} shapeElement - Live shape element.
 * @param {XfrmPointChange} change - Members to change, in points.
 * @param {string | undefined} partName - Diagnostic owner.
 * @returns {boolean} Whether anything changed.
 */
export function writeShapeXfrmPoints(shapeElement: OoxmlElement, change: XfrmPointChange, partName: string | undefined): boolean {
    const xfrm: OoxmlElement | undefined = findShapeXfrm(shapeElement);
    const drawing: string | undefined = getGradientDrawingNamespace(shapeElement.namespaceUri);
    const off: OoxmlElement | undefined = xfrm && drawing ? findChild(xfrm, drawing, 'off') : undefined;
    const ext: OoxmlElement | undefined = xfrm && drawing ? findChild(xfrm, drawing, 'ext') : undefined;
    const wantsOffset: boolean = change.x !== undefined || change.y !== undefined;
    const wantsExtent: boolean = change.width !== undefined || change.height !== undefined;
    if (!xfrm || (wantsOffset && !off) || (wantsExtent && !ext)) {
        throw new ShapeTransformError(
            'The shape has no direct position and size of its own (it inherits them from its layout); ' +
            'it cannot be moved or resized until it has its own transform', { partName });
    }
    const writes: Array<[OoxmlElement, string, number]> = [];
    if (off && change.x !== undefined) { writes.push([off, 'x', toEmu(change.x, 'x', false, partName)]); }
    if (off && change.y !== undefined) { writes.push([off, 'y', toEmu(change.y, 'y', false, partName)]); }
    if (ext && change.width !== undefined) { writes.push([ext, 'cx', toEmu(change.width, 'width', true, partName)]); }
    if (ext && change.height !== undefined) { writes.push([ext, 'cy', toEmu(change.height, 'height', true, partName)]); }
    // Every target attribute must exist before any is written.
    writes.forEach((entry: [OoxmlElement, string, number]): void => {
        const found: boolean = entry[0].attributes.some((a: OoxmlAttribute): boolean => a.namespaceUri === '' && a.localName === entry[1]);
        if (!found) { throw new ShapeTransformError(`The shape transform has no ${entry[1]} to change`, { partName }); }
    });
    let changed: boolean = false;
    writes.forEach((entry: [OoxmlElement, string, number]): void => {
        changed = setEmu(entry[0], entry[1], entry[2]) || changed;
    });
    return changed;
}
