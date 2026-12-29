import { Gantt } from '../../base/gantt';
import { IGanttData, IPredecessor, RowDropEventArgs } from '../../base/interface';
import { isAggregateRow, isCountRequired } from '../../base/utils';
import { getValue, isNullOrUndefined } from '@syncfusion/ej2-base';
import { DataManager } from '@syncfusion/ej2-data';
import { EditSaveValues } from './edit-save-values';

/**
 * Indent/outdent mechanics and drop positioning. Depth 2.
 *
 * One layer of the `Edit` class, not a collaborator. `Edit`
 * extends the top of this chain, so every member below is part of
 * `Edit` at runtime. See ./edit.ts for the full chain.
 */
export abstract class EditIndentOutdent extends EditSaveValues {
    protected processSuccessorChainAndChildren(currentParent: IGanttData): void {
        interface ISuccessorLink {
            from: string;
            to: string;
        }
        const taskId: string = this.getTaskId(currentParent);
        let queue: ISuccessorLink[] = [];
        const directSuccessors: ISuccessorLink[] = this.resolveFallback<IPredecessor[]>(
            currentParent.ganttProperties.predecessor,
            []
        ).filter((data: IPredecessor) => data.from === taskId).map((data: IPredecessor) => ({ from: data.from, to: data.to }));
        queue = queue.concat(directSuccessors);
        const visitedSuccessors: Set<string> = new Set<string>();
        while (queue.length > 0) {
            const successor: ISuccessorLink = queue.shift()!;
            if (visitedSuccessors.has(successor.to)) {
                continue;
            }
            visitedSuccessors.add(successor.to);
            const parentGanttRecord: IGanttData | null = this.parent.connectorLineModule.getRecordByID(successor.from) as IGanttData;
            const record: IGanttData | null = this.parent.connectorLineModule.getRecordByID(successor.to) as IGanttData;
            if (!record) {
                continue;
            }
            this.parent.predecessorModule['validateChildGanttRecord'](parentGanttRecord, record);
            if (record.hasChildRecords && record.ganttProperties.isAutoSchedule) {
                this.parent.predecessorModule['updateChildItems'](record);
            }
            if (record.parentItem && record.ganttProperties.isAutoSchedule) {
                this.parent.dataOperation.updateParentItems(record);
            }
            // Walk up parent hierarchy
            if (record.parentItem) {
                let parent: IGanttData | null = this.parent.getRecordByID(record.parentItem.taskId);
                while (parent) {
                    if (parent.ganttProperties.predecessor && parent.ganttProperties.predecessor.length) {
                        const parentId: string = this.getTaskId(parent);
                        for (const link of parent.ganttProperties.predecessor) {
                            if (link.from === parentId) {
                                const toRecord: IGanttData = this.parent.connectorLineModule.getRecordByID(link.to) as IGanttData;
                                if (toRecord) {
                                    const fromRecord: IGanttData = this.parent.connectorLineModule.getRecordByID(link.from) as IGanttData;
                                    this.parent.predecessorModule['validateChildGanttRecord'](fromRecord, toRecord);
                                }
                            }
                        }
                    }
                    parent = parent.parentItem ? this.parent.getRecordByID(parent.parentItem.taskId) : null;
                }
            }
            // Walk down all children (BFS)
            if (record.hasChildRecords) {
                this.updateSuccessorChildren(record.childRecords);
            }
            // Add next level successors
            if (record.ganttProperties.predecessor) {
                const currentId: string = this.getTaskId(record);
                for (const link of record.ganttProperties.predecessor) {
                    if (link.from === currentId) {
                        queue.push({ from: link.from, to: link.to });
                    }
                }
            }
        }
    }

