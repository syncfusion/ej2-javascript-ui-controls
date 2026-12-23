import { Gantt } from '../../base/gantt';
import { ITimeSpanEventArgs, ZoomTimelineSettings } from '../../base/interface';
import { extend } from '@syncfusion/ej2-base';
import { TimelineVirtualScroll } from './timeline-virtual-scroll';

/**
 * Changing the project timespan and telling the rest of the component about it:
 * the toolbar previous/next span actions, the timeSpanAction event, and the
 * undo/redo and toolbar notifications that follow. Depth 0.
 *
 * One layer of the `Timeline` class, not a collaborator. `Timeline` extends the
 * top of this chain, so every member below is part of `Timeline` at runtime.
 * See ./timeline.ts for the full chain.
 */
export abstract class TimelineTimespan extends TimelineVirtualScroll {
    /**
     * To validate project start date and end date.
     *
     * @param {string} mode .
     * @param {string} span .
     * @param {Date} startDate .
     * @param {Date} endDate .
     * @returns {void} .
     * @private
     */
    public updateScheduleDatesByToolBar(mode: string, span: string, startDate: Date, endDate: Date): void {
        if (mode === 'Year') {
            if (span === 'prevTimeSpan') {
                if (startDate.getMonth() === 0) {
                    startDate = new Date(startDate.getFullYear() - 1, 0, 1);
                } else {
                    startDate = new Date(startDate.getFullYear(), 0, 1);
                }
            } else {
                if (endDate.getMonth() === 11) {
                    endDate = new Date(endDate.getFullYear() + 1, 0, 1);
                } else {
                    endDate = new Date(endDate.getFullYear(), 12, 1);
                }
            }
        }
        if (mode === 'Month') {
            if (span === 'prevTimeSpan') {
                if (startDate.getDate() === 1) {
                    startDate = new Date(startDate.getFullYear(), startDate.getMonth() - 1, 1);
                } else {
                    startDate = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
                }
            } else {
                endDate = new Date(endDate.getFullYear(), endDate.getMonth() + 1, 1);
            }
        }
        if (mode === 'Week') {
            const dayIndex: number = this.parent.timelineModule.customTimelineSettings.weekStartDay;
            let dayIntervel: number;
            if (span === 'prevTimeSpan') {
                if (this.parent.timelineSettings.showWeekend) {
                    dayIntervel = startDate.getDay() < dayIndex ? 7 - (dayIndex - startDate.getDay()) :
                        startDate.getDay() - dayIndex;
                    startDate.setHours(0, 0, 0, 0);
                    if (dayIntervel === 0) {
                        startDate.setDate(startDate.getDate() - 7);
                    } else {
                        startDate.setDate(startDate.getDate() - dayIntervel);
                    }
                }
                else {
                    const fullWeek: number[] = Array.from({ length: 7 }, (_: number, index: number) => index);
                    const workingDays: number[] = fullWeek.filter((day: number) => this.parent.nonWorkingDayIndex.indexOf(day) === -1);
                    startDate.setHours(0, 0, 0, 0);
                    if (this.parent.timelineModule.customTimelineSettings.weekStartDay > 1) {
                        // eslint-disable-next-line no-constant-condition
                        while (true) {
                            startDate.setDate(startDate.getDate() - 1);
                            const currentDay: number = startDate.getDay();
                            if (workingDays.indexOf(currentDay) !== -1 &&
                                currentDay === this.parent.timelineModule.customTimelineSettings.weekStartDay) {
                                break;
                            }
                        }
                    }
                    else{
                        let count: number = 0;
                        while (count < workingDays.length) {
                            startDate.setDate(startDate.getDate() - 1);
                            const day: number = startDate.getDay();
                            if (workingDays.indexOf(day) !== -1) {
                                count++;
                            }
                        }
                    }
                }
            } else {
                dayIntervel = endDate.getDay() < dayIndex ? (dayIndex - endDate.getDay()) :
                    (7 - endDate.getDay()) + dayIndex;
                endDate.setHours(0, 0, 0, 0);
                if (dayIntervel === 0) {
                    endDate.setDate(endDate.getDate() + 6);
                } else {
                    endDate.setDate(endDate.getDate() + dayIntervel);
                }
            }
        }
        if (mode === 'Day') {
            if (span === 'prevTimeSpan') {
                if (startDate.getHours() === 0) {
                    startDate.setTime(startDate.getTime() - (1000 * 60 * 60 * 24));
                    if (!this.parent.timelineSettings.showWeekend) {
                        while (this.parent.nonWorkingDayIndex.indexOf(startDate.getDay()) !== -1) {
                            startDate.setTime(startDate.getTime() - (1000 * 60 * 60 * 24));
                        }
                    }
                } else {
                    startDate.setHours(0);
                }
            } else {
                if (endDate.getHours() === 0) {
                    endDate.setTime(endDate.getTime() + (1000 * 60 * 60 * 24));
                    if (!this.parent.timelineSettings.showWeekend) {
                        while (this.parent.nonWorkingDayIndex.indexOf(endDate.getDay()) !== -1) {
                            endDate.setTime(endDate.getTime() + (1000 * 60 * 60 * 24));
                        }
                    }
                } else {
                    endDate.setHours(24);
                }
            }
        }
        if (mode === 'Hour') {
            if (span === 'prevTimeSpan') {
                if (startDate.getMinutes() === 0) {
                    startDate.setTime(startDate.getTime() - (1000 * 60 * 60));
                } else {
                    startDate.setMinutes(0);
                }
            } else {
                if (endDate.getMinutes() === 0) {
                    endDate.setTime(endDate.getTime() + (1000 * 60 * 60));
                } else {
                    endDate.setMinutes(60);
                }
            }
        }
        if (mode === 'Minutes') {
            if (span === 'prevTimeSpan') {
                if (startDate.getSeconds() === 0) {
                    startDate.setTime(startDate.getTime() - (1000 * 60));
                } else {
                    startDate.setSeconds(0);
                }
            } else {
                if (endDate.getSeconds() === 0) {
                    endDate.setTime(endDate.getTime() + (1000 * 60));
                } else {
                    endDate.setSeconds(60);
                }
            }
        }
        this.parent.cloneTimelineStartDate = startDate;
        this.parent.cloneTimelineEndDate = endDate;
        if (this.parent.timelineSettings.viewStartDate !== 'auto' || this.parent.timelineSettings.viewEndDate !== 'auto') {
            this.parent.setProperties({
                timelineSettings: {
                    viewStartDate: startDate,
                    viewEndDate: endDate
                }
            }, true);
        }
    }

