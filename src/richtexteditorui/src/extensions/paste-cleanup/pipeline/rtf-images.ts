/**
 * Recovers picture data from the `text/rtf` clipboard flavour.
 *
 * Word, Outlook and OneNote reference pasted pictures as `file:///.../clip_image001.png`
 * in `text/html`; the browser cannot read those files. The same pictures are
 * embedded as hexadecimal `\pict` groups in the RTF flavour. Pictures are
 * returned in document order and matched to the `file:` images in the HTML by
 * order (the approach used by mature editors). Alternate representations in
 * `\nonshppict` groups are skipped so every picture is counted once.
 *
 * The scan is linear in the RTF length and never builds a full RTF parse tree.
 */

/**
 * One picture extracted from RTF.
 *
 * @hidden
 */
export interface IRtfPicture {
    /** MIME type, or an empty string for unsupported formats (EMF/WMF). */
    readonly type: string;
    /** Hexadecimal picture data (whitespace removed). Empty when unsupported. */
    readonly hex: string;
}

/**
 * Removes every `{\nonshppict ...}` group with a linear brace-matching scan.
 *
 * @param {string} rtf - RTF text.
 * @returns {string} RTF without alternate picture groups.
 */
function stripNonShapePictures(rtf: string): string {
    const marker: string = '\\nonshppict';
    if (rtf.indexOf(marker) === -1) {
        return rtf;
    }
    const parts: string[] = [];
    let cursor: number = 0;
    for (;;) {
        const at: number = rtf.indexOf(marker, cursor);
        if (at === -1) {
            parts.push(rtf.slice(cursor));
            break;
        }
        const groupStart: number = rtf.lastIndexOf('{', at);
        if (groupStart < cursor) {
            parts.push(rtf.slice(cursor, at + marker.length));
            cursor = at + marker.length;
            continue;
        }
        parts.push(rtf.slice(cursor, groupStart));
        let depth: number = 0;
        let i: number = groupStart;
        for (; i < rtf.length; i++) {
            const ch: string = rtf.charAt(i);
            if (ch === '\\') {
                i++;
                continue;
            }
            if (ch === '{') {
                depth++;
            } else if (ch === '}') {
                depth--;
                if (depth === 0) {
                    break;
                }
            }
        }
        cursor = i + 1;
    }
    return parts.join('');
}

/**
 * Extracts all pictures from RTF text, in document order.
 *
 * @param {string} rtf - RTF clipboard text.
 * @returns {IRtfPicture[]} Pictures.
 * @hidden
 */
export function extractRtfPictures(rtf: string): IRtfPicture[] {
    const pictures: IRtfPicture[] = [];
    if (!rtf || rtf.indexOf('\\pict') === -1) {
        return pictures;
    }
    const text: string = stripNonShapePictures(rtf);
    let cursor: number = 0;
    for (;;) {
        const at: number = text.indexOf('\\pict', cursor);
        if (at === -1) {
            break;
        }
        // `\pict` must be a complete control word (not `\pictscalex` etc.).
        const after: string = text.charAt(at + 5);
        if (/[a-z]/i.test(after)) {
            cursor = at + 5;
            continue;
        }
        let type: string = '';
        let depth: number = 0;
        const hex: string[] = [];
        let i: number = at + 5;
        for (; i < text.length; i++) {
            const ch: string = text.charAt(i);
            if (ch === '{') {
                depth++;
                continue;
            }
            if (ch === '}') {
                if (depth === 0) {
                    break;
                }
                depth--;
                continue;
            }
            if (depth > 0) {
                continue;
            }
            if (ch === '\\') {
                const word: RegExpMatchArray | null = /^\\([a-z]+)-?[0-9]* ?/i.exec(text.slice(i, i + 40));
                if (word) {
                    const name: string = word[1].toLowerCase();
                    if (name === 'pngblip') {
                        type = 'image/png';
                    } else if (name === 'jpegblip') {
                        type = 'image/jpeg';
                    }
                    i += word[0].length - 1;
                } else {
                    i++;
                }
                continue;
            }
            if (/[0-9a-f]/i.test(ch)) {
                hex.push(ch);
            }
        }
        pictures.push({ type: type, hex: type ? hex.join('') : '' });
        cursor = i + 1;
    }
    return pictures;
}

/**
 * Converts hexadecimal text to bytes.
 *
 * @param {string} hex - Hex string (even length).
 * @returns {Uint8Array} Bytes.
 * @hidden
 */
export function hexToBytes(hex: string): Uint8Array {
    const length: number = Math.floor(hex.length / 2);
    const bytes: Uint8Array = new Uint8Array(length);
    for (let i: number = 0; i < length; i++) {
        bytes[i as number] = parseInt(hex.substr(i * 2, 2), 16);
    }
    return bytes;
}

/**
 * Encodes bytes as Base64 without exceeding the argument limit of `String.fromCharCode`.
 *
 * @param {Uint8Array} bytes - Bytes.
 * @returns {string} Base64 text.
 * @hidden
 */
export function bytesToBase64(bytes: Uint8Array): string {
    const chunks: string[] = [];
    const size: number = 0x8000;
    for (let i: number = 0; i < bytes.length; i += size) {
        chunks.push(String.fromCharCode.apply(null, Array.prototype.slice.call(bytes.subarray(i, i + size)) as number[]));
    }
    return btoa(chunks.join(''));
}

/**
 * Decodes a Base64 data URL into bytes.
 *
 * @param {string} dataUrl - `data:<mime>;base64,<data>` URL.
 * @returns {Uint8Array | null} Bytes, or `null` when the URL is not Base64-encoded or is malformed.
 * @hidden
 */
export function dataUrlToBytes(dataUrl: string): Uint8Array | null {
    const comma: number = dataUrl.indexOf(',');
    if (comma === -1 || !/;base64$/i.test(dataUrl.slice(0, comma))) {
        return null;
    }
    try {
        const binary: string = atob(dataUrl.slice(comma + 1).replace(/\s+/g, ''));
        const bytes: Uint8Array = new Uint8Array(binary.length);
        for (let i: number = 0; i < binary.length; i++) {
            bytes[i as number] = binary.charCodeAt(i);
        }
        return bytes;
    } catch (_e) {
        return null;
    }
}
