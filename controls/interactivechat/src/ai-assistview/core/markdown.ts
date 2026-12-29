/**
 * Markdown → safe HTML string (source spec 12-core-runtime.md §6). Pure: never calls KaTeX or Mermaid.
 * Raw HTML is always rendered as text; links are http/https only; images render as their alt text.
 */
import { escapeHtml, decodeEntities, isSafeUrl } from './security';
import { hash, resolveSource, sourceDomain, sourceNumber } from './format';
import { Source } from './types';

export interface MarkdownOptions {
    /** Sources of the message; `[n]` markers that match one become citation chips. */
    sources?: Source[];
    /** True while the message is running (unclosed fences render as pending placeholders). */
    streaming?: boolean;
    /** Render citation chips (`showInlineCitations`). */
    citations?: boolean;
    /** String formatter. */
    t: (key: string, args?: { [key: string]: string | number }) => string;
}

const P: string = 'e-assist-';
const NUL: string = '\u0000';

const KEYWORDS: string[] = ('const let var function return if else for while async await import from export class new throw try ' +
    'catch type interface extends implements def in is not None True False null undefined true false print lambda SELECT FROM ' +
    'WHERE GROUP BY ORDER JOIN LEFT INNER ON AS AND OR SUM COUNT AVG ROUND DESC ASC LIMIT WITH CASE WHEN THEN END DISTINCT DATE ' +
    'INTERVAL').split(' ');

/**
 * Syntax-highlights code (source spec §6.4 algorithm). Output is escaped HTML.
 *
 * @param {string} code - Raw code.
 * @param {string} lang - Language id.
 * @returns {string} HTML.
 */
export function highlight(code: string, lang?: string): string {
    lang = (lang || '').toLowerCase();
    if (lang === 'diff' || lang === 'patch') {
        return code.split('\n').map((l: string): string => {
            const text: string = l.indexOf('@@') === 0 ? 'hunk' : (l[0] === '+' && l.indexOf('+++') !== 0) ? 'add' :
                (l[0] === '-' && l.indexOf('---') !== 0) ? 'del' : '';
            return text ? '<span class="' + P + 'dl-' + text + '">' + escapeHtml(l) + '</span>' : escapeHtml(l);
        }).join('\n');
    }
    const hashComment: boolean = /^(py|python|sh|bash|yaml|yml|toml)$/.test(lang);
    const sqlComment: boolean = lang === 'sql';
    let out: string = '';
    let plain: string = '';
    let index: number = 0;
    const index2: number = code.length;
    const emit: (cls: string, text: string) => void = (cls: string, text: string): void => {
        out += escapeHtml(plain);
        plain = '';
        out += '<span class="' + P + 'tk-' + cls + '">' + escapeHtml(text) + '</span>';
    };
    while (index < index2) {
        const ch: string = code[index as number];
        const rest2: string = code.substr(index, 2);
        // 1. comments
        if ((hashComment && ch === '#') || (sqlComment && rest2 === '--') || (!hashComment && !sqlComment && rest2 === '//')) {
            const end: number = code.indexOf('\n', index);
            const stop: number = end < 0 ? index2 : end;
            emit('c', code.slice(index, stop));
            index = stop;
            continue;
        }
        if (!hashComment && !sqlComment && rest2 === '/*') {
            const end: number = code.indexOf('*/', index + 2);
            const stop: number = end < 0 ? index2 : end + 2;
            emit('c', code.slice(index, stop));
            index = stop;
            continue;
        }
        // 2. strings
        if (ch === '"' || ch === '\'' || ch === '`') {
            let index3: number = index + 1;
            while (index3 < index2) {
                const text2: string = code[index3 as number];
                if (text2 === '\\') { index3 += 2; continue; }
                if (text2 === ch) { index3++; break; }
                if (text2 === '\n' && ch !== '`') { break; }
                index3++;
            }
            index3 = Math.min(index3, index2);
            emit('s', code.slice(index, index3));
            index = index3;
            continue;
        }
        const prev: string = index > 0 ? code[index - 1] : '';
        // 3. numbers at a word boundary
        if (/\d/.test(ch) && !/[\w$]/.test(prev)) {
            // eslint-disable-next-line security/detect-unsafe-regex -- runs on one line of text at a time
            const match: RegExpExecArray = /^\d[\d_]*(\.\d+)?/.exec(code.slice(index));
            const after: string = code[index + match[0].length] || '';
            if (!/\w/.test(after)) {
                emit('n', match[0]);
                index += match[0].length;
                continue;
            }
        }
        // 4. identifiers
        if (/[A-Za-z_$]/.test(ch) && !/[\w$]/.test(prev)) {
            const match: RegExpExecArray = /^[A-Za-z_$][\w$]*/.exec(code.slice(index));
            const word: string = match[0];
            if (KEYWORDS.indexOf(word) > -1) {
                emit('k', word);
            } else if (code[index + word.length] === '(') {
                emit('f', word);
            } else {
                plain += word;
            }
            index += word.length;
            continue;
        }
        plain += ch;
        index++;
    }
    return out + escapeHtml(plain);
}

