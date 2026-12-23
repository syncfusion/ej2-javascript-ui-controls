import { TaskFieldsModel } from '../../models/models';
import { ViewType } from '../enum';
import { IGanttData, ITaskData } from '../interface';
import { isCountRequired } from '../utils';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { Group } from '@syncfusion/ej2-data';
import { TaskProcessorParent } from './task-processor-parent';

/**
 * Building the flat record collection. Depths 6-7.
 *
 * One layer of the `TaskProcessor` class, not a collaborator. `TaskProcessor`
 * extends the top of this chain, so every member below is part of
 * `TaskProcessor` at runtime. See ./task-processor.ts for the full chain.
 */
export abstract class TaskProcessorCollection extends TaskProcessorParent {
    /**
     * Update all gantt data collection width, progress width and left value
     *
     * @param {IGanttData} data .
     * @param {Map<string, IGanttData>} parentRecords .
     * @returns {void} .
     * @public
     */
    protected updateTaskLeftWidth(data: IGanttData, parentRecords: Map<string, IGanttData> = null): void {
        const task: ITaskData = data.ganttProperties;
        if (!data.hasChildRecords || this.shouldProcessUpdateWidth()) {
            this.updateWidthLeft(data);
        }
        this.parent.setRecordValue('baselineLeft', this.calculateBaselineLeft(task), task, true);
        this.parent.setRecordValue('baselineWidth', this.calculateBaselineWidth(task), task, true);
        this.updateMultipleBaselineValues(task);
        const parentItem: IGanttData = data.parentItem ? (parentRecords != null ? parentRecords.get(data.parentItem.uniqueID) :
            this.parent.getParentTask(data.parentItem) as IGanttData) : null;
        const isLastChild: boolean = parentItem && parentItem.childRecords.slice(-1)[0] === data;
        if (parentItem) {
            const parentId: string = parentItem.uniqueID;
            if (isLastChild && !data.hasChildRecords && this.parent.enableValidation) {
                if ((this.parent.autoCalculateDateScheduling && !(this.parent.isLoad && this.parent.treeGrid.loadChildOnDemand &&
                    this.parent.taskFields.hasChildMapping)) || this.parent.viewType === 'ResourceView') {
                    if (!this.processedParentItems.has(parentId)) {
                        this.updateParentItems(parentItem, true, parentRecords);
                        this.processedParentItems.add(parentId);
                    }
                }
                if (this.shouldProcessUpdateWidth()) {
                    this.updateWidthLeft(parentItem);
                }
            } else if (parentItem && !this.parent.enableValidation) {
                this.updateWidthLeft(parentItem);
            }
        }
    }

    protected prepareRecordCollection(data: Object[], level: number, parentItem?: IGanttData): void {
        if (!Array.isArray(data)) {
            return;
        }
        const taskFields: TaskFieldsModel = this.parent.taskFields;
        const hasChildMapping: string = taskFields.hasChildMapping;
        const segmentId: string = taskFields.segmentId;
        const constraintDate: string = taskFields.constraintDate;
        const constraintType: string = taskFields.constraintType;
        const enableValidation: boolean = this.parent.enableValidation;
        const autoCalculateDateScheduling: boolean = this.parent.autoCalculateDateScheduling;
        const isLoad: boolean = this.parent.isLoad;
        const loadChildOnDemand: boolean = this.parent.treeGrid.loadChildOnDemand;
        const viewType: ViewType = this.parent.viewType;
        const allowParentDependency: boolean = this.parent.allowParentDependency;
        const shouldProcess: boolean = this.parent.dataSource instanceof Object &&
            isCountRequired(this.parent) &&
            !isNullOrUndefined(taskFields.child);
        data.forEach((tempData: Object) => {
            if (segmentId && this.segmentCollection) {
                const segmentData: Object = this.segmentCollection.find((x: Group) => x.key === tempData[(taskFields.id) as string]);
                if (segmentData && segmentData['items'] && segmentData['items'].length) {
                    tempData[taskFields.segments] = segmentData['items'];
                }
            }
            if (hasChildMapping && tempData['parentUniqueID']) {
                parentItem = this.parent.getTaskByUniqueID(tempData['parentUniqueID']);
            }
            if (constraintDate && constraintType && !tempData['constraintDate'] && !tempData[constraintType as string]) {
                tempData[constraintType as string] = 0;
                tempData[constraintDate as string] = tempData[taskFields.startDate] || tempData[taskFields.endDate];
            }
            const ganttData: IGanttData = this.createRecord(tempData, level, parentItem, true, shouldProcess);
            if (!enableValidation || ((isLoad && loadChildOnDemand && hasChildMapping))) {
                this.updateTaskLeftWidth(ganttData);
            }
            ganttData.index = this.recordIndex++;
            this.parent.ids[ganttData.index] = ganttData.ganttProperties.rowUniqueID;
            this.appendGanttRecord(ganttData);
            this.parent.setTaskIds(ganttData);
            const childData: Object[] = tempData[taskFields.child] || (tempData['taskData'] && tempData['taskData'][taskFields.child]);
            if (viewType === 'ResourceView' && (!childData || childData.length === 0) && !ganttData.parentItem && ganttData.level === 0) {
                const ganttProp: ITaskData = ganttData.ganttProperties;
                const parentData: IGanttData = ganttData;
                this.parent.setRecordValue(ganttProp.isAutoSchedule ? 'startDate' : 'autoStartDate', null, ganttProp, true);
                this.parent.setRecordValue(ganttProp.isAutoSchedule ? 'endDate' : 'autoEndDate', null, ganttProp, true);
                this.parent.setRecordValue('isMilestone', false, ganttProp, true);
                if (ganttProp.isAutoSchedule) {
                    this.calculateDuration(parentData);
                }
                this.updateWorkWithDuration(parentData);
                this.parent.setRecordValue('work', ganttProp.work, ganttProp, true);
                this.parent.setRecordValue('taskType', 'FixedDuration', ganttProp, true);
                if (taskFields.type) {
                    this.updateMappingData(parentData, 'type');
                }
                this.parent.setRecordValue('progress', 0, ganttProp, true);
                this.parent.setRecordValue('totalProgress', 0, ganttProp, true);
                this.parent.setRecordValue('totalDuration', 0, ganttProp, true);
                if (!ganttProp.isAutoSchedule) {
                    this.parent.setRecordValue('autoDuration', this.calculateAutoDuration(ganttProp), ganttProp, true);
                    this.updateAutoWidthLeft(parentData);
                }
                if (!allowParentDependency) {
                    this.resetDependency(parentData);
                }
                this.updateWidthLeft(parentData);
                this.updateTaskData(parentData);
            }
            if (hasChildMapping) {
                parentItem = null;
            }
            if (childData && childData.length > 0) {
                this.prepareRecordCollection(childData, ganttData.level + 1, ganttData);
                if (this.parent.inactiveTaskModule && ganttData.childRecords && ganttData.childRecords.length > 0) {
                    this.deriveInactiveStateAtLoad(ganttData);
                }
            }
        });
    }

