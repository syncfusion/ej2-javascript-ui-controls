import { CalendarContext } from '../../base/calendar-context';
import { Gantt } from '../../base/gantt';
import { TimelineFormat, ZoomEventArgs, ZoomTimelineSettings } from '../../base/interface';
import { TimelineTierSettingsModel } from '../../models/timeline-settings-model';
import { createElement, extend, isNullOrUndefined } from '@syncfusion/ej2-base';
import { TimelineHeader } from './timeline-header';

/**
 * Timeline template construction, and the zoom actions that drive a rebuild.
 * Depth 3.
 *
 * One layer of the `Timeline` class, not a collaborator. `Timeline` extends the
 * top of this chain, so every member below is part of `Timeline` at runtime.
 * See ./timeline.ts for the full chain.
 */
export abstract class TimelineTemplate extends TimelineHeader {
    /**
     * To create timeline template .
     *
     * @param {string} tier .
     * @returns {string} .
     * @private
     */
    protected createTimelineTemplate(tier: string): HTMLElement {
        let isFirstCell: boolean = false;
        const parent: Gantt = this.parent;
        const parentTh: HTMLElement = createElement('th');
        let parentTr: HTMLElement;
        const mode: string = tier === 'topTier' ?
            parent.timelineModule.customTimelineSettings.topTier.unit :
            parent.timelineModule.customTimelineSettings.bottomTier.unit;
        const count: number = tier === 'topTier' ? parent.timelineModule.customTimelineSettings.topTier.count :
            parent.timelineModule.customTimelineSettings.bottomTier.count;
        const topTier: TimelineTierSettingsModel = parent.timelineModule.customTimelineSettings.topTier;
        const bottomTier: TimelineTierSettingsModel = parent.timelineModule.customTimelineSettings.bottomTier;
        let increment: number;
        let newTime: number;
        const leftValueForStartDate: number = (this.parent.enableTimelineVirtualization &&
            this.parent.ganttChartModule.scrollObject.element.scrollLeft !== 0)
            ? this.parent.ganttChartModule.scrollObject.getTimelineLeft() : null;
        const startDate: Date = (this.parent.enableTimelineVirtualization && !isNullOrUndefined(leftValueForStartDate))
            ? new Date((this.dateByLeftValue(leftValueForStartDate)).toString()) :
            new Date(this.parent.timelineModule.timelineStartDate.toString());
        const endDate: Date = new Date(this.timelineRoundOffEndDate.toString());
        const scheduleDateCollection: Date[] = [];
        const uniqueTimestamps: Set<number> = new Set<number>();
        let width: number = 0;
        const WidthForVirtualTable: number = this.parent.element.offsetWidth * 3;
        const hasDST: boolean = this.parent.dataOperation.hasDSTTransition(startDate.getFullYear());
        let dummystartDate: Date = new Date(2000, 0, 1, 0, 0, 0, 0);
        let loopEnd: boolean = false;
        this.isFirstLoop = true;
        do {
            //  to restict the creation of weekend element in UI
            if (!this.parent.timelineSettings.showWeekend && this.isNonWorkingDayHeader(mode, tier, startDate)) {
                increment = Math.abs(this.getIncrement(startDate, count, mode, isFirstCell, true));
                newTime = startDate.getTime() + increment;
                startDate.setTime(newTime);
                continue;
            }
            // PDf export collection
            let timelineCell: TimelineFormat = {};
            timelineCell.startDate = new Date(startDate.getTime());
            const incrementsDone: { [key: string]: number } = {};
            if ((mode === 'Month' || mode === 'Hour') && tier === 'bottomTier' && (count !== 1) && scheduleDateCollection.length === 0) {
                isFirstCell = true;
            }
            if (((mode === 'Hour') || (mode === 'Minutes' && count === 60) ||
                (topTier.unit === 'Hour' && bottomTier.unit === 'Minutes')) && hasDST) {
                const calculatedIteration: {
                    iterations: number;
                    dummystartDate: Date;
                } = this.calculateIteration(dummystartDate, startDate, mode, count);
                const iterations: number = calculatedIteration.iterations;
                dummystartDate.setTime(calculatedIteration.dummystartDate.getTime());
                for (let i: number = 0; i < iterations; i++) {
                    timelineCell = {};
                    timelineCell.startDate = new Date(startDate.getTime());
                    if (startDate.getHours() !== dummystartDate.getHours()) {
                        this.applyDstHour = true;
                    }
                    parentTr = this.getHeaterTemplateString(
                        new Date(startDate.toString()),
                        mode,
                        tier,
                        false,
                        count,
                        timelineCell,
                        isFirstCell,
                        dummystartDate
                    );
                    const formattedStartDate: Date = new Date(startDate.toString());
                    const timestamp: number = formattedStartDate.getTime();
                    if (!uniqueTimestamps.has(timestamp)) {
                        uniqueTimestamps.add(timestamp);
                        scheduleDateCollection.push(formattedStartDate);
                    }
                    const incrementResult: number = this.getIncrement(startDate, count, mode, isFirstCell, true);
                    let dummyDateIncrement: number = incrementResult;
                    if (mode === 'Minutes' || mode === 'Hour') {
                        if (this.dstIncreaseHour) {
                            this.fromDummyDate = true;
                            dummyDateIncrement = this.getIncrement(dummystartDate, count, mode, isFirstCell, true);
                            this.dstIncreaseHour = false;
                            this.fromDummyDate = false;
                        }
                        dummystartDate.setTime(dummystartDate.getTime() + dummyDateIncrement);
                        if (this.inconsistenceDstApplied) {
                            startDate.setTime(startDate.getTime() + incrementResult - 1800000);
                            this.inconsistenceDstApplied = false;
                        } else {
                            startDate.setTime(startDate.getTime() + incrementResult);
                        }
                    }
                    isFirstCell = false;
                    if (i === iterations - 1 && startDate.getHours() !== 0) {
                        startDate.setHours(0);
                    }
                    if (startDate.getHours() === 23 && startDate.getHours() !== dummystartDate.getHours()) {
                        startDate.setHours(startDate.getHours() - 1);
                    }
                    if (startDate >= endDate) {
                        /* eslint-disable-next-line */
                        parentTr = this.getHeaterTemplateString(scheduleDateCollection[scheduleDateCollection.length - 1], mode, tier, true, count, timelineCell);
                        loopEnd = true;
                    }
                    parentTh.appendChild(parentTr);
                    const tierCollection: TimelineFormat[] = tier === 'topTier' ? this.topTierCollection : this.bottomTierCollection;
                    timelineCell.endDate = new Date(startDate.getTime());
                    if (this.parent.pdfExportModule && this.parent.pdfExportModule.isPdfExport &&
                        this.parent.enableTimelineVirtualization) {
                        if (tier === 'topTier') {
                            this.pdfExportTopTierCollection.push(timelineCell);
                        }
                        else {
                            this.pdfExportBottomTierCollection.push(timelineCell);
                        }
                    }
                    else {
                        tierCollection.push(timelineCell);
                    }
                    width += timelineCell.width;
                    this.weekendEndDate = timelineCell.endDate >= endDate ? endDate : timelineCell.endDate;
                    if (loopEnd) {
                        loopEnd = false;
                        break;
                    }
                }
                this.applyDstHour = false;
                if (mode === 'Hour') {
                    incrementsDone.day = Math.floor((iterations * count) / 24);
                } else if (mode === 'Minutes') {
                    incrementsDone.day = Math.floor((iterations * count) / 1440);
                }
                dummystartDate = new Date(2000, 0, 1, 0, 0, 0, 0);
            } else {
                parentTr = this.getHeaterTemplateString(new Date(startDate.toString()), mode, tier, false, count,
                                                        timelineCell, isFirstCell);
                scheduleDateCollection.push(new Date(startDate.toString()));
                if (isFirstCell && mode === 'Month') {
                    newTime = this.calculateQuarterEndDate(startDate, count).getTime();
                } else {
                    increment = Math.abs(this.getIncrement(startDate, count, mode, isFirstCell, true));
                    newTime = startDate.getTime() + increment;
                }
                isFirstCell = false;
                if (!this.parent.timelineSettings.showWeekend && mode === 'Day') {
                    let tempCount: number = 0;
                    const currentDay: Date = new Date(startDate);
                    // Adjust the start date to find the next working day
                    while (tempCount < count) {
                        currentDay.setHours(0, 0, 0, 0);
                        currentDay.setDate(currentDay.getDate() + 1);
                        // Check if the current day is a working day
                        if (this.parent.nonWorkingDayIndex.indexOf(currentDay.getDay()) === -1) {
                            // Increment tempCount if it's a working day
                            tempCount++;
                        }
                    }
                    newTime = currentDay.getTime();
                }
                startDate.setTime(newTime);
                if ((mode === 'Day' || mode === 'Month' || mode === 'Week') && hasDST) {
                    startDate.setHours(0, 0, 0, 0);
                }
                if (startDate >= endDate) {
                    /* eslint-disable-next-line */
                    parentTr = this.getHeaterTemplateString(scheduleDateCollection[scheduleDateCollection.length - 1], mode, tier, true, count, timelineCell);
                }
                parentTh.appendChild(parentTr);
                const tierCollection: TimelineFormat[] = tier === 'topTier' ? this.topTierCollection : this.bottomTierCollection;
                timelineCell.endDate = new Date(startDate.getTime());
                if (this.parent.pdfExportModule && this.parent.pdfExportModule.isPdfExport && this.parent.enableTimelineVirtualization) {
                    if (tier === 'topTier') {
                        this.pdfExportTopTierCollection.push(timelineCell);
                    }
                    else {
                        this.pdfExportBottomTierCollection.push(timelineCell);
                    }
                }
                else {
                    tierCollection.push(timelineCell);
                }
                width += timelineCell.width;
                this.weekendEndDate = timelineCell.endDate >= endDate ? endDate : timelineCell.endDate;
            }
        }
        while ((this.parent.enableTimelineVirtualization && (!this.parent.pdfExportModule ||
            this.parent.pdfExportModule && !this.parent.pdfExportModule.isPdfExport)) ? (width < WidthForVirtualTable) &&
            (startDate < endDate) : (startDate < endDate));
        return parentTh;
    }

