const MONTHS: string[] = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS: string[] = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function pad(value: number, width: number): string {
    let s: string = String(value);
    while (s.length < width) {
        s = '0' + s;
    }
    return s;
}

/**
 * Formats a date with a Word `\@` picture (English names, locale independent).
 *
 * @param {Date} date - The date (local components are used).
 * @param {string} picture - The picture.
 * @returns {string} The text.
 * @private
 */
export function formatDatePicture(date: Date, picture: string): string {
    let result: string = '';
    let i: number = 0;
    const hours: number = date.getHours();
    const am: boolean = hours < 12;
    while (i < picture.length) {
        const ch: string = picture.charAt(i);
        if (ch === '\'') {
            const end: number = picture.indexOf('\'', i + 1);
            const stop: number = end === -1 ? picture.length : end;
            result += picture.substring(i + 1, stop);
            i = stop + 1;
            continue;
        }
        let run: number = 1;
        while (i + run < picture.length && picture.charAt(i + run) === ch) {
            run++;
        }
        const token: string = picture.substring(i, i + run);
        switch (ch) {
        case 'y':
            result += run <= 2 ? pad(date.getFullYear() % 100, 2) : pad(date.getFullYear(), 4);
            break;
        case 'M':
            result += run === 1 ? String(date.getMonth() + 1) : run === 2 ? pad(date.getMonth() + 1, 2) :
                run === 3 ? MONTHS[date.getMonth()].substring(0, 3) : MONTHS[date.getMonth()];
            break;
        case 'd':
            result += run === 1 ? String(date.getDate()) : run === 2 ? pad(date.getDate(), 2) :
                run === 3 ? DAYS[date.getDay()].substring(0, 3) : DAYS[date.getDay()];
            break;
        case 'H':
            result += run === 1 ? String(hours) : pad(hours, 2);
            break;
        case 'h': {
            const h12: number = hours % 12 === 0 ? 12 : hours % 12;
            result += run === 1 ? String(h12) : pad(h12, 2);
            break;
        }
        case 'm':
            result += run === 1 ? String(date.getMinutes()) : pad(date.getMinutes(), 2);
            break;
        case 's':
            result += run === 1 ? String(date.getSeconds()) : pad(date.getSeconds(), 2);
            break;
        case 'A':
        case 'a':
            result += (token.toUpperCase() === 'AM/PM' ? (am ? 'AM' : 'PM') : token);
            if (token.toUpperCase() === 'AM/PM' || token.length === 1) {
                // handled above; 'AM/PM' spans several characters
            }
            break;
        default:
            result += token;
        }
        i += run;
    }
    return result;
}

/**
 * Formats a number with a Word `\#` picture (`#`, `0`, `,` and `.`; literal text is kept).
 *
 * @param {number} value - The number.
 * @param {string} picture - The picture.
 * @returns {string} The text.
 * @private
 */
export function formatNumberPicture(value: number, picture: string): string {
    const core: string = picture.replace(/^[^#0]*/, '').replace(/[^#0,.]*$/, '');
    const prefix: string = picture.substring(0, picture.indexOf(core));
    const suffix: string = picture.substring(picture.indexOf(core) + core.length);
    const dot: number = core.indexOf('.');
    const intPart: string = dot === -1 ? core : core.substring(0, dot);
    const fracPart: string = dot === -1 ? '' : core.substring(dot + 1);
    const grouping: boolean = intPart.indexOf(',') !== -1;
    const minInt: number = (intPart.match(/0/g) || []).length;
    const minFrac: number = (fracPart.match(/0/g) || []).length;
    const maxFrac: number = fracPart.length;
    const negative: boolean = value < 0;
    const fixed: string = Math.abs(value).toFixed(maxFrac);
    const pieces: string[] = fixed.split('.');
    let integer: string = pieces[0];
    let fraction: string = pieces.length > 1 ? pieces[1] : '';
    while (fraction.length > minFrac && fraction.charAt(fraction.length - 1) === '0') {
        fraction = fraction.substring(0, fraction.length - 1);
    }
    while (integer.length < minInt) {
        integer = '0' + integer;
    }
    if (integer === '0' && minInt === 0) {
        integer = '';
    }
    if (grouping) {
        let grouped: string = '';
        for (let k: number = 0; k < integer.length; k++) {
            if (k > 0 && (integer.length - k) % 3 === 0) {
                grouped += ',';
            }
            grouped += integer.charAt(k);
        }
        integer = grouped;
    }
    return (negative ? '-' : '') + prefix + integer + (fraction.length > 0 ? '.' + fraction : '') + suffix;
}

/**
 * Applies a `\*` general format (`Upper`, `Lower`, `FirstCap`, `Caps`).
 *
 * @param {string} text - The text.
 * @param {string} format - The format name.
 * @returns {string} The text.
 * @private
 */
export function applyGeneralFormat(text: string, format: string): string {
    switch (format.toLowerCase()) {
    case 'upper':
        return text.toUpperCase();
    case 'lower':
        return text.toLowerCase();
    case 'firstcap':
        return text.length === 0 ? text : text.charAt(0).toUpperCase() + text.substring(1).toLowerCase();
    case 'caps':
        return text.toLowerCase().replace(/(^|\s)(\S)/g, (_m: string, a: string, b: string): string => a + b.toUpperCase());
    default:
        return text;
    }
}
