/**
 * Writes intermediate-representation shapes as ODF 1.4 drawing elements.
 *
 * @remarks
 * Elements: ODF 1.4 Part 3 §10.4.2 `draw:frame`, §10.4.3 `draw:text-box`, §10.4.4 `draw:image`,
 * §10.4.5 `draw:object`, §10.3.3 `draw:line`, §10.6.1 `draw:custom-shape`, §10.2.15 `draw:g`,
 * §9.1.2 `table:table`. Graphic style properties: §20 (`draw:fill*`, `draw:stroke`, `svg:stroke-*`,
 * `fo:padding*`, `draw:textarea-vertical-align`, `fo:clip`).
 *
 * Rotation uses `draw:transform="rotate(a) translate(x y)"` (Part 3 §19.228, transforms apply in the
 * listed order), with the angle counter-clockwise and the translation placing the rotated top-left
 * corner, as LibreOffice writes it.
 *
 * @packageDocumentation
 */
import { DiagnosticsCollector } from './diagnostics';
import { IrAutoShape, IrChart, IrFill, IrGroup, IrLine, IrLineShape, IrPicture, IrShape, IrShapeBase, IrTable, IrTextBody, IrTextShape } from './ir';
import { escapeAttribute, escapeText } from './odf-xml';
import { PresetOutline, presetOutline } from './preset-geometry';
import { formatPoints } from './units';
import { ListStyles, textBodyToXml, textProperties } from './write-text';
import { AutoStyles } from './write-support';
import { chartContentXml } from './write-chart';

/** Media and embedded objects collected while writing; shared by content and master pages. */
export interface WriteSink {
    pictures: Array<{ name: string; data: Uint8Array; mediaType: string }>;
    objects: Array<{ name: string; xml: string }>;
    diagnostics: DiagnosticsCollector;
}

const CLASSES: { [placeholder: string]: string } = {
    title: 'title', ctrTitle: 'title', subTitle: 'subtitle', body: 'outline', dt: 'date-time', ftr: 'footer', sldNum: 'page-number',
    hdr: 'header', pic: 'graphic', chart: 'chart', tbl: 'table', obj: 'outline'
};

const GEOMETRY_TYPES: { [preset: string]: string } = {
    rect: 'rectangle', roundRect: 'round-rectangle', ellipse: 'ellipse', diamond: 'diamond', triangle: 'isosceles-triangle',
    rtTriangle: 'right-triangle', parallelogram: 'parallelogram', trapezoid: 'trapezoid', octagon: 'octagon', hexagon: 'hexagon',
    plus: 'cross', star4: 'star4', star5: 'star5', star6: 'star6', star8: 'star8', rightArrow: 'right-arrow', leftArrow: 'left-arrow',
    upArrow: 'up-arrow', downArrow: 'down-arrow', leftRightArrow: 'left-right-arrow', can: 'can', cube: 'cube'
};

function graphicProperties(shape: IrShapeBase, body: IrTextBody | undefined, textFrame: boolean): { [key: string]: string } {
    const props: { [key: string]: string } = {};
    const fill: IrFill | undefined = shape.fill;
    if (fill === undefined || fill.kind === 'none') {
        props['draw:fill'] = 'none';
    } else {
        props['draw:fill'] = 'solid';
        if (fill.colorHex !== undefined) {
            props['draw:fill-color'] = '#' + fill.colorHex;
        }
        if (fill.opacityPercent !== undefined) {
            props['draw:opacity'] = fill.opacityPercent + '%';
        }
    }
    const line: IrLine | undefined = shape.line;
    if (line === undefined || line.kind === 'none') {
        props['draw:stroke'] = 'none';
    } else {
        props['draw:stroke'] = line.kind === 'dash' ? 'dash' : 'solid';
        if (line.kind === 'dash') {
            props['draw:stroke-dash'] = 'Dash';
        }
        if (line.colorHex !== undefined) {
            props['svg:stroke-color'] = '#' + line.colorHex;
        }
        if (line.widthPt !== undefined) {
            props['svg:stroke-width'] = formatPoints(line.widthPt);
        }
    }
    if (body !== undefined) {
        if (body.anchor !== undefined) {
            props['draw:textarea-vertical-align'] = body.anchor;
        }
        if (body.insetLeftPt !== undefined) {
            props['fo:padding-left'] = formatPoints(body.insetLeftPt);
        }
        if (body.insetTopPt !== undefined) {
            props['fo:padding-top'] = formatPoints(body.insetTopPt);
        }
        if (body.insetRightPt !== undefined) {
            props['fo:padding-right'] = formatPoints(body.insetRightPt);
        }
        if (body.insetBottomPt !== undefined) {
            props['fo:padding-bottom'] = formatPoints(body.insetBottomPt);
        }
        if (body.wrap !== undefined) {
            props['fo:wrap-option'] = body.wrap ? 'wrap' : 'no-wrap';
        }
        if (body.autoFit === 'shrink') {
            props['style:shrink-to-fit'] = 'true';
        } else if (body.autoFit === 'resizeShape') {
            props['draw:auto-grow-height'] = 'true';
        } else if (body.autoFit === 'none') {
            props['draw:auto-grow-height'] = 'false';
        }
    }
    if (textFrame) {
        props['draw:auto-grow-width'] = 'false';
    }
    return props;
}

