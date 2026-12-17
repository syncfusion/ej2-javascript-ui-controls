import { TaskFieldsModel } from '../../models/models';
import { Gantt } from '../gantt';
import { IGanttData, ITaskData } from '../interface';
import { extend, isNullOrUndefined } from '@syncfusion/ej2-base';
import { TaskProcessorTaskData } from './task-processor-task-data';
import { isAggregateRow } from '../utils';

/**
 * Work, resource assignment and baseline date derivation. Depth 1.
 *
 * One layer of the `TaskProcessor` class, not a collaborator. `TaskProcessor`
 * extends the top of this chain, so every member below is part of
 * `TaskProcessor` at runtime. See ./task-processor.ts for the full chain.
 */
export abstract class TaskProcessorWork extends TaskProcessorTaskData {
    /**
     * Method to calculate work based on resource unit and duration.
     *
     * @param {IGanttData} ganttData .
     * @returns {void} .
     */
    public updateWorkWithDuration(ganttData: IGanttData): void {
        if (this.parent['triggeredColumnName'] === this.parent.taskFields.work && ganttData.ganttProperties.duration !== 0 &&
            (isNullOrUndefined(ganttData.ganttProperties.resourceInfo) || ganttData.ganttProperties.resourceInfo.length !== 0) &&
            !ganttData.hasChildRecords) {
            return;
        }
        const resources: Object[] = this.fetchResources(ganttData);
        let work: number = 0;
        let resourceOneDayWork: number;
        if ((!isNullOrUndefined(resources) && resources.length > 0) && !ganttData.hasChildRecords) {
            const resourcesLength: number = resources.length;
            let index: number;
            let resourceUnit: number;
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
            const durationInDay: number = this.getDurationInDay(ganttData.ganttProperties.duration, ganttData.ganttProperties.durationUnit);
            for (index = 0; index < resourcesLength; index++) {
                // const resource: any = ganttData.ganttProperties.resourceInfo ? ganttData.ganttProperties.resourceInfo : resources;
                resourceUnit = resources[index as number][this.parent.resourceFields.unit]; //in percentage
                if (isNullOrUndefined(durationInDay)) {
                    work = null;
                } else if (resourceUnit > 0) {
                    resourceOneDayWork = (actualOneDayWork * resourceUnit) / 100;
                    work += (resourceOneDayWork * durationInDay);
                }
            }
            //Update work as per defined unit.
            if (ganttData.ganttProperties.workUnit === 'minute') {
                work = work * 60;
            }
            if (ganttData.ganttProperties.workUnit === 'day') {
                work = work / actualOneDayWork;
            }
            //To check the decimal places.
            if (work % 1 !== 0) {
                work = parseFloat(work.toFixed(2));
            }
        }
        else if (!ganttData.hasChildRecords && !isNullOrUndefined(ganttData.ganttProperties.work) &&
                 (!isNullOrUndefined(ganttData.ganttProperties.duration) && ganttData.ganttProperties.duration > 0)) {
            work = ganttData.ganttProperties.work;
        }
        if (ganttData.childRecords) {
            if (ganttData.childRecords.length > 0 && this.parent.isOnEdit) {
                let childCompletedWorks: number = 0;
                for (let i: number = 0; i < ganttData.childRecords.length; i++) {
                    if (isAggregateRow(ganttData.childRecords[i as number])) {
                        continue;
                    }
                    // Inactive child tasks keep their work value for display but must not
                    // contribute to the parent work aggregation.
                    if (this.parent.inactiveTaskModule &&
                        ganttData.childRecords[i as number].ganttProperties.isInactive === true) {
                        continue;
                    }
                    childCompletedWorks += ganttData.childRecords[i as number].ganttProperties.work;
                }
                work += childCompletedWorks;
            }
        }
        if (ganttData.ganttProperties.taskType === 'FixedUnit' && resourceOneDayWork === 0) {
            work = 0;
            this.parent.setRecordValue('duration', 0, ganttData.ganttProperties, true);
            if (!isNullOrUndefined(this.parent.taskFields.duration)) {
                this.parent.setRecordValue(this.parent.taskFields.duration, 0, ganttData, true);
            }
        }
        this.parent.setRecordValue('work', work, ganttData.ganttProperties, true);
        if (this.parent.autoCalculateDateScheduling && this.parent.isLoad &&
            !isNullOrUndefined(ganttData[this.parent.taskFields.work]) &&
            work !== ganttData[this.parent.taskFields.work] &&
            this.parent.taskType === 'FixedDuration') {
            this.validatedGanttData.set(ganttData.ganttProperties.taskId, ganttData);
        }
        if (!isNullOrUndefined(this.parent.taskFields.work) && !this.parent.isLoad) {
            this.parent.dataOperation.updateMappingData(ganttData, 'work');
        }
    }

