/**
 * Markdown detection and conversion for plain-text pastes.
 *
 * Detection is bounded (first `DETECT_LINES` lines) and conservative: plain
 * prose is never converted. Conversion processes the text line by line and
 * escapes every character before inline rules run, so Markdown can never
 * inject raw HTML. The produced HTML still passes through the final sanitizer
 * (link and image URLs are validated there).
 */

import { escapeHtml } from './dom-utils';
import { normalizeLineEndings } from './plain-text';

/** Number of lines inspected by the detector. */
const DETECT_LINES: number = 200;

/**
 * Minimum confidence at which the pipeline converts text as Markdown.
 *
 * @hidden
 */
export const MARKDOWN_THRESHOLD: number = 0.6;

const FENCE: RegExp = /^\s{0,3}(```+|~~~+)\s*([a-z0-9+#._-]*)\s*$/i;
const HEADING: RegExp = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;
const BULLET: RegExp = /^(\s*)([-*+])\s+(.*)$/;
const ORDERED: RegExp = /^(\s*)(\d{1,9})[.)]\s+(.*)$/;
const TASK: RegExp = /^\[([ xX])\]\s+(.*)$/;
const QUOTE: RegExp = /^\s{0,3}>\s?(.*)$/;

/**
 * Tests for a thematic break (`***`, `- - -`, `___`) with at most three spaces of indent.
 *
 * @param {string} line - Source line.
 * @returns {boolean} True for a horizontal rule.
 */
function isRule(line: string): boolean {
    if (!/^ {0,3}[*_-]/.test(line)) {
        return false;
    }
    const compact: string = line.replace(/\s/g, '');
    return /^(\*{3,}|-{3,}|_{3,})$/.test(compact);
}

/**
 * Tests for a GFM table delimiter row (`| --- | :-: |`).
 *
 * @param {string} line - Source line.
 * @returns {boolean} True for a delimiter row.
 */
function isTableSeparator(line: string): boolean {
    let body: string = line.trim();
    if (body.charAt(0) === '|') {
        body = body.slice(1);
    }
    if (body.charAt(body.length - 1) === '|') {
        body = body.slice(0, -1);
    }
    if (!body) {
        return false;
    }
    const cells: string[] = body.split('|');
    for (let c: number = 0; c < cells.length; c++) {
        if (!/^:?-{3,}:?$/.test(cells[c as number].trim())) {
            return false;
        }
    }
    return true;
}

/**
 * Tests for a closing code fence made of the opening marker character.
 *
 * @param {string} line - Source line.
 * @param {string} marker - Fence character (backtick or tilde).
 * @returns {boolean} True when the line closes the fence.
 */
function isClosingFence(line: string, marker: string): boolean {
    const body: string = line.replace(/^ {0,3}/, '').replace(/\s+$/, '');
    return body.length >= 3 && body.split(marker).join('') === '';
}

/**
 * Returns a confidence (0-1) that the text is Markdown.
 *
 * @param {string} text - Plain text.
 * @returns {number} Confidence.
 * @hidden
 */
export function detectMarkdown(text: string): number {
    if (!text || text.length < 3) {
        return 0;
    }
    const lines: string[] = normalizeLineEndings(text.length > 65536 ? text.slice(0, 65536) : text).split('\n', DETECT_LINES);
    let strong: number = 0;
    let medium: number = 0;
    let listLines: number = 0;
    for (let i: number = 0; i < lines.length; i++) {
        const line: string = lines[i as number];
        if (FENCE.test(line)) {
            strong++;
        } else if (HEADING.test(line)) {
            strong++;
        } else if (isTableSeparator(line) && line.indexOf('|') !== -1 && i > 0 && lines[i - 1].indexOf('|') !== -1) {
            strong += 2;
        } else if (BULLET.test(line) || ORDERED.test(line)) {
            listLines++;
            const bullet: RegExpMatchArray | null = BULLET.exec(line);
            if (bullet && TASK.test(bullet[3])) {
                strong++;
            }
        } else if (QUOTE.test(line) && line.trim().length > 1) {
            medium++;
        }
        if (/!?\[[^\]\n]{1,200}\]\((https?:|mailto:|\/)[^)\s]{1,2000}\)/.test(line)) {
            strong++;
        }
        if (/\*\*[^*\n]{1,200}\*\*|__[^_\n]{1,200}__/.test(line)) {
            medium++;
        }
        if (/`[^`\n]{1,200}`/.test(line)) {
            medium++;
        }
    }
    if (listLines >= 2) {
        medium += 2;
    }
    if (strong >= 2 || (strong >= 1 && medium >= 1)) {
        return 0.9;
    }
    if (strong === 1) {
        return 0.7;
    }
    if (medium >= 3) {
        return 0.65;
    }
    return medium > 0 ? 0.3 : 0;
}

