import { TimelineViewMode } from '../../base/enum';
import { Gantt } from '../../base/gantt';
import { ITimeSpanEventArgs, ZoomTimelineSettings } from '../../base/interface';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { TimelineIncrement } from './timeline-increment';

/**
 * Zoom-level selection and the per-tier cell counts each level implies. Depth 1.
 *
 * One layer of the `Timeline` class, not a collaborator. `Timeline` extends the
 * top of this chain, so every member below is part of `Timeline` at runtime.
 * See ./timeline.ts for the full chain.
 */
export abstract class TimelineZoom extends TimelineIncrement {
    /**
     * @param {string} unit .
     * @param {number} count .
     * @param {string} tier .
     * @returns {number} .
     * @private
     */
    protected getCurrentZoomingLevel(unit: string, count: number, tier?: string): number {
        let level: number;
        let currentZoomCollection: ZoomTimelineSettings;
        let checkSameCountLevels: ZoomTimelineSettings[];
        let secondValue: ZoomTimelineSettings;
        let firstValue: ZoomTimelineSettings;
        if (!this.parent.zoomingLevels.length) {
            this.parent.zoomingLevels = this.parent.getZoomingLevels();
        }
        let sameUnitLevels: ZoomTimelineSettings[] = this.parent.zoomingLevels.filter((tempLevel: ZoomTimelineSettings) => {
            if (tier === 'bottomTier') {
                return tempLevel.bottomTier.unit === unit;
            } else {
                return tempLevel.topTier.unit === unit;
            }
        });
        if (sameUnitLevels.length === 0) {
            const closestUnit: string = this.getClosestUnit(unit, '', false);
            sameUnitLevels = this.parent.zoomingLevels.filter((tempLevel: ZoomTimelineSettings) => {
                if (tier === 'bottomTier') {
                    return tempLevel.bottomTier.unit === closestUnit;
                } else {
                    return tempLevel.topTier.unit === closestUnit;
                }
            });
        }
        const sortedUnitLevels: ZoomTimelineSettings[] = sameUnitLevels.sort((a: ZoomTimelineSettings, b: ZoomTimelineSettings)  =>  {
            if (tier === 'bottomTier') {
                return (!a.bottomTier.count || !b.bottomTier.count) ? 0 : ((a.bottomTier.count < b.bottomTier.count) ? 1 : -1);
            } else {
                return (!a.topTier.count || !b.topTier.count) ? 0 : ((a.topTier.count < b.topTier.count) ? 1 : -1);
            }
        });
        for (let i: number = 0; i < sortedUnitLevels.length; i++) {
            firstValue = sortedUnitLevels[i as number];
            if (i === sortedUnitLevels.length - 1) {
                level = sortedUnitLevels[i as number].level;
                break;
            } else {
                secondValue = sortedUnitLevels[i + 1];
            }

            if (count >= firstValue[`${tier}`].count) {
                currentZoomCollection = sortedUnitLevels[i as number];
                checkSameCountLevels = sortedUnitLevels.filter((tempLevel: ZoomTimelineSettings) => {
                    if (tier === 'bottomTier') {
                        return tempLevel.bottomTier.count === currentZoomCollection.bottomTier.count;
                    } else {
                        return tempLevel.topTier.count === currentZoomCollection.topTier.count;
                    }
                });
                if (checkSameCountLevels.length > 1) {
                    level = this.checkCollectionsWidth(checkSameCountLevels);
                } else {
                    level = checkSameCountLevels[0].level;
                }
                break;
            } else if (count < firstValue[`${tier}`].count && count > secondValue[`${tier}`].count) {
                currentZoomCollection = sortedUnitLevels[i + 1];
                checkSameCountLevels = sortedUnitLevels.filter((tempLevel: ZoomTimelineSettings) => {
                    if (tier === 'bottomTier') {
                        return tempLevel.bottomTier.count === currentZoomCollection.bottomTier.count;
                    } else {
                        return tempLevel.topTier.count === currentZoomCollection.topTier.count;
                    }
                });
                if (checkSameCountLevels.length > 1) {
                    level = this.checkCollectionsWidth(checkSameCountLevels);
                } else {
                    level = checkSameCountLevels[0].level;
                }
                break;
            }
        }
        return level;
    }

