/**
 * Reads a PresentationML package into the intermediate representation.
 *
 * @remarks
 * Element meanings follow ECMA-376 Part 1 (`p:sld` §19.3.1.38, `p:sp` §19.3.1.43, `p:pic` §19.3.1.37,
 * `p:graphicFrame` §19.3.1.21, `p:cxnSp` §19.3.1.19, `p:grpSp` §19.3.1.22, `a:tbl` §21.1.3.13,
 * `p:transition` §19.3.1.50). Layout and master content is resolved so the ODF side receives plain
 * values: placeholder geometry, text styles and theme colours. Unsupported constructs are reported
 * through the diagnostics collector and never throw.
 *
 * @packageDocumentation
 */
import { OoxmlElement } from '../../core/xml/index';
import { DiagnosticsCollector } from './diagnostics';
import { IrAutoShape, IrFill, IrGroup, IrLine, IrLineShape, IrMaster, IrPicture, IrPresentation, IrShape, IrShapeBase, IrSlide, IrTable,
    IrTableCell, IrTextBody, IrTextShape, IrTransition } from './ir';
import { OoxmlPackage, OoxmlRelationship, oa, ox, oxAll, oxText } from './pptx-package';
import { readChart } from './pptx-chart';
import { applyBodyProperties, readTextBody, TextReadContext } from './pptx-text';
import { ThemeContext } from './pptx-theme';

const EMU_PER_POINT: number = 12700;
const MEDIA_TYPES: { [extension: string]: string } = {
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml',
    tif: 'image/tiff', tiff: 'image/tiff', emf: 'image/x-emf', wmf: 'image/x-wmf'
};

/** Position transform applied to the children of a group. */
interface Transform {
    ox: number;
    oy: number;
    sx: number;
    sy: number;
}

const IDENTITY: Transform = { ox: 0, oy: 0, sx: 1, sy: 1 };

/** Source parts one shape tree is read in. */
interface TreeContext {
    pkg: OoxmlPackage;
    partName: string;
    theme: ThemeContext;
    diagnostics: DiagnosticsCollector;
    locationPrefix: string;
    layout: OoxmlElement | undefined;
    master: OoxmlElement | undefined;
    presentation: OoxmlElement | undefined;
    /** When true, placeholders of the tree itself are skipped (building master page content). */
    skipPlaceholders?: boolean;
}

function num(value: string | undefined): number | undefined {
    if (value === undefined) {
        return undefined;
    }
    const parsed: number = parseInt(value, 10);
    return isNaN(parsed) ? undefined : parsed;
}

function placeholderOf(shape: OoxmlElement): OoxmlElement | undefined {
    return ox(ox(ox(shape, 'nvSpPr') || ox(shape, 'nvPicPr') || ox(shape, 'nvGraphicFramePr'), 'nvPr'), 'ph');
}

function treeShapes(root: OoxmlElement | undefined): OoxmlElement[] {
    return oxAll(ox(ox(root, 'cSld'), 'spTree'));
}

function normalizedType(ph: OoxmlElement): string {
    const type: string = oa(ph, 'type') || 'body';
    if (type === 'ctrTitle') {
        return 'title';
    }
    return type === 'subTitle' || type === 'obj' ? 'body' : type;
}

function findPlaceholder(root: OoxmlElement | undefined, ph: OoxmlElement): OoxmlElement | undefined {
    const shapes: OoxmlElement[] = treeShapes(root);
    const idx: string | undefined = oa(ph, 'idx');
    let byType: OoxmlElement | undefined;
    for (let i: number = 0; i < shapes.length; i++) {
        const other: OoxmlElement | undefined = placeholderOf(shapes[i]);
        if (other === undefined) {
            continue;
        }
        if (idx !== undefined && oa(other, 'idx') === idx && idx !== '0') {
            return shapes[i];
        }
        if (byType === undefined && normalizedType(other) === normalizedType(ph)) {
            byType = shapes[i];
        }
    }
    return byType;
}

function offsetOf(element: OoxmlElement | undefined): { x: number; y: number; cx: number; cy: number } | undefined {
    const off: OoxmlElement | undefined = ox(element, 'off');
    const ext: OoxmlElement | undefined = ox(element, 'ext');
    if (off === undefined || ext === undefined) {
        return undefined;
    }
    return { x: num(oa(off, 'x')) || 0, y: num(oa(off, 'y')) || 0, cx: num(oa(ext, 'cx')) || 0, cy: num(oa(ext, 'cy')) || 0 };
}

function xfrmOf(shape: OoxmlElement): OoxmlElement | undefined {
    const spPr: OoxmlElement | undefined = ox(shape, 'spPr');
    return ox(spPr, 'xfrm') || ox(shape, 'xfrm');
}

