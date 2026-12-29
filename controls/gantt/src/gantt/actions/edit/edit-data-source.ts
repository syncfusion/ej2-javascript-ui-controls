import { RowPosition } from '../../base/enum';
import { IGanttData, ITaskData } from '../../base/interface';
import { getValue, isNullOrUndefined } from '@syncfusion/ej2-base';
import { DataManager, Query } from '@syncfusion/ej2-data';
import { Column, Row } from '@syncfusion/ej2-grids';
import { EditPredecessor } from './edit-predecessor';

/**
 * Reads, writes and removals against the real data source. Depth 0.
 *
 * One layer of the `Edit` class, not a collaborator. `Edit`
 * extends the top of this chain, so every member below is part of
 * `Edit` at runtime. See ./edit.ts for the full chain.
 */
export abstract class EditDataSource extends EditPredecessor {
    /**
     * @param {object[]} dataCollection .
     * @param {IGanttData} record .
     * @param {RowPosition} rowPosition .
     * @returns {void} .
     * @private
     */
    protected addDataInRealDataSource(
        dataCollection: Object[], record: IGanttData, rowPosition?: RowPosition): boolean | void {
        for (let i: number = 0; i < dataCollection.length; i++) {
            const child: string = this.parent.taskFields.child;
            if (this.isBreakLoop) {
                break;
            }
            if (getValue(
                this.parent.taskFields.id, dataCollection[i as number]).toString() ===
                this.addRowSelectedItem.ganttProperties.rowUniqueID.toString()) {
                let index: number;
                if (this.parent.rowDragAndDropModule && this.parent.rowDragAndDropModule['droppedRecord'] && this.parent.viewType === 'ResourceView') {
                    for (let i: number = 0; i < dataCollection.length; i++) {
                        if (dataCollection[i as number][this.parent.taskFields.id] === this.parent.rowDragAndDropModule['droppedRecord'].ganttProperties.taskId) {
                            index = i;
                            break;
                        }
                    }
                }
                if (rowPosition === 'Above' && dataCollection.indexOf(record) === -1) {
                    if (index) {
                        dataCollection.splice(index, 0, record);
                    }
                    else {
                        dataCollection.splice(i, 0, record);
                    }
                } else if (rowPosition === 'Below' && dataCollection.indexOf(record) === -1) {
                    if (index) {
                        dataCollection.splice(index + 1, 0, record);
                    }
                    else {
                        dataCollection.splice(i + 1, 0, record);
                    }
                } else if (rowPosition === 'Child') {
                    if (dataCollection[i as number][child as string] && dataCollection[i as number][child as string].length > 0) {
                        if (dataCollection[i as number][child as string].indexOf(record) === -1) {
                            dataCollection[i as number][child as string].push(record);
                        }
                    } else {
                        dataCollection[i as number][child as string] = [];
                        dataCollection[i as number][child as string].push(record);
                    }
                }
                this.isBreakLoop = true;
                break;
            } else if (dataCollection[i as number][child as string] && dataCollection.indexOf(record) === -1) {
                const childRecords: ITaskData[] = dataCollection[i as number][child as string];
                this.addDataInRealDataSource(childRecords, record, rowPosition);
            }
        }
    }

    protected removeData(dataCollection: Object[], record: string[]): boolean | void {
        for (let i: number = 0; i < dataCollection.length; i++) {
            if (this.isBreakLoop) {
                break;
            }
            if (record.indexOf(getValue(this.parent.taskFields.id, dataCollection[i as number]).toString()) !== -1) {
                if (dataCollection[i as number][this.parent.taskFields.child]) {
                    const childRecords: ITaskData[] = dataCollection[i as number][this.parent.taskFields.child];
                    this.removeData(childRecords, record);
                }
                record.splice(record.indexOf(getValue(this.parent.taskFields.id, dataCollection[i as number]).toString()), 1);
                dataCollection.splice(i, 1);
                if (record.length === 0) {
                    this.isBreakLoop = true;
                    break;
                }
                if (!isNullOrUndefined(dataCollection) && dataCollection.length > 0) {
                    this.removeData(dataCollection, record);
                }
            } else if (dataCollection[i as number][this.parent.taskFields.child]) {
                const childRecords: ITaskData[] = dataCollection[i as number][this.parent.taskFields.child];
                this.removeData(childRecords, record);
            }
        }
    }

