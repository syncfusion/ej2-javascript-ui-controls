/**
 * Straight lines as connectors (`p:cxnSp`, `prst="line"`) and their start/end points.
 *
 * Citations: Transitional `pml.xsd` `CT_Connector` / `CT_ConnectorNonVisual`; `dml-main.xsd` `CT_NonVisualConnectorProperties`,
 * `CT_Transform2D` (`@flipH`, `@flipV`, `@rot`), `CT_LineProperties` (`headEnd`, `tailEnd`), `CT_LineEndProperties`
 * (`@type="triangle"`), `ST_ShapeType` `line`. Defaults inspected from a PowerPoint-saved file, see
 * `docs/ooxml-mapping/auto-shape-defaults.md`.
 *
 * @packageDocumentation
 */
import { PictureMediaAccess } from '../pictures/media-access';
import { PML_NS } from '../presentation/constants';
import { findShapeXfrm } from '../resolve/read-xfrm';
import { InvalidPackageError, PackageLimitError } from '../security/errors';
import { SecurityLimits } from '../security/limits';
import { EMU_PER_POINT } from '../util/length-units';
import { OoxmlAttribute, OoxmlElement } from '../xml/index';
import { findSpTree } from './add-text-box';
import { buildCreationIdExtLst, creationIdGuid } from './creation-id';
import { DML_NS } from './constants';
import { asMutable, findChild, getAttr } from './dom-utils';
import { allocateNextDrawingElementId } from './drawing-element-id';
import { ShapeTransformError } from './errors';
import { Shape } from './shape';
import { walkSlideShapeTree } from './walk';

/** A point on the slide in **points**. */
export interface LinePoint {
    /** Horizontal position in points. */
    readonly x: number;
    /** Vertical position in points. */
    readonly y: number;
}

/**
 * Shape of the connector {@link ShapeCollection.addLine} draws between its two points.
 *
 * `straight` is a straight line (`line`), `elbow` an elbow connector with three segments (`bentConnector3`) and `curved` a curved
 * connector (`curvedConnector3`), the connectors of PowerPoint's Insert > Shapes > Lines.
 */
export type LineConnectorKind = 'straight' | 'elbow' | 'curved';

/** Options for {@link ShapeCollection.addLine}. */
export interface AddLineOptions {
    /** Shape of the connector. @defaultValue `"straight"` */
    readonly connector?: LineConnectorKind;
    /**
     * `cNvPr/@name`.
     *
     * @defaultValue `"Straight Connector"`, `"Elbow Connector"` or `"Curved Connector"` by {@link AddLineOptions.connector}, with
     * `"Arrow "` before `"Connector"` when there is an arrowhead
     */
    readonly name?: string;
    /** Draw an arrowhead at the end point (`a:tailEnd type="triangle"`). @defaultValue false */
    readonly endArrow?: boolean;
    /** Draw an arrowhead at the start point (`a:headEnd type="triangle"`). @defaultValue false */
    readonly startArrow?: boolean;
}

/** @internal */
export interface AddLineToSlideArgs {
    readonly root: OoxmlElement;
    readonly limits: SecurityLimits;
    readonly partName: string;
    readonly media?: PictureMediaAccess;
    readonly start: LinePoint;
    readonly end: LinePoint;
    readonly options?: AddLineOptions;
    readonly onMutate?: () => void;
}

const MAX_COORDINATE_EMU: number = 27273042329600;

/**
 * @param {number} value - Points.
 * @param {string} label - Member name.
 * @param {string} partName - Diagnostic part.
 * @returns {number} Whole EMU.
 */
function emu(value: number, label: string, partName: string): number {
    if (typeof value !== 'number' || !isFinite(value)) {
        throw new ShapeTransformError(`${label} must be a finite number of points`, { partName });
    }
    const result: number = Math.round(value * EMU_PER_POINT);
    if (Math.abs(result) > MAX_COORDINATE_EMU) {
        throw new ShapeTransformError(`${label} is outside the range a presentation can hold`, { partName });
    }
    return result;
}

