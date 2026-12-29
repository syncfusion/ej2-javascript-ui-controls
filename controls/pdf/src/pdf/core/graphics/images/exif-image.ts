import { _ImageDecoder } from './image-decoder';
import { _PdfStream } from './../../base-stream';
import { _PdfDictionary, _PdfName } from './../../pdf-primitives';
import { _ImageFormat } from './../../enumerator';
import { _getOrientationMatrix, _readExifOrientation } from './image-utility';
/**
 * JPEG decoder for images whose EXIF orientation is not the default.
 * The DCT data is passed through unchanged; the orientation is applied when the image is drawn and the
 * reported dimensions are the upright (displayed) dimensions.
 *
 * @private
 */
export class _ExifDecoder extends _ImageDecoder {
    /**
     * The EXIF orientation.
     *
     * @private
     */
    _orientation: number;
    private _storedWidth: number;
    private _storedHeight: number;
    /**
     * Initializes a new instance of the `_ExifDecoder` class.
     *
     * @private
     * @param {Uint8Array} stream The JPEG bytes.
     */
    constructor(stream: Uint8Array) {
        super();
        this._stream = stream;
        this._initialize();
    }
    /**
     * Gets the raw image data buffer read from the source stream.
     *
     * @private
     * @returns {ArrayBuffer} The image data as a contiguous buffer.
     */
    get _imageDataAsNumberArray(): Uint8Array {
        return this._imageData;
    }
    /**
     * Initializes decoder state for the EXIF JPEG stream.
     *
     * @private
     * @returns {void}
     */
    _initialize(): void {
        this._format = _ImageFormat.exif;
        this._readHeader();
        this._reset();
        this._imageData = new Uint8Array(this._stream.byteLength);
        this._read(this._imageData, 0, this._imageData.byteLength);
        this._orientation = _readExifOrientation(this._stream);
        if (this._orientation === 0) {
            throw this._createError('IMAGE_PARSE_FAILED', 'JPEG has no EXIF orientation.');
        }
        this._storedWidth = this._width;
        this._storedHeight = this._height;
        if (this._orientation >= 5) {
            this._width = this._storedHeight;
            this._height = this._storedWidth;
        }
    }
    /**
     * Parses the JPEG header to determine image dimensions and component count.
     *
     * @private
     * @returns {void}
     */
    _readHeader(): void {
        this._reset();
        const imgData: Uint8Array = new Uint8Array(this._stream.byteLength);
        this._read(imgData, 0, imgData.byteLength);
        let i: number = 4;
        let length: number = this._getBuffer(i) * 256 + this._getBuffer(i + 1);
        let isLengthExceed: boolean = false;
        while (i < imgData.byteLength) {
            i += length;
            if (i < imgData.byteLength) {
                if (this._getBuffer(i + 1) === 192) {
                    this._height = this._getBuffer(i + 5) * 256 + this._getBuffer(i + 6);
                    this._width = this._getBuffer(i + 7) * 256 + this._getBuffer(i + 8);
                    this._noOfComponents = this._getBuffer(i + 9);
                    if (this._width !== 0 && this._height !== 0) {
                        return;
                    }
                } else {
                    i += 2;
                    length = this._getBuffer(i) * 256 + this._getBuffer(i + 1);
                }
            } else {
                isLengthExceed = true;
                break;
            }
        }
        if (isLengthExceed) {
            this._reset();
            this._seek(2);
            this._readExceededJpegImage();
        }
    }
    /**
     * Builds the PDF image XObject stream with `DCTDecode`.
     *
     * @private
     * @returns {_PdfStream} The populated PDF image stream.
     */
    _getImageDictionary(): _PdfStream {
        if (this._imageStream && this._imageStream.length > 0) {
            return this._imageStream;
        }
        const data: any = []; // eslint-disable-line
        this._imageStream = new _PdfStream(data, new _PdfDictionary());
        this._imageStream.isImageStream = true;
        const entryLength: number = this._imageDataAsNumberArray.byteLength;
        this._imageStream.bytes = new Uint8Array(entryLength);
        const chunkSize: number = 1024;
        for (let offset: number = 0; offset < entryLength; offset += chunkSize) {
            const length: number = Math.min(chunkSize, entryLength - offset);
            for (let i: number = 0; i < length; i++) {
                this._imageStream.bytes[offset + i] = this._getBuffer(offset + i);
            }
        }
        this._imageStream._isCompress = false;
        const dictionary: _PdfDictionary = new _PdfDictionary();
        dictionary.set('Type', new _PdfName('XObject'));
        dictionary.set('Subtype', new _PdfName('Image'));
        dictionary.set('Width', this._storedWidth);
        dictionary.set('Height', this._storedHeight);
        dictionary.set('BitsPerComponent', this._bitsPerComponent);
        dictionary.set('Filter', new _PdfName('DCTDecode'));
        dictionary.set('ColorSpace', new _PdfName(this._getColorSpace()));
        dictionary.set('DecodeParms', this._getDecodeParams());
        this._imageStream.dictionary = dictionary;
        this._imageStream.end = this._imageStream.bytes.length;
        this._imageStream.dictionary._updated = true;
        return this._imageStream;
    }
    /**
     * Resolves the PDF color space name.
     *
     * @private
     * @returns {string} The color space name.
     */
    _getColorSpace(): string {
        if (this._noOfComponents === 1) {
            return 'DeviceGray';
        } else if (this._noOfComponents === 4) {
            return 'DeviceCMYK';
        }
        return 'DeviceRGB';
    }
    /**
     * Produces a DecodeParms dictionary.
     *
     * @private
     * @returns {_PdfDictionary} The dictionary.
     */
    _getDecodeParams(): _PdfDictionary {
        const decodeParams: _PdfDictionary = new _PdfDictionary();
        decodeParams.set('Columns', this._storedWidth);
        decodeParams.set('BlackIs1', true);
        decodeParams.set('K', -1);
        decodeParams.set('Predictor', 15);
        decodeParams.set('BitsPerComponent', this._bitsPerComponent);
        return decodeParams;
    }
    /**
     * Skips over a JPEG segment by reading its 2 byte length and advancing the cursor.
     *
     * @private
     * @returns {void}
     */
    _skipStream(): void {
        const length: number = this._getBuffer(this._position) << 8 | this._getBuffer(this._position + 1);
        this._seek(2);
        if (length < 2) {
            throw new Error('Error decoding JPEG image');
        } else if (length > 0) {
            this._seek(length - 2);
        }
    }
    /**
     * Scans the JPEG stream by markers to locate a Start of Frame (SOF) segment.
     *
     * @private
     * @returns {void}
     */
    _readExceededJpegImage(): void {
        let isContinueReading: boolean = true;
        while (isContinueReading) {
            const marker: number = this._getMarker();
            switch (marker) {
            case 0x00C0:
            case 0x00C1:
            case 0x00C2:
            case 0x00C3:
            case 0x00C5:
            case 0x00C6:
            case 0x00C7:
            case 0x00C9:
            case 0x00CA:
            case 0x00CB:
            case 0x00CD:
            case 0x00CE:
            case 0x00CF:
                this._seek(3);
                this._height = this._getBuffer(this._position) << 8 | this._getBuffer(this._position + 1);
                this._seek(2);
                this._width = this._getBuffer(this._position) << 8 | this._getBuffer(this._position + 1);
                this._seek(2);
                this._noOfComponents = this._getBuffer(this._position);
                this._seek(1);
                isContinueReading = false;
                break;
            default:
                this._skipStream();
                break;
            }
        }
    }
    /**
     * Reads the next JPEG marker, skipping fill bytes.
     *
     * @private
     * @returns {number} The 16 bit marker value.
     */
    _getMarker(): number {
        let skippedByte: number = 0;
        let marker: number = this._readByte();
        while (marker !== 255) {
            skippedByte++;
            marker = this._readByte();
        }
        do {
            marker = this._readByte();
        } while (marker === 255);
        if (skippedByte !== 0) {
            throw new Error('Error decoding JPEG image');
        }
        return this._toUnsigned16(marker);
    }
    /**
     * Computes the orientation transformation matrix for drawing.
     *
     * @private
     * @param {number} width Drawn box width.
     * @param {number} height Drawn box height.
     * @param {number} x Horizontal origin.
     * @param {number} y Vertical origin.
     * @returns {number[]} Orientation transformation matrix elements.
     */
    _getDrawMatrix(
        width: number,
        height: number,
        x: number,
        y: number
    ): number[] {
        return _getOrientationMatrix(this._orientation, width, height, x, y);
    }
}
