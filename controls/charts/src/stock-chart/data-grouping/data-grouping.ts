import { DataUtil } from '@syncfusion/ej2-data';
import { DataGroupingApproximation, DataGroupingBoundaryAnchor, DataGroupingIntervalType } from '../../common/utils/enum';
import { StockChart } from '../stock-chart';
import { StockSeries } from '../model/base';
import { IGroupInterval, normalizeUnits, selectInterval } from './units';
import { groupStart, nextGroupStart } from './calendar';
import { Accumulator, resolveApproximation } from './approximations';

/**
 * Private group boundary metadata attached (non-enumerable) to grouped records.
 *
 * @private
 */
export interface IGroupBounds {
    start: number;
    end: number;
}

/** Name of the private (non-enumerable) record field that holds the group boundaries. */
const GROUP_KEY: string = '__dataGroup';

interface IParsed {
    source: Object[];
    length: number;
    xName: string;
    times: number[];
    records: Object[];
    groupCache: { [key: string]: IGroup[] };
}

interface IGroup {
    start: number;
    end: number;
    lo: number;
    hi: number;
}

/** @private */
export interface IGroupingResult {
    data: Object[];
    key: string;
}

const supportedTypes: string[] = ['Line', 'Spline', 'Area', 'Column', 'Candle', 'Hilo', 'HiloOpenClose'];

/**
 * The `DataGrouping` module reduces the number of points of a stock series to the plot width.
 *
 * @private
 */
export class DataGrouping {
    private stockChart: StockChart;
    private parsedCache: { [key: string]: IParsed } = {};
    private selection: { [key: string]: string } = {};
    private measuredLength: number = null;
    private measuredContainer: number = null;
    /** @private */
    public estimateUsed: boolean = false;
    /** @private */
    public lastEstimate: number = null;
    /** @private */
    public isRegrouping: boolean = false;

    constructor(chart: StockChart) {
        this.stockChart = chart;
    }

    /**
     * Returns the module name.
     *
     * @returns {string} module name.
     * @private
     */
    protected getModuleName(): string {
        return 'DataGrouping';
    }

    /**
     * Drops the cached grouping state (data changed).
     *
     * @returns {void}
     * @private
     */
    public clearCache(): void {
        this.parsedCache = {};
        this.selection = {};
    }

    /**
     * Whether grouping can apply to the series.
     *
     * @param {StockSeries} series - stock series.
     * @returns {boolean} true when enabled and supported.
     * @private
     */
    public isActive(series: StockSeries): boolean {
        const settings: StockSeries['dataGrouping'] = series.dataGrouping;
        if (!settings || !settings.enabled || supportedTypes.indexOf(series.type as string) === -1) {
            return false;
        }
        const valueType: string = this.stockChart.primaryXAxis.valueType as string;
        return valueType === 'DateTime' || valueType === 'DateTimeCategory';
    }

