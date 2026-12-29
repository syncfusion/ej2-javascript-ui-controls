import { Gantt } from '../../base/gantt';
import { IActionBeginEventArgs, IGanttData, ITaskData, ITaskDeletedEventArgs, RowDropEventArgs } from '../../base/interface';
import { getTaskData, isAggregateRow } from '../../base/utils';
import { extend, getValue, isNullOrUndefined, setValue } from '@syncfusion/ej2-base';
import { ITreeData } from '@syncfusion/ej2-treegrid';
import { EditRecordRefresh } from './edit-record-refresh';

/**
 * Delete completion, row re-arrangement and resource fix-up. Depth 4.
 *
 * One layer of the `Edit` class, not a collaborator. `Edit`
 * extends the top of this chain, so every member below is part of
 * `Edit` at runtime. See ./edit.ts for the full chain.
 */
export abstract class EditDeleteRows extends EditRecordRefresh {
    protected deleteSuccess(args: ITaskDeletedEventArgs): void {
        const flatData: IGanttData[] = this.parent.flatData;
        const currentData: IGanttData[] = this.parent.currentViewData;
        const deletedRecords: IGanttData[] = [];
        for (let i: number = 0; i < args.deletedRecordCollection.length; i++) {
            if (isAggregateRow(args.deletedRecordCollection[i as number])) {
                continue;
            }
            if (this.parent.viewType === 'ProjectView') {
                const record: IGanttData = this.parent.getRecordByID(args.deletedRecordCollection[i as number].ganttProperties.taskId);
                if (!isNullOrUndefined(record)) {
                    deletedRecords.push(record);
                }
            }
            else {
                let id: string;
                const hasChildRecords: boolean = args.deletedRecordCollection[i as number].hasChildRecords;
                const isUnassignedTask: boolean = args.deletedRecordCollection[i as number].ganttProperties.taskName === this.parent.localeObj.getConstant('unassignedTask');
                const isCollapsed: boolean = !args.deletedRecordCollection[i as number].expanded;
                if (hasChildRecords && isUnassignedTask && isCollapsed) {
                    this.parent['hideLoadingIndicator']();
                    this.deletedTaskDetails = [];
                    this.parent.initiateEditAction(false);
                    return;
                }
                if (args.deletedRecordCollection[i as number].hasChildRecords) {
                    id = 'R' + args.deletedRecordCollection[i as number].ganttProperties.taskId;
                }
                else {
                    id = 'T' + args.deletedRecordCollection[i as number].ganttProperties.taskId;
                }
                deletedRecords.push(this.parent.getTaskByUniqueID(args.deletedRecordCollection[i as number].uniqueID));
            }
        }
        const deleteRecordIDs: string[] = [];
        if (deletedRecords.length > 0) {
            this.parent['regenerateCycles'] = true;
            let recordIndex : number;
            let record : IGanttData;
            if (this.parent.enableVirtualization) {
                recordIndex = this.parent.flatData.indexOf(deletedRecords[deletedRecords.length - 1]);
                this.parent.staticSelectedRowIndex = this.parent.selectedRowIndex = recordIndex;
                record = this.parent.flatData[this.parent.selectedRowIndex + 1];
                // perform toolbar CollapseAll later delete action issue handle
                if (!this.parent.isCollapseAll) {
                    // Random parent record delete action, maintaining proper record selection
                    this.parent.staticSelectedRowIndex = (recordIndex - (deletedRecords.length - 1));
                }
            }
            else {
                recordIndex = this.parent.currentViewData.indexOf(deletedRecords[deletedRecords.length - 1]);
                this.parent.staticSelectedRowIndex = this.parent.selectedRowIndex = recordIndex;
                record = this.parent.currentViewData[this.parent.selectedRowIndex + 1];
            }
            if (!isNullOrUndefined(record)) {
                this.parent.currentSelection = record;
            }
            else {
                const prevRecordIndex: number = this.parent.selectedRowIndex - 1;
                if (prevRecordIndex >= 0) {
                    this.parent.currentSelection = this.parent.enableVirtualization ?
                        this.parent.flatData[prevRecordIndex as number] : this.parent.currentViewData[prevRecordIndex as number];
                }
            }
        }
        this.deletedRecord = deletedRecords;
        for (let i: number = 0; i < deletedRecords.length; i++) {
            const deleteRecord: IGanttData = deletedRecords[i as number];
            let currentIndex: number;
            let flatIndex: number;
            let updateParentIndex: number;
            if (this.parent.viewType === 'ResourceView') {
                if (deleteRecord.hasChildRecords) {
                    currentIndex = this.parent.taskIds.indexOf('R' + deleteRecord.ganttProperties.taskId.toString());
                    flatIndex = this.parent.taskIds.indexOf('R' + deleteRecord.ganttProperties.taskId.toString());
                }
                else {
                    currentIndex = this.parent.taskIds.indexOf('T' + deleteRecord.ganttProperties.taskId.toString());
                    flatIndex = this.parent.taskIds.indexOf('T' + deleteRecord.ganttProperties.taskId.toString());
                }
            }
            else {
                currentIndex = currentData.indexOf(deleteRecord);
                flatIndex = flatData.indexOf(deleteRecord);
                if (this.parent.editModule && this.parent.editModule['updateParentRecords'] && this.parent.editModule['updateParentRecords'].length > 0) {
                    updateParentIndex = this.parent.editModule['updateParentRecords'].indexOf(deleteRecord);
                }
            }
            const treeGridParentIndex: number = this.parent.treeGrid.parentData.indexOf(deleteRecord);
            const tempData: ITaskData[] = getValue('dataOperation.dataArray', this.parent);
            const dataIndex: number = tempData.indexOf(deleteRecord.taskData);
            let childIndex: number;
            if (currentIndex !== -1) {
                currentData.splice(currentIndex, 1);
            }
            if (flatIndex !== -1) {
                this.parent.removeRecords(flatIndex);
            }
            if (dataIndex !== -1) {
                tempData.splice(dataIndex, 1);
            }
            if (typeof updateParentIndex === 'number' && updateParentIndex !== -1) {
                this.parent.editModule['updateParentRecords'].splice(updateParentIndex, 1);
            }
            if (!isNullOrUndefined(deleteRecord)) {
                deleteRecordIDs.push(deleteRecord.ganttProperties.taskId.toString());
                if (flatIndex !== -1) {
                    this.parent.ids.splice(flatIndex, 1);
                    this.parent['recordIdCache'].clear();
                    this.parent.invalidateTaskIdsCache();
                    if (this.parent.viewType === 'ResourceView') {
                        this.parent.getTaskIds().splice(flatIndex, 1);
                        if (!deleteRecord.hasChildRecords) {
                            deleteRecord.ganttProperties.resourceInfo = null;
                            delete deleteRecord.ganttProperties.resourceNames;
                            deleteRecord[this.parent.taskFields.resourceInfo] = null;
                            deleteRecord.ganttProperties.sharedTaskUniqueIds = [];
                            delete deleteRecord.taskData[this.parent.taskFields.resourceInfo];
                        }
                    }
                }
                if (deleteRecord.level === 0 && treeGridParentIndex !== -1) {
                    this.parent.treeGrid.parentData.splice(treeGridParentIndex, 1);
                }
                if (deleteRecord.parentItem) {
                    const parentItem: IGanttData = this.parent.getParentTask(deleteRecord.parentItem);
                    if (parentItem) {
                        const childRecords: IGanttData[] = parentItem.childRecords;
                        childIndex = childRecords.indexOf(deleteRecord);
                        if (childIndex !== -1) { childRecords.splice(childIndex, 1); }
                        if (!childRecords.length) {
                            this.parent.setRecordValue('hasChildRecords', false, parentItem);
                        }
                    }
                }
                this.updateTreeGridUniqueID(deleteRecord, 'delete');
            }
        }
        if (deleteRecordIDs.length > 0) {
            this.removeFromDataSource(deleteRecordIDs);
        }
        this.updateRowIndex();
        const eventArgs: IActionBeginEventArgs = {};
        this.parent.updatedConnectorLineCollection = [];
        this.parent.connectorLineIds = [];
        this.parent.predecessorModule.createConnectorLinesCollection(this.parent.flatData);
        this.parent.treeGrid.parentData = [];
        this.isAdded = false;
        if (this.parent.treeGrid.editModule) {
            this.parent.treeGrid.editModule['isOnBatch'] = false;
        }
        this.parent.treeGrid.refresh();
        if (this.parent.enableImmutableMode) {
            this.refreshRecordInImmutableMode();
        }
        // Trigger actioncomplete event for delete action
        eventArgs.requestType = 'delete';
        eventArgs.data = args.deletedRecordCollection;
        eventArgs.modifiedRecords = args.updatedRecordCollection;
        eventArgs.modifiedTaskData = getTaskData(args.updatedRecordCollection, null, null, this.parent);
        setValue('action', args.action, eventArgs);
        this.parent.isOnDelete = false;
        if (this.parent.viewType === 'ResourceView' && (!this.parent.undoRedoModule || (this.parent.undoRedoModule && (!this.parent.undoRedoModule['isUndoRedoPerformed'] || (this.parent.undoRedoModule['isUndoRedoPerformed'] && this.parent.undoRedoModule['currentAction']['action'] === 'Delete'))))) {
            const updateUnAssignedResources: IGanttData[] = eventArgs.data.filter((data: IGanttData) => {
                return !data.hasChildRecords;
            });
            for (let i: number = 0; i < updateUnAssignedResources.length; i++) {
                let unassignedTask: IGanttData = this.parent.flatData.filter((data: IGanttData) => {
                    return data.ganttProperties.taskName === this.parent.localeObj.getConstant('unassignedTask');
                })[0];
                let isDuplicate: IGanttData[] = [];
                if (unassignedTask) {
                    isDuplicate = unassignedTask.childRecords.filter((data: IGanttData) => {
                        return !isAggregateRow(data) &&
                        data.ganttProperties.taskId === updateUnAssignedResources[i as number].ganttProperties.taskId;
                    });
                }
                const parentTask: IGanttData = this.parent.getParentTask(updateUnAssignedResources[i as number].parentItem);
                if (parentTask && parentTask.ganttProperties.taskName !==
                    this.parent.localeObj.getConstant('unassignedTask') && isDuplicate.length === 0) {
                    this.checkWithUnassignedTask(updateUnAssignedResources[i as number]);
                }
                else if (!parentTask && (!isDuplicate || isDuplicate.length === 0)) {
                    this.checkWithUnassignedTask(updateUnAssignedResources[i as number]);
                }
                unassignedTask = this.parent.flatData.filter((data: IGanttData) => {
                    return data.ganttProperties.taskName === this.parent.localeObj.getConstant('unassignedTask');
                })[0];
                const parentItem: IGanttData[] = this.parent.currentViewData.filter((data: IGanttData) => {
                    if (!isAggregateRow(data) && data.ganttProperties.taskId ===
                        updateUnAssignedResources[i as number].ganttProperties.taskId &&
                        (!data.hasChildRecords && data.parentItem)
                        && unassignedTask.uniqueID === data.parentItem.uniqueID) {
                        return data;
                    }
                    else {
                        return null;
                    }
                });
                if (parentItem[0]) {
                    this.parent.dataOperation.updateParentItems(parentItem[0]);
                }
            }
        }
        this.parent.trigger('actionComplete', eventArgs);
        this.deletedTaskDetails = [];
        this.parent.initiateEditAction(false);
        this.parent['hideLoadingIndicator']();
        this.parent.hideSpinner();
    }

