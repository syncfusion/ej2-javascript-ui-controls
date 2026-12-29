import { getValue } from '@syncfusion/ej2-base';
import { Series } from '../series/chart-series';
import { BoostSeriesData } from './boost-interface';
import { NumericColumn, SeriesColumns, getColumn } from '../utils/column-data';

let versionCounter: number = 0;

/**
 * Converts an arbitrary value to a number or NaN.
 *
 * @param {Object} value - The input value.
 * @returns {number} - Numeric representation or NaN.
 * @private
 */
function toNumber(value: Object): number {
    if (value === null || value === undefined || value === '') { return NaN; }
    if (typeof value === 'number') { return value; }
    if (value instanceof Date) { return value.getTime(); }
    const parsed: number = +value;
    return isNaN(parsed) ? new Date(value as string).getTime() : parsed;
}

/**
 * Whether the series is an OHLC series (HiloOpenClose, Candle).
 *
 * @param {Series} series - The series.
 * @returns {boolean} - True for OHLC types.
 * @private
 */
export function isOhlcType(series: Series): boolean {
    return series.type === 'HiloOpenClose' || series.type === 'Candle';
}

/**
 * Whether the series is a range or Hilo series, which carry high and low values instead of y.
 *
 * @param {Series} series - The series.
 * @returns {boolean} - True for range types.
 * @private
 */
export function isRangeType(series: Series): boolean {
    return series.type === 'RangeColumn' || series.type === 'RangeArea' || series.type === 'RangeStepArea'
        || series.type === 'SplineRangeArea' || series.type === 'Hilo';
}

/**
 * Histogram, Waterfall and Pareto bin or accumulate the rows before boosting, so they always read the processed rows.
 *
 * @param {Series} series - The series.
 * @returns {boolean} - False for types that cannot read a column data source directly.
 * @private
 */
export function usesColumns(series: Series): boolean {
    return series.type !== 'Histogram' && series.type !== 'Waterfall' && series.category !== 'Pareto';
}

/**
 * Columns of the series when its data source is column-oriented (`dataSource: { x: Float64Array, y: Float64Array }`),
 * resolved through the series mapping names. Returns null for row data and for types that need the processed rows.
 *
 * @param {Series} series - The series.
 * @returns {SeriesColumns} - The resolved columns, or null.
 * @private
 */
export function getSeriesColumns(series: Series): SeriesColumns {
    const source: Object = series.columnSource;
    if (!source || !usesColumns(series)) {
        return null;
    }
    return {
        x: getColumn(source, series.xName),
        y: getColumn(source, series.yName),
        high: getColumn(source, series.high),
        low: getColumn(source, series.low),
        open: getColumn(source, series.open),
        close: getColumn(source, series.close),
        size: getColumn(source, series.size)
    };
}

/**
 * Key of the series in the boost state. Indicator series share the index of their indicator.
 *
 * @param {Series} series - The series.
 * @returns {string} - Unique key.
 * @private
 */
export function seriesKey(series: Series): string {
    return series.category === 'Indicator' ? 'I' + series.index + '_' + series.name : String(series.index);
}

/**
 * Number of rows the series would provide to the boost pipeline.
 *
 * @param {Series} series - The series.
 * @returns {number} - Row count.
 * @private
 */
export function getRowCount(series: Series): number {
    const columns: SeriesColumns = getSeriesColumns(series);
    if (columns && columns.x && isOhlcType(series) && columns.high && columns.low && columns.open && columns.close) {
        return Math.min(columns.x.length, columns.high.length, columns.low.length, columns.open.length, columns.close.length);
    }
    if (columns && columns.x && isRangeType(series) && columns.high && columns.low) {
        return Math.min(columns.x.length, columns.high.length, columns.low.length);
    }
    if (columns && columns.x && columns.y) {
        return Math.min(columns.x.length, columns.y.length);
    }
    return series.currentViewData ? (series.currentViewData as Object[]).length : 0;
}

/**
 * Checks whether a column is backed by a typed float array.
 *
 * @param {NumericColumn} column - The numeric column.
 * @returns {boolean} - True when backed by Float64Array or Float32Array.
 * @private
 */
function isFloatColumn(column: NumericColumn): boolean {
    return column instanceof Float64Array || column instanceof Float32Array;
}