/**
 * Syntax-highlights code as a whole and splits the result into lines (canvas line numbers). Tokens that span lines
 * (block comments, template strings) keep their color on every line: their span is closed at each line end and reopened
 * on the next line.
 *
 * @param {string} code - Raw code.
 * @param {string} lang - Language id.
 * @returns {string[]} HTML of each line.
 */
export function highlightLines(code: string, lang?: string): string[] {
    const html: string = highlight(code || '', lang);
    const lines: string[] = [];
    let line: string = '';
    let open: string = null;
    // The highlighter emits flat `<span class="…">text</span>` tokens (never nested), so one open tag is enough to track.
    const re: RegExp = /(<span class="[^"]*">)|(<\/span>)|(\n)|([^<\n]+)/g;
    let match2: RegExpExecArray = re.exec(html);
    while (match2) {
        if (match2[1]) {
            open = match2[1];
            line += match2[1];
        } else if (match2[2]) {
            open = null;
            line += match2[2];
        } else if (match2[3]) {
            lines.push(open ? line + '</span>' : line);
            line = open || '';
        } else {
            line += match2[4];
        }
        match2 = re.exec(html);
    }
    lines.push(line);
    return lines;
}

/**
 * Code block markup (header with language and the two actions, highlighted code).
 *
 * @param {string} code - Raw code.
 * @param {string} lang - Validated language or ''.
 * @param {Function} t - String formatter.
 * @returns {string} HTML.
 */
export function codeBlockHtml(code: string, lang: string, t: MarkdownOptions['t']): string {
    return '<div class="' + P + 'code"' + (lang ? ' data-assist-language="' + escapeHtml(lang) + '"' : '') + '>' +
        '<div class="' + P + 'code-header"><span>' + escapeHtml(lang || 'text') + '</span><span>' +
        '<button type="button" class="' + P + 'btn" data-assist-action="open-canvas">' + escapeHtml(t('code.openInCanvas')) + '</button>' +
        '<button type="button" class="' + P + 'btn" data-assist-action="copy-code">' + escapeHtml(t('code.copy')) + '</button>' +
        '</span></div><pre><code>' + highlight(code, lang) + '</code></pre></div>';
}

const HTML_BLOCK: RegExp = /^\s{0,3}<(\/?[a-z][a-z0-9-]*(\s|>|\/|$)|!--)/i;
const NUMERIC: RegExp = /^[-+−]?[$€₹£]?[\d,.]+\s?(%|M|K|k|B|ms|s|x|pts)?$/;

class Renderer {
    private o: MarkdownOptions;
    private ph: string[] = [];

    constructor(o: MarkdownOptions) {
        this.o = o;
    }

    private put(html: string): string {
        this.ph.push(html);
        return NUL + (this.ph.length - 1) + NUL;
    }

