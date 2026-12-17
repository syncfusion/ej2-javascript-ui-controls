import { isNullOrUndefined, getValue, setValue } from '@syncfusion/ej2-base';
import { IGanttData, ITaskData, IIndicator } from '../interface';
import { EventMarkerModel } from '../../models/models';
import { CalendarContext } from '../calendar-context';
import { DateProcessorSchedule } from './date-processor-schedule';

/**
 * Project-level date orchestration - the final class in the chain, keeps the original
 * `DateProcessor` name (same precedent as `Gantt`/`base/gantt/gantt.ts`). Extends
 * DateProcessorSchedule. Moved verbatim from the original `date-processor.ts`.
 */
export class DateProcessor extends DateProcessorSchedule {
    private prevProjectStartDate: Date;
    /**
     * @param {ITaskData} ganttProp .
     * @param {boolean} isLoad .
     * @returns {Date} .
     * @private
     */
    protected getProjectStartDate(ganttProp: ITaskData, isLoad?: boolean): Date {

        if (!isNullOrUndefined(this.parent.cloneProjectStartDate)) {
            if (typeof this.parent.cloneProjectStartDate === 'string') {
                this.parent.cloneProjectStartDate = this.getDateFromFormat(this.parent.cloneProjectStartDate);
            }
            const cloneStartDate: Date = this.checkStartDate(this.parent.cloneProjectStartDate);
            this.parent.cloneProjectStartDate = cloneStartDate;
            return new Date(cloneStartDate.getTime());
        } else if (!isNullOrUndefined(this.parent.projectStartDate)) {
            const cloneStartDate: Date = this.getDateFromFormat(this.parent.projectStartDate);
            this.parent.cloneProjectStartDate = this.checkStartDate(cloneStartDate);
        } else if (!isNullOrUndefined(isLoad)) {
            const flatData: IGanttData[] = this.parent.flatData;
            let minStartDate: Date;
            if (flatData.length > 0) {
                minStartDate = flatData[0].ganttProperties.startDate;
            } else {
                minStartDate = new Date();
                minStartDate.setHours(0, 0, 0, 0);
            }
            for (let index: number = 1; index < flatData.length; index++) {
                const startDate: Date = flatData[index as number].ganttProperties.startDate;
                if (!isNullOrUndefined(startDate) && this.compareDates(startDate, minStartDate) === -1) {
                    minStartDate = startDate;
                }
            }
            this.parent.cloneProjectStartDate = this.checkStartDate(minStartDate, ganttProp);
        } else {
            return null;
        }
        return new Date(this.parent.cloneProjectStartDate.getTime());
    }

    /**
     * @param {ITaskData} ganttProp .
     * @param {boolean} isAuto .
     * @param {boolean} isBaseline .
     * @returns {Date} .
     * @private
     */
    public getValidStartDate(ganttProp: ITaskData, isAuto?: boolean, isBaseline?: boolean): Date {
        let sDate: Date = null;
        const startDate: Date = isBaseline ? ganttProp.baselineStartDate : (isAuto ? ganttProp.autoStartDate : ganttProp.startDate);
        const endDate: Date = isBaseline ? ganttProp.baselineEndDate : (isAuto ? ganttProp.autoEndDate : ganttProp.endDate);
        const duration: number = !ganttProp.isAutoSchedule && ganttProp.autoDuration ? ganttProp.autoDuration : ganttProp.duration;
        const calendarContext: CalendarContext = ganttProp.calendarContext;
        if (isNullOrUndefined(startDate)) {
            if (!isNullOrUndefined(endDate)) {
                sDate = new Date(endDate.getTime());
                const dayStartTime: number = this.parent['getCurrentDayStartTime'](sDate, calendarContext);
                this.setTime(dayStartTime, sDate);
            } else if (!isNullOrUndefined(duration)) {
                const ganttTask: IGanttData = this.parent.getTaskByUniqueID(ganttProp.uniqueID);
                if (this.parent.allowUnscheduledTasks && ganttTask &&
                    ganttTask.parentItem && isNullOrUndefined(startDate) && isNullOrUndefined(endDate)) {
                    let parentTask: IGanttData = this.parent.getParentTask(ganttTask.parentItem);
                    while (parentTask && !parentTask.ganttProperties.startDate) {
                        parentTask = this.parent.getParentTask(parentTask.parentItem);
                    }
                    sDate = (!parentTask || !parentTask.ganttProperties.startDate) ? this.parent.cloneProjectStartDate
                        : parentTask.ganttProperties.startDate;
                } else {
                    sDate = this.getProjectStartDate(ganttProp);
                }
            }
        } else {
            sDate = new Date(startDate.getTime());
        }
        return sDate;
    }

