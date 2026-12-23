import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { IWorkingTimeRange, ITaskData, ITaskSegment } from '../interface';
import { CalendarContext } from '../calendar-context';
import { DateProcessorCalendar } from './date-processor-calendar';

/**
 * Baseline-date checks and duration/work string formatting - 5 leaf methods confirmed
 * (call-graph analysis) to depend only on timezone-cluster methods and to never be called
 * by any other date-processor method internally; every call site is external
 * (this.parent.dataOperation.X() / inherited via TaskProcessor). Carved out of the
 * schedule cluster once that measured over the file-size gate's 1200-line red line - not
 * an arbitrary line-count cut, each of the 5 methods verified independently leaf-like.
 * Extends DateProcessorCalendar. Moved verbatim from `date-processor.ts`.
 */
export class DateProcessorBaseline extends DateProcessorCalendar {
    /**
     * To validate the baseline start date
     *
     * @param {Date} date .
     * @param {ITaskData} ganttProp .
     * @returns {Date} .
     * @private
     */
    public checkBaselineStartDate(date: Date, ganttProp?: ITaskData): Date {
        if (isNullOrUndefined(date)) {
            return null;
        } else {
            const calendarContext: CalendarContext = ganttProp.calendarContext;
            let dayStartTime: number = this.parent['getCurrentDayStartTime'](date, calendarContext);
            const dayEndTime: number = this.parent['getCurrentDayEndTime'](ganttProp ? ganttProp.endDate ? ganttProp.isAutoSchedule ? ganttProp.endDate : ganttProp.autoEndDate : date : date, calendarContext);
            const cloneDate: Date = new Date(date.getTime()); const hour: number = this.getSecondsInDecimal(cloneDate);
            if (hour < dayStartTime) {
                this.setTime(dayStartTime, cloneDate);
            } else if (hour > dayEndTime) {
                cloneDate.setDate(cloneDate.getDate() + 1);
                if (this.parent.weekWorkingTime.length > 0) {
                    dayStartTime = this.parent['getStartTime'](cloneDate);
                }
                else {
                    dayStartTime = this.parent.defaultStartTime;
                }
                this.setTime(dayStartTime, cloneDate);
            } else if (hour > dayStartTime && hour < dayEndTime) {
                for (let i: number = 0; i < this.parent.workingTimeRanges.length; i++) {
                    const value: IWorkingTimeRange = this.parent.workingTimeRanges[i as number];
                    if (hour > value.to && (this.parent.workingTimeRanges[i + 1] &&
                        hour < this.parent.workingTimeRanges[i + 1].from)) {
                        this.setTime(this.parent.workingTimeRanges[i + 1].from, cloneDate);
                        break;
                    }
                }
            }
            return cloneDate;
        }
    }

    /**
     * To validate baseline end date
     *
     * @param {Date} date .
     * @param {ITaskData} ganttProp .
     * @returns {Date} .
     * @private
     */
    public checkBaselineEndDate(date: Date, ganttProp?: ITaskData): Date {
        if (isNullOrUndefined(date)) {
            return null;
        } else {
            const calendarContext: CalendarContext = ganttProp.calendarContext;
            let dayEndTime: number = this.parent['getCurrentDayEndTime'](date, calendarContext);
            const dayStartTime: number = this.parent['getCurrentDayStartTime'](ganttProp ? ganttProp.startDate ? ganttProp.isAutoSchedule ? ganttProp.startDate : ganttProp.autoStartDate : date : date, calendarContext);
            const cloneDate: Date = new Date(date.getTime()); const hour: number = this.getSecondsInDecimal(cloneDate);
            if (hour > dayEndTime) {
                this.setTime(dayEndTime, cloneDate);
            } else if (hour < dayStartTime && !isNullOrUndefined(ganttProp) && !ganttProp.isMilestone) {
                cloneDate.setDate(cloneDate.getDate() - 1);
                dayEndTime = this.parent['getCurrentDayEndTime'](cloneDate, calendarContext);
                this.setTime(dayEndTime, cloneDate);
            } else if (hour > dayStartTime && hour < dayEndTime) {
                for (let i: number = 0; i < this.parent.workingTimeRanges.length; i++) {
                    const value: IWorkingTimeRange = this.parent.workingTimeRanges[i as number];
                    if (hour > value.to && (this.parent.workingTimeRanges[i + 1] && hour <= this.parent.workingTimeRanges[i + 1].from)) {
                        this.setTime(this.parent.workingTimeRanges[i as number].to, cloneDate);
                        break;
                    }
                }
            }
            if (ganttProp && ganttProp.baselineStartDate && cloneDate &&
                ganttProp.baselineStartDate.getTime() > cloneDate.getTime()) {
                cloneDate.setDate(cloneDate.getDate() + 1);
            }
            return cloneDate;
        }
    }

