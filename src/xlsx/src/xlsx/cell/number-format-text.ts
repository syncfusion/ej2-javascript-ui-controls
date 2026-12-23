/**
 * Number format to display text (internal, not public API).
 *
 * Renders a stored number with its number format code the way a spreadsheet shows
 * it, using the fixed en-US locale. Supported: General, digit placeholders
 * (`0` `#` `?`), thousands separators and scaling commas, percent, scientific
 * notation, quoted and escaped literals, `[$...]` currency prefixes, colors
 * (ignored), positive/negative/zero sections, and dates/times (`y m d h s`,
 * `AM/PM`, fractional seconds). Anything else (conditions, fractions, elapsed
 * time, text-only formats, values a date cannot show) falls back to General.
 *
 * Citations: ECMA-376-1 §18.8.30 numFmt; docs/specs/csv-export.md §6.
 *
 * @private
 */

import { DEFAULT_DATE_TIME_FORMAT, excelSerialToDate } from './excel-date';

type NumTokenKind = 'lit' | 'ph' | 'dot' | 'comma' | 'pct' | 'sci' | 'date' | 'ampm' | 'text';

interface NumToken {
    readonly kind: NumTokenKind;
    /** Literal text, placeholder char, date letter run, or AM/PM spelling. */
    readonly value: string;
}

const MONTH_NAMES: string[] = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];
const DAY_NAMES: string[] = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const COLOR_RE: RegExp = /^(black|blue|cyan|green|magenta|red|white|yellow|color\s*\d+)$/i;
const MAX_DATE_SERIAL: number = 2958465.999999;
const SECONDS_PER_DAY: number = 86400;

/**
 * True when a number format code displays a date or time. Quoted text and
 * escaped characters are ignored; a remaining `y`, `d`, `h`, or `s` marks a
 * date. A bare `m` is a minute unless it is the whole code.
 *
 * @param {string} formatCode - The number format code.
 * @returns {boolean} - True for a date or time format.
 * @private
 */
export function isDateNumberFormat(formatCode: string): boolean {
    if (formatCode === DEFAULT_DATE_TIME_FORMAT) {
        return true;
    }
    let code: string = '';
    for (let i: number = 0; i < formatCode.length; i += 1) {
        const ch: string = formatCode.charAt(i);
        if (ch === '"') {
            i += 1;
            while (i < formatCode.length && formatCode.charAt(i) !== '"') {
                i += 1;
            }
            continue;
        }
        if (ch === '\\' || ch === '_') {
            i += 1;
            continue;
        }
        code += ch.toLowerCase();
    }
    const sections: string[] = code.split(';');
    for (const section of sections) {
        if (section.indexOf('y') >= 0 || section.indexOf('d') >= 0 ||
            section.indexOf('h') >= 0 || section.indexOf('s') >= 0) {
            return true;
        }
        if (/^m+$/.test(section.trim())) {
            return true;
        }
    }
    return false;
}

/**
 * Format a finite number with Excel's General rules (up to 15 significant digits).
 *
 * @param {number} value - The number.
 * @returns {string} - General display text.
 * @private
 */
function formatGeneralNumber(value: number): string {
    if (value === 0) {
        return '0';
    }
    const text: string = String(Number(value.toPrecision(15)));
    const e: number = text.indexOf('e');
    if (e < 0) {
        return text;
    }
    const mantissa: string = text.substring(0, e);
    const sign: string = text.charAt(e + 1) === '-' ? '-' : '+';
    let digits: string = text.substring(e + 2);
    if (digits.length < 2) {
        digits = '0' + digits;
    }
    return mantissa + 'E' + sign + digits;
}

/**
 * Render a number with its number format code.
 *
 * Never throws: an absent, General, or unsupported code yields General text.
 *
 * @param {number} value - The stored number.
 * @param {string | undefined} formatCode - The number format code, if any.
 * @param {boolean} date1904 - Whether the workbook uses the 1904 date system.
 * @returns {string} - Display text.
 * @private
 */
export function formatNumberText(value: number, formatCode: string | undefined, date1904: boolean): string {
    if (formatCode === undefined || formatCode.length === 0 || /^general$/i.test(formatCode.trim())) {
        return formatGeneralNumber(value);
    }
    const rendered: string | undefined = renderWithCode(value, formatCode, date1904);
    return rendered === undefined ? formatGeneralNumber(value) : rendered;
}

