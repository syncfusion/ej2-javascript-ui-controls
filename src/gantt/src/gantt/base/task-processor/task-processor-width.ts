import { DayWorkingTimeModel } from '../../models/models';
import { WeekWorkingTimeModel } from '../../models/week-working-time-model';
import { CalendarContext } from '../calendar-context';
import { Gantt } from '../gantt';
import { IGanttData, ITaskData, ITaskSegment, IWorkTimelineRanges } from '../interface';
import { getUniversalTime } from '../utils';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { TaskProcessorValidation } from './task-processor-validation';

/**
 * Taskbar width and left value, including week and day ranges. Depth 1.
 *
 * One layer of the `TaskProcessor` class, not a collaborator. `TaskProcessor`
 * extends the top of this chain, so every member below is part of
 * `TaskProcessor` at runtime. See ./task-processor.ts for the full chain.
 */
export abstract class TaskProcessorWidth extends TaskProcessorValidation {
    /**
     * To get tasks width value
     *
     * @param {Date} startDate .
     * @param {Date} endDate .
     * @param {ITaskData} [ganttData] .
     * @returns {number} .
     * @private
     */
    public getTaskWidth(startDate: Date, endDate: Date, ganttData?: ITaskData): number {
        const sDate: Date = new Date(startDate.getTime()); const eDate: Date = new Date(endDate.getTime());
        const tierMode: string = this.parent.timelineModule.customTimelineSettings.bottomTier.unit !== 'None' ? this.parent.timelineModule.customTimelineSettings.bottomTier.unit :
            this.parent.timelineModule.customTimelineSettings.topTier.unit;
        const zoomOrTimeline: Object = this.parent.timelineModule.customTimelineSettings;
        let isValid: boolean = false;
        let modifiedsDate: Date = new Date(startDate.getTime());
        let hour: number = 0;
        const calendarContext: CalendarContext = ganttData
            ? ganttData.calendarContext
            : this.parent.defaultCalendarContext;
        if (!isNullOrUndefined(ganttData) && ganttData.durationUnit === 'hour') {
            modifiedsDate = new Date(modifiedsDate.getTime() + ganttData.duration * 60 * 60 * 1000);
        }
        if (!isNullOrUndefined(ganttData) && (ganttData.durationUnit === 'minute') || !isNullOrUndefined(ganttData) && ganttData.durationUnit === 'day' && ganttData.duration < 1) {
            modifiedsDate = new Date(modifiedsDate.getTime() + ganttData.duration * 60 * 1000);
        }
        if (this.isBaseline && tierMode === 'Day') {
            const duration: number = this.getDuration(sDate, eDate, 'day', true, false, undefined, calendarContext);
            this.isBaseline = false;
            if (duration > 0 && duration < 1) {
                return (duration * this.parent.perDayWidth);
            }
        }
        const dayWorkingTime: DayWorkingTimeModel[] = this.parent.calendarModule.workingTime;
        const effectiveWeekday: boolean = calendarContext && calendarContext.hasEffectiveWeeklySchedule();
        if (this.parent.weekWorkingTime.length > 0 || effectiveWeekday) {
            let date: Date = new Date(startDate.getTime());
            const dayNames: string[] = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
            for (let count: number = startDate.getDate(); count <= endDate.getDate(); count++) {
                const day: number = date.getDay();
                const currentDay: string = day >= 0 && day < dayNames.length ? dayNames[day as number] : '';
                const weekWorkingTime: WeekWorkingTimeModel[] = this.parent.weekWorkingTime;
                let isValid: boolean = true;
                if (effectiveWeekday) {
                    // Effective weekday schedule from the task calendar chain.
                    const weekdayName: string = currentDay;
                    const weekday: { defined: boolean; timeRange: DayWorkingTimeModel[] } =
                        calendarContext.getEffectiveWeekdayTime(weekdayName);
                    if (weekday && weekday.defined) {
                        isValid = false;
                        const timeRange: DayWorkingTimeModel[] = weekday.timeRange || [];
                        for (let j: number = 0; j < timeRange.length; j++) {
                            hour = hour + timeRange[j as number].to - timeRange[j as number].from;
                        }
                    }
                } else {
                    for (let i: number = 0; i < weekWorkingTime.length; i++) {
                        if (weekWorkingTime[i as number][currentDay as string]
                            && weekWorkingTime[i as number][currentDay as string].length > 0) {
                            isValid = false;
                            for (let j: number = 0; j < weekWorkingTime[i as number][currentDay as string].length; j++) {
                                hour = hour + weekWorkingTime[i as number][currentDay as string][j as number].to
                                - weekWorkingTime[i as number][currentDay as string][j as number].from;
                            }
                        }
                    }
                }
                if (isValid) {
                    const exception: {
                        hasException: boolean;
                        data: any;
                    } = calendarContext.getExceptionForDate(date);
                    if (exception.hasException) {
                        const exceptionRanges: DayWorkingTimeModel[] = exception.data.workingTime || [];
                        for (const exRange of exceptionRanges) {
                            hour += exRange.to - exRange.from;
                        }
                    } else {
                        const effectiveWorking: DayWorkingTimeModel[] = effectiveWeekday
                            ? calendarContext.getEffectiveWorkingTime()
                            : null;
                        const rangesToSum: DayWorkingTimeModel[] = effectiveWorking || dayWorkingTime;
                        for (let k: number = 0; k < rangesToSum.length; k++) {
                            hour += rangesToSum[k as number].to - rangesToSum[k as number].from;
                        }
                    }
                }
                date = new Date(date.setDate(date.getDate() + 1));
                if ((!this.parent.includeWeekend)) {
                    date = this.parent.dataOperation.getNextWorkingDay(date, calendarContext);
                }
            }
        }
        else {
            const exception: {
                hasException: boolean;
                data: any;
            } = calendarContext.getExceptionForDate(sDate);
            if (exception.hasException) {
                const exceptionRanges: DayWorkingTimeModel[] = exception.data.workingTime || [];
                for (const exRange of exceptionRanges) {
                    hour += exRange.to - exRange.from;
                }
            } else {
                const effectiveWorking: DayWorkingTimeModel[] = effectiveWeekday
                    ? calendarContext.getEffectiveWorkingTime()
                    : null;
                const rangesToSum: DayWorkingTimeModel[] = effectiveWorking || dayWorkingTime;
                for (let i: number = 0; i < rangesToSum.length; i++) {
                    hour += rangesToSum[i as number].to - rangesToSum[i as number].from;
                }
            }
        }
        const dateDiff: number = modifiedsDate.getTime() - sDate.getTime();
        let dayStartTime: number;
        let dayEndTime: number;
        if (!isNullOrUndefined(ganttData) && (ganttData.durationUnit === 'minute' && ganttData.duration < (hour * 60)) || !isNullOrUndefined(ganttData) && ganttData.durationUnit === 'day' &&
        !isNullOrUndefined(ganttData.duration) && /^\d+\.\d+$/.test(ganttData.duration.toString())) {
            if (tierMode === 'Day') {
                const startException: {
                    hasException: boolean;
                    data: any;
                } = calendarContext.getExceptionForDate(sDate);
                const endException: {
                    hasException: boolean;
                    data: any;
                } = calendarContext.getExceptionForDate(eDate);
                if (startException.hasException) {
                    dayStartTime = startException.data.startTime;
                } else if (effectiveWeekday) {
                    dayStartTime = calendarContext.getDayStartTime(sDate);
                    dayEndTime = calendarContext.getDayEndTime(eDate);
                } else if (this.parent.weekWorkingTime.length > 0) {
                    dayStartTime = this.parent['getStartTime'](sDate);
                    dayEndTime = this.parent['getEndTime'](eDate);
                }
                else {
                    dayStartTime = this.parent.defaultStartTime;
                    dayEndTime = this.parent.defaultEndTime;
                }
                if (endException.hasException) {
                    dayEndTime = endException.data.endTime;
                } else if (effectiveWeekday) {
                    dayEndTime = calendarContext.getDayEndTime(eDate);
                } else if (this.parent.weekWorkingTime.length > 0) {
                    dayEndTime = this.parent['getEndTime'](eDate);
                } else {
                    dayEndTime = this.parent.defaultEndTime;
                }
                if ((Math.floor((dateDiff / (1000 * 60 * 60)) % 24) >= hour || dateDiff === 0)) {
                    isValid = true;
                }
                if (this.getSecondsInDecimal(sDate) === dayStartTime && isValid) {
                    sDate.setHours(0, 0, 0, 0);
                }
                if (this.getSecondsInDecimal(eDate) === dayEndTime && isValid) {
                    eDate.setHours(24);
                }
                if (this.getSecondsInDecimal(eDate) === dayStartTime) {
                    eDate.setHours(0, 0, 0, 0);
                }
            }
            else {
                isValid = true;
            }
            if ((sDate).getTime() === (eDate).getTime()) {
                return (this.parent.perDayWidth);
            }
            else {
                if (isValid) {
                    if (this.parent.taskFields.duration && ganttData.durationUnit === 'day' && /^\d+\.\d+$/.test(ganttData.duration.toString()) && this.parent.timelineModule.bottomTier === 'Day'
                        && isNullOrUndefined(ganttData.segments)) {
                        calendarContext.ensureRecurrenceCoverage(sDate, eDate);
                        const holidaysCount: number = calendarContext.defaultHolidays && calendarContext.defaultHolidays.length > 0
                            ? this.getHolidaysCount(sDate, eDate, calendarContext)
                            : 0;
                        const weekendCount: number =
                            (!this.parent.includeWeekend || calendarContext.exceptionsRanges.length === 0)
                                ? this.getWeekendCount(sDate, eDate, calendarContext)
                                : 0;
                        if (this.hasDSTTransition(sDate.getFullYear())) {
                            return ((this.getTimeDifference(sDate, eDate, true) / (1000 * 60 * 60 * 24)) * this.parent.perDayWidth);
                        } else {
                            if (!this.parent.timelineSettings.showWeekend) {
                                return ((holidaysCount + ganttData.duration) * this.parent.perDayWidth);
                            } else if (calendarContext.exceptionsRanges.length === 0) {
                                return ((holidaysCount + weekendCount + ganttData.duration) * this.parent.perDayWidth);
                            } else {
                                return ((this.getTimeDifference(sDate, eDate, true) / (1000 * 60 * 60 * 24)) * this.parent.perDayWidth);
                            }
                        }
                    }
                    else {
                        return ((this.getTimeDifference(sDate, eDate, true) / (1000 * 60 * 60 * 24)) * this.parent.perDayWidth);
                    }
                }
                else {
                    let isOnHoliday: boolean = false;
                    const isEndDateCorrect: any = (
                        startDate: Date,
                        endDate: Date,
                        duration: number,
                        totalWorkingHoursPerDay: number
                    ): boolean => {
                        const start: Date = new Date(startDate);
                        const end: Date = new Date(endDate);
                        if (isNaN(start.getTime()) || isNaN(end.getTime()) || duration <= 0 || totalWorkingHoursPerDay <= 0) {
                            return false;
                        }
                        const expectedEnd: Date = new Date(start);
                        const hoursToAdd: number = duration * totalWorkingHoursPerDay;
                        const fullDays: number = Math.floor(hoursToAdd / totalWorkingHoursPerDay);
                        const remainingHours: number = hoursToAdd % totalWorkingHoursPerDay;
                        expectedEnd.setDate(expectedEnd.getDate() + fullDays);
                        expectedEnd.setHours(expectedEnd.getHours() + remainingHours);
                        return expectedEnd.getTime() !== end.getTime() &&
                            Math.abs((expectedEnd.getTime() - end.getTime()) / (1000 * 60 * 60 * 24)) > 1;
                    };
                    isOnHoliday = isEndDateCorrect(sDate, eDate, ganttData.duration, hour);
                    if (ganttData.durationUnit === 'day' && ganttData.duration < 1 && !isOnHoliday) {
                        if (calendarContext.exceptionsRanges.length === 0){
                            return (ganttData.duration * this.parent.perDayWidth);
                        }
                        return ((this.getTimeDifference(sDate, eDate, true) / (1000 * 60 * 60 * 24)) * this.parent.perDayWidth);
                    }
                    if (this.hasDSTTransition(sDate.getFullYear()) || sDate.getTimezoneOffset() === -180) {
                        return ((this.getTimeDifference(sDate, eDate, true) / (1000 * 60 * 60 * 24)) * this.parent.perDayWidth);
                    } else {
                        return ((this.getTimeDifference(sDate, eDate) / (1000 * 60 * 60 * hour)) * this.parent.perDayWidth);
                    }
                }
            }
        }
        else{
            const startException: { hasException: boolean; data: any } = calendarContext.getExceptionForDate(sDate);
            const endException: { hasException: boolean; data: any } = calendarContext.getExceptionForDate(eDate);
            if (tierMode === 'Day') {
                if (startException.hasException) {
                    dayStartTime = startException.data.startTime;
                } else if (effectiveWeekday) {
                    dayStartTime = calendarContext.getDayStartTime(sDate);
                } else if (this.parent.weekWorkingTime.length > 0) {
                    dayStartTime = this.parent['getStartTime'](sDate);
                }
                else {
                    dayStartTime = this.parent.defaultStartTime;
                }if (endException.hasException) {
                    dayEndTime = endException.data.endTime;
                } else if (effectiveWeekday) {
                    dayEndTime = calendarContext.getDayEndTime(eDate);
                } else if (this.parent.weekWorkingTime.length > 0) {
                    dayEndTime = this.parent['getEndTime'](eDate);
                } else {
                    dayEndTime = this.parent.defaultEndTime;
                }
                if (this.getSecondsInDecimal(sDate) === dayStartTime && !startException.hasException) {
                    sDate.setHours(0, 0, 0, 0);
                }
                if ((this.getSecondsInDecimal(eDate) === dayEndTime && !endException.hasException)
                    || (startException.hasException && endException.hasException)) {
                    eDate.setHours(24);
                    eDate.setHours(0, 0, 0, 0);
                }
                if (this.getSecondsInDecimal(eDate) === dayStartTime ||
                    (eDate.getDate() !== sDate.getDate() && this.getSecondsInDecimal(eDate) === dayEndTime && endException.hasException)) {
                    eDate.setHours(0, 0, 0, 0);
                }
            }
            if ((sDate).getTime() === (eDate).getTime() ||
                (sDate.getDate() === eDate.getDate() && startException.hasException && endException.hasException)) {
                return (this.parent.perDayWidth);
            }
            else {
                if (this.hasDSTTransition(sDate.getFullYear()) && !(startException.hasException || endException.hasException)) {
                    let weekEndCount: number = 0;
                    let weekEndInMilliSecond: number = 0;
                    if (!this.parent.timelineSettings.showWeekend) {
                        weekEndCount = this.parent.timelineModule.calculateNonWorkingDaysBetweenDates(sDate, eDate);
                        if (weekEndCount > 0) {
                            weekEndInMilliSecond = weekEndCount * (1000 * 60 * 60 * 24);
                        }
                    }
                    const width: number = ((getUniversalTime(eDate) - getUniversalTime(sDate)) - weekEndInMilliSecond) /
                        60000 * ((this.parent.perDayWidth) / 24) / 60;
                    return width;
                }
                else {
                    if (startException.hasException || endException.hasException) {
                        return this.parent.calendarModule['calculateWidthWithExceptions'](sDate, eDate, startException, endException);
                    }
                    const totalDays: number = this.getTimeDifference(sDate, eDate) / (1000 * 60 * 60 * 24);
                    if (!this.parent.timelineSettings.showWeekend) {
                        const currentDate: Date = new Date(sDate.getTime());
                        const nonWorkingDays: number = this.parent.timelineModule.calculateNonWorkingDaysBetweenDates(currentDate, eDate);
                        const workingDays: number = totalDays - nonWorkingDays;
                        return workingDays * this.parent.perDayWidth;
                    }
                    else {
                        return totalDays * this.parent.perDayWidth;
                    }
                }
            }
        }
    }

