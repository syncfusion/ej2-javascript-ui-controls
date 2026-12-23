import { TaskFieldsModel } from '../../models/models';
import { CalendarContext } from '../calendar-context';
import { DateProcessor } from '../date-processor';
import { CObject } from '../enum';
import { IGanttData, ITaskData, ITaskSegment, IWorkTimelineRanges, IWorkingTimeRange } from '../interface';
import { isRemoteData } from '../utils';
import { extend, getValue, isNullOrUndefined } from '@syncfusion/ej2-base';

/**
 * Split-task segments: their ranges, widths and left offsets. Depth 0.
 *
 * One layer of the `TaskProcessor` class, not a collaborator. `TaskProcessor`
 * extends the top of this chain, so every member below is part of
 * `TaskProcessor` at runtime. See ./task-processor.ts for the full chain.
 *
 * Sits at the bottom of the chain and keeps the class's original base,
 * `DateProcessor`, so every member inherited from it is still inherited.
 */
export abstract class TaskProcessorSegments extends DateProcessor {

    public recordIndex: number;
    public dataArray: Object[];
    public taskIds: { [key: string]: number };
    protected segmentCollection: Object[];
    protected hierarchyData: Object[];
    public isResourceString: boolean;
    protected customSegmentProperties: Object[] = [];
    protected processedParentItems: Set<string> = new Set();
    protected systemTimeZone: string;
    protected isBaseline : boolean = false;
    protected uid: number = 0;
    protected isTaskIDInteger: boolean = true;
    protected cache: { [year: number]: boolean } = {};
    protected offsetUpdateParentList: IGanttData[] = [];
    protected validatedGanttData: Map<string | number, IGanttData> = new Map();
    protected isHavingUnscheduledTaskOnLoad: boolean = false;
    protected originalStartDate: Date | null = null;
    protected originalEndDate: Date | null = null;
    /** FIX #8: per-calendar CalendarContext cache (contexts are read-only after construction). */
    public calendarContextCache: Map<Object, CalendarContext> = new Map<Object, CalendarContext>();

    protected splitRangeForWeekMode(range: IWorkTimelineRanges, fromField: string, toField: string): IWorkTimelineRanges[] {
        const from: string = fromField ? fromField : 'from';
        const to: string = toField ? toField : 'to';
        let start: Date = new Date(range[from as string]);
        let tempStart: Date = new Date(range[from as string]);
        const end: Date = new Date(range[to as string]);
        let isInSplit: boolean = false;
        const ranges: IWorkTimelineRanges[] = [];
        let rangeObj: CObject = {};
        tempStart.setDate(tempStart.getDate() + 1);
        if (tempStart.getTime() < end.getTime()) {
            do {
                if (this.parent.dataOperation.isOnHolidayOrWeekEnd(tempStart, null, this.parent.defaultCalendarContext)) {
                    const tempEndDate: Date = new Date(tempStart.getTime());
                    tempEndDate.setDate(tempStart.getDate() - 1);
                    let dayEndTime: number;
                    if (this.parent.weekWorkingTime.length > 0) {
                        dayEndTime = this.parent['getEndTime'](tempEndDate);
                    }
                    else {
                        dayEndTime = this.parent.defaultEndTime;
                    }
                    this.setTime(dayEndTime, tempEndDate);
                    rangeObj = {};
                    rangeObj[from as string] = start;
                    rangeObj.isSplit = true;
                    rangeObj[to as string] = new Date(tempEndDate);
                    if (range.task) {
                        rangeObj.task = extend([], range.task, true);
                    }
                    const isStartNotHolidayOrWeekend: boolean = !this.parent.dataOperation.isOnHolidayOrWeekEnd(
                        start, null, this.parent.defaultCalendarContext
                    );
                    const isTempEndDateNotHolidayOrWeekend: boolean = !this.parent.dataOperation.isOnHolidayOrWeekEnd(
                        tempEndDate, null, this.parent.defaultCalendarContext
                    );
                    const isDifferentDates: boolean = start.getTime() !== tempEndDate.getTime();
                    if (isStartNotHolidayOrWeekend && isTempEndDateNotHolidayOrWeekend && isDifferentDates) {
                        ranges.push(rangeObj);
                    }
                    tempEndDate.setDate(tempEndDate.getDate() + 1);
                    start = this.checkStartDate(tempEndDate);
                    tempStart = new Date(start.getTime());
                    isInSplit = true;
                } else {
                    tempStart.setDate(tempStart.getDate() + 1);
                }
            } while (tempStart.getTime() < end.getTime());
            if (isInSplit) {
                if (start.getTime() !== end.getTime()) {
                    rangeObj = {};
                    if (range.task) {
                        rangeObj.task = extend([], range.task, true);
                    }
                    rangeObj[from as string] = start;
                    rangeObj[to as string] = end;
                    rangeObj.isSplit = true;
                    ranges.push(rangeObj);
                }
            } else {
                ranges.push(range);
            }
        } else {
            ranges.push(range);
        }
        return ranges;
    }

