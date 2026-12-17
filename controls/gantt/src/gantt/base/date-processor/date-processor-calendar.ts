import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { Gantt } from '../gantt';
import { IGanttData, IWorkingTimeRange } from '../interface';
import { HolidayModel, DayWorkingTimeModel } from '../../models/models';
import { WeekWorkingTimeModel } from '../../models/week-working-time-model';
import { CalendarContext } from '../calendar-context';
import { DateProcessorTimezone } from './date-processor-timezone';

/**
 * Calendar / working-time / holiday logic. Extends DateProcessorTimezone (depends only on
 * timezone-cluster methods - verified by call-graph analysis). Moved verbatim from
 * `date-processor.ts`.
 */
export class DateProcessorCalendar extends DateProcessorTimezone {
    /**
     * Collects distinct calendar contexts from the child records of a parent task, traversing nested parent records recursively.
     *
     * @param {IGanttData} ganttData - The parent record whose children are scanned.
     * @param {CalendarContext[]} contexts - Accumulator for the distinct contexts (pass an empty array).
     * @returns {CalendarContext[]} - The distinct child calendar contexts.
     */
    protected collectChildCalendarContexts(ganttData: IGanttData, contexts: CalendarContext[]): CalendarContext[] {
        const childRecords: IGanttData[] = ganttData.childRecords;
        if (isNullOrUndefined(childRecords)) {
            return contexts;
        }
        for (let i: number = 0; i < childRecords.length; i++) {
            const child: IGanttData = childRecords[i as number];
            const childContext: CalendarContext = child.ganttProperties ? child.ganttProperties.calendarContext : null;
            if (!isNullOrUndefined(childContext) && contexts.indexOf(childContext) === -1) {
                contexts.push(childContext);
            }
            if (child.hasChildRecords && !isNullOrUndefined(child.childRecords) && child.childRecords.length > 0) {
                this.collectChildCalendarContexts(child, contexts);
            }
        }
        return contexts;
    }

    private calculateNonWorkingTime(
        sDate: Date,
        eDate: Date,
        calendarContext: CalendarContext,
        isAutoSchedule: boolean,
        isBaseline: boolean,
        ignoreAutoSchedule: boolean
    ): number {
        let totalNonWorkSeconds: number = 0;
        let current: Date = new Date(sDate);
        while (current < eDate) {
            const dayStart: Date = new Date(current);
            dayStart.setHours(0, 0, 0, 0);
            const dayEnd: Date = new Date(dayStart);
            dayEnd.setDate(dayEnd.getDate() + 1);
            const isEndDateOnDay: boolean = eDate.getFullYear() === dayStart.getFullYear() &&
                eDate.getMonth() === dayStart.getMonth() && eDate.getDate() === dayStart.getDate();
            const startMark: number = this.getSecondsInDecimal(current);
            const endMark: number = isEndDateOnDay ? this.getSecondsInDecimal(eDate) : 86400;
            const daySeconds: number = Math.max(0, endMark - startMark);
            const considerWeekend: boolean = this.parent.includeWeekend;
            const isNonWorkingDay: boolean = this.isOnHolidayOrWeekEnd(dayStart, considerWeekend, calendarContext);
            if (isNonWorkingDay && isAutoSchedule && !isBaseline && !ignoreAutoSchedule) {
                totalNonWorkSeconds += daySeconds;
            } else {
                // Get working ranges (normal or exception)
                const exception: {
                    hasException: boolean;
                    data: any;
                } = calendarContext.getExceptionForDate(dayStart);
                let workingRanges: IWorkingTimeRange[];
                if (exception.hasException) {
                    workingRanges = exception.data.nonWorkingRange;
                } else {
                    workingRanges = this.parent['getNonWorkingRangeForContext'](dayStart, calendarContext);
                    if (!workingRanges) {
                        if (this.parent.weekWorkingTime.length > 0) {
                            workingRanges = this.parent['getNonWorkingRange'](dayStart);
                        } else {
                            workingRanges = this.parent.nonWorkingTimeRanges;
                        }
                    }
                }
                // Calculate working seconds inside the measured window
                let workingSeconds: number = 0;
                for (const range of workingRanges) {
                    const overlapStart: number = Math.max(startMark, range.from);
                    const overlapEnd: number = Math.min(endMark, range.to);
                    if (overlapEnd > overlapStart && range.isWorking) {
                        workingSeconds += (overlapEnd - overlapStart);
                    }
                }
                totalNonWorkSeconds += (daySeconds - workingSeconds);
            }
            current = dayEnd;
        }
        return totalNonWorkSeconds;
    }