    /**
     * @param {number} childIndex .
     * @param {number} recordIndex .
     * @param {number} updatedCollectionIndex .
     * @param {IGanttData} record .
     * @param {IGanttData} parentItem .
     * @param {RowPosition} rowPosition .
     * @returns {void} .
     * @private
     */
    protected recordCollectionUpdate(
        childIndex: number, recordIndex: number, updatedCollectionIndex: number, record: IGanttData,
        parentItem: IGanttData, rowPosition: RowPosition): void {
        const flatRecords: IGanttData[] = this.parent.flatData;
        const currentViewData: IGanttData[] = this.parent.currentViewData;
        const ids: string[] = this.parent.ids;
        /* Record collection update */
        flatRecords.splice(recordIndex, 0, record);
        currentViewData.splice(updatedCollectionIndex, 0, record);
        // After sorting, updatedRecords is independent of flatData. Insert once so the
        // next validateTaskPosition('Child') can resolve the new parent by identity.
        this.insertIntoUpdatedRecords(record, updatedCollectionIndex);
        ids.splice(recordIndex, 0, record.ganttProperties.rowUniqueID.toString());
        if (this.parent.viewType === 'ResourceView') {
            const taskId: string = record.level === 0 ? 'R' + record.ganttProperties.taskId : 'T' + record.ganttProperties.taskId;
            this.parent.getTaskIds().splice(recordIndex, 0, taskId);
            this.parent.invalidateTaskIdsCache();
        }
        /* data Source update */
        if (!isNullOrUndefined(parentItem)) {
            if (rowPosition === 'Above') {
                childIndex = parentItem.childRecords.indexOf(this.addRowSelectedItem);
            } else if (rowPosition === 'Below') {
                childIndex = parentItem.childRecords.indexOf(this.addRowSelectedItem) + 1;
            } else {
                childIndex = parentItem.childRecords.length;
            }
            /*Child collection update*/
            parentItem.childRecords.splice(childIndex, 0, record);
            if (!this.parent.taskFields.child) {
                this.parent.taskFields.child = 'Children';
            }
            if ((this.parent.dataSource instanceof DataManager &&
                isNullOrUndefined(parentItem.taskData[this.parent.taskFields.parentID])) ||
                 !isNullOrUndefined(this.parent.dataSource)) {
                const child: string = this.parent.taskFields.child;
                if (parentItem.taskData[child as string] && parentItem.taskData[child as string].length > 0) {
                    if (rowPosition === 'Above' || rowPosition === 'Below') {
                        parentItem.taskData[child as string].splice(childIndex, 0, record.taskData);
                    }
                    else {
                        parentItem.taskData[child as string].push(record.taskData);
                    }
                } else if (!this.parent.taskFields.parentID) {
                    parentItem.taskData[child as string] = [];
                    parentItem.taskData[child as string].push(record.taskData);
                }
            }
        }
    }

    /**
     * Insert a newly added record into updatedRecords once.
     * Virtual scrolling already splices that collection, so a second insert is skipped.
     *
     * @param {IGanttData} record .
     * @param {number} index .
     * @returns {void} .
     * @private
     */
    protected insertIntoUpdatedRecords(record: IGanttData, index: number): void {
        const updatedRecords: IGanttData[] = this.parent.updatedRecords as IGanttData[];
        if (isNullOrUndefined(updatedRecords) || isNullOrUndefined(record) || updatedRecords.indexOf(record) !== -1) {
            return;
        }
        let insertIndex: number = index;
        if (isNullOrUndefined(insertIndex) || insertIndex < 0) {
            insertIndex = 0;
        }
        if (insertIndex > updatedRecords.length) {
            insertIndex = updatedRecords.length;
        }
        updatedRecords.splice(insertIndex, 0, record);
    }

    protected resolveQuery(input: Query): Query {
        return input instanceof Query ? input : new Query();
    }

    protected refreshRecordInImmutableMode(data? : object, dragged? : boolean): void {
        if (!dragged && !isNullOrUndefined(data)) {
            for (let i: number = data[0].index + 1; i < this.parent.currentViewData.length; i++) {
                if (data[0].level < this.parent.currentViewData[i as number].level) {
                    this.parent.modifiedRecords.push(this.parent.currentViewData[i as number]);
                } else {
                    break;
                }
            }
        }
        for (let i: number = 0; i < this.parent.modifiedRecords.length; i++) {
            const originalData: IGanttData = this.parent.modifiedRecords[i as number];
            const treeIndex: number = this.parent.rowDragAndDropModule && this.parent.allowRowDragAndDrop ? 1 : 0;
            const uniqueTaskID: string = this.parent.taskFields.id;
            const originalIndex: number = this.parent.currentViewData.findIndex((data: IGanttData) => {
                return (data[uniqueTaskID as string] === originalData[uniqueTaskID as string]);
            });
            if (this.parent.treeGrid.getRows()[originalIndex as number]) {
                const row: Row<Column> = this.parent.treeGrid.grid.getRowObjectFromUID(
                    this.parent.treeGrid.grid.getDataRows()[originalIndex as number].getAttribute('data-uid'));
                this.parent.treeGrid.renderModule.cellRender({
                    data: row.data,
                    cell: this.parent.treeGrid.getRows()[originalIndex as number].cells[this.parent.treeColumnIndex + treeIndex],
                    column: this.parent.treeGrid.grid.getColumns()[this.parent.treeColumnIndex],
                    requestType: 'rowDragAndDrop'
                });
                this.parent.treeGrid.renderModule.RowModifier({
                    data: originalData, row: this.parent.treeGrid.getRows()[originalIndex as number], rowHeight: this.parent.rowHeight
                });
            }
        }
    }
}
