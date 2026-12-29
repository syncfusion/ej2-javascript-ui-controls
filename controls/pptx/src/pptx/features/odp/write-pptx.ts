/**
 * Writes the intermediate representation as a PresentationML package.
 *
 * @remarks
 * Starts from the parts of a freshly created presentation (theme, slide master, standard layouts)
 * and adds: one slide layout per ODF master page (so master page shapes and backgrounds stay on
 * their layout and are inherited, not copied to each slide), the slides, pictures and charts, and
 * the slide size. Existing layouts are kept. Elements: ECMA-376 Part 1 §19.3.1 (`p:sld`, `p:sldLayout`,
 * `p:sp`, `p:pic`, `p:graphicFrame`, `p:cxnSp`, `p:grpSp`, `p:transition`), §21.1.3 (`a:tbl`), Part 2
 * §9 (relationships, content types).
 *
 * @packageDocumentation
 */
import { writeZip } from '../../core/package/zip-writer';
import { DiagnosticsCollector } from './diagnostics';
import { IrAutoShape, IrChart, IrFill, IrGroup, IrLine, IrLineShape, IrMaster, IrPicture, IrPresentation, IrShape, IrShapeBase, IrSlide, IrTable,
    IrTextShape, IrTransition } from './ir';
import { escapeAttribute, escapeText } from './odf-xml';
import { hasPresetOutline } from './preset-geometry';
import { chartPartXml } from './write-pptx-chart';
import { LinkSink, textBodyXml } from './write-pptx-text';

const EMU_PER_POINT: number = 12700;
const NS_DECLARATIONS: string = ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" '
    + 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
    + 'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const REL_NS: string = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const DECLARATION: string = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

const IMAGE_EXTENSIONS: { [mediaType: string]: string } = {
    'image/png': 'png', 'image/jpeg': 'jpeg', 'image/gif': 'gif', 'image/bmp': 'bmp', 'image/tiff': 'tiff', 'image/x-emf': 'emf', 'image/x-wmf': 'wmf'
};
const IMAGE_CONTENT_TYPES: { [extension: string]: string } = {
    png: 'image/png', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', tiff: 'image/tiff', emf: 'image/x-emf', wmf: 'image/x-wmf'
};

const PLACEHOLDERS: { [odfClass: string]: string } = {
    title: '<p:ph type="title"/>', subtitle: '<p:ph type="subTitle" idx="1"/>', outline: '<p:ph type="body" idx="1"/>',
    'date-time': '<p:ph type="dt" sz="half" idx="10"/>', footer: '<p:ph type="ftr" sz="quarter" idx="11"/>',
    'page-number': '<p:ph type="sldNum" sz="quarter" idx="12"/>'
};

const PRESETS: { [odfType: string]: string } = {
    rectangle: 'rect', 'round-rectangle': 'roundRect', ellipse: 'ellipse', diamond: 'diamond', 'isosceles-triangle': 'triangle',
    'right-triangle': 'rtTriangle', parallelogram: 'parallelogram', trapezoid: 'trapezoid', octagon: 'octagon', hexagon: 'hexagon',
    cross: 'plus', star4: 'star4', star5: 'star5', star6: 'star6', star8: 'star8', 'right-arrow': 'rightArrow', 'left-arrow': 'leftArrow',
    'up-arrow': 'upArrow', 'down-arrow': 'downArrow', 'left-right-arrow': 'leftRightArrow', can: 'can', cube: 'cube'
};

const TRANSITIONS: { [type: string]: string } = {
    fade: 'fade', push: 'push', wipe: 'wipe', split: 'split', cover: 'cover', pull: 'pull', zoom: 'zoom', dissolve: 'dissolve', random: 'random'
};

function emu(points: number | undefined): number {
    return Math.round((points || 0) * EMU_PER_POINT);
}

/** State shared by every part written for one package. */
interface PackageState {
    parts: Map<string, Uint8Array>;
    extraOverrides: Array<{ part: string; type: string }>;
    extraDefaults: { [extension: string]: string };
    mediaCount: number;
    chartCount: number;
    diagnostics: DiagnosticsCollector;
}

