/**
 * Security utilities (source spec 12-core-runtime.md §8, SEC-01/02/06).
 */
import { SensitiveHit, Segment } from './types';

/**
 * Escapes text for HTML text and attribute contexts.
 *
 * @param {string} s - Text.
 * @returns {string} Escaped text.
 */
export function escapeHtml(s: string): string {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, (c: string): string => {
        return c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;';
    });
}

/**
 * Decodes the HTML character references that Markdown source may contain.
 *
 * @param {string} s - Text.
 * @returns {string} Decoded text.
 */
export function decodeEntities(s: string): string {
    return s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|amp|lt|gt|quot|apos|nbsp);/gi, (m: string, e: string): string => {
        const text: string = e.toLowerCase();
        if (text[0] === '#') {
            const code: number = text[1] === 'x' ? parseInt(text.slice(2), 16) : parseInt(text.slice(1), 10);
            return code > 0 && code < 0x110000 ? String.fromCodePoint ? String.fromCodePoint(code) : String.fromCharCode(code) : m;
        }
        return text === 'amp' ? '&' : text === 'lt' ? '<' : text === 'gt' ? '>' : text === 'quot' ? '"' : text === 'apos' ? '\'' : ' ';
    });
}

/**
 * True for http(s) URLs only.
 *
 * @param {string} url - URL.
 * @returns {boolean} Safe.
 */
