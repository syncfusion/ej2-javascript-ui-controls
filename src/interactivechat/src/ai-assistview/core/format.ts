/**
 * Formatting utilities (source spec 12-core-runtime.md §13). Pure functions, pinned by conformance fixtures.
 */
import { Source } from './types';

/**
 * djb2 hash of a string, returned in base 36.
 *
 * @param {string} s - Input text.
 * @returns {string} Hash.
 */
export function hash(s: string): string {
    let index: number = 5381;
    for (let index2: number = 0; index2 < s.length; index2++) {
        index = ((index << 5) + index + s.charCodeAt(index2)) | 0;
    }
    return (index >>> 0).toString(36);
}

/**
 * One-line plain text of Markdown for previews: code blocks, citation marks and Markdown symbols removed, links reduced to their text.
 *
 * @param {string} md - Markdown.
 * @returns {string} Plain text on one line.
 */
export function plainPreview(md: string): string {
    return (md || '').replace(/```[\s\S]*?```/g, ' ').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[ \t]*\[\d+\]/g, '')
        .replace(/[*_`#>~|]/g, '').replace(/\s+/g, ' ').trim();
}

/**
 * Source cited by `[n]`: the source whose `index` is `n`, otherwise the source at position `n` (1-based).
 * The citation chip, the hover card and the Sources drawer all resolve citations this way.
 *
 * @param {Source[]} sources - Sources of the message (may contain empty slots).
 * @param {number} n - Citation number.
 * @returns {Source} The source, or null.
 */
export function resolveSource(sources: Source[], n: number): Source {
    const list: Source[] = sources || [];
    for (const state of list) {
        if (state && state.index === n) {
            return state;
        }
    }
    const at: Source = list[n - 1];
    return at && (at.index === undefined || at.index === null || at.index === n) ? at : null;
}

/**
 * Citation number of a source: its `index`, otherwise its position (1-based).
 *
 * @param {Source} s - Source.
 * @param {number} position - 0-based position in the message's sources.
 * @returns {number} Number shown on the chip and in the Sources drawer.
 */
export function sourceNumber(s: Source, position: number): number {
    return s && typeof s.index === 'number' && s.index > 0 ? s.index : position + 1;
}

/**
 * Domain shown for a source: its `domain`, otherwise the host of its URL, without `www.`.
 *
 * @param {Source} s - Source.
 * @returns {string} Domain, or '' when neither is known.
 */
export function sourceDomain(s: Source): string {
    return String((s && (s.domain || domainOf(s.url))) || '').replace(/^www\./, '');
}

/**
 * Stable hue (0–359) for a domain.
 *
 * @param {string} domain - Domain name.
 * @returns {number} Hue.
 */
export function siteHue(domain: string): number {
    return parseInt(hash(domain), 36) % 360;
}

/**
 * Site-initial background color for a domain.
 *
 * @param {string} domain - Domain name.
 * @returns {string} CSS color.
 */
export function siteColor(domain: string): string {
    return 'hsl(' + siteHue(domain) + ' 42% 40%)';
}

/**
 * Localization of units (`unit.*` string keys) and numbers. The view context (`AssistContext`) has this shape; without it
 * the formatters write English units with a `.` decimal point.
 */
export interface UnitFormat {
    /** Returns the text of a `unit.*` key with `{value}` filled in. */
    t?: (key: string, args?: { [key: string]: string | number }) => string;
    /** BCP 47 locale of the numbers (decimal separator, grouping). */
    locale?: string;
}

/** English unit patterns (used when a key has no translation). */
const UNIT_TEXT: { [key: string]: string } = {
    'unit.bytes': '{value} B', 'unit.kilobytes': '{value} KB', 'unit.megabytes': '{value} MB', 'unit.thousands': '{value}k',
    'unit.millions': '{value}M', 'unit.milliseconds': '{value} ms', 'unit.seconds': '{value} s'
};

/**
 * A number with `min`–`max` fraction digits in the locale (Latin digits); `toFixed` where `Intl` is missing.
 *
 * @param {number} v - Number.
 * @param {number} min - Minimum fraction digits.
 * @param {number} max - Maximum fraction digits.
 * @param {string} locale - Locale.
 * @returns {string} Text.
 */
export function formatDecimal(v: number, min: number, max: number, locale?: string): string {
    try {
        if (typeof Intl !== 'undefined' && Intl.NumberFormat) {
            return new Intl.NumberFormat((locale || 'en') + '-u-nu-latn', { minimumFractionDigits: min, maximumFractionDigits: max, useGrouping: true })
                .format(v);
        }
    } catch (e) {
        // An unknown locale: fall back below.
    }
    const text: string = v.toFixed(max);
    return min < max ? text.replace(/\.?0+$/, '') : text;
}

/**
 * A value with its unit, localized when `fmt` is given.
 *
 * @param {string} key - `unit.*` key.
 * @param {string} value - Formatted number.
 * @param {UnitFormat} fmt - Localization.
 * @returns {string} Text.
 */
function unit(key: string, value: string, fmt: UnitFormat): string {
    const text2: string = fmt.t ? fmt.t(key, { value: value }) : '';
    return text2 && text2 !== key ? text2 : UNIT_TEXT[key as string].replace('{value}', value);
}

/**
 * Human-readable file size: "512 B", "12 KB", "1.5 MB".
 *
 * @param {number} b - Size in bytes.
 * @param {UnitFormat} fmt - Localized units and decimal separator (optional; English otherwise).
 * @param {boolean} trim - Drop a zero fraction ("20 MB" instead of "20.0 MB").
 * @returns {string} Formatted size.
 */
export function formatSize(b: number, fmt?: UnitFormat, trim?: boolean): string {
    if (!fmt) {
        const text3: string = b < 1024 ? b + ' B' : b < 1048576 ? Math.round(b / 1024) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
        return trim ? text3.replace('.0 ', ' ') : text3;
    }
    if (b < 1024) {
        return unit('unit.bytes', formatDecimal(b, 0, 0, fmt.locale), fmt);
    }
    if (b < 1048576) {
        return unit('unit.kilobytes', formatDecimal(Math.round(b / 1024), 0, 0, fmt.locale), fmt);
    }
    return unit('unit.megabytes', formatDecimal(b / 1048576, trim ? 0 : 1, 1, fmt.locale), fmt);
}

/**
 * Compact token count: 999, 1.1k, 12k, 1.5M.
 *
 * @param {number} n - Token count.
 * @param {UnitFormat} fmt - Localized units and decimal separator (optional; English otherwise).
 * @returns {string} Formatted count.
 */
export function formatTokens(n: number, fmt?: UnitFormat): string {
    if (!fmt) {
        if (n < 1000) {
            return String(Math.round(n));
        }
        if (n < 1e6) {
            return (n < 9950 ? (n / 1000).toFixed(1).replace(/\.0$/, '') : String(Math.round(n / 1000))) + 'k';
        }
        return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
    }
    if (n < 1000) {
        return formatDecimal(Math.round(n), 0, 0, fmt.locale);
    }
    if (n < 1e6) {
        return unit('unit.thousands', n < 9950 ? formatDecimal(Math.round(n / 100) / 10, 0, 1, fmt.locale) :
            formatDecimal(Math.round(n / 1000), 0, 0, fmt.locale), fmt);
    }
    return unit('unit.millions', formatDecimal(Math.round(n / 1e5) / 10, 0, 1, fmt.locale), fmt);
}

/**
 * Duration: "604 ms", "4.16 s", "19.9 s".
 *
 * @param {number} ms - Milliseconds.
 * @param {UnitFormat} fmt - Localized units and decimal separator (optional; English otherwise).
 * @returns {string} Formatted duration.
 */
export function formatDuration(ms: number, fmt?: UnitFormat): string {
    ms = Math.round(ms);
    if (!fmt) {
        if (ms < 1000) {
            return ms + ' ms';
        }
        return (ms / 1000).toFixed(ms < 10000 ? 2 : 1) + ' s';
    }
    if (ms < 1000) {
        return unit('unit.milliseconds', formatDecimal(ms, 0, 0, fmt.locale), fmt);
    }
    const index: number = ms < 10000 ? 2 : 1;
    return unit('unit.seconds', formatDecimal(ms / 1000, index, index, fmt.locale), fmt);
}

/**
 * Local midnight of the day containing `t`.
 *
 * @param {number} t - Timestamp.
 * @returns {number} Midnight timestamp.
 */
export function startOfDay(t: number): number {
    const data: Date = new Date(t);
    return new Date(data.getFullYear(), data.getMonth(), data.getDate()).getTime();
}

/**
 * Day period key for a separator: 'today', 'yesterday' or null for an older day.
 *
 * @param {number} t - Timestamp.
 * @param {number} now - Current time.
 * @returns {string} Period key.
 */
export function dayKey(t: number, now: number): string | null {
    const s0: number = startOfDay(now);
    if (t >= s0) {
        return 'today';
    }
    if (t >= s0 - 864e5) {
        return 'yesterday';
    }
    return null;
}

/**
 * Long date in the given locale, e.g. "Thursday, 8 October".
 *
 * @param {number} t - Timestamp.
 * @param {string} locale - BCP 47 locale.
 * @returns {string} Date text.
 */
export function longDate(t: number, locale?: string): string {
    try {
        return new Date(t).toLocaleDateString(locale || undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    } catch (e) {
        return new Date(t).toDateString();
    }
}

/**
 * Date and time for a message menu: today, yesterday, a weekday within the last week, or a short date when older.
 *
 * @param {number} t - Timestamp.
 * @param {number} now - Current time.
 * @param {string} locale - BCP 47 locale.
 * @param {Object} labels - Localized names for today and yesterday.
 * @param {string} labels.today - Localized "Today".
 * @param {string} labels.yesterday - Localized "Yesterday".
 * @returns {string} Date and time text.
 */
export function menuStamp(t: number, now: number, locale?: string, labels?: { today: string; yesterday: string }): string {
    const time: string = shortTime(t, locale);
    const key: string = dayKey(t, now);
    if (key === 'today') {
        return (labels ? labels.today : 'Today') + ', ' + time;
    }
    if (key === 'yesterday') {
        return (labels ? labels.yesterday : 'Yesterday') + ', ' + time;
    }
    const age: number = startOfDay(now) - startOfDay(t);
    const opts: Intl.DateTimeFormatOptions = age < 7 * 864e5
        ? { weekday: 'long' }
        : { month: 'short', day: 'numeric' };
    try {
        return new Date(t).toLocaleDateString(locale || undefined, opts) + ', ' + time;
    } catch (e) {
        return time;
    }
}

/**
 * Short local time, e.g. "14:05".
 *
 * @param {number} t - Timestamp.
 * @param {string} locale - BCP 47 locale.
 * @returns {string} Time text.
 */
export function shortTime(t: number, locale?: string): string {
    try {
        return new Date(t).toLocaleTimeString(locale || undefined, { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
        return new Date(t).toTimeString().slice(0, 5);
    }
}

/**
 * Greeting period for an hour of the day.
 *
 * @param {number} hour - 0–23.
 * @returns {string} 'morning' | 'afternoon' | 'evening'.
 */
export function greetingPeriod(hour: number): string {
    return hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
}

let uidSeq: number = 0;

/**
 * Time-ordered unique id (UUID v7 layout).
 *
 * @returns {string} Id.
 */
export function uid(): string {
    const ms: number = Date.now();
    const hex: string = ('000000000000' + ms.toString(16)).slice(-12);
    const rnd: () => string = (): string => Math.floor(Math.random() * 0x10000).toString(16);
    const pad: (s: string) => string = (s: string): string => ('0000' + s).slice(-4);
    uidSeq = (uidSeq + 1) & 0xfff;
    return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-7' + ('000' + uidSeq.toString(16)).slice(-3) + '-' +
        pad((0x8000 | (Math.random() * 0x3fff)).toString(16)) + '-' + pad(rnd()) + pad(rnd()) + pad(rnd());
}

/**
 * Domain of a URL without `www.`.
 *
 * @param {string} url - URL.
 * @returns {string} Domain.
 */
export function domainOf(url: string): string {
    const node: RegExpMatchArray = /^[a-z]+:\/\/([^/?#:]+)/i.exec(url || '');
    return (node ? node[1] : url || '').replace(/^www\./, '');
}

/** File-type tile colors (components.md §5.10). */
const FILE_COLORS: { [ext: string]: string } = {
    pdf: '#d93025', csv: '#188038', xls: '#188038', xlsx: '#188038', doc: '#1a73e8', docx: '#1a73e8',
    png: '#7b4bd6', jpg: '#7b4bd6', jpeg: '#7b4bd6', gif: '#7b4bd6', webp: '#7b4bd6', json: '#e37400'
};

/**
 * Lower-case extension of a file name.
 *
 * @param {string} name - File name.
 * @returns {string} Extension.
 */
export function fileExt(name: string): string {
    const text: string = name || '';
    const index: number = text.lastIndexOf('.');
    return index < 0 ? '' : text.slice(index + 1).toLowerCase();
}

/**
 * File name without its extension, for card and preview display.
 * The stored name, including the extension, stays unchanged.
 *
 * @param {string} name - File name.
 * @returns {string} Display name.
 */
export function displayName(name: string): string {
    const base: string = String(name || '').split(/[/\\]/).pop();
    const i: number = base.lastIndexOf('.');
    return i > 0 ? base.slice(0, i) : base;
}

/** Extensions that can be previewed inside AI AssistView (text, markdown, HTML, PDF, images). */
const PREVIEWABLE: Map<string, string> = new Map([
    ['txt', 'text'], ['md', 'markdown'], ['markdown', 'markdown'], ['csv', 'text'], ['json', 'text'],
    ['log', 'text'], ['xml', 'text'], ['html', 'html'], ['htm', 'html'], ['pdf', 'pdf'],
    ['png', 'image'], ['jpg', 'image'], ['jpeg', 'image'], ['gif', 'image'], ['webp', 'image'], ['svg', 'image']
]);

/**
 * How a generated file can be previewed, or '' when it can only be downloaded.
 *
 * @param {string} name - File name.
 * @param {string} mimeType - Optional MIME type.
 * @returns {string} text | html | pdf | image | ''.
 */
export function previewKind(name: string, mimeType?: string): string {
    const mime: string = (mimeType || '').toLowerCase();
    if (mime.indexOf('pdf') > -1) {
        return 'pdf';
    }
    if (mime.indexOf('image/') === 0) {
        return 'image';
    }
    if (mime.indexOf('text/markdown') === 0 || mime.indexOf('text/x-markdown') === 0) {
        return 'markdown';
    }
    const ext: string = fileExt(name);
    if (ext === 'docx' || ext === 'xlsx' || ext === 'pptx' || ext === 'zip' || ext === 'bin') {
        return 'browser';
    }
    if (ext === 'md' || ext === 'markdown') {
        return 'markdown';
    }
    if (/(^text\/html\b|application\/xhtml)/.test(mime) || ext === 'html' || ext === 'htm') {
        return 'html';
    }
    if (mime.indexOf('text/') === 0 || mime.indexOf('json') > -1 || mime.indexOf('xml') > -1) {
        return 'text';
    }
    return PREVIEWABLE.get(ext) || 'file';
}

/**
 * Kind word and uppercase extension for a generated file card (`Markdown · MD`).
 *
 * @param {string} name - File name.
 * @param {string} mimeType - Optional MIME type.
 * @returns {{ kind: string, ext: string }} Label parts.
 */
export function fileKindLabel(name: string, mimeType?: string): { kind: string; ext: string } {
    const ext: string = (fileExt(name) || 'file').toUpperCase();
    const extRaw: string = fileExt(name);
    const kind: string = previewKind(name, mimeType);
    const words: Map<string, string> = new Map([
        ['markdown', 'Markdown'], ['text', 'Text'], ['html', 'HTML'], ['pdf', 'PDF'], ['image', 'Image'],
        ['docx', 'Document'], ['xlsx', 'Spreadsheet'], ['file', 'File']
    ]);
    const named: string = words.get(kind) || '';
    const word: string = extRaw === 'docx' ? 'Document' : extRaw === 'xlsx' ? 'Spreadsheet' : (named || 'File');
    return { kind: word, ext: ext };
}

/**
 * Normalizes an allowed-types list (`attachmentSettings.allowedFileTypes`): extensions without the dot in lower case,
 * MIME patterns (`image/*`) as given, and `*` for "any type".
 *
 * @param {string | string[]} value - Comma-separated list or array.
 * @returns {string[]} Entries; empty or containing `*` means every type is allowed.
 */
export function parseFileTypes(value: string | string[]): string[] {
    const list: string[] = Array.isArray(value) ? value : String(value || '').split(',');
    return list.map((x: string): string => String(x || '').trim().toLowerCase()).filter((x: string): boolean => !!x)
        .map((x: string): string => x === '.*' || x === '*.*' ? '*' : x.indexOf('/') > -1 ? x : x.replace(/^\*?\./, ''));
}

/**
 * True when a file matches an allowed-types list (extension, MIME type or MIME pattern; empty list or `*` allows all).
 *
 * @param {string} name - File name.
 * @param {string} type - MIME type.
 * @param {string[]} allowed - Entries from `parseFileTypes`.
 * @returns {boolean} Allowed.
 */
export function fileTypeAllowed(name: string, type: string, allowed: string[]): boolean {
    if (!allowed || !allowed.length || allowed.indexOf('*') > -1) {
        return true;
    }
    const ext: string = fileExt(name || '');
    const mime: string = (type || '').toLowerCase();
    for (const item of allowed) {
        if (item.indexOf('/') > -1) {
            if (item === mime || (item.slice(-2) === '/*' && mime.indexOf(item.slice(0, -1)) === 0)) {
                return true;
            }
        } else if (item === ext) {
            return true;
        }
    }
    return false;
}

/**
 * Value of the file input's `accept` attribute for an allowed-types list ('' when every type is allowed).
 *
 * @param {string[]} allowed - Entries from `parseFileTypes`.
 * @returns {string} Accept value.
 */
export function acceptValue(allowed: string[]): string {
    if (!allowed || !allowed.length || allowed.indexOf('*') > -1) {
        return '';
    }
    return allowed.map((a: string): string => a.indexOf('/') > -1 ? a : '.' + a).join(',');
}

/**
 * Readable list of allowed types for messages (`PDF, PNG, image/*`).
 *
 * @param {string[]} allowed - Entries from `parseFileTypes`.
 * @returns {string} Text.
 */
export function fileTypesText(allowed: string[]): string {
    return (allowed || []).map((a: string): string => a.indexOf('/') > -1 ? a : a.toUpperCase()).join(', ');
}

/**
 * Tile color for a file type.
 *
 * @param {string} ext - Extension.
 * @returns {string} CSS color.
 */
export function fileTypeColor(ext: string): string {
    return FILE_COLORS[ext as string] || '#5f6368';
}
