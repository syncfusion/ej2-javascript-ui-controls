import { Gantt } from '../../base/gantt';
import { TimelineFormat } from '../../base/interface';
import { TimelineSettingsModel } from '../../models/timeline-settings-model';
import { isNullOrUndefined } from '@syncfusion/ej2-base';

/**
 * Timeline state, and the date arithmetic every other layer builds on:
 * daylight-saving transitions, next-unit rounding, weekend and holiday spans.
 *
 * Depth 0 - nothing here calls a sibling method, which is why it sits at the
 * bottom of the chain and holds the field declarations for the whole class.
 *
 * One layer of the `Timeline` class, not a collaborator. `Timeline` extends the
 * top of this chain, so every member below is part of `Timeline` at runtime.
 * See ./timeline.ts for the full chain.
 */
export abstract class TimelineDateCalculation {
    protected parent: Gantt;
    public timelineStartDate: Date;
    public timelineEndDate: Date;
    public topTierCellWidth: number;
    public bottomTierCellWidth: number;
    public customTimelineSettings: TimelineSettingsModel;
    public chartTimelineContainer: HTMLElement;
    public topTier: string;
    public bottomTier: string;
    public isSingleTier: boolean;
    protected previousIsSingleTier: boolean;
    public timelineRoundOffEndDate: Date;
    public totalTimelineWidth: number;
    public isZoomIn: boolean = false;
    public isZoomOut: boolean = false;
    public isZooming: boolean = false;
    public isZoomToFit: boolean = false;
    public topTierCollection: TimelineFormat[] = [];
    public bottomTierCollection: TimelineFormat[] = [];
    public pdfExportTopTierCollection: TimelineFormat[] = [];
    public pdfExportBottomTierCollection: TimelineFormat[] = [];
    public wholeTimelineWidth: number;
    public restrictRender: boolean = true;
    public weekendEndDate: Date;
    protected clientWidthDifference: number;
    protected applyDstHour: boolean = false;
    protected performedTimeSpanAction: boolean = false;
    protected dstIncreaseHour: boolean = false;
    protected fromDummyDate: boolean = false;
    public isZoomedToFit: boolean = false;
    public isZoomingAction: boolean = false;
    public isInfiniteScrollTrimming: boolean = false;
    public initialTimelineEndDate: Date;
    public initialTimelineStartDate: Date;
    public lastScrollLeftPosition: number = 0;
    protected increaseIteration: boolean = false;
    protected isFirstLoop: boolean = false;
    protected inconsistenceDstApplied: boolean = false;

    protected resetToNextYear(now: Date, count: number): number {
        const year: number = now.getFullYear() + (count);
        return Date.UTC(year, 0, 1, 0, 0, 0, 0);
    }

    protected resetToNextMonth(now: Date, count: number): number {
        const year: number = now.getFullYear();
        const month: number = now.getMonth();
        return Date.UTC(year, month + count, 1, 0, 0, 0, 0); // First day of the next month at midnight
    }

    protected resetToNextDay(now: Date): number {
        const year: number = now.getFullYear();
        const month: number = now.getMonth();
        const day: number = now.getDate();
        return Date.UTC(year, month, day + 1, 0, 0, 0, 0); // Midnight of the next day
    }

    protected resetToNextHour(now: Date): number {
        const year: number = now.getFullYear();
        const month: number = now.getMonth();
        const day: number = now.getDate();
        const hours: number = now.getHours();
        return Date.UTC(year, month, day, hours + 1, 0, 0, 0); // Next hour with 0 minutes, seconds, and ms
    }

    protected resetToNextMinute(now: Date): number {
        const year: number = now.getFullYear();
        const month: number = now.getMonth();
        const day: number = now.getDate();
        const hours: number = now.getHours();
        const minutes: number = now.getMinutes();
        return Date.UTC(year, month, day, hours, minutes + 1, 0, 0); // Next minute with 0 seconds and ms
    }

