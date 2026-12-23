import { TaskFieldsModel } from '../../models/models';
import { Gantt } from '../gantt';
import { IGanttData, ITaskData } from '../interface';
import { getValue, isNullOrUndefined, setValue } from '@syncfusion/ej2-base';
import { TaskProcessorMapping } from './task-processor-mapping';
import { isAggregateRow } from '../utils';

/**
 * Duration, work-unit, task-type and date validation, and DST detection. Depth 0.
 *
 * One layer of the `TaskProcessor` class, not a collaborator. `TaskProcessor`
 * extends the top of this chain, so every member below is part of
 * `TaskProcessor` at runtime. See ./task-processor.ts for the full chain.
 */
export abstract class TaskProcessorValidation extends TaskProcessorMapping {
    protected getValidatedTaskData(): Object[] {
        const dataMapping: TaskFieldsModel = this.parent.taskFields;
        const updateTaskData: Object[] = [];
        const validatedTasks: IGanttData[] = Array.from(this.validatedGanttData.values());
        for (const ganttData of validatedTasks) {
            if (!ganttData.taskData) {
                continue;
            }
            const cloneTaskData: Object = Object.assign({}, ganttData.taskData);
            const ganttProperties: ITaskData = ganttData.ganttProperties;
            if (cloneTaskData[dataMapping.startDate]) {
                cloneTaskData[dataMapping.startDate] = ganttProperties.startDate;
            }
            if (cloneTaskData[dataMapping.endDate]) {
                cloneTaskData[dataMapping.endDate] = ganttProperties.endDate;
            }
            if (cloneTaskData[dataMapping.duration]) {
                cloneTaskData[dataMapping.duration] = ganttProperties.duration;
            }
            if (cloneTaskData[dataMapping.work]) {
                cloneTaskData[dataMapping.work] = ganttProperties.work;
            }
            if (cloneTaskData[dataMapping.progress]) {
                cloneTaskData[dataMapping.progress] = ganttProperties.progress;
            }
            if (cloneTaskData[dataMapping.constraintType]) {
                cloneTaskData[dataMapping.constraintType] = ganttProperties.constraintType;
            }
            if (cloneTaskData[dataMapping.constraintDate]) {
                cloneTaskData[dataMapping.constraintDate] = ganttProperties.constraintDate;
            }
            if (cloneTaskData[dataMapping.segments]) {
                cloneTaskData[dataMapping.segments] = ganttData[dataMapping.segments];
            }
            if (cloneTaskData[dataMapping.baselineStartDate]) {
                cloneTaskData[dataMapping.baselineStartDate] = ganttProperties.baselineStartDate;
            }
            if (cloneTaskData[dataMapping.baselineEndDate]) {
                cloneTaskData[dataMapping.baselineEndDate] = ganttProperties.baselineEndDate;
            }
            // Multiple baseline mappings
            if (cloneTaskData[dataMapping.baselineStartDate1]) {
                cloneTaskData[dataMapping.baselineStartDate1] = ganttProperties['baselineStartDate1'];
            }
            if (cloneTaskData[dataMapping.baselineEndDate1]) {
                cloneTaskData[dataMapping.baselineEndDate1] = ganttProperties['baselineEndDate1'];
            }
            if (cloneTaskData[dataMapping.baselineStartDate2]) {
                cloneTaskData[dataMapping.baselineStartDate2] = ganttProperties['baselineStartDate2'];
            }
            if (cloneTaskData[dataMapping.baselineEndDate2]) {
                cloneTaskData[dataMapping.baselineEndDate2] = ganttProperties['baselineEndDate2'];
            }
            if (cloneTaskData[dataMapping.baselineStartDate3]) {
                cloneTaskData[dataMapping.baselineStartDate3] = ganttProperties['baselineStartDate3'];
            }
            if (cloneTaskData[dataMapping.baselineEndDate3]) {
                cloneTaskData[dataMapping.baselineEndDate3] = ganttProperties['baselineEndDate3'];
            }
            if (this.parent.timezone && !isNullOrUndefined(this.parent.editModule)) {
                this.parent.editModule['processStandardDateFields'](cloneTaskData, cloneTaskData, this.parent, 'remove');
            }
            updateTaskData.push(cloneTaskData);
        }
        return updateTaskData;
    }

