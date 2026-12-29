/**
 * Reads ODF drawing content (`draw:frame`, `draw:rect`, `draw:custom-shape`, tables, groups).
 *
 * @remarks
 * Elements and attributes: ODF 1.4 Part 3 §10.2.4 `draw:page`, §10.3 drawing shapes,
 * §10.4.2 `draw:frame`, §10.4.3 `draw:text-box`, §10.4.4 `draw:image`, §9.1.2 `table:table`.
 * Shape formatting is read from the `graphic` and `presentation` style families. Anything that is
 * not converted is reported in the diagnostics collector.
 *
 * @packageDocumentation
 */
import { OoxmlElement } from '../../core/xml/index';
import { DiagnosticsCollector } from './diagnostics';
import { IrAutoShape, IrFill, IrLine, IrLineShape, IrPicture, IrShape, IrShapeBase, IrTable, IrTableCell, IrTextBody, IrTextShape,
    IrGroup } from './ir';
import { NS_DRAW, NS_FO, NS_PRESENTATION, NS_STYLE, NS_SVG, NS_TABLE, NS_TEXT, NS_XLINK } from './odf-namespaces';
import { attr, childElements, firstChild, textContent } from './odf-xml';
import { parseChart } from './parse-chart';
import { parseTextBody, TextBase } from './parse-text';
import { readColor, readLength } from './read-format';
import { StyleRegistry } from './style-registry';

/** Inputs shared by all shape readers. */
export interface ShapeContext {
    readonly registry: StyleRegistry;
    readonly diagnostics: DiagnosticsCollector;
    /** Package entries by relative name, used to read pictures. */
    readonly entries: Map<string, Uint8Array>;
}

const IMAGE_TYPES: { [extension: string]: string } = {
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml',
    tif: 'image/tiff', tiff: 'image/tiff', emf: 'image/x-emf', wmf: 'image/x-wmf'
};

function graphicProperties(element: OoxmlElement, context: ShapeContext): { [key: string]: string } {
    const merged: { [key: string]: string } = {};
    const graphic: string | undefined = attr(element, NS_DRAW, 'style-name');
    const presentation: string | undefined = attr(element, NS_PRESENTATION, 'style-name');
    const sources: Array<{ [key: string]: string }> = [
        context.registry.resolve('graphic', graphic, 'graphic-properties'),
        presentation === undefined ? {} : context.registry.resolve('presentation', presentation, 'graphic-properties')
    ];
    for (let i: number = 0; i < sources.length; i++) {
        for (const key in sources[i]) {
            if (Object.prototype.hasOwnProperty.call(sources[i], key)) {
                merged[key] = sources[i][key];
            }
        }
    }
    return merged;
}

/**
 * Reads a shape fill from graphic properties.
 *
 * @param {{ [key: string]: string }} props - Merged graphic properties.
 * @param {DiagnosticsCollector} diagnostics - Collector.
 * @param {string} location - Location for diagnostics.
 * @returns {IrFill | undefined} The fill, or undefined when none is specified.
 */
export function readFill(props: { [key: string]: string }, diagnostics: DiagnosticsCollector, location: string): IrFill | undefined {
    const kind: string | undefined = props['draw:fill'];
    if (kind === undefined) {
        return undefined;
    }
    if (kind === 'none') {
        return { kind: 'none' };
    }
    if (kind === 'solid') {
        const fill: IrFill = { kind: 'solid' };
        const color: string | undefined = readColor(props['draw:fill-color']);
        if (color !== undefined) {
            fill.colorHex = color;
        }
        const opacity: number = parseFloat(props['draw:opacity'] || '');
        if (!isNaN(opacity) && opacity >= 0 && opacity < 100) {
            fill.opacityPercent = opacity;
        }
        return fill;
    }
    diagnostics.add({
        code: 'odp.fill.unsupported', element: 'draw:fill="' + kind + '"', location, severity: 'dropped',
        message: 'A ' + kind + ' fill is not converted; the shape keeps its default fill.'
    });
    return undefined;
}

