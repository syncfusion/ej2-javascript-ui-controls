/**
 * Shape geometry extras: custom geometry (`a:custGeom`), line end points (`a:prstGeom prst="line"` + `a:xfrm`) and
 * the VML horizontal rule (`o:hr`).
 *
 * All values stay as DrawingML strings where the schema allows guide names or formulas (`ST_AdjCoordinate`,
 * `ST_GeomGuideFormula`), so formulas and command order survive a round trip unchanged.
 */
import { OpenXmlAttribute, OpenXmlElement } from '../../core/xml/index';
import { OpenXmlChild } from '../../core/xml/model';
import { A_NS, WPS_NS, WP_NS } from './host-codec';

/**
 * A point of a custom geometry (`a:pt`, `a:pos`). Both members keep the `ST_AdjCoordinate` string, which is a number in
 * path units or the name of a guide.
 *
 * @private
 */
export interface ShapePoint {
    /** The x coordinate (`@x`). */
    x: string;
    /** The y coordinate (`@y`). */
    y: string;
}

/**
 * A guide of a custom geometry (`a:gd`): an adjust value (`a:avLst`) or a calculated guide (`a:gdLst`).
 *
 * @private
 */
export interface ShapeGuide {
    /** The guide name (`@name`). */
    name: string;
    /** The guide formula (`@fmla`), for example `val 50000` or `*\/ w a b`. */
    formula: string;
}

/**
 * An adjust handle of a custom geometry (`a:ahXY`, `a:ahPolar`).
 *
 * @private
 */
export interface ShapeAdjustHandle {
    /** `xy` for `a:ahXY`, `polar` for `a:ahPolar`. */
    kind: 'xy' | 'polar';
    /** Handle position (`a:pos`). */
    position: ShapePoint;
    /** Attributes of the handle (`gdRefX`, `minX`, `maxX`, `gdRefY`, ... / `gdRefR`, `minR`, `maxR`, `gdRefAng`, ...). */
    attributes: { [name: string]: string };
}

/**
 * A connection site of a custom geometry (`a:cxn`).
 *
 * @private
 */
export interface ShapeConnectionSite {
    /** Connection angle (`@ang`). */
    angle: string;
    /** Connection position (`a:pos`). */
    position: ShapePoint;
}

/**
 * The text rectangle of a custom geometry (`a:rect`).
 *
 * @private
 */
export interface ShapeTextRectangle {
    /** Left (`@l`). */
    left: string;
    /** Top (`@t`). */
    top: string;
    /** Right (`@r`). */
    right: string;
    /** Bottom (`@b`). */
    bottom: string;
}

/**
 * One path command of a custom geometry path, in source order.
 *
 * @private
 */
export interface ShapePathCommand {
    /** Command element: `moveTo`, `lnTo`, `arcTo`, `quadBezTo`, `cubicBezTo` or `close`. */
    kind: 'moveTo' | 'lnTo' | 'arcTo' | 'quadBezTo' | 'cubicBezTo' | 'close';
    /** The `a:pt` children (empty for `arcTo` and `close`). */
    points: ShapePoint[];
    /** Attributes of the command (`wR`, `hR`, `stAng`, `swAng` for `arcTo`). */
    attributes: { [name: string]: string };
}

/**
 * One path of a custom geometry (`a:path`).
 *
 * @private
 */
export interface ShapePath {
    /** Path attributes (`w`, `h`, `fill`, `stroke`, `extrusionOk`). */
    attributes: { [name: string]: string };
    /** The commands in source order. */
    commands: ShapePathCommand[];
}

/**
 * Custom geometry of a shape (`a:custGeom`).
 *
 * @private
 */
export interface CustomGeometry {
    /** Adjust values (`a:avLst/a:gd`). */
    adjustValues: ShapeGuide[];
    /** Calculated guides (`a:gdLst/a:gd`). */
    guides: ShapeGuide[];
    /** Adjust handles (`a:ahLst`). */
    adjustHandles: ShapeAdjustHandle[];
    /** Connection sites (`a:cxnLst`). */
    connectionSites: ShapeConnectionSite[];
    /** Text rectangle (`a:rect`), when present. */
    textRectangle: ShapeTextRectangle | undefined;
    /** Paths (`a:pathLst`). */
    paths: ShapePath[];
}

/**
 * Horizontal rule properties of a VML shape (`o:hr*` attributes).
 *
 * @private
 */
