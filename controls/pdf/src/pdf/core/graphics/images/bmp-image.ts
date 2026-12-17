import { _RasterImageDecoder } from './raster-image-decoder';
import { _DibInfo, _DibPixels, _decodeDib, _parseDibHeader } from './image-utility';
import { _PdfStream } from './../../base-stream';
import { _ImageFormat } from './../../enumerator';
/**
 * BMP decoder
 *
 * @private
 */
export class _BmpDecoder extends _RasterImageDecoder {
    private _info: _DibInfo;
    private _pixelOffset: number;
    /**
     * Initializes a new instance of the `_BmpDecoder` class.
     *
     * @private
     * @param {Uint8Array} stream The BMP bytes.
     */
    constructor(stream: Uint8Array) {
        super();
        this._stream = stream;
        this._format = _ImageFormat.bmp;
        this._initialize();
    }
    /**
     * Parses the headers.
     *
     * @private
     * @returns {void}
     */
    _initialize(): void {
        this._readHeader();
    }
    /**
     * Reads the file and info headers.
     *
     * @private
     * @returns {void}
     */
    _readHeader(): void {
        const data: Uint8Array = this._stream;
        if (!data || data.length < 14 || data[0] !== 66 || data[1] !== 77) {
            throw this._createError('IMAGE_PARSE_FAILED', 'BMP file header is missing or invalid.');
        }
        try {
            this._info = _parseDibHeader(data, 14);
        } catch (e) {
            const error: Error = e as Error;
            throw this._createError(error.message.substring(1, error.message.indexOf(']')), error.message.substring(error.message.indexOf(']') + 2), e);
        }
        this._pixelOffset = new DataView(data.buffer, data.byteOffset, data.byteLength).getUint32(10, true);
        this._width = this._info.width;
        this._height = this._info.height;
        this._bitsPerComponent = 8;
    }
    /**
     * Decodes the pixels and builds the image XObject.
     *
     * @private
     * @returns {_PdfStream} The image stream.
     */
    _getImageDictionary(): _PdfStream {
        if (this._imageStream) {
            return this._imageStream;
        }
        let pixels: _DibPixels;
        try {
            pixels = _decodeDib(this._stream, this._info, this._pixelOffset);
        } catch (e) {
            throw this._createError('IMAGE_DECODE_FAILED', 'BMP pixel data could not be decoded.', e as Error);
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