    /**
     * Method to update TaskID of a gantt record
     *
     * @param {string | number} currentId .
     * @param {number | string} newId .
     * @returns {void} .
     */
    public updateTaskId(currentId: string | number, newId: number | string): void {
        if (!this.parent.readOnly) {
            const cId: string = this.resolveCondition(
                typeof currentId === 'number',
                currentId.toString(),
                currentId
            ) as string;
            const nId: string = typeof newId === 'number' ? newId.toString() : newId;
            const ids: string[] = this.parent.ids;
            if (!isNullOrUndefined(cId) && !isNullOrUndefined(nId)) {
                const cIndex: number = ids.indexOf(cId);
                const nIndex: number = ids.indexOf(nId);
                // return false for invalid taskID
                if (cIndex === -1 || nIndex > -1) {
                    return;
                }
                const thisRecord: IGanttData = this.parent.flatData[cIndex as number];
                if (!isNullOrUndefined(thisRecord)) {
                    this.parent.setRecordValue('taskId', newId, thisRecord.ganttProperties, true);
                    this.parent.setRecordValue('rowUniqueID', nId, thisRecord.ganttProperties, true);
                    this.parent.setRecordValue(this.parent.taskFields.id, newId, thisRecord, true);
                    this.parent.setRecordValue(this.parent.taskFields.id, newId, thisRecord.taskData, true);
                }
                ids[cIndex as number] = nId;
                if (thisRecord.hasChildRecords && this.parent.taskFields.parentID) {
                    const childRecords: IGanttData[] = thisRecord.childRecords;
                    for (let count: number = 0; count < childRecords.length; count++) {
                        const childRecord: IGanttData = childRecords[count as number];
                        childRecord[this.parent.taskFields.parentID] = newId;
                        this.parent.chartRowsModule.refreshRecords([childRecord]);
                    }
                }
                if (this.parent.taskFields.dependency && !isNullOrUndefined(thisRecord.ganttProperties.predecessor)) {
                    const predecessors: IPredecessor[] = thisRecord.ganttProperties.predecessor;
                    let currentGanttRecord: IGanttData;
                    for (let i: number = 0; i < predecessors.length; i++) {
                        const predecessor: IPredecessor = predecessors[i as number];
                        if (predecessor.to === cId) {
                            currentGanttRecord = this.parent.flatData[ids.indexOf(predecessor.from)];
                        } else if (predecessor.from === cId) {
                            currentGanttRecord = this.parent.flatData[ids.indexOf(predecessor.to)];
                        }
                        this.updatePredecessorOnUpdateId(currentGanttRecord, cId, nId);
                    }
                }
                this.parent.treeGrid.parentData = [];
                this.parent.treeGrid.refresh();
            }
        }
    }