    /**
     * Applies the inactive hierarchy rules at load time (Bryntum parity):
     * - a parent flagged inactive in the datasource cascades the inactive
     * state down to every descendant;
     * - a parent whose every (direct) child is inactive is itself marked
     * inactive even when its own datasource flag is unset.
     *
     * @param {IGanttData} parentRecord - The parent record to derive.
     * @returns {void} .
     * @private
     */
    private deriveInactiveStateAtLoad(parentRecord: IGanttData): void {
        const taskFields: TaskFieldsModel = this.parent.taskFields;
        if (parentRecord.ganttProperties.isInactive === true) {
            for (let c: number = 0; c < parentRecord.childRecords.length; c++) {
                const childRecord: IGanttData = parentRecord.childRecords[c as number];
                if (childRecord.ganttProperties.isInactive !== true) {
                    this.parent.setRecordValue('isInactive', true, childRecord.ganttProperties, true);
                    this.parent.setRecordValue(taskFields.inactiveState, true, childRecord);
                    childRecord.taskData[taskFields.inactiveState] = true;
                    if (childRecord.hasChildRecords) {
                        this.deriveInactiveStateAtLoad(childRecord);
                    }
                }
            }
        } else {
            const allChildrenInActive: boolean = parentRecord.childRecords.every((child: IGanttData) =>
                child.ganttProperties.isInactive === true);
            if (allChildrenInActive) {
                this.parent.setRecordValue('isInactive', true, parentRecord.ganttProperties, true);
                this.parent.setRecordValue(taskFields.inactiveState, true, parentRecord);
                parentRecord.taskData[taskFields.inactiveState] = true;
            }
        }
    }

    /**
     * Update all gantt data collection width, progress width and left value
     *
     * @returns {void} .
     * @private
     */
    public updateGanttData(): void {
        this.systemTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const flatData: IGanttData[] = this.parent.flatData;
        if (!flatData.length)
        {
            return;
        }
        const parentTaskMap: Map<string, IGanttData> = new Map();
        for (let i: number = 0, length: number = flatData.length; i < length; i++) {
            const task: IGanttData = flatData[i as number];
            parentTaskMap.set(task.uniqueID, task);
            this.updateTaskLeftWidth(task, parentTaskMap);
            if (!this.parent['skipOffsetUpdate'] && this.parent.isLoad && task.ganttProperties.predecessorsName && this.parent['autoUpdatePredecessorOffset']) {
                this.parent.predecessorModule['calculateOffset'](task);
            }
        }
        if (this.parent.isLoad || this.parent.isFromOnPropertyChange) {
            if (this.offsetUpdateParentList) {
                this.offsetUpdateParentList.forEach((ganttRecord: IGanttData) => {
                    this.parent.predecessorModule['calculateOffset'](ganttRecord);
                });
            }
        }
    }
}