    /**
     * method to update left, width, progress width in record
     *
     * @param {IGanttData} data .
     * @returns {void} .
     * @private
     */
    public updateWidthLeft(data: IGanttData): void {
        const ganttRecord: ITaskData = data.ganttProperties;
        let totalSegmentsProgressWidth: number = 0;
        // task endDate may be changed in segment calculation so this must be calculated first.
        // task width calculating was based on endDate
        let progressResizer: number = 0;
        if (!isNullOrUndefined(ganttRecord.segments) && ganttRecord.segments.length > 0) {
            const segments: ITaskSegment[] = ganttRecord.segments;
            for (let i: number = 0; i < segments.length; i++) {
                const segment: ITaskSegment = segments[i as number];
                if (i === 0 && !isNullOrUndefined(ganttRecord.startDate)
                    && !isNullOrUndefined(segment.startDate) && !isNullOrUndefined(segment.startDate.getTime()) &&
                    segment.startDate.getTime() !== ganttRecord.startDate.getTime()) {
                    segment.startDate = ganttRecord.startDate;
                    const endDate: Date = this.parent.dataOperation.getEndDate(
                        segment.startDate, segment.duration, ganttRecord.durationUnit, ganttRecord, false
                    );
                    segment.endDate = this.parent.dataOperation.checkEndDate(endDate, ganttRecord, false);
                    this.parent.chartRowsModule.incrementSegments(segments, 0, data);
                }
                segment.width = this.getSplitTaskWidth(segment.startDate, segment.duration, data);
                totalSegmentsProgressWidth = totalSegmentsProgressWidth + segment.width;
                segment.showProgress = false;
                segment.progressWidth = -1;
                if (i !== 0) {
                    const pStartDate: Date = new Date(ganttRecord.startDate.getTime());
                    segment.left = this.getSplitTaskLeft(segment.startDate, pStartDate, ganttRecord.calendarContext);
                }
            }
            let setProgress: number = this.parent.dataOperation.getProgressWidth(totalSegmentsProgressWidth, ganttRecord.progress);
            let isValid: boolean = true;
            for (let i: number = 0; i < segments.length; i++) {
                if (isValid) {
                    if (setProgress <= segments[i as number].width) {
                        segments[i as number].progressWidth = setProgress;
                        segments[i as number].showProgress = true;
                        isValid = false;
                    }
                    else {
                        segments[i as number].progressWidth = segments[i as number].width;
                        setProgress = setProgress - segments[i as number].progressWidth;
                    }
                    if (segments[i as number].showProgress) {
                        progressResizer = progressResizer + segments[i as number].left + segments[i as number].progressWidth;
                    }
                }
            }
            for (const seg of segments) {
                seg.progress = seg.progressWidth > 0 && seg.width > 0 ?
                    Math.min(100, Math.round((seg.progressWidth / seg.width) * 100)) : 0;
            }
            this.parent.setRecordValue('segments', ganttRecord.segments, ganttRecord, true);
            this.parent.dataOperation.updateMappingData(data, 'segments');
        }
        this.parent.setRecordValue('width', this.parent.dataOperation.calculateWidth(data), ganttRecord, true);
        this.parent.setRecordValue('left', this.parent.dataOperation.calculateLeft(ganttRecord, data), ganttRecord, true);
        if (data.hasChildRecords && ganttRecord.isAutoSchedule && !ganttRecord.isMilestone) {
            this.extendParentWidthToChildren(data);
        }
        if (!isNullOrUndefined(ganttRecord.segments) && ganttRecord.segments.length > 0) {
            this.parent.setRecordValue('progressWidth', progressResizer, ganttRecord, true);
        }
        else {
            this.parent.setRecordValue('progressWidth', this.parent.dataOperation.getProgressWidth((ganttRecord.isAutoSchedule || !data.hasChildRecords ? ganttRecord.width : ganttRecord.autoWidth), ganttRecord.progress), ganttRecord, true);
        }
    }

