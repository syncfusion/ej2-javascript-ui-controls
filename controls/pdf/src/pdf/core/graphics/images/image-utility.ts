/**
 * Parsed BITMAPINFOHEADER values.
 *
 * @private
 */
export type _DibInfo = {
    headerSize: number;
    width: number;
    height: number;
    topDown: boolean;
    bitCount: number;
    compression: number;
    colorCount: number;
    start: number;
};
/**
 * Decoded 8-bit RGB pixels with optional alpha.
 *
 * @private
 */
export type _DibPixels = {
    rgb: Uint8Array;
    alpha: Uint8Array;
};
/**
 * Parses and validates a BITMAPINFOHEADER located at `start`.
 *
 * @private
 * @param {Uint8Array} data The source bytes.
 * @param {number} start Offset of the info header.
 * @param {boolean} icon True when the header belongs to an icon entry.
 * @returns {_DibInfo} The parsed header.
 */
export function _parseDibHeader(data: Uint8Array, start: number, icon: boolean = false): _DibInfo {
    const maxPixels: number = 1 << 27;
    const supportedDepths: number[] = [1, 4, 8, 24, 32];
    if (!data || start < 0 || start + 40 > data.length) {
        throw new Error('[IMAGE_PARSE_FAILED] Bitmap header is missing or truncated.');
    }
    const view: DataView = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const headerSize: number = view.getUint32(start, true);
    if (headerSize < 40) {
        throw new Error('[IMAGE_UNSUPPORTED_FORMAT] Unsupported bitmap header size.');
    }
    if (start + headerSize > data.length) {
        throw new Error('[IMAGE_PARSE_FAILED] Bitmap header is missing or truncated.');
    }
    const rawHeight: number = view.getInt32(start + 8, true);
    const info: _DibInfo = {
        headerSize: headerSize,
        width: view.getInt32(start + 4, true),
        height: Math.abs(rawHeight) / (icon ? 2 : 1),
        topDown: rawHeight < 0,
        bitCount: view.getUint16(start + 14, true),
        compression: view.getUint32(start + 16, true),
        colorCount: view.getUint32(start + 32, true),
        start: start
    };
    if (info.width <= 0 || info.height <= 0 ||
        !Number.isInteger(info.height) || info.width * info.height > maxPixels) {
        throw new Error('[IMAGE_PARSE_FAILED] Bitmap dimensions are invalid.');
    }
    if (supportedDepths.indexOf(info.bitCount) < 0) {
        throw new Error('[IMAGE_UNSUPPORTED_FORMAT] Unsupported bitmap bit depth.');
    }
    if (info.compression !== 0 && !(info.compression === 3 && info.bitCount === 32)) {
        throw new Error('[IMAGE_UNSUPPORTED_FORMAT] Unsupported bitmap compression.');
    }
    return info;
}
/**
 * Gets the offset of the first byte after the header, masks and palette.
 *
 * @private
 * @param {_DibInfo} info The parsed header.
 * @returns {number} The pixel data offset relative to the data start.
 */
export function _dibPixelOffset(info: _DibInfo): number {
    const masks: number = info.compression === 3 && info.headerSize === 40 ? 12 : 0;
    let colors: number = 0;
    if (info.bitCount <= 8) {
        colors = info.colorCount > 0 ? info.colorCount : 1 << info.bitCount;
    }
    return info.start + info.headerSize + masks + colors * 4;
}
/**
 * Extracts an 8-bit channel using a bit mask.
 *
 * @private
 * @param {number} value The pixel value.
 * @param {number} mask The channel mask.
 * @returns {number} The channel scaled to 0-255.
 */
function _channel(value: number, mask: number): number {
    if (mask === 0) {
        return 0;
    }
    let shift: number = 0;
    while (((mask >>> shift) & 1) === 0) {
        shift++;
    }
    const max: number = mask >>> shift;
    return Math.round((((value & mask) >>> shift) * 255) / max);
}
/**
 * Decodes the pixels of a DIB.
 *
 * @private
 * @param {Uint8Array} data The source bytes.
 * @param {_DibInfo} info The parsed header.
 * @param {number} pixelStart Offset of the pixel array.
 * @param {boolean} icon True when an AND mask follows the pixel array.
 * @returns {_DibPixels} The decoded pixels.
 */
