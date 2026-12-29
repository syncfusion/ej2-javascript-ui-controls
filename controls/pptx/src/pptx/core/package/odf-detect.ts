/**
 * OpenDocument Presentation detection.
 *
 * @remarks
 * ODF 1.4 Part 2 §3.3: when a package has a media type it should contain a file named
 * `mimetype` that is the first ZIP entry, is not compressed, and holds the ASCII media type.
 * Detection reads only that first local header and its data. It does not parse XML and it
 * does not use a file name. A package whose `mimetype` is compressed or missing is not
 * detected and takes the OPC path.
 *
 * @packageDocumentation
 */

/** Media type of an OpenDocument presentation (ODF 1.4 Part 3, §3.1.2). */
export const ODF_PRESENTATION_MEDIA_TYPE: string = 'application/vnd.oasis.opendocument.presentation';

const LOCAL_HEADER_SIGNATURE: number = 0x04034b50;
const LOCAL_HEADER_SIZE: number = 30;
const MIMETYPE_ENTRY: string = 'mimetype';
const METHOD_STORE: number = 0;

/**
 * Tells whether bytes are an ODF presentation package.
 *
 * @param {Uint8Array} input - Candidate package bytes.
 * @returns {boolean} `true` when the first ZIP entry is a stored `mimetype` equal to the
 * presentation media type.
 */
export function isOdfPresentationPackage(input: Uint8Array): boolean {
    if (input.byteLength < LOCAL_HEADER_SIZE + MIMETYPE_ENTRY.length) {
        return false;
    }
    const view: DataView = new DataView(input.buffer, input.byteOffset, input.byteLength);
    if (view.getUint32(0, true) !== LOCAL_HEADER_SIGNATURE || view.getUint16(8, true) !== METHOD_STORE) {
        return false;
    }
    const dataSize: number = view.getUint32(18, true);
    const nameLength: number = view.getUint16(26, true);
    const extraLength: number = view.getUint16(28, true);
    if (nameLength !== MIMETYPE_ENTRY.length || dataSize !== ODF_PRESENTATION_MEDIA_TYPE.length) {
        return false;
    }
    const dataStart: number = LOCAL_HEADER_SIZE + nameLength + extraLength;
    if (dataStart + dataSize > input.byteLength) {
        return false;
    }
    return ascii(input, LOCAL_HEADER_SIZE, nameLength) === MIMETYPE_ENTRY
        && ascii(input, dataStart, dataSize) === ODF_PRESENTATION_MEDIA_TYPE;
}

function ascii(input: Uint8Array, start: number, length: number): string {
    let text: string = '';
    for (let i: number = 0; i < length; i++) {
        text += String.fromCharCode(input[start + i]);
    }
    return text;
}
