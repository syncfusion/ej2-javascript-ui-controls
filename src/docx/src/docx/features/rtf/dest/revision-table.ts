/* eslint-disable security/detect-object-injection -- lookups by move tag into maps created without a prototype, and by integer index */
/**
 * What the reader keeps about tracked changes while it reads: the author table `{\*\revtbl}`, the move ranges and the
 * date decoding. See `docs/rtf/decisions.md` (D-054 and later) and `docs/rtf/deviations.md` (DV-062 and later).
 */

/**
 * Where a move range was announced: `{\*\mvfmf tag data}` or `{\*\mvtof tag data}`.
 *
 * @private
 */
export interface _RtfMoveRange {
    /** The author index of the range, or undefined when the data is missing or damaged. */
    author: number | undefined;
    /** The packed date of the range, or undefined. */
    dttm: number | undefined;
}

/**
 * The days of each month of a year.
 *
 * @param {number} year - The year.
 * @param {number} month - The month, 1 to 12.
 * @returns {number} The number of days.
 */
function daysIn(year: number, month: number): number {
    if (month === 2) {
        return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 29 : 28;
    }
    return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

/**
 * Decodes the 32-bit DTTM value of `\revdttm` and the like into an ISO date text, as `YYYY-MM-DDTHH:MM:00Z`. The fields
 * are kept as written (the value has no time zone). A field out of range, a day the month does not have, a weekday above 6
 * or a year of 1900 or earlier give no date. It never throws.
 *
 * @param {number} value - The value; a negative number is the signed form of a value with a high weekday.
 * @returns {string | undefined} The date, or undefined.
 * @private
 */
export function _dttmToIso(value: number): string | undefined {
    if (typeof value !== 'number' || !isFinite(value)) {
        return undefined;
    }

    const v: number = value >>> 0;
    const minute: number = v & 0x3F;
    const hour: number = (v >>> 6) & 0x1F;
    const day: number = (v >>> 11) & 0x1F;
    const month: number = (v >>> 16) & 0xF;
    const year: number = 1900 + ((v >>> 20) & 0x1FF);
    const weekday: number = (v >>> 29) & 0x7;
    if (minute > 59 || hour > 23 || day === 0 || month === 0 || month > 12 || weekday > 6 || year <= 1900) {
        return undefined;
    }
    if (day > daysIn(year, month)) {
        return undefined;
    }
    const two: (n: number) => string = (n: number): string => (n < 10 ? '0' : '') + n;
    return year + '-' + two(month) + '-' + two(day) + 'T' + two(hour) + ':' + two(minute) + ':00Z';
}

/**
 * Reads the number of a revision control word. A trailing minus in the key (`revdttm-`) means the number is negative.
 *
 * @param {string | null} value - The digits, or null.
 * @param {boolean} negative - True when the key ended with a minus.
 * @returns {number} The number; 0 when there is none.
 * @private
 */
export function _revisionNumber(value: string | null, negative: boolean): number {
    if (value === null) {
        return 0;
    }
    const n: number = Number(value);
    if (!isFinite(n)) {
        return 0;
    }
    return negative ? -n : n;
}

/**
 * The revision state of the document being read: the author table and the move ranges.
 *
 * @private
 */
export class _RtfRevisionTable {
    /** The author names; the position is the author index. */
    readonly authors: string[] = [];
    /** True once a `\revtbl` was read; a later one is ignored (the reference reads the first). */
    seen: boolean = false;
    /** The move ranges announced by `\mvfmf` (from) and `\mvtof` (to), by tag. */
    readonly fromRanges: { [tag: string]: _RtfMoveRange } = Object.create(null);
    readonly toRanges: { [tag: string]: _RtfMoveRange } = Object.create(null);

    /**
     * The author name of an index. An index that is not in the table gives an empty name.
     *
     * @param {number | undefined} index - The author index.
     * @returns {string} The name.
     */
    author(index: number | undefined): string {
        if (index === undefined || index < 0 || index >= this.authors.length || Math.floor(index) !== index) {
            return '';
        }
        return this.authors[index];
    }

    /**
     * Tells whether a tag names a move that has both of its ranges.
     *
     * @param {string | undefined} tag - The tag.
     * @returns {boolean} True when it does.
     */
    isMove(tag: string | undefined): boolean {
        return tag !== undefined && this.fromRanges[tag] !== undefined && this.toRanges[tag] !== undefined;
    }

    /**
     * Remembers the start of a move range.
     *
     * @param {boolean} from - True for the range of the content moved from.
     * @param {string} text - The text of the group: the tag and 12 hexadecimal digits (author, then date, little-endian).
     * @returns {string} The tag.
     */
    startRange(from: boolean, text: string): string {
        const match: RegExpExecArray | null = /^(.*?)\s+([0-9A-Fa-f]{12})$/.exec(text.trim());
        const tag: string = match === null ? text.trim() : match[1];
        let range: _RtfMoveRange = { author: undefined, dttm: undefined };
        if (match !== null) {
            const hex: string = match[2];
            const byte: (i: number) => number = (i: number): number => parseInt(hex.substr(i * 2, 2), 16);
            range = { author: byte(0) | (byte(1) << 8), dttm: (byte(2) | (byte(3) << 8) | (byte(4) << 16) | (byte(5) << 24)) >>> 0 };
        }
        const ranges: { [tag: string]: _RtfMoveRange } = from ? this.fromRanges : this.toRanges;
        if (tag.length > 0 && ranges[tag] === undefined) {
            ranges[tag] = range;
        }
        return tag;
    }
}