export interface HorizontalRuleFormat {
    /** `o:hrstd`: the rule uses the standard Word appearance. */
    standard: boolean | undefined;
    /** `o:hrnoshade`: the rule is drawn without shading. */
    noShade: boolean | undefined;
    /** `o:hrpct`: the width of the rule as a percentage of the line (tenths of a percent on the wire). */
    percent: number | undefined;
    /** `o:hralign`: `left`, `center` or `right`. */
    alignment: string | undefined;
}

export const O_NS: string = 'urn:schemas-microsoft-com:office:office';

function children(el: OpenXmlElement): ReadonlyArray<OpenXmlElement> {
    return el.children.filter((c: OpenXmlChild): c is OpenXmlElement => c.kind === 'element');
}
function attrValue(el: OpenXmlElement, name: string, ns: string = ''): string | undefined {
    for (const a of el.attributes) {
        if (a.localName === name && a.namespaceUri === ns) {
            return a.value;
        }
    }
    return undefined;
}
function a(name: string, value: string): OpenXmlAttribute {
    return { namespaceUri: '', localName: name, prefix: '', value };
}
function el(localName: string, attributes: OpenXmlAttribute[], kids: OpenXmlElement[]): OpenXmlElement {
    return { kind: 'element', namespaceUri: A_NS, localName, prefix: 'a', attributes, namespaceDeclarations: [], children: kids };
}
function attrsOf(source: OpenXmlElement, exclude: ReadonlyArray<string> = []): { [name: string]: string } {
    const out: { [name: string]: string } = {};
    for (const at of source.attributes) {
        if (at.namespaceUri === '' && exclude.indexOf(at.localName) < 0) {
            out[at.localName] = at.value;
        }
    }
    return out;
}
function attrList(map: { [name: string]: string }): OpenXmlAttribute[] {
    // eslint-disable-next-line security/detect-object-injection -- index/key from a local, controlled structure
    return Object.keys(map).map((k: string): OpenXmlAttribute => a(k, map[k]));
}
function findDeep(root: OpenXmlElement, ns: string, localName: string): OpenXmlElement | undefined {
    if (root.namespaceUri === ns && root.localName === localName) {
        return root;
    }
    for (const c of children(root)) {
        const found: OpenXmlElement | undefined = findDeep(c, ns, localName);
        if (found !== undefined) {
            return found;
        }
    }
    return undefined;
}
function readPoint(parent: OpenXmlElement, childName: string): ShapePoint {
    for (const c of children(parent)) {
        if (c.namespaceUri === A_NS && c.localName === childName) {
            return { x: attrValue(c, 'x') !== undefined ? attrValue(c, 'x') as string : '0', y: attrValue(c, 'y') !== undefined ? attrValue(c, 'y') as string : '0' };
        }
    }
    return { x: '0', y: '0' };
}
function readGuides(list: OpenXmlElement | undefined): ShapeGuide[] {
    const out: ShapeGuide[] = [];
    if (list === undefined) {
        return out;
    }
    for (const g of children(list)) {
        if (g.localName === 'gd') {
            const name: string | undefined = attrValue(g, 'name');
            const fmla: string | undefined = attrValue(g, 'fmla');
            out.push({ name: name !== undefined ? name : '', formula: fmla !== undefined ? fmla : '' });
        }
    }
    return out;
}
function pt(p: ShapePoint, localName: string = 'pt'): OpenXmlElement {
    return el(localName, [a('x', p.x), a('y', p.y)], []);
}
function guideElements(list: ShapeGuide[]): OpenXmlElement[] {
    return list.map((g: ShapeGuide): OpenXmlElement => el('gd', [a('name', g.name), a('fmla', g.formula)], []));
}
const PATH_COMMANDS: ReadonlyArray<string> = ['moveTo', 'lnTo', 'arcTo', 'quadBezTo', 'cubicBezTo', 'close'];

/**
 * Finds the shape properties element (`wps:spPr` or `pic:spPr`) of a shape host.
 *
 * @param {OpenXmlElement} host - The shape host.
 * @returns {OpenXmlElement | undefined} The element.
 * @private
 */
export function findShapeSpPr(host: OpenXmlElement): OpenXmlElement | undefined {
    return findDeep(host, WPS_NS, 'spPr');
}