    protected reArrangeRows(args: RowDropEventArgs, isByMethod?: boolean): void {
        this.dropPosition = args.dropPosition;
        this.parent['oldRecords'] = [];
        this.parent['oldRecords'] = extend([], [], args.data, true) as IGanttData[];
        if (args.dropPosition !== 'Invalid' && this.parent.editModule) {
            const obj: Gantt = this.parent; let draggedRec: IGanttData;
            this.droppedRecord = obj.updatedRecords[args.dropIndex];
            if (isAggregateRow(this.droppedRecord)) {
                // Aggregate rows are not task records; indent/outdent on them is not valid.
                return;
            }
            const action: string = args.dropPosition === 'middleSegment' ? 'Indent' : 'Outdent';
            if (this.parent.undoRedoModule && !this.parent.undoRedoModule['isUndoRedoPerformed'] && this.parent['isUndoRedoItemPresent'](action)) {
                const record: Object = {};
                record['action'] = action;
                record['modifiedRecord'] = [];
                record['selectedRowIndexes'] = extend([], [], this.parent.selectionModule.selectedRowIndexes, true);
                this.parent.undoRedoModule['findPosition'](extend([], [], [args.data as IGanttData], true)[0], record, 'modifiedRecord');
                record['droppedRecord'] = extend([], [], this.droppedRecord, true);
                if (this.parent.undoRedoModule['redoEnabled']) {
                    this.parent.undoRedoModule['redoEnabled'] = false;
                    this.parent.undoRedoModule['getUndoCollection'] = [];
                    this.parent.undoRedoModule['getRedoCollection'] = [];
                    if (this.parent.toolbarModule) {
                        this.parent.toolbarModule.enableItems([this.parent.controlId + '_redo'], false);
                    }
                    this.parent.undoRedoModule['getUndoCollection'][0] = [];
                }
                this.parent.undoRedoModule['createUndoCollection']();
                (this.parent.undoRedoModule['getUndoCollection'][this.parent.undoRedoModule['getUndoCollection'].length - 1] as object) = record;
            }
            let dragRecords: IGanttData[] = [];
            const droppedRec: IGanttData = this.droppedRecord;
            if (!args.data[0]) {
                dragRecords.push(args.data as IGanttData);
            } else {
                dragRecords = args.data;
            }
            let c: number = 0;
            const dLength: number = dragRecords.length;
            for (let i: number = 0; i < dLength; i++) {
                this.parent.isOnEdit = true;
                draggedRec = dragRecords[i as number];
                this.draggedRecord = draggedRec;
                if (this.dropPosition !== 'Invalid') {
                    if (isByMethod) {
                        this.deleteDragRow();
                    }
                    const recordIndex1: number = this.treeGridData.indexOf(droppedRec);
                    this.parent.editModule.updateResourceRelatedFields(droppedRec, '');
                    if (this.dropPosition === 'bottomSegment' && recordIndex1 !== -1) {
                        if (!droppedRec.hasChildRecords) {
                            if (this.parent.taskFields.parentID && (this.ganttData as IGanttData[]).length > 0) {
                                (this.ganttData as IGanttData[]).splice(recordIndex1 + 1, 0, this.draggedRecord.taskData);
                            }
                            this.parent.insertRecord(this.draggedRecord, recordIndex1 + 1);
                            this.parent.ids.splice(recordIndex1 + 1, 0, this.draggedRecord.ganttProperties.rowUniqueID.toString());
                        } else {
                            c = this.parent.editModule.getChildCount(droppedRec, 0);
                            if (this.parent.taskFields.parentID && (this.ganttData as IGanttData[]).length > 0) {
                                (this.ganttData as IGanttData[]).splice(recordIndex1 + c + 1, 0, this.draggedRecord.taskData);
                            }
                            this.parent.insertRecord(this.draggedRecord, recordIndex1 + c + 1);
                            this.parent.ids.splice(recordIndex1 + c + 1, 0, this.draggedRecord.ganttProperties.rowUniqueID.toString());
                            const idIndex: number = this.parent.ids.indexOf(this.draggedRecord[this.parent.taskFields.id].toString());
                            if (idIndex !== recordIndex1 + c + 1) {
                                this.parent.ids.splice(idIndex, 1);
                                this.parent.ids.splice(recordIndex1 + c + 1, 0, this.draggedRecord[this.parent.taskFields.id].toString());
                            }
                        }
                        this.parent.setRecordValue('parentItem', this.treeGridData[recordIndex1 as number].parentItem, draggedRec);
                        this.parent.setRecordValue('parentUniqueID', this.treeGridData[recordIndex1 as number].parentUniqueID, draggedRec);
                        this.parent.setRecordValue('level', this.treeGridData[recordIndex1 as number].level, draggedRec);
                        if (draggedRec.hasChildRecords) {
                            const level: number = 1;
                            this.updateChildRecordLevel(draggedRec, level);
                            this.updateChildRecord(draggedRec, recordIndex1 + c + 1);
                        }
                        if (droppedRec.parentItem) {
                            const record: IGanttData[] = this.parent.getParentTask(droppedRec.parentItem).childRecords;
                            const childRecords: IGanttData[] = record;
                            const droppedRecordIndex: number = childRecords.indexOf(droppedRec) + 1;
                            childRecords.splice(droppedRecordIndex, 0, draggedRec);
                        }
                    }
                    if (this.dropPosition === 'middleSegment') {
                        this.dropMiddle(recordIndex1);
                    }
                    if (!isNullOrUndefined(draggedRec.parentItem && this.updateParentRecords.indexOf(draggedRec.parentItem) !== -1)) {
                        this.updateParentRecords.push(this.parent.getTaskByUniqueID(draggedRec.parentItem.uniqueID));
                    }
                }
                if (isNullOrUndefined(draggedRec.parentItem)) {
                    const parentRecords: ITreeData[] = this.parent.treeGrid.parentData;
                    const newParentIndex: number = parentRecords.indexOf(this.droppedRecord);
                    if (this.dropPosition === 'bottomSegment') {
                        parentRecords.splice(newParentIndex + 1, 0, draggedRec);
                    }
                }
                this.refreshDataSource();
            }
            if (this.dropPosition === 'middleSegment') {
                if ( !isNullOrUndefined(droppedRec.ganttProperties.predecessor)) {
                    const len: number = droppedRec.ganttProperties.predecessor.length;
                    for (let count: number = len - 1; count >= 0 ; count--) {
                        if (!isNullOrUndefined(droppedRec.ganttProperties.predecessor)) {
                            const fromRecord: IGanttData = this.parent.getRecordByID(
                                droppedRec.ganttProperties.predecessor[count as number].from);
                            const toRecord: IGanttData = this.parent.getRecordByID(
                                droppedRec.ganttProperties.predecessor[count as number].to);
                            const validPredecessor: boolean = this.parent.predecessorModule.validateParentPredecessor(
                                fromRecord, toRecord);
                            if (droppedRec.ganttProperties.predecessor && (!validPredecessor || !this.parent.allowParentDependency)) {
                                this.parent.editModule.removePredecessorOnDelete(droppedRec);
                                droppedRec.ganttProperties.predecessor.splice(count, 1);
                                if (droppedRec.ganttProperties.predecessor.length === 0) {
                                    droppedRec.ganttProperties.predecessorsName = null;
                                    droppedRec[this.parent.taskFields.dependency] = null;
                                    droppedRec.taskData[this.parent.taskFields.dependency] = null;
                                }
                            }
                        }
                    }
                }
                if (droppedRec.ganttProperties.isMilestone) {
                    this.parent.setRecordValue('isMilestone', false, droppedRec.ganttProperties, true);
                    if (!isNullOrUndefined(droppedRec.taskData[this.parent.taskFields.milestone])) {
                        if (droppedRec.taskData[this.parent.taskFields.milestone] === true) {
                            droppedRec.taskData[this.parent.taskFields.milestone] = false;
                        }
                    }
                }
            }
            for (let k: number = 0; k < this.updateParentRecords.length; k++) {
                this.parent.dataOperation.updateParentItems(this.updateParentRecords[k as number]);
            }
            this.parent.editedRecords.forEach((record: IGanttData) => {
                this.isFirstCall = true;
                this.parent.predecessorModule.validatePredecessor(record, [], '');
            });
            for (let k: number = 0; k < this.updateParentRecords.length; k++) {
                this.parent.dataOperation.updateParentItems(this.updateParentRecords[k as number]);
            }
            if (this.parent.inactiveTaskModule) {
                // Hierarchy restructure (indent/outdent/drag-drop): re-derive the inactive
                // state of the affected parents from their children. A parent is inactive
                // only when every child under it is inactive; any active child reactivates it.
                const rederiveParents: IGanttData[] = [];
                if (droppedRec && rederiveParents.indexOf(droppedRec) === -1) {
                    rederiveParents.push(droppedRec);
                }
                for (let k: number = 0; k < this.updateParentRecords.length; k++) {
                    if (rederiveParents.indexOf(this.updateParentRecords[k as number]) === -1) {
                        rederiveParents.push(this.updateParentRecords[k as number]);
                    }
                }
                for (let k: number = 0; k < rederiveParents.length; k++) {
                    this.parent.inactiveTaskModule.deriveParentInactiveState(rederiveParents[k as number], []);
                }
            }
            this.updateParentRecords = [];
            this.parent.isOnEdit = false;
        }
        this.canReset = true;
        this.refreshRecord(args);
    }