/** Relationships and ids of the part being written. */
class PartContext implements LinkSink {
    readonly relationships: Array<{ id: string; type: string; target: string; external: boolean }> = [];
    private nextShapeId: number = 2;
    private readonly links: { [url: string]: string } = {};
    private readonly media: { [entry: string]: string } = {};

    constructor(readonly state: PackageState, readonly partName: string) {
    }

    shapeId(): number {
        return this.nextShapeId++;
    }

    relate(type: string, target: string, external: boolean): string {
        const id: string = 'rId' + (this.relationships.length + 1);
        this.relationships.push({ id, type, target, external });
        return id;
    }

    add(url: string): string {
        if (this.links[url] === undefined) {
            this.links[url] = this.relate(REL_NS + '/hyperlink', url, true);
        }
        return this.links[url];
    }

    picture(shape: IrPicture): string | undefined {
        const extension: string | undefined = IMAGE_EXTENSIONS[shape.mediaType];
        if (extension === undefined) {
            this.state.diagnostics.add({
                code: 'odp.picture.format', element: 'draw:image', location: shape.location, severity: 'dropped',
                message: 'Pictures of type ' + shape.mediaType + ' are not converted.'
            });
            return undefined;
        }
        if (this.media[shape.entry] === undefined) {
            this.state.mediaCount++;
            const name: string = '/ppt/media/image' + this.state.mediaCount + '.' + extension;
            this.state.parts.set(name, shape.data);
            this.state.extraDefaults[extension] = IMAGE_CONTENT_TYPES[extension];
            this.media[shape.entry] = this.relate(REL_NS + '/image', '..' + name.slice('/ppt'.length), false);
        }
        return this.media[shape.entry];
    }

    relationshipsXml(): string {
        let xml: string = DECLARATION + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
        for (let i: number = 0; i < this.relationships.length; i++) {
            const rel: { id: string; type: string; target: string; external: boolean } = this.relationships[i];
            xml += '<Relationship Id="' + rel.id + '" Type="' + rel.type + '" Target="' + escapeAttribute(rel.target) + '"'
                + (rel.external ? ' TargetMode="External"' : '') + '/>';
        }
        return xml + '</Relationships>';
    }
}

function fillXml(fill: IrFill | undefined): string {
    if (fill === undefined) {
        return '';
    }
    if (fill.kind === 'none' || fill.colorHex === undefined) {
        return '<a:noFill/>';
    }
    return '<a:solidFill><a:srgbClr val="' + fill.colorHex + '">'
        + (fill.opacityPercent === undefined ? '' : '<a:alpha val="' + Math.round(fill.opacityPercent * 1000) + '"/>') + '</a:srgbClr></a:solidFill>';
}

function lineXml(line: IrLine | undefined): string {
    if (line === undefined) {
        return '';
    }
    if (line.kind === 'none') {
        return '<a:ln><a:noFill/></a:ln>';
    }
    return '<a:ln' + (line.widthPt === undefined ? '' : ' w="' + emu(line.widthPt) + '"') + '>'
        + (line.colorHex === undefined ? '' : '<a:solidFill><a:srgbClr val="' + line.colorHex + '"/></a:solidFill>')
        + (line.kind === 'dash' ? '<a:prstDash val="dash"/>' : '') + '</a:ln>';
}

function xfrmXml(shape: IrShapeBase, tag: string): string {
    return '<a:' + tag + (shape.rotationDeg === undefined ? '' : ' rot="' + Math.round(shape.rotationDeg * 60000) + '"')
        + (shape.flipH ? ' flipH="1"' : '') + (shape.flipV ? ' flipV="1"' : '') + '><a:off x="' + emu(shape.xPt) + '" y="' + emu(shape.yPt)
        + '"/><a:ext cx="' + emu(shape.widthPt) + '" cy="' + emu(shape.heightPt) + '"/></a:' + tag + '>';
}

