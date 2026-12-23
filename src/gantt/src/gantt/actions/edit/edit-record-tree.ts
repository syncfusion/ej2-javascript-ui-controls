import { Gantt } from '../../base/gantt';
import { IGanttData, IParent } from '../../base/interface';
import { deleteObject, getValue, isNullOrUndefined, setValue } from '@syncfusion/ej2-base';
import { DataManager } from '@syncfusion/ej2-data';
import { EditTaskFields } from './edit-task-fields';

/**
 * Parent/child relationships, levels and row indices. Depth 0.
 *
 * One layer of the `Edit` class, not a collaborator. `Edit`
 * extends the top of this chain, so every member below is part of
 * `Edit` at runtime. See ./edit.ts for the full chain.
 */
export abstract class EditRecordTree extends EditTaskFields {
    protected removeChildItem(record: IGanttData): void {
        let currentRec: IGanttData;
        for (let i: number = 0; i < record.childRecords.length; i++) {
            currentRec = record.childRecords[i as number];
            let data: Object;
            if (this.parent.dataSource instanceof DataManager) {
                data = getValue('dataOperation.dataArray', this.parent);
            } else {
                data = this.parent.dataSource;
            }
            let indx: number = -1;
            for (let j: number = 0; j < (<IGanttData[]>data).length; j++) {
                if (data[j as number][this.parent.taskFields.id] === currentRec.taskData[this.parent.taskFields.id]) {
                    indx = j;
                }
            }
            if (indx >= 0) {
                if ((data as IGanttData[]).length > 0) {
                    (data as IGanttData[]).splice(indx, 1);
                }
                const gridIndx: number = this.parent.flatData.indexOf(currentRec);
                if (gridIndx >= 0) {
                    this.parent.removeRecords(gridIndx);
                    this.parent.ids.splice(gridIndx, 1);
                }
            }
            if (currentRec.hasChildRecords) {
                this.removeChildItem(currentRec);
            }
        }
    }

    /* eslint-disable-next-line */
    protected updateChildRecord(record: IGanttData, count: number, expanded?: boolean): number {
        let currentRec: IGanttData;
        const obj: Gantt = this.parent;
        let length: number = 0;
        if (!record.hasChildRecords) {
            return 0;
        }
        length = record.childRecords.length;
        for (let i: number = 0; i < length; i++) {
            currentRec = record.childRecords[i as number];
            count++;
            this.parent.insertRecord(currentRec, count);
            this.parent.ids.splice(count, 0, currentRec.ganttProperties.rowUniqueID.toString());
            if (obj.taskFields.parentID && (this.ganttData as IGanttData[]).length > 0) {
                (this.ganttData as IGanttData[]).splice(count, 0, currentRec.taskData);
            }
            if (currentRec.hasChildRecords) {
                count = this.updateChildRecord(currentRec, count);
            }
        }
        return count;
    }

    protected updateChildRecordLevel(record: IGanttData, levl: number): number {
        let length: number = 0;
        let currentRec: IGanttData;
        levl++;
        if (!record.hasChildRecords) {
            return 0;
        }
        length = record.childRecords.length;
        for (let j: number = 0; j < length; j++) {
            currentRec = record.childRecords[j as number];
            let parentData: IGanttData;
            if (record.parentItem) {
                const id: string = 'uniqueIDCollection';
                parentData = this.parent.treeGrid[id as string][record.parentItem.uniqueID];
            }
            currentRec.level = record.parentItem ? parentData.level + levl : record.level + 1;
            if (currentRec.hasChildRecords) {
                levl--;
                levl = this.updateChildRecordLevel(currentRec, levl);
            }
        }
        return levl;
    }