/** Writes shapes into one part (`content.xml` or `styles.xml`). */
export class ShapeWriter {
    private pictureNames: { [entry: string]: string } = {};

    /**
     * @param {AutoStyles} styles - Automatic styles of the part being written.
     * @param {ListStyles} lists - List styles of the part being written.
     * @param {WriteSink} sink - Shared media, objects and diagnostics.
     */
    constructor(private readonly styles: AutoStyles, private readonly lists: ListStyles, private readonly sink: WriteSink) {
    }

    /**
     * Writes a list of shapes.
     *
     * @param {IrShape[]} shapes - Shapes in z-order.
     * @returns {string} Drawing elements.
     */
    shapes(shapes: IrShape[]): string {
        let xml: string = '';
        for (let i: number = 0; i < shapes.length; i++) {
            xml += this.shape(shapes[i]);
        }
        return xml;
    }

    private shape(shape: IrShape): string {
        if (shape.kind === 'text') {
            return this.textShape(shape);
        }
        if (shape.kind === 'picture') {
            return this.picture(shape);
        }
        if (shape.kind === 'table') {
            return this.table(shape);
        }
        if (shape.kind === 'line') {
            return this.line(shape);
        }
        if (shape.kind === 'group') {
            return this.group(shape);
        }
        if (shape.kind === 'chart') {
            return this.chart(shape);
        }
        return this.autoShape(shape);
    }

    private geometry(shape: IrShapeBase, withPosition: boolean): string {
        const x: number = shape.xPt || 0;
        const y: number = shape.yPt || 0;
        const w: number = shape.widthPt || 0;
        const h: number = shape.heightPt || 0;
        let attrs: string = '';
        if (shape.rotationDeg !== undefined && shape.rotationDeg !== 0 && withPosition) {
            const phi: number = shape.rotationDeg * Math.PI / 180;
            const cx: number = x + w / 2;
            const cy: number = y + h / 2;
            const tx: number = cx + (-w / 2 * Math.cos(phi) + h / 2 * Math.sin(phi));
            const ty: number = cy + (-w / 2 * Math.sin(phi) - h / 2 * Math.cos(phi));
            attrs += ' draw:transform="rotate (' + (Math.round(-phi * 1e9) / 1e9) + ') translate (' + formatPoints(tx) + ' ' + formatPoints(ty) + ')"';
        } else if (withPosition) {
            attrs += ' svg:x="' + formatPoints(x) + '" svg:y="' + formatPoints(y) + '"';
        }
        return attrs + ' svg:width="' + formatPoints(w) + '" svg:height="' + formatPoints(h) + '"';
    }

    private accessibility(shape: IrShapeBase): string {
        return (shape.title === undefined ? '' : '<svg:title>' + escapeText(shape.title) + '</svg:title>')
            + (shape.description === undefined ? '' : '<svg:desc>' + escapeText(shape.description) + '</svg:desc>');
    }

    private frameStart(shape: IrShapeBase, style: string, extra: string): string {
        // Footer, date and slide number frames are written as plain frames: with the ODF class, consumers show them only
        // when the page style also enables the matching presentation:display-* switch.
        const keep: boolean = shape.placeholder !== undefined && ['dt', 'ftr', 'sldNum', 'hdr'].indexOf(shape.placeholder) < 0;
        const cls: string | undefined = keep && shape.placeholder !== undefined ? CLASSES[shape.placeholder] : undefined;
        return '<draw:frame draw:style-name="' + style + '" draw:name="' + escapeAttribute(shape.name) + '"'
            + (cls === undefined ? '' : ' presentation:class="' + cls + '"') + extra + this.geometry(shape, true) + '>';
    }

