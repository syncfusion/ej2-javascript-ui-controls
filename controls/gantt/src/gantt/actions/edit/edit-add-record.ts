import { RowPosition } from '../../base/enum';
import { Gantt } from '../../base/gantt';
import { IActionBeginEventArgs, IGanttData, ITaskAddedEventArgs } from '../../base/interface';
import { TaskFieldsModel } from '../../models/models';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { EditDataSource } from './edit-data-source';

/**
 * Add-record building blocks: position, backup and success handling. Depth 1.
 *
 * One layer of the `Edit` class, not a collaborator. `Edit`
 * extends the top of this chain, so every member below is part of
 * `Edit` at runtime. See ./edit.ts for the full chain.
 */
export abstract class EditAddRecord extends EditDataSource {
    // Method to add new record after resource edit
    protected addRecordAsChild(droppedRecord: IGanttData, draggedRecord: IGanttData): void {
        const gObj: Gantt = this.parent;
        const recordIndex1: number = this.parent.flatData.indexOf(droppedRecord);
        const childRecords: number = this.parent.editModule.getChildCount(droppedRecord, 0);
        let childRecordsLength: number;
        let spliceIndex: number;
        const parentTask: IGanttData = this.parent.getTaskByUniqueID(draggedRecord.parentItem.uniqueID);
        if (this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed'] && this.dialogModule['indexes'] && this.dialogModule['indexes'].deletedIndexes && this.dialogModule['indexes'].deletedIndexes.length > 0) {
            if (parentTask.ganttProperties.taskName === this.parent.localeObj.getConstant('unassignedTask')) {
                childRecordsLength = this.parent.taskIds.length + 1;
            }
            else {
                for (let j: number = 0; j < this.dialogModule['indexes'].deletedIndexes.length; j++) {
                    if (this.dialogModule['indexes'].deletedIndexes[j as number].data.parentUniqueID === draggedRecord.parentUniqueID && draggedRecord.ganttProperties.taskId === this.dialogModule['indexes'].deletedIndexes[j as number].data.ganttProperties.taskId) {
                        const toIndex: number = this.dialogModule['indexes'].deletedIndexes[j as number].index;
                        if (this.dialogModule['indexes'].deletedIndexes[j as number].position === 'above') {
                            (childRecordsLength = toIndex);
                        }
                        else {
                            (childRecordsLength = toIndex + 1);
                        }
                        for (let i: number = 0; i < droppedRecord.childRecords.length; i++) {
                            if ('T' + droppedRecord.childRecords[i as number].ganttProperties.taskId === this.dialogModule['indexes'].deletedIndexes[j as number].id) {
                                if (this.dialogModule['indexes'].deletedIndexes[j as number].position === 'above') {
                                    spliceIndex = i;
                                }
                                else {
                                    spliceIndex = i + 1;
                                }
                                break;
                            }
                        }
                        break;
                    }
                    else if (this.dialogModule['indexes'].deletedIndexes[j as number].data.parentUniqueID !== draggedRecord.parentUniqueID && draggedRecord.ganttProperties.taskId === this.dialogModule['indexes'].deletedIndexes[j as number].data.ganttProperties.taskId) {
                        const draggedParent: IGanttData = this.parent.getTaskByUniqueID(draggedRecord.parentItem.uniqueID);
                        childRecordsLength = draggedParent.index + draggedParent.childRecords.length + 1;
                        break;
                    }
                }
            }
        }
        else if (this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed'] && parentTask.ganttProperties.taskName === this.parent.localeObj.getConstant('unassignedTask') && this.parent.undoRedoModule['currentAction']['deletedRecordsDetails']) {
            for (let i: number = 0; i < this.parent.undoRedoModule['currentAction']['deletedRecordsDetails'].length; i++) {
                if (this.parent.undoRedoModule['currentAction']['deletedRecordsDetails'][i as number].data.ganttProperties.taskId === draggedRecord.ganttProperties.taskId) {
                    if (parentTask.index) {
                        childRecordsLength = this.parent.undoRedoModule['currentAction']['deletedRecordsDetails'][i as number].data.index;
                        spliceIndex = childRecordsLength - parentTask.index - 1;
                    }
                    else {
                        childRecordsLength = (isNullOrUndefined(childRecords) ||
                            childRecords === 0) ? recordIndex1 + 1 :
                            childRecords + recordIndex1 + 1;
                        spliceIndex = 0;
                    }
                    break;
                }
            }
        }
        else if (!isNullOrUndefined(this.addRowIndex) && this.addRowPosition && droppedRecord.childRecords && this.addRowPosition !== 'Child') {
            const dropChildRecord: IGanttData = droppedRecord.childRecords[this.addRowIndex];
            const position: RowPosition = this.addRowPosition === 'Above' || this.addRowPosition === 'Below' ? this.addRowPosition :
                'Child';
            childRecordsLength = dropChildRecord ? this.addRowIndex + recordIndex1 + 1 :
                childRecords + recordIndex1 + 1;
            childRecordsLength = position === 'Above' ? childRecordsLength : childRecordsLength + 1;
        } else {
            childRecordsLength = (isNullOrUndefined(childRecords) ||
                childRecords === 0) ? recordIndex1 + 1 :
                childRecords + recordIndex1 + 1;
        }
        //this.ganttData.splice(childRecordsLength, 0, this.draggedRecord);
        this.parent.currentViewData.splice(childRecordsLength, 0, draggedRecord);
        this.parent.insertRecord(draggedRecord, childRecordsLength);
        this.parent.ids.splice(childRecordsLength, 0, draggedRecord.ganttProperties.rowUniqueID.toString());
        this.updateTreeGridUniqueID(draggedRecord, 'add');
        const recordId: string = draggedRecord.level === 0 ? 'R' + draggedRecord.ganttProperties.taskId : 'T' + draggedRecord.ganttProperties.taskId;
        this.parent.getTaskIds().splice(childRecordsLength, 0, recordId);
        this.parent['recordIdCache'].clear();
        this.parent.invalidateTaskIdsCache();
        if (!droppedRecord.hasChildRecords) {
            this.parent.setRecordValue('hasChildRecords', true, droppedRecord);
            this.parent.setRecordValue('expanded', true, droppedRecord);
            if (!droppedRecord.childRecords.length) {
                droppedRecord.childRecords = [];
                if (!gObj.taskFields.parentID && isNullOrUndefined(droppedRecord.taskData[this.parent.taskFields.child])) {
                    droppedRecord.taskData[this.parent.taskFields.child] = [];
                }
            }
        }
        if (spliceIndex >= 0) {
            droppedRecord.childRecords.splice(spliceIndex, 0, draggedRecord);
        }
        else {
            droppedRecord.childRecords.splice(droppedRecord.childRecords.length, 0, draggedRecord);
        }
        if (!isNullOrUndefined(draggedRecord) && !this.parent.taskFields.parentID
            && !isNullOrUndefined(droppedRecord.taskData[this.parent.taskFields.child])) {
            droppedRecord.taskData[this.parent.taskFields.child].splice(droppedRecord.childRecords.length, 0, draggedRecord.taskData);
        }

        if (!isNullOrUndefined(draggedRecord.parentItem)) {
            //collection to update the parent records
            this.updateParentRecords.push(droppedRecord);
        }
    }