    /**
     * To set resource value in Gantt record
     *
     * @param {object} data .
     * @returns {object[]} .
     * @private
     */
    public setResourceInfo(data: Object): Object[] {
        // eslint-disable-next-line
        let resourceIdCollection: object[] = null;
        if (isNullOrUndefined(data[this.parent.taskFields.resourceInfo])) {
            return resourceIdCollection;
        }
        if (this.parent.isLoad) {
            resourceIdCollection = data[this.parent.taskFields.resourceInfo];
        } else {
            resourceIdCollection = data['taskData'] && this.parent.taskFields.resourceInfo in data['taskData']
                ? data['taskData'][this.parent.taskFields.resourceInfo]
                : data[this.parent.taskFields.resourceInfo];
        }
        let resourceData: Object[];
        if (!isNullOrUndefined(this.parent.editModule) && !isNullOrUndefined(this.parent.editModule.dialogModule)
            && this.parent.editModule.dialogModule.isAddNewResource) {
            resourceData = this.parent.editModule.dialogModule.ganttResources;
        } else {
            resourceData = this.parent.resources;
        }
        const resourceIDMapping: string = this.parent.resourceFields.id;
        const resourceUnitMapping: string = this.parent.resourceFields.unit;
        const resourceGroup: string = this.parent.resourceFields.group;
        const resources: Object[] = [];
        if (typeof (resourceIdCollection) === 'string' && resourceIdCollection !== '') {
            const resource: Object[] = [];
            const resourceIds: string = data[this.parent.taskFields.resourceInfo].split(',');
            if (resourceIds) {
                resourceData.forEach((resourceInfo: Object) => {
                    if (resourceIds.includes(resourceInfo[resourceIDMapping as string].toString())) {
                        resource.push(resourceInfo);
                    }
                });
                const ganttDataResource: Object = extend({}, resource[0]);
                resources.push(ganttDataResource);
                if (!isNullOrUndefined(resourceUnitMapping) && !isNullOrUndefined(resourceIdCollection[resourceUnitMapping as string])) {
                    ganttDataResource[resourceUnitMapping as string] = resourceIdCollection[resourceUnitMapping as string];
                }
                if (!isNullOrUndefined(resourceGroup) && !isNullOrUndefined(resourceIdCollection[resourceGroup as string])) {
                    ganttDataResource[resourceGroup as string] = resourceIdCollection[resourceGroup as string];
                }
            }
        } else {
            if (!isNullOrUndefined(resourceIdCollection)) {
                for (let count: number = 0; count < resourceIdCollection.length; count++) {
                    const item: object = resourceIdCollection[count as number];
                    const resource: Object[] = resourceData.filter((resourceInfo: Object) => {
                        if (typeof (resourceIdCollection[count as  number]) === 'object' &&
                        resourceIdCollection[count as number][resourceIDMapping as string] === resourceInfo[resourceIDMapping as string]) {
                            return true;
                        } else {
                            return (resourceIdCollection[count as number] === resourceInfo[resourceIDMapping as string]);
                        }
                    });
                    const ganttDataResource: Object = extend({}, resource[0]);
                    resources.push(ganttDataResource);
                    if (!isNullOrUndefined(resourceUnitMapping)
                    && !isNullOrUndefined(resourceIdCollection[count as number][resourceUnitMapping as string])) {
                        ganttDataResource[resourceUnitMapping as string] = item[resourceUnitMapping as string];
                    }
                    if (!isNullOrUndefined(resourceGroup)
                    && !isNullOrUndefined(resourceIdCollection[count as number][resourceGroup as string])) {
                        ganttDataResource[resourceGroup as string] = item[resourceGroup as string];
                    }
                }
            }
        }
        this.updateResourceUnit(resources);
        return resources;
    }