    /**
     * To calculate parent progress value
     *
     * @param {IGanttData} childGanttRecord .
     * @returns {object} .
     * @private
     */
    public getParentProgress(childGanttRecord: IGanttData): Object {
        let durationInDay: number = 0;
        const progressValues: Object = {};
        let totSeconds: number;
        if (childGanttRecord.ganttProperties.calendarContext &&
            childGanttRecord.ganttProperties.calendarContext.hasEffectiveWeeklySchedule()) {
            totSeconds = this.parent['getSecondsPerDayForContext'](
                childGanttRecord.ganttProperties.startDate ?
                    childGanttRecord.ganttProperties.startDate : childGanttRecord.ganttProperties.endDate,
                childGanttRecord.ganttProperties.calendarContext);
        }
        else if (this.parent.weekWorkingTime.length > 0) {
            totSeconds = this.parent['getSecondsPerDay'](childGanttRecord.ganttProperties.startDate ? childGanttRecord.ganttProperties.startDate : childGanttRecord.ganttProperties.endDate);
        }
        else {
            totSeconds = this.parent.secondsPerDay;
        }
        switch (childGanttRecord.ganttProperties.durationUnit) {
        case 'hour':
            durationInDay = (childGanttRecord.ganttProperties.duration / (totSeconds / 3600));
            break;
        case 'minute':
            durationInDay = (childGanttRecord.ganttProperties.duration / (totSeconds / 60));
            break;
        default:
            durationInDay = childGanttRecord.ganttProperties.duration;
        }

        if (childGanttRecord.hasChildRecords) {
            setValue('totalProgress', childGanttRecord.ganttProperties.totalProgress, progressValues);
            setValue('totalDuration', childGanttRecord.ganttProperties.totalDuration ? childGanttRecord.ganttProperties.totalDuration : 0, progressValues);
        } else {
            setValue('totalProgress', childGanttRecord.ganttProperties.progress * durationInDay, progressValues);
            setValue('totalDuration', durationInDay, progressValues);
        }
        return progressValues;
    }

    public getDSTTransitions(year: number, timeZone: string): { dstStart: Date, dstEnd: Date } {
        function findLastSunday(year: number, month: number): Date {
            const lastDayOfMonth: Date = new Date(Date.UTC(year, month + 1, 0)); // Last day of the month
            const lastSunday: Date = new Date(Date.UTC(year, month, lastDayOfMonth.getUTCDate() - lastDayOfMonth.getUTCDay()));
            return lastSunday;
        }
        function convertToTimezone(date: Date, timeZone: string): Date {
            const formatter: Intl.DateTimeFormat = new Intl.DateTimeFormat('en-US', {
                timeZone,
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false
            });
            const formattedDate: string = formatter.format(date);
            const [month, day, year, hour, minute, second] = formattedDate.match(/\d+/g)!.map(Number);
            return new Date(year, month - 1, day, hour, minute, second);
        }
        const dstStartDate: Date = findLastSunday(year, 2);
        const dstEndDate: Date = findLastSunday(year, 9);
        return {
            dstStart: convertToTimezone(dstStartDate, timeZone),
            dstEnd: convertToTimezone(dstEndDate, timeZone)
        };
    }

