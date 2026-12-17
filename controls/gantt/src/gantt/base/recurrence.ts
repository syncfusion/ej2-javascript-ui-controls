import { RecurrenceModel, HolidayModel, CalendarExceptionModel, CalendarSettingsModel, TaskCalendarModel } from '../models/models';
import { DayOfWeek, RecurrenceFrequency } from './enum';

export class Recurrence {

    /**
     * Synchronous recurrence validation and occurrence expansion for recurring
     * `Holiday`/`CalendarException` records (see `task-calendar-recurrence.md`).
     *
     * Dates are parsed and normalized with the same local calendar-date behavior as
     * fixed records (`new Date(value)` + local-midnight normalization), so
     * equivalent fixed and recurring inputs produce identical date keys.
     */
    private readonly WEEKDAY_NAMES: DayOfWeek[] = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    private readonly FREQUENCIES: RecurrenceFrequency[] = ['daily', 'weekly', 'monthly', 'yearly'];
    private readonly DAY_MS: number = 86400000;
    private isAbsent(value: any): boolean {
        return value === null || value === undefined;
    }
    private isNonEmptyString(value: any): boolean {
        return typeof value === 'string' && value.length > 0;
    }
    /** Local-midnight copy of a date.
     * @param {Date} date - The date to copy and zero.
     * @returns {Date} The zeroed date.
     */
    private zeroed(date: Date): Date {
        const copy: Date = new Date(date.getTime());
        copy.setHours(0, 0, 0, 0);
        return copy;
    }
    private isDate(value: any): boolean {
        return value instanceof Date;
    }
    /**
     * Parses and normalizes a recurrence date value exactly as the fixed
     * Holiday/CalendarException path does (`new Date(value)`). Returns `null` for
     * an invalid date input (including an invalid `Date` object).
     * @param {Date | string} value - The date value to parse and normalize.
     * @returns {Date} The parsed and normalized date, or `null` if invalid.
     */
    private parseDate(value: Date | string): Date {
        if (this.isDate(value) && isNaN((value as Date).getTime())) {
            return null;
        }
        const date: Date = new Date(value as any);
        if (isNaN(date.getTime())) {
            return null;
        }
        return this.zeroed(date);
    }
    private daysInMonth(year: number, month: number): number {
        return new Date(year, month + 1, 0).getDate();
    }
    /** Whole days between two zeroed dates.
     * @param {Date} from - The start date.
     * @param {Date} to - The end date.
     * @returns {number} The number of whole days between the dates.
     */
    private dayDiff(from: Date, to: Date): number {
        return Math.round((to.getTime() - from.getTime()) / this.DAY_MS);
    }
    private addDays(date: Date, days: number): Date {
        const copy: Date = new Date(date.getTime());
        copy.setDate(copy.getDate() + days);
        return this.zeroed(copy);
    }
    private weekdayName(date: Date): DayOfWeek {
        return this.WEEKDAY_NAMES[date.getDay()];
    }
    /** First day-of-month (1-based) of the given weekday in a month.
     * @param {number} year - The year of the month.
     * @param {number} month - The month (0-based).
     * @param {number} weekdayIndex - The index of the weekday (0 = Sunday, 1 = Monday, etc.).
     * @returns {number} The first day of the month that falls on the given weekday.
     */
    private firstWeekdayOfMonth(year: number, month: number, weekdayIndex: number): number {
        return 1 + ((weekdayIndex - new Date(year, month, 1).getDay() + 7) % 7);
    }
    /** Total occurrences of a weekday in a month.
     * @param {number} year - The year of the month.
     * @param {number} month - The month (0-based).
     * @param {number} weekdayIndex - The index of the weekday (0 = Sunday, 1 = Monday, etc.).
     * @returns {number} The total occurrences of the weekday in the month.
     */
    private countOfWeekdayInMonth(year: number, month: number, weekdayIndex: number): number {
        return Math.floor((this.daysInMonth(year, month) - this.firstWeekdayOfMonth(year, month, weekdayIndex)) / 7) + 1;
    }
    /** Nth (1-based) or `'last'` occurrence of a weekday in a month, or null.
     * @param {number} year - The year of the month.
     * @param {number} month - The month (0-based).
     * @param {number} weekdayIndex - The index of the weekday (0 = Sunday, 1 = Monday, etc.).
     * @param {number | string} ordinal - The ordinal (1-based) or `'last'` for the last occurrence.
     * @returns {Date} The occurrence date, or null if not found.
     */
    private weekdayOccurrence(year: number, month: number, weekdayIndex: number, ordinal: number | string): Date {
        const total: number = this.countOfWeekdayInMonth(year, month, weekdayIndex);
        const wanted: number = ordinal === 'last' ? total : ordinal as number;
        if (wanted < 1 || wanted > total) {
            return null;
        }
        return this.zeroed(new Date(year, month, this.firstWeekdayOfMonth(year, month, weekdayIndex) + (wanted - 1) * 7));
    }
    /** Nth ordinal (1-based) of a date's weekday in its month, or `'last'`.
     * @param {Date} date - The date for which to determine the ordinal of its weekday in the month.
     * @returns {number | string} The ordinal of the date's weekday in the month, or `'last'` if it is the last occurrence.
     */
    private ordinalOfWeekdayInMonth(date: Date): number | string {
        const first: number = this.firstWeekdayOfMonth(date.getFullYear(), date.getMonth(), date.getDay());
        const ordinal: number = Math.floor((date.getDate() - first) / 7) + 1;
        const total: number = this.countOfWeekdayInMonth(date.getFullYear(), date.getMonth(), date.getDay());
        return ordinal === total ? 'last' : ordinal;
    }
    private isValidDate(date: Date): boolean {
        return !!date && !isNaN(date.getTime());
    }
    private throwInvalid(message: string): void {
        throw new RangeError(message);
    }
    /**
     * Parses and validates the `from`/`to` date inputs of one recurring source
     * record. Mirrors the fixed-record date path (`new Date(value)`); an invalid
     * date input (including `new Date('invalid')`) or an empty string throws.
     * `from` is required when `recurrence` is present. Returns the normalized
     * `from`/`to` pair (`to` defaults to `from`).
     *
     * @param {Date|string} from The start date of the recurrence.
     * @param {Date|string} to The end date of the recurrence.
     * @returns {Object} The normalized from/to pair.
     */
    private parseRecurringRecordDates(
        from: Date | string, to: Date | string): { from: Date; to: Date } {
        if (this.isAbsent(from) || from === '') {
            this.throwInvalid('`from` is required on a recurring record.');
        }
        if (this.isDate(from) && isNaN((from as Date).getTime())) {
            this.throwInvalid('`from` must be a valid date.');
        }
        const fromDate: Date = new Date(from as any);
        if (isNaN(fromDate.getTime())) {
            this.throwInvalid('`from` must be a valid date.');
        }
        const anchor: Date = this.zeroed(fromDate);
        let toDate: Date = anchor;
        if (!this.isAbsent(to) && to !== '') {
            if (this.isDate(to) && isNaN((to as Date).getTime())) {
                this.throwInvalid('`to` must be a valid date.');
            }
            const parsedTo: Date = new Date(to as any);
            if (isNaN(parsedTo.getTime())) {
                this.throwInvalid('`to` must be a valid date.');
            }
            toDate = this.zeroed(parsedTo);
            if (toDate.getTime() < anchor.getTime()) {
                this.throwInvalid('`to` must not precede `from`.');
            }
        }
        return { from: anchor, to: toDate };
    }
    /**
     * Collects every recurrence-validation error message in the supplied calendar
     * settings, in collection order. Returns an empty array when the settings are
     * valid. Used by the Gantt ingress contract: initialization reports these
     * through `actionFailure` and continues (invalid recurrence falls back to the
     * record's fixed-range behavior), while a runtime update reports and is
     * rejected with rollback.
     * @param {CalendarSettingsModel} settings - The calendar settings to validate.
     * @returns {string[]} An array of error messages.
     */
    public collectCalendarRecurrenceErrors(settings: CalendarSettingsModel): string[] {
        const errors: string[] = [];
        if (this.isAbsent(settings) || this.isAbsent(settings.projectCalendar)) {
            return errors;
        }
        this.collectRecordErrors(settings.projectCalendar.holidays, 'holidays', errors);
        this.collectRecordErrors(settings.projectCalendar.exceptions, 'exceptions', errors);
        if (!this.isAbsent(settings.taskCalendars)) {
            for (let i: number = 0; i < settings.taskCalendars.length; i++) {
                const taskCalendar: TaskCalendarModel = settings.taskCalendars[i as number];
                if (this.isAbsent(taskCalendar)) {
                    continue;
                }
                this.collectRecordErrors(taskCalendar.holidays, 'taskCalendars.holidays', errors);
                this.collectRecordErrors(taskCalendar.exceptions, 'taskCalendars.exceptions', errors);
            }
        }
        return errors;
    }
    private collectRecordErrors(records: (HolidayModel | CalendarExceptionModel)[], path: string, errors: string[]): void {
        if (this.isAbsent(records)) {
            return;
        }
        for (let i: number = 0; i < records.length; i++) {
            const record: HolidayModel | CalendarExceptionModel = records[i as number];
            if (this.isAbsent(record)) {
                continue;
            }
            try {
                this.validateCalendarRecord(record);
            } catch (error) {
                errors.push(`${path}[${i}]: ${(error as Error).message}`);
            }
        }
    }
    /**
     * Validates one Holiday/CalendarException record. `recurrence` absent (null or
     * undefined) means a one-time fixed rule and is accepted. `recurrence` as the
     * empty string is invalid. Recurring records validate their date inputs with
     * the same `new Date(value)` behavior as fixed records.
     * @param {HolidayModel | CalendarExceptionModel} record - The record to validate.
     * @returns {void} .
     */
    public validateCalendarRecord(record: HolidayModel | CalendarExceptionModel): void {
        if (this.isAbsent(record)) {
            return;
        }
        const recurrence: RecurrenceModel = record.recurrence as RecurrenceModel;
        if (this.isAbsent(recurrence)) {
            return;
        }
        if (recurrence === '') {
            this.throwInvalid('`recurrence` must be a recurrence object.');
        }
        const dates: { from: Date; to: Date } = this.parseRecurringRecordDates(record.from, record.to);
        this.validateRecurrenceRecord(recurrence, dates.from, dates.to);
    }
    /**
     * Validates one recurring record's `recurrence` object. `from`/`to` are the
     * record's parsed and normalized dates. Throws for every invalid case defined
     * in the specification (internal; the Gantt ingress reports the message
     * through the `actionFailure` contract).
     * @param {RecurrenceModel} recurrence - The recurrence object defining the pattern.
     * @param {Date} from - The start date of the recurrence.
     * @param {Date} to - The end date of the recurrence.
     * @returns {void} .
     */
    private validateRecurrenceRecord(
        recurrence: RecurrenceModel, from: Date, to: Date): void {
        if (Object.prototype.hasOwnProperty.call(recurrence, 'dayOfWeek')) {
            this.throwInvalid('`dayOfWeek` is no longer supported; use `daysOfWeek`.');
        }
        if (!this.isNonEmptyString(recurrence.frequency) || this.FREQUENCIES.indexOf(recurrence.frequency) === -1) {
            this.throwInvalid('`frequency` must be one of \'daily\', \'weekly\', \'monthly\', \'yearly\'.');
        }
        const frequency: RecurrenceFrequency = recurrence.frequency;
        if ((recurrence.interval as any) === '') {
            this.throwInvalid('`interval` must be a positive integer.');
        }
        if (!this.isAbsent(recurrence.interval) && (typeof recurrence.interval !== 'number' ||
            !isFinite(recurrence.interval) || Math.floor(recurrence.interval) !== recurrence.interval ||
            recurrence.interval <= 0)) {
            this.throwInvalid('`interval` must be a positive integer.');
        }
        // Validate weekday selector values once, then apply frequency-specific cardinality.
        if (!this.isAbsent(recurrence.daysOfWeek)) {
            if (!Array.isArray(recurrence.daysOfWeek) || recurrence.daysOfWeek.length === 0) {
                this.throwInvalid('`daysOfWeek` must be a unique non-empty array of weekday names.');
            }
            const seen: { [key: string]: boolean } = {};
            for (let i: number = 0; i < recurrence.daysOfWeek.length; i++) {
                const day: any = recurrence.daysOfWeek[i as number];
                if (!this.isNonEmptyString(day) || this.WEEKDAY_NAMES.indexOf(day) === -1) {
                    this.throwInvalid('`daysOfWeek` entries must be weekday names.');
                }
                if (seen[day as any]) {
                    this.throwInvalid('`daysOfWeek` entries must be unique.');
                }
                seen[day as any] = true;
            }
            if (frequency === 'monthly' || frequency === 'yearly') {
                if (recurrence.daysOfWeek.length !== 1) {
                    this.throwInvalid('Monthly or yearly `daysOfWeek` must contain exactly one weekday.');
                }
            } else if (frequency !== 'weekly') {
                this.throwInvalid('`daysOfWeek` is valid only for a weekly or ordinal monthly/yearly recurrence.');
            }
        }
        // monthly/yearly selectors
        if (!this.isAbsent(recurrence.dayOfMonth)) {
            if (frequency !== 'monthly' && frequency !== 'yearly') {
                this.throwInvalid('`dayOfMonth` is valid only for a monthly or yearly recurrence.');
            }
            const dom: any = recurrence.dayOfMonth;
            if (dom === 'last') {
                // valid
            } else if (typeof dom !== 'number' || Math.floor(dom) !== dom || dom < 1 || dom > 31 || !isFinite(dom)) {
                this.throwInvalid('`dayOfMonth` must be 1-31 or \'last\'.');
            }
        }
        if (frequency === 'weekly' && !this.isAbsent(recurrence.dayOfMonth)) {
            this.throwInvalid('`dayOfMonth` is not valid for a weekly recurrence.');
        }
        if (frequency === 'weekly' && !this.isAbsent(recurrence.weekOfMonth)) {
            this.throwInvalid('`weekOfMonth` is valid only for a monthly or yearly recurrence.');
        }
        if (!this.isAbsent(recurrence.dayOfMonth) &&
            (!this.isAbsent(recurrence.daysOfWeek) || !this.isAbsent(recurrence.weekOfMonth))) {
            this.throwInvalid('Use either `dayOfMonth` or the `daysOfWeek`/`weekOfMonth` selector, not both.');
        }
        if (frequency !== 'weekly' && this.isAbsent(recurrence.dayOfMonth) &&
            (!this.isAbsent(recurrence.daysOfWeek) || !this.isAbsent(recurrence.weekOfMonth))) {
            if (this.isAbsent(recurrence.daysOfWeek) !== this.isAbsent(recurrence.weekOfMonth)) {
                this.throwInvalid('`daysOfWeek` and `weekOfMonth` must be used together.');
            }
        }
        if (!this.isAbsent(recurrence.weekOfMonth)) {
            const wom: any = recurrence.weekOfMonth;
            if (wom !== 'last' && (typeof wom !== 'number' || Math.floor(wom) !== wom || wom < 1 || wom > 4)) {
                this.throwInvalid('`weekOfMonth` must be 1-4 or \'last\'.');
            }
        }
        if (!this.isAbsent(recurrence.month)) {
            if (frequency !== 'yearly') {
                this.throwInvalid('`month` is valid only for a yearly recurrence.');
            }
            const month: any = recurrence.month;
            if ((month as any) === '') {
                this.throwInvalid('`month` must be a valid 1-12 month index.');
            }
            if (typeof month !== 'number' || Math.floor(month) !== month || month < 1 || month > 12) {
                this.throwInvalid('`month` must be a valid 1-12 month index.');
            }
        }
        // anchor must match the selector combination (B21)
        this.validateAnchorSelector(recurrence, from);
        // termination
        if (!this.isAbsent(recurrence.count) && !this.isAbsent(recurrence.until)) {
            this.throwInvalid('`count` and `until` are mutually exclusive.');
        }
        if ((recurrence.count as any) === '') {
            this.throwInvalid('`count` must be a positive integer.');
        }
        if (!this.isAbsent(recurrence.count)) {
            const count: any = recurrence.count;
            if (typeof count !== 'number' || count <= 0 || Math.floor(count) !== count || !isFinite(count)) {
                this.throwInvalid('`count` must be a positive integer.');
            }
        }
        if ((recurrence.until as any) === '') {
            this.throwInvalid('`until` must be a valid date.');
        }
        if (!this.isAbsent(recurrence.until)) {
            const until: Date = this.parseDate(recurrence.until as Date | string);
            if (!until) {
                this.throwInvalid('`until` must be a valid date.');
            }
            if (until.getTime() < from.getTime()) {
                this.throwInvalid('`until` must not precede the record\'s `from` date.');
            }
        }
    }
    /**
     * Anchor-selector validation (B21): when both selector forms' fields are
     * present, the anchor date must equal the selector-implied date; mismatch is
     * invalid (never corrected).
     * @param {RecurrenceModel} recurrence - The recurrence object defining the pattern.
     * @param {Date} from - The anchor date from which the recurrence is calculated.
     * @returns {void} .
     */
    private validateAnchorSelector(recurrence: RecurrenceModel, from: Date): void {
        const frequency: RecurrenceFrequency = recurrence.frequency;
        if (frequency === 'yearly' && !this.isAbsent(recurrence.month)) {
            if (from.getMonth() !== (recurrence.month as number) - 1) {
                this.throwInvalid('The anchor `from` month must match the yearly `month` selector.');
            }
        }
        if (frequency === 'monthly' || frequency === 'yearly') {
            if (!this.isAbsent(recurrence.dayOfMonth)) {
                const dom: any = recurrence.dayOfMonth;
                const expected: number = dom === 'last' ? this.daysInMonth(from.getFullYear(), from.getMonth()) : dom;
                if (from.getDate() !== expected) {
                    this.throwInvalid('The anchor `from` day must match the `dayOfMonth` selector.');
                }
            } else if (!this.isAbsent(recurrence.daysOfWeek)) {
                if (this.weekdayName(from) !== recurrence.daysOfWeek[0] ||
                    this.ordinalOfWeekdayInMonth(from) !== recurrence.weekOfMonth) {
                    this.throwInvalid('The anchor `from` must match the `daysOfWeek`/`weekOfMonth` selector.');
                }
            }
        } else if (frequency === 'weekly' && !this.isAbsent(recurrence.daysOfWeek)) {
            if (recurrence.daysOfWeek.indexOf(this.weekdayName(from)) === -1) {
                this.throwInvalid('The anchor `from` weekday must be included in `daysOfWeek`.');
            }
        }
    }
    /**
     * Generates the occurrence start dates of one recurring record within the
     * inclusive candidate window [`windowStart`, `windowEnd`] (the queried
     * scheduling window widened by the record's span so any start whose occurrence
     * covers a queried date is emitted). Starts are chronological.
     *
     * Termination semantics:
     * - `count` limits emitted occurrence starts, ranked chronologically across
     *   the whole series (a skipped non-existent candidate does not consume count).
     * - `until` is inclusive and compared against start dates only; an occurrence
     *   included by `until` keeps its entire source span.
     * @param {RecurrenceModel} recurrence - The recurrence object defining the pattern.
     * @param {Date} anchor - The anchor date from which the recurrence is calculated.
     * @param {Date} anchorEnd - The end date of the anchor occurrence.
     * @param {Date} windowStart - The start date of the candidate window.
     * @param {Date} windowEnd - The end date of the candidate window.
     * @returns {Date[]} An array of occurrence start dates.
     */
    public getOccurrenceStarts(
        recurrence: RecurrenceModel, anchor: Date, anchorEnd: Date,
        windowStart: Date, windowEnd: Date): Date[] {
        const interval: number = this.isAbsent(recurrence.interval) ? 1 : recurrence.interval;
        const count: number = this.isAbsent(recurrence.count) ? null : recurrence.count;
        let until: Date = null;
        if (!this.isAbsent(recurrence.until)) {
            const parsed: Date = this.parseDate(recurrence.until as Date | string);
            if (parsed) {
                until = parsed;
            }
        }
        const starts: Date[] = [];
        // Source-span widening has a single owner: the caller (CalendarContext.
        // getRecurringStarts) already widened the query window by the record's
        // span, so a start here is emitted when it lies within
        // [max(anchor, windowStart), windowEnd] and within `until`.
        const lowerBound: Date = windowStart && windowStart.getTime() > anchor.getTime() ? windowStart : anchor;
        const upper: Date = windowEnd;
        const frequency: RecurrenceFrequency = recurrence.frequency;
        if (frequency === 'daily') {
            const daysBeforeWindow: number = Math.max(0, this.dayDiff(anchor, lowerBound));
            let periodIndex: number = Math.ceil(daysBeforeWindow / interval);
            if (count !== null && periodIndex >= count) {
                return starts;
            }
            let date: Date = this.addDays(anchor, periodIndex * interval);
            while (date && !isNaN(date.getTime()) &&
                (!upper || date.getTime() <= upper.getTime()) && (!until || date.getTime() <= until.getTime()) &&
                (count === null || periodIndex < count)) {
                if (date.getTime() >= lowerBound.getTime()) {
                    starts.push(date);
                }
                periodIndex++;
                const next: Date = this.addDays(anchor, periodIndex * interval);
                if (!next || isNaN(next.getTime()) || next.getTime() <= date.getTime()) {
                    break;
                }
                date = next;
            }
        } else if (frequency === 'weekly') {
            const days: number[] = this.getWeeklyDayOffsets(recurrence, anchor);
            const anchorWeek: Date = this.addDays(anchor, -((anchor.getDay() + 6) % 7));
            const anchorOffset: number = (anchor.getDay() + 6) % 7;
            const firstWeekDays: number[] = days.filter((offset: number): boolean => offset >= anchorOffset);
            const weeksBeforeWindow: number = Math.floor(this.dayDiff(anchorWeek, lowerBound) / 7);
            let periodIndex: number = Math.floor(weeksBeforeWindow / interval);
            if (weeksBeforeWindow % interval !== 0) {
                periodIndex++;
            }
            let rank: number = this.getWeeklyOccurrencesBeforePeriod(periodIndex, firstWeekDays.length, days.length);
            if (count !== null && rank >= count) {
                return starts;
            }
            while (recurrence) {
                const weekMonday: Date = this.addDays(anchorWeek, periodIndex * interval * 7);
                const activeDays: number[] = periodIndex === 0 ? firstWeekDays : days;
                for (let i: number = 0; i < activeDays.length; i++) {
                    const date: Date = this.addDays(weekMonday, activeDays[i as number]);
                    if (count !== null && rank >= count) {
                        return starts;
                    }
                    if (date.getTime() >= lowerBound.getTime() &&
                        (!upper || date.getTime() <= upper.getTime()) &&
                        (!until || date.getTime() <= until.getTime())) {
                        starts.push(date);
                    }
                    if ((upper && date.getTime() > upper.getTime()) ||
                        (until && date.getTime() > until.getTime())) {
                        return starts;
                    }
                    rank++;
                }
                periodIndex++;
                const nextWeek: Date = this.addDays(anchorWeek, periodIndex * interval * 7);
                if (!nextWeek || isNaN(nextWeek.getTime()) ||
                    (upper && nextWeek.getTime() > upper.getTime()) ||
                    (until && nextWeek.getTime() > until.getTime())) {
                    break;
                }
            }
        } else {
            const isYearly: boolean = frequency === 'yearly';
            let periodIndex: number = this.getFirstCalendarPeriodIndex(frequency, anchor, lowerBound, interval);
            let rank: number = this.countOccurrencesBeforePeriod(recurrence, anchor, periodIndex);
            if (count !== null && rank >= count) {
                return starts;
            }
            while (recurrence) {
                let year: number;
                let month: number = anchor.getMonth();
                if (isYearly) {
                    year = anchor.getFullYear() + periodIndex * interval;
                    if (!this.isAbsent(recurrence.month)) {
                        month = (recurrence.month as number) - 1;
                    }
                } else {
                    const absoluteMonth: number = anchor.getFullYear() * 12 + anchor.getMonth() + periodIndex * interval;
                    year = Math.floor(absoluteMonth / 12);
                    month = ((absoluteMonth % 12) + 12) % 12;
                }
                if (!isFinite(year) || !isFinite(month) || month < 0 || month > 11) {
                    break;
                }
                const periodStart: Date = this.zeroed(new Date(year, month, 1));
                if (!this.isValidDate(periodStart)) {
                    break;
                }
                const candidate: Date = this.candidateForPeriod(recurrence, anchor, year, month);
                if (candidate && this.isValidDate(candidate)) {
                    if (count !== null && rank >= count) {
                        break;
                    }
                    if (candidate.getTime() >= lowerBound.getTime() &&
                        (!upper || candidate.getTime() <= upper.getTime()) &&
                        (!until || candidate.getTime() <= until.getTime())) {
                        starts.push(candidate);
                    }
                    if ((upper && candidate.getTime() > upper.getTime()) ||
                        (until && candidate.getTime() > until.getTime())) {
                        break;
                    }
                    rank++;
                }
                if (upper && periodStart.getTime() > upper.getTime()) {
                    break;
                }
                if (until && periodStart.getTime() > until.getTime()) {
                    break;
                }
                periodIndex++;
                if (!isFinite(periodIndex) || periodIndex < 0) {
                    break;
                }
            }
        }
        return starts;
    }
    private getWeeklyDayOffsets(recurrence: RecurrenceModel, anchor: Date): number[] {
        const selectedDays: DayOfWeek[] = this.isAbsent(recurrence.daysOfWeek)
            ? [this.weekdayName(anchor)] : recurrence.daysOfWeek.slice();
        const offsets: number[] = [];
        for (let i: number = 0; i < selectedDays.length; i++) {
            const weekdayIndex: number = this.WEEKDAY_NAMES.indexOf(selectedDays[i as number]);
            offsets.push((weekdayIndex + 6) % 7);
        }
        offsets.sort((a: number, b: number): number => a - b);
        return offsets;
    }
    private getWeeklyOccurrencesBeforePeriod(periodIndex: number, firstWeekDays: number, daysPerWeek: number): number {
        return periodIndex <= 0 ? 0 : firstWeekDays + (periodIndex - 1) * daysPerWeek;
    }
    private getFirstCalendarPeriodIndex(
        frequency: RecurrenceFrequency, anchor: Date, lowerBound: Date, interval: number): number {
        if (frequency === 'yearly') {
            return Math.max(0, Math.floor((lowerBound.getFullYear() - anchor.getFullYear()) / interval));
        }
        const monthsFromAnchor: number = (lowerBound.getFullYear() - anchor.getFullYear()) * 12 +
            lowerBound.getMonth() - anchor.getMonth();
        return Math.max(0, Math.floor(monthsFromAnchor / interval));
    }
    private countOccurrencesBeforePeriod(recurrence: RecurrenceModel, anchor: Date, periodIndex: number): number {
        if (periodIndex <= 0) {
            return 0;
        }
        if (!this.isAbsent(recurrence.daysOfWeek)) {
            return periodIndex;
        }
        const selector: number | string = this.isAbsent(recurrence.dayOfMonth)
            ? anchor.getDate() : recurrence.dayOfMonth;
        if (selector === 'last' || (typeof selector === 'number' && selector <= 28)) {
            return periodIndex;
        }
        if (recurrence.frequency === 'yearly') {
            const month: number = this.isAbsent(recurrence.month) ? anchor.getMonth() : recurrence.month - 1;
            if (selector === 29 && month === 1) {
                return this.countLeapYears(anchor.getFullYear(), recurrence.interval || 1, periodIndex);
            }
            return periodIndex;
        }
        if (selector === 31) {
            const anchorMonth: number = anchor.getFullYear() * 12 + anchor.getMonth();
            const longMonths: number[] = [0, 2, 4, 6, 7, 9, 11];
            let validCount: number = 0;
            for (let i: number = 0; i < longMonths.length; i++) {
                validCount += this.countCongruentIndices(
                    anchorMonth, recurrence.interval || 1, 12, longMonths[i as number], periodIndex);
            }
            return validCount;
        }
        const anchorMonth: number = anchor.getFullYear() * 12 + anchor.getMonth();
        const februarySequence: { first: number; step: number } =
            this.solveIndexCongruence(anchorMonth, recurrence.interval || 1, 12, 1);
        const februaryCount: number = februarySequence
            ? this.countSequenceTerms(februarySequence.first, februarySequence.step, periodIndex) : 0;
        if (selector === 30) {
            return periodIndex - februaryCount;
        }
        if (selector === 29 && februarySequence && februaryCount > 0) {
            const firstFebruaryMonth: number = anchorMonth + februarySequence.first * (recurrence.interval || 1);
            const firstFebruaryYear: number = Math.floor(firstFebruaryMonth / 12);
            const yearsBetweenFebruaryVisits: number = februarySequence.step * (recurrence.interval || 1) / 12;
            const commonYearCount: number = februaryCount - this.countLeapYears(
                firstFebruaryYear, yearsBetweenFebruaryVisits, februaryCount);
            return periodIndex - commonYearCount;
        }
        return periodIndex;
    }
    private countLeapYears(firstYear: number, interval: number, count: number): number {
        return this.countDivisibleBy(firstYear, interval, count, 4) -
            this.countDivisibleBy(firstYear, interval, count, 100) +
            this.countDivisibleBy(firstYear, interval, count, 400);
    }
    private countDivisibleBy(firstValue: number, interval: number, count: number, divisor: number): number {
        return this.countCongruentIndices(firstValue, interval, divisor, 0, count);
    }
    private countCongruentIndices(
        start: number, interval: number, modulus: number, target: number, count: number): number {
        const sequence: { first: number; step: number } = this.solveIndexCongruence(start, interval, modulus, target);
        return sequence ? this.countSequenceTerms(sequence.first, sequence.step, count) : 0;
    }
    private countSequenceTerms(first: number, step: number, count: number): number {
        return first < count ? Math.floor((count - 1 - first) / step) + 1 : 0;
    }
    private solveIndexCongruence(
        start: number, interval: number, modulus: number, target: number): { first: number; step: number } {
        const divisor: number = this.greatestCommonDivisor(interval, modulus);
        const difference: number = ((target - start) % modulus + modulus) % modulus;
        if (difference % divisor !== 0) {
            return null;
        }
        const reducedModulus: number = modulus / divisor;
        if (reducedModulus === 1) {
            return { first: 0, step: 1 };
        }
        const reducedInterval: number = interval / divisor;
        const reducedDifference: number = difference / divisor;
        const inverse: number = this.modularInverse(reducedInterval, reducedModulus);
        const first: number = ((reducedDifference * inverse) % reducedModulus + reducedModulus) % reducedModulus;
        return { first, step: reducedModulus };
    }
    private greatestCommonDivisor(first: number, second: number): number {
        let a: number = Math.abs(first);
        let b: number = Math.abs(second);
        while (b !== 0) {
            const remainder: number = a % b;
            a = b;
            b = remainder;
        }
        return a;
    }
    private modularInverse(value: number, modulus: number): number {
        let t: number = 0;
        let nextT: number = 1;
        let remainder: number = modulus;
        let nextRemainder: number = value % modulus;
        while (nextRemainder !== 0) {
            const quotient: number = Math.floor(remainder / nextRemainder);
            const tempT: number = t - quotient * nextT;
            t = nextT;
            nextT = tempT;
            const tempRemainder: number = remainder - quotient * nextRemainder;
            remainder = nextRemainder;
            nextRemainder = tempRemainder;
        }
        return ((t % modulus) + modulus) % modulus;
    }
    /** Monthly/yearly candidate start for one calendar period.
     * @param {RecurrenceModel} recurrence - The recurrence object defining the pattern.
     * @param {Date} anchor - The anchor date from which the recurrence is calculated.
     * @param {number} year - The year for which to calculate the candidate date.
     * @param {number} month - The month (0-based) for which to calculate the candidate date.
     * @returns {Date} The candidate start date for the specified period, or null if no valid date exists.
     */
    private candidateForPeriod(recurrence: RecurrenceModel, anchor: Date, year: number, month: number): Date {
        const isYearly: boolean = recurrence.frequency === 'yearly';
        if (isYearly && !this.isAbsent(recurrence.month)) {
            month = (recurrence.month as number) - 1;
        }
        if (!this.isAbsent(recurrence.dayOfMonth)) {
            const dom: any = recurrence.dayOfMonth;
            if (dom === 'last') {
                const candidate: Date = this.zeroed(new Date(year, month, this.daysInMonth(year, month)));
                return this.isValidDate(candidate) ? candidate : null;
            }
            // Non-existent day (e.g. 31 in a 30-day month) is simply skipped.
            if (dom > this.daysInMonth(year, month)) {
                return null;
            }
            const candidate: Date = this.zeroed(new Date(year, month, dom));
            return this.isValidDate(candidate) ? candidate : null;
        }
        if (!this.isAbsent(recurrence.daysOfWeek)) {
            const weekdayIndex: number = this.WEEKDAY_NAMES.indexOf(recurrence.daysOfWeek[0]);
            return this.weekdayOccurrence(year, month, weekdayIndex, recurrence.weekOfMonth);
        }
        // No selector: the default selector derives from the anchor's exact
        // day-of-month (e.g. yearly Dec 25 repeats on Dec 25 each period).
        if (anchor.getDate() > this.daysInMonth(year, month)) {
            return null;
        }
        const candidate: Date = this.zeroed(new Date(year, month, anchor.getDate()));
        return this.isValidDate(candidate) ? candidate : null;
    }
}