    /**
     * Method to update duration with work value.
     *
     * @param {IGanttData} ganttData .
     * @returns {void} .
     */
    public updateDurationWithWork(ganttData: IGanttData): void {
        const ganttProperties: ITaskData = ganttData.ganttProperties;
        const resources: Object[] = this.fetchResources(ganttData);
        if (!isNullOrUndefined(resources) && resources.length > 0) {
            const resourcesLength: number = !isNullOrUndefined(resources) ? resources.length : 0;
            let totalResourceOneDayWork: number = 0;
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
            let updatedDuration: number = 0;
            let resourceUnit: number;
            let index: number;
            for (index = 0; index < resourcesLength; index++) {
                resourceUnit = resources[index as number][this.parent.resourceFields.unit]; //in percentage
                totalResourceOneDayWork += (resourceUnit > 0 ? (actualOneDayWork * resourceUnit) / 100 : (ganttData.ganttProperties.taskType !== 'FixedUnit' ? ((ganttProperties.taskType !== 'FixedWork' && ganttProperties.duration !== 0) ? actualOneDayWork : 0) : 0)); //in hours
            }
            const totalHours: number = this.getWorkInHour(ganttProperties.work, ganttProperties.workUnit);
            if (resourcesLength > 0 && totalResourceOneDayWork > 0) {
                updatedDuration += (totalHours / totalResourceOneDayWork);
            }
            if (ganttProperties.taskType === 'FixedUnit' && totalResourceOneDayWork === 0) {
                this.parent.setRecordValue('work', 0, ganttProperties, true);
                this.parent.setRecordValue(this.parent.taskFields.work, 0, ganttData, true);
            }
            //Update duration as per defined unit.
            if (ganttProperties.durationUnit === 'minute') {
                updatedDuration = updatedDuration * actualOneDayWork * 60;
            }
            if (ganttProperties.durationUnit === 'hour') {
                updatedDuration = updatedDuration * actualOneDayWork;
            }
            if (ganttProperties.durationUnit === 'week') {
                updatedDuration = updatedDuration / this.parent.daysPerWeek;
            }
            if (ganttProperties.durationUnit === 'month') {
                updatedDuration = updatedDuration / this.parent.daysPerMonth;
            }
            //To check the decimal places.
            if (updatedDuration % 1 !== 0) {
                updatedDuration = parseFloat(updatedDuration.toFixed(2));
            }
            if (!isNullOrUndefined(ganttProperties.duration)) {
                this.parent.setRecordValue('duration', updatedDuration, ganttProperties, true);
            }
            if (this.parent.autoCalculateDateScheduling && this.parent.isLoad &&
                !isNullOrUndefined(ganttData[this.parent.taskFields.duration]) &&
                updatedDuration !== ganttData[this.parent.taskFields.duration] &&
                (this.parent.taskType === 'FixedWork' ||
                this.parent.taskType === 'FixedUnit')) {
                this.validatedGanttData.set(ganttData.ganttProperties.taskId, ganttData);
            }
            this.parent.dataOperation.updateMappingData(ganttData, 'duration');
        }
    }

