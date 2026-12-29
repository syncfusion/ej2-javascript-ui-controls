/**
 * Preparing an image file for insertion (plan tasks 6.2 and 6.7): large photos are downscaled and EXIF orientation is
 * baked into the pixels, so a phone photo is safe to put on a slide and shows the way up it was taken.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * Decoding uses the browser (`createImageBitmap` and a canvas that only processes pixels; slide content is never drawn
 * on a canvas). Nothing here keeps an object URL, and bitmaps are closed as soon as they are encoded.
 */

import { readImageInfo, PictureImageInfo } from '@syncfusion/ej2-pptx';

/** Longest edge a picture keeps, in pixels. Larger images are scaled down. @private */
export const MAX_IMAGE_EDGE_PX: number = 2048;

/** Largest file accepted, in bytes. @private */
export const MAX_IMAGE_FILE_BYTES: number = 30 * 1024 * 1024;

/**
 * An image ready for the library: bytes as base64 plus its displayed pixel size.
 *
 * @private
 */
export interface PreparedImage {
    /** Image octets as base64 (PNG, JPEG or GIF). */
    readonly data: string;
    /** Displayed width in pixels (EXIF orientation applied). */
    readonly widthPx: number;
    /** Displayed height in pixels. */
    readonly heightPx: number;
    /** True when the file was decoded and re-encoded (downscaled, rotated or converted). */
    readonly reencoded: boolean;
}

/**
 * Base64 of bytes, in chunks so large images do not overflow the call stack.
 *
 * @param {Uint8Array} bytes - Bytes
 * @returns {string} Base64
 * @private
 */
export function bytesToBase64(bytes: Uint8Array): string {
    let binary: string = '';
    const chunk: number = 0x8000;
    for (let i: number = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode.apply(null, Array.prototype.slice.call(bytes, i, i + chunk) as number[]);
    }
    return btoa(binary);
}

/**
 * Whether the bytes can go into the package as they are: PNG, JPEG or GIF, not too large, no orientation to apply.
 *
 * @param {PictureImageInfo | undefined} info - Header information
 * @returns {boolean} True for a pass-through
 * @private
 */
export function canPassThrough(info: PictureImageInfo | undefined): boolean {
    return !!info && info.exifOrientation === 1 &&
        info.orientedPixelWidth <= MAX_IMAGE_EDGE_PX && info.orientedPixelHeight <= MAX_IMAGE_EDGE_PX;
}

/**
 * Scale factor that brings the longest edge to the limit (1 when already small enough).
 *
 * @param {number} width - Width in pixels
 * @param {number} height - Height in pixels
 * @returns {number} Factor between 0 and 1
 * @private
 */
export function downscaleFactor(width: number, height: number): number {
    const longest: number = Math.max(width, height);
    return longest > MAX_IMAGE_EDGE_PX ? MAX_IMAGE_EDGE_PX / longest : 1;
}

/**
 * Prepares an image file.
 *
 * @param {Blob} file - Image file (PNG, JPEG, GIF, or anything the browser decodes)
 * @returns {Promise.<PreparedImage>} The prepared image
 * @private
 */
function readBlob(blob: Blob): Promise<ArrayBuffer> {
    const source: { arrayBuffer?: () => Promise<ArrayBuffer> } = blob as { arrayBuffer?: () => Promise<ArrayBuffer> };
    if (typeof source.arrayBuffer === 'function') {
        return source.arrayBuffer();
    }
    return new Promise<ArrayBuffer>((resolve: (value: ArrayBuffer) => void, reject: (reason: Error) => void): void => {
        const reader: FileReader = new FileReader();
        reader.onload = (): void => resolve(reader.result as ArrayBuffer);
        reader.onerror = (): void => reject(new Error('The image could not be read.'));
        reader.readAsArrayBuffer(blob);
    });
}