    protected setRecordDuration(task: IGanttData, mapping: string, isBaseline?: boolean, baselineIndex?: number): void {
        const duration: number = isBaseline ? task.ganttProperties['baselineDuration' + (baselineIndex ? baselineIndex.toString() : '')] :
            task.ganttProperties.duration;
        const durationUnit: string = task.ganttProperties.durationUnit;
        if (!isNullOrUndefined(duration)) {
            this.parent.setRecordValue(mapping, duration, task);
            /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
            const durationValue: any = (getValue(mapping, task.taskData));
            if (isNaN(durationValue) && isNullOrUndefined(this.parent.taskFields.durationUnit) && !isNullOrUndefined(durationValue)) {
                this.parent.setRecordValue('taskData.' + mapping, this.getDurationString(duration, durationUnit), task);
            } else {
                // Prevent taskData duration from being incorrectly updated by initial load actions
                if (!isNullOrUndefined(durationValue) || !this.parent.isLoad) {
                    if (typeof durationValue === 'string') {
                        this.parent.setRecordValue('taskData.' + mapping, duration.toString(), task);
                    } else {
                        this.parent.setRecordValue('taskData.' + mapping, duration, task);
                    }
                }
            }
        } else {
            this.parent.setRecordValue(mapping, duration, task);
            this.parent.setRecordValue('taskData.' + mapping, duration, task);
        }
        if (this.parent.taskFields.durationUnit) {
            task.taskData[this.parent.taskFields.durationUnit] = task.ganttProperties.durationUnit;
        }
    }

    public hasDSTTransition(year: number): boolean {
        if (year in this.cache) {
            return this.cache[year as number];
        }
        let start: number = 0;
        let end: number = 11;
        const baseOffset: number = new Date(year, start, 1).getTimezoneOffset();
        while (start <= end) {
            const mid: number = Math.floor((start + end) / 2);
            const currentOffset: number = new Date(year, mid, 1).getTimezoneOffset();
            if (currentOffset !== baseOffset) {
                this.cache[year as number] = true;
                return true;
            }
            if (currentOffset > baseOffset) {
                end = mid - 1;
            } else {
                start = mid + 1;
            }
        }
        this.cache[year as number] = false;
        return false;
    }

    protected resolveAndApplyWorkingTimes(startDate?: Date | null, endDate?: Date | null):
    { startTime?: number; endTime?: number } {
        const result: { startTime?: number; endTime?: number } = {};
        const hasCustomSchedule: boolean = this.parent.weekWorkingTime.length > 0;
        if (startDate) {
            const startTime: number = hasCustomSchedule ? this.parent['getStartTime'](startDate)
                : this.parent.defaultStartTime;
            result.startTime = startTime;
            if (startDate.getHours() === 0) {
                this.setTime(startTime, startDate);
            }
        }
        if (endDate) {
            const endTime: number = hasCustomSchedule ? this.parent['getEndTime'](endDate)
                : this.parent.defaultEndTime;
            result.endTime = endTime;
            if (endDate.getHours() === 0 && endTime !== 86400) {
                this.setTime(endTime, endDate);
            }
        }
        return result;
    }

    protected validateDurationUnitMapping(durationUnit: string): string {
        let unit: string = durationUnit;
        if ((unit === 'minute') || (unit === 'minutes') || (unit === 'm') || (unit === 'min')) {
            unit = 'minute';
        } else if ((unit === 'hour') || (unit === 'hours') || (unit === 'h') || (unit === 'hr')) {
            unit = 'hour';
        } else if ((unit === 'day') || (unit === 'days') || (unit === 'd')) {
            unit = 'day';
        } else if ((unit === 'week') || (unit === 'weeks') || (unit === 'w') || (unit === 'wk')) {
            unit = 'week';
        } else if ((unit === 'month') || (unit === 'months') || (unit === 'mo') || (unit === 'mon')) {
            unit = 'month';
        } else {
            if (!isNullOrUndefined(this.parent.durationUnit)) {
                unit = this.parent.durationUnit.toLocaleLowerCase();
            }
        }
        return unit;
    }

    protected isUnscheduledTask(ganttProperties: ITaskData, parantData?: IGanttData): [boolean, string | null] {
        const properties: string[] = ['startDate', 'endDate', 'duration'];
        let count: number = 0;
        let filledProperty: string | null = null;
        for (const prop of properties) {
            if (ganttProperties && !isNullOrUndefined(ganttProperties[prop as string])) {
                count++;
                filledProperty = prop;
            }
        }
        if (count === 1 || (count === 0 && !isNullOrUndefined(parantData) && parantData.hasChildRecords)) {
            return [true, filledProperty];
        } else {
            return [false, null];
        }
    }