    /**
     * Calculates the baseline enddate and duration from startdate of baseline.
     *
     * @param {Date} baselineStartDate - The baseline startdate of the task.
     * @param {Date} baselineEndDate - The baseline enddate of the task.
     * @param {string} baselineDuration - The baseline duration of the task.
     * @param {IGanttData} ganttData - The Gantt data containing task information.
     * @param {boolean} isLoad - A flag indicating if the method is called during the loading process.
     * @returns {void} - No return value.
     * @private
     */
    protected calculateDateFromStartDateforBaseline(baselineStartDate: Date, baselineEndDate: Date,
                                                    baselineDuration: string, ganttData: IGanttData, isLoad: boolean): void {
        const ganttProperties: ITaskData = ganttData.ganttProperties;
        const validateAsMilestone: boolean = (parseInt(baselineDuration, 10) === 0 || ((baselineStartDate && baselineEndDate) &&
            (new Date(baselineStartDate.getTime()) === new Date(baselineEndDate.getTime())))) ? true : null;
        this.parent.setRecordValue('baselineStartDate', this.checkStartDate(baselineStartDate, ganttProperties, validateAsMilestone, isLoad, true), ganttProperties, true);
        if (!baselineEndDate && (isNullOrUndefined(baselineDuration) || baselineDuration === '')) {
            this.parent.setRecordValue('baselineDuration', 1, ganttProperties, true);
            this.calculateEndDate(ganttData, true);
        } else if (!isNullOrUndefined(baselineDuration) && !baselineEndDate) {
            this.updateDurationValue(baselineDuration, ganttProperties, true);
            this.calculateEndDate(ganttData, true);
        }
        else if (!isNullOrUndefined(baselineEndDate) && (isNullOrUndefined(baselineDuration) || baselineDuration === '')) {
            let dayEndTime: number;
            if (this.parent.weekWorkingTime.length > 0 && baselineEndDate) {
                dayEndTime = this.parent['getEndTime'](baselineEndDate);
            }
            else {
                dayEndTime = this.parent.defaultEndTime;
            }
            if (baselineEndDate && baselineEndDate.getHours() === 0 && dayEndTime !== 86400) {
                this.setTime(dayEndTime, baselineEndDate);
            }
            if ((ganttProperties.baselineStartDate && baselineEndDate &&
                (ganttProperties.baselineStartDate.getTime() > baselineEndDate.getTime())) ||
                ((!isNullOrUndefined(ganttProperties.baselineStartDate) && !isNullOrUndefined(ganttProperties.startDate)
                && (ganttProperties.baselineStartDate.getTime() === ganttProperties.startDate.getTime()))
                && (!isNullOrUndefined(baselineEndDate) && !isNullOrUndefined(ganttProperties.endDate)
                && (baselineEndDate.toLocaleDateString() === ganttProperties.endDate.toLocaleDateString())) &&
                    ganttProperties.isMilestone)) {
                baselineEndDate = ganttProperties.baselineStartDate;
            }
            this.parent.setRecordValue('baselineEndDate', this.checkBaselineEndDate(baselineEndDate, ganttProperties), ganttProperties, true);
            if (this.compareDates(ganttProperties.baselineStartDate, ganttProperties.baselineEndDate) === 1) {
                this.parent.setRecordValue('baselineEndDate', ganttProperties.baselineStartDate, ganttProperties, true);
                this.parent.setRecordValue('baselineDuration', 0, ganttProperties, true);
            }
            else {
                this.calculateDuration(ganttData, true);
            }
        } else {
            this.updateDurationValue(baselineDuration, ganttProperties, true);
            if (this.parent.autoCalculateDateScheduling && !(this.parent.isLoad && this.parent.treeGrid.loadChildOnDemand &&
                this.parent.taskFields.hasChildMapping)) {
                this.calculateEndDate(ganttData, true);
            }
            else {
                this.parent.setRecordValue('baselineEndDate', baselineEndDate, ganttProperties, true);
            }
        }
    }

    /**
     * @param {IGanttData} data .
     * @returns {void} .
     * @private
     */
    public updateResourceName(data: IGanttData): void {
        const resourceInfo: Object[] = data.ganttProperties.resourceInfo;
        const resourceName: Object[] = [];
        const taskMapping: TaskFieldsModel = this.parent.taskFields;
        if (resourceInfo && resourceInfo.length > 0) {
            const resourceLength: number = resourceInfo.length;
            if (typeof data.taskData[this.parent.taskFields.resourceInfo] === 'string') {
                //To update the resource name instead of resource id, while resource mapping is string format in datasource
                const taskResources: string = resourceInfo[0][this.parent.resourceFields.name];
                const stringResourceName: string = taskResources;
                this.parent.setRecordValue('resourceNames', stringResourceName, data.ganttProperties, true);
                this.parent.setRecordValue(this.parent.taskFields.resourceInfo, stringResourceName, data, true);
                this.updateTaskDataResource(data);
            } else {
                const taskResources: Object = extend([], [], data.taskData[this.parent.taskFields.resourceInfo], true);
                this.parent.setRecordValue('taskData.' + this.parent.taskFields.resourceInfo, [], data);
                for (let i: number = 0; i < resourceLength; i++) {
                    const resource: Object = resourceInfo[i as number];
                    let resName: string = resource[this.parent.resourceFields.name];
                    const resourceUnit: number = resource[this.parent.resourceFields.unit];
                    if (resourceUnit !== 100) {
                        resName += '[' + resourceUnit + '%' + ']';
                    }
                    if (!isNullOrUndefined(resName)) {
                        resourceName.push(resName);
                    }
                    if (data.taskData) {
                        const mapping: string = taskMapping.resourceInfo;
                        if (taskResources[i as number] && typeof (taskResources[parseInt(i.toString(), 10)] === 'object')) {
                            data.taskData[mapping as string].push(taskResources[i as number]);
                        } else {
                            data.taskData[mapping as string].push(resource[this.parent.resourceFields.id]);
                        }
                    }
                }
                this.parent.setRecordValue('resourceNames', resourceName.join(','), data.ganttProperties, true);
                this.parent.setRecordValue(this.parent.taskFields.resourceInfo, resourceName.join(','), data, true);
                this.updateTaskDataResource(data);
            }
        }
    }

