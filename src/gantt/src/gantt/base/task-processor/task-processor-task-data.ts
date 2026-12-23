import { ColumnModel, ResourceFieldsModel, TaskFieldsModel } from '../../models/models';
import { CalendarContext } from '../calendar-context';
import { Gantt } from '../gantt';
import { IGanttData, ITaskData, ITaskSegment } from '../interface';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { DataManager, Group, Query } from '@syncfusion/ej2-data';
import { TaskProcessorWidth } from './task-processor-width';

/**
 * The taskData object, segment info, mapping data and custom columns. Depth 1.
 *
 * One layer of the `TaskProcessor` class, not a collaborator. `TaskProcessor`
 * extends the top of this chain, so every member below is part of
 * `TaskProcessor` at runtime. See ./task-processor.ts for the full chain.
 */
export abstract class TaskProcessorTaskData extends TaskProcessorWidth {
    public setSegmentsInfo(data: IGanttData, onLoad: boolean): ITaskSegment[] {
        const taskSettings: TaskFieldsModel = this.parent.taskFields;
        let ganttSegments: ITaskSegment[] = [];
        let segments: ITaskSegment[];
        let sumOfDuration: number = 0;
        let remainingDuration: number = 0;
        let totalOffsetDuration: number = 0;
        const predefinedProperties: string[] = [this.parent.taskFields.duration, this.parent.taskFields.endDate,
            this.parent.taskFields.startDate, this.parent.taskFields.id];
        const taskData: object[] = [];
        const calendarContext: CalendarContext = data.ganttProperties.calendarContext;
        const isDialogEdit: boolean = this.parent.editModule && this.parent.editModule.dialogModule && this.parent.editModule.dialogModule['isEdit'];
        if (!isNullOrUndefined(this.parent.taskFields.segments)) {
            segments = onLoad ? data.taskData[this.parent.taskFields.segments] : data.ganttProperties.segments;
            if (!onLoad) {
                if (data.taskData[this.parent.taskFields.segments] && data.taskData[this.parent.taskFields.segments].length > 0) {
                    data.taskData[this.parent.taskFields.segments].forEach((segment: Object) => {
                        const cleanedObject: Object = {};
                        const extraProperties: Object = {};
                        for (const key in segment) {
                            if (predefinedProperties.indexOf(key) !== -1) {
                                cleanedObject[key as string] = segment[key as string];
                            } else {
                                extraProperties[key as string] = segment[key as string];
                            }
                        }
                        this.customSegmentProperties.push(extraProperties);
                    });
                }
            }
            if (!isNullOrUndefined(segments) && segments.length > 1) {
                this.sortSegmentsData(segments, onLoad, data.ganttProperties);
                for (let i: number = 0; i < segments.length; i++) {
                    let segment: ITaskSegment = segments[i as number];
                    let startDate: Date = onLoad ? segment[taskSettings.startDate] : segment.startDate;
                    let endDate: Date = onLoad ? segment[taskSettings.endDate] : segment.endDate;
                    let duration: number = onLoad ? segment[taskSettings.duration] : segment.duration;
                    startDate = this.getDateFromFormat(startDate);
                    startDate = this.checkStartDate(startDate, data.ganttProperties, false);
                    if (!isNullOrUndefined(duration)) {
                        endDate = this.getEndDate(startDate, duration, data.ganttProperties.durationUnit, data.ganttProperties, false);
                        if (taskSettings.duration) {
                            remainingDuration = data.ganttProperties.duration - sumOfDuration;
                            if (remainingDuration <= 0) {
                                continue;
                            }
                            duration = i === segments.length - 1 ? remainingDuration : remainingDuration > 0 &&
                                    duration > remainingDuration ? remainingDuration : duration;
                            endDate = this.getEndDate(startDate, duration, data.ganttProperties.durationUnit, data.ganttProperties, false);
                        } else if (!taskSettings.duration && taskSettings.endDate && endDate) {
                            endDate = (!isNullOrUndefined(data.ganttProperties.endDate)) && endDate.getTime() >=
                            data.ganttProperties.endDate.getTime() && i === segments.length - 1 ? data.ganttProperties.endDate : endDate;
                            duration = this.getDuration(
                                startDate, endDate, data.ganttProperties.durationUnit, data.ganttProperties.isAutoSchedule,
                                data.ganttProperties.isMilestone, undefined, calendarContext
                            );
                            if (ganttSegments.length > 0 && endDate.getTime() < startDate.getTime()
                                && endDate.getTime() <= data.ganttProperties.endDate.getTime()) {
                                ganttSegments[i - 1].duration = this.getDuration(
                                    ganttSegments[i - 1].startDate, data.ganttProperties.endDate, data.ganttProperties.durationUnit,
                                    data.ganttProperties.isAutoSchedule, data.ganttProperties.isMilestone, undefined, calendarContext);
                                continue;
                            }
                        }
                    }
                    else {
                        endDate = this.getDateFromFormat(endDate);
                        if (endDate && (isNullOrUndefined(duration) || String(duration) === '')) {
                            let dayEndTime: number;
                            const exception: {
                                hasException: boolean;
                                data: any;
                            } = calendarContext.getExceptionForDate(endDate);
                            if (exception.hasException) {
                                if (exception.data.endTime != null) {
                                    dayEndTime = exception.data.endTime;
                                }
                            } else if (this.parent.weekWorkingTime.length > 0) {
                                dayEndTime = this.parent['getEndTime'](endDate);
                                dayEndTime = this.parent['getEndTime'](endDate);
                            }
                            else {
                                dayEndTime = this.parent.defaultEndTime;
                            }
                            if (endDate.getHours() === 0 && dayEndTime !== 86400) {
                                this.setTime(dayEndTime, endDate);
                            }
                        }
                        endDate = this.checkEndDate(endDate, data.ganttProperties, false);
                        duration = this.getDuration(startDate, endDate, data.ganttProperties.durationUnit,
                                                    data.ganttProperties.isAutoSchedule, data.ganttProperties.isMilestone,
                                                    undefined, calendarContext);
                        if (!isNullOrUndefined(ganttSegments[i - 1])) {
                            totalOffsetDuration += this.getDuration(ganttSegments[i - 1].endDate, startDate,
                                                                    data.ganttProperties.durationUnit, data.ganttProperties.isAutoSchedule,
                                                                    data.ganttProperties.isMilestone, undefined, calendarContext);
                            totalOffsetDuration = (totalOffsetDuration < 1) ? 1 : totalOffsetDuration;
                        }
                        if (taskSettings.duration) {
                            remainingDuration = data.ganttProperties.duration - sumOfDuration - totalOffsetDuration;
                            if (remainingDuration <= 0) {
                                continue;
                            }
                            duration = i === segments.length - 1 ? remainingDuration : remainingDuration > 0 &&
                                    duration > remainingDuration ? remainingDuration : duration;
                            endDate = this.getEndDate(startDate, duration, data.ganttProperties.durationUnit, data.ganttProperties, false);
                        } else if (!taskSettings.duration && taskSettings.endDate && endDate) {
                            duration = this.getDuration(
                                startDate, endDate, data.ganttProperties.durationUnit, data.ganttProperties.isAutoSchedule,
                                data.ganttProperties.isMilestone, undefined, calendarContext
                            );
                            if (ganttSegments.length > 0 && endDate.getTime() < startDate.getTime()
                                && endDate.getTime() <= data.ganttProperties.endDate.getTime()) {
                                ganttSegments[i - 1].duration = this.getDuration(
                                    ganttSegments[i - 1].startDate, data.ganttProperties.endDate, data.ganttProperties.durationUnit,
                                    data.ganttProperties.isAutoSchedule, data.ganttProperties.isMilestone, undefined, calendarContext);
                                continue;
                            }
                        }
                    }
                    segment = {};
                    if (!(startDate && endDate) || !(startDate && !isNullOrUndefined(duration))) {
                        break;
                    }
                    sumOfDuration += Number(duration);
                    segment.startDate = startDate;
                    segment.endDate = endDate;
                    segment.duration = Number(duration);
                    segment.width = 0;
                    segment.left = 0;
                    segment.segmentIndex = i;
                    ganttSegments.push(segment);
                    if (!isNullOrUndefined(ganttSegments[i - 1])) {
                        let unit: string;
                        if (onLoad) {
                            unit = data.ganttProperties.durationUnit;
                        }
                        else if (!isNullOrUndefined(this.parent.timelineSettings.bottomTier)) {
                            if (this.parent.timelineSettings.bottomTier.unit === 'Minutes') {
                                unit = 'minute';
                            }
                            else if (this.parent.timelineSettings.bottomTier.unit === 'Hour') {
                                unit = 'hour';
                            }
                            else {
                                unit = data.ganttProperties.durationUnit;
                            }
                        }
                        else {
                            unit = data.ganttProperties.durationUnit;
                        }
                        const offsetDuration: number = this.getDuration(
                            ganttSegments[i - 1].endDate, ganttSegments[i as number].startDate, unit,
                            data.ganttProperties.isAutoSchedule, data.ganttProperties.isMilestone, undefined, calendarContext);
                        segment.offsetDuration = offsetDuration;
                        if (offsetDuration < 1) {
                            if (this.parent.weekWorkingTime.length === 0) {
                                segment.startDate = this.getEndDate(
                                    ganttSegments[i - 1].endDate, 1, data.ganttProperties.durationUnit, data.ganttProperties, false
                                );
                            }
                            else {
                                const prevSegmentDate: Date = new Date(ganttSegments[i - 1].endDate.getTime());
                                segment.startDate = new Date(prevSegmentDate.setHours(prevSegmentDate.getHours() + 24));
                                if (this.isOnHolidayOrWeekEnd(segment.startDate, true, calendarContext)) {
                                    do {
                                        segment.startDate.setDate(segment.startDate.getDate() + 1);
                                    }
                                    while (this.isOnHolidayOrWeekEnd(segment.startDate, true, calendarContext));
                                }
                                if ((!this.parent.includeWeekend)) {
                                    segment.startDate = this.getNextWorkingDay(segment.startDate, calendarContext);
                                }
                                const dayEndTime: number = this.parent['getEndTime'](ganttSegments[i - 1].endDate);
                                if (this.getSecondsInDecimal(ganttSegments[i - 1].endDate) === dayEndTime) {
                                    this.setTime(this.parent['getEndTime'](segment.startDate), segment.startDate);
                                }
                            }
                            segment.startDate = this.checkStartDate(segment.startDate, data.ganttProperties, false);
                            segment.endDate = this.getEndDate(
                                segment.startDate, segment.duration, data.ganttProperties.durationUnit, data.ganttProperties, false
                            );
                            segment.endDate = !taskSettings.duration && taskSettings.endDate
                                && segment.endDate > data.ganttProperties.endDate ? data.ganttProperties.endDate : segment.endDate;
                            segment.offsetDuration = 1;
                        }

                    } else {
                        segment.offsetDuration = 0;
                    }
                    /* eslint-disable-next-line */
                    const segmentData: ITaskSegment[] = data[this.parent.taskFields.segments] ? data[this.parent.taskFields.segments] : segments;
                    taskData.push(this.setSegmentTaskData(segment, segmentData[i as number]));
                }
                this.parent.setRecordValue('duration', sumOfDuration, data.ganttProperties, true);
                if (!isNullOrUndefined(ganttSegments[ganttSegments.length - 1])) {
                    this.parent.setRecordValue('endDate', ganttSegments[ganttSegments.length - 1].endDate, data.ganttProperties, true);
                }
                if (!isNullOrUndefined(taskSettings.endDate) && !isNullOrUndefined(ganttSegments[ganttSegments.length - 1])) {
                    this.parent.setRecordValue(this.parent.taskFields.endDate, ganttSegments[ganttSegments.length - 1].endDate, data, true);
                }
                if (!onLoad && taskData && taskData.length > 0) {
                    taskData.forEach((task: Object, index: number) => {
                        const mergedObject: Object = Object.assign({}, task, this.customSegmentProperties[index as number]);
                        taskData[index as number] = mergedObject;
                    });
                }
                this.parent.setRecordValue('taskData.' + this.parent.taskFields.segments, taskData, data);
            }
        }
        // Dialog-edit segment delete action for single segment, duration value incorrectly updates
        if (!isNullOrUndefined(segments) && segments.length === 0 && isDialogEdit) {
            const ganttProp: ITaskData = data.ganttProperties;
            const endDate: Date = this.parent.dataOperation.getEndDate(
                ganttProp.startDate, ganttProp.duration, ganttProp.durationUnit, ganttProp, false);
            this.parent.setRecordValue('endDate', endDate, data.ganttProperties, true);
            if (!isNullOrUndefined(this.parent.taskFields.endDate)) {
                this.parent.setRecordValue(this.parent.taskFields.endDate, endDate, data, true);
            }
            this.parent.setRecordValue('segments', segments, data.ganttProperties, true);
            this.parent.setRecordValue(this.parent.taskFields.segments, segments, data, true);
        }
        // Load time remove the segment in consideration if segement length is 1
        if (!isNullOrUndefined(segments) && segments.length === 1 && this.parent.isLoad) {
            this.parent.setRecordValue(this.parent.taskFields.segments, [], data, true);
            this.parent.setRecordValue(this.parent.taskFields.segments, [], data.taskData, true);
        }
        if (ganttSegments.length > 1) {
            this.parent.setRecordValue('segments', ganttSegments, data.ganttProperties, true);
            this.parent.setRecordValue(this.parent.taskFields.segments, data.taskData[this.parent.taskFields.segments], data, true);
        } else {
            ganttSegments = null;
        }
        return ganttSegments;
    }

