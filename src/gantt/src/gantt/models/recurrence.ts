import { Property, ChildProperty } from '@syncfusion/ej2-base';
import { DayOfWeek, RecurrenceFrequency } from '../base/enum';
/**
 * Defines the recurrence configuration for a `Holiday` or `CalendarException`.
 *
 * When present, the record's `from`-`to` span (and, for an exception, its
 * `exceptionWorkingTime` value) is repeated over the occurrence starts generated
 * by this recurrence. When omitted (or `null`), the record keeps its existing
 * one-time fixed-range behavior.
 */
export class Recurrence extends ChildProperty<Recurrence> {
    /**
     * Specifies the recurrence frequency.
     *
     * Accepts a `RecurrenceFrequency` value; required for the recurrence to take effect.
     * Defaults to `null`.
     *
     * @default null
     */
    @Property(null)
    public frequency: RecurrenceFrequency;
    /**
     * Specifies the interval between recurrences in frequency units.
     *
     * @default 1
     */
    @Property(1)
    public interval: number;
    /**
     * Specifies one or more selected weekdays for a weekly recurrence, or one weekday
     * used with `weekOfMonth` for an ordinal monthly or yearly recurrence. Ordinal
     * recurrences require exactly one weekday. When omitted for a weekly recurrence,
     * the weekday of the anchor `from` date is used.
     *
     * @default null
     */
    @Property(null)
    public daysOfWeek: DayOfWeek[];
    /**
     * Specifies the day of the month for a monthly or yearly recurrence.
     *
     * Accepts `1`-`31`, or the string `'last'` for the final day of the month.
     *
     * @default null
     */
    @Property(null)
    public dayOfMonth: number | string;
    /**
     * Specifies the ordinal week of a monthly or yearly `daysOfWeek` selector.
     *
     * Accepts `1`-`4`, or the string `'last'`.
     *
     * @default null
     */
    @Property(null)
    public weekOfMonth: number | string;
    /**
     * Specifies the month of a yearly recurrence.
     *
     * Accepts `1` (January) - `12` (December); valid only for a yearly recurrence.
     *
     * @default null
     */
    @Property(null)
    public month: number;
    /**
     * Specifies the total number of emitted occurrence starts (including the anchor).
     *
     * Mutually exclusive with `until`.
     *
     * @default null
     */
    @Property(null)
    public count: number;
    /**
     * Specifies the inclusive termination date applied to occurrence start dates.
     *
     * Accepts a `Date` object or ISO-formatted string, parsed and normalized with
     * the same behavior as the owning record's date values. Mutually exclusive
     * with `count`.
     *
     * @default null
     */
    @Property(null)
    public until: Date | string;
}
