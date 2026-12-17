import { BpmnImportDiagnosticCode } from './bpmn-import-types';

/**
 * The outcome of reading a BPMN source: the decoded text, or the code of the fatal failure.
 *
 * @private
 */
export interface BpmnReadResult {
    /** The decoded XML text, without a byte order mark. Set when the read succeeded. */
    text?: string;
    /** The fatal diagnostic code. Set when the read failed. */
    code?: BpmnImportDiagnosticCode;
    /** True when bytes that were not valid UTF-8 were read as Windows-1252 (`EncodingRepaired`). */
    repaired?: boolean;
}

type BpmnDecoder = 'UTF-8' | 'UTF-16LE' | 'UTF-16BE' | 'string';

const DECLARATION: RegExp = /^<\?xml[^>]*encoding\s*=\s*["']([^"']+)["']/;

const ALLOWED_DECLARATIONS: { [decoder: string]: string[] } = {
    'UTF-8': ['UTF-8'],
    'UTF-16LE': ['UTF-16', 'UTF-16LE'],
    'UTF-16BE': ['UTF-16', 'UTF-16BE'],
    'string': ['UTF-8', 'UTF-16']
};

const KNOWN_ENCODINGS: string[] = ['UTF-8', 'UTF-16', 'UTF-16LE', 'UTF-16BE'];

// Single-byte encodings that BPMN tools write (Trisotech, Signavio, ARIS and others use ISO-8859-1). TextDecoder supports all of them.
const SINGLE_BYTE_ENCODINGS: string[] = ['ISO-8859-1', 'ISO8859-1', 'LATIN1', 'ISO-8859-15', 'WINDOWS-1252', 'CP1252', 'US-ASCII', 'ASCII'];

/**
 * Reads the bytes of a Blob.
 *
 * @param {Blob} blob - The Blob or File to read.
 * @returns {Promise<ArrayBuffer>} The bytes.
 */
function readBytes(blob: Blob): Promise<ArrayBuffer> {
    // Blob.arrayBuffer is not in the TypeScript lib used by this package, so it is reached through a structural type.
    const modern: { arrayBuffer?: () => Promise<ArrayBuffer> } = blob as { arrayBuffer?: () => Promise<ArrayBuffer> };
    if (typeof modern.arrayBuffer === 'function') {
        return modern.arrayBuffer();
    }
    return new Promise<ArrayBuffer>((resolve: (value: ArrayBuffer) => void, reject: (reason: Error) => void) => {
        const reader: FileReader = new FileReader();
        reader.onload = (): void => { resolve(reader.result as ArrayBuffer); };
        reader.onerror = (): void => { reject(new Error('The BPMN source could not be read.')); };
        reader.readAsArrayBuffer(blob);
    });
}

/**
 * Decodes bytes strictly, so malformed sequences throw instead of being replaced.
 *
 * @param {Uint8Array} bytes - The bytes, including any byte order mark.
 * @param {number} start - The offset after the byte order mark.
 * @param {string} label - The TextDecoder label.
 * @returns {string} The decoded text.
 */
function decode(bytes: Uint8Array, start: number, label: string): string {
    return new TextDecoder(label, { fatal: true, ignoreBOM: true }).decode(bytes.subarray(start));
}

/**
 * Compares the declared encoding of the XML declaration with the decoder that was used.
 *
 * @param {string} text - The decoded text.
 * @param {BpmnDecoder} decoder - The decoder that was used.
 * @returns {BpmnImportDiagnosticCode} The failure code, or undefined when the declaration is absent or allowed.
 */
function checkDeclaration(text: string, decoder: BpmnDecoder): BpmnImportDiagnosticCode {
    const match: RegExpMatchArray = DECLARATION.exec(text);
    if (!match) {
        return undefined;
    }
    const declared: string = match[1].toUpperCase();
    if (KNOWN_ENCODINGS.indexOf(declared) < 0) {
        return 'UnsupportedEncoding';
    }
    return ALLOWED_DECLARATIONS[decoder as string].indexOf(declared) < 0 ? 'EncodingConflict' : undefined;
}

/**
 * Applies the byte order mark rules and decodes the bytes.
 *
 * @param {Uint8Array} bytes - The bytes of the source.
 * @returns {BpmnReadResult} The decoded text, or the failure code.
 */
function decodeBytes(bytes: Uint8Array): BpmnReadResult {
    let decoder: BpmnDecoder = 'UTF-8';
    let start: number = 0;
    let label: string = 'utf-8';
    if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
        start = 3;
    } else if (bytes.length >= 2 && bytes[0] === 0xFF && bytes[1] === 0xFE) {
        decoder = 'UTF-16LE';
        label = 'utf-16le';
        start = 2;
    } else if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
        decoder = 'UTF-16BE';
        label = 'utf-16be';
        start = 2;
    } else if (bytes.length >= 2 && ((bytes[0] === 0x00 && bytes[1] === 0x3C) || (bytes[0] === 0x3C && bytes[1] === 0x00))) {
        return { code: 'UnsupportedEncoding' };
    }
    if (decoder === 'UTF-8') {
        // Without a byte order mark the XML declaration names the encoding. It is read from the ASCII-compatible start of the bytes.
        let head: string = '';
        for (let i: number = start; i < Math.min(bytes.length, start + 200); i++) { head += String.fromCharCode(bytes[i as number]); }
        const declared: RegExpMatchArray = DECLARATION.exec(head);
        if (declared && SINGLE_BYTE_ENCODINGS.indexOf(declared[1].toUpperCase()) >= 0) {
            try {
                return { text: decode(bytes, start, declared[1].toLowerCase()) };
            } catch (error) {
                return { code: 'UnsupportedEncoding' };
            }
        }
    }
    let text: string;
    let repaired: boolean = false;
    try {
        text = decode(bytes, start, label);
    } catch (error) {
        // Some tools write Latin-1 text under a UTF-8 declaration (or under none). Without a byte order mark nothing says the bytes
        // must be UTF-8, so they are read as Windows-1252, which decodes every byte, and the import reports it.
        if (decoder !== 'UTF-8' || start !== 0) { return { code: 'InvalidXml' }; }
        text = new TextDecoder('windows-1252').decode(bytes);
        repaired = true;
    }
    const code: BpmnImportDiagnosticCode = checkDeclaration(text, decoder);
    return code ? { code } : repaired ? { text, repaired } : { text };
}

/**
 * Reads a BPMN source (string, Blob or File) into XML text, applying the byte order mark and declared
 * encoding rules of the design. It never throws and never rejects; every failure is a result code.
 *
 * @private
 * @param {string | Blob} source - The XML text, a Blob or a File.
 * @returns {Promise<BpmnReadResult>} The decoded text, or the fatal failure code.
 */
export async function readBpmnInput(source: string | Blob): Promise<BpmnReadResult> {
    if (typeof source === 'string') {
        // A string is already decoded, so the encoding named by its XML declaration (for example ISO-8859-1) no longer applies.
        return { text: source.charCodeAt(0) === 0xFEFF ? source.substring(1) : source };
    }
    let buffer: ArrayBuffer;
    try {
        buffer = await readBytes(source);
    } catch (error) {
        return { code: 'InvalidXml' };
    }
    return decodeBytes(new Uint8Array(buffer));
}