    public getSplitTaskWidth(sDate: Date, duration: number, data: IGanttData): number {
        const startDate: Date = new Date(sDate.getTime());
        const endDate: Date =
            new Date((this.getEndDate(startDate, duration, data.ganttProperties.durationUnit, data.ganttProperties, false).getTime()));
        const tierViewMode: string = this.parent.timelineModule.bottomTier !== 'None' ? this.parent.timelineModule.bottomTier :
            this.parent.timelineModule.topTier;
        const calendarContext: CalendarContext = data.ganttProperties.calendarContext;
        if (tierViewMode === 'Day') {
            let dayStartTime: number;
            let dayEndTime: number;
            const startException: {
                hasException: boolean;
                data: any;
            } = calendarContext.getExceptionForDate(startDate);
            const endException: {
                hasException: boolean;
                data: any;
            } = calendarContext.getExceptionForDate(endDate);
            if (startException.hasException) {
                if (startException.data.startTime != null) {
                    dayStartTime = startException.data.startTime;
                } else {
                    dayStartTime = this.parent.defaultStartTime;
                }
            } else if (this.parent.weekWorkingTime.length > 0) {
                dayStartTime = this.parent['getStartTime'](startDate);
            } else {
                dayStartTime = this.parent.defaultStartTime;
            }
            if (endException.hasException) {
                if (endException.data.endTime != null) {
                    dayEndTime = endException.data.endTime;
                } else {
                    dayEndTime = this.parent.defaultEndTime;
                }
            } else if (this.parent.weekWorkingTime.length > 0) {
                dayEndTime = this.parent['getEndTime'](endDate);
            } else {
                dayEndTime = this.parent.defaultEndTime;
            }
            if (this.getSecondsInDecimal(startDate) === dayStartTime) {
                startDate.setHours(0, 0, 0, 0);
            }
            if (this.getSecondsInDecimal(endDate) === dayEndTime) {
                endDate.setHours(24);
            }
            if (this.getSecondsInDecimal(endDate) === dayStartTime) {
                endDate.setHours(0, 0, 0, 0);
            }
        }
        if (!this.parent.timelineSettings.showWeekend) {
            const currentDate: Date = new Date(startDate.getTime());
            const nonWorkingDaysCount: number = this.parent.timelineModule.calculateNonWorkingDaysBetweenDates(currentDate, endDate);
            const totalMilliseconds: number = endDate.getTime() - startDate.getTime();
            const nonWorkingMilliseconds: number = nonWorkingDaysCount * 24 * 60 * 60 * 1000;
            const workingMilliseconds: number = totalMilliseconds - nonWorkingMilliseconds;
            return (workingMilliseconds / (1000 * 60 * 60 * 24)) * this.parent.perDayWidth;
        }
        else{
            return ((this.getTimeDifference(startDate, endDate) / (1000 * 60 * 60 * 24)) * this.parent.perDayWidth);
        }
    }