function readFillOf(holder: OoxmlElement | undefined, context: TreeContext, location: string): IrFill | undefined {
    const kids: OoxmlElement[] = oxAll(holder);
    for (let i: number = 0; i < kids.length; i++) {
        const name: string = kids[i].localName;
        if (name === 'noFill') {
            return { kind: 'none' };
        }
        if (name === 'solidFill') {
            const colour: { hex: string; opacityPercent?: number } | undefined = context.theme.resolve(oxAll(kids[i])[0]);
            if (colour === undefined) {
                return undefined;
            }
            const fill: IrFill = { kind: 'solid', colorHex: colour.hex };
            if (colour.opacityPercent !== undefined) {
                fill.opacityPercent = colour.opacityPercent;
            }
            return fill;
        }
        if (name === 'gradFill') {
            const stops: OoxmlElement[] = oxAll(ox(kids[i], 'gsLst'), 'gs');
            const first: { hex: string } | undefined = stops.length > 0 ? context.theme.resolve(oxAll(stops[0])[0]) : undefined;
            context.diagnostics.add({
                code: 'odp.fill.gradient-approximated', element: 'a:gradFill', location, severity: 'approximated',
                message: 'A gradient fill is written as a solid fill using its first colour.'
            });
            return first === undefined ? undefined : { kind: 'solid', colorHex: first.hex };
        }
        if (name === 'blipFill' || name === 'pattFill') {
            context.diagnostics.add({
                code: 'odp.fill.unsupported', element: 'a:' + name, location, severity: 'dropped',
                message: 'A ' + name + ' on a shape is not converted.'
            });
            return undefined;
        }
    }
    return undefined;
}

function readLineOf(spPr: OoxmlElement | undefined, context: TreeContext, location: string): IrLine | undefined {
    const ln: OoxmlElement | undefined = ox(spPr, 'ln');
    if (ln === undefined) {
        return undefined;
    }
    if (ox(ln, 'noFill') !== undefined) {
        return { kind: 'none' };
    }
    const line: IrLine = { kind: 'solid' };
    const dash: string | undefined = oa(ox(ln, 'prstDash'), 'val');
    if (dash !== undefined && dash !== 'solid') {
        line.kind = 'dash';
    }
    const width: number | undefined = num(oa(ln, 'w'));
    if (width !== undefined) {
        line.widthPt = width / EMU_PER_POINT;
    }
    const fill: IrFill | undefined = readFillOf(ln, context, location);
    if (fill !== undefined && fill.colorHex !== undefined) {
        line.colorHex = fill.colorHex;
    }
    const head: string = oa(ox(ln, 'headEnd'), 'type') || 'none';
    const tail: string = oa(ox(ln, 'tailEnd'), 'type') || 'none';
    if (head !== 'none' || tail !== 'none') {
        context.diagnostics.add({
            code: 'odp.line.arrowhead', element: 'a:headEnd', location, severity: 'dropped',
            message: 'Arrowheads are not converted.'
        });
    }
    return line;
}

function styleColour(shape: OoxmlElement, ref: string, context: TreeContext): { hex: string; index: number } | undefined {
    const element: OoxmlElement | undefined = ox(ox(shape, 'style'), ref);
    const index: number = num(oa(element, 'idx')) || 0;
    if (element === undefined) {
        return undefined;
    }
    const colour: { hex: string } | undefined = context.theme.resolve(oxAll(element)[0]);
    return colour === undefined ? undefined : { hex: colour.hex, index };
}

function readBaseShape(shape: OoxmlElement, kind: string, index: number, context: TreeContext, transform: Transform,
                       inheritFrom: OoxmlElement[]): IrShapeBase {
    const c: OoxmlElement | undefined = ox(ox(shape, 'nvSpPr') || ox(shape, 'nvPicPr') || ox(shape, 'nvGraphicFramePr') ||
        ox(shape, 'nvCxnSpPr') || ox(shape, 'nvGrpSpPr'), 'cNvPr');
    const location: string = context.locationPrefix + ' ' + kind + ' ' + (index + 1);
    const base: IrShapeBase = { name: oa(c, 'name') || '', location };
    const description: string | undefined = oa(c, 'descr');
    if (description !== undefined && description.length > 0) {
        base.description = description;
    }
    const title: string | undefined = oa(c, 'title');
    if (title !== undefined && title.length > 0) {
        base.title = title;
    }
    const ph: OoxmlElement | undefined = placeholderOf(shape);
    if (ph !== undefined) {
        base.placeholder = oa(ph, 'type') || 'body';
    }
    let xfrm: OoxmlElement | undefined = xfrmOf(shape);
    for (let i: number = 0; xfrm === undefined && i < inheritFrom.length; i++) {
        xfrm = xfrmOf(inheritFrom[i]);
    }
    const geometry: { x: number; y: number; cx: number; cy: number } | undefined = offsetOf(xfrm);
    if (geometry !== undefined) {
        base.xPt = (transform.ox + geometry.x * transform.sx) / EMU_PER_POINT;
        base.yPt = (transform.oy + geometry.y * transform.sy) / EMU_PER_POINT;
        base.widthPt = geometry.cx * transform.sx / EMU_PER_POINT;
        base.heightPt = geometry.cy * transform.sy / EMU_PER_POINT;
    }
    const rotation: number | undefined = num(oa(xfrm, 'rot'));
    if (rotation !== undefined && rotation !== 0) {
        base.rotationDeg = rotation / 60000;
    }
    if (oa(xfrm, 'flipH') === '1' || oa(xfrm, 'flipH') === 'true') {
        base.flipH = true;
    }
    if (oa(xfrm, 'flipV') === '1' || oa(xfrm, 'flipV') === 'true') {
        base.flipV = true;
    }
    return base;
}