/**
 * Reads `a:custGeom` of a shape host into a detached model.
 *
 * @param {OpenXmlElement} host - The shape host.
 * @returns {CustomGeometry | undefined} The geometry; `undefined` when the shape has no `a:custGeom`.
 * @private
 */
export function readCustomGeometry(host: OpenXmlElement): CustomGeometry | undefined {
    const spPr: OpenXmlElement | undefined = findShapeSpPr(host);
    if (spPr === undefined) {
        return undefined;
    }
    let cust: OpenXmlElement | undefined;
    for (const c of children(spPr)) {
        if (c.namespaceUri === A_NS && c.localName === 'custGeom') {
            cust = c;
        }
    }
    if (cust === undefined) {
        return undefined;
    }
    const geometry: CustomGeometry = {
        adjustValues: [], guides: [], adjustHandles: [], connectionSites: [], textRectangle: undefined, paths: []
    };
    for (const part of children(cust)) {
        switch (part.localName) {
        case 'avLst':
            geometry.adjustValues = readGuides(part);
            break;
        case 'gdLst':
            geometry.guides = readGuides(part);
            break;
        case 'ahLst':
            for (const h of children(part)) {
                if (h.localName === 'ahXY' || h.localName === 'ahPolar') {
                    geometry.adjustHandles.push({
                        kind: h.localName === 'ahXY' ? 'xy' : 'polar',
                        position: readPoint(h, 'pos'),
                        attributes: attrsOf(h)
                    });
                }
            }
            break;
        case 'cxnLst':
            for (const c of children(part)) {
                if (c.localName === 'cxn') {
                    const ang: string | undefined = attrValue(c, 'ang');
                    geometry.connectionSites.push({ angle: ang !== undefined ? ang : '0', position: readPoint(c, 'pos') });
                }
            }
            break;
        case 'rect': {
            const l: string | undefined = attrValue(part, 'l');
            const t: string | undefined = attrValue(part, 't');
            const r: string | undefined = attrValue(part, 'r');
            const b: string | undefined = attrValue(part, 'b');
            geometry.textRectangle = {
                left: l !== undefined ? l : 'l', top: t !== undefined ? t : 't',
                right: r !== undefined ? r : 'r', bottom: b !== undefined ? b : 'b'
            };
            break;
        }
        case 'pathLst':
            for (const p of children(part)) {
                if (p.localName !== 'path') {
                    continue;
                }
                const path: ShapePath = { attributes: attrsOf(p), commands: [] };
                for (const cmd of children(p)) {
                    if (PATH_COMMANDS.indexOf(cmd.localName) >= 0) {
                        path.commands.push({
                            kind: cmd.localName as ShapePathCommand['kind'],
                            points: children(cmd).filter((x: OpenXmlElement) => x.localName === 'pt').map((x: OpenXmlElement): ShapePoint => readPoint({ ...cmd, children: [x] }, 'pt')),
                            attributes: attrsOf(cmd)
                        });
                    }
                }
                geometry.paths.push(path);
            }
            break;
        default:
            break;
        }
    }
    return geometry;
}

/**
 * Deep copy of a custom geometry (no mutable member is shared).
 *
 * @param {CustomGeometry} source - The geometry.
 * @returns {CustomGeometry} The copy.
 * @private
 */
export function cloneCustomGeometry(source: CustomGeometry): CustomGeometry {
    const copyPoint: (p: ShapePoint) => ShapePoint = (p: ShapePoint): ShapePoint => ({ x: p.x, y: p.y });
    return {
        adjustValues: source.adjustValues.map((g: ShapeGuide): ShapeGuide => ({ name: g.name, formula: g.formula })),
        guides: source.guides.map((g: ShapeGuide): ShapeGuide => ({ name: g.name, formula: g.formula })),
        adjustHandles: source.adjustHandles.map((h: ShapeAdjustHandle): ShapeAdjustHandle =>
            ({ kind: h.kind, position: copyPoint(h.position), attributes: { ...h.attributes } })),
        connectionSites: source.connectionSites.map((c: ShapeConnectionSite): ShapeConnectionSite =>
            ({ angle: c.angle, position: copyPoint(c.position) })),
        textRectangle: source.textRectangle === undefined ? undefined : { ...source.textRectangle },
        paths: source.paths.map((p: ShapePath): ShapePath => ({
            attributes: { ...p.attributes },
            commands: p.commands.map((c: ShapePathCommand): ShapePathCommand =>
                ({ kind: c.kind, points: c.points.map(copyPoint), attributes: { ...c.attributes } }))
        }))
    };
}

