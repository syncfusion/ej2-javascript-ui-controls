/**
 * To render holidays and weekends in Gantt
 */
import { Gantt } from '../base/gantt';
import { createElement, formatUnit, remove, SanitizeHtmlHelper } from '@syncfusion/ej2-base';
import * as cls from '../base/css-constants';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { HolidayModel } from '../models/holiday-model';
import { CalendarContext } from '../base/calendar-context';
import { TaskCalendarModel } from '../models/models';

export interface TaskNonWorkingRange {
    from: Date;
    to: Date;
    hasHoliday: boolean;
    kind: 'holiday' | 'weekend' | 'exception' | 'other';
    label?: string;
}

export class NonWorkingDay {
    private parent: Gantt;
    public nonworkingContainer: HTMLElement;
    private holidayContainer: HTMLElement;
    private weekendContainer: HTMLElement;
    private taskNonworkingContainer: HTMLElement;
    private weekendWidthUpdated: boolean = false;
    private skipTaskNonWorkingRefresh: boolean = false;

    constructor(gantt: Gantt) {
        this.parent = gantt;
        this.nonworkingContainer = null;
        this.holidayContainer = null;
        this.weekendContainer = null;
        this.taskNonworkingContainer = null;
    }
    /**
     * Method append nonworking container
     *
     * @returns {void} .
     */
    private createNonworkingContainer(): void {
        if (!this.parent.ganttChartModule.chartBodyContent.contains(this.nonworkingContainer)) {
            this.nonworkingContainer = createElement('div', {
                className: cls.nonworkingContainer
            });
            if (this.parent.enableTimelineVirtualization) {
                this.nonworkingContainer.style.height = '100%';
            }
            this.parent.ganttChartModule.chartBodyContent.insertBefore(
                this.nonworkingContainer, this.parent.ganttChartModule.chartBodyContent.firstChild);
        }
    }
    /**
     * calculation for holidays rendering.
     *
     * @returns {void} .
     * @private
     */
    public renderHolidays(): void {
        const holidays: HolidayModel[] = this.parent.calendarModule.holidays;
        const recurrenceDates: number[] = this.getRecurringHolidayDates();
        if (this.parent.highlightProjectNonWorkingTime && ((holidays && holidays.length > 0) ||
            (recurrenceDates && recurrenceDates.length > 0))) {
            this.createNonworkingContainer();
            if (!this.nonworkingContainer.contains(this.holidayContainer)) {
                this.holidayContainer = createElement('div', {
                    className: cls.holidayContainer
                });
                if (this.parent.enableTimelineVirtualization) {
                    this.holidayContainer.style.height = '100%';
                    this.holidayContainer.style.zIndex = '-1';
                }
                this.nonworkingContainer.appendChild(this.holidayContainer);
            }
            const holidayElements: NodeList = this.getHolidaysElement().childNodes;
            this.holidayContainer.innerHTML = '';
            holidayElements.forEach((element: Node) => {
                this.holidayContainer.appendChild(element.cloneNode(true));
            });
        } else if (this.holidayContainer && this.holidayContainer.parentNode) {
            remove(this.holidayContainer);
            if (this.nonworkingContainer && this.nonworkingContainer.childNodes.length === 0) {
                remove(this.nonworkingContainer);
            }
        }
    }
    /**
     * Method to return holidays as html string
     *
     * @returns {HTMLElement} .
     */
    private getRecurringHolidayDates(): number[] {
        const context: any = this.parent.defaultCalendarContext;
        const holidays: HolidayModel[] = this.parent.calendarModule.holidays;
        if (!context || !Array.isArray(context.defaultHolidays)) {
            return [];
        }
        // Only dates contributed by recurring records are painted by the
        // occurrence loop; dates covered by a source record's own from/to span
        // keep their original source-painted element (label, cssClass, width).
        const recurringRecords: HolidayModel[] = [];
        for (let i: number = 0; i < (holidays ? holidays.length : 0); i++) {
            const recurrence: any = (holidays[i as number] as any).recurrence;
            if (recurrence && recurrence.frequency) {
                recurringRecords.push(holidays[i as number]);
            }
        }
        if (recurringRecords.length === 0) {
            return [];
        }
        const sourceCovered: { [key: number]: boolean } = {};
        const markSpan: Function = (from: Date, to: Date): void => {
            const start: Date = new Date(from);
            start.setHours(0, 0, 0, 0);
            const end: Date = new Date(to);
            end.setHours(0, 0, 0, 0);
            for (let d: Date = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
                sourceCovered[new Date(d).setHours(0, 0, 0, 0)] = true;
            }
        };
        for (let i: number = 0; i < holidays.length; i++) {
            const from: Date = holidays[i as number].from ? new Date(holidays[i as number].from as any) : null;
            const to: Date = holidays[i as number].to ? new Date(holidays[i as number].to as any) : from;
            if (from && !isNaN(from.getTime()) && to && !isNaN(to.getTime())) {
                markSpan(from, to);
            }
        }
        const deduped: number[] = [];
        // Paint coverage is the union of the scheduling window and the
        // visible timeline range: recurring occurrences outside the visible
        // timeline have nothing to paint, and painting every materialized
        // occurrence (which on-demand coverage can extend far past the
        // timeline) would multiply per-element positioning work with the
        // coverage size. sortedDefaultHolidays is sorted, so the scan can
        // stop at the timeline end.
        const paintStart: number = this.parent.timelineModule && this.parent.timelineModule.timelineStartDate
            ? new Date(this.parent.timelineModule.timelineStartDate.getTime()).setHours(0, 0, 0, 0) : null;
        const paintEnd: number = this.parent.timelineModule && this.parent.timelineModule.timelineEndDate
            ? new Date(this.parent.timelineModule.timelineEndDate.getTime()).setHours(0, 0, 0, 0) : null;
        const materialized: number[] = context.sortedDefaultHolidays || context.defaultHolidays;
        for (let i: number = 0; i < materialized.length; i++) {
            const timestamp: number = materialized[i as number];
            if (paintEnd !== null && timestamp > paintEnd) {
                break;
            }
            if (paintStart !== null && timestamp < paintStart) {
                continue;
            }
            if (!sourceCovered[timestamp as number]) {
                deduped.push(timestamp);
            }
        }
        return deduped;
    }
    private getHolidaysElement(): HTMLElement {
        const recurringDates: number[] = this.getRecurringHolidayDates();
        const context: any = this.parent.defaultCalendarContext;
        let fromDate: Date;
        let toDate: Date;
        const container: HTMLElement = createElement('div');
        const height: number = this.parent.contentHeight;
        let toolbarHeight: number = 0;
        const holidays: HolidayModel[] = this.parent.calendarModule.holidays;
        if (!isNullOrUndefined(this.parent.toolbarModule) && !isNullOrUndefined(this.parent.toolbarModule.element)) {
            toolbarHeight = this.parent.toolbarModule.element.offsetHeight;
        }
        const viewportHeight: number =
        this.parent.ganttHeight - toolbarHeight - this.parent.ganttChartModule.chartTimelineContainer.offsetHeight;
        for (let i: number = 0; i < recurringDates.length; i++) {
            fromDate = new Date(recurringDates[i as number]);
            fromDate.setHours(0, 0, 0, 0);
            const width: number = this.parent.perDayWidth;
            const left: number = this.parent.dataOperation.getTaskLeft(fromDate, false, this.parent.defaultCalendarContext, true);
            const align: string = this.parent.enableRtl ? `right:${left}px;` : `left:${left}px;`;
            const holidayDiv: HTMLElement = createElement('div', {
                className: cls.holidayElement, styles: `${align} width:${width}px; height:100%;`
            });
            const spanTop: number = (viewportHeight < height) ? viewportHeight / 2 : height / 2;
            const spanElement: HTMLElement = createElement('span', {
                className: cls.holidayLabel, styles: `top:${spanTop}px;left:${(width / 2)}px;`
            });
            const meta: { label: string; cssClass: string } = context && context.expandedHolidayMeta
                ? context.expandedHolidayMeta[recurringDates[i as number]] : null;
            const property: string = this.parent.disableHtmlEncode ? 'textContent' : 'innerHTML';
            spanElement[property as string] = meta && meta.label ? meta.label : '';
            if (this.parent.enableHtmlSanitizer && typeof (spanElement[property as string]) === 'string') {
                spanElement[property as string] = SanitizeHtmlHelper.sanitize(spanElement[property as string]);
            }
            holidayDiv.appendChild(spanElement);
            if (meta && meta.cssClass) {
                holidayDiv.classList.add(meta.cssClass);
            }
            container.appendChild(holidayDiv);
        }
        for (let i: number = 0; i < holidays.length; i++) {
            if (holidays[i as number].from &&
                holidays[i as number].to) {
                fromDate = this.parent.dateValidationModule.getDateFromFormat(
                    holidays[i as number].from
                );
                toDate = this.parent.dateValidationModule.getDateFromFormat(
                    holidays[i as number].to
                );
                toDate.setDate(toDate.getDate() + 1);
                fromDate.setHours(0, 0, 0, 0);
                toDate.setHours(0, 0, 0, 0);
            } else if (holidays[i as number].from) {
                fromDate = this.parent.dateValidationModule.getDateFromFormat(
                    holidays[i as number].from
                );
                fromDate.setHours(0, 0, 0, 0);
            } else if (holidays[i as number].to) {
                fromDate = this.parent.dateValidationModule.getDateFromFormat(
                    holidays[i as number].to
                );
                fromDate.setHours(0, 0, 0, 0);
            }
            const width: number = (
                holidays[i as number].from &&
                holidays[i as number].to
            )
                ? this.parent.dataOperation.getTaskWidth(fromDate, toDate)
                : this.parent.perDayWidth;
            const left: number = this.parent.dataOperation.getTaskLeft(fromDate, false, this.parent.defaultCalendarContext, true);
            const align: string = this.parent.enableRtl ? `right:${left}px;` : `left:${left}px;`;
            const holidayDiv: HTMLElement = createElement('div', {
                className: cls.holidayElement, styles: `${align} width:${width}px; height:100%;`
            });
            const spanTop: number = (viewportHeight < height) ? viewportHeight / 2 : height / 2;
            const spanElement: HTMLElement = createElement('span', {
                className: cls.holidayLabel, styles: `top:${spanTop}px;left:${(width / 2)}px;`
            });
            const property: string = this.parent.disableHtmlEncode ? 'textContent' : 'innerHTML';
            spanElement[property as string] = holidays[i as number].label ? holidays[i as number].label : '';
            if (this.parent.enableHtmlSanitizer && typeof (spanElement[property as string]) === 'string') {
                spanElement[property as string] = SanitizeHtmlHelper.sanitize(spanElement[property as string]);
            }
            holidayDiv.appendChild(spanElement);
            if (holidays[i as number].cssClass) {
                holidayDiv.classList.add(holidays[i as number].cssClass);
            }
            container.appendChild(holidayDiv);
        }
        return container;
    }
    /**
     * @returns {void} .
     * @private
     */
    public renderWeekends(): void {
        if (this.parent.highlightProjectNonWorkingTime && this.parent.highlightWeekends && this.parent.timelineSettings.showWeekend) {
            this.createNonworkingContainer();
            if (!this.nonworkingContainer.contains(this.weekendContainer)) {
                this.weekendContainer = createElement('div', {
                    className: cls.weekendContainer
                });
                if (this.parent.enableTimelineVirtualization) {
                    this.weekendContainer.style.height = '100%';
                    this.weekendContainer.style.zIndex = '-1';
                }
                this.nonworkingContainer.appendChild(this.weekendContainer);
            }
            const weekendElements: NodeList = this.getWeekendElements().childNodes;
            this.weekendContainer.innerHTML = '';
            weekendElements.forEach((element: Node) => {
                this.weekendContainer.appendChild(element.cloneNode(true));
            });
        } else if (this.weekendContainer) {
            remove(this.weekendContainer);
            this.weekendContainer = null;
            if (this.nonworkingContainer && this.nonworkingContainer.childNodes.length === 0) {
                remove(this.nonworkingContainer);
                this.nonworkingContainer = null;
            }
        }
    }
    /**
     * Method to get weekend html string
     *
     * @returns {HTMLElement} .
     */
    private getWeekendElements(): HTMLElement {
        const container: HTMLElement = createElement('div');
        const leftValueForStartDate: number = (this.parent.enableTimelineVirtualization &&
            this.parent.ganttChartModule.scrollObject.element.scrollLeft !== 0)
            ? this.parent.ganttChartModule.scrollObject.getTimelineLeft() : null;
        const startDate: Date = (this.parent.enableTimelineVirtualization && !isNullOrUndefined(leftValueForStartDate))
            ? new Date((this.parent.timelineModule['dateByLeftValue'](leftValueForStartDate)).getTime()) :
            new Date(this.parent.timelineModule.timelineStartDate.getTime());
        const endDate: Date = this.parent.enableTimelineVirtualization ? new Date((this.parent.timelineModule.weekendEndDate).getTime()) :
            new Date(this.parent.timelineModule.timelineEndDate.getTime());
        const nonWorkingIndex: number[] = this.parent.nonWorkingDayIndex;
        let isFirstCell: boolean = true;
        let isFirstExecution: boolean = true;
        this.weekendWidthUpdated = false;
        const hasDST: boolean = this.parent.dataOperation.hasDSTTransition(startDate.getFullYear());
        do {
            if (nonWorkingIndex.indexOf(startDate.getDay()) !== -1) {
                const left: number = this.parent.dataOperation.getTaskLeft(startDate, false, this.parent.defaultCalendarContext, true);
                let width: number = this.parent.perDayWidth;
                if (isFirstCell) {
                    const start: Date = new Date(startDate.getTime());
                    const tempEnd: Date = new Date(start.getTime());
                    tempEnd.setDate(tempEnd.getDate() + 1);
                    tempEnd.setHours(0, 0, 0, 0);
                    width = this.parent.dataOperation.getTaskWidth(start, tempEnd);
                    isFirstCell = false;
                }
                if (!hasDST) {
                    const sDate: Date = new Date(startDate);
                    const dubDate: Date = new Date(startDate);
                    sDate.setDate(sDate.getDate() + 1);
                    const sDateOffset: number = sDate.getTimezoneOffset();
                    const dubDateOffset: number = dubDate.getTimezoneOffset();
                    if (!isFirstExecution) {
                        const isHourTimeline: boolean =
                            (this.parent.timelineModule.bottomTier === 'Hour' &&
                                this.parent.timelineModule.customTimelineSettings.bottomTier.count === 1) ||
                            (this.parent.timelineModule.bottomTier === 'Minutes' &&
                                this.parent.timelineModule.customTimelineSettings.bottomTier.count === 60) ||
                            (this.parent.timelineModule.topTier === 'Hour' &&
                                this.parent.timelineModule.customTimelineSettings.topTier.count === 1 &&
                                this.parent.timelineModule.bottomTier === 'Minutes' &&
                                (this.parent.timelineModule.customTimelineSettings.bottomTier.count === 30 ||
                                    this.parent.timelineModule.customTimelineSettings.bottomTier.count === 15));
                        if (!this.weekendWidthUpdated) {
                            if (isHourTimeline && sDateOffset < dubDateOffset) {
                                width = width - (this.parent.perDayWidth / 24);
                                this.weekendWidthUpdated = true;
                            }
                        }
                    } else {
                        isFirstExecution = false;
                    }
                }
                const align: string = this.parent.enableRtl ? `right:${left}px;` : `left:${left}px;`;
                const weekendDiv: HTMLElement = createElement('div', {
                    className: cls.weekend, styles: `${align} width:${width}px;height:100%;`
                });
                container.appendChild(weekendDiv);
            }
            startDate.setDate(startDate.getDate() + 1);
            startDate.setHours(0, 0, 0, 0);
        } while (startDate < endDate);
        return container;
    }