function readFillAndLine(shape: OoxmlElement, base: IrShapeBase, context: TreeContext): void {
    const spPr: OoxmlElement | undefined = ox(shape, 'spPr');
    let fill: IrFill | undefined = readFillOf(spPr, context, base.location);
    if (fill === undefined && spPr !== undefined && !hasFillChild(spPr)) {
        const ref: { hex: string; index: number } | undefined = styleColour(shape, 'fillRef', context);
        if (ref !== undefined && ref.index > 0) {
            fill = { kind: 'solid', colorHex: ref.hex };
        }
    }
    if (fill !== undefined) {
        base.fill = fill;
    }
    let line: IrLine | undefined = readLineOf(spPr, context, base.location);
    if (line === undefined || (line.kind !== 'none' && line.colorHex === undefined)) {
        const ref: { hex: string; index: number } | undefined = styleColour(shape, 'lnRef', context);
        if (ref !== undefined && ref.index > 0 && (line === undefined || line.kind !== 'none')) {
            const width: number | undefined = line !== undefined && line.widthPt !== undefined ? line.widthPt
                : (context.theme.lineWidths[ref.index - 1] || 12700) / EMU_PER_POINT;
            line = { kind: line === undefined ? 'solid' : line.kind, colorHex: ref.hex, widthPt: width };
        }
    }
    if (line !== undefined) {
        base.line = line;
    }
}

function hasFillChild(spPr: OoxmlElement): boolean {
    const names: string[] = ['noFill', 'solidFill', 'gradFill', 'blipFill', 'pattFill', 'grpFill'];
    for (let i: number = 0; i < names.length; i++) {
        if (ox(spPr, names[i]) !== undefined) {
            return true;
        }
    }
    return false;
}

function readText(shape: OoxmlElement, context: TreeContext, location: string, layoutShape: OoxmlElement | undefined,
                  masterShape: OoxmlElement | undefined): IrTextBody {
    const ph: OoxmlElement | undefined = placeholderOf(shape);
    const textContext: TextReadContext = {
        pkg: context.pkg, partName: context.partName, theme: context.theme, diagnostics: context.diagnostics, location
    };
    const sources: Array<OoxmlElement | undefined> = [context.presentation === undefined ? undefined : ox(context.presentation, 'defaultTextStyle')];
    if (context.master !== undefined) {
        const styles: OoxmlElement | undefined = ox(context.master, 'txStyles');
        if (ph !== undefined) {
            const type: string = normalizedType(ph);
            sources.push(ox(styles, type === 'title' ? 'titleStyle' : (type === 'body' ? 'bodyStyle' : 'otherStyle')));
        } else {
            sources.push(undefined);
        }
    }
    sources.push(ox(ox(masterShape, 'txBody'), 'lstStyle'));
    sources.push(ox(ox(layoutShape, 'txBody'), 'lstStyle'));
    sources.push(ox(ox(shape, 'txBody'), 'lstStyle'));
    const fontRef: { hex: string } | undefined = styleColour(shape, 'fontRef', context);
    const body: IrTextBody = readTextBody(ox(shape, 'txBody'), sources, textContext, fontRef === undefined ? {} : { colorHex: fontRef.hex });
    applyBodyProperties(body, [ox(ox(masterShape, 'txBody'), 'bodyPr'), ox(ox(layoutShape, 'txBody'), 'bodyPr'), ox(ox(shape, 'txBody'), 'bodyPr')]);
    return body;
}

