/**
 * ICU MessageFormat subset (source spec 12-core-runtime.md §12):
 * `{name}`, `{n, plural, =0 {…} one {…} other {…}}` with `#`, `{x, select, a {…} other {…}}`.
 */

export type FormatArgs = { [key: string]: string | number | boolean };

/**
 * Plural category for a number in a locale (CLDR cardinal rules for en and ar; others fall back to en).
 *
 * @param {number} value - Number.
 * @param {string} locale - Locale.
 * @returns {string} Category.
 */
export function pluralCategory(value: number, locale: string): string {
    const index: number = Math.abs(value);
    const lang: string = (locale || 'en').split('-')[0].toLowerCase();
    if (lang === 'ar') {
        const index2: number = index % 100;
        if (index === 0) { return 'zero'; }
        if (index === 1) { return 'one'; }
        if (index === 2) { return 'two'; }
        if (index2 >= 3 && index2 <= 10 && index === Math.floor(index)) { return 'few'; }
        if (index2 >= 11 && index2 <= 99 && index === Math.floor(index)) { return 'many'; }
        return 'other';
    }
    return (index === 1 && String(value).indexOf('.') < 0) ? 'one' : 'other';
}

/**
 * Formats a number with locale grouping and Latin digits.
 *
 * @param {number} value - Number.
 * @param {string} locale - Locale.
 * @returns {string} Text.
 */
export function formatNumber(value: number, locale: string): string {
    try {
        return new Intl.NumberFormat((locale || 'en') + '-u-nu-latn').format(value);
    } catch (e) {
        return String(value);
    }
}

/**
 * Joins items as a conjunction list for the locale ("a, b and c"): `Intl.ListFormat` where available, otherwise the
 * localized word for "and".
 *
 * @param {string[]} items - Items.
 * @param {string} locale - Locale.
 * @param {string} and - Localized "and" for browsers without `Intl.ListFormat`.
 * @returns {string} Text.
 */
export function listFormat(items: string[], locale: string, and?: string): string {
    const list: string[] = (items || []).filter((x: string): boolean => !!x);
    type ListFormatCtor = new (locale: string, o: { type: string; style: string }) => { format: (l: string[]) => string };
    const LF: ListFormatCtor = (typeof Intl !== 'undefined' ? (Intl as unknown as { ListFormat?: ListFormatCtor }).ListFormat : null);
    if (LF && list.length > 1) {
        try {
            return new LF(locale || 'en', { type: 'conjunction', style: 'long' }).format(list);
        } catch (e) {
            // Unknown locale: use the fallback below.
        }
    }
    if (list.length < 2) {
        return list.join('');
    }
    return list.slice(0, -1).join(', ') + ' ' + (and || 'and') + ' ' + list[list.length - 1];
}

/**
 * Finds the index of the brace that closes the one opened at `start`.
 *
 * @param {string} s - Text.
 * @param {number} start - Index of the opening brace.
 * @returns {number} Index of the closing brace, or -1.
 */
function matchBrace(s: string, start: number): number {
    let depth: number = 0;
    for (let index3: number = start; index3 < s.length; index3++) {
        if (s[index3 as number] === '{') {
            depth++;
        } else if (s[index3 as number] === '}') {
            depth--;
            if (depth === 0) {
                return index3;
            }
        }
    }
    return -1;
}

/**
 * Parses `key {text} key2 {text2}` branches.
 *
 * @param {string} s - Branch text.
 * @returns {Object} Branch text by key.
 */
function parseBranches(s: string): { [key: string]: string } {
    const out: { [key: string]: string } = {};
    let index4: number = 0;
    while (index4 < s.length) {
        while (index4 < s.length && /\s/.test(s[index4 as number])) { index4++; }
        const open: number = s.indexOf('{', index4);
        if (open < 0) { break; }
        const key: string = s.slice(index4, open).trim();
        const close: number = matchBrace(s, open);
        if (close < 0) { break; }
        out[key as string] = s.slice(open + 1, close);
        index4 = close + 1;
    }
    return out;
}

/**
 * Formats an ICU message.
 *
 * @param {string} message - Message pattern.
 * @param {FormatArgs} args - Arguments.
 * @param {string} locale - Locale.
 * @returns {string} Formatted text.
 */
export function formatMessage(message: string, args?: FormatArgs, locale?: string): string {
    args = args || {};
    let out: string = '';
    let index: number = 0;
    while (index < message.length) {
        const ch: string = message[index as number];
        if (ch !== '{') {
            out += ch;
            index++;
            continue;
        }
        const close: number = matchBrace(message, index);
        if (close < 0) {
            out += message.slice(index);
            break;
        }
        const inner: string = message.slice(index + 1, close);
        const comma: number = inner.indexOf(',');
        if (comma < 0) {
            const name: string = inner.trim();
            out += Object.prototype.hasOwnProperty.call(args, name) ? String(args[name as string]) : '{' + inner + '}';
        } else {
            const name: string = inner.slice(0, comma).trim();
            const rest: string = inner.slice(comma + 1);
            const comma2: number = rest.indexOf(',');
            const type: string = (comma2 < 0 ? rest : rest.slice(0, comma2)).trim();
            const branches: { [key: string]: string } = parseBranches(comma2 < 0 ? '' : rest.slice(comma2 + 1));
            if (!Object.prototype.hasOwnProperty.call(args, name)) {
                out += '{' + inner + '}';
            } else if (type === 'plural') {
                const index2: number = Number(args[name as string]);
                let branch: string = branches['=' + index2];
                if (branch === undefined) {
                    branch = branches[pluralCategory(index2, locale)];
                }
                if (branch === undefined) {
                    branch = branches.other || '';
                }
                out += formatMessage(branch.replace(/#/g, formatNumber(index2, locale)), args, locale);
            } else if (type === 'select') {
                const key: string = String(args[name as string]);
                const branch: string = branches[key as string] !== undefined ? branches[key as string] : (branches.other || '');
                out += formatMessage(branch, args, locale);
            } else {
                out += String(args[name as string]);
            }
        }
        index = close + 1;
    }
    return out;
}