    protected dropMiddle(recordIndex1: number): void {
        const obj: Gantt = this.parent;
        let childRec: number;
        let childRecordsLength: number;
        if (this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed'] && this.parent.undoRedoModule['currentAction']['modifiedRecord']
           && this.parent.undoRedoModule['currentAction']['modifiedRecord'][0].position !== 'child') {
            if (this.parent.undoRedoModule['currentAction']['modifiedRecord'][0].position === 'above') {
                childRecordsLength = this.parent.ids.indexOf(this.parent.undoRedoModule['currentAction']['modifiedRecord'][0].id.toString());
            }
            else if (this.parent.undoRedoModule['currentAction']['modifiedRecord'][0].position === 'below') {
                childRecordsLength = this.parent.ids.indexOf(this.parent.undoRedoModule['currentAction']['modifiedRecord'][0].id.toString()) + 1;
            }
        }
        else {
            childRec = this.parent.editModule.getChildCount(this.droppedRecord, 0);
            childRecordsLength = (isNullOrUndefined(childRec) ||
                childRec === 0) ? recordIndex1 + 1 :
                childRec + recordIndex1 + 1;
        }
        if (this.dropPosition === 'middleSegment') {
            if (this.droppedRecord.ganttProperties.isAutoSchedule &&
                !isNullOrUndefined(this.droppedRecord.ganttProperties.predecessorsName) &&
                this.droppedRecord.ganttProperties.predecessorsName !== '' &&
                !isNullOrUndefined(this.droppedRecord.childRecords) &&
                this.droppedRecord.childRecords.length < 1) {
                const startDate: Date = this.droppedRecord.ganttProperties.startDate;
                this.parent.setRecordValue('startDate', startDate, this.draggedRecord.ganttProperties, true);
                this.parent.dateValidationModule.calculateEndDate(this.draggedRecord);
                this.parent.dataOperation.updateTaskData(this.draggedRecord);
                this.parent.dataOperation['updateTaskLeftWidth'](this.draggedRecord);
            }
            if (obj.taskFields.parentID && (this.ganttData as IGanttData[]).length > 0) {
                (this.ganttData as IGanttData[]).splice(childRecordsLength, 0, this.draggedRecord.taskData);
            }
            this.parent.insertRecord(this.draggedRecord, childRecordsLength);
            this.parent.ids.splice(childRecordsLength, 0, this.draggedRecord[this.parent.taskFields.id].toString());
            this.recordLevel();
            if (this.draggedRecord.hasChildRecords) {
                this.updateChildRecord(this.draggedRecord, childRecordsLength, this.droppedRecord.expanded);
                if (this.parent.enableImmutableMode) {
                    const indentedRecord: IGanttData = this.draggedRecord;
                    this.updateIndentedChildRecords(indentedRecord);
                }
            }
            if (isNullOrUndefined(this.draggedRecord.parentItem &&
                this.updateParentRecords.indexOf(this.draggedRecord.parentItem) !== -1)) {
                this.updateParentRecords.push(this.draggedRecord.parentItem);
            }
        }
    }

    protected deleteChildRecords(record: IGanttData): void {
        const childRecords: IGanttData[] = record.childRecords;
        for (let c: number = 0; c < childRecords.length; c++) {
            const childRecord: IGanttData = childRecords[c as number];
            if (isAggregateRow(childRecord) || this.deletedTaskDetails.indexOf(childRecord) !== -1) {
                continue;
            }
            const predecessor: IPredecessor[] = childRecord.ganttProperties.predecessor;
            let canDeletePredecessor: boolean = true;
            const parentTask: IGanttData = this.parent.getParentTask(childRecord.parentItem);
            if (this.parent.viewType === 'ResourceView' && parentTask && parentTask.ganttProperties.taskName !==
                this.parent.localeObj.getConstant('unassignedTask')) {
                canDeletePredecessor = false;
            }
            if (predecessor && predecessor.length && canDeletePredecessor) {
                this.removePredecessorOnDelete(childRecord);
            }
            if (!isNullOrUndefined(childRecord.ganttProperties.sharedTaskUniqueIds) &&
                childRecord.ganttProperties.sharedTaskUniqueIds.length > 1) {
                childRecord.ganttProperties.sharedTaskUniqueIds.forEach((uniqueId: string) => {
                    this.deletedTaskDetails.push(this.parent.getTaskByUniqueID(this.parent.element.id + '_data_' + uniqueId));
                });
            } else {
                this.deletedTaskDetails.push(childRecord);
            }
            if (childRecord.hasChildRecords) {
                this.deleteChildRecords(childRecord);
            }
        }
    }

    protected deleteDragRow(): void {
        if (this.parent.dataSource instanceof DataManager) {
            this.ganttData = getValue('dataOperation.dataArray', this.parent);
        } else {
            this.ganttData = isCountRequired(this.parent) ? getValue('result', this.parent.dataSource) :
                this.parent.dataSource;
        }
        this.treeGridData = isCountRequired(this.parent) ?
            getValue('result', this.parent.treeGrid.dataSource) : this.parent.treeGrid.dataSource;
        const delRow: IGanttData = this.parent.getTaskByUniqueID(this.draggedRecord.uniqueID);
        this.removeRecords(delRow);
    }

    protected indentSuccess(e: any, args: RowDropEventArgs, isDrag: boolean): void {
        this.updateEditedFields(e);
        this.indentOutdentSuccess(args, isDrag);
    }
}
