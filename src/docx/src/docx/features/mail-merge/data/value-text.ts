/**
 * Culture-independent default conversion of a value to merge text (DD-2).
 * A `Date` without a format switch is `toISOString()` (INV-2, closed); custom formats use the field switches.
 *
 * @param {unknown} value - The value.
 * @returns {string} The text.
 * @private
 */
export function toMergeText(value: unknown): string {
    if (value === null || value === undefined) {
        return '';
    }
    if (typeof value === 'string') {
        return value;
    }
    if (typeof value === 'number') {
        return value === 0 ? '0' : String(value);
    }
    if (typeof value === 'boolean') {
        return value ? 'True' : 'False';
    }
    if (typeof value === 'bigint' || (typeof value === 'object' && Object.prototype.toString.call(value) === '[object BigInt]')) {
        return String(value);
    }
    if (value instanceof Date) {
        return dateToDefaultText(value);
    }
    if (typeof value === 'object') {
        const own: unknown = (value as { toString?: unknown }).toString;
        if (typeof own === 'function' && own !== Object.prototype.toString && !(value instanceof Uint8Array)) {
            return String((own as () => unknown).call(value));
        }
    }
    return '';
}

/**
 * Default text of a `Date` (INV-2, closed): `toISOString()`; an invalid date yields an empty text.
 *
 * @param {Date} value - The date.
 * @returns {string} The text.
 * @private
 */
export function dateToDefaultText(value: Date): string {
    return isNaN(value.getTime()) ? '' : value.toISOString();
}