    private restore(s: string): string {
        let guard: number = 0;
        while (s.indexOf(NUL) > -1 && guard++ < 8) {
            // eslint-disable-next-line no-control-regex -- NUL marks placeholders this renderer inserted
            s = s.replace(/\u0000(\d+)\u0000/g, (m: string, k: string): string => this.ph[+k]);
        }
        return s;
    }

    private mathInline(tex: string): string {
        return '<span class="' + P + 'math" data-assist-math="inline"><code>' + escapeHtml(tex.trim()) + '</code></span>';
    }

    /**
     * Replaces `$…$` inline math following the spec's currency-safe rule.
     *
     * @param {string} s - Text.
     * @returns {string} Text with math placeholders.
     */
    private dollarMath(s: string): string {
        let out: string = '';
        let index: number = 0;
        while (index < s.length) {
            const open: number = s.indexOf('$', index);
            if (open < 0) {
                break;
            }
            const before: string = open > 0 ? s[open - 1] : '';
            const next: string = s[open + 1] || '';
            let matched: boolean = false;
            if (!/[\\$\w]/.test(before) && next && !/\s/.test(next) && next !== '$') {
                let close: number = open + 1;
                while (close < s.length && s[close as number] !== '$' && s[close as number] !== '\n') {
                    close++;
                }
                if (s[close as number] === '$' && close > open + 1) {
                    const last: string = s[close - 1];
                    const after: string = s[close + 1] || '';
                    if (!/[\s\\]/.test(last) && !/\w/.test(after)) {
                        out += s.slice(index, open) + this.put(this.mathInline(s.slice(open + 1, close)));
                        index = close + 1;
                        matched = true;
                    }
                }
            }
            if (!matched) {
                out += s.slice(index, open + 1);
                index = open + 1;
            }
        }
        return out + s.slice(index);
    }

    private link(text: string, url: string): string {
        if (!isSafeUrl(url)) {
            return text;
        }
        return '<a href="' + escapeHtml(decodeEntities(url.trim())) + '" target="_blank" rel="noopener noreferrer">' + text + '</a>';
    }

    private normalizeUrlForComparison(url: string): string {
        return url.trim().replace(/([?&])utm_source=openai(&|$)/i, (m: string, separator: string, trailing: string): string =>
            trailing ? separator : '').replace(/[?&]$/, '').replace(/\/$/, '').toLowerCase();
    }

    private findMatchingSource(url: string): Source {
        if (!this.o.sources || !url) {
            return null;
        }
        const normalized: string = this.normalizeUrlForComparison(url);
        return this.o.sources.find((src: Source): boolean => {
            if (!src.url) {
                return false;
            }
            return this.normalizeUrlForComparison(src.url) === normalized;
        });
    }

    private citation(source: Source, sourceIndex: number): string {
        const domain: string = sourceDomain(source);
        return '<button type="button" class="' + P + 'citation" data-assist-source-index="' + sourceIndex + '"' +
            ' aria-haspopup="dialog" aria-expanded="false" aria-label="' +
            escapeHtml(this.o.t('sources.citation', { index: sourceIndex, title: source.title })) + '"><span>' +
            escapeHtml(domain || '?') + '</span></button>';
    }

    private emphasis(escaped: string): string {
        return escaped
            // eslint-disable-next-line security/detect-unsafe-regex -- runs on one line of text at a time
            .replace(/\*\*([^*\n](?:[^*]*?[^*\s])?)\*\*/g, '<strong>$1</strong>')
            // eslint-disable-next-line security/detect-unsafe-regex -- runs on one line of text at a time
            .replace(/__([^_\n](?:[^_]*?[^_\s])?)__/g, '<strong>$1</strong>')
            // eslint-disable-next-line security/detect-unsafe-regex -- runs on one line of text at a time
            .replace(/(^|[^*\w])\*([^*\s](?:[^*\n]*?[^*\s])?)\*(?![\w*])/g, '$1<em>$2</em>')
            // eslint-disable-next-line security/detect-unsafe-regex -- runs on one line of text at a time
            .replace(/(^|[^_\w])_([^_\s](?:[^_\n]*?[^_\s])?)_(?![\w_])/g, '$1<em>$2</em>')
            .replace(/~~([^~\n]+)~~/g, '<del>$1</del>')
            .replace(/ {2,}\n/g, '<br>');
    }