    protected addRecordAsBottom(cAddedRecord: IGanttData): void {
        const recordIndex1: number = this.parent.flatData.length;
        this.parent.currentViewData.splice(recordIndex1 + 1, 0, cAddedRecord);
        this.parent.insertRecord(cAddedRecord, recordIndex1 + 1);
        this.parent.ids.splice(recordIndex1 + 1, 0, cAddedRecord.ganttProperties.rowUniqueID.toString());
        const taskId: string = cAddedRecord.level === 0 ? 'R' + cAddedRecord.ganttProperties.taskId : 'T' + cAddedRecord.ganttProperties.taskId;
        this.parent.getTaskIds().splice(recordIndex1 + 1, 0, taskId);
        this.parent.invalidateTaskIdsCache();
        this.updateTreeGridUniqueID(cAddedRecord, 'add');
        this.parent['recordIdCache'].clear();
    }

    /**
     * @param {object} obj .
     * @param {RowPosition} rowPosition .
     * @returns {void} .
     * @private
     */
    // eslint-disable-next-line
    protected prepareNewlyAddedData(obj: Object, rowPosition: RowPosition): void {
        const taskModel: TaskFieldsModel = this.parent.taskFields;
        let id: string | number;
        let newTaskIDmd: string | number;
        const ids: string[] = this.parent.ids;
        /*Validate Task Id of data*/
        if (obj[taskModel.id]) {
            if (ids.indexOf(obj[taskModel.id].toString()) !== -1) {
                obj[taskModel.id] = null;
            } else {
                if (typeof(obj[taskModel.id]) === 'string') {
                    newTaskIDmd = obj[taskModel.id];
                } else {
                    newTaskIDmd = parseInt(obj[taskModel.id], 10);
                }
                obj[taskModel.id] = this.resolveCondition(
                    isNullOrUndefined(newTaskIDmd),
                    null,
                    newTaskIDmd
                );
            }
        }
        if (!obj[taskModel.id]) {
            id = this.getNewTaskId();
            obj[taskModel.id] = id;
        }
        if (!this.parent.allowUnscheduledTasks && !obj[taskModel.startDate]) {
            obj[taskModel.startDate] = this.parent.projectStartDate;
        }
        if (!this.parent.allowUnscheduledTasks && taskModel.duration && isNullOrUndefined(obj[taskModel.duration])) {
            if (!obj[taskModel.endDate]) {
                obj[taskModel.duration] = '5';
            }
        }
        if (taskModel.progress) {
            obj[taskModel.progress] = obj[taskModel.progress] ? (this.resolveCondition(
                obj[taskModel.progress] > 100,
                100,
                obj[taskModel.progress]
            )) : 0;
        }
        if (!this.parent.allowUnscheduledTasks && !obj[taskModel.endDate] && taskModel.endDate) {
            if (!obj[taskModel.duration]) {
                const startDate: Date = this.parent.dataOperation.getDateFromFormat(this.parent.projectStartDate);
                if (!isNullOrUndefined(startDate)) {
                    startDate.setDate(startDate.getDate() + 4);
                    obj[taskModel.endDate] = this.parent.getFormatedDate(startDate, this.parent.getDateFormat());
                }
            }
        }
    }

