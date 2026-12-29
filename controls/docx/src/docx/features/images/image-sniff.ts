/**
 * PNG media type (ECMA-376-1 §15.2.14).
 *
 * @public
 */
export const PNG_CONTENT_TYPE: string = 'image/png';
/**
 * JPEG media type (ECMA-376-1 §15.2.14).
 *
 * @public
 */
export const JPEG_CONTENT_TYPE: string = 'image/jpeg';
/**
 * Media type of an image part: `image/png`, `image/jpeg`, `image/gif`, `image/bmp`, `image/tiff`, `image/x-icon`,
 * `image/x-wmf` or `image/x-emf`. SVG is authored with {@link Paragraph.appendImage}(svgData, fallbackImageBytes) and its
 * fallback raster image, never as a plain image type.
 *
 * @public
 */
export type ImageType = string;
function readUint32Be(bytes: Uint8Array, offset: number): number {
    let ts330: any; let ts331: any; let ts332: any;
    // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the buffer or table length; not a user-controlled property name
    return (((bytes[offset] != null ? bytes[offset] : 0) << 24) |
        ((((ts330 = bytes[offset + 1]), ts330 != null ? ts330 : 0)) << 16) |
        ((((ts331 = bytes[offset + 2]), ts331 != null ? ts331 : 0)) << 8) |
        (((ts332 = bytes[offset + 3]), ts332 != null ? ts332 : 0))) >>> 0;
}
/**
 * Pixel dimensions when sniffable from PNG or JPEG bytes.
 *
 * @param {Uint8Array} bytes - The bytes.
 * @returns {Object} The result.
 * @private
 */
export function sniffImagePixelDimensions(bytes: Uint8Array): {
    width: number;
    height: number;
} | undefined {
    let ts333: any; let ts334: any; let ts335: any; let ts336: any; let ts337: any; let ts338: any;
    if (bytes.length >= 24 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47) {
        return { width: readUint32Be(bytes, 16), height: readUint32Be(bytes, 20) };
    }
    if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
        let offset: number = 2;
        while (offset + 9 < bytes.length) {
            // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the buffer or table length; not a user-controlled property name
            if (bytes[offset] !== 0xff) {
                break;
            }
            const marker: number = bytes[offset + 1];
            if (marker === undefined) {
                break;
            }
            if (marker === 0xd9 || marker === 0xda) {
                break;
            }
            const segmentLength: number =
                (((ts333 = bytes[offset + 2]), ts333 != null ? ts333 : 0) << 8) | ((ts334 = bytes[offset + 3]), ts334 != null ? ts334 : 0);
            if (segmentLength < 2) {
                break;
            }
            if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
                const height: number =
                    (((ts335 = bytes[offset + 5]), ts335 != null ? ts335 : 0) << 8) |
                    ((ts336 = bytes[offset + 6]), ts336 != null ? ts336 : 0);
                const width: number =
                    (((ts337 = bytes[offset + 7]), ts337 != null ? ts337 : 0) << 8) |
                    ((ts338 = bytes[offset + 8]), ts338 != null ? ts338 : 0);
                if (width > 0 && height > 0) {
                    return { width, height };
                }
                return undefined;
            }
            offset += 2 + segmentLength;
        }
    }
    return undefined;
}
/**
 * Sniff PNG/JPEG content type from magic bytes.
 *
 * @param {Uint8Array} bytes - The bytes.
 * @returns {ImageType | undefined} The result.
 * @private
 */
export function sniffImageContentType(bytes: Uint8Array): ImageType | undefined {
    if (bytes.length >= 8 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47) {
        return PNG_CONTENT_TYPE;
    }
    if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
        return JPEG_CONTENT_TYPE;
    }
    return undefined;
}
/**
 * Specifies the image format (mirrors the .NET `ImageFormat` enumeration).
 *
 * @private
 */
