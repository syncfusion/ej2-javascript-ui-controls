import * as cls from '../../base/css-constants';
import { CriticalPath } from '../../actions/critical-path';
import { TaskbarEdit } from '../../actions/taskbar-edit';
import { Gantt } from '../../base/gantt';
import { IGanttData, ITimelineFormatter, TimelineFormat, ZoomEventArgs, ZoomTimelineSettings } from '../../base/interface';
import { append, createElement, extend, isNullOrUndefined } from '@syncfusion/ej2-base';
import { DataUtil } from '@syncfusion/ej2-data';
import { TimelineZoom } from './timeline-zoom';
import { isAggregateRow } from '../../base/utils';

/**
 * Header cell markup, edit-time timeline updates and infinite-scroll handling.
 * Depth 2.
 *
 * One layer of the `Timeline` class, not a collaborator. `Timeline` extends the
 * top of this chain, so every member below is part of `Timeline` at runtime.
 * See ./timeline.ts for the full chain.
 */
export abstract class TimelineHeader extends TimelineZoom {
    /**
     * To construct template string.
     *
     * @param {Date} scheduleWeeks .
     * @param {string} mode .
     * @param {string} tier .
     * @param {boolean} isLast .
     * @param {number} count .
     * @param {TimelineFormat} timelineCell .
     * @returns {string} .
     * @private
     */
    /* eslint-disable-next-line */
    protected getHeaterTemplateString(scheduleWeeks: Date, mode: string, tier: string, isLast: boolean, count?: number, timelineCell?: TimelineFormat, isFirstCell?: boolean, dummystartDate?: Date): HTMLElement{
        let parentTr: string = '';
        let template : NodeList;
        let timelineTemplate: Function = null;
        if (!isNullOrUndefined(this.parent.timelineTemplate)) {
            timelineTemplate = this.parent.chartRowsModule.templateCompiler(this.parent.timelineTemplate);
        }
        const format: string = tier === 'topTier' ?
            this.parent.timelineModule.customTimelineSettings.topTier.format :
            this.parent.timelineModule.customTimelineSettings.bottomTier.format;
        const formatter: string | ITimelineFormatter = tier === 'topTier' ?
            this.parent.timelineModule.customTimelineSettings.topTier.formatter :
            this.parent.timelineModule.customTimelineSettings.bottomTier.formatter;
        let thWidth: number;
        let increment: number = this.getIncrement(scheduleWeeks, count, mode, isFirstCell);
        if (!this.parent.timelineSettings.showWeekend && (((mode === 'Week' || mode === 'Month' || mode === 'Year') && tier === 'topTier' &&
            this.parent.currentZoomingLevel.bottomTier.unit === 'Day' || this.parent.currentZoomingLevel.bottomTier.unit === 'Hour') || this.isZoomToFit)) {
            const copyStartDate: Date = new Date(scheduleWeeks);
            const orginalDate: Date = new Date(scheduleWeeks);
            const enddate: Date = new Date(orginalDate.getTime() + increment);
            enddate.setHours(0, 0, 0, 0);
            const nonWorkingDay: number = this.calculateNonWorkingDaysBetweenDates(copyStartDate, enddate);
            increment = increment - (nonWorkingDay * 24 * 60 * 60 * 1000);
        }
        thWidth = Math.abs((increment / (1000 * 60 * 60 * 24)) * this.parent.perDayWidth);
        const cellWidth: number = thWidth;
        thWidth = isLast
            ? this.calculateWidthBetweenTwoDate(mode, scheduleWeeks, this.timelineRoundOffEndDate, timelineCell, isLast)
            : (isFirstCell && mode !== 'Hour')
                ? this.calculateWidthBetweenTwoDate(mode, scheduleWeeks, this.calculateQuarterEndDate(scheduleWeeks, count))
                : thWidth;
        if (this.isFirstLoop && this.parent.isInDst(scheduleWeeks) && scheduleWeeks.getHours() === 1 &&
            this.isDateAffectedByDST(scheduleWeeks)) {
            thWidth += this.parent.perDayWidth / 24;
        }
        this.isFirstLoop = false;
        const isWeekendCell: boolean = this.isWeekendHeaderCell(mode, tier, scheduleWeeks);
        const textClassName: string = tier === 'topTier' ? ' e-gantt-top-cell-text' : '';
        if (isFirstCell && scheduleWeeks.getHours() === 20 && count === 12 && tier === 'bottomTier' &&
        this.parent.timelineModule.customTimelineSettings.bottomTier.unit === 'Hour') {
            scheduleWeeks.setTime(scheduleWeeks.getTime() - (1000 * 60 * 60 * 20));
        }
        let displayDate: Date = new Date(scheduleWeeks);
        if (!this.parent.timelineSettings.showWeekend) {
            const isWeekend: boolean = this.isWeekend(displayDate);
            if (isWeekend) {
                while (this.parent.nonWorkingDayIndex.indexOf(displayDate.getDay()) !== -1) {
                    displayDate.setDate(displayDate.getDate() + 1);
                }
            }
        }
        else{
            displayDate = new Date(scheduleWeeks);
        }
        const date: string = isNullOrUndefined(formatter) ?
            this.parent.globalize.formatDate(displayDate, { format: this.parent.getDateFormat() }) :
            this.customFormat(displayDate, format, tier, mode, formatter);
        let value: string;
        if (this.applyDstHour) {
            value = (isNullOrUndefined(formatter) ? this.formatDateHeader(format, displayDate, dummystartDate) :
                this.customFormat(displayDate, format, tier, mode, formatter));
        } else {
            value = (isNullOrUndefined(formatter) ? this.formatDateHeader(format, displayDate) :
                this.customFormat(displayDate, format, tier, mode, formatter));
        }
        if (!isNullOrUndefined(timelineTemplate)) {
            const args: Object = {
                date: date,
                tier: tier,
                value: value
            };
            template = timelineTemplate(extend({}, args), this.parent, 'TimelineTemplate',
                                        this.parent.chartRowsModule.getTemplateID('TimelineTemplate'), false, undefined, null, this.parent['root']);
            const firstElement : HTMLElement = template[0] as HTMLElement;
            if (firstElement instanceof HTMLElement) {
                firstElement.setAttribute('data-tier', tier);
                firstElement.setAttribute('date', date);
                firstElement.setAttribute('value', value);
            }
        }
        const className: string = this.parent.timelineModule.isSingleTier ? cls.timelineSingleHeaderCell : cls.timelineTopHeaderCell;
        const weekendClass: string = isWeekendCell ? ' ' + cls.weekendHeaderCell : '';
        const th: HTMLElement = createElement('th', {
            className: `${className}${weekendClass}`,
            styles: `width:${thWidth}px;${isWeekendCell && this.customTimelineSettings.weekendBackground ? 'background-color:' + this.customTimelineSettings.weekendBackground + ';' : ''}`
        });
        if (isWeekendCell && this.parent.enableHover) {
            th.classList.add('e-weekend-cell-hover');
        }
        th.tabIndex = -1;
        th.setAttribute('aria-label', `${this.parent.localeObj.getConstant('timelineCell')} ${date}`);
        const div: HTMLElement = createElement('div', {
            className: `${cls.timelineHeaderCellLabel}${textClassName}`,
            styles: `width:${thWidth - 1}px;`
        });
        div.title = this.parent.timelineSettings.showTooltip ? date : '';
        div.textContent = value;
        div.setAttribute('data-tier', tier);
        if (this.parent.isReact && !isNullOrUndefined(template) && template.length > 0) {
            template[0]['style'].width = '100%';
            template[0]['style'].height = '100%';
        }
        if (!isNullOrUndefined(timelineTemplate) && !isNullOrUndefined(template) && template.length > 0) {
            append(template, th);
        } else {
            th.append(div);
        }
        /* eslint-disable-next-line */
        parentTr += th.outerHTML;

        if ((this.isSingleTier || tier === 'topTier') && !isLast) {
            this.totalTimelineWidth = this.totalTimelineWidth + thWidth;
        } else if ((this.isSingleTier || tier === 'topTier') && isLast) {
            this.totalTimelineWidth = (this.totalTimelineWidth - cellWidth) + thWidth;
        }
        // PDf export collection
        timelineCell.value = value;
        timelineCell.isWeekend = isWeekendCell;
        timelineCell.width = thWidth;
        return th;
    }

