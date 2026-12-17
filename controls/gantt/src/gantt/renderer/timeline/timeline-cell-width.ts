import * as cls from '../../base/css-constants';
import { TimelineFormat, ZoomTimelineSettings } from '../../base/interface';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { TimelineDateCalculation } from './timeline-date-calculation';

/**
 * Pixel geometry of the timeline: per-day width, the span between two dates,
 * bottom-tier cell width and header height. Depth 0.
 *
 * One layer of the `Timeline` class, not a collaborator. `Timeline` extends the
 * top of this chain, so every member below is part of `Timeline` at runtime.
 * See ./timeline.ts for the full chain.
 */
export abstract class TimelineCellWidth extends TimelineDateCalculation {
    /**
     * To validate per day width.
     *
     * @param {number} timelineUnitSize .
     * @param {number} bottomTierCount .
     * @param {string} mode .
     * @returns {number} .
     * @private
     */
    protected getPerDayWidth(timelineUnitSize: number, bottomTierCount: number, mode: string): number {
        let perDayWidth: number;
        switch (mode) {
        case 'Year':
            perDayWidth = (timelineUnitSize / bottomTierCount) / (12 * 28);
            break;
        case 'Month':
            perDayWidth = (timelineUnitSize / bottomTierCount) / 28;
            break;
        case 'Week':
            perDayWidth = (timelineUnitSize / bottomTierCount) / 7;
            break;
        case 'Day':
            perDayWidth = timelineUnitSize / bottomTierCount;
            break;
        case 'Hour':
            perDayWidth = (24 / bottomTierCount) * timelineUnitSize;
            break;
        case 'Minutes':
            perDayWidth = ((60 * 24) / bottomTierCount) * timelineUnitSize;
            break;
        }
        return perDayWidth;
    }

    /**
     * To calculate last 'th' width.
     *
     * @param {string} mode .
     * @param {Date} scheduleWeeks .
     * @param {Date} endDate .
     * @param {TimelineFormat} timelineCell .
     * @param {boolean} isLast .
     * @returns {number} .
     * @private
     */
    /* eslint-disable-next-line */
    protected calculateWidthBetweenTwoDate(mode: string, scheduleWeeks: Date, endDate: Date, timelineCell?: TimelineFormat, isLast?: boolean): number {
        const sDate: Date = new Date(scheduleWeeks.getTime());
        const eDate: Date = new Date(endDate.getTime());
        this.parent.dateValidationModule['updateDateWithTimeZone'](sDate, eDate);
        const timeDifference: number = (eDate.getTime() - sDate.getTime());
        const totalDays: number = timeDifference / (1000 * 60 * 60 * 24);
        if (!this.parent.timelineSettings.showWeekend && (this.parent.currentZoomingLevel.bottomTier.unit === 'Day' ||
            this.parent.currentZoomingLevel.bottomTier.unit === 'Hour' || this.isZoomToFit)) {
            const totalWeeks: number = Math.floor(totalDays / 7);
            const completeWeekDays: number = totalWeeks * (7 - this.parent.nonWorkingDayIndex.length);
            const remainingDays: number = totalDays % 7;
            if (remainingDays > 1 || completeWeekDays > 1) {
                let additionalWorkingDays: number = 0;
                const currentDate: Date = new Date(sDate);

                for (let i: number = 0; i < remainingDays; i++) {
                    const dayOfWeek: number = currentDate.getDay();
                    if (this.parent.nonWorkingDayIndex.indexOf(dayOfWeek) === -1) {
                        additionalWorkingDays++;
                    }
                    currentDate.setDate(currentDate.getDate() + 1);
                }
                const workingDays  : number = completeWeekDays + additionalWorkingDays;
                return workingDays * this.parent.perDayWidth;
            }
            else if (this.isZoomToFit && isLast) {
                return timelineCell.width;
            }
            else {
                return totalDays * this.parent.perDayWidth;
            }
        }
        else {
            return totalDays * this.parent.perDayWidth;
        }
    }