/**
 * Converts inline Markdown on an already-escaped line.
 *
 * @param {string} escaped - Escaped text.
 * @returns {string} HTML.
 * @hidden
 */
export function convertInline(escaped: string): string {
    const codes: string[] = [];
    let html: string = escaped.replace(/`([^`\n]{1,2000})`/g, (_m: string, code: string): string => {
        codes.push('<code>' + code + '</code>');
        return '\u0000' + (codes.length - 1) + '\u0000';
    });
    html = html.replace(/!\[([^\]\n]{0,500})\]\(([^)\s]{1,4000})[^)\n]{0,220}\)/g,
                        (_m: string, alt: string, src: string): string => '<img src="' + src + '" alt="' + alt + '">');
    html = html.replace(/\[([^\]\n]{1,500})\]\(([^)\s]{1,4000})[^)\n]{0,220}\)/g,
                        (_m: string, label: string, href: string): string => '<a href="' + href + '">' + label + '</a>');
    html = html.replace(/&lt;(https?:\/\/[^\s&]{1,2000})&gt;/g, (_m: string, url: string): string => '<a href="' + url + '">' + url + '</a>');
    html = html.replace(/\*\*([^*\n]{1,2000}?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/(^|[^\w])__([^_\n]{1,2000}?)__(?=[^\w]|$)/g, '$1<strong>$2</strong>');
    html = html.replace(/~~([^~\n]{1,2000}?)~~/g, '<s>$1</s>');
    html = html.replace(/(^|[^*\w])\*([^*\s][^*\n]{0,2000}?)\*(?=[^*\w]|$)/g, '$1<em>$2</em>');
    html = html.replace(/(^|[^\w])_([^_\s][^_\n]{0,2000}?)_(?=[^\w]|$)/g, '$1<em>$2</em>');
    // why: the control characters are the placeholder marker format itself
    // eslint-disable-next-line no-control-regex
    return html.replace(/\u0000(\d+)\u0000/g, (_m: string, index: string): string => codes[parseInt(index, 10)]);
}

/** Open list on the nesting stack. */
interface IListFrame {
    readonly indent: number;
    readonly tag: string;
    readonly task: boolean;
}

/**
 * Splits a table row into cells.
 *
 * @param {string} line - Row line.
 * @returns {string[]} Cell contents.
 */
function splitRow(line: string): string[] {
    let trimmed: string = line.trim();
    if (trimmed.charAt(0) === '|') {
        trimmed = trimmed.slice(1);
    }
    if (trimmed.charAt(trimmed.length - 1) === '|') {
        trimmed = trimmed.slice(0, -1);
    }
    return trimmed.split('|');
}

/**
 * Converts Markdown text into HTML understood by the editor schema.
 *
 * @param {string} text - Markdown text.
 * @returns {string} HTML.
 * @hidden
 */
export function markdownToHtml(text: string): string {
    const lines: string[] = normalizeLineEndings(text).split('\n');
    const out: string[] = [];
    const lists: IListFrame[] = [];
    let paragraph: string[] = [];
    const flushParagraph: () => void = (): void => {
        if (paragraph.length) {
            out.push('<p>' + paragraph.join('') + '</p>');
            paragraph = [];
        }
    };
    const closeLists: (indent: number) => void = (indent: number): void => {
        while (lists.length && lists[lists.length - 1].indent >= indent) {
            out.push('</li></' + lists.pop().tag + '>');
        }
    };
    let i: number = 0;
    while (i < lines.length) {
        const line: string = lines[i as number];
        const fence: RegExpMatchArray | null = FENCE.exec(line);
        if (fence) {
            flushParagraph();
            closeLists(0);
            const marker: string = fence[1].charAt(0);
            const code: string[] = [];
            i++;
            while (i < lines.length && !isClosingFence(lines[i as number], marker)) {
                code.push(escapeHtml(lines[i as number]));
                i++;
            }
            i++;
            const language: string = fence[2] ? ' class="language-' + escapeHtml(fence[2].toLowerCase()) + '"' : '';
            out.push('<pre><code' + language + '>' + code.join('\n') + '</code></pre>');
            continue;
        }
        if (!line.trim()) {
            flushParagraph();
            closeLists(0);
            i++;
            continue;
        }
        const heading: RegExpMatchArray | null = HEADING.exec(line);
        if (heading) {
            flushParagraph();
            closeLists(0);
            const level: number = heading[1].length;
            out.push('<h' + level + '>' + convertInline(escapeHtml(heading[2])) + '</h' + level + '>');
            i++;
            continue;
        }
        if (isRule(line) && !paragraph.length) {
            closeLists(0);
            out.push('<hr>');
            i++;
            continue;
        }
        if (line.indexOf('|') !== -1 && i + 1 < lines.length && isTableSeparator(lines[i + 1]) && lines[i + 1].indexOf('-') !== -1) {
            flushParagraph();
            closeLists(0);
            const header: string[] = splitRow(line);
            const rows: string[] = ['<tr>' + header.map((cell: string): string => '<th>' + convertInline(escapeHtml(cell.trim())) + '</th>').join('') + '</tr>'];
            i += 2;
            while (i < lines.length && lines[i as number].indexOf('|') !== -1 && lines[i as number].trim()) {
                const cells: string[] = splitRow(lines[i as number]);
                rows.push('<tr>' + cells.map((cell: string): string => '<td>' + convertInline(escapeHtml(cell.trim())) + '</td>').join('') + '</tr>');
                i++;
            }
            out.push('<table><tbody>' + rows.join('') + '</tbody></table>');
            continue;
        }
        const quote: RegExpMatchArray | null = QUOTE.exec(line);
        if (quote) {
            flushParagraph();
            closeLists(0);
            const inner: string[] = [];
            while (i < lines.length) {
                const match: RegExpMatchArray | null = QUOTE.exec(lines[i as number]);
                if (!match) {
                    break;
                }
                inner.push(match[1]);
                i++;
            }
            out.push('<blockquote>' + markdownToHtml(inner.join('\n')) + '</blockquote>');
            continue;
        }
        const bullet: RegExpMatchArray | null = BULLET.exec(line);
        const ordered: RegExpMatchArray | null = bullet ? null : ORDERED.exec(line);
        if (bullet || ordered) {
            flushParagraph();
            const match: RegExpMatchArray = (bullet || ordered) as RegExpMatchArray;
            const indent: number = match[1].replace(/\t/g, '    ').length;
            let content: string = match[3];
            const task: RegExpMatchArray | null = bullet ? TASK.exec(content) : null;
            const tag: string = bullet ? 'ul' : 'ol';
            const top: IListFrame | undefined = lists[lists.length - 1];
            if (top && indent < top.indent) {
                closeLists(indent + 1);
            }
            const current: IListFrame | undefined = lists[lists.length - 1];
            if (current && current.indent === indent && (current.tag !== tag || current.task !== !!task)) {
                closeLists(indent);
            }
            const active: IListFrame | undefined = lists[lists.length - 1];
            if (!active || indent > active.indent) {
                const attrs: string = task ? ' data-type="taskList"' :
                    (ordered && match[2] !== '1' ? ' start="' + parseInt(match[2], 10) + '"' : '');
                out.push('<' + tag + attrs + '>');
                lists.push({ indent: indent, tag: tag, task: !!task });
            } else {
                out.push('</li>');
            }
            if (task) {
                content = task[2];
                out.push('<li data-type="taskItem" data-checked="' + (task[1] !== ' ') + '"><p>' + convertInline(escapeHtml(content)) + '</p>');
            } else {
                out.push('<li><p>' + convertInline(escapeHtml(content)) + '</p>');
            }
            i++;
            continue;
        }
        if (lists.length && /^\s+\S/.test(line)) {
            // Lazy continuation of a list item.
            out.push('<p>' + convertInline(escapeHtml(line.trim())) + '</p>');
            i++;
            continue;
        }
        closeLists(0);
        const hardBreak: boolean = / {2,}$/.test(line);
        paragraph.push((paragraph.length ? (paragraph[paragraph.length - 1].slice(-4) === '<br>' ? '' : ' ') : '') +
            convertInline(escapeHtml(line.trim())) + (hardBreak ? '<br>' : ''));
        i++;
    }
    flushParagraph();
    closeLists(0);
    return out.join('');
}