    /**
     * To validate project start date and end date.
     *
     * @param {IGanttData[]} tempArray .
     * @param {string} action .
     * @returns {void} .
     * @private
     */
    public updateTimeLineOnEditing(tempArray: IGanttData[][], action: string): void {
        if (tempArray[0].length >= 1)
        {
            for (let i: number = 0; i < tempArray.length; i++)
            {
                const temp: IGanttData[] = tempArray[parseInt(i.toString(), 10)];
                if (isAggregateRow(temp as IGanttData)) {
                    // Aggregate rows do not have ganttProperties and should be skipped from scheduling calculations.
                    continue;
                }
                const filteredStartDateRecord: IGanttData[] = temp.filter(
                    (pdc: IGanttData) => { return !isNullOrUndefined(pdc.ganttProperties.startDate); });
                const filteredEndDateRecord: IGanttData[] = temp.filter(
                    (pdc: IGanttData) => { return !isNullOrUndefined(pdc.ganttProperties.endDate); });
                let minStartDate: Date = filteredStartDateRecord.length > 0 ?
                    new Date(DataUtil.aggregates.min(filteredStartDateRecord, 'ganttProperties.startDate')) : null;
                const minEndDate: Date = filteredStartDateRecord.length > 0 ?
                    new Date(DataUtil.aggregates.min(filteredEndDateRecord, 'ganttProperties.endDate')) : null;
                let maxEndDate: Date = filteredEndDateRecord.length > 0 ?
                    new Date(DataUtil.aggregates.max(filteredEndDateRecord, 'ganttProperties.endDate')) : null;
                const validStartDate: Date = new Date(this.parent.dataOperation.checkStartDate(this.timelineStartDate).getTime());
                const validEndDate: Date = new Date(this.parent.dataOperation.checkEndDate(this.timelineEndDate).getTime());
                const maxStartLeft: number = isNullOrUndefined(minStartDate)
                    ? null
                    : this.parent.dataOperation.getTaskLeft(
                        minStartDate,
                        false,
                        filteredStartDateRecord[0].ganttProperties.calendarContext
                    );
                const maxEndLeft: number = isNullOrUndefined(maxEndDate)
                    ? null
                    : this.parent.dataOperation.getTaskLeft(
                        maxEndDate,
                        false,
                        filteredEndDateRecord[0].ganttProperties.calendarContext
                    );
                const validStartLeft: number = this.parent.dataOperation.getTaskLeft(
                    validStartDate,
                    false,
                    this.parent.defaultCalendarContext
                );
                const validEndLeft: number = this.parent.dataOperation.getTaskLeft(validEndDate, false, this.parent.defaultCalendarContext);
                let isChanged: string;
                const taskbarModule: TaskbarEdit = this.parent.editModule.taskbarEditModule;
                const startDate: number = filteredStartDateRecord.length > 0 ?
                    new Date(DataUtil.aggregates.min(filteredStartDateRecord, 'ganttProperties.startDate')).setHours(0, 0, 0, 0) : null;
                const timelineStartDate: number = new Date(this.timelineStartDate.getTime()).setHours(0, 0, 0, 0);
                if (!isNullOrUndefined(maxStartLeft) && (((((!isNullOrUndefined(taskbarModule)) && ((taskbarModule.taskBarEditAction && taskbarModule.taskBarEditAction !== 'RightResizing') || isNullOrUndefined(taskbarModule.taskBarEditAction)))) &&
                   (startDate <= timelineStartDate))) && (maxStartLeft < this.bottomTierCellWidth || maxStartLeft <= validStartLeft)) {
                    isChanged = 'prevTimeSpan';
                    minStartDate = minStartDate > this.timelineStartDate ? this.timelineStartDate : minStartDate;
                } else {
                    minStartDate = this.timelineStartDate;
                }
                if (!isNullOrUndefined(maxEndLeft) && (maxEndLeft >= ((this.parent.enableTimelineVirtualization ?
                    this.wholeTimelineWidth : this.totalTimelineWidth) - this.bottomTierCellWidth) &&
                    maxEndLeft > validEndLeft)) {
                    isChanged = isChanged === 'prevTimeSpan' ? 'both' : 'nextTimeSpan';
                    maxEndDate = maxEndDate < this.timelineEndDate ? this.timelineEndDate : maxEndDate;
                } else {
                    maxEndDate = this.timelineEndDate;
                }
                if (isChanged) {
                    this.performTimeSpanAction(isChanged, action, minStartDate, maxEndDate);
                } else if (!isNullOrUndefined(temp[0].ganttProperties.segments)) {
                    this.parent.dataOperation.updateWidthLeft(temp[0]);
                }
                if (!isNullOrUndefined(minStartDate) && !isNullOrUndefined(minEndDate) && minEndDate <= minStartDate && (action === 'CellEditing' || action === 'DialogEditing') && this.parent.allowUnscheduledTasks){
                    minStartDate = new Date(Math.min(minStartDate.getTime(), minEndDate.getTime()));
                    minStartDate = new Date(Math.min(minStartDate.getTime(), this.timelineStartDate.getTime()));
                    this.performTimeSpanAction('prevTimeSpan', action, minStartDate, maxEndDate);
                } else if (isNullOrUndefined(minEndDate) && minEndDate <= minStartDate && (action === 'CellEditing' || action === 'DialogEditing') && this.parent.allowUnscheduledTasks && tempArray[0].length === 1 &&
                !isNullOrUndefined(tempArray[0][0].ganttProperties.endDate) && (isNullOrUndefined(temp[0].ganttProperties.startDate) &&
                temp[0].ganttProperties.endDate <= this.timelineStartDate)) {
                    minStartDate = new Date(Math.min(tempArray[0][0].ganttProperties.endDate.getTime(), minStartDate.getTime()));
                    this.performTimeSpanAction('prevTimeSpan', action, minStartDate, maxEndDate);
                }
                this.parent.cloneProjectStartDate = minStartDate;
                this.parent.cloneProjectEndDate = maxEndDate;
                break;
            }
        }
    }