    /**
     *
     * @param {IGanttData} ganttData .
     * @returns {void} .
     * @private
     */
    public updateTaskData(ganttData: IGanttData): void {
        const dataMapping: TaskFieldsModel = this.parent.taskFields;
        const ganttProperties: ITaskData = ganttData.ganttProperties;
        if (!isNullOrUndefined(ganttData.taskData)) {
            const data: Object = ganttData.taskData;
            if (dataMapping.id) {
                this.parent.setRecordValue('taskData.' + dataMapping.id, ganttProperties.taskId, ganttData);
                this.parent.setRecordValue(dataMapping.id, ganttProperties.taskId, ganttData);
            }
            if (dataMapping.name) {
                if (!this.parent.isLoad) {
                    this.parent.setRecordValue('taskData.' + dataMapping.name, ganttProperties.taskName, ganttData);
                }
                this.parent.setRecordValue(dataMapping.name, ganttProperties.taskName, ganttData);
            }
            if (dataMapping.startDate) {
                this.setRecordDate(ganttData, ganttProperties.startDate, dataMapping.startDate);
            }
            else {
                this.setRecordDate(ganttData, ganttProperties.startDate, 'StartDate');
            }
            if (dataMapping.endDate) {
                this.setRecordDate(ganttData, ganttProperties.endDate, dataMapping.endDate);
            }
            else {
                this.setRecordDate(ganttData, ganttProperties.endDate, 'EndDate');
            }
            if (dataMapping.duration) {
                if (isNullOrUndefined(dataMapping.milestone) || (!isNullOrUndefined(dataMapping.milestone) &&
                    !ganttData.taskData[dataMapping.milestone])) {
                    this.setRecordDuration(ganttData, dataMapping.duration);
                }
            }
            if (dataMapping.durationUnit) {
                data[dataMapping.durationUnit] = ganttProperties.durationUnit;
            }
            if (dataMapping.progress) {
                if (!this.parent.isLoad) {
                    this.parent.setRecordValue('taskData.' + dataMapping.progress, ganttProperties.progress, ganttData);
                }
                this.parent.setRecordValue(dataMapping.progress, ganttProperties.progress, ganttData);
            }
            if (dataMapping.isRollup) {
                if (!this.parent.isLoad) {
                    this.parent.setRecordValue('taskData.' + dataMapping.isRollup, ganttProperties.isRollup, ganttData);
                }
                this.parent.setRecordValue(dataMapping.isRollup, ganttProperties.isRollup, ganttData);
            }
            if (dataMapping.baselineStartDate) {
                this.setRecordDate(ganttData, ganttProperties.baselineStartDate, dataMapping.baselineStartDate);
            }
            if (dataMapping.baselineEndDate) {
                this.setRecordDate(ganttData, ganttProperties.baselineEndDate, dataMapping.baselineEndDate);
            }
            if (dataMapping.baselineDuration) {
                this.setRecordDuration(ganttData, dataMapping.baselineDuration, true);
            }
            // Multiple baseline mappings. A baseline not yet computed on a new record is skipped so its source values survive.
            for (let n: number = 1; n <= 5; n++) {
                const suffix: string = n.toString();
                if (ganttProperties['baselineStartDate' + suffix] === undefined &&
                    ganttProperties['baselineEndDate' + suffix] === undefined &&
                    ganttProperties['baselineDuration' + suffix] === undefined) {
                    continue;
                }
                if (dataMapping['baselineStartDate' + suffix]) {
                    this.setRecordDate(ganttData, ganttProperties['baselineStartDate' + suffix], dataMapping['baselineStartDate' + suffix]);
                }
                if (dataMapping['baselineEndDate' + suffix]) {
                    this.setRecordDate(ganttData, ganttProperties['baselineEndDate' + suffix], dataMapping['baselineEndDate' + suffix]);
                }
                if (dataMapping['baselineDuration' + suffix]) {
                    this.setRecordDuration(ganttData, dataMapping['baselineDuration' + suffix], true, n);
                }
            }
            if (dataMapping.notes) {
                if (!this.parent.isLoad) {
                    this.parent.setRecordValue('taskData.' + dataMapping.notes, ganttProperties.notes, ganttData);
                }
                this.parent.setRecordValue(dataMapping.notes, ganttProperties.notes, ganttData);
            }
            if (dataMapping.cssClass) {
                if (!this.parent.isLoad) {
                    this.parent.setRecordValue('taskData.' + dataMapping.cssClass, ganttProperties.cssClass, ganttData);
                }
                this.parent.setRecordValue(dataMapping.cssClass, ganttProperties.cssClass, ganttData);
            }
            if (dataMapping.indicators) {
                if (!this.parent.isLoad) {
                    this.parent.setRecordValue('taskData.' + dataMapping.indicators, ganttProperties.indicators, ganttData);
                }
                this.parent.setRecordValue(dataMapping.indicators, ganttProperties.indicators, ganttData);
            }
            if (dataMapping.parentID) {
                const parentID: string = this.parent.viewType === 'ProjectView' ? ganttProperties.parentId : data[dataMapping.parentID];
                this.parent.setRecordValue('taskData.' + dataMapping.parentID, parentID, ganttData);
                this.parent.setRecordValue(dataMapping.parentID, ganttProperties.parentId, ganttData);
            }
            if (dataMapping.work) {
                if (!this.parent.isLoad) {
                    this.parent.setRecordValue(
                        'taskData.' + dataMapping.work,
                        ganttProperties.work, ganttData);
                }
                this.parent.setRecordValue(dataMapping.work, ganttProperties.work, ganttData);
            }
            if (dataMapping.type) {
                this.parent.setRecordValue('taskData.' + dataMapping.type, ganttProperties.taskType, ganttData);
                this.parent.setRecordValue(dataMapping.type, ganttProperties.taskType, ganttData);
            }
            if (dataMapping.constraintDate) {
                this.setRecordDate(ganttData, ganttProperties.constraintDate, dataMapping.constraintDate);
            }
            if (dataMapping.constraintType) {
                if (!this.parent.isLoad) {
                    this.parent.setRecordValue('taskData.' + dataMapping.constraintType, ganttProperties.constraintType, ganttData);
                }
                this.parent.setRecordValue(dataMapping.constraintType, ganttProperties.constraintType, ganttData);
            }
            if (dataMapping.inactiveState && this.parent.inactiveTaskModule) {
                this.parent.setRecordValue('taskData.' + dataMapping.inactiveState, ganttProperties.isInactive, ganttData);
                this.parent.setRecordValue(dataMapping.inactiveState, ganttProperties.isInactive, ganttData);
            }
            if (dataMapping.milestone && dataMapping.inactiveState && this.parent.inactiveTaskModule) {
                this.parent.setRecordValue('taskData.' + dataMapping.milestone, ganttProperties.isMilestone, ganttData);
                this.parent.setRecordValue(dataMapping.milestone, ganttProperties.isMilestone, ganttData);
            }
        }
    }

