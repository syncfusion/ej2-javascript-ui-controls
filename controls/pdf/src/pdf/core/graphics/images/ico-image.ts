import { _RasterImageDecoder } from './raster-image-decoder';
import { _PngDecoder } from './png-decoder';
import { _DibInfo, _DibPixels, _decodeDib, _dibPixelOffset, _parseDibHeader } from './image-utility';
import { _PdfStream } from './../../base-stream';
import { _ImageFormat } from './../../enumerator';
/**
 * ICO decoder. Reads the icon directory, selects the highest quality entry
 * (largest area, then highest bit depth) and decodes it as a PNG or a DIB.
 *
 * @private
 */
export class _IcoDecoder extends _RasterImageDecoder {
    /**
     * Number of entries in the icon directory.
     *
     * @private
     */
    _entryCount: number = 0;
    private readonly _pngSignature: number[] = [137, 80, 78, 71];
    private _entryOffset: number;
    private _entrySize: number;
    private _png: _PngDecoder;
    private _info: _DibInfo;
    /**
     * Initializes a new instance of the `_IcoDecoder` class.
     *
     * @private
     * @param {Uint8Array} stream The ICO bytes.
     */
    constructor(stream: Uint8Array) {
        super();
        this._stream = stream;
        this._format = _ImageFormat.icon;
        this._initialize();
    }
    /**
     * Parses the directory and the header of the selected entry.
     *
     * @private
     * @returns {void}
     */
    _initialize(): void {
        this._readHeader();
    }
    /**
     * Reads the icon directory and selects the best entry.
     *
     * @private
     * @returns {void}
     */
    _readHeader(): void {
        const data: Uint8Array = this._stream;
        if (!data || data.length < 6) {
            throw this._createError('IMAGE_PARSE_FAILED', 'ICO header is missing or truncated.');
        }
        const view: DataView = new DataView(data.buffer, data.byteOffset, data.byteLength);
        if (view.getUint16(0, true) !== 0) {
            throw this._createError('IMAGE_PARSE_FAILED', 'ICO reserved field is invalid.');
        }
        if (view.getUint16(2, true) !== 1) {
            throw this._createError('IMAGE_UNSUPPORTED_FORMAT', 'Only icon resources (type 1) are supported.');
        }
        this._entryCount = view.getUint16(4, true);
        if (this._entryCount === 0) {
            throw this._createError('IMAGE_PARSE_FAILED', 'ICO contains no entries.');
        }
        if (data.length < 6 + this._entryCount * 16) {
            throw this._createError('IMAGE_PARSE_FAILED', 'ICO directory is truncated.');
        }
        let bestArea: number = -1;
        let bestDepth: number = -1;
        for (let i: number = 0; i < this._entryCount; i++) {
            const at: number = 6 + i * 16;
            const size: number = view.getUint32(at + 8, true);
            const offset: number = view.getUint32(at + 12, true);
            if (size === 0 || offset < 6 + this._entryCount * 16 || offset + size > data.length) {
                throw this._createError('IMAGE_PARSE_FAILED', `ICO entry ${i} lies outside the file.`);
            }
            const width: number = view.getUint8(at) === 0 ? 256 : view.getUint8(at);
            const height: number = view.getUint8(at + 1) === 0 ? 256 : view.getUint8(at + 1);
            const depth: number = view.getUint16(at + 6, true);
            const area: number = width * height;
            if (area > bestArea || (area === bestArea && depth > bestDepth)) {
                bestArea = area;
                bestDepth = depth;
                this._entryOffset = offset;
                this._entrySize = size;
            }
        }
        this._readEntryHeader();
    }
    private _readEntryHeader(): void {
        const data: Uint8Array = this._stream;
        const start: number = this._entryOffset;
        let isPng: boolean = data.length - start >= 4;
        for (let i: number = 0; isPng && i < this._pngSignature.length; i++) {
            isPng = data[Math.floor(start + i)] === this._pngSignature[Math.floor(i)];
        }
        this._bitsPerComponent = 8;
        try {
            if (isPng) {
                this._png = new _PngDecoder(data.slice(start, start + this._entrySize));
                this._width = this._png._width;
                this._height = this._png._height;
            } else {
                this._info = _parseDibHeader(data, start, true);
                this._width = this._info.width;
                this._height = this._info.height;
            }
        } catch (e) {
            throw this._createError('IMAGE_PARSE_FAILED', 'ICO entry could not be parsed.', e as Error);
        }
    }
    /**
     * Decodes the selected entry and builds the image XObject.
     *
     * @private
     * @returns {_PdfStream} The image stream.
     */
    _getImageDictionary(): _PdfStream {
        if (this._imageStream) {
            return this._imageStream;
        }
        if (this._png) {
            try {
                this._imageStream = this._png._getImageDictionary();
            } catch (e) {
                throw this._createError('IMAGE_DECODE_FAILED', 'ICO PNG entry could not be decoded.', e as Error);
            }
            this._maskStream = this._png._maskStream;
            return this._imageStream;
        }
        let pixels: _DibPixels;
        try {
            pixels = _decodeDib(this._stream, this._info, _dibPixelOffset(this._info), true);
        } catch (e) {
            throw this._createError('IMAGE_DECODE_FAILED', 'ICO bitmap entry could not be decoded.', e as Error);
        }
        let transparent: boolean = false;
        for (let i: number = 0; i < pixels.alpha.length; i++) {
            if (pixels.alpha[Math.floor(i)] !== 255) {
                transparent = true;
                break;
            }
        }
        return this._buildRasterStream(pixels.rgb, transparent ? pixels.alpha : undefined);
    }
}
