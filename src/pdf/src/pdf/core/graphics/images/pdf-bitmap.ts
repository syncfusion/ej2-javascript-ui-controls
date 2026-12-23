import { _ImageDecoder } from './../../graphics/images/image-decoder';
import { PdfImage } from './pdf-image';
import { _PdfStream } from './../../base-stream';
import { _PdfDictionary, _PdfName } from './../../pdf-primitives';
import { _decode, _getDecoder } from './../../utils';
import { _PdfColorSpace } from './../../enumerator';
import { _PngDecoder } from './png-decoder';
import { _MetafileDecoder } from './metafile-decoder';
import { _renderMetafile } from './metafile-renderer';
import { PdfTemplate } from './../pdf-template';
/**
 * The 'PdfBitmap' contains methods and properties to handle the Bitmap images.
 * ```typescript
 * // Load an existing PDF document
 * let document: PdfDocument = new PdfDocument(data, password);
 * // Access first page
 * let page: PdfPage = document.getPage(0);
 * // Gets the graphics of the PDF page
 * let graphics: PdfGraphics = page.graphics;
 * // Create new image object by using JPEG image data as Base64 string format
 * let image: PdfImage = new PdfBitmap('/9j/4AAQSkZJRgABAQEAkACQAAD/4....QB//Z');
 * //Draw the image.
 * graphics.drawImage(image, {x: 10, y: 20, width: 400, height: 400});
 * // Save the document
 * document.save('output.pdf');
 * // Destroy the document
 * document.destroy();
 * ```
 */
