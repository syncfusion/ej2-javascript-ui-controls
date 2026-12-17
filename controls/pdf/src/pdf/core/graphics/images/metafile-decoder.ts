import { _ImageDecoder } from './image-decoder';
import { _PdfStream } from './../../base-stream';
/**
 * A neutral, format independent drawing operation produced by the WMF parser.
 *
 * `v` carries numeric operands in logical units, `s` carries text.
 *
 * @private
 */
export interface _MetaOp {
    type: string;
    v: number[];
    s?: string;
}
/**
 * Base class of the vector (metafile) decoders. Records are parsed into `_ops`; no raster stream exists.
 *
 * @private
 */
export abstract class _MetafileDecoder extends _ImageDecoder {
    /**
     * Parsed drawing operations.
     *
     * @private
     */
    _ops: _MetaOp[] = [];
    /**
     * Initial logical window origin and extent: [x, y, width, height].
     *
     * @private
     */
    _window: number[] = [0, 0, 0, 0];
    /**
     * Output width in PDF points.
     *
     * @private
     */
    _outputWidth: number = 0;
    /**
     * Output height in PDF points.
     *
     * @private
     */
    _outputHeight: number = 0;
    /**
     * Metafiles are vector data and have no raster image stream.
     *
     * @private
     * @returns {_PdfStream} Never returns.
     */
    _getImageDictionary(): _PdfStream {
        throw this._createError('IMAGE_UNSUPPORTED_FORMAT', 'Metafile images are drawn as vector content and have no raster stream.');
    }
    /**
     * Initializes the decoder.
     *
     * @private
     * @returns {void}
     */
    _initialize(): void {
        this._readHeader();
    }
    /**
     * Validates the size values read from a header and publishes the image dimensions.
     *
     * @private
     * @param {number} width Width in points.
     * @param {number} height Height in points.
     * @returns {void}
     */
    _setOutputSize(width: number, height: number): void {
        if (!isFinite(width) || !isFinite(height) || width <= 0 || height <= 0 || width > 100000 || height > 100000) {
            throw this._createError('IMAGE_PARSE_FAILED', 'Metafile has an invalid size.');
        }
        this._outputWidth = width;
        this._outputHeight = height;
        this._width = Math.max(1, Math.round(width));
        this._height = Math.max(1, Math.round(height));
    }
    /**
     * Adds a drawing operation.
     *
     * @private
     * @param {string} type Operation type.
     * @param {number[]} v Numeric operands.
     * @param {string} s Optional text operand.
     * @returns {void}
     */
    _addOp(type: string, v: number[], s?: string): void {
        this._ops.push({ type, v, s });
    }
}