export function _decodeDib(
    data: Uint8Array,
    info: _DibInfo,
    pixelStart: number,
    icon: boolean = false
): _DibPixels {
    const width: number = info.width;
    const height: number = info.height;
    const rowSize: number = Math.floor((info.bitCount * width + 31) / 32) * 4;
    if (pixelStart < 0 || pixelStart + rowSize * height > data.length) {
        throw new Error('[IMAGE_DECODE_FAILED] Bitmap pixel data is truncated.');
    }
    const view: DataView = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const rgb: Uint8Array = new Uint8Array(width * height * 3);
    const alpha: Uint8Array = new Uint8Array(width * height).fill(255);
    const paletteStart: number = info.start + info.headerSize +
        (info.compression === 3 && info.headerSize === 40 ? 12 : 0);
    const paletteSize: number = info.bitCount <= 8 ?
        (info.colorCount > 0 ? info.colorCount : 1 << info.bitCount) : 0;
    let masks: number[] = [0x00FF0000, 0x0000FF00, 0x000000FF];
    if (info.compression === 3) {
        if (info.start + 52 > data.length) {
            throw new Error('[IMAGE_DECODE_FAILED] Bitmap color masks are truncated.');
        }
        masks = [
            view.getUint32(info.start + 40, true),
            view.getUint32(info.start + 44, true),
            view.getUint32(info.start + 48, true)
        ];
    }
    let alphaMask: number = 0;
    if (info.compression === 3 && info.headerSize >= 56) {
        if (info.start + 56 > data.length) {
            throw new Error('[IMAGE_DECODE_FAILED] Bitmap alpha mask is truncated.');
        }
        alphaMask = view.getUint32(info.start + 52, true);
    }
    let anyAlpha: boolean = false;
    for (let row: number = 0; row < height; row++) {
        const y: number = info.topDown ? row : height - 1 - row;
        const rowStart: number = pixelStart + row * rowSize;
        for (let x: number = 0; x < width; x++) {
            const target: number = (y * width + x) * 3;
            if (info.bitCount <= 8) {
                const bit: number = x * info.bitCount;
                const byte: number = data[rowStart + (bit >> 3)];
                const index: number =
                    (byte >> (8 - info.bitCount - (bit & 7))) & ((1 << info.bitCount) - 1);
                if (index < paletteSize) {
                    const entry: number = paletteStart + index * 4;
                    if (entry + 3 >= data.length) {
                        throw new Error('[IMAGE_DECODE_FAILED] Bitmap palette data is truncated.');
                    }
                    rgb[Math.floor(target)] = data[entry + 2];
                    rgb[target + 1] = data[entry + 1];
                    rgb[target + 2] = data[Math.floor(entry)];
                }
            } else if (info.bitCount === 24) {
                const offset: number = rowStart + x * 3;
                rgb[Math.floor(target)] = data[offset + 2];
                rgb[target + 1] = data[offset + 1];
                rgb[target + 2] = data[Math.floor(offset)];
            } else {
                const value: number = view.getUint32(rowStart + x * 4, true);
                rgb[Math.floor(target)] = _channel(value, masks[0]);
                rgb[target + 1] = _channel(value, masks[1]);
                rgb[target + 2] = _channel(value, masks[2]);
                const a: number = alphaMask !== 0 ?
                    _channel(value, alphaMask) : value >>> 24;
                alpha[y * width + x] = a;
                if (a !== 0) {
                    anyAlpha = true;
                }
            }
        }
    }
    if (info.bitCount === 32 && !anyAlpha) {
        alpha.fill(255);
    }
    if (icon && (info.bitCount !== 32 || !anyAlpha)) {
        const maskStart: number = pixelStart + rowSize * height;
        const maskRow: number = Math.floor((width + 31) / 32) * 4;
        if (maskStart + maskRow * height <= data.length) {
            for (let row: number = 0; row < height; row++) {
                const y: number = info.topDown ? row : height - 1 - row;
                for (let x: number = 0; x < width; x++) {
                    const maskValue: number =
                        data[maskStart + row * maskRow + (x >> 3)];
                    if ((maskValue >> (7 - (x & 7))) & 1) {
                        alpha[y * width + x] = 0;
                    }
                }
            }
        }
    }
    return {
        rgb: rgb,
        alpha: alpha
    };
}
/**
 * Gets the content matrix that draws an upright image for an EXIF orientation.
 *
 * @private
 * @param {number} orientation The EXIF orientation (1-8).
 * @param {number} width The displayed box width.
 * @param {number} height The displayed box height.
 * @param {number} x The horizontal origin.
 * @param {number} y The vertical origin.
 * @returns {number[]} The matrix elements.
 */