function splitSections(code: string): string[] {
    const sections: string[] = [];
    let start: number = 0;
    for (let i: number = 0; i < code.length; i += 1) {
        const ch: string = code.charAt(i);
        if (ch === '"') {
            i += 1;
            while (i < code.length && code.charAt(i) !== '"') {
                i += 1;
            }
        } else if (ch === '\\' || ch === '_' || ch === '*') {
            i += 1;
        } else if (ch === '[') {
            while (i < code.length && code.charAt(i) !== ']') {
                i += 1;
            }
        } else if (ch === ';') {
            sections.push(code.substring(start, i));
            start = i + 1;
        }
    }
    sections.push(code.substring(start));
    return sections;
}

function bracketLiteral(content: string): string | undefined {
    if (content.charAt(0) !== '$') {
        return undefined;
    }
    const dash: number = content.indexOf('-');
    return dash < 0 ? content.substring(1) : content.substring(1, dash);
}

/** Tokenize one section; `undefined` when it uses an unsupported construct. */
function tokenize(section: string): NumToken[] | undefined {
    const tokens: NumToken[] = [];
    let i: number = 0;
    while (i < section.length) {
        const ch: string = section.charAt(i);
        const lower: string = ch.toLowerCase();
        if (ch === '"') {
            const end: number = section.indexOf('"', i + 1);
            const stop: number = end < 0 ? section.length : end;
            tokens.push({ kind: 'lit', value: section.substring(i + 1, stop) });
            i = stop + 1;
        } else if (ch === '\\') {
            tokens.push({ kind: 'lit', value: section.charAt(i + 1) });
            i += 2;
        } else if (ch === '_') {
            tokens.push({ kind: 'lit', value: ' ' });
            i += 2;
        } else if (ch === '*') {
            i += 2;
        } else if (ch === '[') {
            const end: number = section.indexOf(']', i);
            if (end < 0) {
                return undefined;
            }
            const content: string = section.substring(i + 1, end).trim();
            const literal: string | undefined = bracketLiteral(content);
            if (literal !== undefined) {
                tokens.push({ kind: 'lit', value: literal });
            } else if (!COLOR_RE.test(content)) {
                return undefined;
            }
            i = end + 1;
        } else if (ch === '0' || ch === '#' || ch === '?') {
            tokens.push({ kind: 'ph', value: ch });
            i += 1;
        } else if (ch === '.') {
            tokens.push({ kind: 'dot', value: ch });
            i += 1;
        } else if (ch === ',') {
            tokens.push({ kind: 'comma', value: ch });
            i += 1;
        } else if (ch === '%') {
            tokens.push({ kind: 'pct', value: ch });
            i += 1;
        } else if (ch === '@') {
            tokens.push({ kind: 'text', value: ch });
            i += 1;
        } else if (lower === 'e' && (section.charAt(i + 1) === '+' || section.charAt(i + 1) === '-')) {
            tokens.push({ kind: 'sci', value: section.charAt(i + 1) });
            i += 2;
        } else if (lower === 'a' && /^(am\/pm|a\/p)/i.test(section.substring(i))) {
            const spelling: string = /^am\/pm/i.test(section.substring(i)) ? section.substring(i, i + 5) : section.substring(i, i + 3);
            tokens.push({ kind: 'ampm', value: spelling });
            i += spelling.length;
        } else if (lower === 'g' && /^general/i.test(section.substring(i))) {
            return undefined;
        } else if ('ymdhs'.indexOf(lower) >= 0) {
            let run: number = i;
            while (run < section.length && section.charAt(run).toLowerCase() === lower) {
                run += 1;
            }
            tokens.push({ kind: 'date', value: lower.repeat(run - i) });
            i = run;
        } else if (/[a-z]/i.test(ch)) {
            return undefined;
        } else {
            tokens.push({ kind: 'lit', value: ch });
            i += 1;
        }
    }
    return tokens;
}