/** Decodes an image honouring its EXIF orientation (the option is missing from the pinned DOM typings). */
function decodeBitmap(file: Blob): Promise<ImageBitmap> {
    const create: (image: Blob, options: { imageOrientation: string }) => Promise<ImageBitmap> =
        createImageBitmap as unknown as (image: Blob, options: { imageOrientation: string }) => Promise<ImageBitmap>;
    return create(file, { imageOrientation: 'from-image' });
}

/**
 * Decodes, downscales and re-encodes an image file for insertion on a slide.
 *
 * @param {Blob} file - Image file
 * @returns {Promise.<PreparedImage>} The prepared image
 * @private
 */
export async function prepareImage(file: Blob): Promise<PreparedImage> {
    if (file.size > MAX_IMAGE_FILE_BYTES) {
        throw new Error('The image is larger than ' + Math.round(MAX_IMAGE_FILE_BYTES / 1048576) + ' MB.');
    }
    const bytes: Uint8Array = new Uint8Array(await readBlob(file));
    const info: PictureImageInfo | undefined = readImageInfo(bytes);
    if (info && canPassThrough(info)) {
        return { data: bytesToBase64(bytes), widthPx: info.orientedPixelWidth, heightPx: info.orientedPixelHeight, reencoded: false };
    }
    if (typeof createImageBitmap !== 'function') {
        if (info) {
            // No decoder to fix the file: keep it as it is (the size still fits the slide).
            return { data: bytesToBase64(bytes), widthPx: info.orientedPixelWidth, heightPx: info.orientedPixelHeight, reencoded: false };
        }
        throw new Error('This browser cannot read that image type.');
    }
    const bitmap: ImageBitmap = await decodeBitmap(file);
    try {
        const factor: number = downscaleFactor(bitmap.width, bitmap.height);
        const width: number = Math.max(1, Math.round(bitmap.width * factor));
        const height: number = Math.max(1, Math.round(bitmap.height * factor));
        const canvas: HTMLCanvasElement = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context: CanvasRenderingContext2D | null = canvas.getContext('2d');
        if (!context) {
            throw new Error('The image could not be processed.');
        }
        context.drawImage(bitmap, 0, 0, width, height);
        // JPEG stays JPEG (photos); everything else, including transparent PNG, becomes PNG.
        const jpeg: boolean = !!info && info.format === 'jpeg';
        const blob: Blob = await new Promise<Blob>((resolve: (value: Blob) => void, reject: (reason: Error) => void): void => {
            canvas.toBlob((result: Blob | null): void => result ? resolve(result) : reject(new Error('The image could not be encoded.')),
                          jpeg ? 'image/jpeg' : 'image/png', 0.92);
        });
        canvas.width = 0;
        canvas.height = 0;
        return { data: bytesToBase64(new Uint8Array(await readBlob(blob))), widthPx: width, heightPx: height, reencoded: true };
    } finally {
        bitmap.close();
    }
}

/**
 * Size of a picture on a slide, in points.
 *
 * @private
 */
export interface PictureSize {
    /** Width. */
    readonly width: number;
    /** Height. */
    readonly height: number;
}

/**
 * Size of a picture placed on a slide: its natural size at 96 dpi, scaled down to fit inside 80 % of the slide.
 *
 * @param {number} widthPx - Image width in pixels
 * @param {number} heightPx - Image height in pixels
 * @param {number} slideWidthPt - Slide width in points
 * @param {number} slideHeightPt - Slide height in points
 * @returns {PictureSize} Size in points
 * @private
 */
export function pictureSizeOnSlide(widthPx: number, heightPx: number, slideWidthPt: number, slideHeightPt: number): PictureSize {
    const naturalW: number = widthPx * 0.75;
    const naturalH: number = heightPx * 0.75;
    const scale: number = Math.min(1, (slideWidthPt * 0.8) / naturalW, (slideHeightPt * 0.8) / naturalH);
    return { width: naturalW * scale, height: naturalH * scale };
}