    /**
     * To validate project start date and end date.
     *
     * @param {string} eventType .
     * @param {string} requestType .
     * @param {string} isFrom .
     * @returns {void}
     * @private
     */
    public timeSpanActionEvent(eventType: string, requestType?: string, isFrom?: string): ITimeSpanEventArgs {
        const args: ITimeSpanEventArgs = {} as ITimeSpanEventArgs;
        args.timelineStartDate = new Date(this.parent.cloneTimelineStartDate.getTime());
        args.timelineEndDate = new Date(this.parent.cloneTimelineEndDate.getTime());
        args.requestType = isFrom === 'publicMethod' ? requestType : isFrom === 'beforeAdd' ?
            'TimelineRefreshOnAdd' : isFrom === 'TaskbarEditing' ? 'TimelineRefreshOnEdit' : requestType;
        if (eventType === 'actionBegin') {
            args.isTimelineRoundOff = false;
            args.cancel = false;
        }
        args.action = 'TimescaleUpdate';
        this.parent.trigger(eventType, args);
        return args;
    }

    /**
     * Function used to refresh Gantt rows.
     *
     * @returns {void}
     * @private
     */
    public updateChartByNewTimeline(): void {
        this.parent.chartRowsModule.refreshChartByTimeline();
        const currentScrollLeft: number = this.parent.element.getElementsByClassName('e-chart-scroll-container e-content')[0].scrollLeft;
        this.parent.element.getElementsByClassName('e-timeline-header-container')[0].scrollLeft = currentScrollLeft;
        this.parent.notify('refreshDayMarkers', {});
        // Re-render vertical gridlines after timeline update to fix the issue where gridlines disappear during infinite timeline scrolling
        if ((this.parent.gridLines === 'Vertical' || this.parent.gridLines === 'Both')) {
            this.parent.renderChartGridLines();
        }
    }