    /**
     *
     * @param {IGanttData} ganttData .
     * @param {string} fieldName .
     * @returns {void} .
     * @private
     */
    public updateMappingData(ganttData: IGanttData, fieldName: string): void {
        const columnMapping: Object = this.parent.columnMapping;
        const ganttProp: ITaskData = ganttData.ganttProperties;
        if (isNullOrUndefined(columnMapping[fieldName as string]) && fieldName !== 'taskType' && fieldName !== 'segments') {
            return;
        }
        if (fieldName === 'predecessorName') {
            //
        } else if (fieldName === 'resourceInfo') {
            const resourceData: Object[] = ganttProp.resourceInfo;
            const resourceSettings: ResourceFieldsModel = this.parent.resourceFields;
            // eslint-disable-next-line
            const resourcesId: number[] = []; let resourcesName: string[] = [];
            if (!isNullOrUndefined(resourceData)) {
                for (let i: number = 0; i < resourceData.length; i++) {
                    resourcesId.push(resourceData[i as number][resourceSettings.id]);
                    let resName: string = resourceData[i as number][resourceSettings.name];
                    const resourceUnit: number = resourceData[i as number][resourceSettings.unit];
                    if (resourceUnit !== 100) {
                        resName += '[' + resourceUnit + '%' + ']';
                    }
                    if (resName) {
                        resourcesName.push(resName);
                    }
                }
            }
            this.parent.setRecordValue('resourceNames', resourcesName.join(','), ganttProp, true);
            if (this.isResourceString) {
                if (
                    ganttData.taskData[this.parent.taskFields.resourceInfo] &&
                    ganttData.taskData[this.parent.taskFields.resourceInfo][0]
                ) {
                    ganttData.taskData[this.parent.taskFields.resourceInfo] =
                        ganttData.taskData[this.parent.taskFields.resourceInfo][0][resourceSettings.name];
                }
                this.updateTaskDataResource(ganttData);
            } else {
                this.updateTaskDataResource(ganttData);
            }
            this.parent.setRecordValue(columnMapping[fieldName as string], resourcesName.join(','), ganttData);
        } else if (fieldName === 'startDate' || fieldName === 'endDate') {
            this.setRecordDate(ganttData, ganttProp[fieldName as string], columnMapping[fieldName as string]);
        } else if (fieldName === 'duration') {
            this.setRecordDuration(ganttData, columnMapping[fieldName as string]);
        }
        else if (fieldName === 'baselineStartDate' || fieldName === 'baselineEndDate') {
            this.setRecordDate(ganttData, ganttProp[fieldName as string], columnMapping[fieldName as string]);
        }
        else if (fieldName === 'baselineDuration') {
            this.setRecordDuration(ganttData, columnMapping[fieldName as string], true);
        } else if (fieldName === 'work') {
            this.parent.setRecordValue(
                'taskData.' + columnMapping[fieldName as string],
                ganttProp.work, ganttData);
            this.parent.setRecordValue(columnMapping[fieldName as string], ganttProp[fieldName as string], ganttData);
        } else if (fieldName === 'type') {
            this.parent.setRecordValue('taskData.' + columnMapping[fieldName as string], ganttProp.taskType, ganttData);
            this.parent.setRecordValue(columnMapping[fieldName as string], ganttProp.taskType, ganttData);
        } else if (fieldName === 'manual') {
            this.parent.setRecordValue('taskData.' + columnMapping[fieldName as string], !ganttProp.isAutoSchedule, ganttData);
            this.parent.setRecordValue(columnMapping[fieldName as string], !ganttProp.isAutoSchedule, ganttData);
        } else if (fieldName === 'segments') {
            this.parent.setRecordValue('taskData.' + this.parent.taskFields.segments, this.segmentTaskData(ganttData), ganttData);
        } else {
            this.parent.setRecordValue('taskData.' + columnMapping[fieldName as string], ganttProp[fieldName as string], ganttData);
            this.parent.setRecordValue(columnMapping[fieldName as string], ganttProp[fieldName as string], ganttData);
        }
    }