    protected adjustForDST(
        firstDay: Date,
        lastDay: Date,
        expectedDiff: number,
        increment: number,
        dateIncrement?: boolean,
        isDstEnd?: boolean
    ): number {
        if (!this.parent.dataOperation.hasDSTTransition(firstDay.getFullYear())) {
            return increment;
        }
        if (this.inconsistenceDstApplied) {
            return increment;
        }
        const dstAdjustment: number = increment - expectedDiff;
        if (lastDay.getTimezoneOffset() > firstDay.getTimezoneOffset() && dateIncrement) {
            this.dstIncreaseHour = true;
            if (this.fromDummyDate) {
                return expectedDiff;
            }
            return isDstEnd ? increment + (60 * 60 * 1000) : increment; // Add one hour for DST transition (spring forward);
        }
        if (dstAdjustment > 0) {
            increment -= dstAdjustment;
        }
        else if (dstAdjustment < 0) {
            increment += Math.abs(dstAdjustment);
        }
        if (expectedDiff - increment === 0) {
            return increment;
        }
        return increment;
    }

    protected isDateAffectedByDST(modifiedDate: Date): boolean {
        const date: Date = new Date(modifiedDate);
        const offsetAfter: number = date.getTimezoneOffset();
        for (let hoursBack: number = 1; hoursBack <= 3; hoursBack++) {
            const testDate: Date = new Date(date.getTime() - hoursBack * 60 * 60 * 1000);
            const offsetBefore: number = testDate.getTimezoneOffset();
            if (offsetBefore !== offsetAfter) {
                return true; // DST transition happened
            }
        }
        return false; // No DST transition detected
    }

    protected calculateQuarterEndDate(date: Date, count: number): Date {
        const month: number = date.getMonth();
        if (count === 3) {
            if (month >= 0 && month <= 2) {
                return new Date(date.getFullYear(), 3, 1);
            } else if (month >= 3 && month <= 5) {
                return new Date(date.getFullYear(), 6, 1);
            } else if (month >= 6 && month <= 8) {
                return new Date(date.getFullYear(), 9, 1);
            } else {
                return new Date(date.getFullYear() + 1, 0, 1);
            }
        }
        else{
            if (month >= 0 && month <= 5) {
                return new Date(date.getFullYear(), 6, 1);
            } else {
                return new Date(date.getFullYear() + 1, 0, 1);
            }
        }
    }

    public calculateTotalHours(mode: string, count: number): number {
        let totalHour: number = 0;
        switch (mode) {
        case 'Hour':
            totalHour = 1 * count;
            break;
        case 'Day':
            totalHour = 24 * count;
            break;
        case 'Week':
            totalHour = 7 * 24 * count;
            break;
        case 'Minutes':
            totalHour = count / 60;
            break;
        }
        return totalHour;
    }

    /**
     * Determines if a given date is a weekend or a non-working day.
     *
     * @param {Date} date - The date to check.
     * @returns {boolean} - Returns `true` if the specified date is a non-working day, otherwise `false`.
     *
     * This method checks if the day of the given date falls within the defined non-working days.
     * The non-working days are identified using the `nonWorkingDayIndex` from the parent configuration.
     */
    protected isWeekend(date: Date): boolean {
        const day: number = date.getDay();
        return this.parent.nonWorkingDayIndex.indexOf(day) !== -1;
    }

    /**
     * Method to find header cell was weekend or not
     *
     * @param {string} mode .
     * @param {string} tier .
     * @param {Date} day .
     * @returns {boolean} .
     */
    protected isWeekendHeaderCell(mode: string, tier: string, day: Date): boolean {
        return (mode === 'Day' || mode === 'Hour' || mode === 'Minutes') && (this.customTimelineSettings[tier as string].count === 1 ||
            mode === 'Hour' || mode === 'Minutes') &&
            this.parent.nonWorkingDayIndex.indexOf(day.getDay()) !== -1;
    }

    protected isNonWorkingDayHeader(mode: string, tier: string, day: Date): boolean {
        return (mode === 'Day' || mode === 'Hour' || mode === 'Minutes') &&
            this.parent.nonWorkingDayIndex.indexOf(day.getDay()) !== -1;
    }