    private textShape(shape: IrTextShape): string {
        const style: string = this.styles.add('graphic', { 'graphic-properties': graphicProperties(shape, shape.text, true) });
        return this.frameStart(shape, style, '') + '<draw:text-box>' + textBodyToXml(shape.text, this.styles, this.lists)
            + '</draw:text-box>' + this.accessibility(shape) + '</draw:frame>';
    }

    private picture(shape: IrPicture): string {
        let name: string | undefined = this.pictureNames[shape.entry];
        if (name === undefined) {
            const dot: number = shape.entry.lastIndexOf('.');
            name = 'Pictures/image' + (this.sink.pictures.length + 1) + (dot < 0 ? '' : shape.entry.slice(dot).toLowerCase());
            this.pictureNames[shape.entry] = name;
            this.sink.pictures.push({ name, data: shape.data, mediaType: shape.mediaType });
        }
        const props: { [key: string]: string } = { 'draw:fill': 'none', 'draw:stroke': 'none' };
        const crop: IrPicture['crop'] = shape.crop;
        if (crop !== undefined && (crop.left > 0 || crop.top > 0 || crop.right > 0 || crop.bottom > 0)) {
            const visibleW: number = Math.max(0.01, 1 - (crop.left + crop.right) / 100);
            const visibleH: number = Math.max(0.01, 1 - (crop.top + crop.bottom) / 100);
            const fullW: number = (shape.widthPt || 0) / visibleW;
            const fullH: number = (shape.heightPt || 0) / visibleH;
            props['fo:clip'] = 'rect(' + formatPoints(fullH * crop.top / 100) + ' ' + formatPoints(fullW * crop.right / 100) + ' '
                + formatPoints(fullH * crop.bottom / 100) + ' ' + formatPoints(fullW * crop.left / 100) + ')';
            this.sink.diagnostics.add({
                code: 'odp.picture.crop-approximated', element: 'a:srcRect', location: shape.location, severity: 'approximated',
                message: 'The crop is written in lengths estimated from the displayed size, because the picture size is not read.'
            });
        }
        const style: string = this.styles.add('graphic', { 'graphic-properties': props });
        return this.frameStart(shape, style, '') + '<draw:image xlink:href="' + name + '" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/>'
            + this.accessibility(shape) + '</draw:frame>';
    }

    private table(shape: IrTable): string {
        const style: string = this.styles.add('graphic', { 'graphic-properties': { 'draw:fill': 'none', 'draw:stroke': 'none' } });
        let xml: string = this.frameStart(shape, style, '') + '<table:table table:name="' + escapeAttribute(shape.name || 'Table') + '"'
            + (shape.firstRow === undefined ? '' : ' table:use-first-row-styles="' + shape.firstRow + '"')
            + (shape.bandedRows === undefined ? '' : ' table:use-banding-rows-styles="' + shape.bandedRows + '"')
            + (shape.firstColumn === undefined ? '' : ' table:use-first-column-styles="' + shape.firstColumn + '"')
            + (shape.lastColumn === undefined ? '' : ' table:use-last-column-styles="' + shape.lastColumn + '"')
            + (shape.lastRow === undefined ? '' : ' table:use-last-row-styles="' + shape.lastRow + '"')
            + (shape.bandedColumns === undefined ? '' : ' table:use-banding-columns-styles="' + shape.bandedColumns + '"') + '>';
        for (let c: number = 0; c < shape.columnWidthsPt.length; c++) {
            const column: string = this.styles.add('table-column', { 'table-column-properties': { 'style:column-width': formatPoints(shape.columnWidthsPt[c]) } });
            xml += '<table:table-column table:style-name="' + column + '"/>';
        }
        for (let r: number = 0; r < shape.rows.length; r++) {
            const row: { heightPt?: number; cells: Array<IrTable['rows'][0]['cells'][0]> } = shape.rows[r];
            const rowStyle: string = this.styles.add('table-row',
                { 'table-row-properties': row.heightPt === undefined ? {} : { 'style:row-height': formatPoints(row.heightPt) } });
            xml += '<table:table-row table:style-name="' + rowStyle + '">';
            for (let c: number = 0; c < row.cells.length; c++) {
                const cell: IrTable['rows'][0]['cells'][0] = row.cells[c];
                if (cell.covered) {
                    xml += '<table:covered-table-cell/>';
                    continue;
                }
                const props: { [key: string]: string } = { 'fo:padding': '3.6pt' };
                if (cell.fillHex !== undefined) {
                    props['fo:background-color'] = '#' + cell.fillHex;
                }
                const cellStyle: string = this.styles.add('table-cell', { 'table-cell-properties': props });
                xml += '<table:table-cell table:style-name="' + cellStyle + '" office:value-type="string"'
                    + (cell.columnSpan > 1 ? ' table:number-columns-spanned="' + cell.columnSpan + '"' : '')
                    + (cell.rowSpan > 1 ? ' table:number-rows-spanned="' + cell.rowSpan + '"' : '') + '>'
                    + textBodyToXml(cell.text.paragraphs.length === 0 ? { paragraphs: [{ runs: [] }] } : cell.text, this.styles, this.lists)
                    + '</table:table-cell>';
            }
            xml += '</table:table-row>';
        }
        return xml + '</table:table>' + this.accessibility(shape) + '</draw:frame>';
    }

