/** Picture media byte/content-type helpers (no Shape/Picture dependency, avoids import cycles). */
import { _decode } from '../errors';
import { IMAGE_GIF_CONTENT_TYPE, IMAGE_JPEG_CONTENT_TYPE, IMAGE_PNG_CONTENT_TYPE } from '../package/constants';
import { PackagePart } from '../package/package-model';
import { InvalidPackageError, PackageLimitError } from '../security/errors';
import { SecurityLimits } from '../security/limits';
import { arrayIncludes, arrayAt } from '../util/es5-compat';
import { PictureMediaWriteAccess } from './media-access';
/**
 * Allowed image MIME types for {@link ShapeCollection.addPicture}.
 *
 * Citation: `docs/specs/012-pictures.md` content-type allowlist.
 */
export const PICTURE_INSERT_CONTENT_TYPES: ReadonlyArray<string> = Object.freeze([
    IMAGE_PNG_CONTENT_TYPE,
    IMAGE_JPEG_CONTENT_TYPE,
    IMAGE_GIF_CONTENT_TYPE
]);
/**
 * Image octets accepted by {@link ShapeCollection.addPicture} and
 * {@link Picture.replaceImageData}.
 *
 * @remarks
 * `string` is base64 of the image payload only (no data-URL prefix strip).
 * The library does not decode image codecs.
 */
export type PictureDataInput = Uint8Array | number[] | string;
/**
 * Whether `contentType` is on the picture insert allowlist (case-insensitive).
 *
 * @internal
 * @param {string} contentType - The contentType value.
 * @returns {boolean} The result.
 */
export function isAllowedPictureContentType(contentType: string): boolean {
    const normalized: string = normalizeContentType(contentType);
    return arrayIncludes(PICTURE_INSERT_CONTENT_TYPES as ReadonlyArray<string>, normalized);
}
/**
 * Normalizes a content-type string for allowlist comparison.
 *
 * @internal
 * @param {string} contentType - The contentType value.
 * @returns {string} The result.
 */
export function normalizePictureContentType(contentType: string): string {
    return normalizeContentType(contentType);
}
/**
 * File extension for an allowed picture content type.
 *
 * @internal
 * @param {string} contentType - The contentType value.
 * @returns {string} The result.
 */
export function extensionForPictureContentType(contentType: string): string {
    return extensionForContentType(contentType);
}
/**
 * Infers an allowed picture MIME type from image payload magic bytes.
 *
 * @remarks Recognizes PNG (`89 50 4E 47`), JPEG (`FF D8 FF`), and GIF87a/GIF89a only. Does not decode image codecs beyond the signature.
 * @throws {Error} When the signature is missing or unsupported.
 * @internal
 * @param {Uint8Array} data - The data value.
 * @param {string} partName - The partName value.
 * @returns {string} The result.
 */
export function detectPictureContentType(data: Uint8Array, partName?: string): string {
    const detected: string | undefined = tryDetectPictureContentType(data);
    if (detected === undefined) {
        throw new InvalidPackageError(`Unrecognized or unsupported image data; allowed signatures: PNG, JPEG,
            GIF (${PICTURE_INSERT_CONTENT_TYPES.join(', ')})`, {
            partName: partName !== undefined ? partName : ''
        });
    }
    return detected;
}
/**
 * Allocates the next free `/ppt/media/imageN.{ext}` part name.
 *
 * @internal
 * @param {PictureMediaWriteAccess} write - The write value.
 * @param {string} extension - The extension value.
 * @returns {string} The result.
 */
export function allocateNextMediaPartName(write: PictureMediaWriteAccess, extension: string): string {
    let n: number = 1;
    for (;;) {
        const name: string = `/ppt/media/image${String(n)}.${extension}`;
        if (write.getPart(name) === undefined) {
            return name;
        }
        n += 1;
        if (n > 1000000) {
            throw new InvalidPackageError('Cannot allocate media part name: exhausted search', {});
        }
    }
}
/**
 * Enforces package size/count limits before adding a new media part (+1 entry).
 *
 * @remarks Shared by insert and retarget. Does **not** enforce `shapesPerSlide` (retarget does not add a shape). Callers still enforce
 * `relationshipsPerPart` when appending a relationship.
 * @param {*} args - The args value.
 * @param {*} args.limits - Security limits.
 * @param {*} args.write - Package write access.
 * @param {string} args.slidePartName - Slide part name for errors.
 * @param {number} args.dataByteLength - Media byte length.
 * @internal
 * @returns {void} Nothing.
 */
export function enforcePictureMediaInsertLimits(args: {
    readonly limits: SecurityLimits;
    readonly write: PictureMediaWriteAccess;
    readonly slidePartName: string;
    readonly dataByteLength: number;
}): void {
    enforceInsertLimits(args);
}
/**
 * Copies image octets into a fresh {@link Uint8Array}.
 *
 * @remarks Base64 `string` is decoded via {@link _decode} first.
 * @internal
 * @param {PictureDataInput} data - The data value.
 * @returns {Uint8Array} The result.
 */
