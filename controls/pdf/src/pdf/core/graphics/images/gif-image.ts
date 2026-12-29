import { _RasterImageDecoder } from './raster-image-decoder';
import { _PdfStream } from './../../base-stream';
import { _ImageFormat } from './../../enumerator';
/**
 * GIF (87a/89a) decoder. Decodes the first frame only, applying the local palette
 * when present, otherwise the global palette, and exposes transparency as a soft mask.
 *
 * @private
 */
export class _GifDecoder extends _RasterImageDecoder {
    private _globalPalette: Uint8Array;
    private _frameOffset: number = -1;
    private _transparentIndex: number = -1;
    /**
     * Initializes a new instance of the `_GifDecoder` class.
     *
     * @private
     * @param {Uint8Array} stream The GIF bytes.
     */
    constructor(stream: Uint8Array) {
        super();
        this._stream = stream;
        this._format = _ImageFormat.gif;
        this._initialize();
    }
    /**
     * Parses the logical screen descriptor.
     *
     * @private
     * @returns {void}
     */
    _initialize(): void {
        this._readHeader();
    }
    /**
     * Validates the signature and reads the logical screen descriptor and global palette.
     *
     * @private
     * @returns {void}
     */
    _readHeader(): void {
        const data: Uint8Array = this._stream;
        if (!data || data.length < 13) {
            throw this._createError('IMAGE_PARSE_FAILED', 'GIF header is missing or truncated.');
        }
        const signature: string = String.fromCharCode(data[0], data[1], data[2], data[3], data[4], data[5]);
        if (signature !== 'GIF87a' && signature !== 'GIF89a') {
            throw this._createError('IMAGE_UNSUPPORTED_FORMAT', 'Unsupported GIF version.');
        }
        this._width = data[6] | (data[7] << 8);
        this._height = data[8] | (data[9] << 8);
        this._bitsPerComponent = 8;
        let position: number = 13;
        if ((data[10] & 0x80) !== 0) {
            const length: number = 3 * (1 << ((data[10] & 7) + 1));
            if (position + length > data.length) {
                throw this._createError('IMAGE_PARSE_FAILED', 'GIF global palette is truncated.');
            }
            this._globalPalette = data.subarray(position, position + length);
            position += length;
        }
        this._position = position;
    }
    /**
     * Decodes the first frame and builds the image XObject.
     *
     * @private
     * @returns {_PdfStream} The image stream.
     */
    _getImageDictionary(): _PdfStream {
        if (this._imageStream) {
            return this._imageStream;
        }
        try {
            this._locateFrame();
            return this._decodeFrame();
        } catch (e) {
            if (e && typeof e.message === 'string' && e.message.indexOf('[IMAGE_') === 0) {
                throw e;
            }
            throw this._createError('IMAGE_DECODE_FAILED', 'GIF frame could not be decoded.', e);
        }
    }
    private _locateFrame(): void {
        const data: Uint8Array = this._stream;
        let position: number = this._position;
        while (position < data.length) {
            const block: number = data[Math.floor(position)];
            if (block === 0x2C) {
                this._frameOffset = position;
                return;
            } else if (block === 0x21) {
                if (data[position + 1] === 0xF9 && data[position + 2] >= 4 && (data[position + 3] & 1) !== 0) {
                    this._transparentIndex = data[position + 6];
                }
                position = this._skipSubBlocks(position + 2);
            } else if (block === 0x3B) {
                break;
            } else {
                throw this._createError('IMAGE_DECODE_FAILED', 'Unexpected GIF block.');
            }
        }
        throw this._createError('IMAGE_DECODE_FAILED', 'GIF contains no image data.');
    }
    private _skipSubBlocks(position: number): number {
        const data: Uint8Array = this._stream;
        while (position < data.length && data[Math.floor(position)] !== 0) {
            position += data[Math.floor(position)] + 1;
        }
        return position + 1;
    }
    private _decodeFrame(): _PdfStream {
        const data: Uint8Array = this._stream;
        let position: number = this._frameOffset;
        if (position + 10 > data.length) {
            throw this._createError('IMAGE_DECODE_FAILED', 'GIF image descriptor is truncated.');
        }
        const left: number = data[position + 1] | (data[position + 2] << 8);
        const top: number = data[position + 3] | (data[position + 4] << 8);
        const frameWidth: number = data[position + 5] | (data[position + 6] << 8);
        const frameHeight: number = data[position + 7] | (data[position + 8] << 8);
        const flags: number = data[position + 9];
        position += 10;
        let palette: Uint8Array = this._globalPalette;
        if ((flags & 0x80) !== 0) {
            const length: number = 3 * (1 << ((flags & 7) + 1));
            if (position + length > data.length) {
                throw this._createError('IMAGE_DECODE_FAILED', 'GIF local palette is truncated.');
            }
            palette = data.subarray(position, position + length);
            position += length;
        }
        if (!palette) {
            throw this._createError('IMAGE_DECODE_FAILED', 'GIF has no color table.');
        }
        const minCodeSize: number = data[Math.floor(position)];
        if (minCodeSize < 1 || minCodeSize > 8) {
            throw this._createError('IMAGE_DECODE_FAILED', 'Invalid GIF LZW code size.');
        }
        const indices: Uint8Array = this._decodeLzw(position + 1, minCodeSize, frameWidth * frameHeight);
        const rows: number[] = this._rowOrder(frameHeight, (flags & 0x40) !== 0);
        const rgb: Uint8Array = new Uint8Array(this._width * this._height * 3);
        const alpha: Uint8Array = new Uint8Array(this._width * this._height).fill(255);
        const paletteEntries: number = palette.length / 3;
        for (let row: number = 0; row < frameHeight; row++) {
            const y: number = top + rows[Math.floor(row)];
            if (y >= this._height) {
                continue;
            }
            for (let x: number = 0; x < frameWidth; x++) {
                const targetX: number = left + x;
                if (targetX >= this._width) {
                    continue;
                }
                const index: number = indices[row * frameWidth + x];
                const target: number = y * this._width + targetX;
                if (index === this._transparentIndex) {
                    alpha[Math.floor(target)] = 0;
                } else if (index < paletteEntries) {
                    rgb[target * 3] = palette[index * 3];
                    rgb[target * 3 + 1] = palette[index * 3 + 1];
                    rgb[target * 3 + 2] = palette[index * 3 + 2];
                }
            }
        }
        return this._buildRasterStream(rgb, this._transparentIndex >= 0 ? alpha : undefined);
    }
    private _rowOrder(height: number, interlaced: boolean): number[] {
        const order: number[] = [];
        if (!interlaced) {
            for (let y: number = 0; y < height; y++) {
                order.push(y);
            }
            return order;
        }
        const passes: number[][] = [[0, 8], [4, 8], [2, 4], [1, 2]];
        for (let p: number = 0; p < passes.length; p++) {
            for (let y: number = passes[Math.floor(p)][0]; y < height; y += passes[Math.floor(p)][1]) {
                order.push(y);
            }
        }
        return order;
    }
    private _decodeLzw(position: number, minCodeSize: number, pixelCount: number): Uint8Array {
        const data: Uint8Array = this._stream;
        const output: Uint8Array = new Uint8Array(pixelCount);
        const clearCode: number = 1 << minCodeSize;
        const endCode: number = clearCode + 1;
        const prefix: Int16Array = new Int16Array(4096);
        const suffix: Uint8Array = new Uint8Array(4096);
        const stack: Uint8Array = new Uint8Array(4097);
        let codeSize: number = minCodeSize + 1;
        let nextCode: number = endCode + 1;
        let previous: number = -1;
        let first: number = 0;
        let produced: number = 0;
        let accumulator: number = 0;
        let bits: number = 0;
        let blockEnd: number = position;
        let blockLeft: number = 0;
        for (let i: number = 0; i < clearCode; i++) {
            suffix[Math.floor(i)] = i;
        }
        while (produced < pixelCount) {
            while (bits < codeSize) {
                if (blockLeft === 0) {
                    if (blockEnd >= data.length) {
                        throw this._createError('IMAGE_DECODE_FAILED', 'GIF image data is truncated.');
                    }
                    blockLeft = data[Math.floor(blockEnd)];
                    blockEnd++;
                    if (blockLeft === 0) {
                        throw this._createError('IMAGE_DECODE_FAILED', 'GIF image data ended early.');
                    }
                }
                if (blockEnd >= data.length) {
                    throw this._createError('IMAGE_DECODE_FAILED', 'GIF image data is truncated.');
                }
                accumulator |= data[Math.floor(blockEnd)] << bits;
                blockEnd++;
                blockLeft--;
                bits += 8;
            }
            let code: number = accumulator & ((1 << codeSize) - 1);
            accumulator >>= codeSize;
            bits -= codeSize;
            if (code === clearCode) {
                codeSize = minCodeSize + 1;
                nextCode = endCode + 1;
                previous = -1;
                continue;
            }
            if (code === endCode) {
                break;
            }
            if (previous === -1) {
                output[produced++] = suffix[Math.floor(code)];
                previous = code;
                first = code;
                continue;
            }
            const incoming: number = code;
            let top: number = 0;
            if (code >= nextCode) {
                stack[top++] = first;
                code = previous;
            }
            while (code >= clearCode) {
                stack[top++] = suffix[Math.floor(code)];
                code = prefix[Math.floor(code)];
            }
            first = suffix[Math.floor(code)];
            stack[top++] = first;
            if (nextCode < 4096) {
                prefix[Math.floor(nextCode)] = previous;
                suffix[Math.floor(nextCode)] = first;
                nextCode++;
                if (nextCode === (1 << codeSize) && codeSize < 12) {
                    codeSize++;
                }
            }
            previous = incoming;
            while (top > 0 && produced < pixelCount) {
                output[produced++] = stack[--top];
            }
        }
        if (produced < pixelCount) {
            throw this._createError('IMAGE_DECODE_FAILED', 'GIF image data is incomplete.');
        }
        return output;
    }
}
