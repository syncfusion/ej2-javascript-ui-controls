import { DataGroupingApproximation } from '../../common/utils/enum';

/**
 * Approximation defaults, compatibility and accumulation for the stock chart data grouping (FR-05).
 */

const scalar: string[] = ['Average', 'Sum', 'Open', 'High', 'Low', 'Close'];

/**
 * Resolves the approximation that is applied to a series type.
 *
 * @param {string} type - series type.
 * @param {DataGroupingApproximation} requested - user value.
 * @returns {DataGroupingApproximation} effective value.
 * @private
 */
export function resolveApproximation(type: string, requested: DataGroupingApproximation): DataGroupingApproximation {
    switch (type) {
    case 'Column':
        return scalar.indexOf(requested as string) > -1 ? requested : 'Sum';
    case 'Candle':
    case 'HiloOpenClose':
        return 'Ohlc';
    case 'Hilo':
        return (requested === 'Hilo' || requested === 'Ohlc') ? requested : 'Hilo';
    default:
        return scalar.indexOf(requested as string) > -1 ? requested : 'Average';
    }
}

/**
 * Checks whether a value is a finite number.
 *
 * @param {Object} value - value to validate.
 * @returns {boolean} true if valid finite number.
 * @private
 */
export function isValid(value: Object): boolean {
    return typeof value === 'number' && isFinite(value);
}

/**
 * Accumulates the valid values of a single field of a group, in X order.
 *
 * @private
 */
export class Accumulator {
    public count: number = 0;
    public sum: number = 0;
    public first: number = null;
    public last: number = null;
    public max: number = -Infinity;
    public min: number = Infinity;

    public add(value: Object): void {
        if (!isValid(value)) {
            return;
        }
        const v: number = value as number;
        if (this.count === 0) {
            this.first = v;
        }
        this.last = v;
        this.sum += v;
        this.count++;
        if (v > this.max) {
            this.max = v;
        }
        if (v < this.min) {
            this.min = v;
        }
    }

    /**
     * Returns the approximated value, or null when the group has no valid value or the result is not finite.
     *
     * @param {DataGroupingApproximation} approximation - approximation.
     * @returns {number} value.
     */
    public result(approximation: DataGroupingApproximation): number {
        if (this.count === 0) {
            return null;
        }
        let value: number;
        switch (approximation) {
        case 'Sum': value = this.sum; break;
        case 'Open': value = this.first; break;
        case 'High': value = this.max; break;
        case 'Low': value = this.min; break;
        case 'Close': value = this.last; break;
        default: value = this.sum / this.count; break;
        }
        return isFinite(value) ? value : null;
    }
}
