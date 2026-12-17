import { TaskFieldsModel } from '../../models/models';
import { CalendarContext } from '../calendar-context';
import { Gantt } from '../gantt';
import { IGanttData, ITaskData, IWorkTimelineRanges } from '../interface';
import { getUniversalTime, IBaselineFieldNames, getBaselineFieldNames } from '../utils';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { TaskProcessorWork } from './task-processor-work';

/**
 * Scheduled values: the start/end/duration triplet and its widths. Depth 2.
 *
 * One layer of the `TaskProcessor` class, not a collaborator. `TaskProcessor`
 * extends the top of this chain, so every member below is part of
 * `TaskProcessor` at runtime. See ./task-processor.ts for the full chain.
 */
export abstract class TaskProcessorSchedule extends TaskProcessorWork {
    /**
     * Get task left value
     *
     * @param {Date} startDate .
     * @param {boolean} isMilestone .
     * @param {CalendarContext} calendarContext .
     * @param {boolean} isFromTimelineVirtulization .
     * @returns {number} .
     * @private
     */
    public getTaskLeft(
        startDate: Date,
        isMilestone: boolean,
        calendarContext: CalendarContext,
        isFromTimelineVirtulization?: boolean
    ): number {
        let isTimeSet: boolean = false;
        const date: Date = new Date(startDate.getTime());
        const tierMode: string = this.parent.timelineModule.customTimelineSettings.bottomTier.unit !== 'None' ? this.parent.timelineModule.customTimelineSettings.bottomTier.unit :
            this.parent.timelineModule.customTimelineSettings.topTier.unit;
        if (tierMode === 'Day') {
            let dayStartTime: number;
            let dayEndTime: number;
            const exception: {
                hasException: boolean;
                data: any;
            } = calendarContext.getExceptionForDate(date);
            if (exception.hasException) {
                dayStartTime = exception.data.startTime;
                dayEndTime = exception.data.endTime;
            } else if (this.parent.weekWorkingTime.length > 0) {
                dayStartTime = this.parent['getStartTime'](date);
                dayEndTime = this.parent['getEndTime'](date);
            }
            else {
                dayStartTime = this.parent.defaultStartTime;
                dayEndTime = this.parent.defaultEndTime;
            }
            if (this.getSecondsInDecimal(date) === dayStartTime) {
                date.setHours(0, 0, 0, 0);
            } else if (isMilestone && this.getSecondsInDecimal(date) === dayEndTime) {
                date.setHours(24);
                isTimeSet = true;
            } else if (this.getSecondsInDecimal(date) === dayEndTime && this.parent.allowUnscheduledTasks) {
                date.setHours(22);
                isTimeSet = true;
            }
        }
        let leftValueForStartDate: number;
        if (this.parent.enableTimelineVirtualization && (this.parent.isLoad || isFromTimelineVirtulization) &&
            !this.parent.timelineModule['performedTimeSpanAction']) {
            leftValueForStartDate = (this.parent.enableTimelineVirtualization
                && this.parent.ganttChartModule.scrollObject.element.scrollLeft !== 0)
                ? this.parent.ganttChartModule.scrollObject.getTimelineLeft() : null;
        }
        const timelineStartDate: Date = (!isNullOrUndefined(leftValueForStartDate))
            ? new Date(this.parent.timelineModule['dateByLeftValue'](leftValueForStartDate).toString())
            : (this.parent.timelineModule.timelineStartDate
                ? new Date(this.parent.timelineModule.timelineStartDate)
                : null);
        if (timelineStartDate) {
            let leftValue: number;
            const hasDST: boolean = this.hasDSTTransition(startDate.getFullYear());
            let transitions: Object;
            if (this.hasDSTTransition(date.getFullYear())) {
                if (!this.parent.timelineSettings.showWeekend) {
                    leftValue = this.calculateLeftValue(timelineStartDate, date);
                }
                else {
                    leftValue = (getUniversalTime(date) - getUniversalTime(timelineStartDate)) /
                        60000 * ((this.parent.perDayWidth) / 24) / 60;
                }
                return leftValue;
            } else {
                let width: number;
                if (this.parent.timelineModule.bottomTier === 'Day' && this.getSecondsInDecimal(date) !== this.parent.defaultStartTime && this.getSecondsInDecimal(date) !== 0 &&
                    !isTimeSet && !this.parent['isFromEventMarker']) {
                    const newDate: Date = new Date(startDate.getTime());
                    const setStartDate: Date = new Date(newDate.setHours(0, 0, 0, 0));
                    const duration: number = this.getDuration(setStartDate, startDate, 'day', true, false, undefined, calendarContext, true);
                    width = duration * this.parent.perDayWidth;
                    date.setHours(0, 0, 0, 0);
                    if (!this.parent.timelineSettings.showWeekend) {
                        leftValue = this.calculateLeftValue(timelineStartDate, date);
                    }
                    else {
                        leftValue = (date.getTime() - timelineStartDate.getTime()) / (1000 * 60 * 60 * 24) * this.parent.perDayWidth;
                    }
                    if (this.getSecondsInDecimal(startDate) !== this.parent.defaultStartTime && this.parent.timelineModule.bottomTier === 'Day') {
                        leftValue += width;
                    }
                }
                else {
                    if (!this.parent.timelineSettings.showWeekend) {
                        leftValue = this.calculateLeftValue(timelineStartDate, date);
                    }
                    else {
                        leftValue = (date.getTime() - timelineStartDate.getTime()) / (1000 * 60 * 60 * 24) * this.parent.perDayWidth;
                    }
                }
            }
            return leftValue;
        } else {
            return 0;
        }
    }