/**
 * @param {string} name - Attribute name.
 * @param {string} value - Value.
 * @returns {OoxmlAttribute} Unqualified attribute.
 */
function attr(name: string, value: string): OoxmlAttribute {
    return { namespaceUri: '', localName: name, value };
}

/**
 * @param {string} ns - Namespace URI.
 * @param {string} local - Local name.
 * @param {string} prefix - Prefix hint.
 * @param {OoxmlAttribute[]} attrs - Attributes.
 * @param {OoxmlElement[]} children - Children.
 * @returns {OoxmlElement} Element.
 */
function el(ns: string, local: string, prefix: string, attrs: OoxmlAttribute[], children: OoxmlElement[]): OoxmlElement {
    return { kind: 'element' as 'element', namespaceUri: ns, localName: local, attributes: attrs, children, prefixHint: prefix };
}

/**
 * Computes the `a:xfrm` members for a line from start to end, in EMU.
 *
 * @internal
 * @param {LinePoint} start - Start point.
 * @param {LinePoint} end - End point.
 * @param {string} partName - Diagnostic part.
 * @returns {object} Offset, extent and flips.
 */
export function lineTransformFor(start: LinePoint, end: LinePoint, partName: string): {
    readonly x: number; readonly y: number; readonly cx: number; readonly cy: number;
    readonly flipH: boolean; readonly flipV: boolean;
} {
    const sx: number = emu(start.x, 'start.x', partName);
    const sy: number = emu(start.y, 'start.y', partName);
    const ex: number = emu(end.x, 'end.x', partName);
    const ey: number = emu(end.y, 'end.y', partName);
    return { x: Math.min(sx, ex), y: Math.min(sy, ey), cx: Math.abs(ex - sx), cy: Math.abs(ey - sy), flipH: ex < sx, flipV: ey < sy };
}

/**
 * Appends a straight connector line.
 *
 * @internal
 * @param {AddLineToSlideArgs} args - Host and geometry.
 * @returns {Shape} The new shape (`cxnSp`).
 */