    /**
     * To perform the zoom to fit operation in Gantt.
     *
     * @returns {void}
     * @private
     */
    public processZoomToFit(): void {
        const ganttChartModule: any = this.parent.ganttChartModule;
        const chartElement: HTMLElement = ganttChartModule && ganttChartModule.chartElement;
        if (isNullOrUndefined(chartElement)) {
            return;
        }
        if (this.parent.isReact) {
            this.parent['clearTemplate'](['TaskbarTemplate', 'ParentTaskbarTemplate', 'MilestoneTemplate', 'BaselineTemplate', 'TaskLabelTemplate', 'RightLabelTemplate', 'LeftLabelTemplate']);
        }
        this.isZoomIn = false;
        this.isZoomToFit = true;
        this.isZooming = false;
        this.isZoomedToFit = true;
        const previousTimeline: Object = {};
        if (this.parent.undoRedoModule && !this.parent.undoRedoModule['isUndoRedoPerformed'] && this.parent['isUndoRedoItemPresent']('ZoomToFit')) {
            if (this.parent.undoRedoModule['redoEnabled']) {
                this.parent.undoRedoModule['disableRedo']();
            }
            this.parent.undoRedoModule['createUndoCollection']();
            previousTimeline['action'] = 'ZoomToFit';
            previousTimeline['previousTimelineStartDate'] = extend([], [], [this.parent.cloneProjectStartDate], true)[0];
            previousTimeline['previousTimelineEndDate'] = extend([], [], [this.parent.cloneProjectEndDate], true)[0];
            previousTimeline['previousZoomingLevel'] = extend({}, {}, this.parent.currentZoomingLevel, true);
            (this.parent.undoRedoModule['getUndoCollection'][this.parent.undoRedoModule['getUndoCollection'].length - 1] as Object) = previousTimeline;
        }
        if (!this.parent.zoomingProjectStartDate) {
            this.parent.zoomingProjectStartDate = this.parent.cloneProjectStartDate;
            this.parent.zoomingProjectEndDate = this.parent.cloneProjectEndDate;
        }
        this.parent.cloneTimelineStartDate = new Date(this.parent.cloneProjectStartDate);
        this.parent.cloneTimelineEndDate = new Date(this.parent.cloneProjectEndDate);
        let totalDays: number;
        let nonWorkingDays: number = 0;
        if (!this.parent.timelineSettings.showWeekend) {
            nonWorkingDays = this.calculateNonWorkingDaysBetweenDates(this.parent.cloneTimelineStartDate, this.parent.cloneTimelineEndDate);
        }
        const timeDifference: number = (this.parent.cloneTimelineEndDate.getTime() - this.parent.cloneTimelineStartDate.getTime());
        totalDays = (timeDifference / (1000 * 3600 * 24));
        totalDays = totalDays - nonWorkingDays;
        const chartWidth: number = chartElement.offsetWidth;
        const perDayWidth: number = chartWidth / totalDays;
        let zoomingLevel: ZoomTimelineSettings;
        let firstValue: ZoomTimelineSettings;
        let secondValue: ZoomTimelineSettings;
        const zoomingCollections: ZoomTimelineSettings[] = [...this.parent.zoomingLevels];
        const sortedCollectons: ZoomTimelineSettings[] = zoomingCollections.sort((a: ZoomTimelineSettings, b: ZoomTimelineSettings) =>
            (!a.perDayWidth && !b.perDayWidth ? 0 : (a.perDayWidth < b.perDayWidth) ? 1 : -1));
        if (perDayWidth === 0) { // return when the Gantt chart is not in viewable state.
            return;
        }
        for (let i: number = 0; i < sortedCollectons.length; i++) {
            firstValue = sortedCollectons[i as number];
            if (i === sortedCollectons.length - 1) {
                zoomingLevel = sortedCollectons[i as number];
                break;
            } else {
                secondValue = sortedCollectons[i + 1];
            }
            if (perDayWidth >= firstValue.perDayWidth) {
                zoomingLevel = sortedCollectons[i as number];
                break;
            }
            if (perDayWidth < firstValue.perDayWidth && perDayWidth > secondValue.perDayWidth) {
                zoomingLevel = sortedCollectons[i + 1];
                break;
            }
        }
        const newTimeline: ZoomTimelineSettings = extend({}, {}, zoomingLevel, true);
        if (isNullOrUndefined(this.parent.projectStartDate)) {
            this.roundOffDateToZoom(this.parent.cloneTimelineStartDate, true, perDayWidth, newTimeline.bottomTier.unit, zoomingLevel);
        }
        if (isNullOrUndefined(this.parent.projectEndDate)) {
            this.roundOffDateToZoom(this.parent.cloneTimelineEndDate, false, perDayWidth, newTimeline.bottomTier.unit, zoomingLevel);
        }
        const numberOfCells: number = this.calculateNumberOfTimelineCells(newTimeline);
        const scrollHeight: number = this.parent.ganttChartModule.scrollElement.offsetHeight - 17; //17 is horizontal scrollbar width
        const contentHeight: number = this.parent.ganttChartModule.chartBodyContent.offsetHeight - 1;
        const emptySpace: number = contentHeight <= scrollHeight ? 0 : 17;
        newTimeline.timelineUnitSize = Math.abs((chartWidth - emptySpace)) / numberOfCells;
        const args: ZoomEventArgs = {
            requestType: 'beforeZoomToProject',
            timeline: newTimeline
        };
        if (this.parent.toolbarModule) {
            this.parent.toolbarModule.enableItems([this.parent.controlId + '_zoomin', this.parent.controlId + '_zoomout'], true);
        }
        this.parent.trigger('actionBegin', args);
        if (!args.cancel) {
            this.parent['showLoadingIndicator']();
            this.changeTimelineSettings(newTimeline);
            // Persist the custom zoom-to-fit timeline so it survives persistence reloads
            this.parent.currentZoomingLevel = extend({}, {}, newTimeline, true);
            this.parent.isTimelineRoundOff = isNullOrUndefined(this.parent.projectStartDate) ? true : false;
        }
        this.isZoomToFit = false;
        this.updateTimelineSettingsAfterZooming();
    }