/**
 * Builds an `a:custGeom` element from the model.
 *
 * @param {CustomGeometry} geometry - The geometry.
 * @returns {OpenXmlElement} The element.
 * @throws TypeError when a path command kind is not a DrawingML path command.
 * @private
 */
export function buildCustomGeometry(geometry: CustomGeometry): OpenXmlElement {
    const rect: ShapeTextRectangle = geometry.textRectangle !== undefined
        ? geometry.textRectangle : { left: 'l', top: 't', right: 'r', bottom: 'b' };
    const buildCommand: (c: ShapePathCommand) => OpenXmlElement = (c: ShapePathCommand): OpenXmlElement => {
        if (PATH_COMMANDS.indexOf(c.kind) < 0) {
            throw new TypeError(`Unsupported path command "${String(c.kind)}"`);
        }
        return el(c.kind, attrList(c.attributes), c.points.map((q: ShapePoint): OpenXmlElement => pt(q)));
    };
    const paths: OpenXmlElement[] = geometry.paths.map((p: ShapePath): OpenXmlElement =>
        el('path', attrList(p.attributes), p.commands.map(buildCommand)));
    return el('custGeom', [], [
        el('avLst', [], guideElements(geometry.adjustValues)),
        el('gdLst', [], guideElements(geometry.guides)),
        el('ahLst', [], geometry.adjustHandles.map((h: ShapeAdjustHandle): OpenXmlElement =>
            el(h.kind === 'xy' ? 'ahXY' : 'ahPolar', attrList(h.attributes), [pt(h.position, 'pos')]))),
        el('cxnLst', [], geometry.connectionSites.map((c: ShapeConnectionSite): OpenXmlElement =>
            el('cxn', [a('ang', c.angle)], [pt(c.position, 'pos')]))),
        el('rect', [a('l', rect.left), a('t', rect.top), a('r', rect.right), a('b', rect.bottom)], []),
        el('pathLst', [], paths)
    ]);
}

/**
 * Flattens the editing points (every `a:pt` of every path command) in command order.
 *
 * @param {CustomGeometry} geometry - The geometry.
 * @returns {ShapePoint[]} Copies of the points.
 * @private
 */
export function editingPointsOf(geometry: CustomGeometry): ShapePoint[] {
    const out: ShapePoint[] = [];
    for (const path of geometry.paths) {
        for (const cmd of path.commands) {
            for (const p of cmd.points) {
                out.push({ x: p.x, y: p.y });
            }
        }
    }
    return out;
}

// ---------------------------------------------------------------------------------------------
// Line end points
// ---------------------------------------------------------------------------------------------

/**
 * Transform of a line shape in EMU (`a:xfrm`).
 *
 * @private
 */
export interface LineTransform {
    offX: number;
    offY: number;
    cx: number;
    cy: number;
    flipH: boolean;
    flipV: boolean;
}

function intAttr(element: OpenXmlElement, name: string): number {
    const raw: string | undefined = attrValue(element, name);
    const n: number = raw === undefined ? 0 : Number(raw);
    return Number.isFinite(n) ? n : 0;
}
function boolAttr(element: OpenXmlElement, name: string): boolean {
    const raw: string | undefined = attrValue(element, name);
    return raw === '1' || raw === 'true';
}

/**
 * Whether the shape host uses `a:prstGeom prst="line"`.
 *
 * @param {OpenXmlElement} host - The shape host.
 * @returns {boolean} The result.
 * @private
 */
export function isLineGeometry(host: OpenXmlElement): boolean {
    const spPr: OpenXmlElement | undefined = findShapeSpPr(host);
    if (spPr === undefined) {
        return false;
    }
    for (const c of children(spPr)) {
        if (c.namespaceUri === A_NS && c.localName === 'prstGeom') {
            return attrValue(c, 'prst') === 'line';
        }
    }
    return false;
}

/**
 * Reads `a:xfrm` of the shape properties.
 *
 * @param {OpenXmlElement} host - The shape host.
 * @returns {LineTransform | undefined} The transform; `undefined` when the shape has no `a:xfrm`.
 * @private
 */