    /**
     *
     * @param {Date} sDate Method to get total nonworking time between two date values
     * @param {Date} eDate .
     * @param {boolean} isAutoSchedule .
     * @param {CalendarContext} calendarContext .
     * @param {boolean} isBaseline - Indicates whether the calculation is specific to baseline dates.
     * @param {boolean} ignoreAutoSchedule - Indicates whether to consider the autoschedule or not.
     * @returns {number} .
     */
    protected getNonworkingTime(
        sDate: Date,
        eDate: Date,
        isAutoSchedule: boolean,
        calendarContext: CalendarContext,
        isBaseline?: boolean, ignoreAutoSchedule?: boolean
    ): number {
        return this.calculateNonWorkingTime(sDate, eDate, calendarContext, isAutoSchedule, isBaseline, ignoreAutoSchedule);
    }

    protected nonWorkingSeconds(
        sDate: Date,
        eDate: Date,
        isAutoSchedule: boolean,
        workDays: number,
        calendarContext: CalendarContext,
        fromDuration?: boolean,
        ignoreAutoSchedule?: boolean
    ): number {
        const newStartDate: Date = sDate.getTime() > eDate.getTime() ? new Date(eDate.getTime()) : new Date(sDate.getTime());
        const newEndDate: Date = sDate.getTime() > eDate.getTime() ? new Date(sDate.getTime()) : new Date(eDate.getTime());
        let timeDiff: number = 0;
        let count: number = 0;
        if (fromDuration) {
            const dayStartTime: number = this.parent['getCurrentDayStartTime'](newStartDate, calendarContext);
            const dayEndTime: number = this.parent['getCurrentDayEndTime'](newStartDate, calendarContext);
            if (!(newStartDate.getHours() < dayEndTime / 3600 && newStartDate.getHours() >= dayStartTime / 3600)) {
                newStartDate.setDate(newStartDate.getDate() + 1);
            }
        }
        else {
            newStartDate.setDate(newStartDate.getDate() + 1);
            newStartDate.setHours(0, 0, 0, 0);
            newEndDate.setHours(0, 0, 0, 0);
        }
        if (workDays > 0 || isNullOrUndefined(workDays)) {
            while ((fromDuration && newStartDate.getTime() <= newEndDate.getTime())
            || (!fromDuration && newStartDate.getTime() < newEndDate.getTime())) {
                if (isAutoSchedule && !ignoreAutoSchedule) {
                    if (this.isOnHolidayOrWeekEnd(newStartDate, true, calendarContext)) {
                        do {
                            newStartDate.setDate(newStartDate.getDate() + 1);
                        }
                        while (this.isOnHolidayOrWeekEnd(newStartDate, true, calendarContext));
                    }
                    if ((!this.parent.includeWeekend)) {
                        this.getNextWorkingDay(newStartDate, calendarContext);
                    }
                }
                if (newStartDate.getTime() <= newEndDate.getTime()) {
                    count++;
                    const currentDaySeconds: number = this.parent['getSecondsPerDayForContext'](newStartDate, calendarContext);
                    if (fromDuration) {
                        timeDiff += currentDaySeconds;
                    } else {
                        timeDiff += 86400 - currentDaySeconds;
                    }
                    newStartDate.setDate(newStartDate.getDate() + 1);
                    if (isAutoSchedule && !ignoreAutoSchedule) {
                        if (this.isOnHolidayOrWeekEnd(newStartDate, true, calendarContext)) {
                            do {
                                newStartDate.setDate(newStartDate.getDate() + 1);
                            }
                            while (this.isOnHolidayOrWeekEnd(newStartDate, true, calendarContext));
                        }
                        if ((!this.parent.includeWeekend)) {
                            this.getNextWorkingDay(newStartDate, calendarContext);
                        }
                    }
                }
            }
        }
        else {
            return 0;
        }
        if (fromDuration) {
            if (timeDiff > 0) {
                timeDiff = timeDiff / count;
            }
            else {
                timeDiff = this.parent.secondsPerDay;
            }
        }
        return timeDiff;
    }