    protected calculateDateFromStartDate(startDate: Date, endDate: Date, duration: string, ganttData: IGanttData, isLoad: boolean): void {
        const ganttProperties: ITaskData = ganttData.ganttProperties;
        const validateAsMilestone: boolean = (parseInt(duration, 10) === 0 || ((startDate && endDate) &&
            (new Date(startDate.getTime()) === new Date(endDate.getTime())))) ? true : null;
        const validatedStartDate: Date = this.checkStartDate(startDate, ganttProperties, validateAsMilestone, isLoad);
        let validatedEndDate: Date;
        const originalStartDate: Date = new Date(this.originalStartDate.getTime());
        const calendarContext: CalendarContext = ganttProperties.calendarContext;
        if (originalStartDate.getHours() === 0) {
            this.resolveAndApplyWorkingTimes(originalStartDate);
        }
        this.parent.setRecordValue('startDate', this.checkStartDate(startDate, ganttProperties, validateAsMilestone, isLoad), ganttProperties, true);
        // Startdate only case:
        if (!endDate && (isNullOrUndefined(duration) || duration === '')) {
            if (this.parent.allowUnscheduledTasks) {
                this.parent.setRecordValue('endDate', null, ganttProperties, true);
                this.parent.setRecordValue('duration', null, ganttProperties, true);
            } else {
                this.parent.setRecordValue('duration', 1, ganttProperties, true);
                this.calculateEndDate(ganttData);
            }
            // Handles for dataSource have startdate and no enddate, no duration value mapping cases:
            if (this.parent.autoCalculateDateScheduling && this.parent.isLoad && isNullOrUndefined(endDate) && isNullOrUndefined(duration)
                && !ganttData.hasChildRecords && originalStartDate.getTime() !== validatedStartDate.getTime()) {
                this.validatedGanttData.set(ganttData.ganttProperties.taskId, ganttData);
            }
        }
        // Startdate and duration only case- no enddate:
        else if (!isNullOrUndefined(duration) && !endDate) {
            this.updateDurationValue(duration, ganttProperties);
            this.calculateEndDate(ganttData);
        } else if (endDate && (isNullOrUndefined(duration) || duration === '')) {
            this.resolveAndApplyWorkingTimes(null, endDate);
            const userEndDate: Date | null = this.originalEndDate;
            this.resolveAndApplyWorkingTimes(null, userEndDate);
            validatedEndDate = this.checkEndDate(endDate, ganttData.ganttProperties);
            // Handles for dataSource have both startdate and enddate, no duration value mapping cases:
            if (this.parent.autoCalculateDateScheduling && this.parent.isLoad && !isNullOrUndefined(startDate && endDate) &&
            isNullOrUndefined(duration) && !ganttData.hasChildRecords) {
                const originalEndDate: Date = new Date(userEndDate.getTime());
                if (originalEndDate.getTime() !== validatedEndDate.getTime() ||
                originalStartDate.getTime() !== validatedStartDate.getTime()) {
                    this.validatedGanttData.set(ganttData.ganttProperties.taskId, ganttData);
                }
            }
            this.parent.setRecordValue('endDate', validatedEndDate, ganttProperties, true);
            if (this.compareDates(ganttProperties.startDate, ganttProperties.endDate) === 1) {
                this.parent.setRecordValue('endDate', ganttProperties.startDate, ganttProperties, true);
                this.parent.setRecordValue('isMilestone', true, ganttProperties, true);
                this.parent.setRecordValue('duration', 0, ganttProperties, true);
            } else {
                this.calculateDuration(ganttData);
            }
        } else {
            this.updateDurationValue(duration, ganttProperties);
            // Handles for dataSource have startdate, enddate and duration values mapping cases:
            if (this.parent.autoCalculateDateScheduling && this.parent.isLoad && !isNullOrUndefined(startDate && endDate && duration) &&
            !ganttData.hasChildRecords) {
                const userStartDate: Date = new Date(this.originalStartDate.getTime());
                const userEndDate: Date = new Date(this.originalEndDate.getTime());
                const secondsToAdd: number = this.parent.dataOperation['getDurationAsSeconds'](ganttProperties.duration, ganttProperties.durationUnit, userStartDate);
                const naiveEndDate: Date = this.parent.dataOperation['calculateEndDateFromDuration'](userStartDate, secondsToAdd, ganttProperties,
                                                                                                     validateAsMilestone,
                                                                                                     ganttProperties.calendarContext,
                                                                                                     false, ganttProperties.isAutoSchedule);
                // To update the default start and endtime for dates:
                this.resolveAndApplyWorkingTimes(userStartDate, userEndDate);
                // chances to update the enddate based on duration soo, check enddate too:
                const validatedEndDate: Date = this.parent.dataOperation.getEndDate(userStartDate, ganttProperties.duration,
                                                                                    ganttProperties.durationUnit, ganttProperties, false);
                // Compare the dates: if calculated end date is greater than naive end date, push to collection
                const startDateChanged: boolean = validatedStartDate.getTime() !== userStartDate.getTime();
                const endDateChanged: boolean = validatedEndDate.getTime() !== userEndDate.getTime();
                if (startDateChanged || endDateChanged) {
                    this.validatedGanttData.set(ganttData.ganttProperties.taskId, ganttData);
                }
            }
            if (this.parent.autoCalculateDateScheduling && !(this.parent.isLoad && this.parent.treeGrid.loadChildOnDemand &&
                this.parent.taskFields.hasChildMapping)) {
                this.calculateEndDate(ganttData);
            }
            else {
                this.setTime(this.parent['getCurrentDayEndTime'](endDate, calendarContext), endDate);
                this.parent.setRecordValue('endDate', endDate, ganttProperties, true);
            }
        }
        // To prevent the taskData update while dynamic datasource update actions:
        if (this.parent.isTreeGridRendered && ganttData) {
            this.updateTaskData(ganttData);
        }
    }