function renderWithCode(value: number, code: string, date1904: boolean): string | undefined {
    const sections: string[] = splitSections(code);
    let index: number = 0;
    let negativeSection: boolean = false;
    if (value < 0 && sections.length > 1) {
        index = 1;
        negativeSection = true;
    } else if (value === 0 && sections.length > 2) {
        index = 2;
    }
    const tokens: NumToken[] | undefined = tokenize(sections[index]);
    if (tokens === undefined) {
        return undefined;
    }
    for (const t of tokens) {
        if (t.kind === 'text') {
            return undefined;
        }
    }
    if (!tokens.some((t: NumToken): boolean => t.kind === 'ph' || t.kind === 'date' || t.kind === 'ampm')) {
        return emitTokens(tokens, -1, '');
    }
    const isDate: boolean = tokens.some((t: NumToken): boolean => t.kind === 'date' || t.kind === 'ampm');
    if (isDate) {
        return renderDate(value, tokens, date1904);
    }
    const sign: string = value < 0 && !negativeSection ? '-' : '';
    const body: string | undefined = renderNumber(Math.abs(value), tokens);
    return body === undefined ? undefined : sign + body;
}

interface NumberLayout {
    intPlaceholders: string[];
    fracPlaceholders: string[];
    hasDot: boolean;
    grouping: boolean;
    scaleDivisions: number;
    percents: number;
    sciSign: string | undefined;
    sciDigits: number;
    firstIndex: number;
}

/** Scan tokens for the numeric block; `undefined` when literals split the digits. */
function analyzeNumber(tokens: NumToken[]): NumberLayout | undefined {
    const layout: NumberLayout = { intPlaceholders: [], fracPlaceholders: [], hasDot: false, grouping: false,
        scaleDivisions: 0, percents: 0, sciSign: undefined, sciDigits: 0, firstIndex: -1 };
    let lastNumeric: number = -1;
    for (let i: number = 0; i < tokens.length; i += 1) {
        const t: NumToken = tokens[i];
        if (t.kind === 'ph' && layout.sciSign !== undefined) {
            layout.sciDigits += 1;
        } else if (t.kind === 'ph') {
            (layout.hasDot ? layout.fracPlaceholders : layout.intPlaceholders).push(t.value);
        } else if (t.kind === 'dot' && !layout.hasDot && layout.sciSign === undefined) {
            layout.hasDot = true;
        } else if (t.kind === 'comma' && layout.sciSign === undefined) {
            const prev: NumToken | undefined = tokens[i - 1];
            const next: NumToken | undefined = tokens[i + 1];
            const between: boolean = prev !== undefined && prev.kind === 'ph' && next !== undefined && next.kind === 'ph';
            if (between) {
                layout.grouping = true;
            } else if (prev !== undefined && (prev.kind === 'ph' || prev.kind === 'comma')) {
                layout.scaleDivisions += 1;
            } else {
                return undefined;
            }
        } else if (t.kind === 'sci') {
            layout.sciSign = t.value;
        } else {
            if (t.kind === 'pct') {
                layout.percents += 1;
            }
            continue;
        }
        if (layout.firstIndex < 0) {
            layout.firstIndex = i;
        } else if (lastNumeric >= 0 && i - lastNumeric > 1 && tokens.slice(lastNumeric + 1, i).some(isSplittingLiteral)) {
            return undefined;
        }
        lastNumeric = i;
    }
    return layout.intPlaceholders.length + layout.fracPlaceholders.length === 0 ? undefined : layout;
}

function isSplittingLiteral(t: NumToken): boolean {
    return t.kind === 'lit';
}

function roundToDecimals(abs: number, decimals: number): string {
    const text: string = String(Number(abs.toPrecision(15)));
    if (text.indexOf('e') >= 0 || abs >= 1e21) {
        return abs.toFixed(decimals);
    }
    const scaled: number = Math.round(Number(text + 'e' + String(decimals)));
    return (scaled / Math.pow(10, decimals)).toFixed(decimals);
}

function groupThousands(digits: string): string {
    return digits.replace(/\B(?=(\d{3})+$)/g, ',');
}