    /**
     * To change the timeline settings property values based upon the Zooming levels.
     *
     * @param {ZoomTimelineSettings} newTimeline .
     * @returns {void}
     * @private
     */
    protected changeTimelineSettings(newTimeline: ZoomTimelineSettings): void {
        if (this.isZoomToFit || this.isZooming) {
            this.isSingleTier = this.customTimelineSettings.topTier.unit === 'None' || this.customTimelineSettings.bottomTier.unit === 'None' ? true : false;
        }
        else {
            this.isSingleTier = newTimeline.topTier.unit === 'None' || newTimeline.bottomTier.unit === 'None' ? true : false;
        }
        const skipProperty: string = this.isSingleTier ?
            this.customTimelineSettings.topTier.unit === 'None' ?
                'topTier' : 'bottomTier' : null;
        Object.keys(this.customTimelineSettings).forEach((property: string) => {
            if (property !== skipProperty) {
                this.customTimelineSettings[property as string] = (typeof newTimeline[property as string] === 'object'
                    && !isNullOrUndefined(newTimeline[property as string])) ?
                    Object.assign({}, newTimeline[property as string]) : newTimeline[property as string];
            } else {
                const value: string = property === 'topTier' ? 'bottomTier' : 'topTier';
                const assignValue: string = 'bottomTier';
                if ( newTimeline[`${assignValue}`].unit !== 'None') {
                    this.customTimelineSettings[value as string] = Object.assign({}, newTimeline[assignValue as string]);
                }
            }
        });
        this.parent.isTimelineRoundOff = this.isZoomToFit ? false : (this.parent.timelineSettings.viewEndDate !== 'auto' ||
            this.parent.timelineSettings.viewStartDate !== 'auto'
            || !isNullOrUndefined(this.parent.projectStartDate)) ? false : true;
        this.processTimelineUnit();
        this.parent.updateTimelineDates(
            this.parent.cloneTimelineStartDate, this.parent.cloneTimelineEndDate, this.parent.isTimelineRoundOff);
        const criticalModule: CriticalPath  = this.parent.criticalPathModule;
        if (this.parent.enableCriticalPath && criticalModule && criticalModule.criticalPathCollection) {
            criticalModule.criticalConnectorLine(criticalModule.criticalPathCollection, criticalModule.detailPredecessorCollection,
                                                 true, criticalModule.predecessorCollectionTaskIds);
        }
        if (this.isZooming || this.isZoomToFit) {
            const args: ZoomEventArgs = {
                requestType: this.isZoomIn ? 'AfterZoomIn' : this.isZoomToFit ? 'AfterZoomToProject' : 'AfterZoomOut',
                timeline: this.parent.currentZoomingLevel
            };
            this.parent.trigger('actionComplete', args);
            this.parent['hideLoadingIndicator']();
        }
        const tier: string = this.topTier === 'None' ? 'bottomTier' : 'topTier';
        if (this.parent.enableTimelineVirtualization && (!this.parent.pdfExportModule || this.parent.pdfExportModule
            && !this.parent.pdfExportModule.isPdfExport)) {
            this.wholeTimelineWidth = this.calculateWidthBetweenTwoDate(tier, this.parent.timelineModule.timelineStartDate,
                                                                        this.parent.timelineModule.timelineEndDate);
            if (this.wholeTimelineWidth <= this.totalTimelineWidth) {
                this.wholeTimelineWidth = this.totalTimelineWidth;
            }
            // Handled zoomtofit horizontal scrollbar hide while performing different zooming levels in browser at virtualtimeline mode-Task(919516)
            if (this.isZoomToFit) {
                this.clientWidthDifference = Math.abs(this.wholeTimelineWidth - this.parent.element.getElementsByClassName('e-chart-scroll-container e-content')[0].clientWidth) + 1;
                this.parent.element.querySelectorAll('.e-chart-scroll-container')[0].querySelector('.e-virtualtrack')['style'].width = (this.wholeTimelineWidth - this.clientWidthDifference) + 'px';
                if (!isNullOrUndefined(this.parent.element.querySelectorAll('.e-timeline-header-container')[0].querySelector('.e-virtualtrack'))) {
                    this.parent.element.querySelectorAll('.e-timeline-header-container')[0].querySelector('.e-virtualtrack')['style'].width = (this.wholeTimelineWidth - this.clientWidthDifference) + 'px';
                }
            }
            else {
                this.parent.element.querySelectorAll('.e-chart-scroll-container')[0].querySelector('.e-virtualtrack')['style'].width = this.wholeTimelineWidth + 'px';
                if (!isNullOrUndefined(this.parent.element.querySelectorAll('.e-timeline-header-container')[0].querySelector('.e-virtualtrack'))) {
                    this.parent.element.querySelectorAll('.e-timeline-header-container')[0].querySelector('.e-virtualtrack')['style'].width = this.wholeTimelineWidth + 'px';
                }
            }
            this.parent.ganttChartModule.updateWidthAndHeight();
        }
    }