    /**
     * Update units of resources with respect to duration and work of a task.
     *
     * @param {IGanttData} ganttData .
     * @returns {void} .
     */
    public updateUnitWithWork(ganttData: IGanttData): void {
        const ganttProperties: ITaskData = ganttData.ganttProperties;
        const resources: Object[] = this.fetchResources(ganttData);
        const resourcesLength: number = !isNullOrUndefined(resources) ? resources.length : 0;
        let totSeconds: number;
        if (ganttData.ganttProperties.calendarContext && ganttData.ganttProperties.calendarContext.hasEffectiveWeeklySchedule()) {
            totSeconds = this.parent['getSecondsPerDayForContext'](
                ganttData.ganttProperties.startDate ? ganttData.ganttProperties.startDate : ganttData.ganttProperties.endDate,
                ganttData.ganttProperties.calendarContext);
        }
        else if (this.parent.weekWorkingTime.length > 0) {
            totSeconds = this.parent['getSecondsPerDay'](ganttData.ganttProperties.startDate ? ganttData.ganttProperties.startDate : ganttData.ganttProperties.endDate);
        }
        else {
            totSeconds = this.parent.secondsPerDay;
        }
        const actualOneDayWork: number = (totSeconds) / 3600;
        if (resourcesLength === 0) {
            return;
        }
        const durationInDay: number = this.getDurationInDay(ganttData.ganttProperties.duration, ganttData.ganttProperties.durationUnit);
        const totalHours: number = this.getWorkInHour(ganttProperties.work, ganttProperties.workUnit);
        const totalUnitInPercentage: number = durationInDay > 0 ? (totalHours / (durationInDay * actualOneDayWork)) * 100 : 0;
        let individualUnit: number = totalUnitInPercentage === 0 ? 0 : totalUnitInPercentage > 0 ?
            totalUnitInPercentage / resourcesLength : 100;
        //To check the decimal places.
        if (individualUnit % 1 !== 0) {
            individualUnit = parseFloat(individualUnit.toFixed(2));
        }
        for (let index: number = 0; index < resourcesLength; index++) {
            resources[index as number][this.parent.resourceFields.unit] = individualUnit;
            if (!this.parent.isLoad && !isNullOrUndefined(this.parent.editModule) &&
                !isNullOrUndefined(this.parent.editModule.dialogModule) &&
                !this.parent.editModule.dialogModule['isEdit'] &&
                (!isNullOrUndefined(this.parent.editModule.cellEditModule) && !this.parent.editModule.cellEditModule.isCellEdit)) {
                if (ganttProperties.resourceInfo) {
                    ganttProperties.resourceInfo[index as number][this.parent.resourceFields.unit] = individualUnit;
                }
            }
            if (this.parent.editModule && this.parent.editModule.dialogModule &&
                !isNullOrUndefined(this.parent.editModule.dialogModule.ganttResources[index as number])) {
                this.parent.editModule.dialogModule.ganttResources[index as number][this.parent.resourceFields.unit] = individualUnit;
            }
        }
        //To update the unit value in data source
        this.updateResourceName(ganttData);
    }