    /**
     * @param {IGanttData} data .
     * @param {number} count .
     * @param {IGanttData[]} collection .
     * @returns {number} .
     * @private
     */
    protected getVisibleChildRecordCount(data: IGanttData, count: number, collection: IGanttData[]): number {
        let childRecords: IGanttData[];
        let length: number;
        if (data.hasChildRecords) {
            childRecords = data.childRecords;
            length = childRecords.length;
            for (let i: number = 0; i < length; i++) {
                if (collection.indexOf(childRecords[i as number]) !== -1) {
                    count++;
                }
                if (childRecords[i as number].hasChildRecords) {
                    count = this.getVisibleChildRecordCount(childRecords[i as number], count, collection);
                }
            }
        } else {
            if (collection.indexOf(data) !== -1) {
                count++;
            }
        }
        return count;
    }

    /**
     * @param {IGanttData} record .
     * @param {number} count .
     * @returns {number} .
     * @private
     */
    public getChildCount(record: IGanttData, count: number): number {
        let currentRecord: IGanttData;
        if (!record.hasChildRecords) {
            return 0;
        }
        for (let i: number = 0; i < record.childRecords.length; i++) {
            currentRecord = record.childRecords[i as number];
            if (currentRecord.isSummaryRow) {
                continue;
            }
            count++;
            if (currentRecord.hasChildRecords) {
                count = this.getChildCount(currentRecord, count);
            }
        }
        return count;
    }

    protected updateIndentedChildRecords(indentedRecord: IGanttData): void {
        const createParentItem: IParent = {
            uniqueID: indentedRecord.uniqueID,
            expanded: indentedRecord.expanded,
            level: indentedRecord.level,
            index: indentedRecord.index,
            taskId: indentedRecord.ganttProperties.rowUniqueID
        };
        for (let i: number = 0; i < indentedRecord.childRecords.length; i++) {
            this.parent.setRecordValue('parentItem', createParentItem, indentedRecord.childRecords[i as number]);
            this.parent.setRecordValue('parentUniqueID', indentedRecord.uniqueID, indentedRecord.childRecords[i as number]);
        }
        if (indentedRecord.hasChildRecords) {
            (indentedRecord as IGanttData[]) = indentedRecord.childRecords;
            for (let j: number = 0; j < indentedRecord['length']; j++) {
                this.updateIndentedChildRecords(indentedRecord[j as number]);
            }
        }
    }

    protected updateParentItemOnEditing(): void {
        const childRecord: object[] = getValue('parentRecord', this.parent.predecessorModule);
        for (let i: number = 0; i < childRecord.length; i++) {
            this.parent.dataOperation.updateParentItems(childRecord[i as number]);
        }
        if (this.parent.editModule['updateParentRecords'] && this.parent.editModule['updateParentRecords'].length > 0) {
            this.parent.editModule['updateParentRecords'].forEach((record: IGanttData) => {
                if (record.ganttProperties.predecessor && record.ganttProperties.predecessor.length > 0) {
                    this.parent.predecessorModule.validatePredecessor(record, [], '');
                }
            });
        }
        for (let i: number = 0; i < childRecord.length; i++) {
            this.parent.dataOperation.updateParentItems(childRecord[i as number]);
        }
        setValue('parentRecord', [], this.parent.predecessorModule);
        setValue('parentIds', [], this.parent.predecessorModule);
    }

    protected insertDraggedRecordAtIndex(droppedRec: IGanttData, draggedRec: IGanttData): void {
        const draggedIndex: number = draggedRec.index;
        const insertPosition: number = droppedRec.childRecords.findIndex((child: IGanttData) => child.index >= draggedIndex);
        if (insertPosition === -1) {
            droppedRec.childRecords.splice(droppedRec.childRecords.length, 0, draggedRec);
        } else {
            droppedRec.childRecords.splice(insertPosition, 0, draggedRec);
        }
    }