    /**
     *
     * @param {ITaskData} ganttProp .
     * @param {boolean} isAuto .
     * @param {boolean} isBaseline .
     * @returns {Date} .
     * @private
     */
    public getValidEndDate(ganttProp: ITaskData, isAuto?: boolean, isBaseline?: boolean): Date {
        let eDate: Date = null;
        const startDate: Date = isBaseline ? ganttProp.baselineStartDate : (isAuto ? ganttProp.autoStartDate : ganttProp.startDate);
        const endDate: Date = isBaseline ? ganttProp.baselineEndDate : (isAuto ? ganttProp.autoEndDate : ganttProp.endDate);
        const duration: number = isAuto ? ganttProp.autoDuration : ganttProp.duration;
        const calendarContext: CalendarContext = ganttProp.calendarContext;
        if (isNullOrUndefined(endDate)) {
            if (!isNullOrUndefined(startDate)) {
                if (ganttProp.isMilestone) {
                    eDate = this.checkStartDate(startDate);
                } else {
                    eDate = new Date(startDate.getTime());
                    const dayEndTime: number = this.parent['getCurrentDayEndTime'](endDate ? endDate : eDate, calendarContext);
                    this.setTime(dayEndTime, eDate);
                }
            } else if (!isNullOrUndefined(duration)) {
                const sDate: Date = this.getValidStartDate(ganttProp);
                if (sDate) {
                    eDate = this.getEndDate(sDate, duration, ganttProp.durationUnit, ganttProp, false);
                }
            }
        } else {
            eDate = new Date(endDate.getTime());
        }
        return eDate;
    }

    public calculateProjectDatesForValidatedTasks(editArgs?: Object): void {
        const projectStartDate: Date = typeof this.parent.projectStartDate === 'string' ?
            new Date(this.parent.projectStartDate) : this.parent.projectStartDate;
        const projectEndDate: Date = typeof this.parent.projectEndDate === 'string' ?
            new Date(this.parent.projectEndDate) : this.parent.projectEndDate;
        let minStartDate: Date | string = null; let maxEndDate: Date | string = null;
        const flatData: object[] = (getValue('dataOperation.dataArray', this.parent));
        if ((flatData && flatData.length === 0) && (!projectStartDate || !projectEndDate)) {
            minStartDate = this.getDateFromFormat(new Date());
            maxEndDate = this.getDateFromFormat(new Date(minStartDate.getTime()));
        } else if (flatData.length > 0) {
            // Single O(n) scan replacing two O(n log n) sort passes (each comparator allocated 2 Date objects).
            // Semantics preserved: minStartDate = smallest start date (head of the former ascending sort).
            // maxEndDate = head of the former DESCENDING end sort is the max end; its tail is the MIN end date,
            // so the former code took the smallest endDate - replicate by tracking the minimum end key.
            const startDateField: string = this.parent.taskFields.startDate;
            const endDateField: string = this.parent.taskFields.endDate;
            let minStartKey: number = null;
            let minEndKey: number = null;
            for (let i: number = 0; i < flatData.length; i++) {
                const record: object = flatData[i as number];
                const startKey: number = new Date(record[(startDateField as string)]).getTime();
                const endKey: number = new Date(record[(endDateField as string)]).getTime();
                if (minStartKey === null || startKey < minStartKey) {
                    minStartKey = startKey;
                    minStartDate = record[(startDateField as string)];
                }
                if (minEndKey === null || endKey < minEndKey) {
                    minEndKey = endKey;
                    maxEndDate = record[(endDateField as string)];
                }
            }
        }
        this.parent.cloneProjectStartDate = projectStartDate ? new Date(projectStartDate.getTime()) :
            typeof minStartDate === 'string' ? new Date(minStartDate) : minStartDate;
        this.parent.cloneProjectEndDate = projectEndDate ? new Date(projectEndDate.getTime()) :
            typeof maxEndDate === 'string' ? new Date(maxEndDate) : maxEndDate;
        this.calculateTimelineDates();
    }