function renderFraction(frac: string, placeholders: string[]): string {
    let lastNonZero: number = -1;
    for (let i: number = 0; i < frac.length; i += 1) {
        if (frac.charAt(i) !== '0') {
            lastNonZero = i;
        }
    }
    let out: string = '';
    for (let i: number = 0; i < placeholders.length; i += 1) {
        const digit: string = i < frac.length ? frac.charAt(i) : '0';
        if (placeholders[i] === '0' || i <= lastNonZero) {
            out += digit;
        } else if (placeholders[i] === '?') {
            out += ' ';
        }
    }
    return out;
}

function renderIntegerPart(intDigits: string, placeholders: string[], grouping: boolean): string {
    let digits: string = intDigits;
    if (digits === '0' && placeholders.indexOf('0') < 0 && placeholders.indexOf('?') < 0) {
        digits = '';
    }
    let zeros: number = 0;
    for (const p of placeholders) {
        zeros += p === '0' ? 1 : 0;
    }
    while (digits.length < zeros) {
        digits = '0' + digits;
    }
    let questions: number = placeholders.length - Math.max(digits.length, zeros);
    questions = Math.min(questions, placeholders.filter((p: string): boolean => p === '?').length);
    while (questions > 0 && digits.length < placeholders.length) {
        digits = ' ' + digits;
        questions -= 1;
    }
    return grouping ? groupThousands(digits) : digits;
}

function renderNumber(abs: number, tokens: NumToken[]): string | undefined {
    const layout: NumberLayout | undefined = analyzeNumber(tokens);
    if (layout === undefined) {
        return undefined;
    }
    let scaled: number = abs;
    for (let i: number = 0; i < layout.scaleDivisions; i += 1) {
        scaled /= 1000;
    }
    for (let i: number = 0; i < layout.percents; i += 1) {
        scaled *= 100;
    }
    if (!isFinite(scaled) || scaled >= 1e21) {
        return undefined;
    }
    let intText: string;
    let fracText: string;
    let exponentText: string = '';
    if (layout.sciSign !== undefined) {
        const exp: string[] = scaled.toExponential(layout.fracPlaceholders.length).split('e');
        const parts: string[] = exp[0].split('.');
        intText = parts[0];
        fracText = parts.length > 1 ? parts[1] : '';
        const exponent: number = Number(exp[1]);
        let digits: string = String(Math.abs(exponent));
        while (digits.length < layout.sciDigits) {
            digits = '0' + digits;
        }
        exponentText = 'E' + (exponent < 0 ? '-' : layout.sciSign === '+' ? '+' : '') + digits;
    } else {
        const fixed: string[] = roundToDecimals(scaled, layout.fracPlaceholders.length).split('.');
        intText = fixed[0];
        fracText = fixed.length > 1 ? fixed[1] : '';
    }
    const block: string = renderIntegerPart(intText, layout.intPlaceholders, layout.grouping) +
        (layout.hasDot ? '.' : '') + renderFraction(fracText, layout.fracPlaceholders) + exponentText;
    return emitTokens(tokens, layout.firstIndex, block);
}

function emitTokens(tokens: NumToken[], firstIndex: number, block: string): string {
    let out: string = '';
    for (let i: number = 0; i < tokens.length; i += 1) {
        const t: NumToken = tokens[i];
        if (i === firstIndex) {
            out += block;
        } else if (t.kind === 'lit' || t.kind === 'pct') {
            out += t.value;
        }
    }
    return out;
}

interface DateParts {
    year: number;
    month: number;
    day: number;
    weekday: number;
    hour: number;
    minute: number;
    second: number;
    sub: number;
}

function pad(value: number, width: number): string {
    let text: string = String(value);
    while (text.length < width) {
        text = '0' + text;
    }
    return text;
}

function dateParts(serial: number, date1904: boolean, subDigits: number): DateParts | undefined {
    if (serial < 0 || serial > MAX_DATE_SERIAL) {
        return undefined;
    }
    let whole: number = Math.floor(serial);
    const scale: number = Math.pow(10, subDigits);
    let units: number = Math.round((serial - whole) * SECONDS_PER_DAY * scale);
    if (units >= SECONDS_PER_DAY * scale) {
        whole += 1;
        units -= SECONDS_PER_DAY * scale;
    }
    const secondsOfDay: number = Math.floor(units / scale);
    const parts: DateParts = { year: 1900, month: 1, day: 0, weekday: 6, hour: Math.floor(secondsOfDay / 3600),
        minute: Math.floor((secondsOfDay % 3600) / 60), second: secondsOfDay % 60, sub: units % scale };
    if (!date1904 && whole === 0) {
        return parts;
    }
    const date: Date = excelSerialToDate(whole, date1904);
    parts.year = date.getFullYear();
    parts.month = date.getMonth() + 1;
    parts.day = date.getDate();
    parts.weekday = date.getDay();
    return parts;
}