    protected processCustomColumns(data: Object): void {
        if (!this.parent.customColumns || this.parent.customColumns.length === 0) {
            return;
        }
        this.parent.customColumns.forEach((column: string) => {
            const currentColumn: ColumnModel = this.parent.getColumnByField(column, this.parent.ganttColumns);
            if (currentColumn && currentColumn.type === 'date' || currentColumn.type === 'datetime') {
                const value: string | Date = data[column as string];
                if (value == null) {
                    return;
                }
                const isValidDateString: boolean =
                    (typeof value === 'string') && this.isValidDateString(value);
                const isValidDateObject: boolean =
                    value instanceof Date && !isNaN(value.getTime());
                if (isValidDateString || isValidDateObject) {
                    const dateValue: Date = isValidDateString ? new Date(value) : value as Date;
                    data[column as string] = this.getDateFromFormat(dateValue, true);
                }
            }
        });
    }

    /**
     * Appends a Gantt record to the end of the flatData array and updates the flatDataMap.
     * @param {IGanttData} ganttData - The Gantt data record to append, containing ganttProperties with a rowUniqueID.
     * @returns {void}.
     * @private
     */
    public appendGanttRecord(ganttData: IGanttData): void {
        // Detect if dataset contains UNSCHEDULED tasks at initial load
        // This flag is used later to conditionally adjust timeline logic
        if (!this.isHavingUnscheduledTaskOnLoad && this.isUnscheduledTask(ganttData.ganttProperties)[0] &&
        this.isUnscheduledTask(ganttData.ganttProperties)[1] === 'duration') {
            // Condition applies for:
            // 1. Unscheduled parent task that has child records (hierarchical validation)
            // 2. Unscheduled root-level task with no parent and no child records
            if (isNullOrUndefined(ganttData.parentItem)) {
                this.isHavingUnscheduledTaskOnLoad = true;
            }
        }
        // Maintain O(1) lookup caches consumed by getTaskByUniqueID/getParentTask and getRecordByID.
        if (this.parent.uniqueIDMap) {
            this.parent.uniqueIDMap.set(ganttData.uniqueID, ganttData);
        }
        if (this.parent.flatRecordMap && ganttData.ganttProperties) {
            this.parent.flatRecordMap.set(String(ganttData.ganttProperties.rowUniqueID), ganttData);
        }
        this.parent.flatData.push(ganttData);
    }

    protected constructDataSource(dataSource: Object[]): void {
        const mappingData: Object[] = new DataManager(dataSource).executeLocal(new Query()
            .group(this.parent.taskFields.parentID));
        const rootData: Object[] = [];
        let index: number;
        for (let i: number = 0; i < mappingData.length; i++) {
            const groupData: Group = mappingData[i as number];
            if (!isNullOrUndefined(groupData.key)) {
                const key: string = groupData.key.toString();
                index = this.taskIds[key as string] !== undefined ? this.taskIds[key as string] : -1;
                if (index > -1) {
                    if (!isNullOrUndefined(groupData.key)) {
                        dataSource[index as number][this.parent.taskFields.child] = groupData.items;
                        continue;
                    }
                }
            }
            if (index !== -1 || (this.parent.loadChildOnDemand && this.parent.taskFields.hasChildMapping)) {
                rootData.push.apply(rootData, groupData.items);    // eslint-disable-line
            }
        }
        this.hierarchyData = this.dataReorder(dataSource, rootData);
    }
}