    /**
     *
     * @param {object} editArgs .
     * @returns {void} .
     * @private
     */
    public calculateProjectDates(editArgs?: Object): void {
        if (this.parent.isLoad && this.parent.enablePersistence &&
            this.parent.cloneProjectStartDate && this.parent.cloneProjectEndDate) {
            this.parent.cloneProjectStartDate = this.getDateFromFormat(this.parent.cloneProjectStartDate);
            this.parent.cloneProjectEndDate = this.getDateFromFormat(this.parent.cloneProjectEndDate);
            // Project dates are stored and retrieved from local storage for persistence
            this.calculateTimelineDates();
            return;
        }
        const sDate: Date = typeof this.parent.projectStartDate === 'string' ?
            new Date(this.parent.projectStartDate) : this.parent.projectStartDate;
        const eDate: Date = typeof this.parent.projectEndDate === 'string' ?
            new Date(this.parent.projectEndDate) : this.parent.projectEndDate;
        const projectStartDate: Date = this.getDateFromFormat(sDate);
        const projectEndDate: Date = this.getDateFromFormat(eDate);
        let minStartDate: Date = null; let maxEndDate: Date = null;
        const flatData: IGanttData[] = this.parent.flatData;
        const currentViewData: IGanttData[] = this.parent.currentViewData;
        let taskRange: Date[] = [];
        const addDateToList: Function = (date: Date): void => {
            if (!isNullOrUndefined(date)) {
                taskRange.push(date);
            }
        };
        const sortDates: Function = (dates: Date[]): void => {
            if (dates.length > 0) {
                dates.sort((a: Date, b: Date) => {
                    return a.getTime() - b.getTime();
                });
                minStartDate = new Date(dates[0].getTime());
                maxEndDate = dates.length > 1 ? new Date(dates[dates.length - 1].getTime()) : null;
            }
        };
        if (((!projectStartDate || !projectEndDate) && flatData.length > 0) || editArgs) {
            const viewData: IGanttData[] = flatData;
            viewData.forEach((data: IGanttData) => {
                taskRange = [];
                const task: ITaskData = data.ganttProperties;
                let tempStartDate: Date;
                let tempEndDate: Date;
                if (this.parent.viewType === 'ResourceView' && data.level === 0) {
                    // skips the parent task dates of resource view's start and end dates
                    return;
                }
                if (isNullOrUndefined(task.startDate) && isNullOrUndefined(task.endDate)) {
                    tempStartDate = null;
                    tempEndDate = null;
                }
                else {
                    tempStartDate = this.getValidStartDate(task);
                    tempEndDate = this.getValidEndDate(task);
                }
                addDateToList(minStartDate);
                addDateToList(maxEndDate);
                addDateToList(tempStartDate);
                addDateToList(tempEndDate);
                if (this.parent.renderBaseline) {
                    addDateToList(task.baselineStartDate);
                    addDateToList(task.baselineEndDate);
                }
                if (task.indicators && task.indicators.length > 0) {
                    task.indicators.forEach((item: IIndicator) => {
                        addDateToList(this.getDateFromFormat(item.date));
                    });
                }
                sortDates(taskRange);
            });
            taskRange = [];
            addDateToList(minStartDate);
            addDateToList(maxEndDate);
            //update schedule dates as per holiday and strip line collection
            if (this.parent.eventMarkers.length > 0) {
                const eventMarkers: EventMarkerModel[] = this.parent.eventMarkers;
                // eslint-disable-next-line
                eventMarkers.forEach((marker: EventMarkerModel, index: number) => {
                    addDateToList(this.getDateFromFormat(marker.day));
                });
            }
            if (this.parent.defaultCalendarContext.defaultHolidays.length > 0) {
                const holidays: number[] = this.parent.defaultCalendarContext.defaultHolidays;
                // eslint-disable-next-line
                holidays.forEach((holiday: number, index: number) => {
                    addDateToList(new Date(holiday));
                });
            }
            sortDates(taskRange);

            if (!minStartDate || !maxEndDate) {
                if (!minStartDate) {
                    minStartDate = isNullOrUndefined(minStartDate) ? this.getDateFromFormat(new Date()) : minStartDate;
                    minStartDate.setHours(0, 0, 0, 0);
                }
                else {
                    minStartDate = isNullOrUndefined(minStartDate) ? this.getDateFromFormat(new Date()) : minStartDate;
                }
                maxEndDate = this.getDateFromFormat(new Date(minStartDate.getTime()));
                maxEndDate.setDate(maxEndDate.getDate() + 20);
            }
        } else if ((!projectStartDate || !projectEndDate) && flatData.length === 0) {
            minStartDate = this.getDateFromFormat(new Date());
            maxEndDate = this.getDateFromFormat(new Date(minStartDate.getTime()));
        }

        if (!editArgs) {
            this.prevProjectStartDate = this.parent.cloneProjectStartDate;
            this.parent.cloneProjectStartDate = projectStartDate ? new Date(projectStartDate.getTime()) :
                typeof minStartDate === 'string' ? new Date(minStartDate) : minStartDate;
            this.parent.cloneProjectEndDate = projectEndDate ? new Date(projectEndDate.getTime()) :
                typeof maxEndDate === 'string' ? new Date(maxEndDate) : maxEndDate;
        } else {
            setValue('minStartDate', minStartDate, editArgs);
            setValue('maxEndDate', maxEndDate, editArgs);
        }
        this.parent['isProjectDateUpdated'] = true;
        this.calculateTimelineDates();
    }

