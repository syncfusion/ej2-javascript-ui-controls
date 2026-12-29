/**
 * Header-only image facts for PNG / JPEG / GIF payloads: natural pixel size and JPEG EXIF orientation.
 *
 * @remarks
 * No codec decode and no network access: only the signature, the PNG `IHDR`, the GIF logical screen descriptor, the JPEG
 * `SOFn` segment and the EXIF `Orientation` tag (TIFF tag 0x0112) are read, with every offset bounds-checked.
 * Orientation values follow EXIF / TIFF 6.0: 1 normal, 2 mirrored, 3 rotated 180, 4 mirrored vertically, 5 transposed,
 * 6 needs 90 degrees clockwise, 7 transverse, 8 needs 270 degrees clockwise.
 *
 * @packageDocumentation
 */
import { IMAGE_GIF_CONTENT_TYPE, IMAGE_JPEG_CONTENT_TYPE, IMAGE_PNG_CONTENT_TYPE } from '../package/constants';
import { arrayAt } from '../util/es5-compat';

/**
 * Natural size and orientation of an image payload.
 *
 * @public
 */
export interface PictureImageInfo {
    /** Image container format. */
    readonly format: 'png' | 'jpeg' | 'gif';
    /** MIME type matching `format`. */
    readonly contentType: string;
    /** Stored width in pixels (before applying EXIF orientation). */
    readonly pixelWidth: number;
    /** Stored height in pixels (before applying EXIF orientation). */
    readonly pixelHeight: number;
    /**
     * EXIF orientation 1..8 for JPEG; `1` when the JPEG has no orientation tag and for PNG / GIF.
     * Values 5..8 mean the displayed image has width and height swapped relative to the stored pixels.
     */
    readonly exifOrientation: number;
    /** True only when a JPEG carried an explicit orientation tag. */
    readonly hasExifOrientation: boolean;
    /** Width in pixels after applying orientation (swapped with height for orientations 5..8). */
    readonly orientedPixelWidth: number;
    /** Height in pixels after applying orientation. */
    readonly orientedPixelHeight: number;
}

/**
 * Reads natural pixel size and EXIF orientation from PNG / JPEG / GIF bytes.
 *
 * @public
 * @param {Uint8Array} data - Image octets.
 * @returns {PictureImageInfo | undefined} Info, or `undefined` for other formats or truncated / malformed headers.
 */
export function readImageInfo(data: Uint8Array): PictureImageInfo | undefined {
    if (data.byteLength >= 24 && byte(data, 0) === 0x89 && byte(data, 1) === 0x50 && byte(data, 2) === 0x4e && byte(data, 3) === 0x47) {
        const w: number = u32be(data, 16);
        const h: number = u32be(data, 20);
        return make('png', IMAGE_PNG_CONTENT_TYPE, w, h, undefined);
    }
    if (data.byteLength >= 10 && byte(data, 0) === 0x47 && byte(data, 1) === 0x49 && byte(data, 2) === 0x46 && byte(data, 3) === 0x38) {
        return make('gif', IMAGE_GIF_CONTENT_TYPE, u16le(data, 6), u16le(data, 8), undefined);
    }
    if (data.byteLength >= 4 && byte(data, 0) === 0xff && byte(data, 1) === 0xd8 && byte(data, 2) === 0xff) {
        return readJpeg(data);
    }
    return undefined;
}

/**
 * @param {Uint8Array} data - Bytes.
 * @param {number} i - Offset.
 * @returns {number} Byte value, or -1 when out of range.
 */
function byte(data: Uint8Array, i: number): number {
    const v: number | undefined = arrayAt(data, i);
    return v === undefined ? -1 : v;
}

/**
 * @param {Uint8Array} d - Bytes.
 * @param {number} i - Offset.
 * @returns {number} Big-endian uint16.
 */
function u16be(d: Uint8Array, i: number): number {
    return byte(d, i) * 256 + byte(d, i + 1);
}

/**
 * @param {Uint8Array} d - Bytes.
 * @param {number} i - Offset.
 * @returns {number} Little-endian uint16.
 */
function u16le(d: Uint8Array, i: number): number {
    return byte(d, i) + byte(d, i + 1) * 256;
}