    private line(shape: IrLineShape): string {
        const style: string = this.styles.add('graphic', { 'graphic-properties': graphicProperties(shape, undefined, false) });
        return '<draw:line draw:style-name="' + style + '" draw:name="' + escapeAttribute(shape.name) + '" svg:x1="' + formatPoints(shape.x1Pt)
            + '" svg:y1="' + formatPoints(shape.y1Pt) + '" svg:x2="' + formatPoints(shape.x2Pt) + '" svg:y2="' + formatPoints(shape.y2Pt) + '">'
            + this.accessibility(shape) + '</draw:line>';
    }

    private group(shape: IrGroup): string {
        return '<draw:g draw:name="' + escapeAttribute(shape.name) + '">' + this.shapes(shape.children) + '</draw:g>';
    }

    private chart(shape: IrChart): string {
        const name: string = 'Object ' + (this.sink.objects.length + 1);
        this.sink.objects.push({ name, xml: chartContentXml(shape) });
        const style: string = this.styles.add('graphic', { 'graphic-properties': { 'draw:fill': 'none', 'draw:stroke': 'none' } });
        return this.frameStart(shape, style, '') + '<draw:object xlink:href="./' + name + '" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/>'
            + this.accessibility(shape) + '</draw:frame>';
    }

    private autoShape(shape: IrAutoShape): string {
        const preset: string = shape.geometry || 'rect';
        // draw:type is only a name (ODF 1.4 Part 3 §19.229.3: it "shall not influence the geometry"). The outline is written
        // as a path made of M, L, C, Q and Z commands, so a consumer that does not know the name still draws the shape.
        // The name carries the PPTX preset: an ODF standard name where one exists, otherwise "ooxml-<preset>".
        const drawn: PresetOutline | undefined = presetOutline(preset, shape.widthPt || 0, shape.heightPt || 0, shape.adjustments);
        let geometry: string;
        if (drawn !== undefined) {
            geometry = '<draw:enhanced-geometry svg:viewBox="0 0 ' + drawn.width + ' ' + drawn.height + '" draw:type="'
                + escapeAttribute(GEOMETRY_TYPES[preset] || 'ooxml-' + preset) + '" draw:enhanced-path="' + drawn.path + '"/>';
        } else if (GEOMETRY_TYPES[preset] !== undefined) {
            geometry = '<draw:enhanced-geometry svg:viewBox="0 0 21600 21600" draw:type="' + escapeAttribute(GEOMETRY_TYPES[preset]) + '"/>';
        } else {
            this.sink.diagnostics.add({
                code: 'odp.shape.preset-approximated', element: 'a:prstGeom ' + preset, location: shape.location, severity: 'approximated',
                message: 'The preset shape "' + preset + '" has no outline data; it is written as a rectangle.'
            });
            geometry = '<draw:enhanced-geometry svg:viewBox="0 0 21600 21600" draw:type="non-primitive" draw:enhanced-path="M 0 0 L 21600 0 21600 21600 0 21600 Z N"/>';
        }
        const style: string = this.styles.add('graphic', { 'graphic-properties': graphicProperties(shape, shape.text, false) });
        const text: string = shape.text === undefined ? '' : textBodyToXml(shape.text, this.styles, this.lists);
        return '<draw:custom-shape draw:style-name="' + style + '" draw:name="' + escapeAttribute(shape.name) + '"' + this.geometry(shape, true) + '>'
            + text + geometry + this.accessibility(shape) + '</draw:custom-shape>';
    }
}

/**
 * Text properties of a paragraph default as an ODF property map, exported for tests.
 */
export { textProperties };