    public handleInfiniteTimelineScroll(direction: 'left' | 'right'): void {
        // Check if infinite timeline scrolling is enabled
        if (!this.parent.enableInfiniteTimelineScroll) {
            return;
        }

        const scrollElement: HTMLElement = this.parent.ganttChartModule.scrollElement;
        if (!scrollElement) {
            return;
        }

        // Get scroll dimensions
        const scrollLeft: number = scrollElement.scrollLeft;
        const scrollWidth: number = scrollElement.scrollWidth;
        const clientWidth: number = scrollElement.clientWidth;

        // Determine whether to load next/previous timespan
        let shouldTrigger: boolean = false;
        // Check if scroll has reached the end (with a small threshold of 10px for tolerance)
        const scrollThreshold: number = 10;
        if (direction === 'right') {
            if (this.parent.enableRtl) {
                // In RTL mode, scrollLeft is negative and increases in absolute value when scrolling left
                // When scrolled to the end (rightmost in visual RTL), Math.abs(scrollLeft) approaches (scrollWidth - clientWidth)
                shouldTrigger = Math.abs(scrollLeft) >= (scrollWidth - clientWidth - scrollThreshold);
            } else {
                // In LTR mode, scrollLeft is positive and increases when scrolling right
                shouldTrigger = (scrollWidth - scrollLeft - clientWidth) <= scrollThreshold;
            }
        } else {
            if (this.parent.enableRtl) {
                // In RTL mode: negative scrollLeft values. When near start (scrolling to the right visually),
                // scrollLeft approaches 0 from negative side
                shouldTrigger = Math.abs(scrollLeft) < scrollThreshold;
            } else {
                // In LTR mode: positive scrollLeft. When near start, scrollLeft is small
                shouldTrigger = scrollLeft < scrollThreshold;
            }
        }
        if (shouldTrigger) {
            this.performTimeSpanAction(
                direction === 'right' ? 'nextTimeSpan' : 'prevTimeSpan',
                'InfiniteScroll',
                new Date(this.parent.cloneTimelineStartDate.getTime()),
                new Date(this.parent.cloneTimelineEndDate.getTime())
            );
        }
        // Store current scroll position for next iteration
        this.lastScrollLeftPosition = scrollLeft;
    }