    /**
     * @param {IGanttData} record .
     * @param {RowPosition} rowPosition .
     * @param {IGanttData} parentItem .
     * @returns {void} .
     * @private
     */
    protected backUpAndPushNewlyAddedRecord(
        record: IGanttData, rowPosition: RowPosition, parentItem?: IGanttData): void {
        const flatRecords: IGanttData[] = this.parent.flatData;
        const currentViewData: IGanttData[] = this.parent.currentViewData;
        const ids: string[] = this.parent.ids;
        let currentItemIndex: number;
        let recordIndex: number;
        let updatedCollectionIndex: number;
        let childIndex: number;
        switch (rowPosition) {
        case 'Top':
            flatRecords.splice(0, 0, record);
            currentViewData.splice(0, 0, record);

            ids.splice(0, 0, record.ganttProperties.rowUniqueID.toString()); // need to check NAN
            break;
        case 'Bottom':
            flatRecords.push(record);
            currentViewData.push(record);

            ids.push(record.ganttProperties.rowUniqueID.toString()); // need to check NAN
            if (this.parent.viewType === 'ResourceView') {
                const taskId: string = record.level === 0 ? 'R' + record.ganttProperties.taskId : 'T' + record.ganttProperties.taskId;
                this.parent.getTaskIds().push(taskId);
            }
            break;
        case 'Above':
            /*Record Updates*/
            recordIndex = flatRecords.indexOf(this.addRowSelectedItem);
            updatedCollectionIndex = currentViewData.indexOf(this.addRowSelectedItem);
            this.recordCollectionUpdate(childIndex, recordIndex, updatedCollectionIndex, record, parentItem, rowPosition);
            break;
        case 'Below':
            currentItemIndex = flatRecords.indexOf(this.addRowSelectedItem);
            if (this.addRowSelectedItem.hasChildRecords) {
                const dataChildCount: number = this.getChildCount(this.addRowSelectedItem, 0);
                recordIndex = currentItemIndex + dataChildCount + 1;
                updatedCollectionIndex = currentViewData.indexOf(this.addRowSelectedItem) +
                        this.getVisibleChildRecordCount(this.addRowSelectedItem, 0, currentViewData) + 1;
            } else {
                recordIndex = currentItemIndex + 1;
                updatedCollectionIndex = currentViewData.indexOf(this.addRowSelectedItem) + 1;
            }
            this.recordCollectionUpdate(childIndex + 1, recordIndex, updatedCollectionIndex, record, parentItem, rowPosition);
            break;
        case 'Child':
            currentItemIndex = flatRecords.indexOf(this.addRowSelectedItem);
            if (this.addRowSelectedItem.hasChildRecords) {
                const dataChildCount: number = this.getChildCount(this.addRowSelectedItem, 0);
                recordIndex = currentItemIndex + dataChildCount + 1;
                //Expand Add record's parent item for project view
                if (!this.addRowSelectedItem.expanded && !this.parent.enableMultiTaskbar) {
                    this.parent.expandByID(this.addRowSelectedItem.ganttProperties.rowUniqueID);
                }
                updatedCollectionIndex = currentViewData.indexOf(this.addRowSelectedItem) +
                        this.getVisibleChildRecordCount(this.addRowSelectedItem, 0, currentViewData) + 1;
            } else {
                this.parent.setRecordValue('hasChildRecords', true, this.addRowSelectedItem);
                this.parent.setRecordValue('isMilestone', false, this.addRowSelectedItem.ganttProperties, true);
                this.parent.setRecordValue('expanded', true, this.addRowSelectedItem);
                this.parent.setRecordValue('childRecords', [], this.addRowSelectedItem);
                recordIndex = currentItemIndex + 1;
                updatedCollectionIndex = currentViewData.indexOf(this.addRowSelectedItem) + 1;
                if (this.addRowSelectedItem.ganttProperties.predecessor) {
                    this.updatePredecessorOnIndentOutdent(this.addRowSelectedItem);
                }
                if (!isNullOrUndefined(this.addRowSelectedItem.ganttProperties.segments)) {
                    this.addRowSelectedItem.ganttProperties.segments = null;
                }
            }
            this.recordCollectionUpdate(childIndex + 1, recordIndex, updatedCollectionIndex, record, parentItem, rowPosition);
            break;
        }
        // Map registration fix: the add flow (unlike the load flow's appendGanttRecord/insertRecord)
        // never registered new records in the O(1) lookup maps, so getTaskByUniqueID/getRecordByID
        // could not resolve them. Register here — covers every row position since all fall through
        // the switch. Re-registering on undo/redo re-add is idempotent (same reference overwrite).
        if (this.parent.uniqueIDMap) {
            this.parent.uniqueIDMap.set(record.uniqueID, record);
        }
        if (this.parent.flatRecordMap && record.ganttProperties) {
            this.parent.flatRecordMap.set(String(record.ganttProperties.rowUniqueID), record);
        }
        this.newlyAddedRecordBackup = record;
    }

    /**
     * @param {ITaskAddedEventArgs} args .
     * @returns {void} .
     * @private
     */
    protected addSuccess(args: ITaskAddedEventArgs): void {
        // let addedRecords: IGanttData = args.addedRecord;
        // let eventArgs: IActionBeginEventArgs = {};
        this.parent['regenerateCycles'] = true;
        this.parent.updatedConnectorLineCollection = [];
        this.parent.connectorLineIds = [];
        this.parent.predecessorModule.createConnectorLinesCollection(this.parent.flatData);
        this.parent.treeGrid.parentData = [];
        this.parent.addDeleteRecord = true;
        this.parent.treeGrid['isAddedFromGantt'] = true;
        this.isAdded = true;
        if (this.parent.treeGrid.editModule) {
            this.parent.treeGrid.editModule['isOnBatch'] = false;
        }
        // this.parent.treeGrid.refresh();
        if (this.parent.enableImmutableMode) {
            this.parent.modifiedRecords = args.modifiedRecords;
            this.parent.modifiedRecords.push(args.data as IGanttData);
            this.refreshRecordInImmutableMode();
        }
    }
}