    private getWorkingTime(day: string, currentRange: DayWorkingTimeModel, startDate: Date, totalSeconds: number,
                           count: number, nonWorkingHours: number[], workingTimeRanges: IWorkingTimeRange[],
                           nonWorkingTimeRanges: IWorkingTimeRange[], startTimeObj?: object, endTimeObj?: object): number {
        if (!isNullOrUndefined(currentRange.from) && !isNullOrUndefined(currentRange.to)) {
            startDate.setHours(0, 0, 0, 0);
            const tempDate: Date = new Date(startDate.getTime());
            startDate.setTime(startDate.getTime() + (currentRange.from * 3600000));
            const startHour: Date = new Date(startDate.getTime());
            if (currentRange.to === 24) {
                const currentRangeTo: number = 24 * 60 * 60 * 1000;
                tempDate.setTime(tempDate.getTime() + (currentRangeTo));
            }
            else {
                tempDate.setTime(tempDate.getTime() + (currentRange.to * 3600000));
            }
            const endHour: Date = new Date(tempDate.getTime());
            const timeDiff: number = endHour.getTime() - startHour.getTime();
            const sdSeconds: number = this.getSecondsInDecimal(startHour);
            let edSeconds: number = this.getSecondsInDecimal(endHour);
            if (edSeconds === 0) {
                edSeconds = 86400;
            }
            totalSeconds += timeDiff / 1000;
            if (count === 0) {
                if (startTimeObj) {
                    startTimeObj['startTime'] = sdSeconds;
                } else {
                    this.parent.defaultStartTime = sdSeconds;
                }
                if (this.parent.weekWorkingTime.length > 0) {
                    this.assignStartTime(day, sdSeconds);
                }
            }
            if (count === this[day.toLowerCase() + 'TimeRangeLength'] - 1 || day === '') {
                if (endTimeObj) {
                    endTimeObj['endTime'] = edSeconds;
                } else {
                    this.parent.defaultEndTime = edSeconds;
                }
                if (this.parent.weekWorkingTime.length > 0) {
                    this.assignEndTime(day, edSeconds);
                }
            }
            if (count > 0) {
                if (day === '') {
                    nonWorkingHours.push(nonWorkingHours[nonWorkingHours.length - 1] +
                        sdSeconds - workingTimeRanges[count - 1].to);
                    if (workingTimeRanges[count - 1].to < sdSeconds) {
                        nonWorkingTimeRanges.push({
                            from: workingTimeRanges[count - 1].to, to: sdSeconds, isWorking: false,
                            interval: (sdSeconds - workingTimeRanges[count - 1].to)
                        });
                    }
                }
                else {
                    this.parent[day.toLowerCase() + 'NonWorkingHours'].push(this.parent[day.toLowerCase() + 'NonWorkingHours'][this.parent[day.toLowerCase() + 'NonWorkingHours'].length - 1] +
                        sdSeconds - this.parent[day.toLowerCase() + 'NonWorkingTimeRanges'][count - 1].to);
                    if (this.parent[day.toLowerCase() + 'WorkingTimeRanges'][count - 1].to < sdSeconds) {
                        this.parent[day.toLowerCase() + 'NonWorkingTimeRanges'].push({
                            from: this.parent[day.toLowerCase() + 'WorkingTimeRanges'][count - 1].to, to: sdSeconds, isWorking: false,
                            interval: (sdSeconds - this.parent[day.toLowerCase() + 'WorkingTimeRanges'][count - 1].to)
                        });
                    }
                }
            } else {
                if (day === '') {
                    nonWorkingHours.push(0);
                    nonWorkingTimeRanges.push({ from: 0, to: sdSeconds, isWorking: false, interval: sdSeconds });
                }
                else {
                    this.parent[day.toLowerCase() + 'NonWorkingHours'].push(0);
                    this.parent[day.toLowerCase() + 'NonWorkingTimeRanges'].push({ from: 0, to: sdSeconds, isWorking: false, interval: sdSeconds });
                }
            }
            if (day === '') {
                workingTimeRanges.push({ from: sdSeconds, to: edSeconds });
                nonWorkingTimeRanges.push({
                    from: sdSeconds, to: edSeconds, isWorking: true, interval: (edSeconds - sdSeconds)
                });
            }
            else {
                this.parent[day.toLowerCase() + 'WorkingTimeRanges'].push({ from: sdSeconds, to: edSeconds });
                this.parent[day.toLowerCase() + 'NonWorkingTimeRanges'].push({
                    from: sdSeconds, to: edSeconds, isWorking: true, interval: (edSeconds - sdSeconds)
                });
            }
        }
        return totalSeconds;
    }

