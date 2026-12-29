import { _ImageDecoder } from './image-decoder';
import { _PdfStream } from './../../base-stream';
import { _PdfDictionary, _PdfName } from './../../pdf-primitives';
/**
 * Base class for decoders that produce 8-bit RGB pixels with optional alpha.
 * It lives apart from `_ImageDecoder` so that the base class keeps no runtime imports.
 *
 * @private
 */
export abstract class _RasterImageDecoder extends _ImageDecoder {
    /**
     * Builds the image XObject stream (and optional soft mask) from 8-bit RGB pixels.
     * The raw samples are Flate compressed by the writer.
     *
     * @private
     * @param {Uint8Array} rgb Interleaved RGB samples, three bytes per pixel.
     * @param {Uint8Array} alpha Optional one byte per pixel alpha samples.
     * @returns {_PdfStream} The image stream.
     */
    _buildRasterStream(rgb: Uint8Array, alpha?: Uint8Array): _PdfStream {
        this._imageStream = this._createImageXObject(rgb, 'DeviceRGB');
        if (alpha) {
            let hasTransparency: boolean = false;
            for (let i: number = 0; i < alpha.length; i++) {
                if (alpha[Math.floor(i)] !== 255) {
                    hasTransparency = true;
                    break;
                }
            }
            if (hasTransparency) {
                this._maskStream = this._createImageXObject(alpha, 'DeviceGray');
            }
        }
        return this._imageStream;
    }
    _createImageXObject(bytes: Uint8Array, colorSpace: string): _PdfStream {
        const stream: _PdfStream = new _PdfStream(bytes, new _PdfDictionary());
        stream.isImageStream = true;
        stream._isCompress = true;
        const dictionary: _PdfDictionary = new _PdfDictionary();
        dictionary.set('Type', new _PdfName('XObject'));
        dictionary.set('Subtype', new _PdfName('Image'));
        dictionary.set('Width', this._width);
        dictionary.set('Height', this._height);
        dictionary.set('BitsPerComponent', 8);
        dictionary.set('ColorSpace', _PdfName.get(colorSpace));
        stream.dictionary = dictionary;
        stream.end = bytes.length;
        dictionary._updated = true;
        return stream;
    }
}
