/* eslint-disable security/detect-object-injection -- lookups by property name and shape type into small tables this module owns */
import { _RtfPictureData } from './picture-state';

/**
 * A `\shp` group being read: its geometry words, the `\sp` name and value pairs, and the shape written for it.
 *
 * @private
 */
export class _RtfShape {
    /** The depth of the `\shp` group. */
    readonly depth: number;
    /** Twips. */
    left: number = 0;
    top: number = 0;
    right: number = 0;
    bottom: number = 0;
    z: number = 0;
    /** `\shplockanchor` was present. */
    lockAnchor: boolean = false;
    /** `\shpwr`: 1 top and bottom, 2 square, 3 none, 4 tight, 5 through. */
    wrap: number | undefined = undefined;
    behindText: boolean = false;
    horizontalOrigin: 'margin' | 'page' | 'column' = 'column';
    verticalOrigin: 'margin' | 'page' | 'paragraph' = 'paragraph';
    readonly properties: { [name: string]: string } = {};
    /** The name of the `\sn` read last, waiting for its `\sv`. */
    pendingName: string = '';
    /** The picture of a `pib` property. */
    picture: _RtfPictureData | undefined = undefined;
    /** True once the shape (or its failure) has been handled. */
    done: boolean = false;
    /** True inside `\shprslt`, the fallback that is not read when the shape exists. */
    inResult: boolean = false;
    /** True once the text of the shape (\shptxt) has started: pictures in it are inline. */
    inText: boolean = false;

    constructor(depth: number) {
        this.depth = depth;
    }
}

/** The preset shapes by `shapeType`; the others become a rectangle. */
const SHAPE_TYPES: { [type: number]: string } = {
    1: 'rect', 2: 'roundRect', 3: 'ellipse', 4: 'diamond', 5: 'triangle', 6: 'rtTriangle', 7: 'parallelogram', 8: 'trapezoid',
    9: 'hexagon', 10: 'octagon', 202: 'rect'
};

/**
 * The preset geometry for a `shapeType` value.
 *
 * @param {number} type - The value.
 * @returns {string | undefined} The geometry token, or undefined when the shape type is not mapped.
 * @private
 */
export function _presetOf(type: number): string | undefined {
    return Object.prototype.hasOwnProperty.call(SHAPE_TYPES, type) ? SHAPE_TYPES[type] : undefined;
}

/**
 * The largest width or height, in points, that is taken as given. A shape above it ends up with no size, as in the reference.
 *
 * @private
 */
export const _MAX_SHAPE_SIZE: number = 1584;