    protected bottomTierCellWidthCalc(mode: string, zoomLevel: ZoomTimelineSettings, date: Date): number {
        let convertedMilliSeconds: number;
        switch (mode) {
        case 'Minutes':
            convertedMilliSeconds = zoomLevel.bottomTier.count * (60 * 1000);
            break;
        case 'Hour':
            convertedMilliSeconds = zoomLevel.bottomTier.count * (60 * 60 * 1000);
            break;
        case 'Week':
            convertedMilliSeconds = zoomLevel.bottomTier.count * (7 * 24 * 60 * 60 * 1000);
            break;
        case 'Day':
            convertedMilliSeconds = zoomLevel.bottomTier.count * (24 * 60 * 60 * 1000);
            break;
        case 'Month':
        {
            const daysInMonth: number = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
            convertedMilliSeconds = zoomLevel.bottomTier.count * (60 * 60 * 24 * daysInMonth * 1000);
            break;
        }
        case 'Year':
        {
            const daysInYear: number = (date.getFullYear() % 400 === 0 ||
            (date.getFullYear() % 100 !== 0 && date.getFullYear() % 4 === 0)) ? 366 : 365;
            convertedMilliSeconds = zoomLevel.bottomTier.count * (60 * 60 * 24 * daysInYear * 1000);
            break;
        }
        }
        return convertedMilliSeconds;
    }

    protected checkCollectionsWidth(checkSameLevels: ZoomTimelineSettings[]): number {
        const zoomLevels: ZoomTimelineSettings[] = checkSameLevels;
        const width: number = this.customTimelineSettings.timelineUnitSize;
        let level: number;
        let secondValue: ZoomTimelineSettings;
        let firstValue: ZoomTimelineSettings;
        const sortedZoomLevels: ZoomTimelineSettings[] = zoomLevels.sort((a: ZoomTimelineSettings, b: ZoomTimelineSettings) =>
            (a.timelineUnitSize < b.timelineUnitSize) ? 1 : -1);
        for (let i: number = 0; i < sortedZoomLevels.length; i++) {
            firstValue = sortedZoomLevels[i as number];
            if (i === sortedZoomLevels.length - 1) {
                level = sortedZoomLevels[i as number].level;
                break;
            } else {
                secondValue = sortedZoomLevels[i + 1];
            }
            if (width >= firstValue.timelineUnitSize) {
                level = sortedZoomLevels[i as number].level;
                break;
            } else if (width < firstValue.timelineUnitSize && width > secondValue.timelineUnitSize) {
                level = sortedZoomLevels[i + 1].level;
                break;
            }
        }
        return level;
    }

    /**
     * To create timeline header template.
     *
     * @returns {void}
     * @private
     */
    public updateTimelineHeaderHeight(): void {
        if (this.parent.timelineModule.isSingleTier) {
            this.parent.element.classList.add(cls.ganttSingleTimeline);
        } else {
            this.parent.element.classList.remove(cls.ganttSingleTimeline);
        }
        if (this.previousIsSingleTier !== this.isSingleTier) {
            let toolbarHeight: number = 0;
            if (!isNullOrUndefined(this.parent.toolbarModule) && !isNullOrUndefined(this.parent.toolbarModule.element)) {
                toolbarHeight = this.parent.toolbarModule.element.offsetHeight;
            }
            if (this.parent.aggregateModule && !isNullOrUndefined(this.parent.aggregates) && this.parent.aggregates.length > 0) {
                this.parent.ganttChartModule.scrollObject.
                    setHeight(this.parent.ganttHeight - this.parent.ganttChartModule.chartTimelineContainer.offsetHeight -
                    toolbarHeight - this.parent.rowHeight);
            }
            else {
                this.parent.ganttChartModule.scrollObject.
                    setHeight(this.parent.ganttHeight - this.parent.ganttChartModule.chartTimelineContainer.offsetHeight - toolbarHeight);
            }
        }
    }
}