    public adjustEndDateToFillChart(spliterResize: boolean ): void {
        if (isNullOrUndefined(this.parent.ganttChartModule) ||
            isNullOrUndefined(this.parent.ganttChartModule.chartElement)) {
            return;
        }
        const chartWidth: number = this.parent.ganttChartModule.chartElement.offsetWidth;
        const perDayWidth: number = this.parent.perDayWidth;
        let endDate: Date = this.parent.cloneTimelineEndDate;
        // Timeline end date is less than timeline start date
        const startDate: Date = this.parent.cloneTimelineStartDate;
        const setEndDate: (date: Date) => void = (date: Date) => { this.parent.cloneTimelineEndDate = date; };
        const isAutoEnd: boolean = !this.parent.timelineSettings.viewEndDate ||
            (typeof this.parent.timelineSettings.viewEndDate === 'string' &&
            this.parent.timelineSettings.viewEndDate.toLowerCase() === 'auto');
        if (startDate && setEndDate && chartWidth && perDayWidth && isAutoEnd) {
            // If endDate is null/undefined, set it to startDate
            if (!endDate) {
                endDate = new Date(startDate.getTime());
            }
            let currentDays: number = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 3600 * 24));
            if (!this.parent.timelineSettings.showWeekend) {
                // subtract non-working days to get actual working days between start and end
                const nonWorking: number = this.calculateNonWorkingDaysBetweenDates(startDate, endDate);
                currentDays = currentDays - nonWorking;
            }
            const visibleDays: number = Math.ceil(chartWidth / perDayWidth);
            if (currentDays < visibleDays) {
                // Need to add visibleDays working/calendar days from startDate depending on showWeekend
                const newEnd: Date = new Date(startDate.getTime());
                if (!this.parent.timelineSettings.showWeekend) {
                    let addedWorking: number = 0;
                    while (addedWorking < visibleDays) {
                        newEnd.setDate(newEnd.getDate() + 1);
                        if (this.parent.nonWorkingDayIndex.indexOf(newEnd.getDay()) === -1) {
                            addedWorking++;
                        }
                    }
                } else {
                    newEnd.setDate(newEnd.getDate() + visibleDays);
                }
                setEndDate(newEnd);
                // Only execute this if called from splitter action
                if (spliterResize) {
                    this.updateTimelineAfterZooming(endDate, true);
                }
            }
        }
    }

    /**
     * To find the current zooming level of the Gantt control.
     *
     * @returns {void}
     * @private
     */
    protected checkCurrentZoomingLevel(): number {
        const count: number = this.customTimelineSettings.bottomTier.unit !== 'None' ?
            this.customTimelineSettings.bottomTier.count : this.customTimelineSettings.topTier.count;
        const unit: string = this.customTimelineSettings.bottomTier.unit !== 'None' ?
            this.customTimelineSettings.bottomTier.unit : this.customTimelineSettings.topTier.unit;
        const tier: string = this.customTimelineSettings.bottomTier.unit !== 'None' ?
            'bottomTier' : 'topTier';
        let zoomLevel: number = this.getCurrentZoomingLevel(unit, count, tier);
        const persisted: ZoomTimelineSettings = this.parent.currentZoomingLevel;
        if (persisted && !isNullOrUndefined(persisted.timelineUnitSize)) {
            const matchingIndex: number = this.parent.zoomingLevels.findIndex((lvl: ZoomTimelineSettings) => {
                return lvl.timelineUnitSize === persisted.timelineUnitSize;
            });
            if (matchingIndex === -1 && this.parent.isLoad) {
                if (!isNullOrUndefined(persisted.level)) {
                    zoomLevel = persisted.level;
                }
            } else {
                this.parent.currentZoomingLevel = this.parent.zoomingLevels[zoomLevel as number];
            }
        } else {
            this.parent.currentZoomingLevel = this.parent.zoomingLevels[zoomLevel as number];
        }
        if (this.parent.toolbarModule) {
            if (zoomLevel === this.parent.zoomingLevels[this.parent.zoomingLevels.length - 1].level) {
                this.parent.toolbarModule.enableItems([this.parent.controlId + '_zoomin'], false);
            } else if (zoomLevel === this.parent.zoomingLevels[0].level) {
                this.parent.toolbarModule.enableItems([this.parent.controlId + '_zoomout'], false);
            }
        }
        return zoomLevel;
    }

    protected getTimelineRoundOffEndDate(date: Date): Date {
        const tierMode: string = this.topTier === 'None' ? this.bottomTier : this.topTier;
        const endDate: Date = new Date(date.toString());
        if (this.parent.isTimelineRoundOff) {
            if (tierMode === 'Hour') {
                endDate.setMinutes(60);
            } else if (tierMode === 'Minutes') {
                endDate.setSeconds(60);
            } else {
                endDate.setHours(24, 0, 0, 0);
            }
        }
        if (this.parent.timelineSettings.viewEndDate === 'auto') {
            this.updateTimelineAfterZooming(endDate, false);
        }
        return endDate;
    }

    /**
     * Function used to refresh Gantt rows.
     *
     * @returns {void}
     * @private
     */
    public refreshTimeline(): void {
        this.initProperties();
        this.processTimelineUnit();
        if (!this.parent.undoRedoModule || (this.parent.undoRedoModule && !this.parent.undoRedoModule['isZoomingUndoRedoProgress'])) {
            this.parent.dataOperation.calculateProjectDates();
        }
        if (!this.parent.isFromOnPropertyChange) {
            this.parent.updateTimelineDates(
                this.parent.cloneTimelineStartDate, this.parent.cloneTimelineEndDate, this.parent.isTimelineRoundOff);
        }
        this.syncTimelineHeaderHeight();
        const timelineContainer: number = this.parent.element.getElementsByClassName('e-timeline-header-container')[0]['offsetHeight'];
        this.parent.element.getElementsByClassName('e-gridcontent')[0]['style'].height = 'calc(100% - ' + timelineContainer + 'px)';
        this.parent.element.getElementsByClassName('e-chart-scroll-container e-content')[0]['style'].height = 'calc(100% - ' + timelineContainer + 'px)';
        if ((this.parent as any).enableDomVirtualization && this.parent.ganttChartModule &&
            this.parent.ganttChartModule.scrollObject) {
            const vscrollEl: HTMLElement = this.parent.element.querySelector('.e-gantt-virtual-scrollbar');
            if (vscrollEl) {
                vscrollEl.style.height = 'calc(100% - ' + timelineContainer + 'px)';
            }
        }
    }

    public syncTimelineHeaderHeight(): void {
        const gridHeader: HTMLElement = this.parent.element.querySelector('.e-gridheader') as HTMLElement;
        const timelineHeader: HTMLElement =
            this.parent.element.querySelector('.e-timeline-header-container') as HTMLElement;

        if (isNullOrUndefined(gridHeader) || isNullOrUndefined(timelineHeader)) {
            return;
        }

        const rows: NodeListOf<HTMLTableRowElement> =
            timelineHeader.querySelectorAll('thead.e-timeline-header-table-body tr');

        if (rows.length === 0) {
            return;
        }

        const headerHeight: number = gridHeader.offsetHeight;
        const tierHeight: number = Math.floor(headerHeight / rows.length);

        timelineHeader.style.height = headerHeight + 'px';
        for (let i: number = 0; i < rows.length; i++) {
            rows[i as number].style.height = tierHeight + 'px';
        }
    }
}