function readLine(props: { [key: string]: string }, diagnostics: DiagnosticsCollector, location: string): IrLine | undefined {
    const stroke: string | undefined = props['draw:stroke'];
    if (stroke === undefined) {
        return undefined;
    }
    if (stroke === 'none') {
        return { kind: 'none' };
    }
    const line: IrLine = { kind: stroke === 'dash' ? 'dash' : 'solid' };
    const color: string | undefined = readColor(props['svg:stroke-color']);
    if (color !== undefined) {
        line.colorHex = color;
    }
    const width: number | undefined = readLength(props['svg:stroke-width'], diagnostics, 'svg:stroke-width', location);
    if (width !== undefined) {
        line.widthPt = width;
    }
    return line;
}

function readTextFrameProperties(body: IrTextBody, props: { [key: string]: string }, diagnostics: DiagnosticsCollector,
                                 location: string): void {
    const anchor: string | undefined = props['draw:textarea-vertical-align'];
    if (anchor === 'top' || anchor === 'middle' || anchor === 'bottom') {
        body.anchor = anchor;
    }
    const all: number | undefined = readLength(props['fo:padding'], diagnostics, 'fo:padding', location);
    const sides: Array<[string, 'insetLeftPt' | 'insetTopPt' | 'insetRightPt' | 'insetBottomPt']> = [
        ['fo:padding-left', 'insetLeftPt'], ['fo:padding-top', 'insetTopPt'],
        ['fo:padding-right', 'insetRightPt'], ['fo:padding-bottom', 'insetBottomPt']
    ];
    for (let i: number = 0; i < sides.length; i++) {
        const value: number | undefined = readLength(props[sides[i][0]], diagnostics, sides[i][0], location);
        const chosen: number | undefined = value !== undefined ? value : all;
        if (chosen !== undefined) {
            body[sides[i][1]] = chosen;
        }
    }
    const wrap: string | undefined = props['fo:wrap-option'];
    if (wrap === 'wrap' || wrap === 'no-wrap') {
        body.wrap = wrap === 'wrap';
    }
    if (props['draw:fit-to-size'] === 'true' || props['style:shrink-to-fit'] === 'true') {
        body.autoFit = 'shrink';
    } else if (props['draw:auto-grow-height'] === 'true') {
        body.autoFit = 'resizeShape';
    }
}

/**
 * Reads `draw:transform` (ODF 1.4 Part 3 §19.228): `rotate` and `translate`, applied in the order listed.
 * The angle is counter-clockwise radians. The translation places the rotated top-left corner, so the
 * unrotated position is recovered from the rotated centre. Other transforms are reported.
 */
function readTransform(element: OoxmlElement, base: IrShapeBase, diagnostics: DiagnosticsCollector, location: string): void {
    const transform: string | undefined = attr(element, NS_DRAW, 'transform');
    if (transform === undefined) {
        return;
    }
    let angle: number = 0;
    let tx: number = 0;
    let ty: number = 0;
    const pattern: RegExp = /(rotate|translate|scale|skewX|skewY|matrix)\s*\(([^)]*)\)/g;
    let match: RegExpExecArray | null = pattern.exec(transform);
    while (match !== null) {
        const values: string[] = match[2].trim().split(/[\s,]+/);
        if (match[1] === 'rotate') {
            angle = parseFloat(values[0]) || 0;
        } else if (match[1] === 'translate') {
            const x: number | undefined = readLength(values[0], diagnostics, 'draw:transform', location);
            const y: number | undefined = values.length > 1 ? readLength(values[1], diagnostics, 'draw:transform', location) : 0;
            tx = x === undefined ? 0 : x;
            ty = y === undefined ? 0 : y;
        } else {
            diagnostics.add({
                code: 'odp.shape.transform-dropped', element: 'draw:transform ' + match[1], location, severity: 'dropped',
                message: 'The ' + match[1] + ' transform is not converted.'
            });
        }
        match = pattern.exec(transform);
    }
    const w: number = base.widthPt || 0;
    const h: number = base.heightPt || 0;
    const phi: number = -angle;
    base.rotationDeg = phi * 180 / Math.PI;
    if (base.xPt === undefined && base.yPt === undefined) {
        const cx: number = tx + (w / 2 * Math.cos(phi) - h / 2 * Math.sin(phi));
        const cy: number = ty + (w / 2 * Math.sin(phi) + h / 2 * Math.cos(phi));
        base.xPt = cx - w / 2;
        base.yPt = cy - h / 2;
    }
    if (angle === 0) {
        delete base.rotationDeg;
    }
}