    public updateTimelineSettingsAfterZooming(): void {
        this.parent.setProperties({
            timelineSettings: {
                timelineViewMode: this.customTimelineSettings.timelineViewMode,
                timelineUnitSize: this.customTimelineSettings.timelineUnitSize,
                bottomTier: {
                    unit: this.customTimelineSettings.bottomTier.unit,
                    format: this.customTimelineSettings.bottomTier.format,
                    count: this.customTimelineSettings.bottomTier.count
                },
                topTier: {
                    unit: this.customTimelineSettings.topTier.unit,
                    format: this.customTimelineSettings.topTier.format,
                    count: this.customTimelineSettings.topTier.count
                },
                weekStartDay: this.customTimelineSettings.weekStartDay,
                weekendBackground: this.customTimelineSettings.weekendBackground
            }
        }, true);
    }

    protected updateToolbar(currentLevel: number, isZoomIn: boolean): void {
        if (this.parent.toolbarModule) {
            if (isZoomIn) {
                if (currentLevel === this.parent.zoomingLevels[this.parent.zoomingLevels.length - 1].level) {
                    this.parent.toolbarModule.enableItems([this.parent.controlId + '_zoomin'], false); // disable toolbar items.
                    this.parent.toolbarModule.enableItems([this.parent.controlId + '_zoomout'], true);
                } else {
                    this.parent.toolbarModule.enableItems([this.parent.controlId + '_zoomout'], true); // disable toolbar items.
                }
            } else {
                if (currentLevel === this.parent.zoomingLevels[0].level) {
                    this.parent.toolbarModule.enableItems([this.parent.controlId + '_zoomout'], false); // disable toolbar items.
                    this.parent.toolbarModule.enableItems([this.parent.controlId + '_zoomin'], true);
                } else {
                    this.parent.toolbarModule.enableItems([this.parent.controlId + '_zoomin'], true); // enable toolbar items.
                }
            }
        }
    }

    protected updateUndoRedo(isZoomIn: boolean): void {
        const action: string = isZoomIn ? 'ZoomIn' : 'ZoomOut';
        if (this.parent.undoRedoModule && this.parent['isUndoRedoItemPresent'](action)) {
            if (this.parent.undoRedoModule['redoEnabled']) {
                this.parent.undoRedoModule['disableRedo']();
            }
            this.parent.undoRedoModule['createUndoCollection']();
            const previousTimeline: Object = {
                action,
                previousZoomingLevel: extend({}, {}, this.parent.currentZoomingLevel, true)
            };
            previousTimeline['previousZoomingLevel'].bottomTier.format = this.customTimelineSettings.bottomTier.format;
            previousTimeline['previousZoomingLevel'].topTier.format = this.customTimelineSettings.topTier.format;
            (this.parent.undoRedoModule['getUndoCollection'][this.parent.undoRedoModule['getUndoCollection'].length - 1] as Object) = previousTimeline;
        }
    }

    protected getZoomLevel(currentZoomingLevel: number, isZoomIn: boolean): number {
        const levelChange: number = isZoomIn ? 1 : -1;
        const level: number = currentZoomingLevel + levelChange;
        const foundLevel: ZoomTimelineSettings = this.parent.zoomingLevels.find(
            (tempLevel: ZoomTimelineSettings) => tempLevel.level === level);
        return foundLevel ? level : currentZoomingLevel;
    }
}