    /**
     * To validate project start date and end date.
     *
     * @returns {void} .
     * @private
     */
    protected roundOffDays(): void {
        let startDate: Date = this.parent.cloneTimelineStartDate;
        let endDate: Date = this.parent.cloneTimelineEndDate;
        const tierMode: string = this.topTier === 'None' ? this.bottomTier : this.topTier;
        const calendarContext: CalendarContext = this.parent.defaultCalendarContext;
        if (this.parent.isTimelineRoundOff) {
            if (tierMode === 'Year') {
                startDate = new Date(startDate.getFullYear(), 0, 1);
                endDate = new Date(endDate.getFullYear(), 11, 31);
            } else if (tierMode === 'Month') {
                startDate = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
                endDate = new Date(endDate.getFullYear(), endDate.getMonth() + 1, 0);
            } else if (tierMode === 'Week') {
                const dayIndex: number = !isNullOrUndefined(this.customTimelineSettings.weekStartDay) ?
                    this.parent.timelineModule.customTimelineSettings.weekStartDay : 0;
                let roundOffStartDate: number = startDate.getDay() < dayIndex ?
                    (startDate.getDate()) - (7 - dayIndex + startDate.getDay()) :
                    (startDate.getDate()) - startDate.getDay() + dayIndex;
                if (!this.parent.timelineSettings.showWeekend) {
                    while (this.isWeekend(new Date(startDate.getFullYear(), startDate.getMonth(), roundOffStartDate))) {
                        roundOffStartDate++;
                    }
                }
                startDate.setDate(roundOffStartDate);
                const first: number = endDate.getDate() - endDate.getDay();
                const last: number = first + 6 + dayIndex;
                endDate.setDate(last);
            }
            if (tierMode === 'Hour') {
                startDate.setMinutes(0);
            } else if (tierMode === 'Minutes') {
                startDate.setSeconds(0);
            } else {
                startDate.setHours(0, 0, 0, 0);
            }
            startDate = this.parent.dataOperation['getNextWorkingDay'](startDate, calendarContext);
            endDate = this.parent.dataOperation['getNextWorkingDay'](endDate, calendarContext);
            // CR-1028185: Fix for unscheduled tasks without projectStartDate.
            // When timeline start overlaps with task start (especially Monday case),
            // move timeline 1 day backward to ensure visibility of SS dependency, Milestone tasks.
            // Comparing task's minimium startdate vs timelineStarte date is same.
            if (this.parent.allowUnscheduledTasks && !this.parent.projectStartDate &&
                this.parent.dataOperation['isHavingUnscheduledTaskOnLoad'] &&
                (this.parent.cloneTimelineStartDate && this.parent.cloneProjectStartDate &&
                this.parent.cloneTimelineStartDate.getTime() === this.parent.cloneProjectStartDate.getTime())) {
                const minTaskDate: Date = this.parent.cloneTimelineStartDate;
                // Ensure timeline does not overlap with earliest task start
                if (minTaskDate && startDate && startDate.getTime() >= minTaskDate.getTime()) {
                    let adjustedStart: Date = new Date(minTaskDate);
                    // Adjust backward by one unit depending on tier
                    if (tierMode === 'Hour') {
                        adjustedStart.setHours(adjustedStart.getHours() - 1);
                    } else if (tierMode === 'Minutes') {
                        adjustedStart.setMinutes(adjustedStart.getMinutes() - 1);
                    } else {
                        adjustedStart.setDate(adjustedStart.getDate() - 1);
                    }
                    // Adjust to previous working day if weekends are excluded
                    if (this.parent.dataOperation['getPreviousWorkingDay'] && !this.parent.includeWeekend) {
                        adjustedStart = this.parent.dataOperation['getPreviousWorkingDay'](adjustedStart, calendarContext);
                    }
                    startDate = adjustedStart;
                    this.parent.cloneTimelineStartDate = startDate;
                }
            }
        }
        this.timelineStartDate = startDate;
        this.timelineEndDate = endDate;
        this.timelineRoundOffEndDate = this.getTimelineRoundOffEndDate(this.timelineEndDate);
        if (this.parent.isLoad && this.parent.enableInfiniteTimelineScroll) {
            this.initialTimelineStartDate = this.timelineStartDate;
            this.initialTimelineEndDate = this.timelineRoundOffEndDate;
        }
    }

