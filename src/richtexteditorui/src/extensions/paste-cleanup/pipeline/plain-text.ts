/**
 * Plain-text handling.
 *
 * Converts text into the editor's paragraph structure without parsing it as
 * HTML: every character is escaped, line endings are normalized, each line
 * becomes a paragraph, and runs of spaces and tabs are preserved with
 * non-breaking spaces so the schema parser does not collapse them.
 */

import { escapeHtml, isBlock } from './dom-utils';

/**
 * Number of non-breaking spaces used for one tab character.
 *
 * @hidden
 */
export const TAB_WIDTH: number = 4;

/**
 * Normalizes line endings to `\n` and removes a trailing line break.
 *
 * @param {string} text - Raw text.
 * @returns {string} Normalized text.
 * @hidden
 */
export function normalizeLineEndings(text: string): string {
    return (text || '').replace(/\r\n?/g, '\n').replace(/\u2028|\u2029/g, '\n');
}

/**
 * Escapes one line and preserves meaningful whitespace.
 *
 * @param {string} line - Line without line breaks.
 * @returns {string} HTML-safe line.
 * @hidden
 */
export function escapeLine(line: string): string {
    let html: string = escapeHtml(line);
    if (html.indexOf('\t') !== -1) {
        let tab: string = '';
        for (let i: number = 0; i < TAB_WIDTH; i++) {
            tab += '\u00a0';
        }
        html = html.replace(/\t/g, tab);
    }
    // Keep runs of spaces: every second space becomes a non-breaking space.
    html = html.replace(/ {2,}/g, (run: string): string => {
        let out: string = '';
        for (let i: number = 0; i < run.length; i++) {
            out += (i % 2 === 0) ? '\u00a0' : ' ';
        }
        return out;
    });
    // A leading or trailing single space would be collapsed by the parser.
    html = html.replace(/^ /, '\u00a0').replace(/ $/, '\u00a0');
    return html;
}

/**
 * Converts plain text into paragraph HTML. Empty lines become empty paragraphs.
 *
 * @param {string} text - Raw text.
 * @returns {string} HTML string.
 * @hidden
 */
export function plainTextToHtml(text: string): string {
    const normalized: string = normalizeLineEndings(text).replace(/\n$/, '');
    if (!normalized) {
        return '';
    }
    const lines: string[] = normalized.split('\n');
    const parts: string[] = new Array(lines.length);
    for (let i: number = 0; i < lines.length; i++) {
        const line: string = lines[i as number];
        parts[i as number] = line.length ? '<p>' + escapeLine(line) + '</p>' : '<p><br></p>';
    }
    return parts.join('');
}

/**
 * Derives readable text from an inert HTML tree. Blocks and rows end with a line
 * break, table cells are separated by tabs, list items keep their order.
 *
 * @param {Node} root - Root node.
 * @returns {string} Text.
 * @hidden
 */
export function htmlToText(root: Node): string {
    const out: string[] = [];
    const visit: (node: Node) => void = (node: Node): void => {
        if (node.nodeType === 3) {
            out.push((node.nodeValue || '').replace(/[\r\n]+/g, ' '));
            return;
        }
        if (node.nodeType !== 1) {
            return;
        }
        const element: Element = node as Element;
        const tag: string = element.tagName.toLowerCase();
        if (tag === 'script' || tag === 'style' || tag === 'head' || tag === 'title') {
            return;
        }
        if (tag === 'br') {
            out.push('\n');
            return;
        }
        if (tag === 'img') {
            const alt: string = element.getAttribute('alt') || '';
            if (alt) {
                out.push(alt);
            }
            return;
        }
        for (let child: Node | null = element.firstChild; child; child = child.nextSibling) {
            visit(child);
        }
        if (tag === 'td' || tag === 'th') {
            if (element.nextElementSibling) {
                out.push('\t');
            }
        } else if (tag === 'tr' || isBlock(element)) {
            if (out.length && out[out.length - 1] !== '\n') {
                out.push('\n');
            }
        }
    };
    visit(root);
    return out.join('').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '');
}
