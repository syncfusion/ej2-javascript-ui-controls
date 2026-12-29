import { _MetafileDecoder } from './metafile-decoder';
import { _ImageFormat } from './../../enumerator';
/**
 * Decoder of Windows Metafile (WMF) data, placeable or standard. Records are parsed into neutral drawing operations ([MS-WMF]).
 *
 * @private
 */
export class _WmfDecoder extends _MetafileDecoder {
    /**
     * Initializes a new instance of the `_WmfDecoder` class.
     *
     * @private
     * @param {Uint8Array} stream WMF data.
     */
    constructor(stream: Uint8Array) {
        super();
        this._stream = stream;
        this._format = _ImageFormat.wmf;
        this._initialize();
    }
    /**
     * Reads the (optional placeable) header and then every record.
     *
     * @private
     * @returns {void}
     */
    _readHeader(): void {
        const data: Uint8Array = this._stream;
        if (!data || data.length < 18) {
            throw this._createError('IMAGE_PARSE_FAILED', 'WMF header is missing or truncated.');
        }
        const view: DataView = new DataView(data.buffer, data.byteOffset, data.byteLength);
        let offset: number = 0;
        let placeable: boolean = false;
        if (view.getUint32(0, true) === 0x9AC6CDD7) {
            if (data.length < 40) {
                throw this._createError('IMAGE_PARSE_FAILED', 'WMF placeable header is truncated.');
            }
            const left: number = view.getInt16(6, true);
            const top: number = view.getInt16(8, true);
            const right: number = view.getInt16(10, true);
            const bottom: number = view.getInt16(12, true);
            const inch: number = view.getUint16(14, true);
            if (inch === 0 || right === left || bottom === top) {
                throw this._createError('IMAGE_PARSE_FAILED', 'WMF placeable header has an invalid size.');
            }
            this._setOutputSize(Math.abs(right - left) / inch * 72, Math.abs(bottom - top) / inch * 72);
            this._window = [Math.min(left, right), Math.min(top, bottom), Math.abs(right - left), Math.abs(bottom - top)];
            placeable = true;
            offset = 22;
        }
        const type: number = view.getUint16(offset, true);
        const headerWords: number = view.getUint16(offset + 2, true);
        if ((type !== 1 && type !== 2) || headerWords !== 9) {
            throw this._createError('IMAGE_PARSE_FAILED', 'WMF header is invalid.');
        }
        this._readRecords(view, offset + 18);
        if (!placeable) {
            this._deriveWindow();
        }
    }
    /**
     * Without a placeable header the window extent from the records defines the size (1 unit = 1/96 inch).
     *
     * @private
     * @returns {void}
     */
    _deriveWindow(): void {
        let x: number = 0;
        let y: number = 0;
        for (let i: number = 0; i < this._ops.length; i++) {
            const op: { type: string, v: number[] } = this._ops[Math.floor(i)];
            if (op.type === 'windowOrg') {
                x = op.v[0];
                y = op.v[1];
            } else if (op.type === 'windowExt') {
                this._window = [x, y, Math.abs(op.v[0]), Math.abs(op.v[1])];
                this._setOutputSize(Math.abs(op.v[0]) * 0.75, Math.abs(op.v[1]) * 0.75);
                return;
            }
        }
        throw this._createError('IMAGE_PARSE_FAILED', 'WMF has no placeable header and no window extent.');
    }
    /**
     * Walks the record list.
     *
     * @private
     * @param {DataView} view Data view.
     * @param {number} start First record offset.
     * @returns {void}
     */
    _readRecords(view: DataView, start: number): void {
        const end: number = view.byteLength;
        let offset: number = start;
        let ended: boolean = false;
        while (offset + 6 <= end) {
            const words: number = view.getUint32(offset, true);
            const func: number = view.getUint16(offset + 4, true);
            const size: number = words * 2;
            if (words < 3 || offset + size > end) {
                throw this._createError('IMAGE_PARSE_FAILED', 'WMF record at offset ' + offset + ' is corrupt or truncated.');
            }
            if (func === 0) {
                ended = true;
                break;
            }
            this._readRecord(view, offset, func, size);
            offset += size;
        }
        if (!ended && offset < end) {
            throw this._createError('IMAGE_PARSE_FAILED', 'WMF data is truncated.');
        }
    }
    /**
     * Converts one record into drawing operations.
     *
     * @private
     * @param {DataView} view Data view.
     * @param {number} offset Record offset.
     * @param {number} func Record function.
     * @param {number} size Record size in bytes.
     * @returns {void}
     */
    _readRecord(view: DataView, offset: number, func: number, size: number): void {
        const s: (position: number) => number = (position: number): number => this._s16(view, offset, size, position);
        const u: (position: number) => number = (position: number): number => this._u16(view, offset, size, position);
        const u32: (position: number) => number = (position: number): number => u(position) | (u(position + 2) << 16) >>> 0;
        switch (func) {
        case 0x020B:
            this._addOp('windowOrg', [s(8), s(6)]);
            break;
        case 0x020C:
            this._addOp('windowExt', [s(8), s(6)]);
            break;
        case 0x0209:
            this._addOp('textColor', [u32(6) & 0xFFFFFF]);
            break;
        case 0x012E:
            this._addOp('textAlign', [u(6)]);
            break;
        case 0x0106:
            this._addOp('polyFillMode', [u(6)]);
            break;
        case 0x001E:
            this._addOp('save', []);
            break;
        case 0x0127:
            this._addOp('restore', [s(6)]);
            break;
        case 0x02FA:
            this._addOp('pen', [-1, u(6), s(8), u32(12) & 0xFFFFFF]);
            break;
        case 0x02FC:
            this._addOp('brush', [-1, u(6), u32(8) & 0xFFFFFF]);
            break;
        case 0x02FB:
            this._addOp('font', [-1, s(6)]);
            break;
        case 0x012D:
            this._addOp('select', [u(6)]);
            break;
        case 0x01F0:
            this._addOp('delete', [u(6)]);
            break;
        case 0x0214:
            this._addOp('moveTo', [s(8), s(6)]);
            break;
        case 0x0213:
            this._addOp('lineTo', [s(8), s(6)]);
            break;
        case 0x041B:
            this._addOp('rect', [s(12), s(10), s(8), s(6)]);
            break;
        case 0x0418:
            this._addOp('ellipse', [s(12), s(10), s(8), s(6)]);
            break;
        case 0x061C:
            this._addOp('roundRect', [s(16), s(14), s(12), s(10), s(8), s(6)]);
            break;
        case 0x0324:
        case 0x0325:
            this._readPoly(view, offset, size, func === 0x0324);
            break;
        case 0x0538:
            this._readPolyPolygon(view, offset, size);
            break;
        case 0x0521:
            this._readText(view, offset, size);
            break;
        default:
            break;
        }
    }
    /**
     * Reads Polygon and Polyline records.
     *
     * @private
     * @param {DataView} view Data view.
     * @param {number} offset Record offset.
     * @param {number} size Record size.
     * @param {boolean} closed True for polygons.
     * @returns {void}
     */
    _readPoly(view: DataView, offset: number, size: number, closed: boolean): void {
        const count: number = this._u16(view, offset, size, 6);
        if (8 + count * 4 > size) {
            throw this._createError('IMAGE_PARSE_FAILED', 'WMF polygon record point count exceeds the record size.');
        }
        const points: number[] = [];
        for (let i: number = 0; i < count; i++) {
            points.push(view.getInt16(offset + 8 + i * 4, true), view.getInt16(offset + 10 + i * 4, true));
        }
        this._addOp(closed ? 'polygon' : 'polyline', points);
    }
    /**
     * Reads a PolyPolygon record (META_POLYPOLYGON 0x0538).
     *
     * @private
     * @param {DataView} view Data view.
     * @param {number} offset Record offset.
     * @param {number} size Record size.
     * @returns {void}
     */
    _readPolyPolygon(view: DataView, offset: number, size: number): void {
        const polyCount: number = this._u16(view, offset, size, 6);
        const headerSize: number = 8 + polyCount * 2;
        if (headerSize > size) {
            throw this._createError('IMAGE_PARSE_FAILED', 'WMF polypolygon record polygon count exceeds the record size.');
        }
        const counts: number[] = [];
        let totalPoints: number = 0;
        for (let i: number = 0; i < polyCount; i++) {
            const count: number = view.getUint16(offset + 8 + i * 2, true);
            counts.push(count);
            totalPoints += count;
        }
        if (headerSize + totalPoints * 4 > size) {
            throw this._createError('IMAGE_PARSE_FAILED', 'WMF polypolygon record point count exceeds the record size.');
        }
        let ptOffset: number = offset + headerSize;
        const operands: number[] = [polyCount, ...counts];
        for (let i: number = 0; i < totalPoints; i++) {
            operands.push(view.getInt16(ptOffset, true), view.getInt16(ptOffset + 2, true));
            ptOffset += 4;
        }
        this._addOp('polyPolygon', operands);
    }
    /**
     * Reads a TextOut record.
     *
     * @private
     * @param {DataView} view Data view.
     * @param {number} offset Record offset.
     * @param {number} size Record size.
     * @returns {void}
     */
    _readText(view: DataView, offset: number, size: number): void {
        const length: number = this._s16(view, offset, size, 6);
        const padded: number = length + (length % 2);
        if (length < 0 || 8 + padded + 4 > size) {
            throw this._createError('IMAGE_PARSE_FAILED', 'WMF text record exceeds the record size.');
        }
        let text: string = '';
        for (let i: number = 0; i < length; i++) {
            text += String.fromCharCode(view.getUint8(offset + 8 + i));
        }
        const y: number = view.getInt16(offset + 8 + padded, true);
        const x: number = view.getInt16(offset + 10 + padded, true);
        if (length > 0) {
            this._addOp('text', [x, y], text);
        }
    }
    /**
     * Bounds-checked signed 16-bit read relative to the record start.
     *
     * @private
     * @param {DataView} view Data view.
     * @param {number} offset Record start.
     * @param {number} size Record size.
     * @param {number} position Position in the record.
     * @returns {number} Value.
     */
    _s16(view: DataView, offset: number, size: number, position: number): number {
        if (position + 2 > size) {
            throw this._createError('IMAGE_PARSE_FAILED', 'WMF record is shorter than its type requires.');
        }
        return view.getInt16(offset + position, true);
    }
    /**
     * Bounds-checked unsigned 16-bit read relative to the record start.
     *
     * @private
     * @param {DataView} view Data view.
     * @param {number} offset Record start.
     * @param {number} size Record size.
     * @param {number} position Position in the record.
     * @returns {number} Value.
     */
    _u16(view: DataView, offset: number, size: number, position: number): number {
        if (position + 2 > size) {
            throw this._createError('IMAGE_PARSE_FAILED', 'WMF record is shorter than its type requires.');
        }
        return view.getUint16(offset + position, true);
    }
}
