import { DataGroupingIntervalType } from '../../common/utils/enum';
import { StockChartDataGroupingUnit } from '../model/base';

/**
 * Unit table, nominal durations and interval selection for the stock chart data grouping (FR-03, FR-06).
 */

/** @private */
export interface IGroupInterval {
    intervalType: DataGroupingIntervalType;
    multiple: number;
}

/** @private Nominal durations in milliseconds. Used only to choose an interval, never to compute boundaries. */
export const nominalDuration: { [key: string]: number } = {
    Milliseconds: 1,
    Seconds: 1000,
    Minutes: 60000,
    Hours: 3600000,
    Days: 86400000,
    Weeks: 604800000,
    Months: 2629800000,
    Years: 31557600000
};

const unitOrder: string[] = ['Milliseconds', 'Seconds', 'Minutes', 'Hours', 'Days', 'Weeks', 'Months', 'Years'];

const defaultUnits: { [key: string]: number[] } = {
    Milliseconds: [1, 2, 5, 10, 20, 25, 50, 100, 200, 500],
    Seconds: [1, 2, 5, 10, 15, 30],
    Minutes: [1, 2, 5, 10, 15, 30],
    Hours: [1, 2, 3, 4, 6, 8, 12],
    Days: [1],
    Weeks: [1],
    Months: [1, 3, 6],
    Years: [1]
};

function buildDefault(): IGroupInterval[] {
    const result: IGroupInterval[] = [];
    for (const type of unitOrder) {
        for (const m of defaultUnits[type as string]) {
            result.push({ intervalType: type as DataGroupingIntervalType, multiple: m });
        }
    }
    return result;
}

/**
 * Validates the `units` setting and returns the permitted (unit, multiple) table.
 *
 * @param {StockChartDataGroupingUnit[]} units - user units.
 * @returns {IGroupInterval[]} permitted table sorted by nominal duration.
 * @private
 */
export function normalizeUnits(units: StockChartDataGroupingUnit[]): IGroupInterval[] {
    if (!units || !(units instanceof Array) || units.length === 0) {
        return buildDefault();
    }
    const map: { [key: string]: number[] } = {};
    for (const unit of units) {
        if (!unit || unitOrder.indexOf(unit.intervalType as string) === -1) {
            continue;
        }
        const type: string = unit.intervalType as string;
        const source: number[] = (unit.intervals === undefined || unit.intervals === null) ? [1] :
            (unit.intervals instanceof Array ? unit.intervals : []);
        const list: number[] = map[type as string] || (map[type as string] = []);
        for (const value of source) {
            if (typeof value === 'number' && isFinite(value) && value > 0 && Math.floor(value) === value && list.indexOf(value) === -1) {
                list.push(value);
            }
        }
    }
    const result: IGroupInterval[] = [];
    for (const type of unitOrder) {
        const list: number[] = map[type as string];
        if (list && list.length) {
            list.sort((a: number, b: number) => a - b);
            for (const m of list) {
                result.push({ intervalType: type as DataGroupingIntervalType, multiple: m });
            }
        }
    }
    if (!result.length) {
        return buildDefault();
    }
    result.sort((a: IGroupInterval, b: IGroupInterval) =>
        (a.multiple * nominalDuration[a.intervalType as string]) - (b.multiple * nominalDuration[b.intervalType as string]));
    return result;
}

/**
 * Selects the interval for a target duration (FR-03 steps 5 and 6).
 *
 * @param {IGroupInterval[]} table - permitted intervals.
 * @param {number} target - target group duration in milliseconds.
 * @returns {IGroupInterval} selected interval.
 * @private
 */
export function selectInterval(table: IGroupInterval[], target: number): IGroupInterval {
    for (const entry of table) {
        if (entry.multiple * nominalDuration[entry.intervalType as string] >= target) {
            return entry;
        }
    }
    let largest: string = table[0].intervalType as string;
    for (const entry of table) {
        if (nominalDuration[entry.intervalType as string] > nominalDuration[largest as string]) {
            largest = entry.intervalType as string;
        }
    }
    const unit: number = nominalDuration[largest as string];
    let m: number = Math.max(1, Math.ceil(target / unit));
    while (m * unit < target) {
        m++;
    }
    return { intervalType: largest as DataGroupingIntervalType, multiple: m };
}