    /**
     *
     * @param {IGanttData} ganttData .
     * @param {boolean} isAuto .
     * @returns {number} .
     * @private
     */
    public calculateWidth(ganttData: IGanttData, isAuto?: boolean): number {
        const ganttProp: ITaskData = ganttData.ganttProperties;
        let sDate: Date = isAuto ? ganttProp.autoStartDate : ganttProp.startDate;
        let eDate: Date = isAuto ? ganttProp.autoEndDate : ganttProp.endDate;
        const unscheduledTaskWidth: number = 3;
        if (isNullOrUndefined(sDate) && isNullOrUndefined(eDate)) {
            sDate = this.getValidStartDate(ganttProp, isAuto);
            eDate = this.getValidEndDate(ganttProp, isAuto);
            const naiveDuration: number = this.getDuration(sDate, eDate, ganttProp.durationUnit,
                                                           false, ganttProp.isMilestone, true, ganttProp.calendarContext);
            // Auto-Validated task collection update for duration only case:
            if (this.parent.autoCalculateDateScheduling && this.parent.isLoad && !isNullOrUndefined(ganttProp.duration)
            && ganttProp.duration !== naiveDuration) {
                this.validatedGanttData.set(ganttData.ganttProperties.taskId, ganttData);
            }
        }
        if (isNullOrUndefined(sDate) || isNullOrUndefined(eDate)) {
            return unscheduledTaskWidth;
        } else if (ganttProp.isMilestone && (!ganttData.hasChildRecords || ganttProp.isAutoSchedule)) {
            //let taskBarHeight: number = this.getTaskbarHeight();
            return 0;
        } else {
            return this.getTaskWidth(sDate, eDate, ganttProp);
        }
    }