function readBase(element: OoxmlElement, kind: string, index: number, parentLocation: string, context: ShapeContext): IrShapeBase {
    const location: string = parentLocation + ' ' + kind + ' ' + (index + 1);
    const props: { [key: string]: string } = graphicProperties(element, context);
    const base: IrShapeBase = { name: attr(element, NS_DRAW, 'name') || '', location };
    const lengths: Array<[string, 'xPt' | 'yPt' | 'widthPt' | 'heightPt']> = [
        ['x', 'xPt'], ['y', 'yPt'], ['width', 'widthPt'], ['height', 'heightPt']
    ];
    for (let i: number = 0; i < lengths.length; i++) {
        const value: number | undefined = readLength(attr(element, NS_SVG, lengths[i][0]), context.diagnostics, 'svg:' + lengths[i][0],
                                                     location);
        if (value !== undefined) {
            base[lengths[i][1]] = value;
        }
    }
    readTransform(element, base, context.diagnostics, location);
    const fill: IrFill | undefined = readFill(props, context.diagnostics, location);
    if (fill !== undefined) {
        base.fill = fill;
    }
    const line: IrLine | undefined = readLine(props, context.diagnostics, location);
    if (line !== undefined) {
        base.line = line;
    }
    const placeholder: string | undefined = attr(element, NS_PRESENTATION, 'class');
    if (placeholder !== undefined) {
        base.placeholder = placeholder;
    }
    const title: OoxmlElement | undefined = firstChild(element, NS_SVG, 'title');
    if (title !== undefined && textContent(title).length > 0) {
        base.title = textContent(title);
    }
    const description: OoxmlElement | undefined = firstChild(element, NS_SVG, 'desc');
    if (description !== undefined && textContent(description).length > 0) {
        base.description = textContent(description);
    }
    return base;
}

function frameTextBase(owner: OoxmlElement, context: ShapeContext): TextBase {
    const graphic: string | undefined = attr(owner, NS_DRAW, 'style-name');
    const presentation: string | undefined = attr(owner, NS_PRESENTATION, 'style-name');
    const base: TextBase = { text: {}, paragraph: {} };
    const order: Array<[string, string | undefined]> = [['presentation', presentation], ['graphic', graphic]];
    for (let i: number = 0; i < order.length; i++) {
        if (order[i][1] !== undefined) {
            Object.assign(base.text, context.registry.resolve(order[i][0], order[i][1], 'text-properties'));
            Object.assign(base.paragraph, context.registry.resolve(order[i][0], order[i][1], 'paragraph-properties'));
        }
    }
    return base;
}

function readTextWithProperties(container: OoxmlElement, owner: OoxmlElement, location: string, context: ShapeContext): IrTextBody {
    const body: IrTextBody = parseTextBody(container, context.registry, context.diagnostics, location, frameTextBase(owner, context));
    readTextFrameProperties(body, graphicProperties(owner, context), context.diagnostics, location);
    return body;
}

