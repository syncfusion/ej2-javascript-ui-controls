import { _RasterImageDecoder } from './raster-image-decoder';
import { _PdfStream } from './../../base-stream';
import { _ImageFormat } from './../../enumerator';
import { _DeflateStream } from './../../compression/deflate-stream';
/**
 * Metadata of a single TIFF image file directory (frame).
 *
 * @private
 */
type _TiffFrameInfo = {
    width: number;
    height: number;
    bitsPerSample: number[];
    compression: number;
    photometric: number;
    stripOffsets: number[];
    stripByteCounts: number[];
    samplesPerPixel: number;
    rowsPerStrip: number;
    planar: number;
    predictor: number;
    colorMap: number[];
    extraSamples: number[];
    tiled: boolean;
};
/**
 * TIFF decoder (baseline and common extensions: PackBits, LZW, Deflate, predictor 2).
 * Supports multi-frame files; the requested frame is decoded lazily.
 *
 * @private
 */
export class _TiffDecoder extends _RasterImageDecoder {
    /**
     * Number of frames (image file directories) in the file.
     *
     * @private
     */
    _frameCount: number = 0;
    private readonly _maxTiffPixels: number = 1 << 27;
    private readonly _maxFrames: number = 4096;
    private _littleEndian: boolean;
    private _view: DataView;
    private _directories: number[] = [];
    private _frame: _TiffFrameInfo;
    private _frameIndex: number;
    /**
     * Gets the zero based index of the currently active frame.
     *
     * @private
     * @returns {number} Active frame index.
     */
    get _activeFrameIndex(): number {
        return this._frameIndex;
    }
    /**
     * Selects and loads a new frame by index, updating dimensions and resetting cached streams.
     *
     * @private
     * @param {number} frameIndex Zero-based frame index to activate.
     * @returns {void}
     */
    _selectFrame(frameIndex: number): void {
        if (!Number.isInteger(frameIndex) || frameIndex < 0 || frameIndex >= this._frameCount) {
            throw this._createError('IMAGE_INVALID_FRAME', `Frame index ${frameIndex} is outside 0..${this._frameCount - 1}.`);
        }
        const newFrame: _TiffFrameInfo = this._readFrame(this._directories[Math.floor(frameIndex)]);
        this._frame = newFrame;
        this._frameIndex = frameIndex;
        this._width = this._frame.width;
        this._height = this._frame.height;
        this._bitsPerComponent = 8;
        this._imageStream = undefined;
        this._maskStream = undefined;
    }
    /**
     * Initializes a new instance of the `_TiffDecoder` class.
     *
     * @private
     * @param {Uint8Array} stream The TIFF bytes.
     * @param {number} frameIndex The zero based frame to decode.
     */
    constructor(stream: Uint8Array, frameIndex: number = 0) {
        super();
        this._stream = stream;
        this._format = _ImageFormat.tiff;
        this._frameIndex = frameIndex;
        this._initialize();
    }
    /**
     * Parses the header, locates the frames and reads the requested frame metadata.
     *
     * @private
     * @returns {void}
     */
    _initialize(): void {
        this._readHeader();
    }
    /**
     * Reads the byte order, the directory chain and the selected frame description.
     *
     * @private
     * @returns {void}
     */
    _readHeader(): void {
        const data: Uint8Array = this._stream;
        if (!data || data.length < 8) {
            throw this._createError('IMAGE_PARSE_FAILED', 'TIFF header is missing or truncated.');
        }
        const little: boolean = data[0] === 0x49 && data[1] === 0x49 && data[2] === 42 && data[3] === 0;
        const big: boolean = data[0] === 0x4D && data[1] === 0x4D && data[2] === 0 && data[3] === 42;
        if (!little && !big) {
            throw this._createError('IMAGE_PARSE_FAILED', 'TIFF byte order or magic number is invalid.');
        }
        this._littleEndian = little;
        this._view = new DataView(data.buffer, data.byteOffset, data.byteLength);
        let next: number = this._view.getUint32(4, little);
        while (next !== 0 && this._directories.length < this._maxFrames) {
            if (next + 2 > data.length || this._directories.indexOf(next) >= 0) {
                throw this._createError('IMAGE_PARSE_FAILED', 'TIFF directory offset is invalid.');
            }
            const count: number = this._view.getUint16(next, little);
            const end: number = next + 2 + count * 12;
            if (end + 4 > data.length) {
                throw this._createError('IMAGE_PARSE_FAILED', 'TIFF directory is truncated.');
            }
            this._directories.push(next);
            next = this._view.getUint32(end, little);
        }
        this._frameCount = this._directories.length;
        if (this._frameCount === 0) {
            throw this._createError('IMAGE_PARSE_FAILED', 'TIFF contains no image directory.');
        }
        if (!Number.isInteger(this._frameIndex) || this._frameIndex < 0 || this._frameIndex >= this._frameCount) {
            throw this._createError('IMAGE_INVALID_FRAME', `Frame index ${this._frameIndex} is outside 0..${this._frameCount - 1}.`);
        }
        this._frame = this._readFrame(this._directories[Math.floor(this._frameIndex)]);
        this._width = this._frame.width;
        this._height = this._frame.height;
        this._bitsPerComponent = 8;
    }
    private _readValues(entry: number, type: number, count: number): number[] {
        const size: number = type === 3 ? 2 : (type === 4 ? 4 : 1);
        if (type !== 1 && type !== 3 && type !== 4) {
            return [];
        }
        let position: number = entry + 8;
        if (size * count > 4) {
            position = this._view.getUint32(entry + 8, this._littleEndian);
        }
        if (position + size * count > this._stream.length) {
            throw this._createError('IMAGE_PARSE_FAILED', 'TIFF tag data lies outside the file.');
        }
        const values: number[] = [];
        for (let i: number = 0; i < count; i++) {
            const at: number = position + i * size;
            values.push(size === 1 ? this._stream[Math.floor(at)] :
                (size === 2 ? this._view.getUint16(at, this._littleEndian) : this._view.getUint32(at, this._littleEndian)));
        }
        return values;
    }
    private _readFrame(offset: number): _TiffFrameInfo {
        const info: _TiffFrameInfo = {
            width: 0, height: 0, bitsPerSample: [1], compression: 1, photometric: 1, stripOffsets: [], stripByteCounts: [],
            samplesPerPixel: 1, rowsPerStrip: 0, planar: 1, predictor: 1, colorMap: [], extraSamples: [], tiled: false
        };
        const count: number = this._view.getUint16(offset, this._littleEndian);
        for (let i: number = 0; i < count; i++) {
            const entry: number = offset + 2 + i * 12;
            const tag: number = this._view.getUint16(entry, this._littleEndian);
            const type: number = this._view.getUint16(entry + 2, this._littleEndian);
            const length: number = this._view.getUint32(entry + 4, this._littleEndian);
            if (length > this._stream.length) {
                throw this._createError('IMAGE_PARSE_FAILED', 'TIFF tag count is invalid.');
            }
            const values: number[] = this._readValues(entry, type, length);
            this._applyTag(info, tag, values);
        }
        if (info.width <= 0 || info.height <= 0 || info.width * info.height > this._maxTiffPixels) {
            throw this._createError('IMAGE_PARSE_FAILED', 'TIFF dimensions are invalid.');
        }
        if (info.rowsPerStrip <= 0 || info.rowsPerStrip > info.height) {
            info.rowsPerStrip = info.height;
        }
        return info;
    }
    private _applyTag(info: _TiffFrameInfo, tag: number, values: number[]): void {
        switch (tag) {
        case 256: info.width = values[0] || 0; break;
        case 257: info.height = values[0] || 0; break;
        case 258: info.bitsPerSample = values.length > 0 ? values : [1]; break;
        case 259: info.compression = values[0] || 1; break;
        case 262: info.photometric = values[0]; break;
        case 273: info.stripOffsets = values; break;
        case 277: info.samplesPerPixel = values[0] || 1; break;
        case 278: info.rowsPerStrip = values[0] || 0; break;
        case 279: info.stripByteCounts = values; break;
        case 284: info.planar = values[0] || 1; break;
        case 317: info.predictor = values[0] || 1; break;
        case 320: info.colorMap = values; break;
        case 322: info.tiled = true; break;
        case 338: info.extraSamples = values; break;
        default: break;
        }
    }
    /**
     * Decodes the selected frame and builds the image XObject.
     *
     * @private
     * @returns {_PdfStream} The image stream.
     */
    _getImageDictionary(): _PdfStream {
        if (this._imageStream) {
            return this._imageStream;
        }
        this._validateEncoding();
        try {
            return this._decodeFrame();
        } catch (e) {
            if (e && typeof e.message === 'string' && e.message.indexOf('[IMAGE_') === 0) {
                throw e;
            }
            throw this._createError('IMAGE_DECODE_FAILED', 'TIFF frame could not be decoded.', e);
        }
    }
    private _validateEncoding(): void {
        const f: _TiffFrameInfo = this._frame;
        const bps: number = f.bitsPerSample[0];
        if (f.tiled || f.planar !== 1) {
            throw this._createError('IMAGE_UNSUPPORTED_FORMAT', 'Tiled or planar TIFF layouts are not supported.');
        }
        if ([1, 5, 8, 32773, 32946].indexOf(f.compression) < 0) {
            throw this._createError('IMAGE_UNSUPPORTED_FORMAT', `TIFF compression ${f.compression} is not supported.`);
        }
        if ([0, 1, 2, 3].indexOf(f.photometric) < 0) {
            throw this._createError('IMAGE_UNSUPPORTED_FORMAT', `TIFF photometric interpretation ${f.photometric} is not supported.`);
        }
        if ([1, 2, 4, 8, 16].indexOf(bps) < 0 || f.bitsPerSample.some((b: number) => b !== bps)) {
            throw this._createError('IMAGE_UNSUPPORTED_FORMAT', 'TIFF bit depth is not supported.');
        }
        if (f.predictor !== 1 && (f.predictor !== 2 || bps !== 8)) {
            throw this._createError('IMAGE_UNSUPPORTED_FORMAT', 'TIFF predictor is not supported.');
        }
        const colorSamples: number = f.photometric === 2 ? 3 : 1;
        if (f.samplesPerPixel < colorSamples) {
            throw this._createError('IMAGE_PARSE_FAILED', 'TIFF samples per pixel is inconsistent with the photometric interpretation.');
        }
        if (f.photometric === 3 && f.colorMap.length < 3 * (1 << bps)) {
            throw this._createError('IMAGE_PARSE_FAILED', 'TIFF color map is missing or too short.');
        }
    }
    private _inflate(bytes: Uint8Array): Uint8Array {
        const stream: _DeflateStream = new _DeflateStream(Array.from(bytes.subarray(2, bytes.length - 4)), 0);
        const chunks: Uint8Array[] = [];
        let total: number = 0;
        while (true) { // eslint-disable-line no-constant-condition
            const result: { count: number, data: number[] } = stream._read(new Array(4096), 0, 4096);
            if (result.count <= 0) {
                break;
            }
            chunks.push(Uint8Array.from(result.data.slice(0, result.count)));
            total += result.count;
        }
        const output: Uint8Array = new Uint8Array(total);
        let at: number = 0;
        chunks.forEach((chunk: Uint8Array) => {
            output.set(chunk, at);
            at += chunk.length;
        });
        return output;
    }
    private _unpackBits(bytes: Uint8Array, expected: number): Uint8Array {
        const output: Uint8Array = new Uint8Array(expected);
        let read: number = 0;
        let write: number = 0;
        while (read < bytes.length && write < expected) {
            const n: number = bytes[Math.floor(read++)];
            if (n < 128) {
                const run: number = n + 1;
                if (read + run > bytes.length) {
                    throw this._createError('IMAGE_DECODE_FAILED', 'TIFF PackBits data is truncated.');
                }
                for (let i: number = 0; i < run && write < expected; i++) {
                    output[write++] = bytes[read + i];
                }
                read += run;
            } else if (n > 128) {
                if (read >= bytes.length) {
                    throw this._createError('IMAGE_DECODE_FAILED', 'TIFF PackBits data is truncated.');
                }
                const value: number = bytes[Math.floor(read++)];
                for (let i: number = 0; i < 257 - n && write < expected; i++) {
                    output[write++] = value;
                }
            }
        }
        return output;
    }
    private _decodeLzw(bytes: Uint8Array, expected: number): Uint8Array {
        const output: Uint8Array = new Uint8Array(expected);
        const prefix: Int32Array = new Int32Array(4096);
        const suffix: Uint8Array = new Uint8Array(4096);
        const lengths: Uint16Array = new Uint16Array(4096);
        for (let i: number = 0; i < 256; i++) {
            suffix[Math.floor(i)] = i;
            lengths[Math.floor(i)] = 1;
        }
        let codeSize: number = 9;
        let next: number = 258;
        let previous: number = -1;
        let written: number = 0;
        let accumulator: number = 0;
        let bits: number = 0;
        let read: number = 0;
        while (written < expected) {
            while (bits < codeSize && read < bytes.length) {
                accumulator = (accumulator << 8) | bytes[Math.floor(read++)];
                bits += 8;
            }
            if (bits < codeSize) {
                break;
            }
            const code: number = (accumulator >>> (bits - codeSize)) & ((1 << codeSize) - 1);
            bits -= codeSize;
            accumulator &= (1 << bits) - 1;
            if (code === 257) {
                break;
            }
            if (code === 256) {
                codeSize = 9;
                next = 258;
                previous = -1;
                continue;
            }
            if (code > next || (code === next && previous < 0) || (code >= 258 && code > next)) {
                throw this._createError('IMAGE_DECODE_FAILED', 'TIFF LZW data is corrupt.');
            }
            let length: number;
            if (code < next) {
                length = lengths[Math.floor(code)];
            } else {
                length = lengths[Math.floor(previous)] + 1;
            }
            if (written + length > expected) {
                length = expected - written;
            }
            const full: number = code < next ? lengths[Math.floor(code)] : lengths[Math.floor(previous)] + 1;
            let node: number = code < next ? code : previous;
            const sequence: Uint8Array = new Uint8Array(full);
            let index: number = code < next ? full - 1 : full - 2;
            while (index >= 0) {
                sequence[Math.floor(index--)] = suffix[Math.floor(node)];
                node = prefix[Math.floor(node)];
            }
            if (code >= next) {
                sequence[full - 1] = sequence[0];
            }
            output.set(sequence.subarray(0, length), written);
            written += length;
            if (previous >= 0 && next < 4096) {
                prefix[Math.floor(next)] = previous;
                suffix[Math.floor(next)] = sequence[0];
                lengths[Math.floor(next)] = lengths[Math.floor(previous)] + 1;
                next++;
                if (next + 1 === (1 << codeSize) && codeSize < 12) {
                    codeSize++;
                }
            }
            previous = code;
        }
        return output.subarray(0, written);
    }
    private _readStrip(strip: number, expected: number): Uint8Array {
        const f: _TiffFrameInfo = this._frame;
        if (strip >= f.stripOffsets.length || strip >= f.stripByteCounts.length && f.compression !== 1) {
            throw this._createError('IMAGE_DECODE_FAILED', 'TIFF strip is missing.');
        }
        const start: number = f.stripOffsets[Math.floor(strip)];
        const length: number = strip < f.stripByteCounts.length ? f.stripByteCounts[Math.floor(strip)] : expected;
        if (start + length > this._stream.length) {
            throw this._createError('IMAGE_DECODE_FAILED', 'TIFF strip lies outside the file.');
        }
        const raw: Uint8Array = this._stream.subarray(start, start + length);
        let data: Uint8Array = raw;
        if (f.compression === 32773) {
            data = this._unpackBits(raw, expected);
        } else if (f.compression === 5) {
            data = this._decodeLzw(raw, expected);
        } else if (f.compression === 8 || f.compression === 32946) {
            data = this._inflate(raw);
        }
        if (data.length < expected) {
            throw this._createError('IMAGE_DECODE_FAILED', 'TIFF strip data is shorter than expected.');
        }
        return data;
    }
    private _decodeFrame(): _PdfStream {
        const f: _TiffFrameInfo = this._frame;
        const bps: number = f.bitsPerSample[0];
        const spp: number = f.samplesPerPixel;
        const colorSamples: number = f.photometric === 2 ? 3 : 1;
        const hasAlpha: boolean = spp > colorSamples && (f.extraSamples[0] === 1 || f.extraSamples[0] === 2);
        const rowBytes: number = Math.ceil(f.width * spp * bps / 8);
        const maxValue: number = (1 << Math.min(bps, 8)) - 1;
        const rgb: Uint8Array = new Uint8Array(f.width * f.height * 3);
        const alpha: Uint8Array = hasAlpha ? new Uint8Array(f.width * f.height).fill(255) : undefined;
        const samples: Uint8Array = new Uint8Array(f.width * spp);
        let strip: number = -1;
        let stripData: Uint8Array;
        for (let y: number = 0; y < f.height; y++) {
            const index: number = Math.floor(y / f.rowsPerStrip);
            if (index !== strip) {
                strip = index;
                const rows: number = Math.min(f.rowsPerStrip, f.height - index * f.rowsPerStrip);
                stripData = this._readStrip(index, rows * rowBytes);
            }
            const rowStart: number = (y - index * f.rowsPerStrip) * rowBytes;
            this._unpackRow(stripData, rowStart, samples, bps);
            if (f.predictor === 2) {
                for (let i: number = spp; i < samples.length; i++) {
                    samples[Math.floor(i)] = (samples[Math.floor(i)] + samples[i - spp]) & 255;
                }
            }
            for (let x: number = 0; x < f.width; x++) {
                const target: number = (y * f.width + x) * 3;
                const base: number = x * spp;
                if (f.photometric === 2) {
                    rgb[Math.floor(target)] = this._scale(samples[Math.floor(base)], bps, maxValue);
                    rgb[target + 1] = this._scale(samples[base + 1], bps, maxValue);
                    rgb[target + 2] = this._scale(samples[base + 2], bps, maxValue);
                } else if (f.photometric === 3) {
                    const value: number = samples[Math.floor(base)];
                    const size: number = 1 << bps;
                    rgb[Math.floor(target)] = f.colorMap[Math.floor(value)] >> 8;
                    rgb[target + 1] = f.colorMap[size + value] >> 8;
                    rgb[target + 2] = f.colorMap[2 * size + value] >> 8;
                } else {
                    let gray: number = this._scale(samples[Math.floor(base)], bps, maxValue);
                    if (f.photometric === 0) {
                        gray = 255 - gray;
                    }
                    rgb[Math.floor(target)] = gray;
                    rgb[target + 1] = gray;
                    rgb[target + 2] = gray;
                }
                if (alpha) {
                    alpha[y * f.width + x] = this._scale(samples[base + colorSamples], bps, maxValue);
                }
            }
        }
        return this._buildRasterStream(rgb, alpha);
    }
    private _scale(value: number, bps: number, maxValue: number): number {
        return bps >= 8 ? value : Math.round(value * 255 / maxValue);
    }
    private _unpackRow(data: Uint8Array, start: number, samples: Uint8Array, bps: number): void {
        if (bps === 8) {
            samples.set(data.subarray(start, start + samples.length));
        } else if (bps === 16) {
            const high: number = this._littleEndian ? 1 : 0;
            for (let i: number = 0; i < samples.length; i++) {
                samples[Math.floor(i)] = data[start + i * 2 + high];
            }
        } else {
            const mask: number = (1 << bps) - 1;
            for (let i: number = 0; i < samples.length; i++) {
                const bit: number = i * bps;
                samples[Math.floor(i)] = (data[start + (bit >> 3)] >> (8 - bps - (bit & 7))) & mask;
            }
        }
    }
}