export function isSafeUrl(url: string): boolean {
    const text2: string = decodeEntities(String(url || '')).trim();
    // eslint-disable-next-line no-control-regex -- control characters are refused in URLs
    return /^https?:\/\/[^\s/?#]+/i.test(text2) && !/[\u0000-\u001f]/.test(text2);
}

/**
 * Host name of an http(s) URL.
 *
 * @param {string} url - URL.
 * @returns {string} Host or ''.
 */
export function hostOf(url: string): string {
    // eslint-disable-next-line security/detect-unsafe-regex -- runs on one URL
    const node: RegExpMatchArray = /^https?:\/\/(?:[^@/?#]*@)?([^/?#:]+)/i.exec(String(url || '').trim());
    return node ? node[1].toLowerCase() : '';
}

/**
 * Whether opening the URL needs the external-link confirmation.
 *
 * @param {string} url - URL.
 * @param {boolean} confirmExternalLinks - Property value.
 * @param {string[]} trustedDomains - Trusted hosts (exact or subdomain).
 * @returns {boolean | null} null when the URL is unsafe.
 */
export function needsConfirmation(url: string, confirmExternalLinks: boolean, trustedDomains: string[]): boolean | null {
    if (!isSafeUrl(url)) {
        return null;
    }
    if (!confirmExternalLinks) {
        return false;
    }
    const host: string = hostOf(url);
    for (const data of trustedDomains || []) {
        const t: string = data.toLowerCase();
        if (host === t || host.slice(-(t.length + 1)) === '.' + t) {
            return false;
        }
    }
    return true;
}

/**
 * Luhn checksum over the digits of a candidate card number (13–19 digits).
 *
 * @param {string} s - Candidate.
 * @returns {boolean} Valid.
 */
export function luhn(s: string): boolean {
    const text3: string = s.replace(/\D/g, '');
    if (text3.length < 13 || text3.length > 19) {
        return false;
    }
    let sum: number = 0;
    let alt: boolean = false;
    for (let index: number = text3.length - 1; index >= 0; index--) {
        let index2: number = +text3[index as number];
        if (alt) {
            index2 *= 2;
            if (index2 > 9) {
                index2 -= 9;
            }
        }
        sum += index2;
        alt = !alt;
    }
    return sum % 10 === 0;
}

interface SensitiveRule {
    id: 'card' | 'key' | 'secret';
    source: string;
    flags: string;
    check?: (m: string) => boolean;
    tag: string;
}

const RULES: SensitiveRule[] = [
    { id: 'card', source: '\\b(?:\\d[ -]?){12,18}\\d\\b', flags: 'g', check: luhn, tag: '[REDACTED CARD]' },
    {
        id: 'key', flags: 'g', tag: '[REDACTED KEY]',
        source: '\\b(?:sk|pk|rk)[-_](?:live|test|proj)[-_][A-Za-z0-9]{12,}\\b|\\bAKIA[0-9A-Z]{16}\\b|' +
            '\\bgh[pousr]_[A-Za-z0-9]{20,}\\b|\\bxox[abprs]-[A-Za-z0-9-]{10,}\\b'
    },
    { id: 'secret', source: '\\b(pass(?:word)?|pwd|secret)\\s*[:=]\\s*\\S+', flags: 'gi', tag: '$1: [REDACTED]' }
];

/**
 * Distinct sensitive-data types found in text, in rule order.
 *
 * @param {string} text - Text.
 * @returns {SensitiveHit[]} Hits.
 */
export function scanSensitive(text: string): SensitiveHit[] {
    const hits: SensitiveHit[] = [];
    for (const result of RULES) {
        // eslint-disable-next-line security/detect-non-literal-regexp -- patterns come from the fixed redaction table above
        const re: RegExp = new RegExp(result.source, result.flags);
        let match: RegExpExecArray = re.exec(text);
        while (match) {
            if (!result.check || result.check(match[0])) {
                hits.push({ id: result.id });
                break;
            }
            match = re.exec(text);
        }
    }
    return hits;
}

/**
 * Replaces sensitive data with redaction tags.
 *
 * @param {string} text - Text.
 * @returns {Object} Redacted text and replacement count.
 */
export function redactText(text: string): { text: string; count: number } {
    let count: number = 0;
    for (const result2 of RULES) {
        // eslint-disable-next-line security/detect-non-literal-regexp -- patterns come from the fixed redaction table above
        text = text.replace(new RegExp(result2.source, result2.flags), (all: string, g1: string): string => {
            if (result2.check && !result2.check(all)) {
                return all;
            }
            count++;
            return result2.tag.replace('$1', typeof g1 === 'string' ? g1 : '');
        });
    }
    return { text: text, count: count };
}

/**
 * Sensitive-data types found in the text of segments. Each run of adjacent text segments is one unit and mention
 * chips are boundaries, exactly as in `redactSegments`, so everything reported can also be redacted.
 *
 * @param {Segment[]} segs - Segments.
 * @param {string[]} extra - Further texts to scan (quote).
 * @returns {SensitiveHit[]} Distinct hits, in rule order.
 */
export function scanSegments(segs: Segment[], extra?: string[]): SensitiveHit[] {
    const texts: string[] = textRuns(segs).map((r: { text: string }): string => r.text)
        .concat((extra || []).filter((x: string): boolean => !!x));
    const found: { [id: string]: boolean } = {};
    for (const state of texts) {
        for (const hit of scanSensitive(state)) {
            found[hit.id] = true;
        }
    }
    return RULES.filter((r: SensitiveRule): boolean => !!found[r.id]).map((r: SensitiveRule): SensitiveHit => ({ id: r.id }));
}

/**
 * Replaces sensitive data in the text of segments (runs of adjacent text segments are redacted as one text; chips are kept).
 *
 * @param {Segment[]} segs - Segments.
 * @returns {Object} Redacted segments and replacement count.
 */
export function redactSegments(segs: Segment[]): { segments: Segment[]; count: number } {
    let count: number = 0;
    const out: Segment[] = [];
    let index: number = 0;
    const list: Segment[] = segs || [];
    while (index < list.length) {
        if (list[index as number].type !== 'text') {
            out.push(list[index as number]);
            index++;
            continue;
        }
        let text: string = '';
        const first: Segment = list[index as number];
        while (index < list.length && list[index as number].type === 'text') {
            text += list[index as number].text || '';
            index++;
        }
        const result3: { text: string; count: number } = redactText(text);
        count += result3.count;
        out.push(Object.assign({}, first, { text: result3.text }));
    }
    return { segments: count ? out : list.slice(), count: count };
}

/**
 * Runs of adjacent text segments joined into one text each.
 *
 * @param {Segment[]} segs - Segments.
 * @returns {Object[]} Runs.
 */
function textRuns(segs: Segment[]): { text: string }[] {
    const out: { text: string }[] = [];
    let cur: { text: string } = null;
    for (const state2 of segs || []) {
        if (state2.type === 'text') {
            if (!cur) {
                cur = { text: '' };
                out.push(cur);
            }
            cur.text += state2.text || '';
        } else {
            cur = null;
        }
    }
    return out;
}

/**
 * True for files whose text content is read (sent to the model by the built-in providers and scanned for sensitive data).
 *
 * @param {string} name - File name.
 * @param {string} type - MIME type.
 * @returns {boolean} Text file.
 */
export function isTextFile(name: string, type: string): boolean {
    return /^text\/|json|xml|csv|markdown|javascript|typescript|yaml/.test(type || '') ||
        /\.(txt|md|csv|tsv|json|xml|html|css|js|ts|py|java|cs|sql|yaml|yml|log|ini|env|conf)$/i.test(name || '');
}

const ALLOWED_TAGS: string[] = ['div', 'span', 'p', 'br', 'strong', 'em', 'del', 'code', 'pre', 'a', 'ul', 'ol', 'li',
    'blockquote', 'hr', 'h2', 'h3', 'h4', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'button', 'svg', 'path', 'circle', 'rect'];
const ALLOWED_ATTRS: string[] = ['class', 'href', 'target', 'rel', 'type', 'aria-label', 'aria-hidden', 'role', 'title',
    'viewBox', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'd', 'cx', 'cy', 'r', 'x', 'y', 'width',
    'height', 'rx', 'focusable', 'data-size', 'data-directional'];

/**
 * Removes every element and attribute outside the SEC-01 allowlist from a rendered fragment.
 * Defense in depth: renderer output is already safe by construction.
 *
 * @param {HTMLElement} root - Container whose children are cleaned in place.
 * @returns {void}
 */
export function sanitizeTree(root: Element): void {
    const all: Element[] = Array.prototype.slice.call(root.querySelectorAll('*'));
    for (const node of all) {
        const tag: string = node.tagName.toLowerCase();
        if (ALLOWED_TAGS.indexOf(tag) < 0) {
            node.parentNode.replaceChild(document.createTextNode(node.textContent || ''), node);
            continue;
        }
        const attrs: Attr[] = Array.prototype.slice.call(node.attributes);
        for (const item of attrs) {
            const name: string = item.name;
            const ok: boolean = ALLOWED_ATTRS.indexOf(name) > -1 || name.indexOf('data-assist-') === 0;
            if (!ok || (name === 'href' && !isSafeUrl(item.value))) {
                node.removeAttribute(name);
            }
        }
    }
}