    public getSplitTaskLeft(sDate: Date, segmentTaskStartDate: Date, calendarContext: CalendarContext): number {
        const stDate: Date = new Date(sDate.getTime());
        const tierViewMode: string = this.parent.timelineModule.bottomTier !== 'None' ? this.parent.timelineModule.bottomTier :
            this.parent.timelineModule.topTier;
        if (tierViewMode === 'Day') {
            let dayStartTime: number;
            let segmentStartTime: number;
            const startException: {
                hasException: boolean;
                data: any;
            } = calendarContext.getExceptionForDate(stDate);
            const segmentException: {
                hasException: boolean;
                data: any;
            } = calendarContext.getExceptionForDate(segmentTaskStartDate);
            if (startException.hasException) {
                if (startException.data.startTime != null) {
                    dayStartTime = startException.data.startTime;
                } else {
                    dayStartTime = this.parent.defaultStartTime;
                }
            } else if (this.parent.weekWorkingTime.length > 0) {
                dayStartTime = this.parent['getStartTime'](stDate);
            } else {
                dayStartTime = this.parent.defaultStartTime;
            }
            if (segmentException.hasException) {
                if (segmentException.data.startTime != null) {
                    segmentStartTime = segmentException.data.startTime;
                } else {
                    segmentStartTime = this.parent.defaultStartTime;
                }
            } else if (this.parent.weekWorkingTime.length > 0) {
                segmentStartTime = this.parent['getStartTime'](segmentTaskStartDate);
            } else {
                segmentStartTime = this.parent.defaultStartTime;
            }
            if (this.getSecondsInDecimal(stDate) === dayStartTime) {
                stDate.setHours(0, 0, 0, 0);
            }
            if (this.getSecondsInDecimal(segmentTaskStartDate) === segmentStartTime) {
                segmentTaskStartDate.setHours(0, 0, 0, 0);
            }
        }
        if (segmentTaskStartDate) {
            let weekEndCount: number = 0;
            let weekEndInMilliSecond: number = 0;
            if (!this.parent.timelineSettings.showWeekend) {
                const startdate: Date = new Date(segmentTaskStartDate.getTime());
                const segmentStartdate: Date = new Date(stDate.getTime());
                weekEndCount = this.parent.timelineModule.calculateNonWorkingDaysBetweenDates(startdate, segmentStartdate);
                if (weekEndCount > 0) {
                    weekEndInMilliSecond = weekEndCount * (1000 * 60 * 60 * 24);
                }
            }
            return (stDate.getTime() - segmentTaskStartDate.getTime() - weekEndInMilliSecond) /
                (1000 * 60 * 60 * 24) * this.parent.perDayWidth;
        } else {
            return 0;
        }
    }

    protected splitRangeForDayMode(range: IWorkTimelineRanges, fromField: string, toField: string): IWorkTimelineRanges[] {
        const fromString: string = fromField ? fromField : 'from';
        const toString: string = toField ? toField : 'to';
        let tempStart: Date = new Date(range[fromString as string]);
        const end: Date = new Date(range[toString as string]);
        const ranges: IWorkTimelineRanges[] = [];
        let rangeObject: CObject = {};
        if (tempStart.getTime() < end.getTime()) {
            do {
                const nStart: Date = new Date(tempStart.getTime());
                const nEndDate: Date = new Date(tempStart.getTime());
                let nextAvailDuration: number = 0;
                const sHour: number = this.parent.dataOperation.getSecondsInDecimal(tempStart);
                let startRangeIndex: number = -1;
                for (let i: number = 0; i < this.parent.workingTimeRanges.length; i++) {
                    const val: IWorkingTimeRange = this.parent.workingTimeRanges[i as number];
                    if (sHour >= val.from && sHour <= val.to) {
                        startRangeIndex = i;
                        break;
                    }
                }
                if (startRangeIndex !== -1) {
                    nextAvailDuration = Math.round(this.parent.workingTimeRanges[startRangeIndex as number].to - sHour);
                    nEndDate.setSeconds(nEndDate.getSeconds() + nextAvailDuration);
                }
                const taskName: string = 'task';
                if (nEndDate.getTime() < end.getTime()) {
                    rangeObject = {};
                    if (range.task) {
                        rangeObject[taskName as string] = extend([], range.task);
                    }
                    rangeObject[fromString as string] = nStart;
                    rangeObject[toString as string] = nEndDate;
                    rangeObject.isSplit = true;
                    ranges.push(rangeObject);
                } else {
                    rangeObject = {};
                    if (range.task) {
                        rangeObject[taskName as string] = extend([], range.task);
                    }
                    rangeObject[fromString as string] = nStart;
                    rangeObject[toString as string] = end;
                    rangeObject.isSplit = true;
                    ranges.push(rangeObject);
                }
                tempStart = this.checkStartDate(nEndDate);
            } while (tempStart.getTime() < end.getTime());
        } else {
            ranges.push(range);
        }
        return ranges;
    }

