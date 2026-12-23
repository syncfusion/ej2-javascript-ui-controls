import { PdfBitmap } from './pdf-bitmap';
import { _TiffDecoder } from './tiff-image';
/**
 * The 'PdfTiffImage' class represents a TIFF image, supporting multi-frame TIFF images
 * and active frame selection.
 *
 * ```typescript
 * // Create a new PDF document
 * let document: PdfDocument = new PdfDocument();
 * // Load a multi-frame TIFF image
 * let tiffImage: PdfTiffImage = new PdfTiffImage(tiffBytes);
 * // Get the total number of frames
 * let totalFrames: number = tiffImage.frameCount;
 * // Draw all TIFF frames on separate pages
 * for (let i: number = 0; i < totalFrames; i++) {
 *     tiffImage.activeFrameIndex = i;
 *     document.addPage().graphics.drawImage(
 *         tiffImage,
 *         {x: 10, y: 10, width: 200, height: 200}
 *     );
 * }
 * // Save and destroy the document
 * document.save('output.pdf');
 * document.destroy();
 * ```
 */
export class PdfTiffImage extends PdfBitmap {
    /**
     * Initializes a new instance of the \PdfTiffImage\ class using TIFF byte data.
     *
     * @param {Uint8Array} data TIFF image data as a byte array.
     * ```typescript
     * // Create a new PDF document
     * let document: PdfDocument = new PdfDocument();
     * // Load a TIFF image from byte data
     * let tiffImage: PdfTiffImage = new PdfTiffImage(tiffBytes);
     * // Draw the active TIFF frame
     * document.addPage().graphics.drawImage(
     *     tiffImage,
     *     {x: 10, y: 10, width: 200, height: 200}
     * );
     * // Save and destroy the document
     * document.save('output.pdf');
     * document.destroy();
     * ```
     */
    public constructor(data: Uint8Array)
    /**
     * Initializes a new instance of the \PdfTiffImage\ class using a Base64 TIFF string.
     *
     * @param {string} data TIFF image data as a Base64 string.
     * ```typescript
     * // Create a new PDF document
     * let document: PdfDocument = new PdfDocument();
     * // Load a TIFF image from Base64 data
     * let tiffImage: PdfTiffImage = new PdfTiffImage(tiffBase64);
     * // Draw the active TIFF frame
     * document.addPage().graphics.drawImage(
     *     tiffImage,
     *     {x: 10, y: 10, width: 200, height: 200}
     * );
     * // Save and destroy the document
     * document.save('output.pdf');
     * document.destroy();
     * ```
     */
    public constructor(data: string)
    /**
     * Initializes a new instance of the \PdfTiffImage\ class using TIFF byte data
     * with the specified active frame.
     *
     * @param {Uint8Array} data TIFF image data as a byte array.
     * @param {number} activeFrameIndex Zero-based index of the frame to activate.
     * ```typescript
     * // Create a new PDF document
     * let document: PdfDocument = new PdfDocument();
     * // Load a multi-frame TIFF image from byte data
     * let tiffImage: PdfTiffImage = new PdfTiffImage(tiffBytes);
     * // Get the total number of frames
     * let totalFrames: number = tiffImage.frameCount;
     * // Draw all TIFF frames on separate pages
     * for (let i: number = 0; i < totalFrames; i++) {
     *     tiffImage.activeFrameIndex = i;
     *     document.addPage().graphics.drawImage(
     *         tiffImage,
     *         {x: 10, y: 10, width: 200, height: 200}
     *     );
     * }
     * // Save and destroy the document
     * document.save('output.pdf');
     * document.destroy();
     * ```
     */
    public constructor(data: Uint8Array, activeFrameIndex: number)
    /**
     * Initializes a new instance of the \PdfTiffImage\ class using a Base64 TIFF string
     * with the specified active frame.
     *
     * @param {string} data TIFF image data as a Base64 string.
     * @param {number} activeFrameIndex Zero-based index of the frame to activate.
     * ```typescript
     * // Create a new PDF document
     * let document: PdfDocument = new PdfDocument();
     * // Load a multi-frame TIFF image from Base64 data
     * let tiffImage: PdfTiffImage = new PdfTiffImage(tiffBase64);
     * // Get the total number of frames
     * let totalFrames: number = tiffImage.frameCount;
     * // Draw all TIFF frames on separate pages
     * for (let i: number = 0; i < totalFrames; i++) {
     *     tiffImage.activeFrameIndex = i;
     *     document.addPage().graphics.drawImage(
     *         tiffImage,
     *         {x: 10, y: 10, width: 200, height: 200}
     *     );
     * }
     * // Save and destroy the document
     * document.save('output.pdf');
     * document.destroy();
     * ```
     */
    public constructor(data: string, activeFrameIndex: number)
    public constructor(data: Uint8Array | string, activeFrameIndex: number = 0) {
        if (!Number.isInteger(activeFrameIndex) ||
            activeFrameIndex < 0) {
            throw new Error(
                `[IMAGE_INVALID_FRAME] Frame index ${activeFrameIndex} is invalid.`
            );
        }
        super(data as any, activeFrameIndex); // eslint-disable-line
        if (!(this._decoder instanceof _TiffDecoder)) {
            throw new Error(
                '[IMAGE_PARSE_FAILED] The provided image data is not a valid TIFF image.'
            );
        }
    }
    /**
     * Gets the zero-based index of the active frame.
     *
     * @returns {number} The active frame index.
     * ```typescript
     * let currentFrame: number = tiffImage.activeFrameIndex;
     * ```
     */
    get activeFrameIndex(): number {
        return (this._decoder as _TiffDecoder)._activeFrameIndex;
    }
    /**
     * Sets the active frame by its zero-based index.
     *
     * @param {number} value The zero-based index of the frame to activate.
     * ```typescript
     * tiffImage.activeFrameIndex = 1;
     * ```
     */
    set activeFrameIndex(value: number) {
        if (!Number.isInteger(value) || value < 0) {
            throw new Error(`[IMAGE_INVALID_FRAME] Frame index ${value} is invalid.`);
        }
        const decoder: _TiffDecoder = this._decoder as _TiffDecoder;
        if (value === decoder._activeFrameIndex) {
            return;
        }
        decoder._selectFrame(value);
        this.width = decoder._width;
        this.height = decoder._height;
        this._bitsPerComponent = decoder._bitsPerComponent;
        this._imageStream = undefined;
        this._maskStream = undefined;
        this._reference = undefined;
        this._maskReference = undefined;
        this._key = undefined;
        this._template = undefined;
    }
    /**
     * Gets the total number of frames in the TIFF image.
     *
     * @returns {number} The total frame count.
     * ```typescript
     * let count: number = tiffImage.frameCount;
     * ```
     */
    get frameCount(): number {
        return (this._decoder as _TiffDecoder)._frameCount;
    }
}