function cNvPr(shape: IrShapeBase, context: PartContext): string {
    return '<p:cNvPr id="' + context.shapeId() + '" name="' + escapeAttribute(shape.name || 'Shape') + '"'
        + (shape.description === undefined ? '' : ' descr="' + escapeAttribute(shape.description) + '"')
        + (shape.title === undefined ? '' : ' title="' + escapeAttribute(shape.title) + '"') + '/>';
}

function shapeXml(shape: IrShape, context: PartContext): string {
    if (shape.kind === 'text') {
        return textShapeXml(shape, context);
    }
    if (shape.kind === 'shape') {
        return autoShapeXml(shape, context);
    }
    if (shape.kind === 'picture') {
        return pictureXml(shape, context);
    }
    if (shape.kind === 'table') {
        return tableXml(shape, context);
    }
    if (shape.kind === 'line') {
        return lineShapeXml(shape, context);
    }
    if (shape.kind === 'chart') {
        return chartXml(shape, context);
    }
    return groupXml(shape, context);
}

function textShapeXml(shape: IrTextShape, context: PartContext): string {
    const ph: string | undefined = shape.placeholder === undefined ? undefined : PLACEHOLDERS[shape.placeholder];
    const body: boolean = shape.placeholder === 'outline';
    return '<p:sp><p:nvSpPr>' + cNvPr(shape, context) + (ph === undefined ? '<p:cNvSpPr txBox="1"/><p:nvPr/>' : '<p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr>' + ph + '</p:nvPr>')
        + '</p:nvSpPr><p:spPr>' + xfrmXml(shape, 'xfrm') + (ph === undefined ? '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>' : '')
        + (shape.fill === undefined && ph === undefined ? '<a:noFill/>' : fillXml(shape.fill)) + lineXml(shape.line) + '</p:spPr>'
        + textBodyXml(shape.text, 'p:txBody', body, context, context.state.diagnostics, shape.location) + '</p:sp>';
}

function autoShapeXml(shape: IrAutoShape, context: PartContext): string {
    let preset: string = 'rect';
    const geometry: string | undefined = shape.geometry;
    if (shape.source === 'draw:ellipse' || shape.source === 'draw:circle') {
        preset = 'ellipse';
    } else if (geometry !== undefined && PRESETS[geometry] !== undefined) {
        preset = PRESETS[geometry];
    } else if (geometry !== undefined && geometry.indexOf('ooxml-') === 0 && (hasPresetOutline(geometry.slice(6)) || geometry === 'ooxml-upArrow')) {
        preset = geometry.slice(6);
    } else if (geometry !== undefined) {
        context.state.diagnostics.add({
            code: 'odp.shape.geometry-approximated', element: 'draw:enhanced-geometry ' + geometry, location: shape.location, severity: 'approximated',
            message: 'The shape type "' + geometry + '" has no counterpart; a rectangle with the same bounds is written.'
        });
    }
    const adjustments: { [name: string]: number } = shape.adjustments || {};
    const guides: string = Object.keys(adjustments).filter((name: string): boolean => /^[A-Za-z0-9]+$/.test(name))
        .map((name: string): string => '<a:gd name="' + name + '" fmla="val ' + Math.round(adjustments[name]) + '"/>').join('');
    return '<p:sp><p:nvSpPr>' + cNvPr(shape, context) + '<p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>' + xfrmXml(shape, 'xfrm')
        + '<a:prstGeom prst="' + preset + '">' + (guides.length === 0 ? '<a:avLst/>' : '<a:avLst>' + guides + '</a:avLst>') + '</a:prstGeom>' + (fillXml(shape.fill) || '<a:noFill/>') + (lineXml(shape.line) || '<a:ln><a:noFill/></a:ln>')
        + '</p:spPr>' + (shape.text === undefined ? '<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody>'
            : textBodyXml(shape.text, 'p:txBody', false, context, context.state.diagnostics, shape.location)) + '</p:sp>';
}

