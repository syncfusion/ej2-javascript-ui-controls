/* eslint-disable security/detect-object-injection -- integer indexes and code-page numbers into fixed tables; never user-controlled property names */
/**
 * Code-page support for the RTF reader.
 *
 * Mapping from font charset to code page follows the reference implementation
 * (`docs/rtf/docio-analysis.md` quirk 15). Single-byte tables for 1252, 437 and 850 are built in;
 * other code pages use the platform `TextDecoder`. A code page the platform cannot decode falls back to
 * Windows-1252 and is reported once.
 *
 * @private
 */

/** Windows-1252 bytes 0x80-0x9F. Undefined bytes map to the C1 control of the same value. */
const CP1252_C1: string = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F'
    + '\u0090‘’“”•–—˜™š›œ\u009DžŸ';

/** IBM437 bytes 0x80-0xFF. */
const CP437_HIGH: string = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒ'
    + 'áíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐'
    + '└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀'
    + 'αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ ';

/** IBM850 bytes 0x80-0xFF. */
const CP850_HIGH: string = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒ'
    + 'áíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐'
    + '└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀'
    + 'ÓßÔÒõÕµþÞÚÛÙýÝ¯´­±‗¾¶§÷¸°¨·¹³²■ ';

const HIGH_TABLES: { [codePage: number]: string } = { 437: CP437_HIGH, 850: CP850_HIGH };

/** Code pages decoded by the platform `TextDecoder`, with their WHATWG labels. */
const DECODER_LABELS: { [codePage: number]: string } = {
    866: 'ibm866', 874: 'windows-874', 932: 'shift_jis', 936: 'gbk', 949: 'euc-kr', 950: 'big5',
    1200: 'utf-16le', 1201: 'utf-16be',
    1250: 'windows-1250', 1251: 'windows-1251', 1253: 'windows-1253', 1254: 'windows-1254',
    1255: 'windows-1255', 1256: 'windows-1256', 1257: 'windows-1257', 1258: 'windows-1258',
    10000: 'macintosh', 10007: 'x-mac-cyrillic', 20866: 'koi8-r', 21866: 'koi8-u',
    20932: 'euc-jp', 51932: 'euc-jp', 54936: 'gb18030',
    28592: 'iso-8859-2', 28593: 'iso-8859-3', 28594: 'iso-8859-4', 28595: 'iso-8859-5',
    28596: 'iso-8859-6', 28597: 'iso-8859-7', 28598: 'iso-8859-8', 28599: 'windows-1254',
    28603: 'iso-8859-13', 28605: 'iso-8859-15', 65001: 'utf-8'
};

/** Code pages accepted by `\ansicpgN`. This is the list the reference implementation accepts. */
const ANSI_CODE_PAGES: number[] = [
    37, 437, 500, 708, 720, 737, 775, 850, 852, 855, 857, 858, 860, 861, 862, 863, 864, 865, 866, 869, 870, 874, 875,
    932, 936, 949, 950, 1026, 1047, 1140, 1141, 1142, 1143, 1144, 1145, 1146, 1147, 1148, 1149, 1200, 1201,
    1250, 1251, 1252, 1253, 1254, 1255, 1256, 1257, 1258, 1361, 10000, 10001, 10002, 10003, 10004, 10005, 10006,
    10007, 10008, 10010, 10017, 10021, 10029, 10079, 10081, 10082, 12000, 12001, 20000, 20001, 20002, 20003, 20004,
    20005, 20105, 20106, 20107, 20108, 20127, 20261, 20269, 20273, 20277, 20278, 20280, 20284, 20285, 20290, 20297,
    20420, 20423, 20424, 20833, 20838, 20866, 20871, 20880, 20905, 20924, 20932, 20936, 20949, 21025, 21866,
    28591, 28592, 28593, 28594, 28595, 28596, 28597, 28598, 28599, 28603, 28605, 29001, 38598, 50220, 50221, 50222,
    50225, 50227, 51932, 51936, 51949, 52936, 54936, 57002, 57003, 57004, 57005, 57006, 57007, 57008, 57009, 57010,
    57011, 65000, 65001
];

/**
 * Tests whether `\ansicpgN` names a code page the reader accepts.
 *
 * @param {number} codePage - The code page number.
 * @returns {boolean} True when accepted.
 * @private
 */
export function _isAcceptedAnsiCodePage(codePage: number): boolean {
    return ANSI_CODE_PAGES.indexOf(codePage) >= 0;
}

/**
 * Maps a font charset (`\fcharsetN`) to a Windows code page.
 *
 * @param {number} charset - The font charset.
 * @param {number} defaultCodePage - The code page for charsets with no mapping.
 * @returns {number} The code page.
 * @private
 */
