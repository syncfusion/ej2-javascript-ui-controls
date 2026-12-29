/**
 * Date sections of the history list.
 *
 * A version belongs to the first section that matches, in local time: Today,
 * Yesterday, earlier this week, last week, earlier this month, last month, and
 * then one section per calendar month ("September 2025"). Keys are stable
 * strings so a section survives re-renders; labels come from `sectionLabel`.
 */
import { L10n } from '@syncfusion/ej2-base';

/**
 * Section key of versions from today.
 *
 * @hidden
 */
export const SECTION_TODAY: string = 'today';
/**
 * Section key of versions from yesterday.
 *
 * @hidden
 */
export const SECTION_YESTERDAY: string = 'yesterday';
/**
 * Section key of versions from earlier in the current week.
 *
 * @hidden
 */
export const SECTION_THIS_WEEK: string = 'thisWeek';
/**
 * Section key of versions from the previous week.
 *
 * @hidden
 */
export const SECTION_LAST_WEEK: string = 'lastWeek';
/**
 * Section key of versions from earlier in the current month.
 *
 * @hidden
 */
export const SECTION_THIS_MONTH: string = 'thisMonth';
/**
 * Section key of versions from the previous month.
 *
 * @hidden
 */
export const SECTION_LAST_MONTH: string = 'lastMonth';

const MONTH_PREFIX: string = 'm:';

const LOCALE_KEYS: { [key: string]: string } = {
    today: 'versionSectionToday',
    yesterday: 'versionSectionYesterday',
    thisWeek: 'versionSectionThisWeek',
    lastWeek: 'versionSectionLastWeek',
    thisMonth: 'versionSectionThisMonth',
    lastMonth: 'versionSectionLastMonth'
};

/**
 * Start of a local day, moved by whole days. Daylight-saving safe.
 *
 * @param {Date} day - Any time of the day.
 * @param {number} offset - Days to move.
 * @returns {number} Start of the day in milliseconds.
 */
function dayStart(day: Date, offset: number): number {
    return new Date(day.getFullYear(), day.getMonth(), day.getDate() + offset).getTime();
}

/**
 * Section of a version.
 *
 * @param {number} time - Version creation time.
 * @param {number} now - Current time.
 * @param {number} firstDay - First day of the week, 0 (Sunday) to 6.
 * @returns {string} Section key.
 *
 * @hidden
 */
export function sectionOf(time: number, now: number, firstDay: number): string {
    const today: Date = new Date(now);
    if (time >= dayStart(today, 0)) {
        return SECTION_TODAY;
    }
    if (time >= dayStart(today, -1)) {
        return SECTION_YESTERDAY;
    }
    const weekStart: number = dayStart(today, -((today.getDay() - firstDay + 7) % 7));
    if (time >= weekStart) {
        return SECTION_THIS_WEEK;
    }
    if (time >= dayStart(new Date(weekStart), -7)) {
        return SECTION_LAST_WEEK;
    }
    if (time >= new Date(today.getFullYear(), today.getMonth(), 1).getTime()) {
        return SECTION_THIS_MONTH;
    }
    if (time >= new Date(today.getFullYear(), today.getMonth() - 1, 1).getTime()) {
        return SECTION_LAST_MONTH;
    }
    const date: Date = new Date(time);
    return MONTH_PREFIX + date.getFullYear() + '-' + (date.getMonth() + 1);
}

/**
 * Milliseconds until the next local midnight, when sections move.
 *
 * @param {number} now - Current time.
 * @returns {number} Delay.
 *
 * @hidden
 */
export function untilMidnight(now: number): number {
    return dayStart(new Date(now), 1) - now;
}

/**
 * Display text of a section.
 *
 * @param {string} key - Section key.
 * @param {L10n} l10n - Localized strings.
 * @param {string} locale - Locale for month names.
 * @returns {string} Label, such as "Today" or "September 2025".
 *
 * @hidden
 */
export function sectionLabel(key: string, l10n: L10n, locale: string): string {
    if (key.indexOf(MONTH_PREFIX) !== 0) {
        return l10n.getConstant(LOCALE_KEYS[key as string]);
    }
    const parts: string[] = key.slice(MONTH_PREFIX.length).split('-');
    const date: Date = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
    try {
        return new Intl.DateTimeFormat(locale || undefined, { month: 'long', year: 'numeric' }).format(date);
    } catch (e) {
        return parts[0] + '-' + parts[1];
    }
}