    protected updateResoures(prevResource: Object[], currentResource: Object[], updateRecord: IGanttData): void {
        const flatRecords: IGanttData[] = this.parent.flatData;
        const currentLength: number = currentResource ? currentResource.length : 0;
        const previousLength: number = this.getValueOrFallback(prevResource, 'length', 0) as number;
        if (currentLength === 0 && previousLength === 0) {
            return;
        }
        for (let index: number = 0; index < currentLength; index++) {
            const recordIndex: number[] = [];
            let resourceID: string | number = parseInt(currentResource[index as number][this.parent.resourceFields.id], 10).toString();
            if (resourceID === 'NaN') {
                resourceID = currentResource[index as number][this.parent.resourceFields.id];
            }
            if (!isNullOrUndefined(prevResource)) {
                for (let i: number = 0; i < prevResource.length; i++) {
                    let prevResourceID: string | number = parseInt(prevResource[i as number][this.parent.resourceFields.id], 10).toString();
                    if (prevResourceID === 'NaN') {
                        prevResourceID = prevResource[i as number][this.parent.resourceFields.id];
                    }
                    if (prevResourceID === resourceID) {
                        recordIndex.push(i);
                        break;
                    }
                }
            }
            if (recordIndex.length === 0) {
                const parentRecord: IGanttData = flatRecords[this.parent.getTaskIds().indexOf('R' + resourceID)];
                if (parentRecord) {
                    this.addNewRecord(updateRecord, parentRecord);
                }
            } else {
                let record1: number | string = parseInt(recordIndex[0].toString(), 10);
                if (record1.toString() === 'NaN') {
                    record1 = recordIndex[0].toString();
                }
                prevResource.splice(record1 as number, 1);
            }
        }
        const prevLength: number = this.getValueOrFallback(prevResource, 'length', 0) as number;
        for (let index: number = 0; index < prevLength; index++) {
            const taskID: string = updateRecord.ganttProperties.taskId;
            const resourceID: string = prevResource[index as number][this.parent.resourceFields.id];
            const record: IGanttData = flatRecords[this.parent.getTaskIds().indexOf('R' + resourceID)];
            if (!isNullOrUndefined(record)) {
                for (let j: number = 0; j < record.childRecords.length; j++) {
                    if (isAggregateRow(record.childRecords[j as number] as IGanttData)) {
                        // Aggregate rows do not have ganttProperties and should be skipped from scheduling calculations.
                        continue;
                    }
                    if (record.childRecords[j as number].ganttProperties.taskId === taskID) {
                        this.removeChildRecord(record.childRecords[j as number]);
                    }
                }
            }
        }
        if (currentLength > 0) {
            const parentTask: IGanttData = this.parent.getParentTask(updateRecord.parentItem);
            if (parentTask) {
                if (parentTask.ganttProperties.taskName === this.parent.localeObj.getConstant('unassignedTask')) {
                    this.removeChildRecord(updateRecord);
                }
            }
        }
        //Assign resource to unassigned task
        if (currentLength === 0) {
            this.checkWithUnassignedTask(updateRecord);
        }
        if (this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed'] && this.parent.flatData[this.parent.flatData.length - 1].ganttProperties.taskName === this.parent.localeObj.getConstant('unassignedTask')
        && !this.isFlatDataHaveUnAsignedTask) {
            this.parent.removeRecords(this.parent.flatData.length - 1);
            this.parent.currentViewData.splice(this.parent.currentViewData.length - 1, 1);
            this.parent.taskIds.splice(this.parent.flatData.length - 1, 1);
            this.parent.ids.splice(this.parent.flatData.length - 1, 1);
        }
        this.isFlatDataHaveUnAsignedTask = false;
    }
}