    /**
     * To find the current zooming level of the Gantt control.
     *
     * @returns {void}
     * @private
     */
    public calculateZoomingLevelsPerDayWidth(): void {
        const collections: ZoomTimelineSettings[] = this.parent.zoomingLevels;
        for (let i: number = 0; i < collections.length; i++) {
            const perDayWidth: number =
                this.getPerDayWidth(
                    collections[i as number].timelineUnitSize,
                    collections[i as number].bottomTier.count,
                    collections[i as number].bottomTier.unit);
            collections[i as number].perDayWidth = perDayWidth;
        }
    }

    public updateTimelineAfterZooming(endDate: Date, resized: boolean): void {
        let timeDiff: number;
        let perDayWidth: number;
        let totWidth: number;
        let contentWidth: number;
        const contentElement: HTMLElement = this.parent.element.getElementsByClassName('e-chart-scroll-container e-content')[0] as HTMLElement;
        if (!isNullOrUndefined(contentElement) && !(this.parent.pdfExportModule && this.parent.pdfExportModule.isPdfExport)) {
            if (!this.parent.isLoad && this.parent.splitterModule && this.parent.splitterModule.splitterObject &&
                this.parent.splitterSettings.view === 'Chart') {
                contentWidth = contentElement['offsetWidth'] + this.parent.splitterModule.splitterObject['allPanes'][0].offsetWidth;
            }
            else {
                contentWidth = contentElement['offsetWidth'];
            }
            const contentHeight: number = contentElement['offsetHeight'];
            const scrollHeight: number = this.parent.element.getElementsByClassName('e-chart-rows-container')[0]['offsetHeight'];
            timeDiff = Math.abs(this.timelineStartDate.getTime() - endDate.getTime());
            timeDiff = timeDiff / (1000 * 3600 * 24);
            if (!this.parent.timelineSettings.showWeekend) {
                const nonWorking: number = this.calculateNonWorkingDaysBetweenDates(this.timelineStartDate, endDate);
                timeDiff = timeDiff - nonWorking;
            }
            if (this.bottomTier === 'None') {
                perDayWidth = this.getPerDayWidth(this.customTimelineSettings.timelineUnitSize,
                                                  this.customTimelineSettings.topTier.count, this.topTier);
            } else {
                perDayWidth = this.getPerDayWidth(this.customTimelineSettings.timelineUnitSize,
                                                  this.customTimelineSettings.bottomTier.count, this.bottomTier);
            }
            if (contentHeight < scrollHeight) {
                totWidth = (perDayWidth * timeDiff) + 17;
            } else {
                totWidth = (perDayWidth * timeDiff);
            }
            if (contentWidth >= totWidth) {
                let widthDiff: number = contentWidth - totWidth;
                if (!this.parent.timelineSettings.showWeekend) {
                    // Calculate extra working days needed based on remaining pixel width
                    const extraPixels: number = widthDiff;
                    const extraWorkingDays: number = Math.ceil(extraPixels / perDayWidth);
                    // Add working days to endDate skipping non-working day indices
                    let daysToAdd: number = 0;
                    let addedWorkingDays: number = 0;
                    const nonWorkingIdx: number[] = this.parent.nonWorkingDayIndex;
                    while (addedWorkingDays < extraWorkingDays) {
                        daysToAdd++;
                        const tempDate: Date = new Date(endDate.getTime());
                        tempDate.setDate(tempDate.getDate() + daysToAdd);
                        if (nonWorkingIdx.indexOf(tempDate.getDay()) === -1) {
                            addedWorkingDays++;
                        }
                    }
                    endDate.setDate(endDate.getDate() + daysToAdd);
                } else {
                    widthDiff = Math.round(widthDiff / perDayWidth);
                    endDate.setDate(endDate.getDate() + widthDiff);
                }
                this.parent.timelineModule.timelineEndDate = endDate;
                if (resized) {
                    this.parent.updateTimelineDates(this.timelineStartDate, this.timelineEndDate, this.parent.isTimelineRoundOff);
                }
            }
        }
    }