export class PdfBitmap extends PdfImage {
    _template: PdfTemplate;
    /**
     * Indicates whether the image is currently valid/usable.
     *
     * @private
     */
    _imageStatus: boolean = true;
    /**
     * Internal code indicating detected image type.
     *
     * @private
     */
    _checkImageType: number;
    /**
     * Decoder instance used to parse this bitmap image.
     *
     * @private
     */
    _decoder: _ImageDecoder;
    /**
     * Create an instance for `PdfBitmap` class.
     *
     * @param {string} encodedString Image as Base64 string.
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Access first page
     * let page: PdfPage = document.getPage(0);
     * // Gets the graphics of the PDF page
     * let graphics: PdfGraphics = page.graphics;
     * // Create new image object by using JPEG image data as Base64 string format
     * let image: PdfImage = new PdfBitmap('/9j/4AAQSkZJRgABAQEAkACQAAD/4....QB//Z');
     * //Draw the image.
     * graphics.drawImage(image, {x: 10, y: 20, width: 400, height: 400});
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     */
    public constructor(encodedString: string)
    /**
     * Create an instance for `PdfBitmap` class.
     *
     * @param {Uint8Array} imageData Image data as byte array.
     * ```typescript
     * // Load an existing PDF document
     * let document: PdfDocument = new PdfDocument(data, password);
     * // Access first page
     * let page: PdfPage = document.getPage(0);
     * // Gets the graphics of the PDF page
     * let graphics: PdfGraphics = page.graphics;
     * // Create new image object by using JPEG image data as array of bytes
     * let image: PdfImage = new PdfBitmap(array);
     * //Draw the image.
     * graphics.drawImage(image, {x: 10, y: 20, width: 400, height: 400});
     * // Save the document
     * document.save('output.pdf');
     * // Destroy the document
     * document.destroy();
     * ```
     */
    public constructor(imageData: Uint8Array)
    /**
     * Create an instance for `PdfBitmap` class from multi-frame image data.
     *
     * @param {Uint8Array} imageData Image data as byte array.
     * @param {number} frameIndex Zero based frame to load. Only TIFF data has more than one frame; frame 0 is the default.
     * ```typescript
     * // Create a new document
     * let document: PdfDocument = new PdfDocument();
     * // Load the second frame of a multi-frame TIFF
     * let image: PdfImage = new PdfBitmap(tiffBytes, 1);
     * // Draw the image
     * document.addPage().graphics.drawImage(image, {x: 10, y: 20, width: 400, height: 400});
     * // Save and destroy the document
     * document.save('output.pdf');
     * document.destroy();
     * ```
     */
    public constructor(imageData: Uint8Array, frameIndex: number)
    /**
     * Create an instance for `PdfBitmap` class from multi-frame Base64 image data.
     *
     * @param {string} encodedString Image data as a Base64 string.
     * @param {number} frameIndex Zero based frame to load. Only TIFF data has more than one frame; frame 0 is the default.
     * ```typescript
     * // Create a new document
     * let document: PdfDocument = new PdfDocument();
     * // Load the second frame of a multi-frame TIFF from Base64 data
     * let image: PdfImage = new PdfBitmap(tiffBase64, 1);
     * // Draw the image
     * document.addPage().graphics.drawImage(image, {x: 10, y: 20, width: 400, height: 400});
     * // Save and destroy the document
     * document.save('output.pdf');
     * document.destroy();
     * ```
     */
    public constructor(encodedString: string, frameIndex: number)
    public constructor(encodedString: string | Uint8Array, frameIndex?: number) {
        super();
        if (typeof frameIndex !== 'undefined') {
            this._initializeAsync(encodedString as any, frameIndex); // eslint-disable-line
        } else {
            this._initializeAsync(encodedString as any); // eslint-disable-line
        }
    }
    /**
     * Initializes the bitmap by decoding the input Base64 string or byte array,
     * selecting the appropriate image decoder, and caching the image dimensions
     * and bits-per-component from the decoder.
     *
     * @private
     * @param {string | Uint8Array} encodedString The image content as a Base64 string or a byte array.
     * @param {number} frameIndex Zero based frame index (TIFF only).
     * @returns {void}
     */
    _initializeAsync(encodedString: string, frameIndex?: number): void
    _initializeAsync(encodedString: Uint8Array, frameIndex?: number): void
    _initializeAsync(encodedString: string | Uint8Array, frameIndex?: number): void {
        let byteArray: Uint8Array = new Uint8Array(encodedString.length);
        if (encodedString !== null && typeof encodedString !== 'undefined' && typeof encodedString === 'string') {
            byteArray = _decode(encodedString, false) as Uint8Array;
        } else if (encodedString instanceof Uint8Array) {
            byteArray = encodedString;
        }
        if (typeof frameIndex !== 'undefined') {
            this._decoder = _getDecoder(byteArray, frameIndex);
        } else {
            this._decoder = _getDecoder(byteArray);
        }
        this.height = this._decoder._height;
        this.width = this._decoder._width;
        this._bitsPerComponent = this._decoder._bitsPerComponent;
    }
    /**
     * Gets the vector template of a metafile (WMF) image, or `undefined` for raster images.
     *
     * @private
     * @returns {PdfTemplate} The Form XObject template that holds the converted drawing.
     */
    _getTemplate(): PdfTemplate {
        if (!(this._decoder instanceof _MetafileDecoder)) {
            return undefined;
        }
        if (!this._template) {
            this._template = _renderMetafile(this._decoder);
        }
        return this._template;
    }
    /**
     * Finalizes the image for embedding by creating the PDF image stream via the decoder,
     * applying any PNG-specific mask stream, and normalizing the color space in the
     * image dictionary.
     *
     * @private
     * @returns {void}
     */
    _save(): void {
        this._imageStatus = true;
        this._imageStream = this._decoder._getImageDictionary();
        if (this._decoder && !(this._decoder instanceof _PngDecoder)) {
            this._maskStream = this._decoder._maskStream;
        }
        if (this._decoder && this._decoder instanceof _PngDecoder) {
            const decoder: _PngDecoder = this._decoder as _PngDecoder;
            this._maskStream = decoder._maskStream;
            if (decoder._isDecode) {
                if (decoder._colorSpace) {
                    this._setColorSpace();
                }
            } else {
                this._setColorSpace();
            }
        } else {
            this._setColorSpace();
        }
    }
    /**
     * Sets the PDF image dictionary's `ColorSpace` and `Decode` entries based on the
     * decoders detected color model (RGB/Gray/CMYK) or indexed palette (for PNG).
     *
     * @private
     * @returns {void}
     */
    _setColorSpace(): void {
        const stream: _PdfStream = this._imageStream;
        const dictionary: _PdfDictionary = stream.dictionary;
        const color: _PdfName = dictionary.get('ColorSpace');
        let colorSpace: _PdfColorSpace;
        if (color.name === 'DeviceCMYK') {
            colorSpace = _PdfColorSpace.cmyk;
        } else if (color.name === 'DeviceGray') {
            colorSpace = _PdfColorSpace.grayScale;
        }
        if (this._decoder instanceof _PngDecoder) {
            const cs: any[] = (this._decoder as _PngDecoder)._colorSpace;// eslint-disable-line
            if (typeof cs !== 'undefined' && cs !== null) {
                colorSpace = _PdfColorSpace.indexed;
            }
        }
        switch (colorSpace) {
        case _PdfColorSpace.cmyk:
            dictionary.update('Decode', [1.0, 0.0, 1.0, 0.0, 1.0, 0.0, 1.0, 0.0]);
            dictionary.update('ColorSpace', _PdfName.get('DeviceCMYK'));
            break;
        case _PdfColorSpace.grayScale:
            dictionary.update('Decode', [0.0, 1.0]);
            dictionary.update('ColorSpace', _PdfName.get('DeviceGray'));
            break;
        case _PdfColorSpace.rgb:
            dictionary.update('Decode', [0.0, 1.0, 0.0, 1.0, 0.0, 1.0]);
            dictionary.update('ColorSpace', _PdfName.get('DeviceRGB'));
            break;
        case _PdfColorSpace.indexed:
            dictionary.update('ColorSpace', (this._decoder as _PngDecoder)._colorSpace);
            break;
        default:
            break;
        }
    }
}