    /**
     * A parent is sized with its own calendar, but its dates come from children that may use other task
     * calendars, whose day start/end times do not snap in the parent calendar. In that case the parent bar
     * is widened to end where the last child bar ends.
     *
     * @param {IGanttData} data .
     * @returns {void} .
     */
    private extendParentWidthToChildren(data: IGanttData): void {
        const ganttRecord: ITaskData = data.ganttProperties;
        let hasOtherCalendar: boolean = false;
        let maxRight: number = null;
        for (let i: number = 0; i < data.childRecords.length; i++) {
            const child: IGanttData = data.childRecords[i as number];
            const childProp: ITaskData = child && child.ganttProperties;
            if (isNullOrUndefined(childProp) || childProp.isInactive || isNullOrUndefined(childProp.startDate) ||
                isNullOrUndefined(childProp.endDate) || isNullOrUndefined(childProp.left) || isNullOrUndefined(childProp.width)) {
                continue;
            }
            if (this.parent.isOnDelete && child.isDelete) {
                continue;
            }
            if (!hasOtherCalendar && this.usesOtherCalendar(child, ganttRecord.calendarContext)) {
                hasOtherCalendar = true;
            }
            const right: number = childProp.left + childProp.width;
            if (isNullOrUndefined(maxRight) || right > maxRight) {
                maxRight = right;
            }
        }
        if (hasOtherCalendar && !isNullOrUndefined(maxRight) && maxRight > ganttRecord.left + ganttRecord.width) {
            this.parent.setRecordValue('width', maxRight - ganttRecord.left, ganttRecord, true);
        }
    }