    public renderTaskNonWorkingTime(): void {
        if (!this.parent.highlightTaskNonWorkingTime || !this.parent.taskFields.calendarId) {
            if (this.taskNonworkingContainer) {
                remove(this.taskNonworkingContainer);
                this.taskNonworkingContainer = null;
                if (this.nonworkingContainer && this.nonworkingContainer.childNodes.length === 0) {
                    remove(this.nonworkingContainer);
                    this.nonworkingContainer = null;
                }
            }
            return;
        }
        const taskNonWorkingElements: NodeList = this.getTaskNonWorkingElements().childNodes;
        if (taskNonWorkingElements.length === 0) {
            if (this.taskNonworkingContainer) {
                remove(this.taskNonworkingContainer);
                this.taskNonworkingContainer = null;
            }
            if (this.nonworkingContainer && this.nonworkingContainer.childNodes.length === 0) {
                remove(this.nonworkingContainer);
                this.nonworkingContainer = null;
            }
            return;
        }
        this.createNonworkingContainer();
        if (!this.nonworkingContainer.contains(this.taskNonworkingContainer)) {
            this.taskNonworkingContainer = createElement('div', {
                className: cls.taskNonworkingContainer
            });
            this.taskNonworkingContainer.style.position = 'absolute';
            if (this.parent.enableTimelineVirtualization) {
                this.taskNonworkingContainer.style.height = '100%';
                this.taskNonworkingContainer.style.zIndex = '-1';
            }
            this.nonworkingContainer.appendChild(this.taskNonworkingContainer);
        }
        this.taskNonworkingContainer.innerHTML = '';
        taskNonWorkingElements.forEach((element: Node) => {
            this.taskNonworkingContainer.appendChild(element.cloneNode(true));
        });
    }

