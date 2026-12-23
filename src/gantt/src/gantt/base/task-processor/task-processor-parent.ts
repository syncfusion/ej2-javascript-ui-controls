import { IGanttData, IParent, IPredecessor, ITaskData } from '../interface';
import { isScheduledTask, isAggregateRow } from '../utils';
import { getValue, isNullOrUndefined } from '@syncfusion/ej2-base';
import { TaskProcessorRecord } from './task-processor-record';

/**
 * Rolling child dates and progress up into parent summary tasks. Depth 5.
 *
 * One layer of the `TaskProcessor` class, not a collaborator. `TaskProcessor`
 * extends the top of this chain, so every member below is part of
 * `TaskProcessor` at runtime. See ./task-processor.ts for the full chain.
 */
export abstract class TaskProcessorParent extends TaskProcessorRecord {
    /**
     * @param {IParent | IGanttData} cloneParent .
     * @param {boolean} isParent .
     * @param {Map<string, IGanttData>} [parentRecords] - Optional map of parent records.
     * @returns {void} .
     * @private
     */
    public updateParentItems(cloneParent: IParent | IGanttData, isParent?: boolean, parentRecords: Map<string, IGanttData> = null): void {
        let parentData: IGanttData = isParent ? cloneParent : this.parent.getParentTask(cloneParent, parentRecords);
        parentData = parentData ? parentData : cloneParent;
        /* Aggregate rows carry no ganttProperties and must never take part in scheduling. */
        if (isAggregateRow(parentData as IGanttData)) {
            return;
        }
        let deleteUpdate: boolean = false;
        const ganttProp: ITaskData = !isNullOrUndefined(parentData) ? parentData.ganttProperties : null;
        if (this.processedParentItems) {
            this.processedParentItems.add(parentData.uniqueID);
        }
        /* eslint-disable-next-line */
        const [isParentUnschecule, propertyWithValue] : [boolean, string] = this.isUnscheduledTask(ganttProp, parentData);
        if ((this.parent.autoCalculateDateScheduling && !(this.parent.isLoad && this.parent.treeGrid.loadChildOnDemand &&
            this.parent.taskFields.hasChildMapping)) || this.parent.viewType === 'ResourceView') {
            if (parentData && parentData.childRecords && parentData.childRecords.length > 0) {
                const previousStartDate: Date = ganttProp.isAutoSchedule ? ganttProp.startDate : ganttProp.autoStartDate;
                const previousEndDate: Date = ganttProp.isAutoSchedule ? ganttProp.endDate :
                    ganttProp.autoEndDate;
                const childRecords: Object[] = parentData.childRecords;
                const childLength: number = childRecords.length;
                /* Aggregate rows are not tasks: they must not count towards the parent's
                 * task count, progress, duration or the all-inactive check. */
                let aggregateChildCount: number = 0;
                for (let count: number = 0; count < childLength; count++) {
                    if (isAggregateRow(childRecords[count as number] as IGanttData)) {
                        aggregateChildCount++;
                    }
                }
                let totalDuration: number = 0;
                let minStartDate: Date = null; let maxEndDate: Date = null;
                let milestoneCount: number = 0; let totalProgress: number = 0; let childCompletedWorks: number = 0;
                let childData: IGanttData;
                const unscheduledTasks: IGanttData[] = [];
                let countOfScheduled: number = 0;
                let countOfUnScheduled: number = 0;
                let maxUnscheduledDuration: number = 0;
                const isInActiveFeature: boolean = !!this.parent.inactiveTaskModule;
                let countOfInActive: number = 0;
                childRecords.some((childRecord: IGanttData) => {
                    const [isUnscheduled, propertyWithValue] = this.isUnscheduledTask(childRecord['ganttProperties']);
                    if (!childRecord['isSummaryRow'] && isUnscheduled && propertyWithValue === 'duration') {
                        ++countOfUnScheduled;
                    } else if (!childRecord['isSummaryRow'] && !isUnscheduled && !isNullOrUndefined(childRecord.ganttProperties.startDate)
                               && !isNullOrUndefined(childRecord.ganttProperties.endDate)
                               && !isNullOrUndefined(childRecord.ganttProperties.duration)) {
                        ++countOfScheduled;
                    }
                    return countOfScheduled > 0 && countOfUnScheduled > 0;
                });
                const isChildBoth: boolean = (countOfScheduled > 0 && countOfUnScheduled > 0) ? true : undefined;
                for (let count: number = 0; count < childLength; count++) {
                    if (isAggregateRow(childRecords[count as number] as IGanttData)) {
                        // Aggregate rows do not have ganttProperties and should be skipped from scheduling calculations. Check this before assigning childData,
                        // so childData always refers to the last valid child task.
                        continue;
                    }
                    childData = (this.parent.loadChildOnDemand && this.parent.taskFields.hasChildMapping) ?
                        this.parent.currentViewData.filter((item: IGanttData) =>
                            item.ganttProperties.taskId === childRecords[count as number][this.parent.taskFields.id])[0] :
                        childRecords[count as number] as IGanttData;
                    const isChildInActive: boolean = isInActiveFeature && childData.ganttProperties.isInactive === true;
                    const isChildInActiveForAggregation: boolean = isChildInActive && (!ganttProp.isInactive ||
                        this.parent.viewType === 'ResourceView');
                    if (isChildInActive) {
                        countOfInActive++;
                    }
                    const [isUnscheduled, propertyWithValue]: [boolean, string] = this.isUnscheduledTask(childData.ganttProperties);
                    if (isUnscheduled && propertyWithValue === 'duration') {
                        unscheduledTasks.push(childData);
                        if (childData.ganttProperties.duration > maxUnscheduledDuration) {
                            maxUnscheduledDuration = childData.ganttProperties.duration;
                        }
                    }
                    if (this.parent.isOnDelete && childData.isDelete) {
                        if (childLength === 1 && this.parent.viewType === 'ProjectView') {
                            deleteUpdate = true;
                        }
                        continue;
                    }
                    let startDate: Date;
                    let endDate: Date;
                    let parentRec: IGanttData;
                    if (childData && this.isFromManual(childData)) {
                        const ganttRec: IGanttData = this.parent['oldRecords'].filter((record: IGanttData) => record.ganttProperties.uniqueID === childData.ganttProperties.uniqueID)[0];
                        if (ganttRec) {
                            parentRec = this.parent.getParentTask(ganttRec.parentItem, parentRecords);
                        }
                    }
                    const rec: IGanttData = parentRec ? parentRec : childData;
                    const prop: ITaskData = parentRec ? parentRec.ganttProperties : ganttProp;
                    startDate = ((isUnscheduled && (propertyWithValue !== 'startDate' && propertyWithValue !== 'endDate')) && !isParentUnschecule) ?
                        ganttProp.startDate : this.getValidStartDate(rec.ganttProperties);
                    if (isUnscheduled && (propertyWithValue !== 'startDate' && propertyWithValue !== 'endDate')) {
                        this.parent.setRecordValue('left', this.getTaskLeft(startDate, false, rec.ganttProperties.calendarContext), rec.ganttProperties, true);
                    }
                    if (parentData.hasChildRecords && !prop.isAutoSchedule
                        && !isNullOrUndefined(rec.ganttProperties.autoStartDate)) {
                        startDate = rec.ganttProperties.autoStartDate;
                    }
                    endDate = ((isUnscheduled && (propertyWithValue !== 'startDate' && propertyWithValue !== 'endDate')) && !isParentUnschecule) ?
                        this.getEndDate(ganttProp.startDate, rec.ganttProperties.duration, rec.ganttProperties.durationUnit,
                                        rec.ganttProperties, false) : this.getValidEndDate(rec.ganttProperties);
                    if (isUnscheduled && (propertyWithValue !== 'startDate' && propertyWithValue !== 'endDate')) {
                        this.parent.setRecordValue('width', this.getTaskWidth(startDate, endDate, rec.ganttProperties), rec.ganttProperties, true);
                    }
                    if (parentData.hasChildRecords && !prop.isAutoSchedule
                        && !isNullOrUndefined(rec.ganttProperties.autoEndDate)) {
                        endDate = rec.ganttProperties.autoEndDate;
                    }
                    const isChildBothAndScheduled: boolean  = (isChildBoth && !isUnscheduled) || isNullOrUndefined(isChildBoth);
                    if (!isChildInActiveForAggregation) {
                        if (isNullOrUndefined(minStartDate) && isChildBothAndScheduled) {
                            minStartDate = this.getDateFromFormat(startDate);
                        }
                        if (isNullOrUndefined(maxEndDate) && isChildBothAndScheduled) {
                            maxEndDate = this.getDateFromFormat(endDate);
                        }
                        if (!isNullOrUndefined(endDate) && maxEndDate && this.compareDates(endDate, maxEndDate) === 1) {
                            if (!isUnscheduled || (propertyWithValue === 'endDate') || (propertyWithValue === 'startDate')){
                                maxEndDate = this.getDateFromFormat(endDate);
                            }
                        }
                        if (!isNullOrUndefined(startDate) && minStartDate && this.compareDates(startDate, minStartDate) === -1) {
                            if (!isUnscheduled || (propertyWithValue === 'startDate') || (propertyWithValue === 'endDate')){
                                minStartDate = this.getDateFromFormat(startDate);
                            }
                        }
                        if (!childData.ganttProperties.isMilestone && isScheduledTask(childData.ganttProperties)) {
                            const progressValues: Object = this.getParentProgress(childData);
                            totalProgress += getValue('totalProgress', progressValues);
                            totalDuration += getValue('totalDuration', progressValues);

                            if (childData[this.parent.taskFields.duration] < 1) {
                                totalDuration = Number(totalDuration.toFixed(4));
                            }
                        } else {
                            milestoneCount++;
                        }
                        const work: number = childData.ganttProperties.work;
                        if (typeof work === 'string') {
                            // If it's a string, convert it to a number
                            const numericValue: number = parseFloat(work);
                            if (!isNaN(numericValue)) {
                                childCompletedWorks += numericValue;
                            }
                        } else if (typeof work === 'number') {
                            // If it's already a number, simply add it to childCompletedWorks
                            childCompletedWorks += work;
                        }
                    } else {
                        milestoneCount++;
                    }
                }
                // The summary range must cover the inactive children when the parent is
                // all-inactive so the parent bar does not collapse (min start / max end
                // over inactive children). Mixed parents keep the active-children range.
                if (isInActiveFeature && countOfInActive === childLength && !deleteUpdate) {
                    let inActiveMinStartDate: Date = null;
                    let inActiveMaxEndDate: Date = null;
                    for (let count: number = 0; count < childLength; count++) {
                        const inActiveChild: IGanttData = childRecords[count as number] as IGanttData;
                        /* Aggregate rows carry no ganttProperties and must not participate. */
                        if (isAggregateRow(inActiveChild)) {
                            continue;
                        }
                        const childStart: Date = this.getValidStartDate(inActiveChild.ganttProperties);
                        const childEnd: Date = this.getValidEndDate(inActiveChild.ganttProperties);
                        if (!isNullOrUndefined(childStart) && (isNullOrUndefined(inActiveMinStartDate) ||
                            this.compareDates(childStart, inActiveMinStartDate) === -1)) {
                            inActiveMinStartDate = this.getDateFromFormat(childStart);
                        }
                        if (!isNullOrUndefined(childEnd) && (isNullOrUndefined(inActiveMaxEndDate) ||
                            this.compareDates(childEnd, inActiveMaxEndDate) === 1)) {
                            inActiveMaxEndDate = this.getDateFromFormat(childEnd);
                        }
                    }
                    minStartDate = minStartDate ? minStartDate : inActiveMinStartDate;
                    maxEndDate = maxEndDate ? maxEndDate : inActiveMaxEndDate;
                }
                if (!deleteUpdate) {
                    // Issue-1 case 2/3 (Bryntum parity): an INACTIVE parent whose children
                    // are no longer all inactive must immediately become active again -
                    // covers a newly added ACTIVE child (toolbar/add dialog) and a child
                    // reactivated through cell edit / dialog edit / checkbox. The flag is
                    // lifted BEFORE the aggregation below so the re-aggregation runs with
                    // the correct parent state (also refreshes duration/progress/work).
                    if (isInActiveFeature && countOfInActive !== childLength &&
                        ganttProp.isInactive === true && this.parent.viewType === 'ResourceView') {
                        this.parent.setRecordValue('isInactive', false, parentData.ganttProperties, true);
                    }
                    const taskCount: number = (this.parent.isOnDelete && childData.isDelete) ?
                        childLength - aggregateChildCount - milestoneCount - 1 :
                        childLength - aggregateChildCount - milestoneCount;
                    const parentProgress: number = (taskCount > 0 && totalDuration > 0) ?
                        Number((totalProgress / totalDuration).toFixed(2)) : 0;
                    const parentProp: ITaskData = parentData.ganttProperties;
                    const milestone: boolean = (taskCount === 0) && minStartDate && maxEndDate &&
                        minStartDate.getTime() === maxEndDate.getTime() ? true : false;
                    if (this.compareDates(previousStartDate, minStartDate) !== 0) {
                        this.parent.setRecordValue(
                            ganttProp.isAutoSchedule ? 'startDate' : 'autoStartDate',
                            minStartDate, parentData.ganttProperties, true);
                        if ((((!isNullOrUndefined(ganttProp.autoDuration)) ? ganttProp.autoDuration === 0 : ganttProp.duration === 0)) && parentData['isManual'] && milestone && (parentData.hasChildRecords && parentData.ganttProperties.isAutoSchedule && this.parent.editModule.taskbarEditModule.taskbarEditedArgs.action !== 'TaskbarEditing')) {
                            this.parent.setRecordValue('startDate', minStartDate, parentData.ganttProperties, true);
                        }
                    }
                    if (this.compareDates(previousEndDate, maxEndDate) !== 0) {
                        this.parent.setRecordValue(
                            ganttProp.isAutoSchedule ? 'endDate' : 'autoEndDate',
                            maxEndDate, parentData.ganttProperties, true);
                        if ((((!isNullOrUndefined(ganttProp.autoDuration)) ? ganttProp.autoDuration === 0 : ganttProp.duration === 0)) && parentData['isManual'] && milestone && (parentData.hasChildRecords && parentData.ganttProperties.isAutoSchedule && this.parent.editModule.taskbarEditModule.taskbarEditedArgs.action !== 'TaskbarEditing')) {
                            this.parent.setRecordValue('endDate', maxEndDate, parentData.ganttProperties, true);
                        }
                    }
                    if (parentData.hasChildRecords && this.parent.editedRecords.indexOf(parentData) === -1 &&
                    !this.parent.allowTaskbarOverlap && this.parent.enableMultiTaskbar) {
                        this.parent.editedRecords.push(parentData);
                    }
                    this.parent.setRecordValue('isMilestone', milestone, parentProp, true);
                    if (!isNullOrUndefined(this.parent.taskFields.milestone)) {
                        this.updateMappingData(parentData, 'milestone');
                        this.parent.setRecordValue(this.parent.taskFields.milestone, milestone, parentData, true);
                        this.parent.setRecordValue('taskData.' + this.parent.taskFields.milestone, milestone, parentData, true);
                    }
                    if (parentProp.isAutoSchedule && this.parent.autoCalculateDateScheduling !== false) {
                        if (this.isFromManual(childData)) {
                            if (parentData.childRecords.length === 1) {
                                parentData.ganttProperties.duration = childData.ganttProperties.duration;
                            }
                            this.calculateEndDate(parentData);
                        }
                        else {
                            this.calculateDuration(parentData);
                        }
                        if (unscheduledTasks.length > 0) {
                            if (parentData.ganttProperties.duration < maxUnscheduledDuration
                                && !isNullOrUndefined(parentData.ganttProperties.startDate)) {
                                parentData.ganttProperties.duration = maxUnscheduledDuration;
                            }
                            this.calculateEndDate(parentData);
                        }
                    }
                    // Update the modifiedTasks collection with auto-validated parent task records during load time
                    if (this.parent.autoCalculateDateScheduling && parentData && parentData.hasChildRecords && this.parent.isLoad
                        && this.parent.viewType !== 'ResourceView') {
                        const startValue: Date = parentData.taskData[this.parent.taskFields.startDate];
                        const userStartDate: Date = startValue instanceof Date ? startValue
                            : typeof startValue === 'string' ? this.getDateFromFormat(startValue, false) : null;
                        const endValue: Date = parentData.taskData[this.parent.taskFields.endDate];
                        const userEndDate: Date = endValue instanceof Date ? endValue
                            : typeof endValue === 'string' ? this.getDateFromFormat(endValue, false) : null;
                        if (!isNullOrUndefined(userStartDate)) {
                            this.resolveAndApplyWorkingTimes(userStartDate);
                        }
                        if (!isNullOrUndefined(userEndDate)) {
                            this.resolveAndApplyWorkingTimes(null, userEndDate);
                        }
                        if ((userStartDate && parentData.ganttProperties.startDate && userStartDate.getTime() !==
                        parentData.ganttProperties.startDate.getTime()) || (userEndDate &&
                            parentData.ganttProperties.endDate && userEndDate.getTime() !==
                            parentData.ganttProperties.endDate.getTime())) {
                            this.validatedGanttData.set(parentData.ganttProperties.taskId, parentData);
                        }
                    }
                    this.updateWorkWithDuration(parentData);
                    let parentWork: number = Number(parentProp.work) || 0;
                    parentWork = this.parent.isOnEdit ? parentWork : (parentWork + childCompletedWorks);
                    this.parent.setRecordValue('work', parentWork, parentProp, true);
                    this.parent.setRecordValue('taskType', 'FixedDuration', parentProp, true);
                    if (!isNullOrUndefined(this.parent.taskFields.type)) {
                        this.updateMappingData(parentData, 'type');
                    }
                    this.parent.setRecordValue('progress', Math.floor(parentProgress), parentProp, true);
                    this.parent.setRecordValue('totalProgress', totalProgress, parentProp, true);
                    this.parent.setRecordValue('totalDuration', totalDuration, parentProp, true);
                    this.parent.setRecordValue('autoDuration', parentProp.duration,  parentProp, true);
                    if (!parentProp.isAutoSchedule) {
                        this.parent.setRecordValue('autoDuration', this.calculateAutoDuration(parentProp), parentProp, true);
                        this.updateAutoWidthLeft(parentData);
                    }
                    if (!this.parent.allowParentDependency) {
                        this.resetDependency(parentData);
                    }
                    this.updateWidthLeft(parentData);
                    this.updateTaskData(parentData);
                    if (this.parent.isLoad && unscheduledTasks.length > 0) {
                        for (let index: number = 0; index < unscheduledTasks.length; index++) {
                            unscheduledTasks[index as number].ganttProperties.left = parentData.ganttProperties.left;
                        }
                    }
                }
            }
        } else {
            this.parent.setRecordValue('endDate', parentData.taskData[this.parent.taskFields.endDate], parentData.ganttProperties, true);
        }
        if (deleteUpdate && parentData.childRecords.length === 1 && parentData.ganttProperties.duration === 0) {
            this.parent.setRecordValue('isMilestone', true, parentData.ganttProperties, true);
            this.updateWidthLeft(parentData);
            this.updateTaskData(parentData);
        }
        if (
            this.parent.allowParentDependency &&
            parentData.ganttProperties.predecessor &&
            parentData.ganttProperties.predecessor.length >= 1
        ) {
            const predecessorsCollection: IPredecessor[] = parentData.ganttProperties.predecessor;
            const currentTaskId: string = this.parent.viewType === 'ResourceView' ? parentData.ganttProperties.taskId.toString()
                : parentData.ganttProperties.rowUniqueID.toString();
            const predecessors: IPredecessor[] = predecessorsCollection.filter((data: IPredecessor): IPredecessor => {
                if (data.to === currentTaskId) { return data; } else { return null; }
            });
            if (predecessors.length > 0) {
                this.offsetUpdateParentList.push(parentData);
            }
        }
        const parentItem: IGanttData = !isNullOrUndefined(parentData) ?
            this.parent.getParentTask(parentData.parentItem, parentRecords) as IGanttData : null;
        if (parentItem) {
            if ((this.parent.autoCalculateDateScheduling && !(this.parent.isLoad && this.parent.treeGrid.loadChildOnDemand &&
                this.parent.taskFields.hasChildMapping)) || this.parent.viewType === 'ResourceView') {
                this.updateParentItems(parentItem, true, parentRecords);
            }
        }
        deleteUpdate = false;
    }