    /**
     * @param {IGanttData} record .
     * @param {CalendarContext} calendarContext .
     * @returns {boolean} true when the record or any descendant uses another calendar.
     */
    private usesOtherCalendar(record: IGanttData, calendarContext: CalendarContext): boolean {
        if (record.ganttProperties.calendarContext !== calendarContext) {
            return true;
        }
        const childRecords: IGanttData[] = record.hasChildRecords ? record.childRecords : [];
        for (let i: number = 0; i < childRecords.length; i++) {
            const child: IGanttData = childRecords[i as number];
            if (child && child.ganttProperties && this.usesOtherCalendar(child, calendarContext)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Calculates the left pixel value for a task on the Gantt chart, considering non-working days.
     *
     * This method calculates the horizontal position or "left value" for a task based on its start date, current date,
     * and the position of non-working days. This is useful for determining the visual placement of tasks in the Gantt chart.
     *
     * @param {Date} timelineStartDate - The start date of the timeline from which to calculate the left position.
     * @param {Date} currentDate - The current date for which the left value is being calculated.
     * @returns {number} - Returns the calculated left value in pixels.
     */
    public calculateLeftValue( timelineStartDate: Date, currentDate: Date): number {
        const startdate : Date = new Date(this.parent.timelineModule.timelineStartDate.getTime());
        currentDate.setHours(0, 0, 0, 0);
        const nonWorkingDaysCount  : number = this.parent.timelineModule.calculateNonWorkingDaysBetweenDates(
            startdate, currentDate);
        let totalMilliseconds: number;
        if (this.hasDSTTransition(currentDate.getFullYear())){
            totalMilliseconds = (getUniversalTime(currentDate) - getUniversalTime(timelineStartDate));
        }
        else{
            totalMilliseconds = currentDate.getTime() - timelineStartDate.getTime();
        }
        const nonWorkingMilliseconds: number = nonWorkingDaysCount * 24 * 60 * 60 * 1000;
        const workingMilliseconds: number = totalMilliseconds - nonWorkingMilliseconds;
        const leftValue: number = (workingMilliseconds / (1000 * 60 * 60 * 24)) * this.parent.perDayWidth;
        return leftValue;
    }

    protected getRangeWithWeek(ranges: IWorkTimelineRanges[], fromField: string, toField: string): IWorkTimelineRanges[] {
        const splitArray: IWorkTimelineRanges[] = [];
        for (let i: number = 0; i < ranges.length; i++) {
            // eslint-disable-next-line
            splitArray.push.apply(splitArray, this.splitRangeForWeekMode(ranges[i as number], fromField, toField));
        }
        return splitArray;
    }

    protected getRangeWithDay(ranges: IWorkTimelineRanges[], fromField: string, toField: string): IWorkTimelineRanges[] {
        const splitArray: IWorkTimelineRanges[] = [];
        for (let i: number = 0; i < ranges.length; i++) {
            Array.prototype.push.apply(splitArray, this.splitRangeForDayMode(ranges[parseInt(i.toString(), 10)], fromField, toField));
        }
        return splitArray;
    }
}
