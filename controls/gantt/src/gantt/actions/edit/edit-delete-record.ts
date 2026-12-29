import { Gantt } from '../../base/gantt';
import { IGanttData, IPredecessor } from '../../base/interface';
import { extend, getValue, isNullOrUndefined } from '@syncfusion/ej2-base';
import { DataManager } from '@syncfusion/ej2-data';
import { EditAddRecord } from './edit-add-record';

/**
 * Delete-record building blocks, including predecessor cleanup. Depth 1.
 *
 * One layer of the `Edit` class, not a collaborator. `Edit`
 * extends the top of this chain, so every member below is part of
 * `Edit` at runtime. See ./edit.ts for the full chain.
 */
export abstract class EditDeleteRecord extends EditAddRecord {
    protected removeChildRecord(record: IGanttData): void {
        const gObj: Gantt = this.parent;
        let data: IGanttData[] = [];
        if (this.parent.dataSource instanceof DataManager && this.parent.dataSource.dataSource.json.length > 0) {
            data = this.parent.dataSource.dataSource.json;
        } else {
            data = this.parent.currentViewData;
        }
        const dataSource: Object = this.parent.dataSource;
        const deletedRow: IGanttData = record;
        const flatParentData: IGanttData = this.parent.getParentTask(deletedRow.parentItem);
        if (deletedRow) {
            if (deletedRow.parentItem) {
                const deleteChildRecords: IGanttData[] = this.getValueOrFallback(flatParentData, 'childRecords', []) as IGanttData[];
                let childIndex: number = 0;
                if (deleteChildRecords && deleteChildRecords.length > 0) {
                    if (deleteChildRecords.length === 1) {
                        //For updating the parent record which has no child reords.
                        this.parent.isOnDelete = true;
                        deleteChildRecords[0].isDelete = true;
                        this.parent.dataOperation.updateParentItems(flatParentData);
                        this.parent.isOnDelete = false;
                        deleteChildRecords[0].isDelete = false;
                    }
                    childIndex = deleteChildRecords.indexOf(deletedRow);
                    flatParentData.childRecords.splice(childIndex, 1);
                    // collection for updating parent record
                    this.updateParentRecords.push(flatParentData);
                }
            }
            if (deletedRow.ganttProperties.sharedTaskUniqueIds.length) {
                const uniqueIDIndex: number =
                    deletedRow.ganttProperties.sharedTaskUniqueIds.indexOf(deletedRow.ganttProperties.rowUniqueID);
                deletedRow.ganttProperties.sharedTaskUniqueIds.splice(uniqueIDIndex, 1);
            }
            this.updateTreeGridUniqueID(deletedRow, 'delete');
            //method to delete the record from datasource collection
            if (!this.parent.taskFields.parentID) {
                const deleteRecordIDs: string[] = [];
                deleteRecordIDs.push(deletedRow.ganttProperties.rowUniqueID.toString());
                if (this.parent.viewType === 'ProjectView') {
                    this.parent.editModule.removeFromDataSource(deleteRecordIDs);
                }
            }
            const flatRecordIndex: number = this.parent.flatData.indexOf(deletedRow);
            if (gObj.taskFields.parentID) {
                let idx: number;
                const ganttData: IGanttData[] = this.parent.currentViewData;
                for (let i: number = 0; i < ganttData.length; i++) {
                    if (ganttData[i as number].ganttProperties.rowUniqueID === deletedRow.ganttProperties.rowUniqueID) {
                        idx = i;
                    }
                }
                if (idx !== -1) {
                    if ((dataSource as IGanttData[]).length > 0) {
                        (dataSource as IGanttData[]).splice(idx, 1);
                    }
                    data.splice(idx, 1);
                    this.parent.removeRecords(flatRecordIndex);
                    this.parent.ids.splice(flatRecordIndex, 1);
                    this.parent.getTaskIds().splice(flatRecordIndex, 1);
                    this.parent['recordIdCache'].clear();
                    this.parent.invalidateTaskIdsCache();
                }
            }
            const recordIndex: number = data.indexOf(deletedRow);
            if (!gObj.taskFields.parentID) {
                const deletedRecordCount: number = this.parent.editModule.getChildCount(deletedRow, 0);
                data.splice(recordIndex, deletedRecordCount + 1);
                this.parent.removeRecords(flatRecordIndex, deletedRecordCount + 1);
                this.parent.ids.splice(flatRecordIndex, deletedRecordCount + 1);
                this.parent.getTaskIds().splice(flatRecordIndex, deletedRecordCount + 1);
                this.parent['recordIdCache'].clear();
                this.parent.invalidateTaskIdsCache();
            }
            if (deletedRow.parentItem && flatParentData && flatParentData.childRecords && !flatParentData.childRecords.length) {
                this.parent.setRecordValue('expanded', false, flatParentData);
                this.parent.setRecordValue('hasChildRecords', false, flatParentData);
            }
        }
    }