    /**
     * Function used to perform Zoomin and Zoomout actions in Gantt control.
     *
     * @param {boolean} isZoomIn .
     * @private
     * @returns {void}
     */
    public processZooming(isZoomIn: boolean): void {
        if (this.parent.isReact) {
            this.parent['clearTemplate'](['TaskbarTemplate', 'ParentTaskbarTemplate', 'MilestoneTemplate', 'BaselineTemplate', 'TaskLabelTemplate', 'RightLabelTemplate', 'LeftLabelTemplate']);
        }
        this.isZoomToFit = this.isZoomedToFit = false;
        this.updateUndoRedo(isZoomIn);
        if (!this.parent['isProjectDateUpdated']) {
            this.parent.dateValidationModule.calculateProjectDates();
        }
        if (this.parent.zoomingProjectStartDate) {
            this.parent.cloneProjectStartDate = this.parent.zoomingProjectStartDate;
            this.parent.cloneProjectEndDate = this.parent.zoomingProjectEndDate;
        }
        this.parent.zoomingProjectStartDate = this.parent.zoomingProjectEndDate = null;
        const currentZoomingLevel: number = this.checkCurrentZoomingLevel();
        this.isZoomIn = isZoomIn;
        this.isZoomOut = !isZoomIn;
        this.isZooming = true;
        let currentLevel: number = this.getZoomLevel(currentZoomingLevel, isZoomIn);
        this.updateToolbar(currentLevel, isZoomIn);
        currentLevel = this.parent.zoomingLevels.findIndex((tempLevel: ZoomTimelineSettings) => {
            return tempLevel.level === currentLevel;
        });
        let newTimeline: ZoomTimelineSettings = this.parent.zoomingLevels[currentLevel as number];
        const args: ZoomEventArgs = {
            requestType: isZoomIn ? 'beforeZoomIn' : 'beforeZoomOut',
            timeline: newTimeline,
            cancel: false
        };
        this.parent.trigger('actionBegin', args);
        if (!args.cancel) {
            this.parent['showLoadingIndicator']();
            newTimeline = args.timeline;
            this.changeTimelineSettings(newTimeline);
        }
        this.isZooming = false;
        this.updateTimelineSettingsAfterZooming();
    }