export function copyPictureBytes(data: PictureDataInput): Uint8Array {
    return copyBytes(data);
}
/**
 * PNG / JPEG / GIF signatures only (no codec decode).
 *
 * @param {Uint8Array} data - The data value.
 * @returns {string | undefined} The result.
 */
function tryDetectPictureContentType(data: Uint8Array): string | undefined {
    if (data.byteLength >= 8 &&
        data[0] === 0x89 &&
        data[1] === 0x50 &&
        data[2] === 0x4e &&
        data[3] === 0x47 &&
        data[4] === 0x0d &&
        data[5] === 0x0a &&
        data[6] === 0x1a &&
        data[7] === 0x0a) {
        return IMAGE_PNG_CONTENT_TYPE;
    }
    // JPEG SOI + marker start (JFIF/Exif/raw).
    if (data.byteLength >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
        return IMAGE_JPEG_CONTENT_TYPE;
    }
    // GIF87a / GIF89a
    if (data.byteLength >= 6 &&
        data[0] === 0x47 &&
        data[1] === 0x49 &&
        data[2] === 0x46 &&
        data[3] === 0x38 &&
        (data[4] === 0x37 || data[4] === 0x39) &&
        data[5] === 0x61) {
        return IMAGE_GIF_CONTENT_TYPE;
    }
    return undefined;
}
/**
 *
 * @param {string} contentType - The contentType value.
 * @returns {string} The result.
 */
function normalizeContentType(contentType: string): string {
    return contentType.trim().toLowerCase();
}
/**
 *
 * @param {string} contentType - The contentType value.
 * @returns {string} The result.
 */
function extensionForContentType(contentType: string): string {
    switch (normalizeContentType(contentType)) {
    case IMAGE_PNG_CONTENT_TYPE:
        return 'png';
    case IMAGE_JPEG_CONTENT_TYPE:
        return 'jpeg';
    case IMAGE_GIF_CONTENT_TYPE:
        return 'gif';
    default:
        throw new InvalidPackageError(`No extension mapping for content type "${contentType}"`, {});
    }
}
/**
 * @param {*} args - The args value.
 * @param {*} args.limits - Security limits.
 * @param {*} args.write - Package write access.
 * @param {string} args.slidePartName - Slide part name for errors.
 * @param {number} args.dataByteLength - Media byte length.
 * @returns {void} Nothing.
 */
function enforceInsertLimits(args: {
    readonly limits: SecurityLimits;
    readonly write: PictureMediaWriteAccess;
    readonly slidePartName: string;
    readonly dataByteLength: number;
}): void {
    const { limits, write, slidePartName, dataByteLength } = args;
    if (dataByteLength > limits.singlePartUncompressedBytes) {
        throw new PackageLimitError('singlePartUncompressedBytes', {
            partName: slidePartName,
            actual: dataByteLength
        });
    }
    const nextEntryCount: number = write.partCount() + 1;
    if (nextEntryCount > limits.entryCount) {
        throw new PackageLimitError('entryCount', {
            partName: slidePartName,
            actual: nextEntryCount
        });
    }
    let totalUncompressed: number = dataByteLength;
    let totalEmbeddedMedia: number = dataByteLength;
    const parts: Array<{ name: string; contentType: string; data: Uint8Array }> = Array.from(write.iterateParts());
    for (let i: number = 0; i < parts.length; i++) {
        const part: PackagePart = arrayAt(parts, i);
        totalUncompressed += part.data.byteLength;
        if (isEmbeddedMediaPart(part)) {
            totalEmbeddedMedia += part.data.byteLength;
        }

    }
    if (totalUncompressed > limits.totalUncompressedBytes) {
        throw new PackageLimitError('totalUncompressedBytes', {
            partName: slidePartName,
            actual: totalUncompressed
        });
    }
    if (totalEmbeddedMedia > limits.totalEmbeddedMediaBytes) {
        throw new PackageLimitError('totalEmbeddedMediaBytes', {
            partName: slidePartName,
            actual: totalEmbeddedMedia
        });
    }
}
/**
 * Media parts counted toward `totalEmbeddedMediaBytes` on insert.
 *
 * @remarks Includes `image/*` content types and any part under `/ppt/media/`.
 * @param {PackagePart} part - The part value.
 * @returns {boolean} The result.
 */
function isEmbeddedMediaPart(part: PackagePart): boolean {
    if (part.name.startsWith('/ppt/media/')) {
        return true;
    }
    return part.contentType.toLowerCase().startsWith('image/');
}
/**
 *
 * @param {PictureDataInput} data - The data value.
 * @returns {Uint8Array} The result.
 */
function copyBytes(data: PictureDataInput): Uint8Array {
    if (typeof data === 'string') {
        const decoded: Uint8Array | Array<number> = _decode(data, false);
        return decoded instanceof Uint8Array ? decoded.slice() : new Uint8Array(decoded);
    }
    return data instanceof Uint8Array ? data.slice() : Uint8Array.from(data);
}