    private assignStartTime(day: string, sdSeconds: number): void {
        switch (day) {
        case 'Monday':
            this.parent.mondayDefaultStartTime = sdSeconds;
            break;
        case 'Tuesday':
            this.parent.tuesdayDefaultStartTime = sdSeconds;
            break;
        case 'Wednesday':
            this.parent.wednesdayDefaultStartTime = sdSeconds;
            break;
        case 'Thursday':
            this.parent.thursdayDefaultStartTime = sdSeconds;
            break;
        case 'Friday':
            this.parent.fridayDefaultStartTime = sdSeconds;
            break;
        case 'Saturday':
            this.parent.saturdayDefaultStartTime = sdSeconds;
            break;
        case 'Sunday':
            this.parent.sundayDefaultStartTime = sdSeconds;
            break;
        default:
            break;
        }
    }

    private assignEndTime(day: string, edSeconds: number): void {
        switch (day) {
        case 'Monday':
            this.parent.mondayDefaultEndTime = edSeconds;
            break;
        case 'Tuesday':
            this.parent.tuesdayDefaultEndTime = edSeconds;
            break;
        case 'Wednesday':
            this.parent.wednesdayDefaultEndTime = edSeconds;
            break;
        case 'Thursday':
            this.parent.thursdayDefaultEndTime = edSeconds;
            break;
        case 'Friday':
            this.parent.fridayDefaultEndTime = edSeconds;
            break;
        case 'Saturday':
            this.parent.saturdayDefaultEndTime = edSeconds;
            break;
        case 'Sunday':
            this.parent.sundayDefaultEndTime = edSeconds;
            break;
        default:
            break;
        }
    }

    private calculateWeekWorkTime(day: string, currentDay: DayWorkingTimeModel[], startDate: Date,
                                  totalSeconds: number, nonWorkingHours: number[], workingTimeRanges: IWorkingTimeRange[],
                                  nonWorkingTimeRanges: IWorkingTimeRange[]): number {
        let seconds: number = 0;
        for (let j: number = 0; j < currentDay.length; j++) {
            const currentRange: DayWorkingTimeModel = currentDay[j as number];
            seconds = seconds + this.getWorkingTime(day, currentRange, startDate, totalSeconds,
                                                    j, nonWorkingHours, workingTimeRanges, nonWorkingTimeRanges);
        }
        if (this.parent[day.toLowerCase() + 'DefaultStartTime'] / 3600 !== 24) {
            this.parent[day.toLowerCase() + 'NonWorkingTimeRanges'].push({
                from: this.parent[day.toLowerCase() + 'DefaultEndTime'], to: 86400,
                isWorking: false, interval: 86400 - this.parent[day.toLowerCase() + 'DefaultEndTime']
            });
        }
        return seconds;
    }