function readPicture(shape: OoxmlElement, index: number, context: TreeContext, transform: Transform): IrPicture | undefined {
    const base: IrShapeBase = readBaseShape(shape, 'picture', index, context, transform, []);
    const blipFill: OoxmlElement | undefined = ox(shape, 'blipFill');
    const blip: OoxmlElement | undefined = ox(blipFill, 'blip');
    const rel: OoxmlRelationship | undefined = context.pkg.relationship(context.partName, oa(blip, 'embed'));
    const data: Uint8Array | undefined = rel === undefined || rel.external ? undefined : context.pkg.bytes(rel.target);
    if (rel === undefined || data === undefined) {
        context.diagnostics.add({
            code: 'odp.picture.not-embedded', element: 'a:blip', location: base.location, severity: 'dropped',
            message: 'The picture is linked or missing; linked pictures are never fetched.'
        });
        return undefined;
    }
    const extension: string = rel.target.slice(rel.target.lastIndexOf('.') + 1).toLowerCase();
    const picture: IrPicture = Object.assign({}, base, {
        kind: 'picture' as 'picture', entry: rel.target.replace(/^\//, ''), mediaType: MEDIA_TYPES[extension] || 'image/png', data
    });
    const src: OoxmlElement | undefined = ox(blipFill, 'srcRect');
    if (src !== undefined) {
        picture.crop = {
            left: (num(oa(src, 'l')) || 0) / 1000, top: (num(oa(src, 't')) || 0) / 1000,
            right: (num(oa(src, 'r')) || 0) / 1000, bottom: (num(oa(src, 'b')) || 0) / 1000
        };
    }
    return picture;
}

function readTable(frame: OoxmlElement, base: IrShapeBase, table: OoxmlElement, context: TreeContext): IrTable {
    const columns: number[] = oxAll(ox(table, 'tblGrid'), 'gridCol').map((c: OoxmlElement): number => (num(oa(c, 'w')) || 0) / EMU_PER_POINT);
    const rows: Array<{ heightPt?: number; cells: IrTableCell[] }> = [];
    const textContext: TextReadContext = {
        pkg: context.pkg, partName: context.partName, theme: context.theme, diagnostics: context.diagnostics, location: base.location
    };
    const rowElements: OoxmlElement[] = oxAll(table, 'tr');
    for (let r: number = 0; r < rowElements.length; r++) {
        const cells: IrTableCell[] = [];
        const cellElements: OoxmlElement[] = oxAll(rowElements[r], 'tc');
        for (let c: number = 0; c < cellElements.length; c++) {
            const cell: OoxmlElement = cellElements[c];
            const body: IrTextBody = readTextBody(ox(cell, 'txBody'), [context.presentation === undefined ? undefined : ox(context.presentation, 'defaultTextStyle')],
                                                  textContext, {});
            const tcPr: OoxmlElement | undefined = ox(cell, 'tcPr');
            const entry: IrTableCell = {
                text: body,
                columnSpan: num(oa(cell, 'gridSpan')) || 1,
                rowSpan: num(oa(cell, 'rowSpan')) || 1,
                covered: oa(cell, 'hMerge') === '1' || oa(cell, 'hMerge') === 'true' || oa(cell, 'vMerge') === '1' || oa(cell, 'vMerge') === 'true'
            };
            const fill: IrFill | undefined = readFillOf(tcPr, context, base.location);
            if (fill !== undefined && fill.colorHex !== undefined) {
                entry.fillHex = fill.colorHex;
            }
            cells.push(entry);
        }
        const height: number | undefined = num(oa(rowElements[r], 'h'));
        rows.push(height === undefined ? { cells } : { heightPt: height / EMU_PER_POINT, cells });
    }
    const result: IrTable = Object.assign({}, base, { kind: 'table' as 'table', columnWidthsPt: columns, rows });
    const properties: OoxmlElement | undefined = ox(table, 'tblPr');
    const flags: Array<[string, 'firstRow' | 'bandedRows' | 'firstColumn' | 'lastColumn' | 'lastRow' | 'bandedColumns']> = [
        ['firstRow', 'firstRow'], ['bandRow', 'bandedRows'], ['firstCol', 'firstColumn'], ['lastCol', 'lastColumn'],
        ['lastRow', 'lastRow'], ['bandCol', 'bandedColumns']
    ];
    for (let i: number = 0; i < flags.length; i++) {
        const value: string | undefined = oa(properties, flags[i][0]);
        if (value !== undefined) {
            result[flags[i][1]] = value === '1' || value === 'true';
        }
    }
    return result;
}

function readGraphicFrame(shape: OoxmlElement, index: number, context: TreeContext, transform: Transform): IrShape | undefined {
    const base: IrShapeBase = readBaseShape(shape, 'frame', index, context, transform, []);
    const data: OoxmlElement | undefined = ox(ox(shape, 'graphic'), 'graphicData');
    const table: OoxmlElement | undefined = ox(data, 'tbl');
    if (table !== undefined) {
        return readTable(shape, base, table, context);
    }
    const chart: OoxmlElement | undefined = ox(data, 'chart');
    if (chart !== undefined) {
        return readChart(chart, base, context.pkg, context.partName, context.theme, context.diagnostics);
    }
    const uri: string = oa(data, 'uri') || '';
    context.diagnostics.add({
        code: 'odp.graphicFrame.unsupported', element: 'p:graphicFrame (' + uri.slice(uri.lastIndexOf('/') + 1) + ')',
        location: base.location, severity: 'dropped', message: 'This kind of graphic frame (SmartArt, OLE object, media or other) is not converted.'
    });
    return undefined;
}

function readConnector(shape: OoxmlElement, index: number, context: TreeContext, transform: Transform): IrLineShape | undefined {
    const base: IrShapeBase = readBaseShape(shape, 'connector', index, context, transform, []);
    if (base.xPt === undefined || base.yPt === undefined || base.widthPt === undefined || base.heightPt === undefined) {
        return undefined;
    }
    const preset: string = oa(ox(ox(shape, 'spPr'), 'prstGeom'), 'prst') || 'line';
    if (preset !== 'line' && preset !== 'straightConnector1') {
        context.diagnostics.add({
            code: 'odp.connector.approximated', element: 'a:prstGeom ' + preset, location: base.location, severity: 'approximated',
            message: 'A bent or curved connector is written as a straight line.'
        });
    }
    readFillAndLine(shape, base, context);
    const x2: number = base.xPt + base.widthPt;
    const y2: number = base.yPt + base.heightPt;
    return Object.assign({}, base, {
        kind: 'line' as 'line',
        x1Pt: base.flipH ? x2 : base.xPt, y1Pt: base.flipV ? y2 : base.yPt,
        x2Pt: base.flipH ? base.xPt : x2, y2Pt: base.flipV ? base.yPt : y2
    });
}

function readShape(shape: OoxmlElement, index: number, context: TreeContext, transform: Transform): IrShape | undefined {
    const ph: OoxmlElement | undefined = placeholderOf(shape);
    const layoutShape: OoxmlElement | undefined = ph === undefined || context.layout === undefined ? undefined : findPlaceholder(context.layout, ph);
    const masterShape: OoxmlElement | undefined = ph === undefined || context.master === undefined ? undefined : findPlaceholder(context.master, ph);
    const inherit: OoxmlElement[] = [];
    if (layoutShape !== undefined) {
        inherit.push(layoutShape);
    }
    if (masterShape !== undefined) {
        inherit.push(masterShape);
    }
    const base: IrShapeBase = readBaseShape(shape, 'shape', index, context, transform, inherit);
    readFillAndLine(shape, base, context);
    const geometry: OoxmlElement | undefined = ox(ox(shape, 'spPr'), 'prstGeom');
    const preset: string = oa(geometry, 'prst') || 'rect';
    const isTextBox: boolean = oa(ox(ox(shape, 'nvSpPr'), 'cNvSpPr'), 'txBox') === '1' || oa(ox(ox(shape, 'nvSpPr'), 'cNvSpPr'), 'txBox') === 'true';
    if (ox(ox(shape, 'spPr'), 'custGeom') !== undefined) {
        context.diagnostics.add({
            code: 'odp.shape.custom-geometry', element: 'a:custGeom', location: base.location, severity: 'approximated',
            message: 'Freeform geometry is written as a rectangle with the same bounds.'
        });
    }
    const text: IrTextBody = readText(shape, context, base.location, layoutShape, masterShape);
    if (ph !== undefined || isTextBox || (preset === 'rect' && ox(ox(shape, 'spPr'), 'custGeom') === undefined && base.fill === undefined
        && base.line === undefined)) {
        return Object.assign({}, base, { kind: 'text' as 'text', text });
    }
    const auto: IrAutoShape = Object.assign({}, base, { kind: 'shape' as 'shape', source: 'p:sp', geometry: preset });
    if (text.paragraphs.length > 0) {
        auto.text = text;
    }
    const adjustments: { [name: string]: number } = {};
    oxAll(ox(geometry, 'avLst'), 'gd').forEach((guide: OoxmlElement): void => {
        const name: string | undefined = oa(guide, 'name');
        const formula: RegExpExecArray | null = /^val\s+(-?[0-9]+)$/.exec(oa(guide, 'fmla') || '');
        if (name !== undefined && formula !== null) {
            adjustments[name] = parseInt(formula[1], 10);
        }
    });
    if (Object.keys(adjustments).length > 0) {
        auto.adjustments = adjustments;
    }
    return auto;
}

function readGroup(shape: OoxmlElement, index: number, context: TreeContext, transform: Transform): IrGroup {
    const base: IrShapeBase = readBaseShape(shape, 'group', index, context, transform, []);
    const properties: OoxmlElement | undefined = ox(ox(shape, 'grpSpPr'), 'xfrm');
    const outer: { x: number; y: number; cx: number; cy: number } | undefined = offsetOf(properties);
    const inner: { x: number; y: number; cx: number; cy: number } | undefined = properties === undefined ? undefined : (function (): { x: number; y: number; cx: number; cy: number } | undefined {
        const off: OoxmlElement | undefined = ox(properties, 'chOff');
        const ext: OoxmlElement | undefined = ox(properties, 'chExt');
        return off === undefined || ext === undefined ? undefined
            : { x: num(oa(off, 'x')) || 0, y: num(oa(off, 'y')) || 0, cx: num(oa(ext, 'cx')) || 1, cy: num(oa(ext, 'cy')) || 1 };
    })();
    let next: Transform = transform;
    if (outer !== undefined && inner !== undefined) {
        const sx: number = outer.cx / inner.cx;
        const sy: number = outer.cy / inner.cy;
        next = {
            ox: transform.ox + (outer.x - inner.x * sx) * transform.sx, oy: transform.oy + (outer.y - inner.y * sy) * transform.sy,
            sx: sx * transform.sx, sy: sy * transform.sy
        };
    }
    return Object.assign({}, base, { kind: 'group' as 'group', children: readShapes(shape, context, next) });
}

function readShapes(tree: OoxmlElement, context: TreeContext, transform: Transform): IrShape[] {
    const result: IrShape[] = [];
    const list: OoxmlElement[] = oxAll(tree);
    let index: number = 0;
    for (let i: number = 0; i < list.length; i++) {
        const element: OoxmlElement = list[i];
        const name: string = element.localName;
        if (['sp', 'pic', 'graphicFrame', 'cxnSp', 'grpSp'].indexOf(name) < 0) {
            continue;
        }
        if (context.skipPlaceholders === true && placeholderOf(element) !== undefined) {
            index++;
            continue;
        }
        let shape: IrShape | undefined;
        if (name === 'sp') {
            shape = readShape(element, index, context, transform);
        } else if (name === 'pic') {
            shape = readPicture(element, index, context, transform);
        } else if (name === 'graphicFrame') {
            shape = readGraphicFrame(element, index, context, transform);
        } else if (name === 'cxnSp') {
            shape = readConnector(element, index, context, transform);
        } else {
            shape = readGroup(element, index, context, transform);
        }
        index++;
        if (shape !== undefined) {
            result.push(shape);
        }
    }
    return result;
}

function readBackground(root: OoxmlElement | undefined, context: TreeContext, location: string): IrFill | undefined {
    const bg: OoxmlElement | undefined = ox(ox(root, 'cSld'), 'bg');
    const properties: OoxmlElement | undefined = ox(bg, 'bgPr');
    if (properties !== undefined) {
        return readFillOf(properties, context, location);
    }
    const reference: OoxmlElement | undefined = ox(bg, 'bgRef');
    const resolved: { hex: string } | undefined = reference === undefined ? undefined : context.theme.resolve(oxAll(reference)[0]);
    return resolved === undefined ? undefined : { kind: 'solid', colorHex: resolved.hex };
}

const TRANSITION_TYPES: string[] = ['fade', 'push', 'wipe', 'split', 'cover', 'pull', 'zoom', 'cut', 'dissolve', 'random', 'blinds', 'checker',
    'circle', 'comb', 'diamond', 'newsflash', 'plus', 'randomBar', 'strips', 'wedge', 'wheel'];

function readTransition(slide: OoxmlElement, diagnostics: DiagnosticsCollector, location: string): IrTransition | undefined {
    let element: OoxmlElement | undefined = ox(slide, 'transition');
    if (element === undefined) {
        const alternate: OoxmlElement | undefined = ox(slide, 'AlternateContent');
        element = ox(ox(alternate, 'Fallback'), 'transition') || ox(ox(alternate, 'Choice'), 'transition');
    }
    if (element === undefined) {
        return undefined;
    }
    const transition: IrTransition = { type: 'none' };
    const kids: OoxmlElement[] = oxAll(element);
    for (let i: number = 0; i < kids.length; i++) {
        if (TRANSITION_TYPES.indexOf(kids[i].localName) >= 0) {
            transition.type = kids[i].localName === 'cut' ? 'none' : kids[i].localName;
            const direction: string | undefined = oa(kids[i], 'dir');
            if (direction !== undefined) {
                transition.direction = direction;
            }
            if (kids[i].localName === 'split' || kids[i].localName === 'blinds') {
                transition.direction = oa(kids[i], 'orient') || 'horz';
            }
            break;
        }
    }
    const speed: string | undefined = oa(element, 'spd');
    if (speed === 'slow' || speed === 'fast') {
        transition.speed = speed;
    } else if (speed === 'med') {
        transition.speed = 'medium';
    }
    if (oa(element, 'advClick') !== undefined) {
        transition.advanceOnClick = oa(element, 'advClick') !== '0' && oa(element, 'advClick') !== 'false';
    }
    const advance: number | undefined = num(oa(element, 'advTm'));
    if (advance !== undefined) {
        transition.advanceAfterSec = advance / 1000;
    }
    if (transition.type !== 'none' && ['fade', 'push', 'wipe', 'split', 'cover', 'pull', 'zoom', 'dissolve', 'random'].indexOf(transition.type) < 0) {
        diagnostics.add({
            code: 'odp.transition.approximated', element: 'p:' + transition.type, location, severity: 'approximated',
            message: 'The transition "' + transition.type + '" is written as a fade.'
        });
    }
    return transition;
}

function readNotes(pkg: OoxmlPackage, slidePart: string, presentation: OoxmlElement | undefined, diagnostics: DiagnosticsCollector,
                   location: string): IrShape[] | undefined {
    const rel: OoxmlRelationship | undefined = pkg.firstOfType(slidePart, 'notesSlide');
    const notes: OoxmlElement | undefined = rel === undefined ? undefined : pkg.xml(rel.target);
    if (rel === undefined || notes === undefined) {
        return undefined;
    }
    const masterRel: OoxmlRelationship | undefined = pkg.firstOfType(rel.target, 'notesMaster');
    const themeRel: OoxmlRelationship | undefined = masterRel === undefined ? undefined : pkg.firstOfType(masterRel.target, 'theme');
    const theme: ThemeContext = new ThemeContext(themeRel === undefined ? undefined : pkg.xml(themeRel.target), undefined);
    const shapes: OoxmlElement[] = treeShapes(notes);
    const result: IrShape[] = [];
    for (let i: number = 0; i < shapes.length; i++) {
        const ph: OoxmlElement | undefined = placeholderOf(shapes[i]);
        if (shapes[i].localName === 'sp' && ph !== undefined && oa(ph, 'type') === 'body') {
            const context: TextReadContext = { pkg, partName: rel.target, theme, diagnostics, location: location + ' notes' };
            const body: IrTextBody = readTextBody(ox(shapes[i], 'txBody'), [ox(presentation, 'defaultTextStyle')], context, {});
            result.push({ kind: 'text', name: 'Notes', location: location + ' notes', placeholder: 'body', text: body });
        }
    }
    return result.length === 0 ? undefined : result;
}

function readCoreProperties(pkg: OoxmlPackage, result: IrPresentation): void {
    const core: OoxmlElement | undefined = pkg.xml('/docProps/core.xml');
    if (core === undefined) {
        return;
    }
    const pick: (name: string) => string | undefined = (name: string): string | undefined => {
        const value: string = oxText(ox(core, name)).trim();
        return value.length === 0 ? undefined : value;
    };
    const assign: Array<[string, 'title' | 'author' | 'subject' | 'keywords' | 'description' | 'created' | 'modified']> = [
        ['title', 'title'], ['creator', 'author'], ['subject', 'subject'], ['keywords', 'keywords'], ['description', 'description'],
        ['created', 'created'], ['modified', 'modified']
    ];
    for (let i: number = 0; i < assign.length; i++) {
        const value: string | undefined = pick(assign[i][0]);
        if (value !== undefined) {
            result[assign[i][1]] = value;
        }
    }
}

function uniqueName(wanted: string, used: { [name: string]: boolean }): string {
    const cleaned: string = 'M_' + wanted.replace(/[^A-Za-z0-9_\-]/g, '_');
    let name: string = cleaned;
    for (let n: number = 2; used[name]; n++) {
        name = cleaned + '_' + n;
    }
    used[name] = true;
    return name;
}

/**
 * Reads a PresentationML package.
 *
 * @param {Map<string, Uint8Array>} entries - Package parts by absolute name.
 * @param {DiagnosticsCollector} diagnostics - Collector for constructs that are not converted.
 * @returns {IrPresentation} The presentation.
 */
export function readPptx(entries: Map<string, Uint8Array>, diagnostics: DiagnosticsCollector): IrPresentation {
    const pkg: OoxmlPackage = new OoxmlPackage(entries);
    const presentationPart: string = pkg.presentationPart();
    const presentation: OoxmlElement | undefined = pkg.xml(presentationPart);
    const result: IrPresentation = { masters: [], slides: [] };
    const size: OoxmlElement | undefined = ox(presentation, 'sldSz');
    if (size !== undefined) {
        result.widthPt = (num(oa(size, 'cx')) || 0) / EMU_PER_POINT;
        result.heightPt = (num(oa(size, 'cy')) || 0) / EMU_PER_POINT;
    }
    readCoreProperties(pkg, result);
    const usedNames: { [name: string]: boolean } = {};
    const masterByLayout: { [layout: string]: string } = {};
    const slideIds: OoxmlElement[] = oxAll(ox(presentation, 'sldIdLst'), 'sldId');
    for (let s: number = 0; s < slideIds.length; s++) {
        const relationshipId: string | undefined = slideIds[s].attributes.filter((a: { namespaceUri: string; localName: string }): boolean =>
            a.localName === 'id' && a.namespaceUri.length > 0).map((a: { value: string }): string => a.value)[0];
        const rel: OoxmlRelationship | undefined = pkg.relationship(presentationPart, relationshipId);
        if (rel === undefined) {
            continue;
        }
        const slidePart: string = rel.target;
        const slideRoot: OoxmlElement | undefined = pkg.xml(slidePart);
        if (slideRoot === undefined) {
            continue;
        }
        const layoutRel: OoxmlRelationship | undefined = pkg.firstOfType(slidePart, 'slideLayout');
        const layoutRoot: OoxmlElement | undefined = layoutRel === undefined ? undefined : pkg.xml(layoutRel.target);
        const masterRel: OoxmlRelationship | undefined = layoutRel === undefined ? undefined : pkg.firstOfType(layoutRel.target, 'slideMaster');
        const masterRoot: OoxmlElement | undefined = masterRel === undefined ? undefined : pkg.xml(masterRel.target);
        const themeRel: OoxmlRelationship | undefined = masterRel === undefined ? undefined : pkg.firstOfType(masterRel.target, 'theme');
        const theme: ThemeContext = new ThemeContext(themeRel === undefined ? undefined : pkg.xml(themeRel.target), ox(masterRoot, 'clrMap'));
        const location: string = 'slide ' + (s + 1);
        const slideContext: TreeContext = {
            pkg, partName: slidePart, theme, diagnostics, locationPrefix: location, layout: layoutRoot, master: masterRoot, presentation
        };
        if (layoutRel !== undefined && masterByLayout[layoutRel.target] === undefined) {
            const name: string = uniqueName(oa(ox(layoutRoot, 'cSld'), 'name') || 'Layout', usedNames);
            masterByLayout[layoutRel.target] = name;
            const layoutContext: TreeContext = Object.assign({}, slideContext, {
                partName: layoutRel.target, locationPrefix: 'master page ' + name, skipPlaceholders: true
            });
            const masterContext: TreeContext = Object.assign({}, layoutContext, { partName: masterRel === undefined ? '' : masterRel.target, layout: undefined });
            const shapes: IrShape[] = [];
            if (oa(layoutRoot, 'showMasterSp') !== '0' && masterRoot !== undefined) {
                const masterTree: OoxmlElement | undefined = ox(ox(masterRoot, 'cSld'), 'spTree');
                if (masterTree !== undefined) {
                    shapes.push(...readShapes(masterTree, masterContext, IDENTITY));
                }
            }
            const layoutTree: OoxmlElement | undefined = ox(ox(layoutRoot, 'cSld'), 'spTree');
            if (layoutTree !== undefined) {
                shapes.push(...readShapes(layoutTree, layoutContext, IDENTITY));
            }
            const master: IrMaster = { name, shapes, widthPt: result.widthPt, heightPt: result.heightPt };
            const background: IrFill | undefined = readBackground(layoutRoot, layoutContext, master.name)
                || readBackground(masterRoot, masterContext, master.name);
            if (background !== undefined) {
                master.background = background;
            }
            result.masters.push(master);
        }
        const slide: IrSlide = {
            name: 'page' + (s + 1),
            shapes: [],
            masterName: layoutRel === undefined ? undefined : masterByLayout[layoutRel.target]
        };
        const slideTree: OoxmlElement | undefined = ox(ox(slideRoot, 'cSld'), 'spTree');
        if (slideTree !== undefined) {
            slide.shapes = readShapes(slideTree, slideContext, IDENTITY);
        }
        const hidden: string | undefined = oa(slideRoot, 'show');
        if (hidden === '0' || hidden === 'false') {
            slide.hidden = true;
        }
        const showMaster: string | undefined = oa(slideRoot, 'showMasterSp');
        if (showMaster === '0' || showMaster === 'false') {
            slide.showMasterShapes = false;
        }
        const background: IrFill | undefined = readBackground(slideRoot, slideContext, location);
        if (background !== undefined) {
            slide.background = background;
        }
        const transition: IrTransition | undefined = readTransition(slideRoot, diagnostics, location);
        if (transition !== undefined) {
            slide.transition = transition;
        }
        const notes: IrShape[] | undefined = readNotes(pkg, slidePart, presentation, diagnostics, location);
        if (notes !== undefined) {
            slide.notes = notes;
        }
        if (ox(slideRoot, 'timing') !== undefined) {
            readTimingDiagnostics(slideRoot, diagnostics, location);
        }
        result.slides.push(slide);
    }
    return result;
}

function readTimingDiagnostics(slide: OoxmlElement, diagnostics: DiagnosticsCollector, location: string): void {
    diagnostics.add({
        code: 'odp.animation.dropped', element: 'p:timing', location, severity: 'dropped',
        message: 'Animation effects are not converted.'
    });
}
