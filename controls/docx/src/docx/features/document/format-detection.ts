/**
 * Format detection utilities for automatic HTML/DOCX format identification.
 *
 * @private
 */

/**
 * Detected format type.
 *
 * @private
 */
export type FormatType = 'html' | 'docx' | 'rtf' | 'wordml' | 'unknown';

/**
 * Returns true when the bytes start with `{\rtf`, allowing an optional UTF-8 BOM and leading whitespace.
 *
 * @param {Uint8Array} bytes - The binary content.
 * @returns {boolean} True for RTF content.
 * @private
 */
function isRtf(bytes: Uint8Array): boolean {
    /* eslint-disable security/detect-object-injection -- integer indexes bounded by the byte length */
    let i: number = 0;
    if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
        i = 3;
    }
    while (i < bytes.length && (bytes[i] === 0x20 || bytes[i] === 0x09 || bytes[i] === 0x0D || bytes[i] === 0x0A)) {
        i++;
    }
    return bytes.length - i >= 5 && bytes[i] === 0x7B && bytes[i + 1] === 0x5C && bytes[i + 2] === 0x72
        && bytes[i + 3] === 0x74 && bytes[i + 4] === 0x66;
    /* eslint-enable security/detect-object-injection */
}

/**
 * Detects whether the input contains HTML or DOCX (OOXML/ZIP) content.
 *
 * @param {Uint8Array} bytes - The bytes.
 * @returns {boolean} The result.
 * @private
 */
export function isEpub(bytes: Uint8Array): boolean {
    if (bytes.length < 30 || bytes[0] !== 0x50 || bytes[1] !== 0x4B || bytes[2] !== 0x03 || bytes[3] !== 0x04) {
        return false;
    }
    const nameLength: number = bytes[26] | (bytes[27] << 8);
    const extraLength: number = bytes[28] | (bytes[29] << 8);
    const name: string = 'mimetype';
    const content: string = 'application/epub+zip';
    if (nameLength !== name.length || bytes.length < 30 + nameLength + extraLength + content.length) {
        return false;
    }
    const start: number = 30;
    for (let i: number = 0; i < name.length; i++) {
        // eslint-disable-next-line security/detect-object-injection
        if (bytes[start + i] !== name.charCodeAt(i)) {
            return false;
        }
    }
    const dataStart: number = start + nameLength + extraLength;
    for (let i: number = 0; i < content.length; i++) {
        // eslint-disable-next-line security/detect-object-injection
        if (bytes[dataStart + i] !== content.charCodeAt(i)) {
            return false;
        }
    }
    return true;
}

/**
 * Returns true when content that no other format claims can be read as plain text. Binary content (a control byte other
 * than tab, line feed, vertical tab, form feed and carriage return), markup (a first character `<`), RTF-like content
 * (`{\`) and PDF files are not plain text, so a damaged document of those formats is still rejected. Empty content is
 * plain text. Text with a UTF-16 byte order mark is checked after it is decoded.
 *
 * @param {Uint8Array} bytes - The binary content.
 * @returns {boolean} True for plain text.
 * @private
 */
export function isPlainText(bytes: Uint8Array): boolean {
    let text: string;
    if (bytes.length >= 2 && ((bytes[0] === 0xFF && bytes[1] === 0xFE) || (bytes[0] === 0xFE && bytes[1] === 0xFF))) {
        text = new TextDecoder(bytes[0] === 0xFF ? 'utf-16le' : 'utf-16be').decode(bytes);
    } else {
        // The bytes are only searched for ASCII characters, so the code page does not matter.
        text = new TextDecoder('windows-1252').decode(bytes);
        if (text.indexOf('\u00EF\u00BB\u00BF') === 0) {
            text = text.substring(3);
        }
    }
    // eslint-disable-next-line no-control-regex -- binary control characters are deliberately searched
    if (/[\u0000-\u0008\u000E-\u001F]/.test(text)) {
        return false;
    }
    const start: string = text.replace(/^[\uFEFF\s]+/, '');
    return start.charAt(0) !== '<' && start.indexOf('{\\') !== 0 && start.indexOf('%PDF-') !== 0;
}

/**
 * Detects whether the input contains HTML, DOCX (OOXML/ZIP), EPUB, RTF or WordML content.
 *
 * Detection strategy:
 * 1. Check for DOCX ZIP magic bytes (PK)
 * 2. Decode as UTF-8 and check for HTML start tags
 * 3. Return UNKNOWN if neither format detected
 *
 * @param {Uint8Array} bytes - The binary content to analyze
 * @returns {FormatType} The detected format: 'HTML', 'DOCX', or 'UNKNOWN'
 *
 * @private
 */