    protected updateRowIndex(): void {
        const currentViewData: IGanttData[] = this.parent.currentViewData;
        const rowCount: number = currentViewData.length;
        for (let index: number = 0; index < rowCount; index++) {
            const rowIndex: number = index;
            currentViewData[index as number].index = rowIndex;
            if (currentViewData[index as number].parentItem && currentViewData[index as number].parentItem.taskId) {
                const parentRecord: IGanttData = this.parent.getRecordByID(currentViewData[index as number].parentItem.taskId);
                if (!isNullOrUndefined(parentRecord) && !isNullOrUndefined(parentRecord.index) &&
                    !isNullOrUndefined(parentRecord.level)) {
                    currentViewData[index as number].parentItem.index = parentRecord.index;
                    currentViewData[index as number].parentItem.level = parentRecord.level;
                }
            }
        }
    }

    protected getPrevRecordIndex(): number {
        const prevRecord: IGanttData = this.parent.updatedRecords[this.parent.selectionModule.getSelectedRowIndexes()[0] - 1];
        const selectedRecord: IGanttData = this.parent.selectionModule.getSelectedRecords()[0];
        const parent: IGanttData = this.parent.getRootParent(prevRecord, selectedRecord.level);
        const prevIndex: number = this.parent.updatedRecords.indexOf(parent);
        return prevIndex;
    }

    /**
     * To update 'targetedRecords collection' from given array collection
     *
     * @param {object[]} taskDetailArray .
     * @returns {void} .
     */
    protected updateTargetedRecords(taskDetailArray: object[]): void {
        if (taskDetailArray.length) {
            const variableType: string = typeof (taskDetailArray[0]);
            if (variableType === 'object') {
                this.targetedRecords = taskDetailArray;
            } else {
                // Get record from array of task ids
                for (let i: number = 0; i < taskDetailArray.length; i++) {
                    const id: string = taskDetailArray[i as number].toString();
                    if (this.parent.viewType === 'ResourceView') {
                        if (!isNullOrUndefined(id) && this.parent.getTaskIds().indexOf('T' + id) !== -1) {
                            this.targetedRecords.push(this.parent.flatData[this.parent.getTaskIds().indexOf('T' + id)]);
                        }
                    } else if (!isNullOrUndefined(id) && this.parent.ids.indexOf(id) !== -1) {
                        this.targetedRecords.push(this.parent.getRecordByID(id));
                    }
                }
            }
        }
    }

    /**
     *
     * @returns {void} .
     * @private
     */
    protected removeAddedRecord(): void {
        const flatRecords: IGanttData[] = this.parent.flatData;
        const currentViewData: IGanttData[] = this.parent.currentViewData;
        const ids: string[] = this.parent.ids;
        const flatRecordsIndex: number = flatRecords.indexOf(this.newlyAddedRecordBackup);
        const currentViewDataIndex: number = currentViewData.indexOf(this.newlyAddedRecordBackup);
        const idsIndex: number = ids.indexOf(this.newlyAddedRecordBackup.ganttProperties.rowUniqueID.toString());
        deleteObject(this.parent.previousRecords, flatRecords[flatRecordsIndex as number].uniqueID);
        if (this.newlyAddedRecordBackup.parentItem) {
            const parentItem: IGanttData = this.parent.getParentTask(this.newlyAddedRecordBackup.parentItem);
            const parentIndex: number = parentItem.childRecords.indexOf(this.newlyAddedRecordBackup);
            parentItem.childRecords.splice(parentIndex, 1);
            if (parentItem.childRecords.length === 0 && parentItem.hasChildRecords) {
                parentItem.hasChildRecords = false;
            }
        }
        flatRecords.splice(flatRecordsIndex, 1);
        currentViewData.splice(currentViewDataIndex, 1);
        ids.splice(idsIndex, 1);
        // Keep the O(1) record-lookup caches in sync when a record leaves flatData outside removeRecords().
        if (this.parent.uniqueIDMap) {
            this.parent.uniqueIDMap.delete(this.newlyAddedRecordBackup.uniqueID);
        }
        if (this.parent.flatRecordMap && this.newlyAddedRecordBackup.ganttProperties) {
            this.parent.flatRecordMap.delete(String(this.newlyAddedRecordBackup.ganttProperties.rowUniqueID));
        }
    }
}