    protected removeRecords(record: IGanttData): void {
        const obj: Gantt = this.parent;
        let dataSource: Object;
        if (this.parent.dataSource instanceof DataManager) {
            dataSource = getValue('dataOperation.dataArray', this.parent);
        } else {
            dataSource = this.parent.dataSource;
        }
        const delRow: IGanttData = record;
        if (delRow) {
            const flatParent: IGanttData = this.parent.getParentTask(delRow.parentItem);
            if (delRow.parentItem) {
                const childRecords: IGanttData[] = this.getValueOrFallback(flatParent, 'childRecords', []) as IGanttData[];
                let childIndex: number = -1;
                if (childRecords && childRecords.length > 0) {
                    childIndex = childRecords.indexOf(delRow);
                    if (childIndex >= 0) {
                        flatParent.childRecords.splice(childIndex, 1);
                        if (childRecords.length === 1 &&
                            childRecords.some((record: IGanttData) => record.isSummaryRow)) {
                            flatParent.childRecords = [];
                        }
                        if (!this.parent.taskFields.parentID) {
                            flatParent.taskData[this.parent.taskFields.child].splice(childIndex, 1);
                        }
                        this.updateParentRecords.push(flatParent);
                    }
                }
            }
            if (obj.taskFields.parentID) {
                if (delRow.hasChildRecords && delRow.childRecords.length > 0) {
                    this.removeChildItem(delRow);
                }
                let indx: number = -1;
                const ganttData: IGanttData[] = this.resolveCondition<IGanttData[]>(
                    (dataSource as IGanttData[]).length > 0,
                    dataSource as IGanttData[],
                    this.parent.currentViewData
                );
                for (let i: number = 0; i < ganttData.length; i++) {
                    if (ganttData[i as number][this.parent.taskFields.id] === delRow.taskData[this.parent.taskFields.id]) {
                        indx = i;
                    }
                }
                if (indx >= 0) {
                    if ((dataSource as IGanttData[]).length > 0) {
                        (dataSource as IGanttData[]).splice(indx, 1);
                    }
                    const gridIndx: number = this.parent.flatData.indexOf(delRow);
                    if (gridIndx >= 0) {
                        this.parent.removeRecords(gridIndx);
                        this.parent.ids.splice(gridIndx, 1);
                    }
                    if (this.parent.treeGrid.parentData.indexOf(delRow) !== -1) {
                        this.parent.treeGrid.parentData.splice(this.parent.treeGrid.parentData.indexOf(delRow), 1);
                    }
                }
            }
            const recordIdx: number = this.parent.flatData.indexOf(delRow);
            if (!obj.taskFields.parentID) {
                const deletedRecordCount: number = this.getChildCount(delRow, 0);
                if (recordIdx >= 0) {
                    this.parent.removeRecords(recordIdx, deletedRecordCount + 1);
                    this.parent.ids.splice(recordIdx, deletedRecordCount + 1);
                }
                const parentIndex: number = (this.ganttData as IGanttData[]).indexOf(delRow.taskData);
                if (parentIndex !== -1) {
                    (this.ganttData as IGanttData[]).splice(parentIndex, 1);
                    this.parent.treeGrid.parentData.splice(parentIndex, 1);
                }
            }
            if (delRow.parentItem && flatParent && flatParent.childRecords && !flatParent.childRecords.length) {
                this.parent.setRecordValue('expanded', false, flatParent);
                this.parent.setRecordValue('hasChildRecords', false, flatParent);
            }
        }
    }

