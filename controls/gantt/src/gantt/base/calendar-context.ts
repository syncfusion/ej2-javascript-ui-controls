import { CalendarExceptionModel, HolidayModel, ProjectCalendarModel, DayWorkingTimeModel, WeekWorkingTimeModel, TaskCalendarModel, RecurrenceModel } from '../models/models';
import { CalendarExceptionRange, CalendarExceptionResult, IWorkingTimeRange } from './interface';
import { DayOfWeek } from './enum';
import { Gantt } from './gantt';

interface IResolvedCalendarExceptionRange {
    id: string;
    from: Date;
    to: Date;
    workingTime?: DayWorkingTimeModel[];
    label?: string;
    secondsPerDay?: number;
    workingRange?: IWorkingTimeRange[];
    nonWorkingRange?: IWorkingTimeRange[];
    nonWorkingHours?: number[];
    totalDurationDays?: number;
    totalWorkingHours?: number;
    startTime?: number;
    endTime?: number;
}

/**
 * Calendar context is used to manage working time configurations for tasks and projects.
 * It provides access to calendar settings including working hours, holidays, and exceptions.
 *
 * For a TaskCalendar, the context resolves its *effective* rules from the valid parent
 * chain (`CalendarModule.getParentChain`) once, at construction: inherited holidays,
 * exceptions, `workingTime` and `weekWorkingTime`. TaskCalendar weekday eligibility
 * comes from its resolved working-time rules. Resolved rules are never written back
 * to any calendar model (shared-state isolation).
 */