    private getTaskNonWorkingElements(): HTMLElement {
        const container: HTMLElement = createElement('div');
        const records: any[] = this.parent.expandedRecords;
        let startTop: number = 0;
        if (this.parent.enableVirtualization &&
            this.parent.virtualScrollModule &&
            this.parent.ganttChartModule.chartBodyContent.parentElement.querySelector('.e-virtualtable')) {

            const top: number = this.parent.virtualScrollModule.getTopPosition();
            startTop = isNaN(top) ? 0 : top;
        }
        const leftValueForStartDate: number = (this.parent.enableTimelineVirtualization &&
            this.parent.ganttChartModule.scrollObject.element.scrollLeft !== 0)
            ? this.parent.ganttChartModule.scrollObject.getTimelineLeft() : null;
        const startDate: Date = (this.parent.enableTimelineVirtualization && !isNullOrUndefined(leftValueForStartDate))
            ? new Date((this.parent.timelineModule['dateByLeftValue'](leftValueForStartDate)).getTime()) :
            new Date(this.parent.timelineModule.timelineStartDate.getTime());
        const endDate: Date = this.parent.enableTimelineVirtualization ? new Date(this.parent.timelineModule.weekendEndDate.getTime()) :
            new Date(this.parent.timelineModule.timelineEndDate.getTime());
        const rowHeight: number = this.parent.rowHeight;
        for (let i: number = 0; i < records.length; i++) {
            const data: any = records[i as number];
            if (!data || !data.ganttProperties || !data.ganttProperties.calendarId) {
                continue;
            }
            const taskCalendar: TaskCalendarModel =
            this.parent.calendarModule.getTaskCalendarById(data.ganttProperties.calendarId as string);
            if (!taskCalendar) {
                continue;
            }
            const context: CalendarContext = new CalendarContext(this.parent, taskCalendar);
            const mergedRanges: TaskNonWorkingRange[] =
            this.getMergedTaskNonWorkingRanges(startDate, endDate, context);
            if (mergedRanges.length === 0) {
                continue;
            }
            const top: number = startTop + (i * rowHeight);
            for (let j: number = 0; j < mergedRanges.length; j++) {
                const range: TaskNonWorkingRange = mergedRanges[j as number];
                const left: number = this.parent.dataOperation.getTaskLeft(range.from, false, context, true);
                const width: number = this.parent.dataOperation.getTaskLeft(range.to, false, context, true) -
                    this.parent.dataOperation.getTaskLeft(range.from, false, context, true);
                if (width <= 0) {
                    continue;
                }
                const align: string = this.parent.enableRtl ? `right:${left}px;` : `left:${left}px;`;
                const classes: string = range.hasHoliday ? cls.holidayElement : cls.weekend;
                const intervalDiv: HTMLElement = createElement('div', {
                    className: `${classes} ${cls.taskCalendar}`,
                    styles: `${align} top:${top}px; width:${width}px; height:${rowHeight}px;
                    display:flex; justify-content:center; align-items:center; text-align:center; overflow:hidden;`
                });
                // const spanElement: HTMLElement = createElement('span', {
                //     className: 'e-task-nonworking-label',
                //     styles: `position:absolute; top:50%; left:50%;
                //     transform:translate(-50%, -50%); text-align:center; white-space:normal; overflow-wrap:anywhere; word-break:break-word;`
                // });
                let label: string = '';
                if (range.kind === 'holiday') {
                    label = range.label ? range.label : '';
                }
                intervalDiv.innerHTML = label;
                // intervalDiv.appendChild(spanElement);
                container.appendChild(intervalDiv);
            }
        }
        return container;
    }