function subSecondDigits(tokens: NumToken[]): number {
    for (let i: number = 0; i + 2 < tokens.length; i += 1) {
        if (tokens[i].kind === 'date' && tokens[i].value.charAt(0) === 's' && tokens[i + 1].kind === 'dot' &&
            tokens[i + 2].kind === 'ph' && tokens[i + 2].value === '0') {
            let digits: number = 0;
            while (i + 2 + digits < tokens.length && tokens[i + 2 + digits].value === '0' &&
                tokens[i + 2 + digits].kind === 'ph') {
                digits += 1;
            }
            return Math.min(digits, 3);
        }
    }
    return 0;
}

/** A run of `m` is minutes when it follows an hour or precedes a second token. */
function isMinuteToken(tokens: NumToken[], index: number): boolean {
    for (let i: number = index - 1; i >= 0; i -= 1) {
        if (tokens[i].kind === 'date') {
            return tokens[i].value.charAt(0) === 'h';
        }
    }
    for (let i: number = index + 1; i < tokens.length; i += 1) {
        if (tokens[i].kind === 'date') {
            return tokens[i].value.charAt(0) === 's';
        }
    }
    return false;
}

function renderDatePart(token: string, parts: DateParts, twelveHour: boolean, minute: boolean): string {
    const letter: string = token.charAt(0);
    const len: number = token.length;
    if (letter === 'y') {
        return len <= 2 ? pad(parts.year % 100, 2) : pad(parts.year, 4);
    }
    if (letter === 'd') {
        if (len <= 2) {
            return pad(parts.day, len);
        }
        return len === 3 ? DAY_NAMES[parts.weekday].substring(0, 3) : DAY_NAMES[parts.weekday];
    }
    if (letter === 'h') {
        const hour: number = twelveHour ? (parts.hour % 12 === 0 ? 12 : parts.hour % 12) : parts.hour;
        return pad(hour, len);
    }
    if (letter === 's') {
        return pad(parts.second, len);
    }
    if (minute) {
        return pad(parts.minute, len);
    }
    if (len <= 2) {
        return pad(parts.month, len);
    }
    const name: string = MONTH_NAMES[parts.month - 1];
    return len === 3 ? name.substring(0, 3) : len === 4 ? name : name.substring(0, 1);
}

function renderDate(serial: number, tokens: NumToken[], date1904: boolean): string | undefined {
    const subDigits: number = subSecondDigits(tokens);
    const parts: DateParts | undefined = dateParts(serial, date1904, subDigits);
    if (parts === undefined) {
        return undefined;
    }
    const twelveHour: boolean = tokens.some((t: NumToken): boolean => t.kind === 'ampm');
    let out: string = '';
    let skip: number = 0;
    for (let i: number = 0; i < tokens.length; i += 1) {
        const t: NumToken = tokens[i];
        if (skip > 0) {
            skip -= 1;
            continue;
        }
        if (t.kind === 'date') {
            out += renderDatePart(t.value, parts, twelveHour, t.value.charAt(0) === 'm' && isMinuteToken(tokens, i));
            if (t.value.charAt(0) === 's' && subDigits > 0) {
                out += '.' + pad(parts.sub, subDigits);
                skip = subDigits + 1;
            }
        } else if (t.kind === 'ampm') {
            const pm: boolean = parts.hour >= 12;
            const text: string = t.value.length === 5 ? (pm ? 'PM' : 'AM') : (pm ? 'P' : 'A');
            out += t.value === t.value.toLowerCase() ? text.toLowerCase() : text;
        } else if (t.kind === 'lit' || t.kind === 'comma' || t.kind === 'dot') {
            out += t.value;
        } else {
            return undefined;
        }
    }
    return out;
}