    protected segmentTaskData(data: IGanttData): object[] {
        const segments: ITaskSegment[] = data.ganttProperties.segments;
        const taskSettings: TaskFieldsModel = this.parent.taskFields;
        if (isNullOrUndefined(segments)) {
            if (isRemoteData(this.parent.dataSource)) {
                return [];
            } else {
                return null;
            }
        }
        const taskData: Object[] = <Object[]>extend([], [], data.taskData[taskSettings.segments], true);
        for (let i: number = 0; i < segments.length; i++) {
            if (this.parent.isEdit || (this.parent.editModule && this.parent.editModule.dialogModule &&
                getValue('isEdit', this.parent.editModule.dialogModule)) || (this.parent.contextMenuModule && getValue('isEdit', this.parent.contextMenuModule))) {
                taskData[i as number] = {};
            }
            if (!isNullOrUndefined(taskSettings.startDate)) {
                taskData[i as number][this.parent.taskFields.startDate] = segments[i as number].startDate;
            }
            if (!isNullOrUndefined(taskSettings.endDate)) {
                taskData[i as number][this.parent.taskFields.endDate] = segments[i as number].endDate;
            }
            if (!isNullOrUndefined(taskSettings.duration)) {
                taskData[i as number][this.parent.taskFields.duration] = Number(segments[i as number].duration);
            }
        }
        if (this.customSegmentProperties.length > 0 && taskData && taskData.length > 0) {
            taskData.forEach((task: Object, index: number) => {
                const mergedObject: Object = Object.assign({}, task, this.customSegmentProperties[index as number]);
                taskData[index as number] = mergedObject;
            });
        }
        return taskData;
    }

    protected setSegmentTaskData(segments: ITaskSegment, segmenttaskData: ITaskSegment): ITaskSegment {
        const taskSettings: TaskFieldsModel = this.parent.taskFields;
        const taskData: Object = extend({}, {}, segmenttaskData, true);
        if (!isNullOrUndefined(taskSettings.startDate)) {
            taskData[this.parent.taskFields.startDate] = segments.startDate;
        }
        if (!isNullOrUndefined(taskSettings.endDate)) {
            taskData[this.parent.taskFields.endDate] = segments.endDate;
        }
        if (!isNullOrUndefined(taskSettings.duration)) {
            taskData[this.parent.taskFields.duration] = Number(segments.duration);
        }
        return taskData;
    }

    protected sortSegmentsData(segments: ITaskSegment[], onLoad: boolean, ganttProp: ITaskData): ITaskSegment[] {   // eslint-disable-line
        if (onLoad) {
            segments.sort((a: ITaskSegment, b: ITaskSegment) => {
                const startDate: string = this.parent.taskFields.startDate;
                return this.getDateFromFormat(a[startDate as string]).getTime() - this.getDateFromFormat(b[startDate as string]).getTime();
            });
        } else {
            segments.sort((a: ITaskSegment, b: ITaskSegment) => {
                return a.startDate.getTime() - b.startDate.getTime();
            });
        }
        return segments;
    }
}