export function readLineTransform(host: OpenXmlElement): LineTransform | undefined {
    const spPr: OpenXmlElement | undefined = findShapeSpPr(host);
    if (spPr === undefined) {
        return undefined;
    }
    for (const x of children(spPr)) {
        if (x.namespaceUri === A_NS && x.localName === 'xfrm') {
            let off: OpenXmlElement | undefined;
            let ext: OpenXmlElement | undefined;
            for (const c of children(x)) {
                if (c.localName === 'off') {
                    off = c;
                } else if (c.localName === 'ext') {
                    ext = c;
                }
            }
            return {
                offX: off === undefined ? 0 : intAttr(off, 'x'),
                offY: off === undefined ? 0 : intAttr(off, 'y'),
                cx: ext === undefined ? 0 : Math.abs(intAttr(ext, 'cx')),
                cy: ext === undefined ? 0 : Math.abs(intAttr(ext, 'cy')),
                flipH: boolAttr(x, 'flipH'),
                flipV: boolAttr(x, 'flipV')
            };
        }
    }
    return undefined;
}

/**
 * End points of a line in EMU from its transform: non-flipped from = (x, y) to = (x + cx, y + cy); each flip reverses the
 * logical direction on its axis.
 *
 * @param {LineTransform} t - The transform.
 * @returns {object} The end points.
 * @private
 */
export function lineEndpointsOf(t: LineTransform): { fromX: number; fromY: number; toX: number; toY: number; } {
    return {
        fromX: t.flipH ? t.offX + t.cx : t.offX,
        toX: t.flipH ? t.offX : t.offX + t.cx,
        fromY: t.flipV ? t.offY + t.cy : t.offY,
        toY: t.flipV ? t.offY : t.offY + t.cy
    };
}

/**
 * Transform for the given end points; `cx` and `cy` are non-negative and the flips carry the direction. When an axis
 * has no extent the previous flip is kept.
 *
 * @param {object} p - The end points in EMU.
 * @param {LineTransform} previous - The transform before the change.
 * @returns {LineTransform} The new transform.
 * @private
 */
export function transformForEndpoints(
    p: { fromX: number; fromY: number; toX: number; toY: number; },
    previous: LineTransform
): LineTransform {
    return {
        offX: Math.min(p.fromX, p.toX),
        offY: Math.min(p.fromY, p.toY),
        cx: Math.abs(p.toX - p.fromX),
        cy: Math.abs(p.toY - p.fromY),
        flipH: p.fromX === p.toX ? previous.flipH : p.fromX > p.toX,
        flipV: p.fromY === p.toY ? previous.flipV : p.fromY > p.toY
    };
}

function replaceAttr(element: OpenXmlElement, name: string, value: string | undefined): OpenXmlElement {
    const kept: OpenXmlAttribute[] = element.attributes.filter((x: OpenXmlAttribute) => !(x.localName === name && x.namespaceUri === ''));
    const attributes: OpenXmlAttribute[] = value === undefined ? kept : kept.concat([a(name, value)]);
    return { ...element, attributes };
}

/**
 * Applies geometry overrides to a detached copy of a shape host (never mutates the input tree's shared members: the
 * caller passes a deep clone).
 *
 * @param {OpenXmlElement} host - A deep clone of the shape host; it is modified in place.
 * @param {object} overrides - The values to write.
 * @returns {OpenXmlElement} The patched host.
 * @private
 */
