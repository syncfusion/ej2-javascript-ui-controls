import { _MetafileDecoder, _MetaOp } from './metafile-decoder';
import { PdfTemplate } from './../pdf-template';
import { PdfGraphics, PdfPen, PdfBrush } from './../pdf-graphics';
import { PdfStandardFont, PdfFontFamily } from './../../fonts/pdf-standard-font';
import { PdfFillMode } from './../../enumerator';
import { PdfColor, Size } from './../../pdf-document-helper';
/**
 * Draws the parsed operations of a metafile into a new `PdfTemplate` as native PDF graphics operators.
 * The result is a Form XObject; nothing is rasterized.
 *
 * @private
 * @param {_MetafileDecoder} decoder Parsed metafile.
 * @returns {PdfTemplate} Template that contains the drawing.
 */
export function _renderMetafile(decoder: _MetafileDecoder): PdfTemplate {
    return new _MetafileRenderer(decoder)._render();
}
class _MetafileRenderer {
    _decoder: _MetafileDecoder;
    _template: PdfTemplate;
    _g: PdfGraphics;
    _org: number[];
    _ext: number[];
    _objects: Array<{
        kind: string,
        pen?: {
            color: PdfColor,
            width: number,
            none: boolean
        },
        brush?: PdfColor,
        height?: number
    }> = [];
    _dc: {
        pen: {
            color: PdfColor,
            width: number,
            none: boolean
        },
        brush: PdfColor,
        fontHeight: number,
        textColor: PdfColor,
        textAlign: number,
        polyFillMode: PdfFillMode,
        x: number,
        y: number
    };
    _stack: Array<{
        pen: {
            color: PdfColor,
            width: number,
            none: boolean
        },
        brush: PdfColor,
        fontHeight: number,
        textColor: PdfColor,
        textAlign: number,
        polyFillMode: PdfFillMode,
        x: number,
        y: number
    }> = [];
    _path: Array<{ k: string, p: number[] }> = [];
    _inPath: boolean = false;
    private readonly _kappa: number = 0.5522847498;
    constructor(decoder: _MetafileDecoder) {
        this._decoder = decoder;
        this._org = [decoder._window[0], decoder._window[1]];
        this._ext = [decoder._window[2], decoder._window[3]];
        this._dc = {
            pen: { color: { r: 0, g: 0, b: 0 }, width: 1, none: false },
            brush: { r: 255, g: 255, b: 255 },
            fontHeight: 12,
            textColor: { r: 0, g: 0, b: 0 },
            textAlign: 0,
            polyFillMode: PdfFillMode.alternate,
            x: 0,
            y: 0
        };
    }
    _render(): PdfTemplate {
        const size: Size = { width: this._decoder._outputWidth, height: this._decoder._outputHeight };
        this._template = new PdfTemplate(size);
        this._g = this._template.graphics;
        for (let i: number = 0; i < this._decoder._ops.length; i++) {
            this._apply(this._decoder._ops[Math.floor(i)]);
        }
        return this._template;
    }
    _sx(): number {
        return this._ext[0] !== 0 ? this._decoder._outputWidth / this._ext[0] : 1;
    }
    _sy(): number {
        return this._ext[1] !== 0 ? this._decoder._outputHeight / this._ext[1] : 1;
    }
    _x(value: number): number {
        return (value - this._org[0]) * this._sx();
    }
    _y(value: number): number {
        return (value - this._org[1]) * this._sy();
    }
    _stock(handle: number): void {
        const index: number = handle & 0x7FFFFFFF;
        if (index <= 5) {
            const gray: number[] = [255, 192, 128, 64, 0];
            if (index === 5) {
                this._dc.brush = null;
            } else {
                const v: number = gray[Math.floor(index)];
                this._dc.brush = { r: v, g: v, b: v };
            }
        } else if (index === 6 || index === 7) {
            const v: number = index === 6 ? 255 : 0;
            this._dc.pen = { color: { r: v, g: v, b: v }, width: 1, none: false };
        } else if (index === 8) {
            this._dc.pen = { color: { r: 0, g: 0, b: 0 }, width: 1, none: true };
        }
    }
    _store(handle: number, value: {
        kind: string, pen?: { color: PdfColor, width: number, none: boolean },
        brush?: PdfColor,
        height?: number
    }): void {
        let index: number = handle;
        if (index < 0) {
            index = 0;
            while (this._objects[Math.floor(index)]) {
                index++;
            }
        }
        if (index < 65536) {
            this._objects[Math.floor(index)] = value;
        }
    }
    _apply(op: _MetaOp): void {
        const v: number[] = op.v;
        switch (op.type) {
        case 'windowExt':
            if (v[0] !== 0 && v[1] !== 0) {
                this._ext = [v[0], v[1]];
            }
            break;
        case 'windowOrg':
            this._org = [v[0], v[1]];
            break;
        case 'pen':
            this._store(v[0], {
                kind: 'pen', pen: {
                    color: this._toColor(v[3]), width: v[2], none: (v[1] & 15) === 5
                }
            });
            break;
        case 'brush':
            this._store(v[0], { kind: 'brush', brush: v[1] === 1 ? null : this._toColor(v[2]) });
            break;
        case 'font':
            this._store(v[0], { kind: 'font', height: Math.abs(v[1]) });
            break;
        case 'delete':
            this._objects[Math.floor(v[0])] = undefined;
            break;
        case 'select':
            if (v[0] >= 0x80000000) {
                this._stock(v[0]);
            } else {
                const object: {
                    kind: string, pen?: { color: PdfColor, width: number, none: boolean }, brush?: PdfColor, height?: number
                } = this._objects[Math.floor(v[0])];
                if (object && object.kind === 'pen') {
                    this._dc.pen = object.pen;
                } else if (object && object.kind === 'brush') {
                    this._dc.brush = object.brush;
                } else if (object && object.kind === 'font') {
                    this._dc.fontHeight = object.height;
                }
            }
            break;
        case 'save':
            this._stack.push(JSON.parse(JSON.stringify(this._dc)));
            break;
        case 'restore':
            if (this._stack.length > 0) {
                const count: number = v[0] < 0 ? Math.min(-v[0], this._stack.length) : 1;
                for (let i: number = 0; i < count; i++) {
                    this._dc = this._stack.pop();
                }
            }
            break;
        case 'textColor':
            this._dc.textColor = this._toColor(v[0]);
            break;
        case 'textAlign':
            this._dc.textAlign = v[0];
            break;
        case 'polyFillMode':
            this._dc.polyFillMode = v[0] === 2 ? PdfFillMode.winding : PdfFillMode.alternate;
            break;
        case 'beginPath':
            this._path = [];
            this._inPath = true;
            break;
        case 'endPath':
            this._inPath = false;
            break;
        case 'closeFigure':
            this._path.push({ k: 'h', p: [] });
            break;
        case 'fillPath':
            this._paint(this._path, false, true);
            break;
        case 'strokePath':
            this._paint(this._path, true, false);
            break;
        case 'strokeFillPath':
            this._paint(this._path, true, true);
            break;
        default:
            this._shape(op);
            break;
        }
    }
    _shape(op: _MetaOp): void {
        const v: number[] = op.v;
        const segs: Array<{ k: string, p: number[] }> = [];
        const stroke: boolean = true;
        let fill: boolean = false;
        switch (op.type) {
        case 'moveTo':
            this._dc.x = v[0];
            this._dc.y = v[1];
            if (this._inPath) {
                this._path.push({ k: 'm', p: [this._x(v[0]), this._y(v[1])] });
            }
            return;
        case 'lineTo':
            segs.push({ k: 'm', p: [this._x(this._dc.x), this._y(this._dc.y)] }, { k: 'l', p: [this._x(v[0]), this._y(v[1])] });
            this._dc.x = v[0];
            this._dc.y = v[1];
            break;
        case 'rect':
            segs.push(...this._rectangle(v[0], v[1], v[2], v[3]));
            fill = true;
            break;
        case 'roundRect':
            segs.push(...this._roundRectangle(v));
            fill = true;
            break;
        case 'ellipse':
            segs.push(...this._ellipse(v[0], v[1], v[2], v[3]));
            fill = true;
            break;
        case 'polygon':
            this._addPoly(segs, v, false);
            segs.push({ k: 'h', p: [] });
            fill = true;
            break;
        case 'polyline':
            this._addPoly(segs, v, false);
            break;
        case 'polyPolygon':
            this._addPolyPolygon(segs, v);
            fill = true;
            break;
        case 'polylineTo':
            segs.push({ k: 'm', p: [this._x(this._dc.x), this._y(this._dc.y)] });
            this._addPoly(segs, v, true);
            break;
        case 'bezier':
        case 'bezierTo':
            this._addBezier(segs, v, op.type === 'bezierTo');
            break;
        case 'text':
            this._text(op);
            return;
        default:
            return;
        }
        if (this._inPath) {
            this._path.push(...segs);
        } else {
            this._paint(segs, stroke, fill);
        }
    }
    _rectangle(l: number, t: number, r: number, b: number): Array<{ k: string, p: number[] }> {
        const x1: number = this._x(l);
        const y1: number = this._y(t);
        const x2: number = this._x(r);
        const y2: number = this._y(b);
        return [{ k: 'm', p: [x1, y1] }, { k: 'l', p: [x2, y1] }, { k: 'l', p: [x2, y2] }, { k: 'l', p: [x1, y2] }, { k: 'h', p: [] }];
    }
    _roundRectangle(v: number[]): Array<{ k: string, p: number[] }> {
        const x1: number = this._x(v[0]);
        const y1: number = this._y(v[1]);
        const x2: number = this._x(v[2]);
        const y2: number = this._y(v[3]);
        const left: number = Math.min(x1, x2);
        const right: number = Math.max(x1, x2);
        const top: number = Math.min(y1, y2);
        const bottom: number = Math.max(y1, y2);
        const rx: number = Math.min(Math.abs(v[4] * this._sx()) / 2, (right - left) / 2);
        const ry: number = Math.min(Math.abs(v[5] * this._sy()) / 2, (bottom - top) / 2);
        const kx: number = rx * this._kappa;
        const ky: number = ry * this._kappa;
        return [
            { k: 'm', p: [left + rx, top] },
            { k: 'l', p: [right - rx, top] },
            { k: 'c', p: [right - rx + kx, top, right, top + ry - ky, right, top + ry] },
            { k: 'l', p: [right, bottom - ry] },
            { k: 'c', p: [right, bottom - ry + ky, right - rx + kx, bottom, right - rx, bottom] },
            { k: 'l', p: [left + rx, bottom] },
            { k: 'c', p: [left + rx - kx, bottom, left, bottom - ry + ky, left, bottom - ry] },
            { k: 'l', p: [left, top + ry] },
            { k: 'c', p: [left, top + ry - ky, left + rx - kx, top, left + rx, top] },
            { k: 'h', p: [] }
        ];
    }
    _ellipse(l: number, t: number, r: number, b: number): Array<{ k: string, p: number[] }> {
        const cx: number = (this._x(l) + this._x(r)) / 2;
        const cy: number = (this._y(t) + this._y(b)) / 2;
        const rx: number = Math.abs(this._x(r) - this._x(l)) / 2;
        const ry: number = Math.abs(this._y(b) - this._y(t)) / 2;
        const kx: number = rx * this._kappa;
        const ky: number = ry * this._kappa;
        return [
            { k: 'm', p: [cx + rx, cy] },
            { k: 'c', p: [cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry] },
            { k: 'c', p: [cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy] },
            { k: 'c', p: [cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry] },
            { k: 'c', p: [cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy] },
            { k: 'h', p: [] }
        ];
    }
    _addPoly(segs: Array<{ k: string, p: number[] }>, v: number[], continued: boolean): void {
        for (let i: number = 0; i + 1 < v.length; i += 2) {
            const kind: string = (i === 0 && !continued) ? 'm' : 'l';
            segs.push({ k: kind, p: [this._x(v[Math.floor(i)]), this._y(v[i + 1])] });
        }
        if (v.length >= 2) {
            this._dc.x = v[v.length - 2];
            this._dc.y = v[v.length - 1];
        }
    }
    _addPolyPolygon(segs: Array<{ k: string, p: number[] }>, v: number[]): void {
        const polyCount: number = v[0];
        let offset: number = 1 + polyCount;
        for (let p: number = 0; p < polyCount; p++) {
            const count: number = v[Math.floor(1 + p)];
            for (let i: number = 0; i < count; i++) {
                const kind: string = i === 0 ? 'm' : 'l';
                segs.push({ k: kind, p: [this._x(v[Math.floor(offset)]), this._y(v[Math.floor(offset + 1)])] });
                offset += 2;
            }
            segs.push({ k: 'h', p: [] });
        }
        if (offset >= 2) {
            this._dc.x = v[Math.floor(offset - 2)];
            this._dc.y = v[Math.floor(offset - 1)];
        }
    }
    _addBezier(segs: Array<{ k: string, p: number[] }>, v: number[], continued: boolean): void {
        let start: number = 0;
        if (continued) {
            segs.push({ k: 'm', p: [this._x(this._dc.x), this._y(this._dc.y)] });
        } else if (v.length >= 2) {
            segs.push({ k: 'm', p: [this._x(v[0]), this._y(v[1])] });
            start = 2;
        }
        for (let i: number = start; i + 5 < v.length; i += 6) {
            segs.push({
                k: 'c', p: [this._x(v[Math.floor(i)]), this._y(v[i + 1]), this._x(v[i + 2]), this._y(v[i + 3]),
                    this._x(v[i + 4]), this._y(v[i + 5])]
            });
        }
        if (v.length >= 2) {
            this._dc.x = v[v.length - 2];
            this._dc.y = v[v.length - 1];
        }
    }
    _paint(segs: Array<{ k: string, p: number[] }>, stroke: boolean, fill: boolean): void {
        if (segs.length === 0) {
            return;
        }
        const pen: PdfPen = (stroke && !this._dc.pen.none) ?
            new PdfPen(this._dc.pen.color, Math.max(Math.abs(this._dc.pen.width * this._sx()), 0.5)) : undefined;
        const brush: PdfBrush = (fill && this._dc.brush) ? new PdfBrush(this._dc.brush) : undefined;
        if (!pen && !brush) {
            return;
        }
        this._g._stateControl(pen, brush);
        for (let i: number = 0; i < segs.length; i++) {
            const seg: { k: string, p: number[] } = segs[Math.floor(i)];
            if (seg.k === 'm') {
                this._g._sw._beginPath(seg.p[0], seg.p[1]);
            } else if (seg.k === 'l') {
                this._g._sw._appendLineSegment(seg.p[0], seg.p[1]);
            } else if (seg.k === 'c') {
                this._g._sw._appendBezierSegment(seg.p[0], seg.p[1], seg.p[2], seg.p[3], seg.p[4], seg.p[5]);
            } else {
                this._g._sw._closePath();
            }
        }
        this._g._drawGraphicsPath(pen, brush, this._dc.polyFillMode, false);
    }
    _text(op: _MetaOp): void {
        const size: number = Math.max(this._dc.fontHeight * this._sy(), 1);
        const font: PdfStandardFont = new PdfStandardFont(PdfFontFamily.helvetica, size);
        const brush: PdfBrush = new PdfBrush(this._dc.textColor);
        const width: number = font.measureString(op.s).width;
        let x: number = this._x(op.v[0]);
        let y: number = this._y(op.v[1]);
        const align: number = this._dc.textAlign;
        if ((align & 6) === 6) {
            x -= width / 2;
        } else if ((align & 2) === 2) {
            x -= width;
        }
        if ((align & 24) === 24) {
            y -= font.height * 0.8;
        } else if ((align & 8) === 8) {
            y -= font.height;
        }
        this._g.drawString(op.s, font, { x, y, width: 0, height: 0 }, brush);
    }
    private _toColor(value: number): PdfColor {
        return { r: value & 255, g: (value >> 8) & 255, b: (value >> 16) & 255 };
    }
}