export function addLineToSlide(args: AddLineToSlideArgs): Shape {
    const spTree: OoxmlElement | undefined = findSpTree(args.root);
    if (spTree === undefined) {
        throw new InvalidPackageError('Slide has no p:spTree; cannot add a line', { partName: args.partName });
    }
    const existing: Shape[] = walkSlideShapeTree(args.root, args.limits, args.partName, args.media, args.onMutate);
    if (existing.length >= args.limits.shapesPerSlide) {
        throw new PackageLimitError('shapesPerSlide', { partName: args.partName, actual: existing.length + 1 });
    }
    const t: ReturnType<typeof lineTransformFor> = lineTransformFor(args.start, args.end, args.partName);
    const options: AddLineOptions = args.options === undefined ? {} : args.options;
    const arrow: boolean = options.endArrow === true || options.startArrow === true;
    const id: string = allocateNextDrawingElementId(args.root);
    const kind: LineConnectorKind = options.connector === undefined ? 'straight' : options.connector;
    const prst: string = kind === 'elbow' ? 'bentConnector3' : kind === 'curved' ? 'curvedConnector3' : 'line';
    const kindName: string = kind === 'elbow' ? 'Elbow' : kind === 'curved' ? 'Curved' : 'Straight';
    const name: string = options.name !== undefined ? options.name : kindName + (arrow ? ' Arrow Connector' : ' Connector');
    const cNvPr: OoxmlElement = el(PML_NS, 'cNvPr', 'p', [attr('id', id), attr('name', name)], [buildCreationIdExtLst(creationIdGuid(Number(id) || 1))]);
    const nv: OoxmlElement = el(PML_NS, 'nvCxnSpPr', 'p', [], [cNvPr, el(PML_NS, 'cNvCxnSpPr', 'p', [], []), el(PML_NS, 'nvPr', 'p', [], [])]);
    const xfrmAttrs: OoxmlAttribute[] = [];
    if (t.flipH) { xfrmAttrs.push(attr('flipH', '1')); }
    if (t.flipV) { xfrmAttrs.push(attr('flipV', '1')); }
    const xfrm: OoxmlElement = el(DML_NS, 'xfrm', 'a', xfrmAttrs, [
        el(DML_NS, 'off', 'a', [attr('x', String(t.x)), attr('y', String(t.y))], []),
        el(DML_NS, 'ext', 'a', [attr('cx', String(t.cx)), attr('cy', String(t.cy))], [])
    ]);
    const spPrChildren: OoxmlElement[] = [xfrm, el(DML_NS, 'prstGeom', 'a', [attr('prst', prst)], [el(DML_NS, 'avLst', 'a', [], [])])];
    if (arrow) {
        const ends: OoxmlElement[] = [];
        if (options.startArrow === true) { ends.push(el(DML_NS, 'headEnd', 'a', [attr('type', 'triangle')], [])); }
        if (options.endArrow === true) { ends.push(el(DML_NS, 'tailEnd', 'a', [attr('type', 'triangle')], [])); }
        spPrChildren.push(el(DML_NS, 'ln', 'a', [], ends));
    }
    const scheme: (val: string) => OoxmlElement = (val: string): OoxmlElement => el(DML_NS, 'schemeClr', 'a', [attr('val', val)], []);
    const style: OoxmlElement = el(PML_NS, 'style', 'p', [], [
        el(DML_NS, 'lnRef', 'a', [attr('idx', '2')], [scheme('accent1')]),
        el(DML_NS, 'fillRef', 'a', [attr('idx', '0')], [scheme('accent1')]),
        el(DML_NS, 'effectRef', 'a', [attr('idx', '1')], [scheme('accent1')]),
        el(DML_NS, 'fontRef', 'a', [attr('idx', 'minor')], [scheme('tx1')])
    ]);
    const cxnSp: OoxmlElement = el(PML_NS, 'cxnSp', 'p', [], [nv, el(PML_NS, 'spPr', 'p', [], spPrChildren), style]);
    asMutable(spTree).children.push(cxnSp);
    if (args.onMutate !== undefined) {
        args.onMutate();
    }
    return Shape.create(cxnSp, 'cxnSp', id, name, args.limits, args.partName, args.media, 0, args.onMutate, args.root, [spTree]);
}

/**
 * @param {OoxmlElement} shape - Shape element.
 * @returns {boolean} Whether it is a straight line: a connector or auto shape with preset `line`.
 */
export function isStraightLineElement(shape: OoxmlElement): boolean {
    if (shape.localName !== 'cxnSp' && shape.localName !== 'sp') {
        return false;
    }
    const spPr: OoxmlElement | undefined = findChild(shape, PML_NS, 'spPr');
    const geom: OoxmlElement | undefined = spPr === undefined ? undefined : findChild(spPr, DML_NS, 'prstGeom');
    // A line, or a three-segment connector: all of them run from one corner of their box to the opposite one.
    const prst: string | undefined = geom === undefined ? undefined : getAttr(geom, '', 'prst');
    return prst === 'line' || prst === 'straightConnector1' || prst === 'bentConnector3' || prst === 'curvedConnector3';
}

/**
 * Reads the direct start and end points, in points, of a straight line (flips and rotation applied).
 *
 * @internal
 * @param {OoxmlElement} shape - Shape element.
 * @returns {object | undefined} Both points, or `undefined` when the shape is not a straight line or has no transform of its own.
 */