    /**
     * To validate timeline tier count.
     *
     * @param {string} mode .
     * @param {number} count .
     * @param {string} tier .
     * @returns {number} .
     * @private
     */
    protected validateCount(mode: string, count: number, tier: string): number {
        let tierCount: number = !isNullOrUndefined(count) && parseInt(count.toString(), 10) > 0 ? parseInt(count.toString(), 10) : 1;
        const timeDifference: number = Math.abs(this.timelineRoundOffEndDate.getTime() - this.timelineStartDate.getTime());
        let difference: number;
        switch (mode) {
        case 'Year':
            difference = Math.round((timeDifference / (1000 * 3600 * 24)) / (12 * 28));
            tierCount = tierCount <= difference ? tierCount : difference > 0 ? difference : 1;
            if (this.topTier !== 'None' && tier === 'bottomTier') {
                tierCount = this.validateBottomTierCount(mode, tierCount);
            }
            break;
        case 'Month':
            difference = Math.round((timeDifference / (1000 * 3600 * 24)) / 28);
            tierCount = tierCount <= difference ? tierCount : difference > 0 ? (difference + 1) : 1;
            if (this.topTier !== 'None' && tier === 'bottomTier') {
                tierCount = this.validateBottomTierCount(mode, tierCount);
            }
            break;
        case 'Week':
            difference = Math.round((timeDifference / (1000 * 3600 * 24)) / 7);
            tierCount = tierCount <= difference ? tierCount : difference > 0 ? difference : 1;
            if (this.topTier !== 'None' && tier === 'bottomTier') {
                tierCount = this.validateBottomTierCount(mode, tierCount);
            }
            break;
        case 'Day':
            difference = Math.round(timeDifference / (1000 * 3600 * 24));
            tierCount = tierCount <= difference ? tierCount : difference > 0 ? difference : 1;
            if (this.topTier !== 'None' && tier === 'bottomTier') {
                tierCount = this.validateBottomTierCount(mode, tierCount);
            }
            break;
        case 'Hour':
            difference = Math.round(timeDifference / (1000 * 3600));
            tierCount = tierCount <= difference ? tierCount : difference > 0 ? difference : 1;
            if (this.topTier !== 'None' && tier === 'bottomTier') {
                tierCount = this.validateBottomTierCount(mode, tierCount);
            }
            break;
        case 'Minutes':
            difference = Math.round(timeDifference / (1000 * 60));
            tierCount = tierCount <= difference ? tierCount : difference > 0 ? difference : 1;
            if (this.topTier !== 'None' && tier === 'bottomTier') {
                tierCount = this.validateBottomTierCount(mode, tierCount);
            }
            break;
        }
        if (count !== tierCount && this.isZooming && this.parent.toolbarModule && (tier === 'bottomTier' || this.isSingleTier)) {
            if (this.isZoomIn) {
                this.parent.toolbarModule.enableItems([this.parent.controlId + '_zoomin'], false);
            } else {
                this.parent.toolbarModule.enableItems([this.parent.controlId + '_zoomout'], false);
            }
        }
        return tierCount;
    }

    /**
     * Calculates the number of timeline cells required for a given timeline configuration.
     *
     * @param {ZoomTimelineSettings} newTimeline - The configuration settings for the timeline, including tier settings.
     * @returns {number} - Returns the calculated number of timeline cells based on the unit and count.
     *
     * The method determines the number of days between the project start and end dates, adjusts this value
     * by excluding non-working days if weekends are hidden, and calculates the number of timeline cells
     * that fit within this adjusted duration according to the specified timeline settings.
     */
    protected calculateNumberOfTimelineCells(newTimeline: ZoomTimelineSettings): number {
        const sDate: Date = new Date(this.parent.cloneTimelineStartDate.getTime());
        const eDate: Date = new Date(this.parent.cloneTimelineEndDate.getTime());
        this.parent.dateValidationModule['updateDateWithTimeZone'](sDate, eDate);
        let numberOfDays: number;
        let nonWorkingDays: number = 0;
        if (!this.parent.timelineSettings.showWeekend) {
            nonWorkingDays = this.calculateNonWorkingDaysBetweenDates(this.parent.cloneTimelineStartDate, this.parent.cloneTimelineEndDate);
        }
        numberOfDays = Math.abs((eDate.getTime() - sDate.getTime()) / (24 * 60 * 60 * 1000));
        numberOfDays -= nonWorkingDays;
        const count: number = newTimeline.bottomTier.count;
        const unit: string = newTimeline.bottomTier.unit;
        if (unit === 'Day') {
            return numberOfDays / count;
        } else if (unit === 'Week') {
            return (numberOfDays / count) / 7;
        } else if (unit === 'Month') {
            return (numberOfDays / count) / 28;
        } else if (unit === 'Year') {
            return (numberOfDays / count) / (12 * 28);
        } else if (unit === 'Hour') {
            return numberOfDays * (24 / count);
        } else {
            return numberOfDays * ((60 * 24) / count);
        }
    }