    /**
     * Whether any series has grouping enabled.
     *
     * @returns {boolean} true when any series is active.
     * @private
     */
    public hasActiveSeries(): boolean {
        for (const series of this.stockChart.series) {
            if (this.isActive(series as StockSeries)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Estimates the plot length for the first render and uses the measured length afterwards.
     *
     * @param {number} container - container length (width, or height when transposed) of the cartesian chart.
     * @param {number} margins - margins along the same direction.
     * @returns {number} plot length in pixels.
     * @private
     */
    public plotLength(container: number, margins: number): number {
        if (this.measuredLength !== null && this.measuredContainer) {
            this.estimateUsed = false;
            this.lastEstimate = this.measuredLength * (container / this.measuredContainer);
            return this.lastEstimate;
        }
        this.estimateUsed = true;
        this.lastEstimate = Math.max(1, container - margins - 60);
        return this.lastEstimate;
    }

    /**
     * Stores the measured plot length. Returns true when the estimate used was off by more than 10%.
     *
     * @param {number} measured - measured clip rect length.
     * @param {number} container - container length.
     * @returns {boolean} true when a re-group is required.
     * @private
     */
    public recordMeasured(measured: number, container: number): boolean {
        if (!(measured > 0)) {
            return false;
        }
        const wasEstimate: boolean = this.estimateUsed;
        this.measuredLength = measured;
        this.measuredContainer = container;
        this.estimateUsed = false;
        return wasEstimate && this.lastEstimate !== null && Math.abs(measured - this.lastEstimate) / measured > 0.1;
    }

    /**
     * Groups the series data for the chart.
     *
     * @param {StockSeries} series - stock series.
     * @param {Object[]} source - complete raw data.
     * @param {number} rangeMin - visible minimum.
     * @param {number} rangeMax - visible maximum.
     * @param {number} plotLength - plot length in pixels.
     * @returns {IGroupingResult} grouped records, or null when raw points are rendered.
     * @private
     */
    public processSeries(series: StockSeries, source: Object[], rangeMin: number, rangeMax: number,
                         plotLength: number): IGroupingResult {
        if (!this.isActive(series) || !source || !(source instanceof Array)) {
            return null;
        }
        const result: IGroupingResult = this.group(series, source, rangeMin, rangeMax, plotLength, false);
        const selectionKey: string = 's' + this.stockChart.series.indexOf(series);
        const current: string = result ? result.key : 'raw';
        const previous: string = this.selection[selectionKey as string];
        if (previous !== undefined && previous !== current && this.stockChart.selectedDataIndexes &&
            this.stockChart.selectedDataIndexes.length) {
            this.stockChart.setProperties({ selectedDataIndexes: [] }, true);
        }
        this.selection[selectionKey as string] = current;
        return result;
    }

    /**
     * Groups the series data for the range navigator over the complete range.
     *
     * @param {StockSeries} series - stock series.
     * @param {Object[]} source - raw data.
     * @param {number} plotLength - navigator plot length.
     * @returns {IGroupingResult} grouped records or null.
     * @private
     */
    public processNavigatorSeries(series: StockSeries, source: Object[], plotLength: number): IGroupingResult {
        if (!this.isActive(series) || !source || !(source instanceof Array)) {
            return null;
        }
        return this.group(series, source, null, null, plotLength, true);
    }

    /**
     * Whether a new visible range selects a different grouping than the last render for any series.
     *
     * @param {number} rangeMin - new minimum.
     * @param {number} rangeMax - new maximum.
     * @param {number} plotLength - plot length.
     * @returns {boolean} true when a re-group changes the output.
     * @private
     */
    public needsRegroup(rangeMin: number, rangeMax: number, plotLength: number): boolean {
        for (const s of this.stockChart.series) {
            const series: StockSeries = s as StockSeries;
            if (!this.isActive(series)) {
                continue;
            }
            const source: Object[] = (series.liveCompleteData as Object[]) || (series.localData as Object[]) ||
                (series.dataSource as Object[]);
            if (!(source instanceof Array)) {
                continue;
            }
            const result: IGroupingResult = this.group(series, source, rangeMin, rangeMax, plotLength, false, true);
            if ((result ? result.key : 'raw') !== this.selection['s' + this.stockChart.series.indexOf(series)]) {
                return true;
            }
        }
        return false;
    }

    /**
     * Releases the caches.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        this.clearCache();
    }

    private toTime(raw: Object): number {
        if (typeof raw === 'number') {
            return raw;
        }
        if (raw instanceof Date) {
            return raw.getTime();
        }
        if (raw === null || raw === undefined || raw === '') {
            return NaN;
        }
        return new Date(DataUtil.parse.parseJson({ val: raw }).val).getTime();
    }

    private parse(series: StockSeries, source: Object[]): IParsed {
        const cacheKey: string = 'p' + this.stockChart.series.indexOf(series);
        const cached: IParsed = this.parsedCache[cacheKey as string];
        if (cached && cached.source === source && cached.length === source.length && cached.xName === series.xName) {
            return cached;
        }
        const length: number = source.length;
        let times: number[] = [];
        let records: Object[] = [];
        let sorted: boolean = true;
        let previous: number = -Infinity;
        for (let i: number = 0; i < length; i++) {
            const record: Object = source[i as number];
            if (record === null || record === undefined) {
                continue;
            }
            const t: number = this.toTime(record[series.xName as string]);
            if (isNaN(t) || !isFinite(t)) {
                continue;
            }
            if (t < previous) {
                sorted = false;
            }
            previous = t;
            times.push(t);
            records.push(record);
        }
        if (!sorted) {
            const order: number[] = [];
            for (let i: number = 0; i < times.length; i++) {
                order.push(i);
            }
            const t0: number[] = times;
            order.sort((a: number, b: number) => (t0[a as number] - t0[b as number]) || (a - b));
            const r0: Object[] = records;
            times = order.map((i: number) => t0[i as number]);
            records = order.map((i: number) => r0[i as number]);
        }
        const parsed: IParsed = { source: source, length: length, xName: series.xName, times: times, records: records, groupCache: {} };
        this.parsedCache[cacheKey as string] = parsed;
        return parsed;
    }

    private lowerBound(times: number[], value: number): number {
        let lo: number = 0;
        let hi: number = times.length;
        while (lo < hi) {
            const mid: number = (lo + hi) >>> 1;
            if (times[mid as number] < value) {
                lo = mid + 1;
            } else {
                hi = mid;
            }
        }
        return lo;
    }

    private pixelWidth(series: StockSeries): number {
        const value: number = series.dataGrouping.groupPixelWidth;
        if (typeof value === 'number' && isFinite(value) && value > 0) {
            return value;
        }
        return ['Line', 'Spline', 'Area'].indexOf(series.type as string) > -1 ? 2 : 10;
    }

    private scan(parsed: IParsed, lo: number, hi: number, type: DataGroupingIntervalType, k: number): IGroup[] {
        const groups: IGroup[] = [];
        const times: number[] = parsed.times;
        let current: IGroup = null;
        for (let i: number = lo; i < hi; i++) {
            const t: number = times[i as number];
            if (current === null || t >= current.end) {
                if (current) {
                    current.hi = i;
                }
                const start: number = groupStart(t, type, k);
                current = { start: start, end: nextGroupStart(start, type, k), lo: i, hi: hi };
                groups.push(current);
            }
        }
        return groups;
    }

    private group(series: StockSeries, source: Object[], rangeMin: number, rangeMax: number, plotLength: number,
                  isNavigator: boolean, dryRun: boolean = false): IGroupingResult {
        const settings: StockSeries['dataGrouping'] = series.dataGrouping;
        const parsed: IParsed = this.parse(series, source);
        const times: number[] = parsed.times;
        const total: number = times.length;
        if (total === 0) {
            return null;
        }
        let vMin: number = Number(rangeMin);
        let vMax: number = Number(rangeMax);
        if (isNavigator || rangeMin === null || rangeMin === undefined || isNaN(vMin)) {
            vMin = times[0];
        }
        if (isNavigator || rangeMax === null || rangeMax === undefined || isNaN(vMax)) {
            vMax = times[total - 1];
        }
        const capacity: number = Math.max(1, Math.floor(plotLength / this.pixelWidth(series)));
        const first: number = this.lowerBound(times, vMin);
        let last: number = this.lowerBound(times, vMax);
        while (last < total && times[last as number] <= vMax) {
            last++;
        }
        const n: number = last - first;
        if (!settings.forced && n <= capacity) {
            return null;
        }
        const table: IGroupInterval[] = normalizeUnits(settings.units);
        const interval: IGroupInterval = selectInterval(table, (vMax - vMin) / capacity);
        const type: DataGroupingIntervalType = interval.intervalType;
        const k: number = interval.multiple;
        const approximation: DataGroupingApproximation = resolveApproximation(series.type as string, settings.approximation);
        const key: string = type + '|' + k;
        if (dryRun) {
            return { data: null, key: key };
        }
        let groups: IGroup[];
        if (settings.groupAll || isNavigator) {
            groups = parsed.groupCache[key as string] || (parsed.groupCache[key as string] = this.scan(parsed, 0, total, type, k));
        } else {
            // groupAll false: crop the raw points to the visible range first, then group only those points.
            groups = this.scan(parsed, first, last, type, k);
        }
        // Crop to groups intersecting the visible range plus one grouped point on each side.
        let from: number = 0;
        while (from < groups.length && groups[from as number].end <= vMin) {
            from++;
        }
        let to: number = groups.length - 1;
        while (to >= 0 && groups[to as number].start > vMax) {
            to--;
        }
        // A neighbouring group is kept only when its anchored point falls inside the visible range, so groups outside the
        // range (for example the previous week with the Start anchor) neither render nor stretch the axis.
        const edgeAnchor: DataGroupingBoundaryAnchor = this.validAnchor(settings.anchor, false) || 'Start';
        const inRange: (g: number) => boolean = (g: number): boolean => {
            const at: number = this.anchorTime(groups[g as number], edgeAnchor, parsed);
            return at >= vMin && at <= vMax;
        };
        if (from > 0 && inRange(from - 1)) {
            from--;
        }
        if (to < groups.length - 1 && inRange(to + 1)) {
            to++;
        }
        const output: Object[] = [];
        for (let g: number = from; g <= to; g++) {
            output.push(this.build(series, parsed, groups[g as number], approximation, settings,
                                   groups[g as number].lo === 0, groups[g as number].hi === total));
        }
        return { data: output, key: key };
    }

    private anchorTime(group: IGroup, anchor: DataGroupingBoundaryAnchor, parsed: IParsed): number {
        switch (anchor) {
        case 'Middle': return (group.start + group.end) / 2;
        case 'End': return group.end;
        case 'FirstPoint': return parsed.times[group.lo];
        case 'LastPoint': return parsed.times[group.hi - 1];
        default: return group.start;
        }
    }

    private build(series: StockSeries, parsed: IParsed, group: IGroup, approximation: DataGroupingApproximation,
                  settings: StockSeries['dataGrouping'], isFirst: boolean, isLast: boolean): Object {
        let anchor: DataGroupingBoundaryAnchor = this.validAnchor(settings.anchor, false) || 'Start';
        if (isFirst && this.validAnchor(settings.firstAnchor, true)) {
            anchor = settings.firstAnchor;
        }
        if (isLast && this.validAnchor(settings.lastAnchor, true)) {
            anchor = settings.lastAnchor;
        }
        const record: Object = {};
        const firstRecord: Object = parsed.records[group.lo];
        for (const prop in firstRecord) {
            if (Object.prototype.hasOwnProperty.call(firstRecord, prop)) {
                record[prop as string] = firstRecord[prop as string];
            }
        }
        const type: string = series.type as string;
        const fields: { [key: string]: Accumulator } = {};
        const names: { [key: string]: string } = {};
        if (type === 'Candle' || type === 'HiloOpenClose') {
            names.open = series.open; names.high = series.high; names.low = series.low; names.close = series.close;
            names.volume = series.volume;
        } else if (type === 'Hilo') {
            names.high = series.high; names.low = series.low;
        } else {
            names.value = series.yName ? series.yName : series.close;
        }
        const fieldKeys: string[] = Object.keys(names);
        for (const field of fieldKeys) {
            if (names[field as string]) {
                fields[field as string] = new Accumulator();
            }
        }
        const activeFields: string[] = Object.keys(fields);
        for (let i: number = group.lo; i < group.hi; i++) {
            const raw: Object = parsed.records[i as number];
            for (const field of activeFields) {
                fields[field as string].add(raw[names[field as string]]);
            }
        }
        for (const field of activeFields) {
            let value: number;
            if (field === 'volume') {
                value = fields[field as string].result('Sum');
            } else if (field === 'value') {
                value = fields[field as string].result(approximation);
            } else if (field === 'open') {
                value = fields[field as string].result('Open');
            } else if (field === 'high') {
                value = fields[field as string].result('High');
            } else if (field === 'low') {
                value = fields[field as string].result('Low');
            } else {
                value = fields[field as string].result('Close');
            }
            record[names[field as string]] = value;
        }
        record[series.xName as string] = new Date(this.anchorTime(group, anchor, parsed));
        const bounds: IGroupBounds = { start: group.start, end: group.end };
        Object.defineProperty(record, GROUP_KEY, { value: bounds, enumerable: false, configurable: true, writable: true });
        return record;
    }

    private validAnchor(anchor: string, boundary: boolean): DataGroupingBoundaryAnchor {
        const list: string[] = boundary ? ['Start', 'Middle', 'End', 'FirstPoint', 'LastPoint'] : ['Start', 'Middle', 'End'];
        return list.indexOf(anchor) > -1 ? anchor as DataGroupingBoundaryAnchor : null;
    }
}
