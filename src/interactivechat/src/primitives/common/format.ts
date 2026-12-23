import { Internationalization } from '@syncfusion/ej2-base';

/**
 * Locale-aware formatting of durations and sizes.
 */

const BYTE_UNITS: string[] = ['B', 'KB', 'MB', 'GB', 'TB'];

/**
 * Formats a number with at most one fraction digit in the given locale.
 *
 * @param {number} value - The number.
 * @param {string} locale - The locale; the global EJ2 culture when empty.
 * @param {number} digits - Maximum fraction digits.
 * @returns {string} The formatted number.
 */
function formatNumber(value: number, locale: string, digits: number): string {
    const intl: Internationalization = new Internationalization(locale || undefined);
    const factor: number = Math.pow(10, digits);
    return intl.formatNumber(Math.round(value * factor) / factor, { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

/**
 * Formats a duration: below one second in milliseconds (`850 ms`), below one minute in seconds with one decimal
 * (`4.2 s`), below one hour in minutes and seconds (`1 min 5 s`), and above that in hours and minutes (`1 h 5 min`).
 *
 * @param {number} ms - The duration in milliseconds.
 * @param {string} locale - Optional locale for the numbers.
 * @returns {string} The formatted duration, or an empty string for a negative or non-finite value.
 */
export function formatDuration(ms: number, locale?: string): string {
    if (typeof ms !== 'number' || !isFinite(ms) || ms < 0) {
        return '';
    }
    if (Math.round(ms) < 1000) {
        return formatNumber(Math.round(ms), locale, 0) + ' ms';
    }
    const seconds: number = Math.round(ms / 100) / 10;
    if (seconds < 60) {
        return formatNumber(seconds, locale, 1) + ' s';
    }
    const totalSeconds: number = Math.round(ms / 1000);
    if (totalSeconds < 3600) {
        const minutes: number = Math.floor(totalSeconds / 60);
        const rest: number = totalSeconds % 60;
        return formatNumber(minutes, locale, 0) + ' min' + (rest ? ' ' + formatNumber(rest, locale, 0) + ' s' : '');
    }
    const totalMinutes: number = Math.round(totalSeconds / 60);
    const hours: number = Math.floor(totalMinutes / 60);
    const restMinutes: number = totalMinutes % 60;
    return formatNumber(hours, locale, 0) + ' h' + (restMinutes ? ' ' + formatNumber(restMinutes, locale, 0) + ' min' : '');
}

/**
 * Formats a size in bytes with binary units (`512 B`, `1.5 KB`, `20 MB`).
 *
 * @param {number} bytes - The size in bytes.
 * @param {string} locale - Optional locale for the numbers.
 * @returns {string} The formatted size, or an empty string for a negative or non-finite value.
 */
export function formatBytes(bytes: number, locale?: string): string {
    if (typeof bytes !== 'number' || !isFinite(bytes) || bytes < 0) {
        return '';
    }
    let value: number = bytes;
    let unit: number = 0;
    while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
        value = value / 1024;
        unit++;
    }
    if (unit > 0 && Math.round(value * 10) / 10 >= 1024 && unit < BYTE_UNITS.length - 1) {
        value = value / 1024;
        unit++;
    }
    return formatNumber(unit === 0 ? Math.round(value) : value, locale, unit === 0 ? 0 : 1) + ' ' + BYTE_UNITS[unit as number];
}