    public removePredecessorOnDelete(record: IGanttData): void {
        const predecessors: IPredecessor[] = record.ganttProperties.predecessor;
        for (let i: number = 0; i < predecessors.length; i++) {
            const predecessor: IPredecessor = predecessors[i as number];
            const recordId: string = this.resolveCondition<string>(
                this.parent.viewType === 'ResourceView',
                record.ganttProperties.taskId,
                record.ganttProperties.rowUniqueID
            );
            const isMiddleDrop: boolean = (this.parent.rowDragAndDropModule && this.parent.rowDragAndDropModule['dropPosition'] === 'middleSegment') ||
                (this.dropPosition && this.dropPosition === 'middleSegment');
            const isChildToMatch: boolean = record.hasChildRecords && record.childRecords.some((child: IGanttData) => {
                return !child.isSummaryRow && predecessor.to.toString() === child[this.parent.taskFields.id].toString();
            });
            const isChildFromMatch: boolean = record.hasChildRecords && record.childRecords.some((child: IGanttData) => {
                return !child.isSummaryRow && predecessor.from.toString() === child[this.parent.taskFields.id].toString();
            });
            if (predecessor.from.toString() === recordId.toString() &&
            ((isChildToMatch && isMiddleDrop) || this.parent.isOnDelete)) {
                const toRecord: IGanttData = this.parent.connectorLineModule.getRecordByID(predecessor.to.toString());
                if (!isNullOrUndefined(toRecord)) {
                    const toRecordPredcessor: IPredecessor[] = extend([], [], toRecord.ganttProperties.predecessor, true) as IPredecessor[];
                    let index: number;
                    for (let t: number = 0; t < toRecordPredcessor.length; t++) {
                        const toId: string = this.resolveCondition<string>(
                            this.parent.viewType === 'ResourceView',
                            toRecord.ganttProperties.taskId,
                            toRecord.ganttProperties.rowUniqueID
                        );
                        if (toRecordPredcessor[t as number].to.toString() === toId.toString()
                            && toRecordPredcessor[t as number].from.toString() === recordId.toString()) {
                            index = t;
                            break;
                        }
                    }
                    toRecordPredcessor.splice(index, 1);
                    this.updatePredecessorValues(toRecord, toRecordPredcessor);
                }
            } else if (predecessor.to.toString() === recordId.toString() &&
            ((isChildFromMatch && isMiddleDrop) || this.parent.isOnDelete)) {
                const fromRecord: IGanttData = this.parent.connectorLineModule.getRecordByID(predecessor.from.toString());
                if (!isNullOrUndefined(fromRecord)) {
                    const fromRecordPredcessor: IPredecessor[] = extend(
                        [], [], fromRecord.ganttProperties.predecessor, true) as IPredecessor[];
                    let index: number;
                    for (let t: number = 0; t < fromRecordPredcessor.length; t++) {
                        const fromId: string = this.resolveCondition<string>(
                            this.parent.viewType === 'ResourceView',
                            fromRecord.ganttProperties.taskId,
                            fromRecord.ganttProperties.rowUniqueID
                        );
                        if (fromRecordPredcessor[t as number].from.toString() === fromId.toString()
                            && fromRecordPredcessor[t as number].to.toString() === recordId.toString()) {
                            index = t;
                            break;
                        }
                    }
                    if (record.uniqueID === fromRecord.parentUniqueID ||
                        record.parentUniqueID === fromRecord.uniqueID || this.parent.isOnDelete) {
                        fromRecordPredcessor.splice(index, 1);
                        this.updatePredecessorValues(fromRecord, fromRecordPredcessor);
                    }
                }
            }
        }
    }

    public removeFromDataSource(deleteRecordIDs: string[]): void {
        let dataSource: Object[];
        if (this.parent.dataSource instanceof DataManager) {
            dataSource = this.parent.dataSource.dataSource.json;
        } else {
            dataSource = this.parent.dataSource as Object[];
        }
        this.removeData(dataSource, deleteRecordIDs);
        this.isBreakLoop = false;
    }
}