    /**
     * To calculate timeline width.
     *
     * @returns {void} .
     * @private
     */
    protected timelineWidthCalculation(): void {
        const timelineUnitSize: number = this.customTimelineSettings.timelineUnitSize;
        const bottomTierCount: number = this.customTimelineSettings.bottomTier.count;
        const topTierCount: number = this.customTimelineSettings.topTier.count;
        this.bottomTierCellWidth = timelineUnitSize;
        if (this.bottomTier === 'None') {
            this.parent.perDayWidth = this.getPerDayWidth(timelineUnitSize, topTierCount, this.topTier);
        } else {
            this.parent.perDayWidth = this.getPerDayWidth(timelineUnitSize, bottomTierCount, this.bottomTier);
        }
        this.topTierCellWidth = this.bottomTier !== 'None' ? this.topTier === 'Week' ?
            this.parent.perDayWidth * 7 : this.topTier === 'Hour' ?
                this.parent.perDayWidth / 24 : this.topTier === 'Minutes' ?
                    this.parent.perDayWidth / (24 * 60) : this.parent.perDayWidth : timelineUnitSize;
        this.topTierCellWidth = this.isSingleTier ? this.topTierCellWidth : this.topTierCellWidth * topTierCount;
    }

    /**
     * To validate time line unit.
     *
     * @returns {void}
     * @private
     */
    public processTimelineUnit(): void {
        const directProperty: string[] = ['timelineViewMode', 'timelineUnitSize', 'weekStartDay', 'weekendBackground'];
        const innerProperty: Object = {
            'topTier': ['unit', 'format', 'count', 'formatter'],
            'bottomTier': ['unit', 'format', 'count', 'formatter']
        };
        const tierUnits: string[] = ['Year', 'Month', 'Week', 'Day', 'Hour', 'Minutes'];
        this.customTimelineSettings = this.customTimelineSettings ? this.customTimelineSettings :
            this.extendFunction(this.parent.timelineSettings, directProperty, innerProperty);
        if ((tierUnits.indexOf(this.customTimelineSettings.topTier.unit) === -1) &&
            (tierUnits.indexOf(this.customTimelineSettings.bottomTier.unit) === -1)) {
            this.customTimelineSettings.topTier.unit = tierUnits.indexOf(this.customTimelineSettings.timelineViewMode) !== -1 ?
                this.customTimelineSettings.timelineViewMode : 'Week';
            this.customTimelineSettings.bottomTier.unit = tierUnits.indexOf(this.customTimelineSettings.topTier.unit) !== 5 ?
                tierUnits[tierUnits.indexOf(this.customTimelineSettings.topTier.unit) + 1] as TimelineViewMode : 'None';
        } else if ((tierUnits.indexOf(this.customTimelineSettings.topTier.unit) !== -1 &&
            tierUnits.indexOf(this.customTimelineSettings.bottomTier.unit) !== -1)
            && (tierUnits.indexOf(this.customTimelineSettings.topTier.unit) >
                tierUnits.indexOf(this.customTimelineSettings.bottomTier.unit))) {
            this.customTimelineSettings.bottomTier.unit = this.customTimelineSettings.topTier.unit;
        } else {
            this.customTimelineSettings.topTier.unit = tierUnits.indexOf(this.customTimelineSettings.topTier.unit) === -1 ?
                'None' : this.customTimelineSettings.topTier.unit;
            this.customTimelineSettings.bottomTier.unit = tierUnits.indexOf(this.customTimelineSettings.bottomTier.unit) === -1 ?
                'None' : this.customTimelineSettings.bottomTier.unit;
        }
        this.topTier = this.customTimelineSettings.topTier.unit;
        this.bottomTier = this.customTimelineSettings.bottomTier.unit;
        this.previousIsSingleTier = this.isSingleTier;
        this.isSingleTier = this.topTier === 'None' || this.bottomTier === 'None' ? true : false;
    }