    /**
     * Inline formatting of one block's text.
     *
     * @param {string} raw - Block text.
     * @returns {string} HTML.
     */
    public inline(raw: string): string {
        let s: string = raw.split(NUL).join('');
        s = s.replace(/(`+)([\s\S]*?[^`])\1(?!`)/g, (m: string, ticks: string, c: string): string => {
            const code: string = c.length > 2 && c[0] === ' ' && c[c.length - 1] === ' ' ? c.slice(1, -1) : c;
            return this.put('<code>' + escapeHtml(code.replace(/\n/g, ' ')) + '</code>');
        });
        s = s.replace(/\\\(([\s\S]+?)\\\)/g, (m: string, tex: string): string => this.put(this.mathInline(tex)));
        s = this.dollarMath(s);
        // eslint-disable-next-line security/detect-unsafe-regex -- runs on one line of text at a time
        s = s.replace(/!\[([^\]]*)\]\(([^)\s]*)(?:\s+"[^"]*")?\)/g, (m: string, alt: string): string =>
            this.put(escapeHtml(decodeEntities(alt))));
        // OpenAI formats cited links as `([label](url))`; consume the wrapper with the link so it does not remain around the chip.
        // eslint-disable-next-line security/detect-unsafe-regex -- runs on one line of text at a time
        s = s.replace(/\(\[([^\]\n]+)\]\(\s*([^()\s]*(?:\([^()\s]*\)[^()\s]*)*)(?:\s+"(?:[^"\\]|\\.)*")?\s*\)\)/g, (m: string, text: string, url: string): string => {
            if (this.o.citations) {
                const matchingSource: Source = this.findMatchingSource(url);
                if (matchingSource) {
                    const sourceIndex: number = sourceNumber(matchingSource, (this.o.sources || []).indexOf(matchingSource));
                    return this.put(this.citation(matchingSource, sourceIndex));
                }
            }
            return m;
        });
        // eslint-disable-next-line security/detect-unsafe-regex -- runs on one line of text at a time
        s = s.replace(/\[([^\]\n]+)\]\(\s*([^()\s]*(?:\([^()\s]*\)[^()\s]*)*)(?:\s+"(?:[^"\\]|\\.)*")?\s*\)/g, (m: string, text: string, url: string): string => {
            if (this.o.citations) {
                const matchingSource: Source = this.findMatchingSource(url);
                if (matchingSource) {
                    const sourceIndex: number = sourceNumber(matchingSource, (this.o.sources || []).indexOf(matchingSource));
                    return this.put(this.citation(matchingSource, sourceIndex));
                }
            }
            return this.put(this.link(this.emphasis(escapeHtml(decodeEntities(text))), url));
        });
        s = s.replace(/<([a-z][a-z0-9+.-]{1,31}:[^\s<>]*)>/gi, (m: string, url: string): string => {
            // Try to convert to citation if enabled and showInlineCitations is true
            if (this.o.citations) {
                const matchingSource: Source = this.findMatchingSource(url);
                if (matchingSource) {
                    const sourceIndex: number = sourceNumber(matchingSource, (this.o.sources || []).indexOf(matchingSource));
                    return this.put(this.citation(matchingSource, sourceIndex));
                }
            }
            return this.put(this.link(escapeHtml(url), url));
        });
        s = s.replace(/([ \t]*)\[(\d{1,2})\](?!\()/g, (m: string, space: string, num: string): string => {
            const src: Source = resolveSource(this.o.sources, +num);
            if (!src) {
                return m;
            }
            if (this.o.citations === false) {
                // The marker goes with the space before it ("text [1]." → "text.").
                return '';
            }
            const domain: string = sourceDomain(src);
            return space + this.put('<button type="button" class="' + P + 'citation" data-assist-source-index="' + num + '"' +
                // Activating the chip opens the Sources panel (a dialog); hovering or focusing it shows a preview card.
                ' aria-haspopup="dialog" aria-expanded="false" aria-label="' +
                escapeHtml(this.o.t('sources.citation', { index: num, title: src.title })) + '"><span>' +
                escapeHtml(domain || '?') + '</span></button>');
        });
        s = s.replace(/(^|[\s(])((?:https?:\/\/|www\.)[^\s<]+)/gi, (m: string, pre: string, url: string): string => {
            const trail: RegExpExecArray = /[.,;:!?)]+$/.exec(url);
            const tail: string = trail ? trail[0] : '';
            const core: string = tail ? url.slice(0, -tail.length) : url;
            const href: string = /^www\./i.test(core) ? 'http://' + core : core;

            // Try to convert to citation if enabled and showInlineCitations is true
            if (this.o.citations) {
                const matchingSource: Source = this.findMatchingSource(href);
                if (matchingSource) {
                    const sourceIndex: number = sourceNumber(matchingSource, (this.o.sources || []).indexOf(matchingSource));
                    return pre + this.put(this.citation(matchingSource, sourceIndex)) + tail;
                }
            }
            return pre + this.put(this.link(escapeHtml(core), href)) + tail;
        });
        s = this.emphasis(escapeHtml(decodeEntities(s)));
        return this.restore(s);
    }

    private table(rows: string[]): string {
        const cells: (r: string) => string[] = (r: string): string[] =>
            r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c: string): string => c.trim());
        // eslint-disable-next-line security/detect-unsafe-regex -- runs on one line of text at a time
        const body: string[] = rows.filter((r: string): boolean => !/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(r));
        if (!body.length) {
            return '';
        }
        const head: string[] = cells(body[0]);
        const rest: string[][] = body.slice(1).map(cells);
        const num: boolean[] = head.map((h: string, i: number): boolean => {
            let any: boolean = false;
            for (const result of rest) {
                const text: string = result[i as number] || '';
                if (text) {
                    any = true;
                    if (!NUMERIC.test(text)) {
                        return false;
                    }
                }
            }
            return any;
        });
        const cls: (i: number) => string = (i: number): string => num[i as number] ? ' class="' + P + 'num"' : '';
        return '<div class="' + P + 'table"><table><thead><tr>' +
            head.map((h: string, i: number): string => '<th' + cls(i) + '>' + this.inline(h) + '</th>').join('') +
            '</tr></thead><tbody>' + rest.map((r: string[]): string => '<tr>' +
                head.map((h: string, i: number): string => '<td' + cls(i) + '>' + this.inline(r[i as number] || '') + '</td>').join('') +
                '</tr>').join('') + '</tbody></table></div>';
    }

    private list(lines: string[]): string {
        const first: RegExpExecArray = /^(\s*)([-*+]|\d+[.)])\s+/.exec(lines[0]);
        const baseIndent: number = first[1].length;
        const ordered: boolean = /\d/.test(first[2]);
        const items: string[][] = [];
        for (const length2 of lines) {
            const match: RegExpExecArray = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(length2);
            if (match && match[1].length <= baseIndent) {
                items.push([match[3]]);
            } else if (items.length) {
                items[items.length - 1].push(length2);
            }
        }
        const tag: string = ordered ? 'ol' : 'ul';
        return '<' + tag + '>' + items.map((it: string[]): string => {
            const text: string[] = [it[0]];
            const nested: string[] = [];
            for (let index: number = 1; index < it.length; index++) {
                if (nested.length || /^\s*([-*+]|\d+[.)])\s+/.test(it[index as number])) {
                    nested.push(it[index as number]);
                } else {
                    text.push(it[index as number].trim());
                }
            }
            const sub: string = nested.filter((x: string): boolean => !!x.trim()).length ?
                this.blocks(nested.map((x: string): string => x.replace(/^ {0,4}/, ''))) : '';
            return '<li>' + this.inline(text.join('\n').trim()) + sub + '</li>';
        }).join('') + '</' + tag + '>';
    }

    /**
     * Renders a list of lines into block HTML.
     *
     * @param {string[]} L - Lines.
     * @returns {string} HTML.
     */
    public blocks(L: string[]): string {
        const out: string[] = [];
        const options: MarkdownOptions = this.o;
        const isBlockStart: (l: string) => boolean = (l: string): boolean =>
            /^\s{0,3}(```|~~~|#{1,6}\s|>|\$\$|\\\[)/.test(l) || /^\s*([-*+]|\d+[.)])\s+/.test(l) ||
            // eslint-disable-next-line security/detect-unsafe-regex -- runs on one line of text at a time
            /^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(l) || /^\s*\|/.test(l) || HTML_BLOCK.test(l);
        let index2: number = 0;
        while (index2 < L.length) {
            const text2: string = L[index2 as number];
            const fence: RegExpExecArray = /^\s{0,3}(`{3,}|~{3,})\s*(.*)$/.exec(text2);
            if (fence) {
                const marker: string = fence[1];
                const info: string = (fence[2] || '').trim().split(/\s+/)[0].toLowerCase();
                const lang: string = /^[a-z0-9+#.-]{1,20}$/.test(info) ? info : '';
                const buf: string[] = [];
                let closed: boolean = false;
                index2++;
                while (index2 < L.length) {
                    const match2: RegExpExecArray = /^\s{0,3}(`{3,}|~{3,})\s*$/.exec(L[index2 as number]);
                    if (match2 && match2[1][0] === marker[0] && match2[1].length >= marker.length) {
                        closed = true;
                        index2++;
                        break;
                    }
                    buf.push(L[index2++]);
                }
                const code: string = buf.join('\n');
                if (lang === 'mermaid') {
                    out.push(closed || !options.streaming ?
                        '<div class="' + P + 'diagram" data-assist-diagram-id="m' + hash(code) + '"><pre><code>' + escapeHtml(code) +
                        '</code></pre></div>' : '<div class="' + P + 'diagram" data-assist-state="pending"></div>');
                } else {
                    out.push(codeBlockHtml(code, lang, options.t));
                }
                continue;
            }
            const mOpen: RegExpExecArray = /^\s*(\$\$|\\\[)(.*)$/.exec(text2);
            if (mOpen) {
                const close: string = mOpen[1] === '$$' ? '$$' : '\\]';
                const first: string = mOpen[2].trim();
                const buf: string[] = [];
                let closed: boolean = false;
                if (first && first.length >= close.length && first.slice(-close.length) === close) {
                    buf.push(first.slice(0, -close.length));
                    closed = true;
                    index2++;
                } else {
                    if (first) {
                        buf.push(first);
                    }
                    index2++;
                    while (index2 < L.length) {
                        const x: string = L[index2++].trim();
                        if (x.slice(-close.length) === close) {
                            buf.push(x.slice(0, -close.length));
                            closed = true;
                            break;
                        }
                        buf.push(x);
                    }
                }
                out.push(closed || !options.streaming ?
                    '<div class="' + P + 'math" data-assist-math="display"><code>' + escapeHtml(buf.join('\n').trim()) + '</code></div>' :
                    '<div class="' + P + 'math" data-assist-math="display" data-assist-state="pending"></div>');
                continue;
            }
            if (!text2.trim()) {
                index2++;
                continue;
            }
            // eslint-disable-next-line security/detect-unsafe-regex -- runs on one line of text at a time
            if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(text2)) {
                out.push('<hr>');
                index2++;
                continue;
            }
            // eslint-disable-next-line security/detect-unsafe-regex -- runs on one line of text at a time
            const match: RegExpExecArray = /^\s{0,3}(#{1,6})\s+(.*?)(\s+#+)?\s*$/.exec(text2);
            if (match) {
                const lv: number = Math.min(match[1].length + 1, 4);
                out.push('<h' + lv + '>' + this.inline(match[2]) + '</h' + lv + '>');
                index2++;
                continue;
            }
            if (/^\s*\|/.test(text2)) {
                const rows: string[] = [];
                while (index2 < L.length && /^\s*\|/.test(L[index2 as number])) {
                    rows.push(L[index2++]);
                }
                out.push(this.table(rows));
                continue;
            }
            if (/^\s*([-*+]|\d+[.)])\s+/.test(text2)) {
                const items: string[] = [];
                while (index2 < L.length) {
                    const x: string = L[index2 as number];
                    if (!x.trim()) {
                        const nx: string = L[index2 + 1] || '';
                        if (/^\s+\S/.test(nx) || /^\s*([-*+]|\d+[.)])\s+/.test(nx) && sameKind(text2, nx)) {
                            index2++;
                            continue;
                        }
                        break;
                    }
                    if (/^\s*([-*+]|\d+[.)])\s+/.test(x) && !/^\s/.test(x) && !sameKind(text2, x)) {
                        break;
                    }
                    if (!/^\s*([-*+]|\d+[.)])\s+/.test(x) && !/^\s/.test(x) && isBlockStart(x)) {
                        break;
                    }
                    items.push(x);
                    index2++;
                }
                out.push(this.list(items));
                continue;
            }
            if (/^\s{0,3}>/.test(text2)) {
                const text: string[] = [];
                while (index2 < L.length && /^\s{0,3}>/.test(L[index2 as number])) {
                    text.push(L[index2++].replace(/^\s{0,3}>\s?/, ''));
                }
                out.push('<blockquote>' + this.blocks(text) + '</blockquote>');
                continue;
            }
            if (HTML_BLOCK.test(text2)) {
                const buf: string[] = [];
                const comment: boolean = /^\s{0,3}<!--/.test(text2);
                while (index2 < L.length && L[index2 as number].trim()) {
                    buf.push(L[index2++]);
                    if (comment && buf[buf.length - 1].indexOf('-->') > -1) {
                        break;
                    }
                }
                out.push('<p>' + escapeHtml(decodeEntities(buf.join('\n'))) + '</p>');
                continue;
            }
            const buf: string[] = [text2];
            index2++;
            while (index2 < L.length && L[index2 as number].trim() && !isBlockStart(L[index2 as number])) {
                buf.push(L[index2++]);
            }
            out.push('<p>' + this.inline(buf.join('\n').trim()) + '</p>');
        }
        return out.join('\n');
    }
}

/**
 * True when two list lines are both ordered or both unordered.
 *
 * @param {string} a - Line.
 * @param {string} b - Line.
 * @returns {boolean} True for the same list kind.
 */
function sameKind(a: string, b: string): boolean {
    const oa: boolean = /^\s*\d/.test(a);
    const ob: boolean = /^\s*\d/.test(b);
    return oa === ob;
}

/**
 * Renders Markdown to the inner HTML of `div.e-assist-markdown`.
 *
 * @param {string} text - Markdown source.
 * @param {MarkdownOptions} options - Options.
 * @returns {string} HTML.
 */
export function renderMarkdownBlocks(text: string, options: MarkdownOptions): string {
    const lines: string[] = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    return new Renderer(options).blocks(lines);
}

/**
 * Renders Markdown including the container element (conformance contract).
 *
 * @param {string} text - Markdown source.
 * @param {MarkdownOptions} options - Options.
 * @returns {string} HTML.
 */
export function renderAgentMarkdown(text: string, options: MarkdownOptions): string {
    return '<div class="' + P + 'markdown">' + renderMarkdownBlocks(text, options) + '</div>';
}