/**
 * @param {Uint8Array} d - Bytes.
 * @param {number} i - Offset.
 * @returns {number} Big-endian uint32.
 */
function u32be(d: Uint8Array, i: number): number {
    return byte(d, i) * 16777216 + byte(d, i + 1) * 65536 + byte(d, i + 2) * 256 + byte(d, i + 3);
}

/**
 * @param {'png' | 'jpeg' | 'gif'} format - Format.
 * @param {string} contentType - MIME.
 * @param {number} w - Width.
 * @param {number} h - Height.
 * @param {number | undefined} orientation - EXIF orientation when present.
 * @returns {PictureImageInfo | undefined} Info, or undefined for non-positive sizes.
 */
function make(format: 'png' | 'jpeg' | 'gif', contentType: string, w: number, h: number, orientation: number | undefined): PictureImageInfo | undefined {
    if (!(w > 0) || !(h > 0)) {
        return undefined;
    }
    const o: number = orientation === undefined ? 1 : orientation;
    const swap: boolean = o >= 5;
    return { format, contentType, pixelWidth: w, pixelHeight: h, exifOrientation: o, hasExifOrientation: orientation !== undefined,
        orientedPixelWidth: swap ? h : w, orientedPixelHeight: swap ? w : h };
}

/**
 * @param {Uint8Array} data - JPEG bytes (signature already checked).
 * @returns {PictureImageInfo | undefined} Info or undefined.
 */
function readJpeg(data: Uint8Array): PictureImageInfo | undefined {
    let pos: number = 2;
    let orientation: number | undefined;
    let width: number = 0;
    let height: number = 0;
    while (pos + 4 <= data.byteLength) {
        if (byte(data, pos) !== 0xff) {
            pos += 1;
            continue;
        }
        const marker: number = byte(data, pos + 1);
        if (marker === 0xff) {
            pos += 1;
            continue;
        }
        if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
            pos += 2;
            continue;
        }
        if (marker === 0xd9 || marker === 0xda) {
            break;
        }
        const length: number = u16be(data, pos + 2);
        if (length < 2) {
            return undefined;
        }
        if (marker === 0xe1 && orientation === undefined) {
            orientation = readExifOrientation(data, pos + 4, pos + 2 + length);
        }
        const isSof: boolean = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
        if (isSof) {
            height = u16be(data, pos + 5);
            width = u16be(data, pos + 7);
            break;
        }
        pos += 2 + length;
    }
    return make('jpeg', IMAGE_JPEG_CONTENT_TYPE, width, height, orientation);
}

/**
 * @param {Uint8Array} d - JPEG bytes.
 * @param {number} start - First payload byte of the APP1 segment.
 * @param {number} end - End (exclusive) of the segment.
 * @returns {number | undefined} Orientation 1..8, or undefined.
 */
function readExifOrientation(d: Uint8Array, start: number, end: number): number | undefined {
    if (end > d.byteLength || byte(d, start) !== 0x45 || byte(d, start + 1) !== 0x78 || byte(d, start + 2) !== 0x69 ||
        byte(d, start + 3) !== 0x66 || byte(d, start + 4) !== 0 || byte(d, start + 5) !== 0) {
        return undefined;
    }
    const tiff: number = start + 6;
    const little: boolean = byte(d, tiff) === 0x49 && byte(d, tiff + 1) === 0x49;
    const big: boolean = byte(d, tiff) === 0x4d && byte(d, tiff + 1) === 0x4d;
    if (!little && !big) {
        return undefined;
    }
    const r16: (i: number) => number = (i: number): number => little ? u16le(d, i) : u16be(d, i);
    const r32: (i: number) => number = (i: number): number => little ? u16le(d, i) + u16le(d, i + 2) * 65536 : u32be(d, i);
    const ifd: number = tiff + r32(tiff + 4);
    if (ifd + 2 > end) {
        return undefined;
    }
    const count: number = r16(ifd);
    for (let i: number = 0; i < count; i += 1) {
        const entry: number = ifd + 2 + i * 12;
        if (entry + 12 > end) {
            return undefined;
        }
        if (r16(entry) === 0x0112) {
            const value: number = r16(entry + 8);
            return value >= 1 && value <= 8 ? value : undefined;
        }
    }
    return undefined;
}