    protected setRecordDate(task: IGanttData, value: Date | string, mapping: string): void {
        const tempDate: Date = typeof value === 'string' ? new Date(value as string) : value;
        if (!isNullOrUndefined(value)) {
            value = new Date(tempDate.getTime());
        }
        this.parent.setRecordValue(mapping, value, task);
        if (!isNullOrUndefined(value)) {
            value = new Date(tempDate.getTime());
        }
        if (!this.parent.isLoad && !this.parent.isDynamicData) {
            this.parent.setRecordValue('taskData.' + mapping, value, task);
        }
        this.parent.isDynamicData = false;
    }

    protected getDurationInDay(duration: number, durationUnit: string): number {
        if (durationUnit === 'day') {
            return duration;
        } else if (durationUnit === 'hour') {
            return duration / (this.parent.secondsPerDay / 3600);
        } else if (durationUnit === 'week') {
            return duration * this.parent.daysPerWeek;
        } else if (durationUnit === 'month') {
            return duration * this.parent.daysPerMonth;
        } else {
            return duration / (this.parent.secondsPerDay / 60);
        }
    }

    protected validateTaskTypeMapping(taskType: string): string {
        let type: string = taskType;
        if (type === 'FixedDuration') {
            type = 'FixedDuration';
        } else if (type === 'FixedUnit') {
            type = 'FixedUnit';
        } else if (type === 'FixedWork') {
            type = 'FixedWork';
        } else {
            type = this.parent.taskType;
        }
        return type;
    }

    protected validateWorkUnitMapping(workUnit: string): string {
        let unit: string = workUnit;
        if (unit === 'minute') {
            unit = 'minute';
        } else if (unit === 'hour') {
            unit = 'hour';
        } else if (unit === 'day') {
            unit = 'day';
        } else {
            unit = this.parent.workUnit.toLocaleLowerCase();
        }
        return unit;
    }

    protected isValidDateString(str: string): boolean {
        const trimmed: string = str.trim();
        if (!trimmed) {
            return false;
        }
        // Block pure numeric strings:
        if (/^\d+$/.test(trimmed)) {
            return false;
        }
        // Final check: must parse to a real date:
        return !isNaN(Date.parse(trimmed));
    }

    /**
     * To update duration value in Task
     *
     * @param {string} duration .
     * @param {ITaskData} ganttProperties .
     * @param {boolean} isBaseline - Indicates whether the calculation is specific to baseline dates.
     * @param {string} baselineField - Defines the baseline field to be updated.
     * @returns {void} .
     * @private
     */
    public updateDurationValue(duration: string, ganttProperties: ITaskData, isBaseline?: boolean, baselineField?: string): void {
        const tempDuration: Object = this.getDurationValue(duration);
        if (isBaseline && !isNaN(getValue('duration', tempDuration))) {
            let index: number | string;
            if (isNullOrUndefined(baselineField)) {
                index = '';
            } else {
                index = this.parent.editModule.cellEditModule['getBaselineIndex'](baselineField);
                index = isNullOrUndefined(index) ? '' : index;
            }
            this.parent.setRecordValue('baselineDuration' + index, getValue('duration', tempDuration), ganttProperties, true);
        }
        else if (!isNaN(getValue('duration', tempDuration))) {
            this.parent.setRecordValue('duration', getValue('duration', tempDuration), ganttProperties, true);
        }
        if (!isNullOrUndefined(getValue('durationUnit', tempDuration))) {
            this.parent.setRecordValue('durationUnit', getValue('durationUnit', tempDuration), ganttProperties, true);
        }
    }

