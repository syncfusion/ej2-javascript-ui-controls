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
export type FormatType = 'html' | 'docx' | 'unknown';

/**
 * Detects whether the input contains HTML or DOCX (OOXML/ZIP) content.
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
        if (/^[^<\u0000-\u0008]*<\/?(p|div|span|br|ul|ol|li|table|tr|td|th|h[1-6]|b|i|u|strong|em|a|img|font|sub|sup|hr|blockquote|pre|code)[\s>/]/.test(trimmed)) {
            return 'html';
        }
    } catch {
        // Not text; likely another binary format
    }

    return 'unknown';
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