    /**
     * Calculates the total number of non-working days between two given dates.
     *
     * @param {Date} startDate - The start date of the period to check for non-working days.
     * @param {Date} endDate - The end date of the period to check for non-working days.
     * @returns {number} - Returns the total count of non-working days between the specified dates.
     *
     * This method takes into account complete weeks and any additional days, calculating
     * non-working days within complete weeks based on the known non-working day indices.
     * It iterates through any extra days beyond complete weeks to check if they are non-working.
     */
    public calculateNonWorkingDaysBetweenDates(startDate: Date, endDate: Date): number {
        const MS_PER_DAY: number = 1000 * 60 * 60 * 24;
        // Calculate the total number of days
        const totalDays: number = Math.ceil((endDate.getTime() - startDate.getTime()) / MS_PER_DAY);
        // Calculate complete weeks and extra days
        const completeWeeks: number = Math.floor(totalDays / 7);
        const extraDays: number = totalDays % 7;
        // Calculate non-working days in complete weeks
        const nonWorkingDaysPerWeek: number = this.parent.nonWorkingDayIndex.length;
        let nonWorkingDaysCount: number = completeWeeks * nonWorkingDaysPerWeek;
        // Calculate the start day and remaining days after complete weeks
        const startDay: number = startDate.getDay();
        for (let i: number = 0; i < extraDays; i++) {
            const currentDay: number = (startDay + i) % 7;
            if (this.parent.nonWorkingDayIndex.indexOf(currentDay) !== -1) {
                nonWorkingDaysCount++;
            }
        }
        return nonWorkingDaysCount;
    }

    /**
     * Calculates a date by considering a given distance in pixels and excluding non-working days.
     *
     * This function takes into account the width of each day in the Gantt chart as well as non-working days to compute the resulting date from a specified pixel position.
     * It returns the date that corresponds to the pixel distance from `pStartDate`.
     *
     * @param {number} left - The distance in pixels from the start date to calculate the date.
     * @param {Date} pStartDate - The start date from which to calculate the resulting date.
     * @returns {Date} - Returns the calculated date excluding non-working days.
     */
    public calculateDateExcludingNonWorkingDays(left: number, pStartDate: Date): Date {
        const milliSecondsPerPixel: number = (24 * 60 * 60 * 1000) / this.parent.perDayWidth;
        const milliSecondsPerDay: number = (24 * 60 * 60 * 1000);
        const nonWorkingDays: number[] = this.parent.nonWorkingDayIndex;
        const totalDays: number = Math.ceil(left * milliSecondsPerPixel / milliSecondsPerDay);
        const totalDaysPerWeek: number = 7;
        const workingDaysPerWeek: number = totalDaysPerWeek - nonWorkingDays.length;

        // Calculate full weeks and extra days
        const fullWeeks: number = Math.floor(totalDays / workingDaysPerWeek);
        const extraDays: number = totalDays % workingDaysPerWeek;

        // Set the calculated date by adding full weeks
        const calculatedDate: Date = new Date(pStartDate);
        calculatedDate.setDate(calculatedDate.getDate() + fullWeeks * totalDaysPerWeek);

        // Process the remaining days
        let daysAdded: number = 0;
        while (daysAdded < extraDays) {
            calculatedDate.setDate(calculatedDate.getDate() + 1);
            if (nonWorkingDays.indexOf(calculatedDate.getDay()) === -1) {
                daysAdded++;
            }
        }
        return calculatedDate;
    }

    /**
     * To initialize the public property.
     *
     * @returns {void}
     * @private
     */
    protected initProperties(): void {
        this.timelineStartDate = null;
        this.timelineEndDate = null;
        this.totalTimelineWidth = 0;
        this.customTimelineSettings = null;
        this.parent.isTimelineRoundOff = this.isZoomToFit ? false : (this.parent.timelineSettings.viewEndDate !== 'auto'
            || this.parent.timelineSettings.viewStartDate !== 'auto' || !isNullOrUndefined(this.parent.projectStartDate)) ? false : true;
        if (this.parent.enablePersistence && this.parent.isLoad) {
            this.parent.timelineSettings = this.parent.currentZoomingLevel;
        }
    }
}
