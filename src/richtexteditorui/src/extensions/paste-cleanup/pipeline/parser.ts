/**
 * Inert HTML parsing and bounded string pre-processing.
 *
 * `DOMParser` documents have no browsing context: scripts never run, images and
 * style sheets are never fetched and event handlers never fire. Clipboard HTML is
 * therefore only ever materialised inside such a document and is never inserted
 * into the live editor DOM by the pipeline.
 */

let sharedParser: DOMParser | null = null;

/**
 * Parses HTML into the body of an inert document.
 *
 * @param {string} html - HTML string.
 * @returns {HTMLElement} Body element of the inert document.
 * @hidden
 */
export function parseInert(html: string): HTMLElement {
    if (!sharedParser) {
        sharedParser = new DOMParser();
    }
    const doc: Document = sharedParser.parseFromString('<!DOCTYPE html><html><body>' + (html || '') + '</body></html>', 'text/html');
    return doc.body;
}

/**
 * Removes HTML comments (including Office conditional comments) with a single
 * linear scan. Comments carry no content but can be very large in Office HTML.
 * Office "downlevel-revealed" markers (`<![if ...]>` / `<![endif]>`) are kept
 * because the Word list normalizer uses them to locate list markers.
 *
 * @param {string} html - HTML string.
 * @returns {string} HTML without comments.
 * @hidden
 */
export function stripComments(html: string): string {
    if (!html || html.indexOf('<!--') === -1) {
        return html;
    }
    const parts: string[] = [];
    let cursor: number = 0;
    for (;;) {
        const open: number = html.indexOf('<!--', cursor);
        if (open === -1) {
            parts.push(html.slice(cursor));
            break;
        }
        parts.push(html.slice(cursor, open));
        const close: number = html.indexOf('-->', open + 4);
        if (close === -1) {
            // Unterminated comment: drop the remainder, like the HTML parser would.
            break;
        }
        cursor = close + 3;
    }
    return parts.join('');
}

/**
 * Extracts the contents of every `<style>` element from raw HTML with bounded
 * `indexOf` scans (no regular expression over the whole document).
 *
 * @param {string} html - Raw clipboard HTML.
 * @param {number} [limit] - Maximum number of style characters returned. Defaults to 512 KB.
 * @returns {string} Concatenated style sheet text.
 * @hidden
 */
export function extractStyleText(html: string, limit: number = 524288): string {
    if (!html) {
        return '';
    }
    const lower: string = html.length > 2097152 ? html.slice(0, 2097152).toLowerCase() : html.toLowerCase();
    const chunks: string[] = [];
    let total: number = 0;
    let cursor: number = 0;
    for (;;) {
        const open: number = lower.indexOf('<style', cursor);
        if (open === -1) {
            break;
        }
        const tagEnd: number = lower.indexOf('>', open);
        if (tagEnd === -1) {
            break;
        }
        const close: number = lower.indexOf('</style', tagEnd);
        const end: number = close === -1 ? lower.length : close;
        const text: string = html.slice(tagEnd + 1, end);
        chunks.push(text);
        total += text.length;
        if (total >= limit || close === -1) {
            break;
        }
        cursor = close + 7;
    }
    const joined: string = chunks.join('\n');
    return joined.length > limit ? joined.slice(0, limit) : joined;
}

/**
 * Reads the absolute base URL of the copied document from a `<base href>` element
 * in the raw HTML, if present.
 *
 * @param {string} head - Lower-cased head of the raw HTML.
 * @param {string} html - Raw HTML (original case).
 * @returns {string} Absolute `http(s)` base URL or an empty string.
 * @hidden
 */
export function extractBaseUrl(head: string, html: string): string {
    const index: number = head.indexOf('<base ');
    if (index === -1) {
        return '';
    }
    const end: number = head.indexOf('>', index);
    const tag: string = html.slice(index, end === -1 ? index + 512 : end);
    const match: RegExpMatchArray | null = /href\s*=\s*["']?([^"'\s>]+)/i.exec(tag);
    if (!match) {
        return '';
    }
    return /^https?:\/\//i.test(match[1]) ? match[1] : '';
}