function readPicture(frame: OoxmlElement, image: OoxmlElement, base: IrShapeBase, context: ShapeContext): IrPicture | undefined {
    const href: string | undefined = attr(image, NS_XLINK, 'href');
    if (href === undefined) {
        context.diagnostics.add({
            code: 'odp.picture.no-source', element: 'draw:image', location: base.location, severity: 'dropped',
            message: 'The picture has no xlink:href; embedded binary data is not converted.'
        });
        return undefined;
    }
    const entry: string = href.replace(/^\.\//, '');
    const data: Uint8Array | undefined = context.entries.get(entry);
    if (data === undefined) {
        context.diagnostics.add({
            code: 'odp.picture.not-embedded', element: 'draw:image', location: base.location, severity: 'dropped',
            message: 'The picture "' + href + '" is not inside the package. External pictures are never fetched.'
        });
        return undefined;
    }
    const extension: string = entry.slice(entry.lastIndexOf('.') + 1).toLowerCase();
    const declared: string | undefined = attr(image, NS_DRAW, 'mime-type');
    return Object.assign({}, base, { kind: 'picture' as 'picture', entry, data, mediaType: declared || IMAGE_TYPES[extension] || 'image/png' });
}

function expandRepeat(element: OoxmlElement, local: string): number {
    const count: number = parseInt(attr(element, NS_TABLE, local) || '1', 10);
    return isNaN(count) || count < 1 ? 1 : Math.min(count, 1024);
}

function readTable(table: OoxmlElement, base: IrShapeBase, context: ShapeContext): IrTable {
    const columns: number[] = [];
    const rows: Array<{ heightPt?: number; cells: IrTableCell[] }> = [];
    const readRows: (parent: OoxmlElement) => void = (parent: OoxmlElement): void => {
        const children: OoxmlElement[] = childElements(parent, NS_TABLE);
        for (let i: number = 0; i < children.length; i++) {
            const child: OoxmlElement = children[i];
            if (child.localName === 'table-column') {
                const style: string | undefined = attr(child, NS_TABLE, 'style-name');
                const width: number | undefined = readLength(
                    context.registry.resolve('table-column', style, 'table-column-properties')['style:column-width'],
                    context.diagnostics, 'style:column-width', base.location);
                for (let r: number = 0; r < expandRepeat(child, 'number-columns-repeated'); r++) {
                    columns.push(width === undefined ? 0 : width);
                }
            } else if (child.localName === 'table-columns' || child.localName === 'table-header-columns'
                       || child.localName === 'table-header-rows' || child.localName === 'table-rows') {
                readRows(child);
            } else if (child.localName === 'table-row') {
                const style: string | undefined = attr(child, NS_TABLE, 'style-name');
                const rowProps: { [key: string]: string } = context.registry.resolve('table-row', style, 'table-row-properties');
                const height: number | undefined = readLength(rowProps['style:row-height'] || rowProps['style:min-row-height'],
                                                              context.diagnostics, 'style:row-height', base.location);
                const cells: IrTableCell[] = [];
                const cellElements: OoxmlElement[] = childElements(child, NS_TABLE);
                for (let c: number = 0; c < cellElements.length; c++) {
                    const cell: OoxmlElement = cellElements[c];
                    if (cell.localName !== 'table-cell' && cell.localName !== 'covered-table-cell') {
                        continue;
                    }
                    const cellStyle: string | undefined = attr(cell, NS_TABLE, 'style-name');
                    const cellProps: { [key: string]: string } = context.registry.resolve('table-cell', cellStyle, 'table-cell-properties');
                    const entry: IrTableCell = {
                        text: parseTextBody(cell, context.registry, context.diagnostics, base.location),
                        columnSpan: parseInt(attr(cell, NS_TABLE, 'number-columns-spanned') || '1', 10) || 1,
                        rowSpan: parseInt(attr(cell, NS_TABLE, 'number-rows-spanned') || '1', 10) || 1,
                        covered: cell.localName === 'covered-table-cell'
                    };
                    const fill: string | undefined = readColor(cellProps['fo:background-color']);
                    if (fill !== undefined) {
                        entry.fillHex = fill;
                    }
                    for (let r: number = 0; r < expandRepeat(cell, 'number-columns-repeated'); r++) {
                        cells.push(entry);
                    }
                }
                const row: { heightPt?: number; cells: IrTableCell[] } = { cells };
                if (height !== undefined) {
                    row.heightPt = height;
                }
                for (let r: number = 0; r < expandRepeat(child, 'number-rows-repeated'); r++) {
                    rows.push(row);
                }
            }
        }
    };
    readRows(table);
    const result: IrTable = Object.assign({}, base, { kind: 'table' as 'table', columnWidthsPt: columns, rows });
    const flags: Array<[string, 'firstRow' | 'bandedRows' | 'firstColumn' | 'lastColumn' | 'lastRow' | 'bandedColumns']> = [
        ['use-first-row-styles', 'firstRow'], ['use-banding-rows-styles', 'bandedRows'], ['use-first-column-styles', 'firstColumn'],
        ['use-last-column-styles', 'lastColumn'], ['use-last-row-styles', 'lastRow'], ['use-banding-columns-styles', 'bandedColumns']
    ];
    for (let i: number = 0; i < flags.length; i++) {
        const value: string | undefined = attr(table, NS_TABLE, flags[i][0]);
        if (value !== undefined) {
            result[flags[i][1]] = value === 'true';
        }
    }
    return result;
}

function readFrame(frame: OoxmlElement, index: number, parentLocation: string, context: ShapeContext): IrShape | undefined {
    const base: IrShapeBase = readBase(frame, 'frame', index, parentLocation, context);
    const textBox: OoxmlElement | undefined = firstChild(frame, NS_DRAW, 'text-box');
    if (textBox !== undefined) {
        const shape: IrTextShape = Object.assign({}, base, { kind: 'text' as 'text', text: readTextWithProperties(textBox, frame, base.location, context) });
        return shape;
    }
    const image: OoxmlElement | undefined = firstChild(frame, NS_DRAW, 'image');
    if (image !== undefined) {
        return readPicture(frame, image, base, context);
    }
    const table: OoxmlElement | undefined = firstChild(frame, NS_TABLE, 'table');
    if (table !== undefined) {
        return readTable(table, base, context);
    }
    const object: OoxmlElement | undefined = firstChild(frame, NS_DRAW, 'object') || firstChild(frame, NS_DRAW, 'object-ole');
    if (object !== undefined && object.localName === 'object') {
        const chart: IrShape | undefined = parseChart(object, base, context);
        if (chart !== undefined) {
            return chart;
        }
        return undefined;
    }
    context.diagnostics.add({
        code: object === undefined ? 'odp.frame.unsupported' : 'odp.object.unsupported',
        element: object === undefined ? 'draw:frame' : 'draw:' + object.localName,
        location: base.location, severity: 'dropped',
        message: object === undefined ? 'This frame content is not converted.' : 'Embedded objects such as charts are not converted yet.'
    });
    return undefined;
}

/**
 * Names the outline of a free-form custom shape from its path (ODF 1.4 Part 3 §19.157 `draw:enhanced-path`).
 * Arc commands mean an ellipse, a path with three points a triangle, and any other path is treated as a
 * rectangle with the same bounds.
 */
function inferGeometry(path: string | undefined): string {
    const text: string = path || '';
    if (/[ABTUVWXY]/.test(text.replace(/[NZ]/g, ''))) {
        return 'ellipse';
    }
    const coordinates: string[] = text.split(/\s+/).filter((token: string): boolean => /^(\?f)?-?[0-9.]+$/.test(token));
    return coordinates.length === 6 ? 'isosceles-triangle' : 'rectangle';
}

function readDrawingShape(element: OoxmlElement, index: number, parentLocation: string, context: ShapeContext): IrShape | undefined {
    const base: IrShapeBase = readBase(element, element.localName, index, parentLocation, context);
    const hasText: boolean = childElements(element, NS_TEXT).length > 0;
    const text: IrTextBody | undefined = hasText ? readTextWithProperties(element, element, base.location, context) : undefined;
    if (element.localName === 'line' || element.localName === 'connector') {
        const x1: number | undefined = readLength(attr(element, NS_SVG, 'x1'), context.diagnostics, 'svg:x1', base.location);
        const y1: number | undefined = readLength(attr(element, NS_SVG, 'y1'), context.diagnostics, 'svg:y1', base.location);
        const x2: number | undefined = readLength(attr(element, NS_SVG, 'x2'), context.diagnostics, 'svg:x2', base.location);
        const y2: number | undefined = readLength(attr(element, NS_SVG, 'y2'), context.diagnostics, 'svg:y2', base.location);
        if (x1 === undefined || y1 === undefined || x2 === undefined || y2 === undefined) {
            return undefined;
        }
        const line: IrLineShape = Object.assign({}, base, { kind: 'line' as 'line', x1Pt: x1, y1Pt: y1, x2Pt: x2, y2Pt: y2 });
        return line;
    }
    const shape: IrAutoShape = Object.assign({}, base, { kind: 'shape' as 'shape', source: 'draw:' + element.localName });
    if (text !== undefined) {
        shape.text = text;
    }
    if (element.localName === 'rect') {
        shape.geometry = 'rectangle';
    } else if (element.localName === 'ellipse' || element.localName === 'circle') {
        shape.geometry = 'ellipse';
    }
    if (element.localName === 'custom-shape') {
        const geometry: OoxmlElement | undefined = firstChild(element, NS_DRAW, 'enhanced-geometry');
        const type: string | undefined = geometry === undefined ? undefined : attr(geometry, NS_DRAW, 'type');
        if (type !== undefined) {
            shape.geometry = type === 'non-primitive' && geometry !== undefined ? inferGeometry(attr(geometry, NS_DRAW, 'enhanced-path')) : type;
        }
    }
    return shape;
}

/**
 * Reads the shapes below a slide, master page, notes page or group.
 *
 * @param {OoxmlElement} container - `draw:page`, `style:master-page`, `presentation:notes` or `draw:g`.
 * @param {ShapeContext} context - Styles, diagnostics and package entries.
 * @param {string} location - Location prefix such as `slide 2`.
 * @returns {IrShape[]} Converted shapes in document order (z-order).
 */
export function parseShapes(container: OoxmlElement, context: ShapeContext, location: string): IrShape[] {
    const shapes: IrShape[] = [];
    const children: OoxmlElement[] = childElements(container, NS_DRAW);
    let index: number = 0;
    for (let i: number = 0; i < children.length; i++) {
        const element: OoxmlElement = children[i];
        let shape: IrShape | undefined;
        if (element.localName === 'frame') {
            shape = readFrame(element, index, location, context);
        } else if (element.localName === 'a') {
            shapes.push(...parseShapes(element, context, location));
        } else if (element.localName === 'g') {
            const base: IrShapeBase = readBase(element, 'group', index, location, context);
            const group: IrGroup = Object.assign({}, base, { kind: 'group' as 'group', children: parseShapes(element, context, base.location) });
            shape = group;
        } else if (['rect', 'ellipse', 'circle', 'custom-shape', 'line', 'connector'].indexOf(element.localName) >= 0) {
            shape = readDrawingShape(element, index, location, context);
        } else if (['page-thumbnail', 'layer-set', 'layer', 'plugin', 'applet', 'floating-frame'].indexOf(element.localName) < 0
                   && element.localName !== 'a') {
            context.diagnostics.add({
                code: 'odp.shape.unsupported', element: 'draw:' + element.localName, location: location + ' ' + element.localName + ' ' + (index + 1),
                severity: 'dropped', message: 'The shape draw:' + element.localName + ' is not converted.'
            });
        }
        index++;
        if (shape !== undefined) {
            shapes.push(shape);
        }
    }
    return shapes;
}