export function detectFormat(bytes: Uint8Array): FormatType {
    if (bytes.length === 0) {
        return 'unknown';
    }

    // Check for DOCX ZIP signature (PK)
    if (bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4B) {
        return 'docx';
    }

    // RTF signature, checked before the UTF-8/HTML path
    if (isRtf(bytes)) {
        return 'rtf';
    }

    // Word 2003 XML and Flat OPC are XML documents, so they are told apart from HTML by the root element
    if (isWordMl(bytes)) {
        return 'wordml';
    }

    // Try to decode as UTF-8 and detect HTML
    // Only the start of the content decides; a large body (for example an embedded font) is not decoded here.
    // The start is decoded as UTF-8, replacing bytes that are not valid, so an HTML fragment saved in a legacy code
    // page is recognized as well.
    const head: Uint8Array = bytes.subarray(0, 4096);
    let text: string;
    try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(head);
    } catch {
        text = new TextDecoder('utf-8', { fatal: false }).decode(head);
    }
    try {
        // A byte order mark, white space (also a no-break space), comments and an XML declaration may come first.
        const trimmed: string = stripMarkupPrologue(text).toLowerCase();

        // Common HTML document starts
        const htmlStarts: string[] = [
            '<!doctype',
            '<html',
            '<head',
            '<body',
            '<p',
            '<div',
            '<span',
            '<table',
            '<tr',
            '<td',
            '<th',
            '<ul',
            '<ol',
            '<li',
            '<img',
            '<a',
            '<h1',
            '<h2',
            '<h3',
            '<h4',
            '<h5',
            '<h6',
            '<section',
            '<article',
            '<header',
            '<footer',
            '<nav',
            '<form',
            '<button',
            '<label',
            '<input',
            '<textarea',
            '<select',
            '<br',
            '<hr',
            '<blockquote'
        ];

        if (htmlStarts.some((tag: string) => trimmed.startsWith(tag))) {
            return 'html';
        }

        // Generic XML-like tag detection: <tag...
        // This catches HTML fragments and other XML-like content
        if (/^<\s*[a-zA-Z][a-zA-Z0-9:-]*[\s>/]/.test(trimmed)) {
            return 'html';
        }

        // An HTML fragment may start with text: plain text followed by a recognizable tag, with no binary control bytes.
        // eslint-disable-next-line no-control-regex -- binary control bytes are deliberately excluded
        if (/^[^<\u0000-\u0008]*<\/?(p|div|span|br|ul|ol|li|table|tr|td|th|h[1-6]|b|i|u|strong|em|a|img|font|sub|sup|hr|blockquote|pre|code)[\s>/]/.test(trimmed)) {
            return 'html';
        }
    } catch {
        // Not text; likely another binary format
    }

    return 'unknown';
}

/**
 * Returns true for a WordML document: Word 2003 XML (`w:wordDocument`) or Flat OPC (`pkg:package`).
 * DocIO accepts both root elements for `FormatType.WordML`.
 *
 * @param {Uint8Array} bytes - The binary content.
 * @returns {boolean} True for WordML content.
 * @private
 */
function isWordMl(bytes: Uint8Array): boolean {
    const head: Uint8Array = bytes.subarray(0, 8192);
    let text: string;
    if (head.length >= 2 && ((head[0] === 0xFF && head[1] === 0xFE) || (head[0] === 0xFE && head[1] === 0xFF))) {
        text = new TextDecoder(head[0] === 0xFF ? 'utf-16le' : 'utf-16be').decode(head);
    } else {
        text = new TextDecoder('utf-8', { fatal: false }).decode(head);
    }
    let rest: string = text.replace(/^[\uFEFF\s]+/, '');
    for (;;) {
        const before: string = rest;
        // A DOCTYPE is skipped here so the XML parser, which rejects DTDs, reports it instead of the file being read as HTML.
        rest = rest.replace(/^<\?[\s\S]*?\?>\s*/, '').replace(/^<!--[\s\S]*?-->\s*/, '');
        rest = skipDoctype(rest);
        if (rest === before) {
            break;
        }
    }
    const name: RegExpExecArray | null = /^<([\w.:-]+)/.exec(rest);
    const end: number = rest.indexOf('>');
    if (name === null || end < 0) {
        return false;
    }
    const localName: string = name[1].slice(name[1].lastIndexOf(':') + 1);
    const tag: string = rest.slice(0, end + 1);
    if (localName === 'wordDocument') {
        return tag.indexOf('word/2003/wordml') >= 0;
    }
    return localName === 'package' && tag.indexOf('schemas.microsoft.com/office/2006/xmlPackage') >= 0;
}

function skipDoctype(text: string): string {
    if (!/^<!DOCTYPE/i.test(text)) {
        return text;
    }
    const subset: number = text.indexOf('[');
    const first: number = text.indexOf('>');
    let end: number = first;
    if (subset >= 0 && subset < first) {
        const close: number = text.indexOf(']', subset);
        end = close < 0 ? -1 : text.indexOf('>', close);
    }
    return end < 0 ? text : text.slice(end + 1).replace(/^\s+/, '');
}

function stripMarkupPrologue(text: string): string {
    let rest: string = text.replace(/^[﻿\s ​]+/, '');
    for (;;) {
        const before: string = rest;
        rest = rest.replace(/^<\?xml[\s\S]*?\?>[﻿\s ]*/i, '').replace(/^<!--[\s\S]*?-->[﻿\s ]*/, '');
        if (rest === before) {
            return rest;
        }
    }
}