    /**
     * To format date.
     *
     * @param {string} dayFormat .
     * @param {Date} data .
     * @param {Date} dummyStartDate .
     * @returns {string} .
     * @private
     */
    protected formatDateHeader(dayFormat: string, data: Date, dummyStartDate?: Date): string {
        const date: Date = new Date(data.getTime());
        let dateString: string;
        if (dayFormat === '') {
            dateString = this.parent.globalize.formatDate(date, { format: 'E' });
            if (this.parent.locale === 'zh') {
                dateString = dateString.slice(1);
            } else {
                if (this.parent.locale === 'ar') {
                    const dateStringValue: string = dateString;
                    dateString = dateStringValue;
                }else{
                    dateString = dateString.slice(0, 1);
                }
            }
        } else {
            dateString = this.parent.globalize.formatDate(date, { format: dayFormat });
            if (dummyStartDate) {
                dateString = this.updateHourInFormat(dayFormat, dateString, dummyStartDate.getHours()).updatedFormat;
            }
        }
        return dateString;
    }

    /**
     * To validate project start date and end date on editing action
     *
     * @param {string} type .
     * @param {string} isFrom .
     * @param {Date} startDate .
     * @param {Date} endDate .
     * @param {string} mode .
     * @returns {void} .
     * @private
     */
    public performTimeSpanAction(type: string, isFrom: string, startDate: Date, endDate: Date, mode?: string): void {
        this.isZoomedToFit = false;
        mode = !isNullOrUndefined(mode) ? mode : this.parent.timelineModule.topTier === 'None' ?
            this.parent.timelineModule.bottomTier : this.parent.timelineModule.topTier;
        const timelineStartDate: Date = new Date(this.parent.cloneTimelineStartDate.getTime());
        const timelineEndDate: Date = new Date(this.parent.cloneTimelineEndDate.getTime());
        if (isFrom !== 'publicMethod' && type === 'both') {
            this.updateScheduleDatesByToolBar(
                mode, 'prevTimeSpan', startDate, endDate);
            this.updateScheduleDatesByToolBar(
                mode, 'nextTimeSpan', new Date(this.parent.cloneTimelineStartDate.getTime()), endDate);
        } else {
            this.updateScheduleDatesByToolBar(
                mode, type, startDate, endDate);
        }
        const args: ITimeSpanEventArgs = this.timeSpanActionEvent('actionBegin', type, isFrom);
        if (!args.cancel) {
            this.restrictRender = true;
            this.performedTimeSpanAction = true;
            const previousScrollLeft: number = this.parent.ganttChartModule.scrollElement.scrollLeft;
            this.parent.updateTimelineDates(args.timelineStartDate, args.timelineEndDate, args.isTimelineRoundOff, isFrom);
            if (type === 'prevTimeSpan' && (isFrom === 'publicMethod' || isFrom === 'InfiniteScroll')) {
                this.parent.ganttChartModule.updateScrollLeft(0);
                this.parent.timelineModule.isZoomToFit = false;
            } else if (type === 'nextTimeSpan' && isFrom === 'publicMethod') {
                this.parent.ganttChartModule.updateScrollLeft(this.parent.enableTimelineVirtualization ?
                    this.wholeTimelineWidth : this.totalTimelineWidth);
                this.parent.timelineModule.isZoomToFit = false;
            } else if (type === 'nextTimeSpan' && isFrom === 'TaskbarEditing') {
                const currentScrollLeft: number = document.getElementsByClassName('e-chart-scroll-container e-content')[0].scrollLeft;
                this.parent.element.querySelector('.e-timeline-header-container').scrollLeft = currentScrollLeft;
                this.parent.timelineModule.isZoomToFit = false;
            }
            if ((isFrom === 'TaskbarEditing' || isFrom === 'InfiniteScroll') && this.parent.enableTimelineVirtualization && (this.wholeTimelineWidth > this.parent.element.offsetWidth * 3)) {
                this.parent.ganttChartModule.scrollObject.setScrollLeft(previousScrollLeft);
                this.parent.ganttChartModule.scrollObject.updateContent();
            }
            this.parent.timelineModule.timeSpanActionEvent('actionComplete', type, isFrom);
        } else {
            this.parent.cloneTimelineStartDate = timelineStartDate;
            this.parent.cloneTimelineEndDate = timelineEndDate;
        }
    }
}