    /**
     * @returns {void} .
     * @private
     */
    public reUpdateGanttDataPosition(): void {
        let flatData: IGanttData[];
        if (this.parent.pdfExportModule && this.parent.pdfExportModule.isPdfExport && this.parent.pdfExportModule.helper.exportProps &&
            this.parent.pdfExportModule.helper.exportProps.fitToWidthSettings
            && this.parent.pdfExportModule.helper.exportProps.fitToWidthSettings.isFitToWidth) {
            flatData = this.parent.pdfExportModule.helper.beforeSinglePageExport['cloneFlatData'];
        }
        else {
            flatData = this.parent.flatData;
        }
        const length: number = flatData.length;
        for (let i: number = 0; i < length; i++) {
            const data: IGanttData = flatData[i as number];
            const task: ITaskData = data.ganttProperties;
            const clonedGanttProps: string = JSON.stringify(this.parent.removeCalendarContext(task));
            this.updateWidthLeft(data);
            if (this.parent.taskMode !== 'Auto' && data.hasChildRecords) {
                this.updateAutoWidthLeft(data);
            }
            this.parent.setRecordValue('baselineLeft', this.calculateBaselineLeft(task), task, true);
            this.parent.setRecordValue('baselineWidth', this.calculateBaselineWidth(task), task, true);
            this.updateMultipleBaselineValues(task);
            if (clonedGanttProps !== JSON.stringify(this.parent.removeCalendarContext(task))) {
                this.parent.dataOperation.updateTaskData(data);
            }
        }
    }
}