export function patchShapeGeometry(
    host: OpenXmlElement,
    overrides: { line?: LineTransform; custom?: CustomGeometry; }
): OpenXmlElement {
    const spPr: OpenXmlElement | undefined = findShapeSpPr(host);
    if (spPr === undefined) {
        return host;
    }
    const kids: OpenXmlChild[] = spPr.children.slice();
    if (overrides.line !== undefined) {
        const t: LineTransform = overrides.line;
        const index: number = kids.findIndex((c: OpenXmlChild) => c.kind === 'element' && c.namespaceUri === A_NS && c.localName === 'xfrm');
        // eslint-disable-next-line security/detect-object-injection -- index/key from a local, controlled structure
        let xfrm: OpenXmlElement = index >= 0 ? kids[index] as OpenXmlElement : el('xfrm', [], []);
        xfrm = replaceAttr(xfrm, 'flipH', t.flipH ? '1' : undefined);
        xfrm = replaceAttr(xfrm, 'flipV', t.flipV ? '1' : undefined);
        const rest: OpenXmlChild[] = xfrm.children.filter((c: OpenXmlChild) => !(c.kind === 'element' && (c.localName === 'off' || c.localName === 'ext')));
        xfrm = {
            ...xfrm,
            children: [el('off', [a('x', String(t.offX)), a('y', String(t.offY))], []), el('ext', [a('cx', String(t.cx)), a('cy', String(t.cy))], [])].concat(rest as OpenXmlElement[])
        };
        if (index >= 0) {
            // eslint-disable-next-line security/detect-object-injection -- index/key from a local, controlled structure
            kids[index] = xfrm;
        } else {
            kids.unshift(xfrm);
        }
        const extent: OpenXmlElement | undefined = findDeep(host, WP_NS, 'extent');
        if (extent !== undefined) {
            const patched: OpenXmlElement = replaceAttr(replaceAttr(extent, 'cx', String(t.cx)), 'cy', String(t.cy));
            (extent as { attributes: ReadonlyArray<OpenXmlAttribute>; }).attributes = patched.attributes;
        }
    }
    if (overrides.custom !== undefined) {
        const built: OpenXmlElement = buildCustomGeometry(overrides.custom);
        const index: number = kids.findIndex((c: OpenXmlChild) => c.kind === 'element' && c.namespaceUri === A_NS && c.localName === 'custGeom');
        if (index >= 0) {
            // eslint-disable-next-line security/detect-object-injection -- index/key from a local, controlled structure
            kids[index] = built;
        } else {
            const preset: number = kids.findIndex((c: OpenXmlChild) => c.kind === 'element' && c.namespaceUri === A_NS && c.localName === 'prstGeom');
            if (preset >= 0) {
                // eslint-disable-next-line security/detect-object-injection -- index/key from a local, controlled structure
                kids[preset] = built;
            } else {
                const afterXfrm: number = kids.findIndex((c: OpenXmlChild) => c.kind === 'element' && c.namespaceUri === A_NS && c.localName === 'xfrm');
                kids.splice(afterXfrm + 1, 0, built);
            }
        }
    }
    (spPr as { children: ReadonlyArray<OpenXmlChild>; }).children = kids;
    return host;
}

// ---------------------------------------------------------------------------------------------
// Horizontal rule
// ---------------------------------------------------------------------------------------------

function vmlBool(raw: string | undefined): boolean | undefined {
    if (raw === undefined) {
        return undefined;
    }
    const v: string = raw.trim().toLowerCase();
    return v === 't' || v === 'true' || v === '1' || v === 'on';
}
function findHrElement(root: OpenXmlElement): OpenXmlElement | undefined {
    if (attrValue(root, 'hr', O_NS) !== undefined) {
        return root;
    }
    for (const c of children(root)) {
        const found: OpenXmlElement | undefined = findHrElement(c);
        if (found !== undefined) {
            return found;
        }
    }
    return undefined;
}

/**
 * Whether a VML shape host carries `o:hr` (a true value). Never inferred from the shape height.
 *
 * @param {OpenXmlElement} host - The shape host.
 * @returns {boolean} The result.
 * @private
 */
export function isHorizontalRuleHost(host: OpenXmlElement): boolean {
    const hr: OpenXmlElement | undefined = findHrElement(host);
    return hr !== undefined && vmlBool(attrValue(hr, 'hr', O_NS)) === true;
}

/**
 * Reads `o:hrstd`, `o:hrnoshade`, `o:hrpct` and `o:hralign` of a VML shape host.
 *
 * @param {OpenXmlElement} host - The shape host.
 * @returns {HorizontalRuleFormat | undefined} The values; `undefined` when the host is not a horizontal rule.
 * @private
 */
export function readHorizontalRule(host: OpenXmlElement): HorizontalRuleFormat | undefined {
    const hr: OpenXmlElement | undefined = findHrElement(host);
    if (hr === undefined || vmlBool(attrValue(hr, 'hr', O_NS)) !== true) {
        return undefined;
    }
    const pct: string | undefined = attrValue(hr, 'hrpct', O_NS);
    const parsed: number = pct === undefined ? NaN : Number(pct);
    return {
        standard: vmlBool(attrValue(hr, 'hrstd', O_NS)),
        noShade: vmlBool(attrValue(hr, 'hrnoshade', O_NS)),
        percent: Number.isFinite(parsed) ? parsed : undefined,
        alignment: attrValue(hr, 'hralign', O_NS)
    };
}