    protected splitRangeCollection(rangeCollection: IWorkTimelineRanges[], fromField?: string, toField?: string): IWorkTimelineRanges[] {
        let splitArray: IWorkTimelineRanges[] = [];
        let unit: string;
        if (this.parent.timelineModule.isSingleTier) {
            unit = this.parent.timelineModule.bottomTier !== 'None' ?
                this.parent.timelineModule.bottomTier : this.parent.timelineModule.topTier;
        } else {
            unit = this.parent.timelineModule.bottomTier;
        }
        if (unit === 'Week' || unit === 'Month' || unit === 'Year') {
            splitArray = rangeCollection;
        } else if (unit === 'Day') {
            splitArray = this.getRangeWithWeek(rangeCollection, fromField, toField);
        } else {
            if (this.parent.workingTimeRanges[0].from === 0 && this.parent.workingTimeRanges[0].to === 86400) {
                splitArray = this.getRangeWithWeek(rangeCollection, fromField, toField);
            } else {
                splitArray = this.getRangeWithDay(rangeCollection, fromField, toField);
            }
        }
        return splitArray;
    }

    /**
     * Calculates the scheduled values for the baseline of a task.
     *
     * @param {IGanttData} ganttData - The Gantt data containing task information.
     * @param {Object} data - The additional data containing baseline duration and dates.
     * @param {boolean} isLoad - A flag indicating if the method is called during the loading process.
     * @returns {void} - No return value.
     * @public
     */
    public calculateScheduledValuesforBaseline(ganttData: IGanttData, data: Object, isLoad: boolean): void {
        const taskSettings: TaskFieldsModel = this.parent.taskFields;
        const ganttProperties: ITaskData = ganttData.ganttProperties;
        let baselineDuration: string = data[taskSettings.baselineDuration];
        baselineDuration = isNullOrUndefined(baselineDuration) || baselineDuration === '' ? null : baselineDuration;
        const baselineStartDate: Date = this.getDateFromFormat(data[taskSettings.baselineStartDate], true);
        const baselineEndDate: Date = this.getDateFromFormat(data[taskSettings.baselineEndDate], true);
        if (baselineStartDate) {
            this.calculateDateFromStartDateforBaseline(baselineStartDate, baselineEndDate, baselineDuration, ganttData, isLoad);
        }
        else if (baselineEndDate) {
            this.calculateDateFromEndDateforBaseline(baselineEndDate, baselineDuration, ganttData, true);
        }
        else if (!isNullOrUndefined(baselineDuration) && baselineDuration !== '') {
            this.updateDurationValue(baselineDuration, ganttProperties, true);
            const startDate: Date = this.getProjectStartDate(ganttProperties, isLoad);
            this.parent.setRecordValue('baselineStartDate', startDate, ganttProperties, true);
            this.calculateEndDate(ganttData, true);
        }
        // Multiple baseline processing (baseline 1, 2, 3, 4, 5)
        for (let n: number = 1; n <= 5; n++) {
            const baselineStartDateKey: string = 'baselineStartDate' + n;
            const baselineEndDateKey: string = 'baselineEndDate' + n;
            const baselineDurationKey: string = 'baselineDuration' + n;
            const taskFieldStartKey: string = taskSettings['baselineStartDate' + n];
            const taskFieldEndKey: string = taskSettings['baselineEndDate' + n];
            const taskFieldDurationKey: string = taskSettings['baselineDuration' + n];
            if (taskFieldStartKey || taskFieldEndKey || taskFieldDurationKey) {
                let baselineDurationValue: string = taskFieldDurationKey ? data[taskFieldDurationKey as string] : null;
                baselineDurationValue = isNullOrUndefined(baselineDurationValue) || baselineDurationValue === '' ? null : baselineDurationValue;
                const baselineStartDateValue: Date = taskFieldStartKey ?
                    this.getDateFromFormat(data[taskFieldStartKey as string], true) : null;
                const baselineEndDateValue: Date = taskFieldEndKey ?
                    this.getDateFromFormat(data[taskFieldEndKey as string], true) : null;
                if (baselineStartDateValue) {
                    this.parent.setRecordValue(baselineStartDateKey, baselineStartDateValue, ganttProperties, true);
                    if (!isNullOrUndefined(baselineDurationValue)) {
                        this.parent.setRecordValue(baselineDurationKey, baselineDurationValue, ganttProperties, true);
                        this.calculateEndDate(ganttData, true, n);
                    }
                    else if (baselineEndDateValue) {
                        this.parent.setRecordValue(baselineEndDateKey, baselineEndDateValue, ganttProperties, true);
                        if (this.compareDates(baselineStartDateValue, baselineEndDateValue) === 1) {
                            this.parent.setRecordValue(baselineEndDateKey, baselineStartDateValue, ganttProperties, true);
                            this.parent.setRecordValue(baselineDurationKey, 0, ganttProperties, true);
                        } else {
                            this.calculateDuration(ganttData, true, n);
                        }
                    }
                }
                else if (baselineEndDateValue) {
                    this.parent.setRecordValue(baselineEndDateKey, baselineEndDateValue, ganttProperties, true);
                }
            }
        }
    }