    public calculateTimelineDates(): void {
        if (this.parent.isLoad && this.parent.enablePersistence &&
            this.parent.cloneTimelineStartDate && this.parent.cloneTimelineEndDate) {
            this.parent.cloneTimelineStartDate = this.getDateFromFormat(this.parent.cloneTimelineStartDate);
            this.parent.cloneTimelineEndDate = this.getDateFromFormat(this.parent.cloneTimelineEndDate);
            return;
        }
        const toDate: (date: string | Date) => Date = (date: string | Date): Date =>
            date == null || (typeof date === 'string' && date.toLowerCase() === 'auto')
                ? null
                : (typeof date === 'string' ? new Date(date) : new Date(date));
        const sDate: Date = typeof this.parent.projectStartDate === 'string' ?
            new Date(this.parent.projectStartDate) : this.parent.projectStartDate;
        const eDate: Date = typeof this.parent.projectEndDate === 'string' ?
            new Date(this.parent.projectEndDate) : this.parent.projectEndDate;
        const timelineStartDate: Date = toDate(this.parent.timelineSettings.viewStartDate);
        const timelineEndDate: Date = toDate(this.parent.timelineSettings.viewEndDate);
        this.parent.cloneTimelineStartDate = timelineStartDate ? timelineStartDate : new Date(this.parent.cloneProjectStartDate);
        this.parent.cloneTimelineEndDate = timelineEndDate ? timelineEndDate : new Date(this.parent.cloneProjectEndDate);
        if (!timelineEndDate) {
            this.parent.timelineModule.adjustEndDateToFillChart(false);
        }
    }
}
