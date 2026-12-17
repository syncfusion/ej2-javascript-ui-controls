import { DataManager } from '@syncfusion/ej2-data';

/**
 * A column of values in a column data source: a plain array or a typed array.
 * Numeric columns should use `Float64Array` (or `Float32Array` for values that fit in 32 bits).
 */
export type NumericColumn = number[] | Float64Array | Float32Array | Int32Array | Uint32Array;

/**
 * Columns of one series, resolved from a column data source through the series mapping names
 * (`xName`, `yName`, `high`, `low`, `open`, `close` and `size`).
 *
 * @private
 */
export interface SeriesColumns {
    /** X values. For DateTime axes, milliseconds since epoch. */
    x: NumericColumn;
    /** Y values. Not used by range and Hilo series. */
    y?: NumericColumn;
    /** High values of range, Hilo and OHLC series. */
    high?: NumericColumn;
    /** Low values of range, Hilo and OHLC series. */
    low?: NumericColumn;
    /** Open values of OHLC series. */
    open?: NumericColumn;
    /** Close values of OHLC series. */
    close?: NumericColumn;
    /** Bubble sizes. */
    size?: NumericColumn;
}

/**
 * Checks whether a value can be used as a column: an array or a typed array.
 *
 * @param {Object} value - The value to check.
 * @returns {boolean} - True for arrays and typed arrays.
 * @private
 */
export function isColumn(value: Object): boolean {
    return Array.isArray(value) || (!!value && ArrayBuffer.isView(value) && !(value instanceof DataView));
}

/**
 * Checks whether a data source is column-oriented: a plain object whose every property is an array or a typed array,
 * for example `{ x: Float64Array, y: Float64Array }`. Arrays of row objects and `DataManager` instances are not.
 *
 * @param {Object} source - The data source of a series or chart.
 * @returns {boolean} - True for a column data source.
 * @private
 */
export function isColumnData(source: Object): boolean {
    if (!source || typeof source !== 'object' || Array.isArray(source) || source instanceof DataManager ||
        ArrayBuffer.isView(source)) {
        return false;
    }
    const keys: string[] = Object.keys(source);
    if (!keys.length) {
        return false;
    }
    for (const key of keys) {
        if (!isColumn(source[key as string])) {
            return false;
        }
    }
    return true;
}

/**
 * Number of rows in a column data source. When the columns differ in length, the shortest decides.
 *
 * @param {Object} source - The column data source.
 * @returns {number} - The row count.
 * @private
 */
export function getColumnDataLength(source: Object): number {
    let length: number = Infinity;
    for (const key of Object.keys(source)) {
        length = Math.min(length, (source[key as string] as NumericColumn).length);
    }
    return length === Infinity ? 0 : length;
}

/**
 * Number of rows of any data source: an array of rows or a column data source.
 *
 * @param {Object} source - The data source.
 * @returns {number} - The row count, or 0 when the source has no length.
 * @private
 */
export function getDataLength(source: Object): number {
    if (isColumnData(source)) {
        return getColumnDataLength(source);
    }
    return source && (source as Object[]).length ? (source as Object[]).length : 0;
}

/**
 * Returns the column with the given name, or undefined when the name is empty or the column does not exist.
 *
 * @param {Object} source - The column data source.
 * @param {string} name - The column name (a series mapping name such as `xName`).
 * @returns {NumericColumn} - The column.
 * @private
 */
export function getColumn(source: Object, name: string): NumericColumn {
    if (!source || !name) {
        return undefined;
    }
    const column: Object = source[name as string];
    return isColumn(column) ? column as NumericColumn : undefined;
}

/**
 * Reads one cell of a column data source. NaN is returned as null, the empty value of row data.
 *
 * @param {Object} source - The column data source.
 * @param {string} name - The column name.
 * @param {number} index - The row index.
 * @returns {Object} - The value.
 * @private
 */
export function getColumnValue(source: Object, name: string, index: number): Object {
    const column: NumericColumn = getColumn(source, name);
    if (!column || index < 0 || index >= column.length) {
        return undefined;
    }
    const value: Object = column[index as number];
    return value !== value ? null : value;
}

/**
 * Builds the row object of one index of a column data source, with one property per column.
 *
 * @param {Object} source - The column data source.
 * @param {number} index - The row index.
 * @returns {Object} - The row object.
 * @private
 */
export function getColumnRow(source: Object, index: number): Object {
    const row: Object = {};
    for (const key of Object.keys(source)) {
        const value: Object = (source[key as string] as NumericColumn)[index as number];
        row[key as string] = value !== value ? null : value;
    }
    return row;
}

/**
 * Converts a column data source to an array of row objects, for the features that read rows.
 * NaN becomes null, which is how row data marks an empty point.
 *
 * @param {Object} source - The column data source.
 * @returns {Object[]} - One row object per index.
 * @private
 */
export function columnsToRows(source: Object): Object[] {
    const keys: string[] = Object.keys(source);
    const columns: NumericColumn[] = [];
    for (const key of keys) {
        columns.push(source[key as string] as NumericColumn);
    }
    const length: number = getColumnDataLength(source);
    const rows: Object[] = new Array(length);
    for (let i: number = 0; i < length; i++) {
        const row: Object = {};
        for (let k: number = 0; k < keys.length; k++) {
            const value: Object = columns[k as number][i as number];
            row[keys[k as number]] = value !== value ? null : value;
        }
        rows[i as number] = row;
    }
    return rows;
}

/**
 * Returns a copy of a column data source with one row appended. Each column keeps its array type; a column the
 * row has no value for gets NaN (typed arrays) or null (plain arrays).
 *
 * @param {Object} source - The column data source.
 * @param {Object} row - The row object to append.
 * @returns {Object} - The new column data source.
 * @private
 */
export function appendColumnRow(source: Object, row: Object): Object {
    const length: number = getColumnDataLength(source);
    const result: Object = {};
    for (const key of Object.keys(source)) {
        const column: NumericColumn = source[key as string] as NumericColumn;
        let value: Object = row ? row[key as string] : undefined;
        if (value instanceof Date) {
            value = value.getTime();
        }
        if (Array.isArray(column)) {
            const copy: Object[] = (column as Object[]).slice(0, length);
            copy.push(value === undefined ? null : value);
            result[key as string] = copy;
        } else {
            const copy: NumericColumn = new (column.constructor as Float64ArrayConstructor)(length + 1);
            (copy as Float64Array).set((column as Float64Array).subarray(0, length));
            copy[length as number] = (value === undefined || value === null) ? NaN : +value;
            result[key as string] = copy;
        }
    }
    return result;
}

/**
 * Returns a copy of a column data source without the row at the given index.
 *
 * @param {Object} source - The column data source.
 * @param {number} index - The row index to remove.
 * @returns {Object} - The new column data source.
 * @private
 */
export function removeColumnRow(source: Object, index: number): Object {
    const length: number = getColumnDataLength(source);
    const result: Object = {};
    for (const key of Object.keys(source)) {
        const column: NumericColumn = source[key as string] as NumericColumn;
        if (Array.isArray(column)) {
            const copy: Object[] = (column as Object[]).slice(0, length);
            copy.splice(index, 1);
            result[key as string] = copy;
        } else {
            const copy: NumericColumn = new (column.constructor as Float64ArrayConstructor)(length - 1);
            (copy as Float64Array).set((column as Float64Array).subarray(0, index));
            (copy as Float64Array).set((column as Float64Array).subarray(index + 1, length), index);
            result[key as string] = copy;
        }
    }
    return result;
}