    /**
     * @returns {number} .
     * @private
     */
    public getSecondsPerDay(): number {
        let totalSeconds: number = 0; const startDate: Date = new Date('10/11/2018');
        this.parent.nonWorkingHours = [];
        const nonWorkingHours: number[] = this.parent.nonWorkingHours;
        this.parent.workingTimeRanges = [];
        const workingTimeRanges: IWorkingTimeRange[] = this.parent.workingTimeRanges;
        this.parent.nonWorkingTimeRanges = [];
        const nonWorkingTimeRanges: IWorkingTimeRange[] = this.parent.nonWorkingTimeRanges;
        const dayWorkingTime: DayWorkingTimeModel[] = this.parent.calendarModule.workingTime;
        for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']) {
            this[`${day.toLowerCase()}TimeRangeLength`] = dayWorkingTime.length;
        }
        if (this.parent.weekWorkingTime.length > 0) {
            for (let i: number = 0; i < this.parent.weekWorkingTime.length; i++) {
                this[this.parent.weekWorkingTime[i as number].dayOfWeek.toLowerCase() + 'TimeRangeLength']
                = this.parent.weekWorkingTime[i as number].timeRange.length;
            }
            const weekWorkingTime: WeekWorkingTimeModel[] = this.parent.weekWorkingTime;
            for (const weekDay of weekWorkingTime) {
                if (weekDay.timeRange && weekDay.timeRange.length > 0) {
                    this.parent[weekDay.dayOfWeek.toLowerCase() + 'NonWorkingHours'] = [];
                    this.parent[weekDay.dayOfWeek.toLowerCase() + 'NonWorkingTimeRanges'] = [];
                    this.parent[weekDay.dayOfWeek.toLowerCase() + 'WorkingTimeRanges'] = [];
                    const seconds: number = this.calculateWeekWorkTime(weekDay.dayOfWeek, weekDay.timeRange, startDate, totalSeconds,
                                                                       nonWorkingHours, workingTimeRanges, nonWorkingTimeRanges);
                    this.parent[`${weekDay.dayOfWeek.toLowerCase()}Seconds`] = seconds;
                }
            }

            for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']) {
                const dayDefaultStartTime: number = this.parent[`${day.toLowerCase()}DefaultStartTime`];
                if (isNullOrUndefined(dayDefaultStartTime)) {
                    const seconds: number = this.calculateWeekWorkTime(day, dayWorkingTime, startDate, totalSeconds,
                                                                       nonWorkingHours, workingTimeRanges, nonWorkingTimeRanges);
                    this.parent[`${day.toLowerCase()}Seconds`] = seconds;
                }
            }
        }
        const length: number = dayWorkingTime.length;
        let seconds: number = 0;
        for (let count: number = 0; count < length; count++) {
            const currentRange: DayWorkingTimeModel = dayWorkingTime[count as number];
            seconds = seconds + this.getWorkingTime('', currentRange, startDate, totalSeconds, count,
                                                    nonWorkingHours, workingTimeRanges, nonWorkingTimeRanges);
        }
        if (this.parent.defaultEndTime / 3600 !== 24) {
            nonWorkingTimeRanges.push({
                from: this.parent.defaultEndTime, to: 86400,
                isWorking: false, interval: 86400 - this.parent.defaultEndTime
            });
        }
        totalSeconds = seconds;
        this.parent.defaultSecondsPerDay = totalSeconds;
        if (this.parent.hoursPerDay !== undefined && this.parent.hoursPerDay > 0 &&
            this.parent.hoursPerDay !== 8 && totalSeconds !== 0) {
            return this.parent.hoursPerDay * 3600;
        }
        return totalSeconds;
    }

    /**
     *
     * @param {Date} date .
     * @param {CalendarContext} calendarContext .
     * @returns {Date} .
     */
    protected getNextWorkingDay(date: Date, calendarContext: CalendarContext): Date {
        if (calendarContext) {
            const override: boolean = calendarContext.getExceptionForDate(date).hasException;
            if (override) {
                return date;
            }
        }
        if (!this.parent.includeWeekend && !calendarContext.isEffectiveWorkWeekDay(date)) {
            date.setDate(date.getDate() + 1);
            date = this.getNextWorkingDay(date, calendarContext);
            return date;
        } else {
            return date;
        }
    }

    /**
     * get weekend days between two dates without including args dates
     *
     * @param {Date} startDate .
     * @param {Date} endDate .
     * @param {CalendarContext} calendarContext .
     * @returns {number} .
     */
    protected getWeekendCount(startDate: Date, endDate: Date, calendarContext: CalendarContext): number {
        let weekendCount: number = 0;
        const sDate: Date = new Date(startDate.getTime()); const eDate: Date = new Date(endDate.getTime());
        sDate.setHours(0, 0, 0, 0);
        sDate.setDate(sDate.getDate() + 1);
        eDate.setHours(0, 0, 0, 0);
        while (sDate.getTime() < eDate.getTime()) {
            if (!calendarContext.isEffectiveWorkWeekDay(sDate)) {
                if (!calendarContext.getExceptionForDate(sDate).hasException) {
                    weekendCount += 1;
                }
            }
            sDate.setDate(sDate.getDate() + 1);
        }
        return weekendCount;
    }

    /**
     *
     * @param {Date} startDate .
     * @param {Date} endDate .
     * @param {CalendarContext} calendarContext .
     * @returns {number} .
     */
    protected getHolidaysCount(startDate: Date, endDate: Date, calendarContext: CalendarContext): number {
        let holidaysCount: number = 0;
        calendarContext.ensureRecurrenceCoverage(startDate, endDate);
        const holidays: number[] = calendarContext.sortedDefaultHolidays;
        if (!holidays || holidays.length === 0) {
            return 0;
        }
        const sDate: Date = new Date(startDate.getTime());
        const eDate: Date = new Date(endDate.getTime());
        sDate.setDate(sDate.getDate() + 1);
        sDate.setHours(0, 0, 0, 0);
        eDate.setHours(0, 0, 0, 0);
        if (sDate.getTime() < eDate.getTime() && holidays.length > 0) {
            const sTime: number = sDate.getTime();
            const eTime: number = eDate.getTime();
            const startIndex: number = this.getBinaryBound(holidays, sTime);
            const endIndex: number = this.getBinaryBound(holidays, eTime);
            for (let i: number = startIndex; i < endIndex; i++) {
                const holidayValue: number = holidays[i as number];
                const currentHoliday: Date = this.getDateFromFormat(new Date(holidayValue));
                if (!calendarContext.getExceptionForDate(currentHoliday).hasException) {
                    if ((!this.parent.includeWeekend && this.parent.nonWorkingDayIndex.indexOf(currentHoliday.getDay()) === -1) ||
                        this.parent.includeWeekend) {
                        holidaysCount += 1;
                    }
                }
            }
        }
        return holidaysCount;
    }

    /**
     * @param {string} props .
     * @returns {number[]} .
     * @private
     */
    public getHolidayDates(props?: string): number[] {
        if (props === 'holidays') {
            this.parent.calendarModule.holidays = this.parent.holidays;
        } else if (props === 'calendarSettings') {
            this.parent.calendarModule.holidays = this.parent.calendarSettings.projectCalendar.holidays;
        }
        const holidays: HolidayModel[] = this.parent.calendarModule.holidays;
        const holidayDates: number[] = [];
        const holidayDateSet: Set<number> = new Set<number>();
        for (let i: number = 0; i < holidays.length; i++) {
            const from: Date = this.getDateFromFormat(holidays[i as number].from);
            const to: Date = this.getDateFromFormat(holidays[i as number].to);
            if (isNullOrUndefined(from) && isNullOrUndefined(to)) {
                continue;
            } else if (isNullOrUndefined(from) || isNullOrUndefined(to)) {
                const tempDate: Date = from ? from : to;
                tempDate.setHours(0, 0, 0, 0);
                const timestamp: number = tempDate.getTime();
                if (!holidayDateSet.has(timestamp)) {
                    holidayDateSet.add(timestamp);
                    holidayDates.push(timestamp);
                }
            } else {
                while (from <= to) {
                    from.setHours(0, 0, 0, 0);
                    const timestamp: number = from.getTime();
                    if (!holidayDateSet.has(timestamp)) {
                        holidayDateSet.add(timestamp);
                        holidayDates.push(timestamp);
                    }
                    from.setDate(from.getDate() + 1);
                }
            }
        }
        return holidayDates;
    }

    /*Check given date is on holidays*/
    public isOnHolidayOrWeekEnd(date: Date, checkWeekEnd: boolean, calendarContext: CalendarContext): boolean {
        const parent: Gantt = this.parent;
        checkWeekEnd = !isNullOrUndefined(checkWeekEnd) ? checkWeekEnd : parent.includeWeekend;
        if (!parent.autoCalculateDateScheduling &&
            !(parent.isLoad && parent.treeGrid.loadChildOnDemand && parent.taskFields.hasChildMapping)) {
            checkWeekEnd = true;
        }
        if (calendarContext.getExceptionForDate(date).hasException) {
            return false;
        }
        if (!checkWeekEnd && !calendarContext.isEffectiveWorkWeekDay(date)) {
            return true;
        }
        const holidays: number[] = calendarContext.sortedDefaultHolidays;
        if (!holidays || holidays.length === 0) {
            return false;
        }
        const dateTime: number = new Date(date.getTime()).setHours(0, 0, 0, 0);
        let low: number = 0;
        let high: number = holidays.length - 1;
        while (low <= high) {
            const mid: number = Math.floor((low + high) / 2);
            const holidayValue: number = holidays[mid as number];
            if (holidayValue === dateTime) {
                if (!parent.autoCalculateDateScheduling) {
                    return false;
                } else {
                    return true;
                }
            }
            if (holidayValue < dateTime) {
                low = mid + 1;
            } else {
                high = mid - 1;
            }
        }
        return false;
    }

    /**
     *
     * @param {Date} date .
     * @param {CalendarContext} calendarContext .
     * @returns {Date} .
     */
    protected getPreviousWorkingDay(date: Date, calendarContext: CalendarContext): Date {
        if (calendarContext) {
            const override: boolean = calendarContext.getExceptionForDate(date).hasException;
            if (override) {
                return date;
            }
        }
        const dayEndTime: number = this.parent['getCurrentDayEndTime'](date, calendarContext);
        const previousDate: Date = new Date(date.getTime());
        previousDate.setDate(previousDate.getDate() - 1);
        if (!calendarContext.isEffectiveWorkWeekDay(date) || (!calendarContext.isEffectiveWorkWeekDay(previousDate)
            && dayEndTime !== 86400 && this.getSecondsInDecimal(date) === 0)) {
            date.setDate(date.getDate() - 1);
            if (!calendarContext.isEffectiveWorkWeekDay(date)) {
                date = this.getPreviousWorkingDay(date, calendarContext);
            }
            return date;
        } else {
            return date;
        }
    }

    /**
     * To get non-working day indexes.
     *
     * @returns {void} .
     * @private
     */
    public getNonWorkingDayIndex(): void {
        const weekDay: string[] = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
        const weekDayLength: number = weekDay.length;
        if (this.parent.workWeek.length === 0) {
            this.parent.workWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
        }
        const workWeek: string[] = this.parent.workWeek.slice();
        const length: number = workWeek.length;
        for (let i: number = 0; i < length; i++) {
            workWeek[i as number] = workWeek[i as number].toLowerCase();
        }
        this.parent.nonWorkingDayIndex = [];
        for (let i: number = 0; i < weekDayLength; i++) {
            if (workWeek.indexOf(weekDay[i as number]) === -1) {
                this.parent.nonWorkingDayIndex.push(i);
            }
        }
    }

    private getBinaryBound(holidayDates: number[], targetDate: number): number {
        let start: number = 0;
        let end: number = holidayDates.length;

        while (start < end) {
            const middleIndex: number = Math.floor((start + end) / 2);
            // eslint-disable-next-line security/detect-object-injection
            if (holidayDates[middleIndex] < targetDate) {
                start = middleIndex + 1;
            } else {
                end = middleIndex;
            }
        }
        return start;
    }
    /**
     * Whether the given date's local day is a registered holiday, answered
     * from the context's sorted holiday list by binary search instead of a
     * linear scan over every registered holiday date.
     *
     * @param {Date} date - The queried date.
     * @param {CalendarContext} calendarContext - The effective calendar context.
     * @returns {boolean} True when the date's local day is a holiday.
     */
    protected isDateInHolidayList(date: Date, calendarContext: CalendarContext): boolean {
        const holidays: number[] = calendarContext.sortedDefaultHolidays;
        if (!holidays || holidays.length === 0 || !date || isNaN(date.getTime())) {
            return false;
        }
        const dayStamp: number = new Date(date.getTime()).setHours(0, 0, 0, 0);
        const index: number = this.getBinaryBound(holidays, dayStamp);
        // eslint-disable-next-line security/detect-object-injection
        return index < holidays.length && holidays[index] === dayStamp;
    }
}
