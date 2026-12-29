import { CalendarContext } from '../../base/calendar-context';
import { Gantt } from '../../base/gantt';
import { ITaskData, ZoomTimelineSettings } from '../../base/interface';
import { getUniversalTime } from '../../base/utils';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { TimelineTimespan } from './timeline-timespan';

/**
 * Tier stepping: how far one header cell advances for a given unit and count.
 * Depth 1.
 *
 * One layer of the `Timeline` class, not a collaborator. `Timeline` extends the
 * top of this chain, so every member below is part of `Timeline` at runtime.
 * See ./timeline.ts for the full chain.
 */
export abstract class TimelineIncrement extends TimelineTimespan {
    /**
     *
     * @param {Date} startDate .
     * @param {number} count .
     * @param {string} mode .
     * @param {boolean} [isFirstCell] .
     * @param {boolean} [dateIncrement] .
     * @returns {number} .
     * @private
     */
    public getIncrement(startDate: Date, count: number, mode: string, isFirstCell?: boolean, dateIncrement?: boolean): number {
        let firstDay: Date = new Date(startDate.getTime());
        let lastDay: Date = new Date(startDate.getTime());
        let increment: number;
        let isDstEnd: boolean = false;
        const dstDateCompate: Date = new Date(firstDay);
        switch (mode) {
        case 'Year': {
            firstDay = startDate;
            lastDay = new Date(startDate.getFullYear() + (count - 1), 11, 31);
            const startDateUTC: number = getUniversalTime(startDate);
            const endDateUTC: number = this.resetToNextYear(startDate, count);
            const expectedYearDiff: number = endDateUTC - startDateUTC;
            increment = this.adjustForDST(
                firstDay,
                lastDay,
                expectedYearDiff,
                (lastDay.getTime() - firstDay.getTime()) + (1000 * 60 * 60 * 24),
                dateIncrement,
                true
            );
            break;
        }
        case 'Month': {
            firstDay = startDate;
            lastDay = new Date(startDate.getFullYear(), startDate.getMonth() + count, 1);
            const startDateUTC: number = getUniversalTime(startDate);
            const endDateUTC: number = this.resetToNextMonth(startDate, count);
            const expectedMonthDiff: number = endDateUTC - startDateUTC;
            increment = this.adjustForDST(
                firstDay,
                lastDay,
                expectedMonthDiff,
                lastDay.getTime() - firstDay.getTime(),
                dateIncrement,
                true
            );
            break;
        }
        case 'Week': {
            const dayIndex: number = this.parent.timelineModule.customTimelineSettings.weekStartDay;
            let dayIntervel: number = startDate.getDay() < dayIndex ? (dayIndex - startDate.getDay()) :
                (6 - startDate.getDay()) + dayIndex;
            count = dayIntervel > 0 ? count - 1 : 0;
            lastDay.setHours(24, 0, 0, 0);
            dayIntervel = startDate.getDay() < dayIndex ? dayIntervel > 0 ?
                dayIntervel - 1 : dayIntervel : dayIntervel;
            lastDay.setDate(lastDay.getDate() + (dayIntervel + (7 * count)));
            const nextDayMidnightUTC: number = this.resetToNextDay(startDate);
            const startDateUTC: number = getUniversalTime(startDate);
            const endDateUTC: number = nextDayMidnightUTC + ((dayIntervel + (7 * count)) * 24 * 60 * 60 * 1000);
            const expectedWeekDiff: number = endDateUTC - startDateUTC;
            increment = this.adjustForDST(
                firstDay,
                lastDay,
                expectedWeekDiff,
                lastDay.getTime() - firstDay.getTime(),
                dateIncrement,
                true
            );
            break;
        }
        case 'Day': {
            lastDay.setHours(24, 0, 0, 0);
            const nextDayMidnightUTC: number = this.resetToNextDay(firstDay);
            const startDateUTC: number = getUniversalTime(firstDay);
            const endDateUTC: number = nextDayMidnightUTC + ((count - 1) * 24 * 60 * 60 * 1000);
            const expectedDayDiff: number = endDateUTC - startDateUTC;
            increment = (lastDay.getTime() - firstDay.getTime()) + (1000 * 60 * 60 * 24 * (count - 1));
            const date: Date = new Date(firstDay);
            date.setTime(date.getTime() + increment);
            increment = this.adjustForDST(
                firstDay,
                date,
                expectedDayDiff,
                date.getTime() - firstDay.getTime(),
                dateIncrement,
                true
            );
            break;
        }
        case 'Hour': {
            lastDay.setMinutes(60);
            lastDay.setSeconds(0);
            const nextHourUtC: number = this.resetToNextHour(firstDay);
            const startDateUTC: number = getUniversalTime(firstDay);
            const endDateUTC: number = nextHourUtC + ((count - 1) * 60 * 60 * 1000);
            const expectedHourDiff: number = endDateUTC - startDateUTC;
            increment = (lastDay.getTime() - firstDay.getTime()) + (1000 * 60 * 60 * (count - 1));
            const date: Date = new Date(firstDay);
            date.setTime(date.getTime() + increment);
            if (isFirstCell && count === 12) {
                if (firstDay.getHours() !== 0) {
                    date.setHours(0, 0, 0, 0);
                }
            }
            const dstDateCompare: Date = new Date(firstDay);
            dstDateCompare.setHours(dstDateCompare.getHours() - count);
            const offsetDiff: number = firstDay.getTimezoneOffset() - dstDateCompare.getTimezoneOffset();
            if (offsetDiff === -30) {
                date.setMinutes(date.getMinutes() + 30);
                this.inconsistenceDstApplied = true;
            }
            if (date.getHours() < (dstDateCompate.getHours() + count)) {
                isDstEnd = true;
            }
            increment = this.adjustForDST(
                firstDay,
                date,
                expectedHourDiff,
                date.getTime() - firstDay.getTime(),
                dateIncrement,
                isDstEnd
            );
            break;
        }
        case 'Minutes': {
            lastDay.setSeconds(60);
            const nextMinuteUtC: number = this.resetToNextMinute(firstDay);
            const startDateUTC: number = getUniversalTime(firstDay);
            const endDateUTC: number = nextMinuteUtC + ((count - 1) * 60 * 1000);
            const expectedMinuteDiff: number = endDateUTC - startDateUTC;
            increment = (lastDay.getTime() - firstDay.getTime()) + (1000 * 60 * (count - 1));
            const date: Date = new Date(firstDay);
            date.setTime(date.getTime() + increment);
            if (date.getMinutes() <= dstDateCompate.getMinutes()) {
                isDstEnd = true;
            }
            increment = this.adjustForDST(
                firstDay,
                date,
                expectedMinuteDiff,
                date.getTime() - firstDay.getTime(),
                dateIncrement,
                isDstEnd
            );
            break;
        }
        }
        return increment;
    }