export function _charsetToCodePage(charset: number, defaultCodePage: number): number {
    switch (charset) {
    case 0:
    case 1: return 1252;
    case 77: return 10000;
    case 78: return 10001;
    case 79: return 10003;
    case 80: return 10008;
    case 81:
    case 82: return 10002;
    case 83: return 10005;
    case 84: return 10004;
    case 85: return 10006;
    case 86: return 10081;
    case 87: return 10021;
    case 88: return 10029;
    case 89: return 10007;
    case 128: return 932;
    case 129: return 949;
    case 130: return 1361;
    case 134: return 936;
    case 136: return 950;
    case 161: return 1253;
    case 162: return 1254;
    case 163: return 1258;
    case 177: return 1255;
    case 178:
    case 179:
    case 180:
    case 181: return 1256;
    case 186: return 1257;
    case 204: return 1251;
    case 222: return 874;
    case 238: return 1250;
    case 254: return 437;
    case 255: return 850;
    default: return defaultCodePage;
    }
}

/**
 * Tells whether a font charset uses a double-byte code page.
 *
 * @param {number} charset - The font charset.
 * @returns {boolean} True for Mac CJK, Shift-JIS, Korean, Johab, GB2312 and Big5.
 * @private
 */
export function _isDoubleByteCharset(charset: number): boolean {
    return (charset >= 78 && charset <= 82) || charset === 128 || charset === 129 || charset === 130
        || charset === 134 || charset === 136;
}

/**
 * Decodes bytes to text for a code page. Bytes that cannot be decoded become `?`, as the reference does.
 *
 * @private
 */
export class _RtfEncoder {
    private readonly decoders: { [codePage: number]: TextDecoder | null } = {};
    private readonly reported: { [codePage: number]: boolean } = {};
    private readonly onUnsupported: (codePage: number) => void;

    constructor(onUnsupported: (codePage: number) => void) {
        this.onUnsupported = onUnsupported;
    }

    /**
     * Decodes the bytes with the code page.
     *
     * @param {number} codePage - The Windows code page.
     * @param {ReadonlyArray<number>} bytes - The bytes, each 0-255.
     * @returns {string} The decoded text.
     */
    decode(codePage: number, bytes: ReadonlyArray<number>): string {
        if (codePage === 1252) {
            return this.decodeSingleByte(bytes, undefined);
        }
        if (codePage === 28591) {
            return this.decodeSingleByte(bytes, '');
        }
        const high: string | undefined = HIGH_TABLES[codePage];
        if (high !== undefined) {
            return this.decodeSingleByte(bytes, high);
        }
        const decoder: TextDecoder | null = this.decoderFor(codePage);
        if (decoder === null) {
            if (this.reported[codePage] !== true) {
                this.reported[codePage] = true;
                this.onUnsupported(codePage);
            }
            return this.decodeSingleByte(bytes, undefined);
        }
        return decoder.decode(new Uint8Array(bytes.slice())).replace(/�/g, '?');
    }

    private decoderFor(codePage: number): TextDecoder | null {
        const cached: TextDecoder | null | undefined = this.decoders[codePage];
        if (cached !== undefined) {
            return cached;
        }
        let decoder: TextDecoder | null = null;
        const label: string | undefined = DECODER_LABELS[codePage];
        if (label !== undefined && typeof TextDecoder !== 'undefined') {
            try {
                decoder = new TextDecoder(label);
            } catch {
                decoder = null;
            }
        }
        this.decoders[codePage] = decoder;
        return decoder;
    }

    /**
     * Decodes with a 128-entry table for bytes 0x80-0xFF. `undefined` means Windows-1252.
     * Zero bytes are dropped.
     *
     * @param {ReadonlyArray<number>} bytes - The bytes, each 0-255.
     * @param {string | undefined} high - The 128-entry table for bytes 0x80-0xFF, an empty string for identity, or undefined for Windows-1252.
     * @returns {string} The result.
     */
    private decodeSingleByte(bytes: ReadonlyArray<number>, high: string | undefined): string {
        let out: string = '';
        for (let i: number = 0; i < bytes.length; i++) {
            const b: number = bytes[i];
            if (b === 0) {
                continue;
            }
            if (b < 0x80 || (high === undefined && b >= 0xA0)) {
                out += String.fromCharCode(b);
            } else if (high === undefined) {
                out += CP1252_C1.charAt(b - 0x80);
            } else if (high === '') {
                out += String.fromCharCode(b);
            } else {
                out += high.charAt(b - 0x80);
            }
        }
        return out;
    }
}
