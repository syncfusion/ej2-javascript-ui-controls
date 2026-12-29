/**
 * Byte-to-text decoding for HTML input.
 *
 * Resolution order: an explicit encoding, a byte order mark, a `<meta charset>` / `http-equiv` content type /
 * XML declaration near the start of the document, then UTF-8. Bytes that are not valid UTF-8 and carry no
 * declaration are read as windows-1252 (the encoding legacy HTML without a declaration uses), so valid
 * characters such as `ö` and `é` are never replaced by U+FFFD.
 *
 * @private
 */

const META_PREFIX_LENGTH: number = 2048;

function labelDecodes(label: string): boolean {
    try {
        return new TextDecoder(label) !== undefined;
    } catch {
        return false;
    }
}

/**
 * Reads the charset a document declares in its first bytes, if any.
 *
 * @param {Uint8Array} bytes - The document bytes.
 * @returns {string | undefined} The declared encoding label, lower-cased.
 * @private
 */
export function sniffDeclaredCharset(bytes: Uint8Array): string | undefined {
    // Declarations are ASCII; a latin1 view of the prefix is lossless for them.
    const head: string = new TextDecoder('latin1').decode(bytes.subarray(0, META_PREFIX_LENGTH));
    const patterns: RegExp[] = [
        /<meta[^>]+charset\s*=\s*["']?\s*([a-z0-9_.:-]+)/i,
        /<\?xml[^>]+encoding\s*=\s*["']([a-z0-9_.:-]+)["']/i
    ];
    for (const pattern of patterns) {
        const match: RegExpExecArray | null = pattern.exec(head);
        if (match !== null && labelDecodes(match[1])) {
            return match[1].toLowerCase();
        }
    }
    return undefined;
}

/**
 * Decodes HTML bytes to a Unicode string.
 *
 * @param {Uint8Array} bytes - The HTML bytes.
 * @param {string} [encoding] - Optional explicit encoding label; wins over every detected value.
 * @returns {string} The decoded text, without a leading byte order mark.
 * @private
 */
export function decodeHtmlBytes(bytes: Uint8Array, encoding?: string): string {
    if (encoding !== undefined && labelDecodes(encoding)) {
        return new TextDecoder(encoding).decode(bytes);
    }
    if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
        return new TextDecoder('utf-8').decode(bytes.subarray(3));
    }
    if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        return new TextDecoder('utf-16le').decode(bytes.subarray(2));
    }
    if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
        return new TextDecoder('utf-16be').decode(bytes.subarray(2));
    }
    const declared: string | undefined = sniffDeclaredCharset(bytes);
    if (declared !== undefined) {
        return new TextDecoder(declared).decode(bytes);
    }
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
        return new TextDecoder('windows-1252').decode(bytes);
    }
}