    /**
     * To validate timeline properties.
     *
     * @returns {void}
     * @private
     */
    protected processTimelineProperty(): void {

        this.customTimelineSettings.topTier.count = (this.topTier === 'None') ?
            1 : this.validateCount(this.customTimelineSettings.topTier.unit, this.customTimelineSettings.topTier.count, 'topTier');
        this.customTimelineSettings.bottomTier.count = this.customTimelineSettings.bottomTier.unit === 'None' ?
            1 : this.validateCount(this.customTimelineSettings.bottomTier.unit, this.customTimelineSettings.bottomTier.count, 'bottomTier');
        this.customTimelineSettings.bottomTier.format = this.validateFormat(
            this.customTimelineSettings.bottomTier.unit, this.customTimelineSettings.bottomTier.format);
        this.customTimelineSettings.topTier.format = this.validateFormat(this.topTier, this.customTimelineSettings.topTier.format);
        this.customTimelineSettings.weekStartDay = this.customTimelineSettings.weekStartDay >= 0 &&
            this.customTimelineSettings.weekStartDay <= 6 ? this.customTimelineSettings.weekStartDay : 0;
        if (!(this.parent.pdfExportModule && this.parent.pdfExportModule.helper.exportProps &&
            this.parent.pdfExportModule.isPdfExport && this.parent.pdfExportModule.helper.exportProps.fitToWidthSettings.isFitToWidth)) {
            this.checkCurrentZoomingLevel();
        }
    }
}