    /**
     *
     * @param {number} duration .
     * @param {string} durationUnit .
     * @returns {string} .
     * @private
     */
    public getDurationString(duration: number, durationUnit: string): string {
        let value: string = '';
        if (!isNullOrUndefined(duration)) {
            value += parseFloat(duration.toFixed(2)) + ' ';
            if (!isNullOrUndefined(durationUnit)) {
                const plural: boolean = duration !== 1;
                if (durationUnit === 'day') {
                    value += plural ? this.parent.localeObj.getConstant('days') : this.parent.localeObj.getConstant('day');
                } else if (durationUnit === 'hour') {
                    value += plural ? this.parent.localeObj.getConstant('hours') : this.parent.localeObj.getConstant('hour');
                } else if (durationUnit === 'minute') {
                    value += plural ? this.parent.localeObj.getConstant('minutes') :
                        this.parent.localeObj.getConstant('minute');
                } else if (durationUnit === 'week') {
                    value += plural ? this.parent.localeObj.getConstant('weeks') : this.parent.localeObj.getConstant('week');
                } else if (durationUnit === 'month') {
                    value += plural ? this.parent.localeObj.getConstant('months') : this.parent.localeObj.getConstant('month');
                }
            }
        }
        return value;
    }

    /**
     * Method to get work with value and unit.
     *
     * @param {number} work .
     * @param {string} workUnit .
     * @returns {string} .
     * @private
     */
    public getWorkString(work: number | string, workUnit: string): string {
        let value: string = '';
        if (!isNullOrUndefined(work)) {
            value += parseFloat(work as string).toFixed(2) + ' ';
            if (!isNullOrUndefined(workUnit)) {
                const plural: boolean = work !== 1;
                if (workUnit === 'day') {
                    value += plural ? this.parent.localeObj.getConstant('days') : this.parent.localeObj.getConstant('day');
                } else if (workUnit === 'hour') {
                    value += plural ? this.parent.localeObj.getConstant('hours') : this.parent.localeObj.getConstant('hour');
                } else if (workUnit === 'minute') {
                    value += plural ? this.parent.localeObj.getConstant('minutes') :
                        this.parent.localeObj.getConstant('minute');
                }
            }
        }
        return value;
    }

    /**
     *
     * @param {ITaskSegment} segments .
     * @returns {number} .
     * @private
     */
    public splitTasksDuration(segments: ITaskSegment[]): number {
        let duration: number = 0;
        const sDate: Date = segments[0].startDate;
        const eDate: Date = segments[segments.length - 1].endDate;
        if (this.parent.timelineModule.bottomTier === 'Hour') {
            duration += Math.ceil(this.getTimeDifference(sDate, eDate) / (1000 * 60 * 60));
        }
        else if (this.parent.timelineModule.bottomTier === 'Minutes') {
            duration += Math.ceil(this.getTimeDifference(sDate, eDate) / (1000 * 60));
        }
        else {
            duration += Math.ceil(this.getTimeDifference(sDate, eDate) / (1000 * 60 * 60 * 24));
        }
        return duration;
    }
}