    protected isFromManual(childData: IGanttData): boolean {
        if (this.parent.allowUnscheduledTasks && this.parent.editModule && this.parent['oldRecords'] && this.parent['oldRecords'].length > 0 &&
            isNullOrUndefined(childData.ganttProperties.startDate) && isNullOrUndefined(childData.ganttProperties.endDate)
            && !isNullOrUndefined(childData.ganttProperties.duration) && !childData.hasChildRecords && childData.parentItem &&
            (this.parent.taskMode === 'Manual' || (this.parent.taskMode === 'Custom' && childData[this.parent.taskFields.manual]))) {
            return true;
        }
        else {
            return false;
        }
    }

    protected resetDependency(record: IGanttData): void {
        const dependency: string = this.parent.taskFields.dependency;
        if (!isNullOrUndefined(dependency)) {
            const recordProp: ITaskData = record.ganttProperties;
            this.parent.setRecordValue('predecessor', [], recordProp, true);
            this.parent.setRecordValue('predecessorsName', null, recordProp, true);
            this.parent.setRecordValue('taskData.' + dependency, null, record);
            this.parent.setRecordValue(dependency, null, record);
        }
    }

    protected getTaskbarHeight(): number {
        const rowHeight: number = this.parent.rowHeight;
        const taskBarHeight: number = this.parent.taskbarHeight;
        if (taskBarHeight < rowHeight) {
            return taskBarHeight;
        } else {
            return rowHeight;
        }
    }

    protected getWorkInHour(work: number, workUnit: string): number {
        if (workUnit === 'day') {
            return work * (this.parent.secondsPerDay / 3600);
        } else if (workUnit === 'minute') {
            return work / 60;
        } else {
            return work;
        }
    }

    protected processTimeline(): void {
        this.parent.processTimeline();
        if (!this.parent.enableValidation) {
            this.parent.dataOperation.calculateProjectDatesForValidatedTasks();
            this.parent.timelineModule.validateTimelineProp();
        }
    }

    //check day is fall between from and to date range
    protected _isInStartDateRange(day: Date, from: Date, to: Date): boolean {
        let isInRange: boolean = false;
        if (day.getTime() >= from.getTime() && day.getTime() < to.getTime()) {
            isInRange = true;
        }
        return isInRange;
    }

    //check day is fall between from and to date range
    protected _isInEndDateRange(day: Date, from: Date, to: Date): boolean {
        let isInRange: boolean = false;
        if (day.getTime() > from.getTime() && day.getTime() <= to.getTime()) {
            isInRange = true;
        }
        return isInRange;
    }

    /**
     * To calculate duration of Gantt record with auto scheduled start date and auto scheduled end date
     *
     * @param {ITaskData} ganttProperties - Defines the gantt data.
     * @returns {number} .
     */
    public calculateAutoDuration(ganttProperties: ITaskData): number {
        return this.getDuration(
            ganttProperties.autoStartDate, ganttProperties.autoEndDate, ganttProperties.durationUnit,
            false, ganttProperties.isMilestone, undefined, ganttProperties.calendarContext);
    }

    /**
     * @param {IGanttData[]} tasks .
     * @returns {void} .
     * @private
     */
    public updateOverlappingIndex(tasks: IGanttData[]): void {
        for (let i: number = 0; i < tasks.length; i++) {
            if (isAggregateRow(tasks[i as number] as IGanttData)) {
                // Aggregate rows do not have ganttProperties and should be skipped from scheduling calculations.
                continue;
            }
            tasks[i as number].ganttProperties.eOverlapIndex = i;
        }
    }

    protected shouldProcessUpdateWidth(): boolean {
        return (!this.parent.autoCalculateDateScheduling ||
               (this.parent.isLoad && this.parent.treeGrid.loadChildOnDemand &&
                Boolean(this.parent.taskFields.hasChildMapping)));
    }

    /**
     *
     * @param {number} parentWidth .
     * @param {number} percent .
     * @returns {number} .
     * @private
     */
    public getProgressWidth(parentWidth: number, percent: number): number {
        return (parentWidth * percent) / 100;
    }
}