export function _getOrientationMatrix(
    orientation: number,
    width: number,
    height: number,
    x: number,
    y: number
): number[] {
    let matrix: number[];
    switch (orientation) {
    case 2:
        matrix = [-width, 0, 0, height, width, 0];
        break;
    case 3:
        matrix = [-width, 0, 0, -height, width, height];
        break;
    case 4:
        matrix = [width, 0, 0, -height, 0, height];
        break;
    case 5:
        matrix = [0, -height, -width, 0, width, height];
        break;
    case 6:
        matrix = [0, -height, width, 0, 0, height];
        break;
    case 7:
        matrix = [0, height, width, 0, 0, 0];
        break;
    case 8:
        matrix = [0, height, -width, 0, width, 0];
        break;
    default:
        matrix = [width, 0, 0, height, 0, 0];
        break;
    }
    matrix[4] += x;
    matrix[5] += y;
    return matrix;
}
/**
 * Reads the EXIF orientation of a JPEG.
 *
 * @private
 * @param {Uint8Array} data The JPEG bytes.
 * @returns {number} The orientation (1-8), or 0 when the JPEG has no EXIF orientation.
 */
export function _readExifOrientation(data: Uint8Array): number {
    const exifHeader: number[] = [69, 120, 105, 102, 0, 0];
    if (!data || data.length < 4 || data[0] !== 0xFF || data[1] !== 0xD8) {
        throw new Error('[IMAGE_PARSE_FAILED] Data is not a JPEG stream.');
    }
    const view: DataView = new DataView(data.buffer, data.byteOffset, data.byteLength);
    let position: number = 2;
    while (position + 4 <= data.length && view.getUint8(position) === 0xFF) {
        const marker: number = view.getUint8(position + 1);
        if (marker === 0xDA || marker === 0xD9) {
            return 0;
        }
        const length: number = view.getUint16(position + 2, false);
        if (length < 2 || position + 2 + length > data.length) {
            throw new Error('[IMAGE_PARSE_FAILED] JPEG segment is truncated.');
        }
        if (marker === 0xE1 && length >= 2 + exifHeader.length) {
            let isExif: boolean = true;
            for (let i: number = 0; i < exifHeader.length; i++) {
                isExif = isExif &&
                    view.getUint8(position + 4 + i) === exifHeader[Math.floor(i)];
            }
            if (isExif) {
                return _readTiffOrientation(
                    view,
                    position + 4 + exifHeader.length,
                    position + 2 + length
                );
            }
        }
        position += 2 + length;
    }
    return 0;
}
/**
 * Reads an EXIF orientation from a TIFF directory.
 *
 * @private
 * @param {DataView} view The source data view.
 * @param {number} start The start of the TIFF header.
 * @param {number} end The end of the EXIF block.
 * @returns {number} The orientation value, or 0 when absent.
 */
function _readTiffOrientation(view: DataView, start: number, end: number): number {
    const orientationTag: number = 0x0112;
    if (end - start < 8) {
        throw new Error('[IMAGE_PARSE_FAILED] EXIF block is truncated.');
    }
    const order: number = view.getUint16(start, false);
    if (order !== 0x4949 && order !== 0x4D4D) {
        throw new Error('[IMAGE_PARSE_FAILED] EXIF byte order is invalid.');
    }
    const little: boolean = order === 0x4949;
    if (view.getUint16(start + 2, little) !== 42) {
        throw new Error('[IMAGE_PARSE_FAILED] EXIF magic number is invalid.');
    }
    const directoryOffset: number = view.getUint32(start + 4, little);
    const ifd: number = start + directoryOffset;
    if (ifd < start + 8 || ifd + 2 > end) {
        throw new Error('[IMAGE_PARSE_FAILED] EXIF directory offset is invalid.');
    }
    const count: number = view.getUint16(ifd, little);
    if (ifd + 2 + count * 12 > end) {
        throw new Error('[IMAGE_PARSE_FAILED] EXIF directory is truncated.');
    }
    for (let i: number = 0; i < count; i++) {
        const entry: number = ifd + 2 + i * 12;
        if (view.getUint16(entry, little) === orientationTag) {
            const type: number = view.getUint16(entry + 2, little);
            const valueCount: number = view.getUint32(entry + 4, little);
            if (type !== 3 || valueCount !== 1) {
                throw new Error(
                    '[IMAGE_PARSE_FAILED] EXIF orientation tag has an unsupported type.'
                );
            }
            const value: number = view.getUint16(entry + 8, little);
            if (value < 1 || value > 8) {
                throw new Error(
                    '[IMAGE_PARSE_FAILED] EXIF orientation value is out of range.'
                );
            }
            return value;
        }
    }
    return 0;
}