export enum ImageFormat {
    Unknown = 0,
    Bmp = 1,
    Emf = 2,
    Gif = 3,
    Jpeg = 4,
    Png = 5,
    Wmf = 6,
    Icon = 7,
    Tiff = 8,
    Exif = 9,
    MemoryBmp = 10
}
/**
 * SVG media type registered by the .NET content type serializer.
 *
 * @private
 */
export const SVG_CONTENT_TYPE: string = 'image/svg+xml';
/**
 * Relationship extension URI of the `asvg:svgBlip` extension.
 *
 * @private
 */
export const SVG_BLIP_EXTENSION_URI: string = '{96DAC541-7B7A-43D3-8B79-37D633B846F1}';
/**
 * Namespace of the `asvg:svgBlip` element.
 *
 * @private
 */
export const SVG_NAMESPACE: string = 'http://schemas.microsoft.com/office/drawing/2016/SVG/main';
function startsWith(bytes: Uint8Array, signature: number[], offset: number = 0): boolean {
    if (bytes.length < offset + signature.length) {
        return false;
    }
    for (let i: number = 0; i < signature.length; i++) {
        // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the buffer or table length; not a user-controlled property name
        if (bytes[offset + i] !== signature[i]) {
            return false;
        }
    }
    return true;
}
/**
 * @param {Uint8Array} bytes - The bytes.
 * @returns {ImageFormat} The detected format; {@link ImageFormat.Unknown} when not recognised.
 * @private
 * Detects the raster/metafile format of the image bytes from the magic numbers.
 */
export function sniffImageFormat(bytes: Uint8Array): ImageFormat {
    if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47])) {
        return ImageFormat.Png;
    }
    if (startsWith(bytes, [0xff, 0xd8, 0xff])) {
        return ImageFormat.Jpeg;
    }
    if (startsWith(bytes, [0x47, 0x49, 0x46, 0x38])) {
        return ImageFormat.Gif;
    }
    if (startsWith(bytes, [0x42, 0x4d])) {
        return ImageFormat.Bmp;
    }
    if (startsWith(bytes, [0x49, 0x49, 0x2a, 0x00]) || startsWith(bytes, [0x4d, 0x4d, 0x00, 0x2a])) {
        return ImageFormat.Tiff;
    }
    if (startsWith(bytes, [0x00, 0x00, 0x01, 0x00])) {
        return ImageFormat.Icon;
    }
    // EMR_HEADER record (type 1) with the " EMF" signature at offset 40.
    if (startsWith(bytes, [0x01, 0x00, 0x00, 0x00]) && startsWith(bytes, [0x20, 0x45, 0x4d, 0x46], 40)) {
        return ImageFormat.Emf;
    }
    // Placeable WMF key, or a standard METAHEADER (memory/disk type, header size 9 words).
    if (startsWith(bytes, [0xd7, 0xcd, 0xc6, 0x9a]) ||
        startsWith(bytes, [0x01, 0x00, 0x09, 0x00]) || startsWith(bytes, [0x02, 0x00, 0x09, 0x00])) {
        return ImageFormat.Wmf;
    }
    return ImageFormat.Unknown;
}
/**
 * @param {ImageFormat} format - The image format.
 * @returns {string | undefined} The media type; undefined for unknown formats.
 * @private
 * Media types registered as Default content types by the .NET content type serializer.
 */
export function contentTypeForImageFormat(format: ImageFormat): string | undefined {
    switch (format) {
    case ImageFormat.Png: return 'image/png';
    case ImageFormat.Jpeg:
    case ImageFormat.Exif: return 'image/jpeg';
    case ImageFormat.Gif: return 'image/gif';
    case ImageFormat.Bmp:
    case ImageFormat.MemoryBmp: return 'image/bmp';
    case ImageFormat.Emf: return 'image/x-emf';
    case ImageFormat.Wmf: return 'image/x-wmf';
    case ImageFormat.Icon: return 'image/x-icon';
    case ImageFormat.Tiff: return 'image/tiff';
    default: return undefined;
    }
}
/**
 * @param {ImageFormat} format - The image format.
 * @returns {string} The part extension without the dot.
 * @private
 * Part extension per the .NET `GetFileExtension`; unknown formats fall back to jpeg.
 */