/**
 * Single pass conversion of the common x/y layout (Line, Scatter, Area, Column, Bar and stacking types without
 * empty point replacement). It avoids per-row closures and, when the caller passes Float32Array or Float64Array
 * columns, borrows them instead of copying. The first-render time of large series is dominated by this loop.
 *
 * @param {Series} series - The series.
 * @param {SeriesColumns} columns - Caller columns, or null to read the data rows.
 * @param {number} length - Row count.
 * @param {boolean} allowZeroCopy - False forces copies; used when a borrowed buffer would need a write.
 * @returns {BoostSeriesData} - Columnar data.
 * @private
 */
function buildSimpleData(series: Series, columns: SeriesColumns, length: number, allowZeroCopy: boolean): BoostSeriesData {
    const xs: NumericColumn = columns ? columns.x : null;
    const ys: NumericColumn = columns ? columns.y : null;
    // Float32 widens to Float64 without loss, so borrowing never changes a value.
    const borrow: boolean = allowZeroCopy && !!columns && isFloatColumn(xs) && isFloatColumn(ys);
    const x: Float64Array | Float32Array = borrow ? xs as Float32Array : new Float64Array(length);
    const y: Float64Array | Float32Array = borrow ? ys as Float32Array : new Float64Array(length);
    const rows: Object[] = columns ? null : series.currentViewData as Object[];
    const complex: boolean = series.enableComplexProperty;
    const xName: string = series.xName; const yName: string = series.yName;
    let xMin: number = Infinity; let xMax: number = -Infinity;
    let yMin: number = Infinity; let yMax: number = -Infinity;
    let isXSorted: boolean = true; let hasGaps: boolean = false;
    let minDelta: number = Infinity; let previous: number = -Infinity;
    for (let i: number = 0; i < length; i++) {
        let xv: number; let yv: number;
        if (columns) {
            const a: Object = xs[i as number]; const b: Object = ys[i as number];
            xv = typeof a === 'number' ? a : toNumber(a); yv = typeof b === 'number' ? b : toNumber(b);
        } else {
            const row: Object = rows[i as number];
            const a: Object = complex ? getValue(xName, row) : row[xName as string];
            const b: Object = complex ? getValue(yName, row) : row[yName as string];
            xv = typeof a === 'number' ? a : toNumber(a); yv = typeof b === 'number' ? b : toNumber(b);
        }
        if (xv !== xv) {
            // Marking the row as a gap needs a write, which a borrowed buffer must not receive.
            if (borrow && yv === yv) { return buildSeriesData(series, false); }
            yv = NaN;
        }
        if (!borrow) { x[i as number] = xv; y[i as number] = yv; }
        if (yv !== yv) { hasGaps = true; continue; }
        if (xv < previous) { isXSorted = false; }
        if (xv > previous && xv - previous < minDelta) { minDelta = xv - previous; }
        previous = xv;
        if (xv < xMin) { xMin = xv; }
        if (xv > xMax) { xMax = xv; }
        if (yv < yMin) { yMin = yv; }
        if (yv > yMax) { yMax = yv; }
    }
    if (minDelta === Infinity) { minDelta = 1; }
    if (!isXSorted) { minDelta = Math.max((xMax - xMin) / Math.max(length, 1), 1e-9); }
    return {
        length: length, x: x, y: y, isXSorted: isXSorted, hasGaps: hasGaps, minDelta: minDelta,
        xMin: xMin, xMax: xMax, yMin: yMin, yMax: yMax, version: ++versionCounter
    };
}

/**
 * Converts the series data into typed columns and computes the extremes.
 *
 * @param {Series} series - The series.
 * @param {boolean} allowZeroCopy - False forces copies; used when a borrowed buffer would need a write.
 * @returns {BoostSeriesData} - Columnar data.
 * @private
 */