function pictureXml(shape: IrPicture, context: PartContext): string {
    const id: string | undefined = context.picture(shape);
    if (id === undefined) {
        return '';
    }
    const crop: IrPicture['crop'] = shape.crop;
    const source: string = crop === undefined ? '' : '<a:srcRect l="' + Math.round(crop.left * 1000) + '" t="' + Math.round(crop.top * 1000)
        + '" r="' + Math.round(crop.right * 1000) + '" b="' + Math.round(crop.bottom * 1000) + '"/>';
    return '<p:pic><p:nvPicPr>' + cNvPr(shape, context) + '<p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>'
        + '<p:blipFill><a:blip r:embed="' + id + '"/>' + source + '<a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>' + xfrmXml(shape, 'xfrm')
        + '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>';
}

function lineShapeXml(shape: IrLineShape, context: PartContext): string {
    const x: number = Math.min(shape.x1Pt, shape.x2Pt);
    const y: number = Math.min(shape.y1Pt, shape.y2Pt);
    const placed: IrShapeBase = {
        name: shape.name, location: shape.location, xPt: x, yPt: y, widthPt: Math.abs(shape.x2Pt - shape.x1Pt), heightPt: Math.abs(shape.y2Pt - shape.y1Pt),
        flipH: shape.x2Pt < shape.x1Pt, flipV: shape.y2Pt < shape.y1Pt, rotationDeg: shape.rotationDeg
    };
    return '<p:cxnSp><p:nvCxnSpPr>' + cNvPr(shape, context) + '<p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr>' + xfrmXml(placed, 'xfrm')
        + '<a:prstGeom prst="line"><a:avLst/></a:prstGeom>' + (lineXml(shape.line) || '<a:ln><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:ln>')
        + '</p:spPr></p:cxnSp>';
}