export function readLineEndpoints(shape: OoxmlElement): { readonly start: LinePoint; readonly end: LinePoint } | undefined {
    if (!isStraightLineElement(shape)) {
        return undefined;
    }
    const xfrm: OoxmlElement | undefined = findShapeXfrm(shape);
    if (xfrm === undefined) {
        return undefined;
    }
    const off: OoxmlElement | undefined = findChild(xfrm, DML_NS, 'off');
    const ext: OoxmlElement | undefined = findChild(xfrm, DML_NS, 'ext');
    if (off === undefined || ext === undefined) {
        return undefined;
    }
    const x: number = Number(getAttr(off, '', 'x'));
    const y: number = Number(getAttr(off, '', 'y'));
    const cx: number = Number(getAttr(ext, '', 'cx'));
    const cy: number = Number(getAttr(ext, '', 'cy'));
    if (!isFinite(x) || !isFinite(y) || !isFinite(cx) || !isFinite(cy)) {
        return undefined;
    }
    const flipH: boolean = getAttr(xfrm, '', 'flipH') === '1' || getAttr(xfrm, '', 'flipH') === 'true';
    const flipV: boolean = getAttr(xfrm, '', 'flipV') === '1' || getAttr(xfrm, '', 'flipV') === 'true';
    const rotRaw: number = Number(getAttr(xfrm, '', 'rot'));
    const rot: number = isFinite(rotRaw) ? rotRaw / 60000 * Math.PI / 180 : 0;
    const centerX: number = x + cx / 2;
    const centerY: number = y + cy / 2;
    const place: (localX: number, localY: number) => LinePoint = (localX: number, localY: number): LinePoint => {
        const dx: number = (flipH ? cx - localX : localX) - cx / 2;
        const dy: number = (flipV ? cy - localY : localY) - cy / 2;
        const rx: number = dx * Math.cos(rot) - dy * Math.sin(rot);
        const ry: number = dx * Math.sin(rot) + dy * Math.cos(rot);
        return { x: (centerX + rx) / EMU_PER_POINT, y: (centerY + ry) / EMU_PER_POINT };
    };
    return { start: place(0, 0), end: place(cx, cy) };
}

/**
 * Writes new start and/or end points into the direct transform of a straight line. The other end stays where it is; rotation
 * is normalised to zero (the same segment is described with flips instead).
 *
 * @internal
 * @param {OoxmlElement} shape - Shape element.
 * @param {object} change - New points.
 * @param {string | undefined} partName - Diagnostic part.
 * @returns {boolean} Whether anything changed.
 */
export function writeLineEndpoints(shape: OoxmlElement, change: { readonly start?: LinePoint; readonly end?: LinePoint },
                                   partName: string | undefined): boolean {
    const current: { readonly start: LinePoint; readonly end: LinePoint } | undefined = readLineEndpoints(shape);
    const xfrm: OoxmlElement | undefined = findShapeXfrm(shape);
    if (current === undefined || xfrm === undefined) {
        throw new ShapeTransformError('Only a straight line with its own transform has start and end points that can be changed',
                                      { partName });
    }
    const part: string = partName === undefined ? '' : partName;
    const t: ReturnType<typeof lineTransformFor> = lineTransformFor(change.start === undefined ? current.start : change.start,
                                                                    change.end === undefined ? current.end : change.end, part);
    const off: OoxmlElement = findChild(xfrm, DML_NS, 'off');
    const ext: OoxmlElement = findChild(xfrm, DML_NS, 'ext');
    const previous: string = JSON.stringify([xfrm.attributes, off.attributes, ext.attributes]);
    const setAttrs: (target: OoxmlElement, wanted: OoxmlAttribute[], drop: string[]) => void = (target: OoxmlElement,
                                                                                                wanted: OoxmlAttribute[],
                                                                                                drop: string[]): void => {
        const kept: OoxmlAttribute[] = target.attributes.filter((a: OoxmlAttribute): boolean => drop.indexOf(a.localName) < 0 ||
            a.namespaceUri !== '');
        asMutable(target).attributes = kept.concat(wanted);
    };
    setAttrs(off, [attr('x', String(t.x)), attr('y', String(t.y))], ['x', 'y']);
    setAttrs(ext, [attr('cx', String(t.cx)), attr('cy', String(t.cy))], ['cx', 'cy']);
    const flips: OoxmlAttribute[] = [];
    if (t.flipH) { flips.push(attr('flipH', '1')); }
    if (t.flipV) { flips.push(attr('flipV', '1')); }
    setAttrs(xfrm, flips, ['flipH', 'flipV', 'rot']);
    return previous !== JSON.stringify([xfrm.attributes, off.attributes, ext.attributes]);
}