export function extensionForImageFormat(format: ImageFormat): string {
    switch (format) {
    case ImageFormat.Bmp:
    case ImageFormat.MemoryBmp: return 'bmp';
    case ImageFormat.Emf: return 'emf';
    case ImageFormat.Exif: return 'exif';
    case ImageFormat.Gif: return 'gif';
    case ImageFormat.Icon: return 'ico';
    case ImageFormat.Png: return 'png';
    case ImageFormat.Tiff: return 'tif';
    case ImageFormat.Wmf: return 'wmf';
    default: return 'jpeg';
    }
}
/**
 * @param {string} contentType - The media type.
 * @returns {string | undefined} The part extension without the dot.
 * @private
 * Part extension for a media type registered by the .NET content type serializer.
 */
export function extensionForMediaType(contentType: string): string | undefined {
    switch (contentType) {
    case 'image/png': return 'png';
    case 'image/jpeg': return 'jpeg';
    case 'image/gif': return 'gif';
    case 'image/bmp': return 'bmp';
    case 'image/x-emf': return 'emf';
    case 'image/x-wmf': return 'wmf';
    case 'image/x-icon': return 'ico';
    case 'image/tiff': return 'tif';
    case SVG_CONTENT_TYPE: return 'svg';
    default: return undefined;
    }
}
/**
 * Whether the bytes are an SVG document (an XML document whose root element is `svg`); never throws.
 *
 * @param {Uint8Array} bytes - The bytes.
 * @returns {boolean} True for SVG data.
 * @private
 */
export function isSvgImageBytes(bytes: Uint8Array): boolean {
    if (bytes === null || bytes === undefined || bytes.length < 4) {
        return false;
    }
    try {
        evaluateSvgImageBytes(bytes);
        return true;
    } catch (e) {
        return false;
    }
}
/**
 * @param {Uint8Array} svgData - The SVG bytes.
 * @returns {void} Nothing is returned.
 * @private
 * Validates SVG bytes like the .NET `EvaluateSVGImageBytes`: not null and the root element is `svg`.
 */
export function evaluateSvgImageBytes(svgData: Uint8Array): void {
    if (svgData === null || svgData === undefined) {
        throw new TypeError('svgData should not be null');
    }
    let text: string = new TextDecoder('utf-8').decode(svgData);
    if (text.charCodeAt(0) === 0xfeff) {
        text = text.slice(1);
    }
    // Skip the XML declaration, comments, processing instructions and DOCTYPE before the root.
    let position: number = 0;
    for (;;) {
        while (position < text.length && /\s/.test(text.charAt(position))) {
            position++;
        }
        let terminator: string = '';
        if (text.startsWith('<?', position)) {
            terminator = '?>';
        }
        else if (text.startsWith('<!--', position)) {
            terminator = '-->';
        }
        else if (text.startsWith('<!DOCTYPE', position)) {
            terminator = '>';
        }
        if (terminator.length === 0) {
            break;
        }
        let end: number = text.indexOf(terminator, position);
        if (end >= 0 && terminator === '>' && text.slice(position, end).indexOf('[') >= 0) {
            end = text.indexOf(']>', position);
            end = end >= 0 ? end + 1 : end;
        }
        if (end < 0) {
            break;
        }
        position = end + terminator.length;
    }
    const rootName: RegExpExecArray | null = /^<([^\s/>]+)/.exec(text.slice(position, position + 256));
    const localName: string = rootName === null ? '' : rootName[1].slice(rootName[1].lastIndexOf(':') + 1);
    if (localName !== 'svg') {
        throw new TypeError('SVG data should be *.svg format');
    }
}