function boundsOf(shapes: IrShape[]): { x: number; y: number; w: number; h: number } {
    let minX: number = Infinity;
    let minY: number = Infinity;
    let maxX: number = -Infinity;
    let maxY: number = -Infinity;
    for (let i: number = 0; i < shapes.length; i++) {
        const s: IrShape = shapes[i];
        let x: number = s.xPt || 0;
        let y: number = s.yPt || 0;
        let w: number = s.widthPt || 0;
        let h: number = s.heightPt || 0;
        if (s.kind === 'line') {
            x = Math.min(s.x1Pt, s.x2Pt);
            y = Math.min(s.y1Pt, s.y2Pt);
            w = Math.abs(s.x2Pt - s.x1Pt);
            h = Math.abs(s.y2Pt - s.y1Pt);
        } else if (s.kind === 'group') {
            const inner: { x: number; y: number; w: number; h: number } = boundsOf(s.children);
            x = inner.x;
            y = inner.y;
            w = inner.w;
            h = inner.h;
        }
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x + w);
        maxY = Math.max(maxY, y + h);
    }
    return shapes.length === 0 ? { x: 0, y: 0, w: 0, h: 0 } : { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function groupXml(shape: IrGroup, context: PartContext): string {
    const bounds: { x: number; y: number; w: number; h: number } = boundsOf(shape.children);
    const id: number = context.shapeId();
    const frame: string = '<a:off x="' + emu(bounds.x) + '" y="' + emu(bounds.y) + '"/><a:ext cx="' + emu(bounds.w) + '" cy="' + emu(bounds.h) + '"/>';
    let children: string = '';
    for (let i: number = 0; i < shape.children.length; i++) {
        children += shapeXml(shape.children[i], context);
    }
    return '<p:grpSp><p:nvGrpSpPr><p:cNvPr id="' + id + '" name="' + escapeAttribute(shape.name || 'Group') + '"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>'
        + '<p:grpSpPr><a:xfrm>' + frame + '<a:chOff x="' + emu(bounds.x) + '" y="' + emu(bounds.y) + '"/><a:chExt cx="' + emu(bounds.w) + '" cy="' + emu(bounds.h)
        + '"/></a:xfrm></p:grpSpPr>' + children + '</p:grpSp>';
}

function tableXml(shape: IrTable, context: PartContext): string {
    let grid: string = '';
    for (let c: number = 0; c < shape.columnWidthsPt.length; c++) {
        grid += '<a:gridCol w="' + emu(shape.columnWidthsPt[c]) + '"/>';
    }
    const vertical: number[] = [];
    let rows: string = '';
    for (let r: number = 0; r < shape.rows.length; r++) {
        const row: IrTable['rows'][0] = shape.rows[r];
        let cells: string = '';
        let horizontal: number = 0;
        for (let c: number = 0; c < row.cells.length; c++) {
            const cell: IrTable['rows'][0]['cells'][0] = row.cells[c];
            let attrs: string = '';
            if (cell.covered) {
                const down: boolean = (vertical[c] || 0) > 0;
                if (down) {
                    vertical[c]--;
                    attrs += ' vMerge="1"';
                }
                if (horizontal > 0) {
                    horizontal--;
                    attrs += ' hMerge="1"';
                }
                if (attrs.length === 0) {
                    attrs = ' hMerge="1"';
                }
            } else {
                if (cell.columnSpan > 1) {
                    attrs += ' gridSpan="' + cell.columnSpan + '"';
                    horizontal = cell.columnSpan - 1;
                }
                if (cell.rowSpan > 1) {
                    attrs += ' rowSpan="' + cell.rowSpan + '"';
                    for (let k: number = 0; k < cell.columnSpan; k++) {
                        vertical[c + k] = cell.rowSpan - 1;
                    }
                }
            }
            cells += '<a:tc' + attrs + '>' + textBodyXml(cell.text, 'a:txBody', false, context, context.state.diagnostics, shape.location)
                + '<a:tcPr' + (cell.fillHex === undefined ? '/>' : '>' + fillXml({ kind: 'solid', colorHex: cell.fillHex }) + '</a:tcPr>') + '</a:tc>';
        }
        rows += '<a:tr h="' + emu(row.heightPt || 20) + '">' + cells + '</a:tr>';
    }
    const flag: (value: boolean | undefined, name: string) => string = (value: boolean | undefined, name: string): string =>
        value === undefined ? '' : ' ' + name + '="' + (value ? 1 : 0) + '"';
    return '<p:graphicFrame><p:nvGraphicFramePr>' + cNvPr(shape, context) + '<p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>'
        + xfrmXml(shape, 'xfrm').replace(/^<a:xfrm/, '<p:xfrm').replace(/<\/a:xfrm>$/, '</p:xfrm>')
        + '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr'
        + flag(shape.firstRow, 'firstRow') + flag(shape.bandedRows, 'bandRow') + flag(shape.firstColumn, 'firstCol') + flag(shape.lastColumn, 'lastCol')
        + flag(shape.lastRow, 'lastRow') + flag(shape.bandedColumns, 'bandCol') + '/><a:tblGrid>' + grid + '</a:tblGrid>' + rows + '</a:tbl></a:graphicData></a:graphic></p:graphicFrame>';
}

function chartXml(shape: IrChart, context: PartContext): string {
    const state: PackageState = context.state;
    state.chartCount++;
    const part: string = '/ppt/charts/chart' + state.chartCount + '.xml';
    state.parts.set(part, new TextEncoder().encode(chartPartXml(shape)));
    state.extraOverrides.push({ part, type: 'application/vnd.openxmlformats-officedocument.drawingml.chart+xml' });
    state.diagnostics.add({
        code: 'odp.chart.no-workbook', element: 'draw:object', location: shape.location, severity: 'approximated',
        message: 'The chart keeps its values as cached data. No workbook is embedded, so the data cannot be edited in PowerPoint.'
    });
    const id: string = context.relate(REL_NS + '/chart', '../charts/chart' + state.chartCount + '.xml', false);
    return '<p:graphicFrame><p:nvGraphicFramePr>' + cNvPr(shape, context) + '<p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>'
        + xfrmXml(shape, 'xfrm').replace(/^<a:xfrm/, '<p:xfrm').replace(/<\/a:xfrm>$/, '</p:xfrm>')
        + '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="'
        + id + '"/></a:graphicData></a:graphic></p:graphicFrame>';
}

function treeXml(shapes: IrShape[], context: PartContext): string {
    let children: string = '';
    for (let i: number = 0; i < shapes.length; i++) {
        children += shapeXml(shapes[i], context);
    }
    return '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/>'
        + '<a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' + children + '</p:spTree>';
}

function backgroundXml(fill: IrFill | undefined): string {
    if (fill === undefined) {
        return '';
    }
    return '<p:bg><p:bgPr>' + (fillXml(fill) || '<a:noFill/>') + '<a:effectLst/></p:bgPr></p:bg>';
}

function transitionXml(transition: IrTransition | undefined): string {
    if (transition === undefined || (transition.type === 'none' && transition.advanceAfterSec === undefined && transition.advanceOnClick === undefined)) {
        return '';
    }
    const speeds: { [name: string]: string } = { slow: 'slow', medium: 'med', fast: 'fast' };
    let attrs: string = transition.speed === undefined ? '' : ' spd="' + speeds[transition.speed] + '"';
    if (transition.advanceOnClick === false) {
        attrs += ' advClick="0"';
    }
    if (transition.advanceAfterSec !== undefined) {
        attrs += ' advTm="' + Math.round(transition.advanceAfterSec * 1000) + '"';
    }
    const name: string | undefined = TRANSITIONS[transition.type];
    let child: string = '';
    if (name !== undefined) {
        const dir: string = transition.direction || '';
        if (name === 'push' || name === 'wipe' || name === 'cover' || name === 'pull') {
            child = '<p:' + name + (/^[lrud]$/.test(dir) ? ' dir="' + dir + '"' : '') + '/>';
        } else if (name === 'split') {
            child = '<p:split orient="' + (dir === 'vert' ? 'vert' : 'horz') + '"/>';
        } else if (name === 'zoom') {
            child = '<p:zoom' + (dir === 'out' ? ' dir="out"' : '') + '/>';
        } else {
            child = '<p:' + name + '/>';
        }
    }
    return '<p:transition' + attrs + (child.length === 0 ? '/>' : '>' + child + '</p:transition>');
}

function dateValue(value: string | undefined): string | undefined {
    if (value === undefined) {
        return undefined;
    }
    return /Z$|[+-][0-9]{2}:?[0-9]{2}$/.test(value) ? value : value + 'Z';
}

function corePropertiesXml(presentation: IrPresentation): string {
    const created: string | undefined = dateValue(presentation.created);
    const modified: string | undefined = dateValue(presentation.modified);
    return DECLARATION + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" '
        + 'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" '
        + 'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'
        + (presentation.title === undefined ? '' : '<dc:title>' + escapeText(presentation.title) + '</dc:title>')
        + (presentation.subject === undefined ? '' : '<dc:subject>' + escapeText(presentation.subject) + '</dc:subject>')
        + (presentation.author === undefined ? '' : '<dc:creator>' + escapeText(presentation.author) + '</dc:creator>')
        + (presentation.keywords === undefined ? '' : '<cp:keywords>' + escapeText(presentation.keywords) + '</cp:keywords>')
        + (presentation.description === undefined ? '' : '<dc:description>' + escapeText(presentation.description) + '</dc:description>')
        + (created === undefined ? '' : '<dcterms:created xsi:type="dcterms:W3CDTF">' + escapeText(created) + '</dcterms:created>')
        + (modified === undefined ? '' : '<dcterms:modified xsi:type="dcterms:W3CDTF">' + escapeText(modified) + '</dcterms:modified>')
        + '</cp:coreProperties>';
}

function text(parts: Map<string, Uint8Array>, name: string): string {
    const data: Uint8Array | undefined = parts.get(name);
    return data === undefined ? '' : new TextDecoder('utf-8').decode(data);
}

/**
 * Builds a PPTX package.
 *
 * @param {IrPresentation} presentation - The presentation to write.
 * @param {Map<string, Uint8Array>} template - Parts of a newly created presentation, keyed by absolute name.
 * @param {DiagnosticsCollector} diagnostics - Collector for constructs that are approximated or dropped.
 * @returns {Uint8Array} Package bytes. Notes are not written here; the caller passes them to core, which adds notes parts.
 */
export function writePptx(presentation: IrPresentation, template: Map<string, Uint8Array>, diagnostics: DiagnosticsCollector): Uint8Array {
    const parts: Map<string, Uint8Array> = new Map<string, Uint8Array>(template);
    const state: PackageState = { parts, extraOverrides: [], extraDefaults: {}, mediaCount: 0, chartCount: 0, diagnostics };
    const encoder: TextEncoder = new TextEncoder();
    const put: (name: string, xml: string) => void = (name: string, xml: string): void => {
        parts.set(name, encoder.encode(xml));
    };

    let layoutNumber: number = 0;
    parts.forEach((_data: Uint8Array, name: string): void => {
        const match: RegExpExecArray | null = /^\/ppt\/slideLayouts\/slideLayout([0-9]+)\.xml$/.exec(name);
        if (match !== null) {
            layoutNumber = Math.max(layoutNumber, parseInt(match[1], 10));
        }
    });
    let masterXml: string = text(parts, '/ppt/slideMasters/slideMaster1.xml');
    let masterRels: string = text(parts, '/ppt/slideMasters/_rels/slideMaster1.xml.rels');
    let highestId: number = 2147483648;
    masterXml.replace(/<p:sldLayoutId [^>]*\bid="([0-9]+)"/g, (_all: string, id: string): string => {
        highestId = Math.max(highestId, parseInt(id, 10));
        return '';
    });
    let highestRel: number = 0;
    masterRels.replace(/Id="rId([0-9]+)"/g, (_all: string, id: string): string => {
        highestRel = Math.max(highestRel, parseInt(id, 10));
        return '';
    });
    const layoutByMaster: { [name: string]: string } = {};
    let firstLayout: string | undefined;
    let layoutIds: string = '';
    let layoutRels: string = '';
    for (let m: number = 0; m < presentation.masters.length; m++) {
        const master: IrMaster = presentation.masters[m];
        layoutNumber++;
        highestId++;
        highestRel++;
        const partName: string = '/ppt/slideLayouts/slideLayout' + layoutNumber + '.xml';
        const context: PartContext = new PartContext(state, partName);
        context.relate(REL_NS + '/slideMaster', '../slideMasters/slideMaster1.xml', false);
        put(partName, DECLARATION + '<p:sldLayout' + NS_DECLARATIONS + ' preserve="1"><p:cSld name="' + escapeAttribute(master.name) + '">'
            + backgroundXml(master.background) + treeXml(master.shapes, context) + '</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>');
        put('/ppt/slideLayouts/_rels/slideLayout' + layoutNumber + '.xml.rels', context.relationshipsXml());
        state.extraOverrides.push({ part: partName, type: 'application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml' });
        layoutIds += '<p:sldLayoutId id="' + highestId + '" r:id="rId' + highestRel + '"/>';
        layoutRels += '<Relationship Id="rId' + highestRel + '" Type="' + REL_NS + '/slideLayout" Target="../slideLayouts/slideLayout' + layoutNumber + '.xml"/>';
        layoutByMaster[master.name] = partName;
        if (firstLayout === undefined) {
            firstLayout = partName;
        }
    }
    if (layoutIds.length > 0) {
        masterXml = /<p:sldLayoutIdLst\s*\/>/.test(masterXml) ? masterXml.replace(/<p:sldLayoutIdLst\s*\/>/, '<p:sldLayoutIdLst>' + layoutIds + '</p:sldLayoutIdLst>')
            : masterXml.replace('</p:sldLayoutIdLst>', layoutIds + '</p:sldLayoutIdLst>');
        masterRels = masterRels.replace('</Relationships>', layoutRels + '</Relationships>');
        put('/ppt/slideMasters/slideMaster1.xml', masterXml);
        put('/ppt/slideMasters/_rels/slideMaster1.xml.rels', masterRels);
    }
    if (firstLayout === undefined) {
        firstLayout = '/ppt/slideLayouts/slideLayout7.xml';
    }

    let presentationRels: string = text(parts, '/ppt/_rels/presentation.xml.rels');
    let slideIds: string = '';
    let highestPresentationRel: number = 0;
    presentationRels.replace(/Id="rId([0-9]+)"/g, (_all: string, id: string): string => {
        highestPresentationRel = Math.max(highestPresentationRel, parseInt(id, 10));
        return '';
    });
    let slideRelationships: string = '';
    for (let s: number = 0; s < presentation.slides.length; s++) {
        const slide: IrSlide = presentation.slides[s];
        const partName: string = '/ppt/slides/slide' + (s + 1) + '.xml';
        const context: PartContext = new PartContext(state, partName);
        const layout: string = (slide.masterName !== undefined && layoutByMaster[slide.masterName]) || firstLayout;
        context.relate(REL_NS + '/slideLayout', '../slideLayouts/' + layout.slice(layout.lastIndexOf('/') + 1), false);
        const tree: string = treeXml(slide.shapes, context);
        const sldAttrs: string = (slide.hidden ? ' show="0"' : '') + (slide.showMasterShapes === false ? ' showMasterSp="0"' : '');
        put(partName, DECLARATION + '<p:sld' + NS_DECLARATIONS + sldAttrs + '><p:cSld>' + backgroundXml(slide.background) + tree + '</p:cSld>'
            + '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>' + transitionXml(slide.transition) + '</p:sld>');
        put('/ppt/slides/_rels/slide' + (s + 1) + '.xml.rels', context.relationshipsXml());
        state.extraOverrides.push({ part: partName, type: 'application/vnd.openxmlformats-officedocument.presentationml.slide+xml' });
        highestPresentationRel++;
        slideRelationships += '<Relationship Id="rId' + highestPresentationRel + '" Type="' + REL_NS + '/slide" Target="slides/slide' + (s + 1) + '.xml"/>';
        slideIds += '<p:sldId id="' + (256 + s) + '" r:id="rId' + highestPresentationRel + '"/>';
    }
    presentationRels = presentationRels.replace('</Relationships>', slideRelationships + '</Relationships>');
    put('/ppt/_rels/presentation.xml.rels', presentationRels);

    let presentationXml: string = text(parts, '/ppt/presentation.xml');
    const list: string = slideIds.length === 0 ? '' : '<p:sldIdLst>' + slideIds + '</p:sldIdLst>';
    presentationXml = /<p:sldIdLst\s*\/>|<p:sldIdLst>[\s\S]*?<\/p:sldIdLst>/.test(presentationXml)
        ? presentationXml.replace(/<p:sldIdLst\s*\/>|<p:sldIdLst>[\s\S]*?<\/p:sldIdLst>/, list)
        : presentationXml.replace('</p:sldMasterIdLst>', '</p:sldMasterIdLst>' + list);
    if (presentation.widthPt !== undefined && presentation.heightPt !== undefined) {
        presentationXml = presentationXml.replace(/<p:sldSz [^>]*\/>/, '<p:sldSz cx="' + emu(presentation.widthPt) + '" cy="' + emu(presentation.heightPt) + '"/>');
    }
    put('/ppt/presentation.xml', presentationXml);
    put('/docProps/core.xml', corePropertiesXml(presentation));

    let types: string = text(parts, '/[Content_Types].xml');
    let additions: string = '';
    const defaults: string[] = Object.keys(state.extraDefaults);
    for (let i: number = 0; i < defaults.length; i++) {
        if (types.indexOf('Extension="' + defaults[i] + '"') < 0) {
            additions += '<Default Extension="' + defaults[i] + '" ContentType="' + state.extraDefaults[defaults[i]] + '"/>';
        }
    }
    for (let i: number = 0; i < state.extraOverrides.length; i++) {
        additions += '<Override PartName="' + state.extraOverrides[i].part + '" ContentType="' + state.extraOverrides[i].type + '"/>';
    }
    types = types.replace('</Types>', additions + '</Types>');
    put('/[Content_Types].xml', types);
    return writeZip(parts);
}