    private getMergedTaskNonWorkingRanges(startDate: Date, endDate: Date, context: CalendarContext):
    TaskNonWorkingRange[] {
        const ranges: TaskNonWorkingRange[] = [];
        const cursor: Date = new Date(startDate.getTime());
        cursor.setHours(0, 0, 0, 0);
        const isSubDayTimeline: boolean = this.parent.timelineModule.bottomTier === 'Hour' ||
            this.parent.timelineModule.bottomTier === 'Minutes';
        while (cursor < endDate) {
            const dayStart: Date = new Date(cursor.getTime());
            const dayEnd: Date = new Date(cursor.getTime());
            dayEnd.setDate(dayEnd.getDate() + 1);
            const dayTimeStamp: number = dayStart.getTime();
            const isHoliday: boolean = context.defaultHolidays.indexOf(dayTimeStamp) !== -1;
            if (isHoliday) {
                ranges.push({
                    from: new Date(dayStart.getTime()),
                    to: new Date(dayEnd.getTime()),
                    hasHoliday: true,
                    kind: 'holiday',
                    label: this.getTaskHolidayLabel(dayStart, context)
                });
            }
            const exceptionInfo: { hasException: boolean; data: any } = context.getExceptionForDate(dayStart);
            let nonWorkingRanges: any[] = null;
            if (exceptionInfo.hasException && exceptionInfo.data && exceptionInfo.data.nonWorkingRange) {
                nonWorkingRanges = exceptionInfo.data.nonWorkingRange;
            } else if (context.hasEffectiveWeeklySchedule()) {
                nonWorkingRanges = context.getWeekdayNonWorkingRanges(dayStart);
            } else {
                nonWorkingRanges = this.parent.nonWorkingTimeRanges;
            }
            if (nonWorkingRanges && nonWorkingRanges.length > 0) {
                for (let i: number = 0; i < nonWorkingRanges.length; i++) {
                    const currentRange: any = nonWorkingRanges[i as number];
                    if (!isSubDayTimeline && !(currentRange.from === 0 && currentRange.to === 86400)) {
                        continue;
                    }
                    if (currentRange.isWorking) {
                        continue;
                    }
                    const fromOffset: number = currentRange.from * 1000;
                    const toOffset: number = currentRange.to * 1000;
                    if (toOffset <= fromOffset) {
                        continue;
                    }
                    const fromDate: Date = new Date(dayStart.getTime() + fromOffset);
                    const toDate: Date = new Date(dayStart.getTime() + toOffset);
                    if (toDate > startDate && fromDate < endDate) {
                        const normalizedFrom: Date = fromDate < startDate ? new Date(startDate.getTime()) : fromDate;
                        const normalizedTo: Date = toDate > endDate ? new Date(endDate.getTime()) : toDate;
                        const isFullDay: boolean = currentRange.from === 0 && currentRange.to === 86400;
                        ranges.push({
                            from: normalizedFrom,
                            to: normalizedTo,
                            hasHoliday: isHoliday,
                            kind: isHoliday ? 'holiday' : exceptionInfo.hasException ? 'exception' :
                                isFullDay ? 'weekend' : 'other',
                            label: isHoliday ? this.getTaskHolidayLabel(dayStart, context) : ''
                        });
                    }
                }
            }
            cursor.setDate(cursor.getDate() + 1);
        }
        ranges.sort((a: TaskNonWorkingRange, b: TaskNonWorkingRange) => {
            if (a.kind !== b.kind) {
                return a.kind < b.kind ? -1 : 1;
            }
            return a.from.getTime() - b.from.getTime();
        });
        const mergedRanges: TaskNonWorkingRange[] = [];
        for (let i: number = 0; i < ranges.length; i++) {
            const currentRange: TaskNonWorkingRange = ranges[i as number];
            const previousRange: TaskNonWorkingRange = mergedRanges.length > 0 ?
                mergedRanges[mergedRanges.length - 1] : null;
            const canMerge: boolean = previousRange && previousRange.kind === currentRange.kind && (currentRange.kind === 'holiday' || currentRange.kind === 'weekend') &&
            currentRange.from.getTime() <= previousRange.to.getTime() && ( currentRange.kind !== 'holiday' || previousRange.label === currentRange.label );
            if (!canMerge) {
                mergedRanges.push({
                    from: currentRange.from,
                    to: currentRange.to,
                    hasHoliday: currentRange.hasHoliday,
                    kind: currentRange.kind,
                    label: currentRange.label
                });
                continue;
            }
            if (currentRange.to > previousRange.to) {
                previousRange.to = currentRange.to;
            }
            previousRange.hasHoliday = previousRange.hasHoliday || currentRange.hasHoliday;
        }
        mergedRanges.sort((a: TaskNonWorkingRange, b: TaskNonWorkingRange) => {
            return a.from.getTime() - b.from.getTime();
        });
        return mergedRanges;
    }
    private getTaskHolidayLabel(date: Date, context: CalendarContext): string {
        const calendars: TaskCalendarModel[] = this.parent.calendarModule.getParentChain(
            context.getCalendarModel() as TaskCalendarModel);
        for (let i: number = 0; i < calendars.length; i++) {
            const holidays: HolidayModel[] = calendars[i as number].holidays || [];
            for (let j: number = 0; j < holidays.length; j++) {
                const holiday: HolidayModel = holidays[j as number];
                const from: Date = this.parent.dateValidationModule.getDateFromFormat(holiday.from || holiday.to);
                const to: Date = this.parent.dateValidationModule.getDateFromFormat(holiday.to || holiday.from);
                from.setHours(0, 0, 0, 0);
                to.setHours(0, 0, 0, 0);
                if (date >= from && date <= to) {
                    return holiday.label || '';
                }
            }
        }
        return '';
    }
    private updateHolidayLabelHeight(): void {
        const height: number = this.parent.getContentHeight();
        const gantttable: HTMLElement = document.getElementById(this.parent.element.id);
        let toolbarHeight: number = 0;
        if (!isNullOrUndefined(this.parent.toolbarModule) && !isNullOrUndefined(this.parent.toolbarModule.element)) {
            toolbarHeight = this.parent.toolbarModule.element.offsetHeight;
        }
        const viewportHeight: number = (this.parent.height === 'auto') ? gantttable.offsetHeight - toolbarHeight - this.parent.ganttChartModule.chartTimelineContainer.offsetHeight :
            this.parent.ganttHeight - toolbarHeight - this.parent.ganttChartModule.chartTimelineContainer.offsetHeight;
        const top: number = (viewportHeight < height) ? viewportHeight / 2 : height / 2;
        const labels: NodeList = this.holidayContainer.querySelectorAll('.' + cls.holidayLabel);
        for (let i: number = 0; i < labels.length; i++) {
            (labels[i as number] as HTMLElement).style.top = formatUnit(top);
        }
    }
    /**
     * Method to update height for all internal containers
     *
     * @returns {void} .
     * @private
     */
    public updateContainerHeight(): void {
        const height: number = this.parent.getContentHeight();
        if (this.holidayContainer) {
            this.holidayContainer.style.height = formatUnit(height);
            this.updateHolidayLabelHeight();
        }
        if (this.weekendContainer) {
            this.weekendContainer.style.height = formatUnit(height);
        }
        if (this.taskNonworkingContainer) {
            this.taskNonworkingContainer.style.height = formatUnit(height);
        }
    }
    /**
     * Method to remove containers of holiday and weekend
     *
     * @returns {void} .
     */
    public removeContainers(): void {
        if (this.holidayContainer) {
            remove(this.holidayContainer);
        }
        if (this.weekendContainer) {
            remove(this.weekendContainer);
            this.weekendContainer = null;
        }
        if (this.taskNonworkingContainer) {
            remove(this.taskNonworkingContainer);
            this.taskNonworkingContainer = null;
        }
        if (this.nonworkingContainer) {
            remove(this.nonworkingContainer);
            this.nonworkingContainer = null;
        }
    }
}