    protected calculateDateFromEndDate(endDate: Date, duration: string, ganttData: IGanttData): void {
        const ganttProperties: ITaskData = ganttData.ganttProperties;
        this.resolveAndApplyWorkingTimes(null, endDate);
        const validateAsMilestone: boolean = (parseInt(duration, 10) === 0) ? true : null;
        this.resolveAndApplyWorkingTimes(null, this.originalEndDate);
        const originalEndDate: Date = new Date(this.originalEndDate.getTime());
        const validatedEndDate: Date = this.checkEndDate(endDate, ganttData.ganttProperties, validateAsMilestone);
        // Handles for dataSource have enddate and no startdate, no duration value mapping cases:
        if (this.parent.autoCalculateDateScheduling && this.parent.isLoad && originalEndDate.getTime() !== validatedEndDate.getTime() &&
        isNullOrUndefined(duration) && !ganttData.hasChildRecords) {
            this.validatedGanttData.set(ganttData.ganttProperties.taskId, ganttData);
        }
        this.parent.setRecordValue('endDate', validatedEndDate, ganttProperties, true);
        if (isNullOrUndefined(duration) || duration === '') {
            if (this.parent.allowUnscheduledTasks) {
                this.parent.setRecordValue('startDate', null, ganttProperties, true);
                this.parent.setRecordValue('duration', null, ganttProperties, true);
            } else {
                this.parent.setRecordValue('duration', 1, ganttProperties, true);
                this.parent.setRecordValue(
                    'startDate',
                    this.getStartDate(ganttProperties.endDate, ganttProperties.duration, ganttProperties.durationUnit, ganttProperties),
                    ganttProperties,
                    true);
            }
        } else if (!isNullOrUndefined(duration) && duration !== '') {
            this.updateDurationValue(duration, ganttProperties);
            this.parent.setRecordValue(
                'startDate',
                this.getStartDate(ganttProperties.endDate, ganttProperties.duration, ganttProperties.durationUnit, ganttProperties),
                ganttProperties,
                true);
        }
    }

    /**
     * Calculates the baseline enddate and duration from startdate of baseline.
     *
     * @param {Date} endDate - The baseline enddate of the task.
     * @param {string} duration - The baseline duration of the task.
     * @param {IGanttData} ganttData - The Gantt data containing task information.
     * @param {boolean} isBaseline - Indicates whether the calculation is specific to baseline dates.
     * @returns {void} - No return value.
     * @private
     */
    protected calculateDateFromEndDateforBaseline(endDate: Date, duration: string, ganttData: IGanttData, isBaseline: boolean): void {
        const ganttProperties: ITaskData = ganttData.ganttProperties;
        let dayEndTime: number;
        if (this.parent.weekWorkingTime.length > 0) {
            dayEndTime = this.parent['getEndTime'](endDate);
        }
        else {
            dayEndTime = this.parent.defaultEndTime;
        }
        if (endDate.getHours() === 0 && dayEndTime !== 86400) {
            this.setTime(dayEndTime, endDate);
        }
        const validateAsMilestone: boolean = (parseInt(duration, 10) === 0) ? true : null;
        this.parent.setRecordValue('baselineEndDate', this.checkEndDate(endDate, ganttData.ganttProperties, validateAsMilestone, true), ganttProperties, true);
        if (isNullOrUndefined(duration) || duration === '') {
            this.parent.setRecordValue('baselineDuration', 1, ganttProperties, true);
            this.parent.setRecordValue(
                'baselineStartDate',
                this.getStartDate(ganttProperties.baselineEndDate, ganttProperties.duration, ganttProperties.durationUnit, ganttProperties),
                ganttProperties,
                true);
        } else if (!isNullOrUndefined(duration) && duration !== '') {
            this.updateDurationValue(duration, ganttProperties, isBaseline);
            this.parent.setRecordValue(
                'baselineStartDate',
                this.getStartDate(ganttProperties.endDate, ganttProperties.duration, ganttProperties.durationUnit, ganttProperties, true),
                ganttProperties,
                true);
        }
    }