export function buildSeriesData(series: Series, allowZeroCopy: boolean = true): BoostSeriesData {
    const columns: SeriesColumns = getSeriesColumns(series);
    const range: boolean = isRangeType(series);
    const ohlc: boolean = isOhlcType(series);
    const bubble: boolean = series.type === 'Bubble';
    const fromColumns: boolean = !!(columns && columns.x && (
        ohlc ? (columns.high && columns.low && columns.open && columns.close) :
            range ? (columns.high && columns.low) :
                columns.y
    ));
    const length: number = getRowCount(series);
    const emptyModeName: string = series.emptyPointSettings ? series.emptyPointSettings.mode : 'Gap';
    if (!range && !ohlc && !bubble && series.type !== 'Waterfall' && series.type !== 'Histogram' && series.category !== 'Pareto'
        && emptyModeName !== 'Zero' && emptyModeName !== 'Average') {
        return buildSimpleData(series, fromColumns ? columns : null, length, allowZeroCopy);
    }
    const x: Float64Array = new Float64Array(length);
    const y: Float64Array = new Float64Array(length);
    const low: Float64Array = (range || ohlc) ? new Float64Array(length) : undefined;
    const open: Float64Array = ohlc ? new Float64Array(length) : undefined;
    const close: Float64Array = ohlc ? new Float64Array(length) : undefined;
    const size: Float64Array = bubble ? new Float64Array(length) : undefined;
    const rows: Object[] = fromColumns ? null : series.currentViewData as Object[];
    const complex: boolean = series.enableComplexProperty;
    const read: Function = (name: string, row: Object): number =>
        toNumber(complex ? getValue(name, row) : row[name as string]);
    let xMin: number = Infinity; let xMax: number = -Infinity;
    let yMin: number = Infinity; let yMax: number = -Infinity;
    let sizeMax: number = -Infinity;
    const emptyMode: string = emptyModeName;
    const fillEmpty: boolean = emptyMode === 'Zero' || emptyMode === 'Average';
    const emptyFlags: Uint8Array = fillEmpty ? new Uint8Array(length) : undefined;
    let anyEmpty: boolean = false;
    // Zero and Average replace a missing value like Series.setEmptyPoint does; the neighbours are the raw values of the adjacent rows.
    const neighbour: Function = (column: NumericColumn, name: string, j: number): number => {
        if (j < 0 || j >= length) { return 0; }
        return (fromColumns ? toNumber(column[j as number]) : read(name, rows[j as number])) || 0;
    };
    const fix: Function = (v: number, column: NumericColumn, name: string, i: number): number => {
        if (!isNaN(v)) { return v; }
        anyEmpty = true; emptyFlags[i as number] = 1;
        return emptyMode === 'Zero' ? 0 : (neighbour(column, name, i - 1) + neighbour(column, name, i + 1)) / 2;
    };
    let isXSorted: boolean = true; let hasGaps: boolean = false;
    let minDelta: number = Infinity;
    let previous: number = -Infinity;
    for (let i: number = 0; i < length; i++) {
        let xv: number; let yv: number; let lv: number = NaN; let ov: number = NaN; let cv: number = NaN; let sv: number = NaN;
        if (fromColumns) {
            xv = toNumber(columns.x[i as number]);
            if (ohlc) {
                yv = toNumber(columns.high[i as number]); lv = toNumber(columns.low[i as number]);
                ov = toNumber(columns.open[i as number]); cv = toNumber(columns.close[i as number]);
            } else if (range) {
                yv = toNumber(columns.high[i as number]); lv = toNumber(columns.low[i as number]);
            } else {
                yv = toNumber(columns.y[i as number]);
            }
            if (bubble && columns.size) { sv = toNumber(columns.size[i as number]); }
        } else {
            const row: Object = rows[i as number];
            xv = read(series.type === 'Histogram' ? 'x' : series.xName, row);
            if (ohlc) {
                yv = read(series.high, row); lv = read(series.low, row);
                ov = read(series.open, row); cv = read(series.close, row);
            } else if (range) {
                yv = read(series.high, row); lv = read(series.low, row);
            } else {
                yv = read(series.yName, row);
            }
            if (bubble) { sv = read(series.size, row); }
        }
        if (fillEmpty && !isNaN(xv)) {
            if (ohlc) {
                yv = fix(yv, columns && columns.high, series.high, i); lv = fix(lv, columns && columns.low, series.low, i);
                ov = fix(ov, columns && columns.open, series.open, i); cv = fix(cv, columns && columns.close, series.close, i);
            } else if (range) {
                yv = fix(yv, columns && columns.high, series.high, i); lv = fix(lv, columns && columns.low, series.low, i);
            } else if (!bubble) {
                yv = fix(yv, columns && columns.y, series.yName, i);
            }
        }
        if (isNaN(xv) || (range && isNaN(lv)) || (ohlc && (isNaN(lv) || isNaN(ov) || isNaN(cv)))) { yv = NaN; }
        x[i as number] = xv; y[i as number] = yv;
        if (range || ohlc) { low[i as number] = lv; }
        if (ohlc) { open[i as number] = ov; close[i as number] = cv; }
        if (bubble) { size[i as number] = sv; }
        if (isNaN(yv)) { hasGaps = true; continue; }
        if (xv < previous) { isXSorted = false; }
        if (xv > previous && xv - previous < minDelta) { minDelta = xv - previous; }
        previous = xv;
        if (xv < xMin) { xMin = xv; }
        if (xv > xMax) { xMax = xv; }
        const lowest: number = ohlc ? Math.min(yv, lv, ov, cv) : range ? Math.min(yv, lv) : yv;
        const highest: number = ohlc ? Math.max(yv, lv, ov, cv) : range ? Math.max(yv, lv) : yv;
        if (lowest < yMin) { yMin = lowest; }
        if (highest > yMax) { yMax = highest; }
        if (bubble && sv > sizeMax) { sizeMax = sv; }
    }
    if (fromColumns && series.category === 'Pareto' && series.type === 'Line') {
        // Row data is already cumulative at this point; columnar data is accumulated here.
        let total: number = 0; let running: number = 0;
        for (let i: number = 0; i < length; i++) { if (!isNaN(y[i as number])) { total += y[i as number]; } }
        yMin = Infinity; yMax = -Infinity;
        for (let i: number = 0; i < length; i++) {
            if (isNaN(y[i as number])) { continue; }
            running += y[i as number];
            y[i as number] = Number(((running / total) * 100).toFixed(2));
            if (y[i as number] < yMin) { yMin = y[i as number]; }
            if (y[i as number] > yMax) { yMax = y[i as number]; }
        }
    }
    let stackStart: Float64Array; let stackEnd: Float64Array; let waterfallKind: Uint8Array;
    if (series.type === 'Waterfall') {
        stackStart = new Float64Array(length); stackEnd = new Float64Array(length); waterfallKind = new Uint8Array(length);
        const sums: number[] = series.sumIndexes || []; const inter: number[] = series.intermediateSumIndexes || [];
        let running: number = 0; let interOrigin: number = 0;
        yMin = 0; yMax = 0;
        for (let i: number = 0; i < length; i++) {
            const yv: number = y[i as number];
            if (isNaN(yv)) { stackStart[i as number] = stackEnd[i as number] = NaN; continue; }
            const isSum: boolean = inter.indexOf(i) !== -1; const isTotal: boolean = sums.indexOf(i) !== -1;
            if (!isSum && !isTotal) { running += yv; }
            const from: number = isSum ? interOrigin : (isTotal ? 0 : (i > 0 && !isNaN(stackEnd[i - 1]) ? stackEnd[i - 1] : 0));
            stackStart[i as number] = from; stackEnd[i as number] = running;
            waterfallKind[i as number] = isSum || isTotal ? 2 : (yv < 0 ? 1 : 0);
            if (isSum) { interOrigin = running; }
            yMin = Math.min(yMin, from, running); yMax = Math.max(yMax, from, running);
        }
    }
    if (minDelta === Infinity) { minDelta = 1; }
    if (!isXSorted) { minDelta = Math.max((xMax - xMin) / Math.max(length, 1), 1e-9); }
    return {
        length: length, x: x, y: y, low: low, open: open, close: close, size: size, sizeMax: sizeMax, isXSorted: isXSorted,
        hasGaps: hasGaps,
        isEmpty: anyEmpty ? emptyFlags : undefined, minDelta: minDelta, xMin: xMin, xMax: xMax, yMin: yMin, yMax: yMax,
        version: ++versionCounter,
        stackStart: stackStart, stackEnd: stackEnd, waterfallKind: waterfallKind
    };
}

/**
 * Index range [start, end) of the points that can be seen inside the x range (one point of overlap on each side).
 *
 * @param {BoostSeriesData} data - Columnar data.
 * @param {number} min - Visible x minimum.
 * @param {number} max - Visible x maximum.
 * @returns {number[]} - Start and end index.
 * @private
 */
export function visibleSlice(data: BoostSeriesData, min: number, max: number): number[] {
    if (!data.isXSorted) { return [0, data.length]; }
    let lo: number = 0; let hi: number = data.length;
    while (lo < hi) {
        const mid: number = (lo + hi) >> 1;
        if (data.x[mid as number] < min) { lo = mid + 1; } else { hi = mid; }
    }
    const start: number = Math.max(lo - 1, 0);
    hi = data.length; let lo2: number = start;
    while (lo2 < hi) {
        const mid: number = (lo2 + hi) >> 1;
        if (data.x[mid as number] <= max) { lo2 = mid + 1; } else { hi = mid; }
    }
    return [start, Math.min(lo2 + 1, data.length)];
}
