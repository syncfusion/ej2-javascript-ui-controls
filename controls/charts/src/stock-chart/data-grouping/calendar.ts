import { DataGroupingIntervalType } from '../../common/utils/enum';

/**
 * Calendar aware group boundaries in browser local time. Weeks start on Sunday (FR-06).
 */

const DAY: number = 86400000;
/** Day number (days since 1970-01-01 of the local calendar date) of the first Sunday, 1970-01-04. */
const FIRST_SUNDAY: number = 3;

function localDayNumber(d: Date): number {
    return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
}

function dateFromDayNumber(day: number): Date {
    const u: Date = new Date(day * DAY);
    return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate());
}

function setYear(d: Date, year: number, month: number, date: number): Date {
    const result: Date = new Date(2000, 0, 1, 0, 0, 0, 0);
    result.setFullYear(year, month, date);
    return result;
}

/**
 * Returns the start (inclusive) of the group that contains the time.
 *
 * @param {number} time - epoch milliseconds.
 * @param {DataGroupingIntervalType} type - unit.
 * @param {number} k - multiple.
 * @returns {number} group start.
 * @private
 */
export function groupStart(time: number, type: DataGroupingIntervalType, k: number): number {
    const d: Date = new Date(time);
    switch (type) {
    case 'Milliseconds':
        return time - d.getMilliseconds() + Math.floor(d.getMilliseconds() / k) * k;
    case 'Seconds':
        return time - d.getMilliseconds() - (d.getSeconds() - Math.floor(d.getSeconds() / k) * k) * 1000;
    case 'Minutes': {
        const base: number = time - d.getMilliseconds() - d.getSeconds() * 1000;
        return base - (d.getMinutes() - Math.floor(d.getMinutes() / k) * k) * 60000;
    }
    case 'Hours': {
        const hour: Date = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(d.getHours() / k) * k, 0, 0, 0);
        return hour.getTime();
    }
    case 'Days':
        return setYear(d, d.getFullYear(), d.getMonth(), Math.floor((d.getDate() - 1) / k) * k + 1).getTime();
    case 'Weeks': {
        const day: number = localDayNumber(d);
        const start: number = FIRST_SUNDAY + Math.floor((day - FIRST_SUNDAY) / (7 * k)) * 7 * k;
        return dateFromDayNumber(start).getTime();
    }
    case 'Months':
        return setYear(d, d.getFullYear(), Math.floor(d.getMonth() / k) * k, 1).getTime();
    default:
        return setYear(d, Math.floor(d.getFullYear() / k) * k, 0, 1).getTime();
    }
}

/**
 * Returns the start of the group that follows the group that starts at `start` (the exclusive end).
 *
 * @param {number} start - group start.
 * @param {DataGroupingIntervalType} type - unit.
 * @param {number} k - multiple.
 * @returns {number} next group start.
 * @private
 */
export function nextGroupStart(start: number, type: DataGroupingIntervalType, k: number): number {
    const d: Date = new Date(start);
    let next: number;
    let limit: number;
    switch (type) {
    case 'Milliseconds':
        next = start + k;
        limit = start - d.getMilliseconds() + 1000;
        break;
    case 'Seconds':
        next = start + k * 1000;
        limit = start - d.getSeconds() * 1000 - d.getMilliseconds() + 60000;
        break;
    case 'Minutes':
        next = start + k * 60000;
        limit = start - d.getMinutes() * 60000 - d.getSeconds() * 1000 - d.getMilliseconds() + 3600000;
        break;
    case 'Hours': {
        next = start + k * 3600000;
        limit = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime();
        break;
    }
    case 'Days':
        next = setYear(d, d.getFullYear(), d.getMonth(), d.getDate() + k).getTime();
        limit = setYear(d, d.getFullYear(), d.getMonth() + 1, 1).getTime();
        break;
    case 'Weeks':
        return dateFromDayNumber(localDayNumber(d) + 7 * k).getTime();
    case 'Months':
        next = setYear(d, d.getFullYear(), d.getMonth() + k, 1).getTime();
        limit = setYear(d, d.getFullYear() + 1, 0, 1).getTime();
        break;
    default:
        return setYear(d, d.getFullYear() + k, 0, 1).getTime();
    }
    return Math.min(next, limit);
}