    /**
     * @returns {void} .
     * @private
     */
    public reUpdateResources(): void {
        if (this.parent.flatData.length > 0) {
            let data: ITaskData;
            let ganttProperties: ITaskData;
            let ganttData: IGanttData;
            for (let index: number = 0; index < this.parent.flatData.length; index++) {
                data = this.parent.flatData[index as number].taskData;
                ganttProperties = this.parent.flatData[index as number].ganttProperties;
                ganttData = this.parent.flatData[index as number];
                this.parent.setRecordValue('resourceInfo', this.setResourceInfo(data), ganttProperties, true);
                this.updateResourceName(ganttData);
            }
        }
    }

    /**
     * Calculates the left margin of the baseline element.
     *
     * @param {ITaskData} ganttProperties .
     * @param {number} baselineIndex .
     * @returns {number} .
     * @private
     */
    public abstract calculateBaselineLeft(ganttProperties: ITaskData, baselineIndex?: number): number;

    /**
     * calculate the width between baseline start date and baseline end date.
     *
     * @param {ITaskData} ganttProperties .
     * @param {number} baselineIndex .
     * @returns {number} .
     * @private
     */
    public calculateBaselineWidth(ganttProperties: ITaskData, baselineIndex: number = 0): number {
        const fieldNames: { startDateField: string; endDateField: string; } = getBaselineFieldNames(baselineIndex);
        const baselineStartDate: Date = this.getDateFromFormat(ganttProperties[fieldNames.startDateField]);
        let baselineEndDate: Date = this.getDateFromFormat(ganttProperties[fieldNames.endDateField]);
        if (baselineStartDate && baselineEndDate && (baselineStartDate.getTime() !== baselineEndDate.getTime())) {
            this.isBaseline = true;
            if (baselineStartDate.getTime() > baselineEndDate.getTime()) {
                ganttProperties[fieldNames.endDateField] = baselineStartDate;
                baselineEndDate = baselineStartDate;
            }
            return (this.getTaskWidth(baselineStartDate, baselineEndDate));
        } else {
            return 0;
        }
    }

    /**
     * calculate the with between auto scheduled start date and auto scheduled end date
     *
     * @param {ITaskData} ganttProperties - Defines the gantt data.
     * @returns {number} .
     * @private
     */
    public calculateAutoWidth(ganttProperties: ITaskData): number {
        return this.getTaskWidth(ganttProperties.autoStartDate, ganttProperties.autoEndDate);
    }

    /**
     * Updates the computed left and width values for baselines 1 through 5.
     *
     * @param {ITaskData} ganttProperties .
     * @returns {void} .
     * @private
     */
    protected updateMultipleBaselineValues(ganttProperties: ITaskData): void {
        for (let baselineIndex: number = 1; baselineIndex <= 5; baselineIndex++) {
            const fieldNames: IBaselineFieldNames = getBaselineFieldNames(baselineIndex);
            if (ganttProperties[fieldNames.startDateField] && ganttProperties[fieldNames.endDateField]) {
                this.parent.setRecordValue(
                    fieldNames.leftField,
                    this.calculateBaselineLeft(ganttProperties, baselineIndex),
                    ganttProperties,
                    true);
                this.parent.setRecordValue(
                    fieldNames.widthField,
                    this.calculateBaselineWidth(ganttProperties, baselineIndex),
                    ganttProperties,
                    true);
            }
        }
    }
}