export class CalendarContext {
    private static expansionWindowCache: WeakMap<Gantt, {
        start: Date;
        end: Date;
        flatDataLength: number;
    }> = null;
    protected parent: Gantt;
    private calendar: ProjectCalendarModel;
    private expansionWindow: { start: Date; end: Date } = null;
    /** Hard horizon for on-demand coverage expansion (window end + 100 years). */
    private maxCoverageEnd: Date = null;
    private expandedCoverageBands: { start: Date; end: Date }[] = [];
    private activeExpansionBand: { start: Date; end: Date } = null;
    private hasRecurringDateRules: boolean = false;
    private isExpandingCoverage: boolean = false;
    /** Effective chain: [selected calendar, ...valid ancestors]; project calendar is itself alone. */
    private calendarChain: ProjectCalendarModel[] = [null];
    private isProjectCalendar: boolean;
    public defaultHolidays: number[] = [];
    public sortedDefaultHolidays: number[] = [];
    /**
     * Label and cssClass for recurrence-expanded holiday dates. Source
     * `calendarModule.holidays` stays the anchor list; renderers read this map
     * instead of regenerating occurrences. Filled only for the project calendar.
     */
    public expandedHolidayMeta: { [key: number]: { label: string; cssClass: string } } = {};
    private bandExpandedHolidayMeta: { [key: number]: { label: string; cssClass: string } } = {};
    private isRecordingExpandedHolidayMeta: boolean = false;
    private exceptionDateSet: Map<number, IResolvedCalendarExceptionRange> = new Map<number, IResolvedCalendarExceptionRange>();
    public exceptionsRanges: IResolvedCalendarExceptionRange[] = [];
    /**
     * Per-weekday resolved schedules (effective weekday definitions and normal
     * `workingTime`), cached once per context. Empty weekday definitions use
     * ordinary working hours for included weekdays.
     */
    private weekdayRangesCache: Map<string, {
        defined: boolean;
        startTime: number;
        endTime: number;
        seconds: number;
        workingRanges: IWorkingTimeRange[];
        nonWorkingRanges: IWorkingTimeRange[];
    }> = new Map<string, any>();
    private effectiveWeeklySchedule: boolean = false;
    /**
     * Resolved effective work week (the weekdays that count as working days for this context),
     * cached on the first `getEffectiveWorkWeek()` call and reused afterwards.
     */
    private effectiveWorkWeek: DayOfWeek[] = null;
    constructor(parent: Gantt, calendar: ProjectCalendarModel) {
        this.parent = parent;
        this.calendar = calendar;
        this.isProjectCalendar = this.calendar['propName'] === 'projectCalendar';
        this.initialize();
    }
    private initialize(): void {
        this.buildChain();
        this.hasRecurringDateRules = this.hasRecurringRules();
        if (this.hasRecurringDateRules) {
            this.expansionWindow = CalendarContext.getSchedulingWindow(this.parent);
        }
        this.isRecordingExpandedHolidayMeta = this.isProjectCalendar;
        this.bandExpandedHolidayMeta = {};
        this.buildDefaultHolidays();
        this.buildExceptionsCollection();
        if (this.isProjectCalendar) {
            this.expandedHolidayMeta = this.bandExpandedHolidayMeta;
            this.bandExpandedHolidayMeta = {};
            this.isRecordingExpandedHolidayMeta = false;
        }
        if (this.expansionWindow) {
            this.expandedCoverageBands.push({
                start: new Date(this.expansionWindow.start.getTime()),
                end: new Date(this.expansionWindow.end.getTime())
            });
        }
    }
    /**
     * Builds the effective chain. A TaskCalendar resolves its valid parent chain
     * (cycle-safe, invalid links ignored); the project calendar chain is itself alone.
     * @returns {void} .
     */
    private buildChain(): void {
        if (this.isProjectCalendar) {
            this.calendarChain = [this.calendar];
            this.effectiveWeeklySchedule = false;
            return;
        }
        this.calendarChain = this.parent.calendarModule.getParentChain(this.calendar as TaskCalendarModel);
        for (let i: number = 0; i < this.calendarChain.length; i++) {
            const calendar: TaskCalendarModel = this.calendarChain[i as number] as TaskCalendarModel;
            if ((calendar.workingTime && calendar.workingTime.length > 0) ||
                (calendar.weekWorkingTime && calendar.weekWorkingTime.length > 0) ||
                this.isWorkWeekDefined(calendar)) {
                this.effectiveWeeklySchedule = true;
                break;
            }
        }
    }
    /**
     * Returns the calendar model this context was constructed from.
     *
     * @returns {ProjectCalendarModel} The selected calendar model.
     * @private
     */
    public getCalendarModel(): ProjectCalendarModel {
        return this.calendar;
    }
    /**
     * Ensures recurrence-derived date rules are resolved for the requested
     * inclusive range. Already-covered ranges return without expanding again.
     * @param {Date} startDate .
     * @param {Date} endDate .
     * @returns {void} .
     */
    public ensureRecurrenceCoverage(startDate: Date, endDate?: Date): void {
        if (!this.hasRecurringDateRules || !this.expansionWindow || this.isExpandingCoverage ||
            !startDate || isNaN(startDate.getTime())) {
            return;
        }
        const first: Date = new Date(startDate.getTime());
        first.setHours(0, 0, 0, 0);
        let last: Date = endDate ? new Date(endDate.getTime()) : new Date(first.getTime());
        if (isNaN(last.getTime())) {
            return;
        }
        last.setHours(0, 0, 0, 0);
        if (first.getTime() > last.getTime()) {
            const swap: Date = new Date(first.getTime());
            first.setTime(last.getTime());
            last.setTime(swap.getTime());
        }
        if (this.isCoverageRangeCovered(first, last)) {
            return;
        }
        // Bounded evaluation domain: coverage may extend on demand (a task
        // moved years ahead must resolve its recurring holidays), but never
        // more than a fixed horizon past the scheduling window. Without this
        // bound, an unbounded recurring holiday span feeding back through
        // scheduling (each expansion makes the previous landing day a
        // holiday, so the walk moves on and expands again) chases coverage
        // growth without end.
        if (this.maxCoverageEnd === null) {
            this.maxCoverageEnd = new Date(this.expansionWindow.end.getTime());
            this.maxCoverageEnd.setFullYear(this.maxCoverageEnd.getFullYear() + 100);
        }
        if (first.getTime() > this.maxCoverageEnd.getTime()) {
            return;
        }
        if (last.getTime() > this.maxCoverageEnd.getTime()) {
            last = new Date(this.maxCoverageEnd.getTime());
        }
        const requestedBand: { start: Date; end: Date } = {
            start: new Date(first.getFullYear() - 1, first.getMonth(), first.getDate()),
            end: new Date(last.getFullYear() + 1, last.getMonth(), last.getDate())
        };
        requestedBand.start.setHours(0, 0, 0, 0);
        requestedBand.end.setHours(0, 0, 0, 0);
        const uncoveredBands: { start: Date; end: Date }[] =
            this.getUncoveredCoverageBands(requestedBand.start, requestedBand.end);
        for (let i: number = 0; i < uncoveredBands.length; i++) {
            this.expandCoverageBand(uncoveredBands[i as number]);
        }
    }
    private isCoverageRangeCovered(start: Date, end: Date): boolean {
        for (let i: number = 0; i < this.expandedCoverageBands.length; i++) {
            const band: { start: Date; end: Date } = this.expandedCoverageBands[i as number];
            if (band.start.getTime() <= start.getTime() && band.end.getTime() >= end.getTime()) {
                return true;
            }
        }
        return false;
    }
    private getUncoveredCoverageBands(start: Date, end: Date): { start: Date; end: Date }[] {
        const uncovered: { start: Date; end: Date }[] = [];
        let cursor: Date = new Date(start.getTime());
        for (let i: number = 0; i < this.expandedCoverageBands.length; i++) {
            const covered: { start: Date; end: Date } = this.expandedCoverageBands[i as number];
            if (covered.end.getTime() < cursor.getTime()) {
                continue;
            }
            if (covered.start.getTime() > end.getTime()) {
                break;
            }
            if (covered.start.getTime() > cursor.getTime()) {
                const gapEnd: Date = new Date(covered.start.getTime());
                gapEnd.setDate(gapEnd.getDate() - 1);
                uncovered.push({ start: new Date(cursor.getTime()), end: gapEnd });
            }
            if (covered.end.getTime() >= cursor.getTime()) {
                cursor = new Date(covered.end.getTime());
                cursor.setDate(cursor.getDate() + 1);
            }
            if (cursor.getTime() > end.getTime()) {
                return uncovered;
            }
        }
        if (cursor.getTime() <= end.getTime()) {
            uncovered.push({ start: cursor, end: new Date(end.getTime()) });
        }
        return uncovered;
    }
    private expandCoverageBand(band: { start: Date; end: Date }): void {
        const existingHolidays: number[] = this.defaultHolidays;
        const existingSortedHolidays: number[] = this.sortedDefaultHolidays;
        const existingExceptionDates: Map<number, any> = this.exceptionDateSet;
        const existingExceptionRanges: IResolvedCalendarExceptionRange[] = this.exceptionsRanges;
        const previousBand: { start: Date; end: Date } = this.activeExpansionBand;
        this.isExpandingCoverage = true;
        try {
            this.activeExpansionBand = band;
            this.defaultHolidays = [];
            this.sortedDefaultHolidays = [];
            this.bandExpandedHolidayMeta = {};
            this.isRecordingExpandedHolidayMeta = this.isProjectCalendar;
            this.exceptionDateSet = new Map<number, IResolvedCalendarExceptionRange>();
            this.exceptionsRanges = [];
            this.buildDefaultHolidays();
            this.buildExceptionsCollection();
            const bandHolidays: number[] = this.defaultHolidays;
            const bandSortedHolidays: number[] = this.sortedDefaultHolidays;
            const bandExceptionDates: Map<number, any> = this.exceptionDateSet;
            const bandExceptionRanges: IResolvedCalendarExceptionRange[] = this.exceptionsRanges;
            this.defaultHolidays = this.replaceBandDates(existingHolidays, bandHolidays, band);
            this.sortedDefaultHolidays = this.mergeSortedBandDates(existingSortedHolidays, bandSortedHolidays, band);
            this.mergeExpandedHolidayMeta(band);
            this.exceptionsRanges = this.mergeExceptionRanges(existingExceptionRanges, bandExceptionRanges);
            this.exceptionDateSet = this.replaceBandExceptions(
                existingExceptionDates, bandExceptionDates, band, this.exceptionsRanges);
            this.mergeCoverageBand(band);
        } finally {
            this.activeExpansionBand = previousBand;
            this.isExpandingCoverage = false;
        }
    }
    private replaceBandDates(existing: number[], expanded: number[], band: { start: Date; end: Date }): number[] {
        const dates: number[] = [];
        for (let i: number = 0; i < existing.length; i++) {
            if (!this.isTimestampInBand(existing[i as number], band)) {
                dates.push(existing[i as number]);
            }
        }
        for (let i: number = 0; i < expanded.length; i++) {
            dates.push(expanded[i as number]);
        }
        return dates;
    }
    private mergeSortedBandDates(
        existing: number[], expanded: number[], band: { start: Date; end: Date }): number[] {
        const retained: number[] = [];
        for (let i: number = 0; i < existing.length; i++) {
            if (!this.isTimestampInBand(existing[i as number], band)) {
                retained.push(existing[i as number]);
            }
        }
        for (let i: number = 0; i < expanded.length; i++) {
            retained.push(expanded[i as number]);
        }
        retained.sort((a: number, b: number): number => a - b);
        return retained;
    }
    private replaceBandExceptions(
        existing: Map<number, IResolvedCalendarExceptionRange>,
        expanded: Map<number, IResolvedCalendarExceptionRange>, band: { start: Date; end: Date },
        ranges: IResolvedCalendarExceptionRange[]): Map<number, IResolvedCalendarExceptionRange> {
        const rangesById: Map<string, IResolvedCalendarExceptionRange> = new Map<string, IResolvedCalendarExceptionRange>();
        for (let i: number = 0; i < ranges.length; i++) {
            rangesById.set(ranges[i as number].id, ranges[i as number]);
        }
        const dates: Map<number, IResolvedCalendarExceptionRange> =
            new Map<number, IResolvedCalendarExceptionRange>();
        existing.forEach((value: IResolvedCalendarExceptionRange, timestamp: number): void => {
            if (!this.isTimestampInBand(timestamp, band)) {
                const range: IResolvedCalendarExceptionRange = rangesById.get(value.id);
                if (!range) {
                    throw new Error('Calendar exception date has no resolved range.');
                }
                dates.set(timestamp, range);
            }
        });
        expanded.forEach((value: IResolvedCalendarExceptionRange, timestamp: number): void => {
            const range: IResolvedCalendarExceptionRange = rangesById.get(value.id);
            if (!range) {
                throw new Error('Calendar exception date has no resolved range.');
            }
            dates.set(timestamp, range);
        });
        return dates;
    }
    private mergeExceptionRanges(
        existing: IResolvedCalendarExceptionRange[], expanded: IResolvedCalendarExceptionRange[]
    ): IResolvedCalendarExceptionRange[] {
        const ranges: IResolvedCalendarExceptionRange[] = existing.slice();
        const ids: Set<string> = new Set<string>();
        for (let i: number = 0; i < ranges.length; i++) {
            ids.add(ranges[i as number].id);
        }
        for (let i: number = 0; i < expanded.length; i++) {
            if (!ids.has(expanded[i as number].id)) {
                ids.add(expanded[i as number].id);
                ranges.push(expanded[i as number]);
            }
        }
        return ranges;
    }
    private isTimestampInBand(timestamp: number, band: { start: Date; end: Date }): boolean {
        return timestamp >= band.start.getTime() && timestamp <= band.end.getTime();
    }
    private isInCurrentExpansionBand(timestamp: number): boolean {
        return !this.activeExpansionBand || this.isTimestampInBand(timestamp, this.activeExpansionBand);
    }
    private mergeCoverageBand(band: { start: Date; end: Date }): void {
        const bands: { start: Date; end: Date }[] = this.expandedCoverageBands.concat([{
            start: new Date(band.start.getTime()),
            end: new Date(band.end.getTime())
        }]);
        bands.sort((a: { start: Date; end: Date }, b: { start: Date; end: Date }): number =>
            a.start.getTime() - b.start.getTime());
        this.expandedCoverageBands = [];
        for (let i: number = 0; i < bands.length; i++) {
            const current: { start: Date; end: Date } = bands[i as number];
            const previous: { start: Date; end: Date } = this.expandedCoverageBands[this.expandedCoverageBands.length - 1];
            if (!previous) {
                this.expandedCoverageBands.push(current);
                continue;
            }
            const nextDate: Date = new Date(previous.end.getTime());
            nextDate.setDate(nextDate.getDate() + 1);
            if (current.start.getTime() <= nextDate.getTime()) {
                if (current.end.getTime() > previous.end.getTime()) {
                    previous.end = new Date(current.end.getTime());
                }
            } else {
                this.expandedCoverageBands.push(current);
            }
        }
    }
    /**
     * Whether the chain defines any effective weekly schedule (`workingTime`
     * or `weekWorkingTime` on any valid TaskCalendar in the chain).
     *
     * @returns {boolean} True when recurring-schedule resolution applies.
     * @private
     */
    public hasEffectiveWeeklySchedule(): boolean {
        return this.effectiveWeeklySchedule;
    }
    private hasRecurringRules(): boolean {
        for (let i: number = 0; i < this.calendarChain.length; i++) {
            if (this.hasRecurringRecords(this.calendarChain[i as number].holidays) ||
                this.hasRecurringRecords(this.calendarChain[i as number].exceptions)) {
                return true;
            }
        }
        return !this.isProjectCalendar && this.parent &&
            this.parent.calendarSettings && this.hasRecurringRecords(this.parent.calendarSettings.projectCalendar.holidays);
    }
    private hasRecurringRecords(records: (HolidayModel | CalendarExceptionModel)[]): boolean {
        if (!records) {
            return false;
        }
        for (let i: number = 0; i < records.length; i++) {
            const recurrence: RecurrenceModel = records[i as number].recurrence;
            if (recurrence && recurrence.frequency) {
                return true;
            }
        }
        return false;
    }
    private static getSchedulingWindow(parent: Gantt): { start: Date; end: Date } {
        if (!CalendarContext.expansionWindowCache) {
            CalendarContext.expansionWindowCache =
                new WeakMap<Gantt, { start: Date; end: Date; flatDataLength: number; }>();
        }
        const flatData: { ganttProperties: { startDate: Date; endDate: Date } }[] =
            (parent as any).flatData || [];
        const flatDataLength: number = flatData.length;
        const cached: { start: Date; end: Date; flatDataLength: number; } = CalendarContext.expansionWindowCache.get(parent);
        if (cached && flatDataLength >= cached.flatDataLength) {
            let extendsWindow: boolean = false;
            for (let i: number = cached.flatDataLength; i < flatDataLength && !extendsWindow; i++) {
                const task: { startDate: Date; endDate: Date } = flatData[i as number].ganttProperties;
                if (task && ((task.startDate && (task.startDate < cached.start || task.startDate > cached.end)) ||
                    (task.endDate && (task.endDate < cached.start || task.endDate > cached.end)))) {
                    extendsWindow = true;
                }
            }
            if (!extendsWindow) {
                cached.flatDataLength = flatDataLength;
                return { start: cached.start, end: cached.end };
            }
        }
        const window: { start: Date; end: Date } = CalendarContext.computeSchedulingWindow(parent);
        CalendarContext.expansionWindowCache.set(parent, {
            start: window.start,
            end: window.end,
            flatDataLength: flatDataLength
        });
        return window;
    }
    public static invalidateSchedulingWindow(parent: Gantt): void {
        if (parent && CalendarContext.expansionWindowCache) {
            CalendarContext.expansionWindowCache.delete(parent);
        }
    }
    /**
     * Computes the inclusive scheduling window of this Gantt from its current
     * state: task dates plus project start/end, each widened by one year in
     * both directions so recurring occurrences around the evaluated dates are
     * always resolved. Falls back to the current year when no dates exist.
     *
     * @param {Gantt} parent The Gantt instance to compute the scheduling window for.
     * @returns {Object} .
     */
    private static computeSchedulingWindow(parent: Gantt): { start: Date; end: Date } {
        let start: Date = null;
        let end: Date = null;
        const consider: Function = (date: Date): void => {
            if (!date || isNaN(date.getTime())) {
                return;
            }
            if (!start || date.getTime() < start.getTime()) {
                start = new Date(date.getTime());
            }
            if (!end || date.getTime() > end.getTime()) {
                end = new Date(date.getTime());
            }
        };
        if (parent) {
            consider(parent.cloneProjectStartDate ? new Date(parent.cloneProjectStartDate) : null);
            consider(parent.cloneProjectEndDate ? new Date(parent.cloneProjectEndDate) : null);
            consider((parent as any).projectStartDate ? new Date((parent as any).projectStartDate as any) : null);
            consider((parent as any).projectEndDate ? new Date((parent as any).projectEndDate as any) : null);
            const flatData: { ganttProperties: { startDate: Date; endDate: Date } }[] =
                (parent as any).flatData || [];
            for (let i: number = 0; i < flatData.length; i++) {
                const task: { startDate: Date; endDate: Date } = flatData[i as number].ganttProperties;
                if (task) {
                    consider(task.startDate);
                    consider(task.endDate);
                }
            }
        }
        if (!start || !end) {
            const now: Date = new Date();
            start = new Date(now.getFullYear(), 0, 1);
            end = new Date(now.getFullYear(), 11, 31);
        }
        // Widen by one calendar year each way so recurring rules anchored near
        // the edges still resolve their occurrences around the evaluated dates.
        start = new Date(start.getFullYear() - 1, start.getMonth(), start.getDate());
        start.setHours(0, 0, 0, 0);
        end = new Date(end.getFullYear() + 1, end.getMonth(), end.getDate());
        end.setHours(0, 0, 0, 0);
        return { start: start, end: end };
    }
    /**
     * Returns the occurrence start dates of a recurring record within the
     * current expansion window, or `null` when the record is not recurring.
     * @param {HolidayModel | CalendarExceptionModel} record .
     * @returns {Date[]} .
     */
    private getRecurringStarts(record: HolidayModel | CalendarExceptionModel): Date[] {
        if (!record || !record.recurrence || !(record.recurrence as RecurrenceModel).frequency) {
            return null;
        }
        const window: { start: Date; end: Date } = this.activeExpansionBand || this.expansionWindow;
        const from: Date = new Date(record.from as any);
        const to: Date = record.to ? new Date(record.to as any) : from;
        if (isNaN(from.getTime()) || isNaN(to.getTime())) {
            return null;
        }
        const anchor: Date = new Date(from.getTime());
        anchor.setHours(0, 0, 0, 0);
        const anchorEnd: Date = new Date(to.getTime());
        anchorEnd.setHours(0, 0, 0, 0);
        const spanDays: number = Math.max(1, Math.round((anchorEnd.getTime() - anchor.getTime()) / 86400000) + 1);
        let windowStart: Date;
        let windowEnd: Date;
        if (window) {
            // A start outside [windowStart - (spanDays-1), windowEnd] cannot
            // cover any queried date; widen the query window by the span.
            const wStart: Date = new Date(window.start.getTime());
            wStart.setHours(0, 0, 0, 0);
            wStart.setDate(wStart.getDate() - (spanDays - 1));
            const wEnd: Date = new Date(window.end.getTime());
            wEnd.setHours(0, 0, 0, 0);
            windowStart = wStart;
            windowEnd = wEnd;
        } else {
            // No window known: bounded default (a year around the anchor).
            windowStart = new Date(anchor.getFullYear() - 1, 0, 1);
            windowEnd = new Date(anchor.getFullYear() + 1, 11, 31);
        }
        return this.parent.recurrenceModule.getOccurrenceStarts(
            record.recurrence as RecurrenceModel, anchor, anchorEnd, windowStart, windowEnd);
    }
    /**
     * Every zeroed date timestamp covered by the record's occurrences: each
     * start contributes its entire inclusive source span; overlapping spans of
     * the same record are unioned (a covered date appears once).
     * @param {HolidayModel | CalendarExceptionModel} record .
     * @param {Date[]} starts .
     * @returns {number[]} .
     */
    private getCoveredTimestamps(record: HolidayModel | CalendarExceptionModel, starts: Date[]): number[] {
        const timestamps: number[] = [];
        const from: Date = new Date(record.from as any);
        const to: Date = record.to ? new Date(record.to as any) : from;
        const anchor: Date = new Date(from.getTime());
        anchor.setHours(0, 0, 0, 0);
        const anchorEnd: Date = new Date(to.getTime());
        anchorEnd.setHours(0, 0, 0, 0);
        const spanDays: number = Math.max(1, Math.round((anchorEnd.getTime() - anchor.getTime()) / 86400000) + 1);
        const activeBandStart: Date = this.activeExpansionBand ? new Date(this.activeExpansionBand.start.getTime()) :
            (this.expansionWindow ? new Date(this.expansionWindow.start.getTime()) : null);
        const activeBandEnd: Date = this.activeExpansionBand ? new Date(this.activeExpansionBand.end.getTime()) :
            (this.expansionWindow ? new Date(this.expansionWindow.end.getTime()) : null);
        // Clip every occurrence's span to the active band first, then merge
        // the clipped intervals so each covered local date is materialized
        // exactly once (adjacent/overlapping spans union into one interval).
        const intervals: { start: Date; end: Date }[] = [];
        for (let i: number = 0; i < starts.length; i++) {
            const startDate: Date = new Date(starts[i as number].getTime());
            startDate.setHours(0, 0, 0, 0);
            const endDate: Date = new Date(startDate.getTime());
            endDate.setDate(endDate.getDate() + (spanDays - 1));
            const clippedStart: Date = (activeBandStart && activeBandStart.getTime() > startDate.getTime())
                ? new Date(activeBandStart.getTime()) : startDate;
            const clippedEnd: Date = (activeBandEnd && activeBandEnd.getTime() < endDate.getTime())
                ? new Date(activeBandEnd.getTime()) : endDate;
            if (clippedStart.getTime() > clippedEnd.getTime()) {
                continue;
            }
            intervals.push({ start: clippedStart, end: clippedEnd });
        }
        intervals.sort((a: { start: Date; end: Date }, b: { start: Date; end: Date }): number =>
            a.start.getTime() - b.start.getTime());
        const merged: { start: Date; end: Date }[] = [];
        for (let i: number = 0; i < intervals.length; i++) {
            const current: { start: Date; end: Date } = intervals[i as number];
            const previous: { start: Date; end: Date } = merged[merged.length - 1];
            if (!previous) {
                merged.push(current);
                continue;
            }
            // adjacent (next day) or overlapping intervals union
            const nextDay: Date = new Date(previous.end.getTime());
            nextDay.setDate(nextDay.getDate() + 1);
            if (current.start.getTime() <= nextDay.getTime()) {
                if (current.end.getTime() > previous.end.getTime()) {
                    previous.end = new Date(current.end.getTime());
                }
            } else {
                merged.push(current);
            }
        }
        for (let i: number = 0; i < merged.length; i++) {
            for (let d: Date = new Date(merged[i as number].start.getTime()); ; ) {
                const ts: number = this.getLocalDateTimestamp(d, 0);
                timestamps.push(ts);
                if (d.getTime() >= merged[i as number].end.getTime()) {
                    break;
                }
                d.setDate(d.getDate() + 1);
            }
        }
        return timestamps;
    }
    private getLocalDateTimestamp(date: Date, offset: number): number {
        const localDate: Date = new Date(date.getTime());
        localDate.setHours(0, 0, 0, 0);
        localDate.setDate(localDate.getDate() + offset);
        return localDate.getTime();
    }
    private getRecordSpanDays(record: HolidayModel | CalendarExceptionModel): number {
        const from: Date = new Date(record.from as any);
        const to: Date = record.to ? new Date(record.to as any) : from;
        if (isNaN(from.getTime()) || isNaN(to.getTime())) {
            return 1;
        }
        const anchor: Date = new Date(from.getTime());
        anchor.setHours(0, 0, 0, 0);
        const anchorEnd: Date = new Date(to.getTime());
        anchorEnd.setHours(0, 0, 0, 0);
        return Math.max(1, Math.round((anchorEnd.getTime() - anchor.getTime()) / 86400000) + 1);
    }
    /**
     * Collects every date timestamp covered by the given holiday collection.
     * @param {HolidayModel[]} holidays .
     * @returns {number[]} .
     * @private
     */
    private collectHolidayDates(holidays: HolidayModel[]): number[] {
        const dates: number[] = [];
        for (let i: number = 0; i < holidays.length; i++) {
            const holiday: HolidayModel = holidays[i as number];
            if (this.hasActiveRecurrence(holiday)) {
                const starts: Date[] = this.getRecurringStarts(holiday);
                if (starts) {
                    const spanDates: number[] = this.getCoveredTimestamps(holiday, starts);
                    for (let j: number = 0; j < spanDates.length; j++) {
                        if (this.isInCurrentExpansionBand(spanDates[j as number])) {
                            dates.push(spanDates[j as number]);
                        }
                    }
                }
                continue;
            }
            const fromDate: Date = holiday.from ? new Date(holiday.from) : new Date(holiday.to);
            const toDate: Date = holiday.to ? new Date(holiday.to) : new Date(holiday.from);
            for (let d: Date = new Date(fromDate); d <= toDate; d.setDate(d.getDate() + 1)) {
                const timestamp: number = new Date(d).setHours(0, 0, 0, 0);
                if (this.isInCurrentExpansionBand(timestamp)) {
                    dates.push(timestamp);
                }
            }
        }
        return dates;
    }
    /**
     * Collects every date timestamp covered by the given exceptions (full range,
     * not only the start date - exceptions are evaluated per covered date).
     * @param {CalendarExceptionModel[]} exceptions .
     * @returns {number[]} .
     * @private
     */
    private collectExceptionDates(exceptions: CalendarExceptionModel[]): number[] {
        const dates: number[] = [];
        for (let i: number = 0; i < exceptions.length; i++) {
            const exception: CalendarExceptionModel = exceptions[i as number];
            if (this.hasActiveRecurrence(exception)) {
                const starts: Date[] = this.getRecurringStarts(exception);
                if (starts) {
                    const spanDates: number[] = this.getCoveredTimestamps(exception, starts);
                    for (let j: number = 0; j < spanDates.length; j++) {
                        if (this.isInCurrentExpansionBand(spanDates[j as number])) {
                            dates.push(spanDates[j as number]);
                        }
                    }
                }
                continue;
            }
            const fromDate: Date = new Date(exceptions[i as number].from);
            const toDate: Date = new Date(exceptions[i as number].to);
            for (let d: Date = new Date(fromDate); d <= toDate; d.setDate(d.getDate() + 1)) {
                const timestamp: number = new Date(d).setHours(0, 0, 0, 0);
                if (this.isInCurrentExpansionBand(timestamp)) {
                    dates.push(timestamp);
                }
            }
        }
        return dates;
    }
    private buildDefaultHolidays(): void {
        const holidays: HolidayModel[] = this.isProjectCalendar ? this.parent.calendarModule.holidays : this.calendar.holidays;
        const overrides: CalendarExceptionModel[] = this.calendar.exceptions;
        const overrideDates: number[] = this.collectExceptionDates(overrides);
        for (let i: number = 0; i < holidays.length; i++) {
            const holiday: HolidayModel = holidays[i as number];
            if (this.hasActiveRecurrence(holiday)) {
                const starts: Date[] = this.getRecurringStarts(holiday);
                if (starts) {
                    const timestamps: number[] = this.getCoveredTimestamps(holiday, starts);
                    for (let j: number = 0; j < timestamps.length; j++) {
                        if (this.isInCurrentExpansionBand(timestamps[j as number]) &&
                            !this.isHolidayDateOverridden(timestamps[j as number], overrides)) {
                            this.defaultHolidays.push(timestamps[j as number]);
                            this.recordExpandedHolidayMeta(timestamps[j as number], holiday);
                        }
                    }
                }
                continue;
            }
            const fromDate: Date = holiday.from ? new Date(holiday.from) : new Date(holiday.to);
            const toDate: Date = holiday.to ? new Date(holiday.to) : new Date(holiday.from);
            for (
                let d: Date = new Date(fromDate);
                d <= toDate;
                d.setDate(d.getDate() + 1)
            ) {
                const timestamp: number = new Date(d).setHours(0, 0, 0, 0);
                if (overrideDates.indexOf(timestamp) === -1 && this.isInCurrentExpansionBand(timestamp) &&
                    !this.isHolidayDateOverridden(timestamp, overrides)) {
                    this.defaultHolidays.push(timestamp);
                }
            }
        }
        if (!this.isProjectCalendar) {
            this.buildInheritedDateRules();
        }
        this.sortedDefaultHolidays = this.defaultHolidays.slice().sort((a: number, b: number) => a - b);
    }
    /**
     * Whether a selected-calendar exception start date claims the given
     * holiday timestamp (existing exception start-date exclusion).
     * @param {number} timestamp .
     * @param {CalendarExceptionModel[]} overrides .
     * @returns {boolean} .
     */
    private isHolidayDateOverridden(timestamp: number, overrides: CalendarExceptionModel[]): boolean {
        for (let j: number = 0; j < overrides.length; j++) {
            const overrideDate: number = new Date(overrides[j as number].from).setHours(0, 0, 0, 0);
            if (overrideDate === timestamp) {
                return true;
            }
        }
        return false;
    }
    /**
     * Builds the inherited date-specific layer (ancestor holidays and exceptions)
     * applying the precedence model per covered date: selected exception >
     * selected holiday > nearest ancestor (exception before holiday within a calendar).
     * @returns {void} .
     */
    private buildInheritedDateRules(): void {
        const selectedHolidayDates: Set<number> = new Set<number>(this.collectHolidayDates(this.calendar.holidays));
        const selectedExceptionDates: Set<number> = new Set<number>(this.collectExceptionDates(this.calendar.exceptions));
        const claimedHolidayDates: Set<number> = new Set<number>(this.defaultHolidays);
        const claimedExceptionDates: Set<number> = new Set<number>(selectedExceptionDates);
        // Ancestors, nearest first.
        for (let level: number = 1; level < this.calendarChain.length; level++) {
            const ancestor: TaskCalendarModel = this.calendarChain[level as number] as TaskCalendarModel;
            // Exceptions precede holidays within one calendar.
            const ancestorExceptions: CalendarExceptionModel[] = ancestor.exceptions || [];
            for (let i: number = 0; i < ancestorExceptions.length; i++) {
                const exception: CalendarExceptionModel = ancestorExceptions[i as number];
                if (this.hasActiveRecurrence(exception)) {
                    this.buildInheritedRecurringException(
                        exception, level, i, claimedHolidayDates, claimedExceptionDates, selectedHolidayDates);
                    continue;
                }
                const fromDate: Date = new Date(exception.from);
                const toDate: Date = new Date(exception.to);
                const registerableDates: number[] = [];
                for (let d: Date = new Date(fromDate); d <= toDate; d.setDate(d.getDate() + 1)) {
                    const timestamp: number = new Date(d).setHours(0, 0, 0, 0);
                    if (!this.isInCurrentExpansionBand(timestamp)) {
                        continue;
                    }
                    if (this.isDateClaimed(timestamp, claimedHolidayDates, claimedExceptionDates, selectedHolidayDates)) {
                        continue;
                    }
                    claimedExceptionDates.add(timestamp);
                    registerableDates.push(timestamp);
                }
                if (registerableDates.length > 0) {
                    this.buildExceptionRange(exception, level, i, registerableDates);
                }
            }
            const ancestorHolidays: HolidayModel[] = ancestor.holidays || [];
            for (let i: number = 0; i < ancestorHolidays.length; i++) {
                const holiday: HolidayModel = ancestorHolidays[i as number];
                if (this.hasActiveRecurrence(holiday)) {
                    const starts: Date[] = this.getRecurringStarts(holiday);
                    if (starts) {
                        const timestamps: number[] = this.getCoveredTimestamps(holiday, starts);
                        for (let j: number = 0; j < timestamps.length; j++) {
                            const timestamp: number = timestamps[j as number];
                            if (!this.isInCurrentExpansionBand(timestamp)) {
                                continue;
                            }
                            if (this.isDateClaimed(timestamp, claimedHolidayDates, claimedExceptionDates, selectedHolidayDates)) {
                                continue;
                            }
                            claimedHolidayDates.add(timestamp);
                            this.defaultHolidays.push(timestamp);
                        }
                    }
                    continue;
                }
                const fromDate: Date = holiday.from ? new Date(holiday.from) : new Date(holiday.to);
                const toDate: Date = holiday.to ? new Date(holiday.to) : new Date(holiday.from);
                for (let d: Date = new Date(fromDate); d <= toDate; d.setDate(d.getDate() + 1)) {
                    const timestamp: number = new Date(d).setHours(0, 0, 0, 0);
                    if (!this.isInCurrentExpansionBand(timestamp)) {
                        continue;
                    }
                    if (this.isDateClaimed(timestamp, claimedHolidayDates, claimedExceptionDates, selectedHolidayDates)) {
                        continue;
                    }
                    claimedHolidayDates.add(timestamp);
                    this.defaultHolidays.push(timestamp);
                }
            }
        }
    }
    private recordExpandedHolidayMeta(timestamp: number, holiday: HolidayModel): void {
        if (!this.isProjectCalendar || !this.isRecordingExpandedHolidayMeta) {
            return;
        }
        this.bandExpandedHolidayMeta[timestamp as number] = {
            label: holiday.label ? holiday.label : '',
            cssClass: holiday.cssClass ? holiday.cssClass : ''
        };
    }
    private mergeExpandedHolidayMeta(band: { start: Date; end: Date }): void {
        const merged: { [key: number]: { label: string; cssClass: string } } = {};
        const keys: string[] = Object.keys(this.expandedHolidayMeta as any);
        for (let i: number = 0; i < keys.length; i++) {
            const timestamp: number = +keys[i as number];
            if (!this.isTimestampInBand(timestamp, band)) {
                merged[timestamp as number] = this.expandedHolidayMeta[timestamp as number];
            }
        }
        const bandKeys: string[] = Object.keys(this.bandExpandedHolidayMeta as any);
        for (let i: number = 0; i < bandKeys.length; i++) {
            const timestamp: number = +bandKeys[i as number];
            merged[timestamp as number] = this.bandExpandedHolidayMeta[timestamp as number];
        }
        this.expandedHolidayMeta = merged;
        this.bandExpandedHolidayMeta = {};
        this.isRecordingExpandedHolidayMeta = false;
    }
    /**
     * Expands one recurring ancestor exception per occurrence, applying the
     * same ancestor claim checks per covered date, at the source record's
     * collection position.
     * @param {CalendarExceptionModel} exception .
     * @param {number} level .
     * @param {number} recordIndex .
     * @param {Set<number>} claimedHolidayDates .
     * @param {Set<number>} claimedExceptionDates .
     * @param {Set<number>} selectedHolidayDates .
     * @returns {void} .
     */
    private buildInheritedRecurringException(
        exception: CalendarExceptionModel, level: number, recordIndex: number,
        claimedHolidayDates: Set<number>, claimedExceptionDates: Set<number>, selectedHolidayDates: Set<number>): void {
        const starts: Date[] = this.getRecurringStarts(exception);
        if (!starts) {
            return;
        }
        const spanDays: number = this.getRecordSpanDays(exception);
        for (let i: number = 0; i < starts.length; i++) {
            const occurrence: any = {
                from: new Date(starts[i as number].getTime()),
                to: new Date(starts[i as number].getTime() + (spanDays - 1) * 86400000),
                label: exception.label,
                exceptionWorkingTime: exception.exceptionWorkingTime,
                recurrence: null
            };
            const registerableDates: number[] = [];
            for (let d: number = 0; d < spanDays; d++) {
                const timestamp: number = this.getLocalDateTimestamp(starts[i as number], d);
                if (!this.isInCurrentExpansionBand(timestamp)) {
                    continue;
                }
                if (this.isDateClaimed(timestamp, claimedHolidayDates, claimedExceptionDates, selectedHolidayDates)) {
                    continue;
                }
                claimedExceptionDates.add(timestamp);
                registerableDates.push(timestamp);
            }
            if (registerableDates.length > 0) {
                this.buildExceptionRange(occurrence, level, recordIndex, registerableDates);
            }
        }
    }
    /**
     * Whether the queried date is already resolved by a higher-precedence rule
     * (selected exception, selected holiday, or nearer ancestor rule).
     * @param {number} timestamp .
     * @param {Set<number>} claimedHolidayDates .
     * @param {Set<number>} claimedExceptionDates .
     * @param {Set<number>} selectedHolidayDates .
     * @returns {boolean} .
     * @private
     */
    private isDateClaimed(timestamp: number, claimedHolidayDates: Set<number>, claimedExceptionDates: Set<number>,
                          selectedHolidayDates: Set<number>): boolean {
        return claimedExceptionDates.has(timestamp) || claimedHolidayDates.has(timestamp) || selectedHolidayDates.has(timestamp);
    }
    private buildExceptionsCollection(): void {
        const overrides: CalendarExceptionModel[] = this.calendar.exceptions;
        for (let i: number = 0; i < overrides.length; i++) {
            const override: CalendarExceptionModel = overrides[i as number];
            if (this.hasActiveRecurrence(override)) {
                this.buildRecurringExceptionRanges(override, 0, i);
            } else {
                const registerableDates: number[] = this.collectExceptionDates([override]);
                this.buildExceptionRange(override, 0, i, registerableDates);
            }
        }
    }
    /**
     * Expands a recurring exception into one range per occurrence (each at the
     * source record's collection position): per-occurrence weekday resolution
     * for the effective-schedule fallback, and per-occurrence span/working-time
     * values identical to the source exception's.
     * @param {CalendarExceptionModel} override .
     * @param {number} chainLevel .
     * @param {number} recordIndex .
     * @returns {void} .
     */
    private buildRecurringExceptionRanges(
        override: CalendarExceptionModel, chainLevel: number, recordIndex: number): void {
        const starts: Date[] = this.getRecurringStarts(override);
        if (!starts) {
            return;
        }
        const spanDays: number = this.getRecordSpanDays(override);
        for (let i: number = 0; i < starts.length; i++) {
            // Read-only per-occurrence view of the source record (span shifted
            // to the occurrence); nothing is written back to the model.
            const occurrence: any = {
                from: new Date(starts[i as number].getTime()),
                to: new Date(starts[i as number].getTime() + (spanDays - 1) * 86400000),
                label: override.label,
                exceptionWorkingTime: override.exceptionWorkingTime,
                recurrence: null
            };
            const registerableDates: number[] = [];
            for (let d: number = 0; d < spanDays; d++) {
                const timestamp: number = this.getLocalDateTimestamp(starts[i as number], d);
                if (this.isInCurrentExpansionBand(timestamp)) {
                    registerableDates.push(timestamp);
                }
            }
            this.buildExceptionRange(occurrence, chainLevel, recordIndex, registerableDates);
        }
    }
    /**
     * Whether the given calendar record carries an active, valid recurrence.
     * An invalid recurrence is ignored (the record behaves as a one-time
     * fixed rule); a record whose source dates cannot be parsed is skipped.
     * Every invalid case was already reported through `actionFailure` at the
     * Gantt ingress boundary.
     * @param {HolidayModel | CalendarExceptionModel} record .
     * @returns {boolean} .
     */
    private hasActiveRecurrence(record: HolidayModel | CalendarExceptionModel): boolean {
        if (!record || !record.recurrence || !(record.recurrence as RecurrenceModel).frequency) {
            return false;
        }
        try {
            this.parent.recurrenceModule.validateCalendarRecord(record as any);
            return true;
        } catch (error) {
            return false;
        }
    }
    /**
     * Builds one exception range entry and registers it for every registerable
     * covered date. Omitted/null/[] `exceptionWorkingTime` resolves from that
     * calendar's effective recurring schedule, then the project fallback.
     * @param {CalendarExceptionModel} override .
     * @param {number} chainLevel .
     * @param {number} recordIndex .
     * @param {number[]} registerableDates .
     * @returns {void} .
     * @private
     */
    private buildExceptionRange(
        override: CalendarExceptionModel, chainLevel: number, recordIndex: number, registerableDates: number[]): void {
        if (!registerableDates || registerableDates.length === 0) {
            return;
        }
        const fromDate: Date = new Date(override.from);
        const toDate: Date = new Date(override.to);
        const totalDurationDays: number = Math.floor((toDate.getTime() - fromDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
        const id: string = `exception_${chainLevel}_${recordIndex}_${fromDate.getTime()}_${toDate.getTime()}` +
            (this.hasActiveRecurrence(override) ? '_recurrence' : '');
        const recurringForException: DayWorkingTimeModel[] = this.getRecurringTimeForException(fromDate, chainLevel);
        const effectiveExceptionWorkingTime: DayWorkingTimeModel[] = override.exceptionWorkingTime &&
            override.exceptionWorkingTime.length > 0
            ? override.exceptionWorkingTime
            : recurringForException;
        const range: CalendarExceptionRange = {
            id,
            from: fromDate,
            to: toDate,
            label: override.label,
            exceptionWorkingTime: effectiveExceptionWorkingTime
        };
        const workingRanges: IWorkingTimeRange[] = [];
        let totalSeconds: number = 0;
        const nonWorkingHours: number[] = [];
        const nonWorking: IWorkingTimeRange[] = [];
        const startDate: Date = new Date('10/11/2018'); // This seems to be a reference date
        const startTimeObj: { startTime: number; } = { startTime: 0 };
        const endTimeObj: { endTime: number; } = { endTime: 0 };
        let seconds: number = 0;
        for (let j: number = 0; j < range.exceptionWorkingTime.length; j++) {
            const currentRange: DayWorkingTimeModel = range.exceptionWorkingTime[j as number];
            seconds = seconds + this.parent.dateValidationModule['getWorkingTime']('', currentRange, startDate, totalSeconds, j, nonWorkingHours, workingRanges, nonWorking, startTimeObj, endTimeObj);
        }
        if (endTimeObj.endTime / 3600 !== 24) {
            nonWorking.push({ from: endTimeObj.endTime, to: 86400, isWorking: false, interval: 86400 - endTimeObj.endTime });
        }
        totalSeconds = seconds;
        let dailyWorkingHours: number = 0;
        for (const timeRange of range.exceptionWorkingTime) {
            dailyWorkingHours += timeRange.to - timeRange.from;
        }
        const totalWorkingHours: number = dailyWorkingHours * totalDurationDays;
        const exceptionRange: IResolvedCalendarExceptionRange = {
            id,
            from: fromDate,
            to: toDate,
            workingTime: effectiveExceptionWorkingTime,
            label: override.label,
            secondsPerDay: totalSeconds,
            workingRange: workingRanges,
            nonWorkingRange: nonWorking,
            nonWorkingHours: nonWorkingHours,
            totalDurationDays: totalDurationDays,
            totalWorkingHours: totalWorkingHours,
            startTime: startTimeObj.startTime,
            endTime: endTimeObj.endTime
        };
        this.exceptionsRanges.push(exceptionRange);
        for (let i: number = 0; i < registerableDates.length; i++) {
            this.exceptionDateSet.set(registerableDates[i as number], exceptionRange);
        }
    }
    /**
     * Resolves the effective recurring schedule for an exception with omitted/null/[]
     * `exceptionWorkingTime`: nearest applicable weekday definition from `chainLevel`'s
     * calendar (an ancestor exception resolves from that ancestor's schedule), else
     * nearest applicable `workingTime`, else the project fallback.
     * @param {Date} fromDate .
     * @param {number} chainLevel .
     * @returns {DayWorkingTimeModel[]} .
     * @private
     */
    private getRecurringTimeForException(fromDate: Date, chainLevel: number): DayWorkingTimeModel[] {
        if (!this.isProjectCalendar) {
            const weekdayName: string = this.getWeekdayName(fromDate);
            const start: number = chainLevel || 0;
            for (let i: number = start; i < this.calendarChain.length; i++) {
                const calendar: TaskCalendarModel = this.calendarChain[i as number] as TaskCalendarModel;
                const weekday: { defined: boolean; timeRange: DayWorkingTimeModel[] } =
                    this.getCalendarWeekdayTime(calendar, weekdayName);
                // An explicit weekday definition stops inheritance even when
                // empty (a defined non-working weekday); only a missing
                // definition continues down the chain.
                if (weekday.defined) {
                    return weekday.timeRange || [];
                }
                if (calendar.workingTime && calendar.workingTime.length > 0) {
                    return calendar.workingTime;
                }
            }
        } else if (this.calendar.workingTime && this.calendar.workingTime.length > 0) {
            return this.calendar.workingTime;
        }
        // No applicable rule in the valid chain - existing Project/Gantt fallback.
        return this.parent.defaultCalendarContext.calendar.workingTime;
    }
    private getWeekdayName(date: Date): string {
        const names: string[] = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        return names[date.getDay()];
    }
    /**
     * Effective normal `workingTime`: the nearest applicable definition at or after
     * `chainLevel`, else null (existing fallback applies).
     * @param {number} chainLevel .
     * @returns {DayWorkingTimeModel[]} .
     * @private
     */
    public getEffectiveWorkingTime(chainLevel?: number): DayWorkingTimeModel[] {
        if (this.isProjectCalendar) {
            return this.calendar.workingTime;
        }
        const start: number = chainLevel || 0;
        for (let i: number = start; i < this.calendarChain.length; i++) {
            const workingTime: DayWorkingTimeModel[] = (this.calendarChain[i as number] as TaskCalendarModel).workingTime;
            if (workingTime && workingTime.length > 0) {
                return workingTime;
            }
        }
        return null;
    }
    /**
     * Effective non-empty weekday schedule: an empty entry does not override the
     * nearest parent weekday definition or ordinary working hours.
     * @param {string} dayOfWeek .
     * @param {number} chainLevel .
     * @returns {Object} .
     * @private
     */
    public getEffectiveWeekdayTime(dayOfWeek: string, chainLevel?: number): { defined: boolean; timeRange: DayWorkingTimeModel[] } {
        if (this.isProjectCalendar) {
            return { defined: false, timeRange: null };
        }
        const start: number = chainLevel || 0;
        for (let i: number = start; i < this.calendarChain.length; i++) {
            const weekday: { defined: boolean; timeRange: DayWorkingTimeModel[] } =
                this.getCalendarWeekdayTime(this.calendarChain[i as number] as TaskCalendarModel, dayOfWeek);
            // An explicit definition (even empty) terminates the walk: `defined: true`
            // with `timeRange: []` is an explicitly non-working weekday.
            if (weekday.defined) {
                return { defined: true, timeRange: weekday.timeRange || [] };
            }
        }
        return { defined: false, timeRange: null };
    }
    /**
     * The nearest applicable `weekWorkingTime` time range for the queried weekday: the first
     * chain entry that names the weekday with a non-empty `timeRange`. An entry naming the
     * weekday with an empty `timeRange` is not applicable - the chain continues.
     *
     * @param {string} dayOfWeek .
     * @returns {DayWorkingTimeModel[]} The applicable time range, or null when none applies.
     * @private
     */
    private getApplicableWeekdayTime(dayOfWeek: string): DayWorkingTimeModel[] {
        if (this.isProjectCalendar) {
            return null;
        }
        for (let i: number = 0; i < this.calendarChain.length; i++) {
            const weekWorkingTime: WeekWorkingTimeModel[] =
                (this.calendarChain[i as number] as TaskCalendarModel).weekWorkingTime;
            if (weekWorkingTime && weekWorkingTime.length > 0) {
                for (let j: number = 0; j < weekWorkingTime.length; j++) {
                    if (weekWorkingTime[j as number].dayOfWeek === dayOfWeek) {
                        const timeRange: DayWorkingTimeModel[] = weekWorkingTime[j as number].timeRange;
                        if (timeRange && timeRange.length > 0) {
                            return timeRange;
                        }
                    }
                }
            }
        }
        return null;
    }
    /**
     * The project calendar's working time array - the working-time fallback for member
     * weekdays of a calendar that defines a `workWeek` but no `workingTime`.
     *
     * @returns {DayWorkingTimeModel[]} .
     * @private
     */
    private getProjectWorkingTime(): DayWorkingTimeModel[] {
        const projectContext: CalendarContext = this.parent.defaultCalendarContext;
        if (projectContext && projectContext.getCalendarModel()) {
            return projectContext.getCalendarModel().workingTime;
        }
        return null;
    }
    /**
     * Whether the given calendar defines a `workWeek` (a non-null, non-undefined value).
     * An empty array counts as a definition - the value is used as-is by the resolution.
     *
     * @param {TaskCalendarModel} calendar .
     * @returns {boolean} .
     * @private
     */
    private isWorkWeekDefined(calendar: TaskCalendarModel): boolean {
        return !!calendar && calendar.workWeek !== null && calendar.workWeek !== undefined;
    }
    /**
     * The nearest `workWeek` definition in the calendar chain (the selected calendar first,
     * then nearest-first ancestors). The project calendar short-circuits the walk and never
     * defines a work week of its own.
     *
     * @returns {DayOfWeek[]} The defined work week, or null when no chain entry defines one.
     * @private
     */
    private getDefinedWorkWeek(): DayOfWeek[] {
        if (this.isProjectCalendar) {
            return null;
        }
        for (let i: number = 0; i < this.calendarChain.length; i++) {
            const calendar: TaskCalendarModel = this.calendarChain[i as number] as TaskCalendarModel;
            if (this.isWorkWeekDefined(calendar)) {
                return calendar.workWeek;
            }
        }
        return null;
    }
    /**
     * The effective work week for this context: the nearest chain definition when it holds
     * at least one weekday, otherwise the project-wide `workWeek`, otherwise the default
     * Monday-to-Friday week. Resolved once per context and cached.
     *
     * @returns {DayOfWeek[]} The effective working weekdays.
     * @private
     */
    public getEffectiveWorkWeek(): DayOfWeek[] {
        if (this.effectiveWorkWeek) {
            return this.effectiveWorkWeek;
        }
        const defined: DayOfWeek[] = this.getDefinedWorkWeek();
        if (defined && defined.length > 0) {
            this.effectiveWorkWeek = defined;
            return this.effectiveWorkWeek;
        }
        const projectWorkWeek: string[] = this.parent.workWeek;
        if (projectWorkWeek && projectWorkWeek.length > 0) {
            this.effectiveWorkWeek = projectWorkWeek as DayOfWeek[];
            return this.effectiveWorkWeek;
        }
        this.effectiveWorkWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
        return this.effectiveWorkWeek;
    }
    /**
     * Whether the given weekday name is a member of the effective work week.
     * The comparison is case-insensitive.
     *
     * @param {string} dayOfWeek .
     * @returns {boolean} True when the weekday counts as a working day for this context.
     * @private
     */
    public isDayInEffectiveWorkWeek(dayOfWeek: string): boolean {
        const effective: DayOfWeek[] = this.getEffectiveWorkWeek();
        if (!effective || effective.length === 0) {
            return false;
        }
        const name: string = dayOfWeek ? dayOfWeek.toLowerCase() : '';
        for (let i: number = 0; i < effective.length; i++) {
            if (effective[i as number] && effective[i as number].toLowerCase() === name) {
                return true;
            }
        }
        return false;
    }
    /**
     * Whether the queried date's weekday is a member of the effective work week, i.e.
     * whether that date counts as a working day for this calendar.
     *
     * @param {Date} date .
     * @returns {boolean} True when the date's weekday is a working day.
     * @private
     */
    public isEffectiveWorkWeekDay(date: Date): boolean {
        return this.isDayInEffectiveWorkWeek(this.getWeekdayName(date));
    }
    /**
     * Resolves and caches the effective recurring schedule for one weekday:
     * nearest applicable weekday definition, else nearest applicable `workingTime`,
     * else null (the caller keeps the existing Project/Gantt fallback).
     * @param {string} dayOfWeek .
     * @returns {Object} .
     * @private
     */
    private getWeekdayRanges(dayOfWeek: string): {
        defined: boolean; startTime: number; endTime: number; seconds: number;
        workingRanges: IWorkingTimeRange[]; nonWorkingRanges: IWorkingTimeRange[];
    } {
        if (this.weekdayRangesCache.has(dayOfWeek)) {
            return this.weekdayRangesCache.get(dayOfWeek);
        }
        // Work-week membership gate: a weekday outside the effective work week is fully
        // non-working for this calendar, and no `weekWorkingTime` entry naming it contributes.
        if (!this.isDayInEffectiveWorkWeek(dayOfWeek)) {
            const nonMemberEntry: {
                defined: boolean; startTime: number; endTime: number; seconds: number;
                workingRanges: IWorkingTimeRange[]; nonWorkingRanges: IWorkingTimeRange[];
            } = {
                defined: true, startTime: null, endTime: null, seconds: 0,
                workingRanges: [],
                nonWorkingRanges: [{ from: 0, to: 86400, isWorking: false, interval: 86400 }]
            };
            this.weekdayRangesCache.set(dayOfWeek, nonMemberEntry);
            return nonMemberEntry;
        }
        let resolved: DayWorkingTimeModel[];
        let defined: boolean = false;
        // 1. The nearest applicable `weekWorkingTime` entry in the chain wins. An entry with
        //    an empty `timeRange` is "no local definition" - the chain continues to the next entry.
        const applicableWeekday: DayWorkingTimeModel[] = this.getApplicableWeekdayTime(dayOfWeek);
        if (applicableWeekday) {
            defined = true;
            resolved = applicableWeekday;
        } else {
            // 2. The nearest applicable `workingTime` in the chain.
            const workingTime: DayWorkingTimeModel[] = this.getEffectiveWorkingTime();
            if (workingTime && workingTime.length > 0) {
                defined = true;
                resolved = workingTime;
            } else if (this.getDefinedWorkWeek() !== null) {
                // 2b. No `workingTime` in the chain: a calendar that defines a `workWeek`
                // uses the project calendar's working time for its member weekdays.
                const projectWorkingTime: DayWorkingTimeModel[] = this.getProjectWorkingTime();
                if (projectWorkingTime && projectWorkingTime.length > 0) {
                    defined = true;
                    resolved = projectWorkingTime;
                }
            }
        }
        let entry: {
            defined: boolean; startTime: number; endTime: number; seconds: number;
            workingRanges: IWorkingTimeRange[]; nonWorkingRanges: IWorkingTimeRange[];
        };
        if (!defined) {
            entry = { defined: false, startTime: null, endTime: null, seconds: null, workingRanges: null, nonWorkingRanges: null };
        } else if (!resolved || resolved.length === 0) {
            // Explicit non-working weekday (`timeRange: []`).
            entry = {
                defined: true, startTime: null, endTime: null, seconds: 0,
                workingRanges: [],
                nonWorkingRanges: [{ from: 0, to: 86400, isWorking: false, interval: 86400 }]
            };
        } else {
            const workingRanges: IWorkingTimeRange[] = [];
            const nonWorkingRanges: IWorkingTimeRange[] = [];
            const nonWorkingHours: number[] = [];
            const refDate: Date = new Date('10/11/2018');
            const startTimeObj: { startTime: number; } = { startTime: 0 };
            const endTimeObj: { endTime: number; } = { endTime: 0 };
            let seconds: number = 0;
            for (let j: number = 0; j < resolved.length; j++) {
                seconds = seconds + this.parent.dateValidationModule['getWorkingTime'](
                    '', resolved[j as number], refDate, 0, j, nonWorkingHours, workingRanges, nonWorkingRanges,
                    startTimeObj, endTimeObj);
            }
            if (endTimeObj.endTime / 3600 !== 24) {
                nonWorkingRanges.push({
                    from: endTimeObj.endTime, to: 86400, isWorking: false, interval: 86400 - endTimeObj.endTime
                });
            }
            entry = {
                defined: true, startTime: startTimeObj.startTime, endTime: endTimeObj.endTime, seconds: seconds,
                workingRanges: workingRanges, nonWorkingRanges: nonWorkingRanges
            };
        }
        this.weekdayRangesCache.set(dayOfWeek, entry);
        return entry;
    }
    private getCalendarWeekdayTime(
        calendar: TaskCalendarModel, dayOfWeek: string): { defined: boolean; timeRange: DayWorkingTimeModel[] } {
        const weekWorkingTime: WeekWorkingTimeModel[] = calendar.weekWorkingTime;
        if (weekWorkingTime && weekWorkingTime.length > 0) {
            for (let i: number = 0; i < weekWorkingTime.length; i++) {
                if (weekWorkingTime[i as number].dayOfWeek === dayOfWeek) {
                    return { defined: true, timeRange: weekWorkingTime[i as number].timeRange };
                }
            }
        }
        return { defined: false, timeRange: null };
    }
    /**
     * Effective recurring start-time (seconds) for the queried date's weekday, or null
     * when the chain defines no applicable rule (existing fallback applies).
     * @param {Date} date .
     * @returns {number} .
     * @private
     */
    public getWeekdayStartTime(date: Date): number {
        if (!this.effectiveWeeklySchedule) {
            return null;
        }
        return this.getWeekdayRanges(this.getWeekdayName(date)).startTime;
    }
    public getWeekdayEndTime(date: Date): number {
        if (!this.effectiveWeeklySchedule) {
            return null;
        }
        return this.getWeekdayRanges(this.getWeekdayName(date)).endTime;
    }
    public getWeekdayWorkingRanges(date: Date): IWorkingTimeRange[] {
        if (!this.effectiveWeeklySchedule) {
            return null;
        }
        return this.getWeekdayRanges(this.getWeekdayName(date)).workingRanges;
    }
    public getWeekdayNonWorkingRanges(date: Date): IWorkingTimeRange[] {
        if (!this.effectiveWeeklySchedule) {
            return null;
        }
        return this.getWeekdayRanges(this.getWeekdayName(date)).nonWorkingRanges;
    }
    public getWeekdaySeconds(date: Date): number {
        if (!this.effectiveWeeklySchedule) {
            return null;
        }
        return this.getWeekdayRanges(this.getWeekdayName(date)).seconds;
    }
    /**
     * Day start-time applying the full precedence model: exception start time,
     * else effective recurring weekday start, else null (existing fallback).
     * @param {Date} date .
     * @returns {number} .
     * @private
     */
    public getDayStartTime(date: Date): number {
        if (this.exceptionsRanges.length > 0) {
            const overrideValue: CalendarExceptionResult = this.getExceptionForDate(date).data;
            if (overrideValue) {
                return overrideValue.startTime;
            }
        }
        return this.getWeekdayStartTime(date);
    }
    public getDayEndTime(date: Date): number {
        if (this.exceptionsRanges.length > 0) {
            const overrideValue: CalendarExceptionResult = this.getExceptionForDate(date).data;
            if (overrideValue) {
                return overrideValue.endTime;
            }
        }
        return this.getWeekdayEndTime(date);
    }
    /**
     * Checks if the provided date falls within any exception period.
     * @param {Date} date - The date to check.
     * @returns {boolean} True if the date is part of an exception, otherwise false.
     * @public
     */
    public getExceptionForDate(date: Date): { hasException: boolean; data: any } {
        this.ensureRecurrenceCoverage(date);
        const timestamp: number = new Date(date.getTime()).setHours(0, 0, 0, 0);
        const range: any = this.exceptionDateSet.get(timestamp);
        return {
            hasException: !!range,
            data: range || null
        };
    }
}