    protected calculateIteration(
        dummystartDate: Date,
        startDate: Date,
        mode: string,
        count: number
    ): { iterations: number; dummystartDate: Date } {
        dummystartDate.setHours(startDate.getHours());
        if (this.isFirstLoop && this.parent.isInDst(startDate) &&
            this.isDateAffectedByDST(startDate)) {
            dummystartDate.setHours(dummystartDate.getHours() - 1);
            this.increaseIteration = true;
        }
        this.isFirstLoop = false;
        dummystartDate.setMinutes(startDate.getMinutes());
        dummystartDate.setSeconds(startDate.getSeconds());
        dummystartDate.setMilliseconds(startDate.getMilliseconds());
        let iterations: number;
        if (mode === 'Hour') {
            const startHour: number = startDate.getHours();
            // Calculate iterations based on remaining hours in the day
            iterations = Math.ceil((24 - startHour) / count);
        } else if (mode === 'Minutes') {
            const startHour: number = startDate.getHours();
            const startMinute: number = startDate.getMinutes();
            // Calculate iterations based on remaining minutes in the day
            iterations = Math.ceil((1440 - (startHour * 60 + startMinute)) / count);
        }
        if (this.increaseIteration) {
            iterations += 1;
            this.increaseIteration = false;
        }
        return {iterations: iterations, dummystartDate: dummystartDate};
    }

    protected roundOffDateToZoom(date: Date, isStartDate: boolean, perDayWidth: number,
                                 tierMode: string, zoomingLevel: ZoomTimelineSettings): void {
        const roundOffTime: number = this.bottomTierCellWidthCalc(tierMode, zoomingLevel, date);
        if (isStartDate) {
            date.setTime(date.getTime() - roundOffTime);
        } else {
            date.setTime(date.getTime() + roundOffTime);
        }
    }

    /**
     * Calculates the corresponding date for a given left pixel value on the timeline.
     *
     * @param {number} left - The left position in pixels to be converted to a date.
     * @param {boolean} isMilestone - (Optional) A boolean indicating whether the date refers to a milestone.
     * @param {ITaskData} property - (Optional) An object containing task data, used when adjusting for milestones.
     * @returns {Date} - Returns the calculated date according to the Gantt chart's timeline settings.
     *
     * This method converts a pixel-based position on the Gantt timeline to an actual date,
     * taking into account working days, non-working days, and adjustments for daylight saving
     * time. If weekends are hidden, it calculates the date based on working weeks.
     * For milestones, it adjusts the date by determining the accurate end time.
     */
    protected dateByLeftValue(left: number, isMilestone?: boolean, property?: ITaskData): Date {
        let pStartDate: Date = new Date(this.parent.timelineModule.timelineStartDate.toString());
        const milliSecondsPerPixel: number = (24 * 60 * 60 * 1000) / this.parent.perDayWidth;
        if (!this.parent.timelineSettings.showWeekend) {
            pStartDate = this.calculateDateExcludingNonWorkingDays(left, pStartDate);
        }
        else {
            pStartDate.setTime(pStartDate.getTime() + (left * milliSecondsPerPixel));
        }
        /* To render the milestone in proper date while editing */
        if (isMilestone && !isNullOrUndefined(property.predecessorsName) && property.predecessorsName !== '') {
            pStartDate.setDate(pStartDate.getDate() - 1);
            const calendarContext: CalendarContext = property && property.calendarContext ?
                property.calendarContext : this.parent.defaultCalendarContext;
            const dayEndTime: number = this.parent['getCurrentDayEndTime'](property.isAutoSchedule ? property.autoEndDate : property.endDate, calendarContext);
            this.parent.dateValidationModule.setTime(dayEndTime, pStartDate);
            pStartDate = this.parent.dateValidationModule.checkStartDate(pStartDate, property, true);
        }
        const tierMode: string = this.parent.timelineModule.bottomTier !== 'None' ? this.parent.timelineModule.topTier :
            this.parent.timelineModule.bottomTier;
        if (tierMode !== 'Hour' && tierMode !== 'Minutes') {
            if (!this.parent.isInDst(pStartDate) &&
            this.parent.isInDst(new Date(this.parent.timelineModule.timelineStartDate.toString()))) {
                pStartDate.setTime(pStartDate.getTime() + (60 * 60 * 1000));
            } else if (!this.parent.isInDst(new Date(this.parent.timelineModule.timelineStartDate.toString())) &&
            this.parent.isInDst(pStartDate)) {
                pStartDate.setTime(pStartDate.getTime() - (60 * 60 * 1000));
            }
        }
        return pStartDate;
    }
}