    /**
     * Builds the index of source records keyed by task ID, used to resolve the mapped source
     * dates of a task without re-traversing the whole data source.
     *
     * The index covers exactly the records the previous linear scan covered - the top level
     * records of the flattened data source - and is built in the same forward order, so a source
     * with duplicate task IDs resolves to the LAST matching record, exactly as the scan did.
     * A `NaN` ID is not indexed, because `NaN === NaN` is false and the previous scan could never
     * match it.
     *
     * @returns {Map<Object, Object>} The source record index, keyed by the task ID value.
     * @private
     */
    protected getSourceRecordMap(): Map<Object, Object> {
        const sourceRecordMap: Map<Object, Object> = new Map<Object, Object>();
        const idField: string = this.parent.taskFields.id as string;
        let hierarchicalData: Object[] = [];
        if (!isNullOrUndefined(this.parent.taskFields.parentID) && !isNullOrUndefined(this.parent.taskFields.id)) {
            hierarchicalData = this.setDataSource(this.parent.dataSource);
        } else {
            hierarchicalData = this.parent.dataSource as Object[];
        }
        for (let i: number = 0; i < hierarchicalData.length; i++) {
            const record: Object = hierarchicalData[i as number];
            const id: Object = record[idField as string];
            // `id === id` excludes NaN, which the previous strict-equality scan could never match.
            if (id === id) {
                sourceRecordMap.set(id, record);
            }
        }
        return sourceRecordMap;
    }

    /**
     * Maps the source start and end dates of a task onto the task record.
     *
     * @param {IGanttData} task - The task record whose mapped dates are refreshed.
     * @param {Map<Object, Object>} sourceRecordMap - The source record index; when omitted the
     * source data is traversed for this task only.
     * @returns {void} .
     * @private
     */
    protected setStartDate(task: IGanttData, sourceRecordMap?: Map<Object, Object>): void {
        let record: Object = null;
        if (sourceRecordMap) {
            record = sourceRecordMap.get(task.ganttProperties.taskId);
        } else {
            let hierarchicalData: Object[] = [];
            if (!isNullOrUndefined(this.parent.taskFields.parentID) && !isNullOrUndefined(this.parent.taskFields.id)) {
                hierarchicalData = this.setDataSource(this.parent.dataSource);
            } else {
                hierarchicalData = this.parent.dataSource as Object[];
            }
            for (let i: number = 0; i < hierarchicalData.length; i++) {
                const currentRecord: Object = hierarchicalData[i as number];
                if (task.ganttProperties.taskId === currentRecord[this.parent.taskFields.id as string]) {
                    record = currentRecord;
                }
            }
        }
        if (!record) {
            return;
        }
        if (!isNullOrUndefined(this.parent.taskFields.startDate)) {
            task[this.parent.taskFields.startDate as string] = record[this.parent.taskFields.startDate as string];
        }
        if (!isNullOrUndefined(this.parent.taskFields.endDate)) {
            task[this.parent.taskFields.endDate as string] = record[this.parent.taskFields.endDate as string];
        }
    }

    /**
     * @param {IGanttData} ganttData .
     * @param {object} data .
     * @returns {void} .
     */
    protected setValidatedDates(ganttData: IGanttData, data: Object): void {
        const ganttProperties: ITaskData = ganttData.ganttProperties;
        const taskSettings: TaskFieldsModel = this.parent.taskFields;
        let duration: string = data[taskSettings.duration];
        const startDate: Date = this.getDateFromFormat(data[taskSettings.startDate], true);
        const endDate: Date = this.getDateFromFormat(data[taskSettings.endDate], true);
        duration = isNullOrUndefined(duration) || duration === '' ? null : duration;
        this.parent.setRecordValue('startDate', new Date(startDate.getTime()), ganttProperties, true);
        if (!isNullOrUndefined(duration) && duration !== '') {
            this.updateDurationValue(duration, ganttProperties);
        } else {
            this.calculateDuration(ganttData);
        }
        this.parent.setRecordValue('endDate', new Date((endDate.getTime())), ganttProperties, true);
    }
}
