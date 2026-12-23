import { RowPosition } from '../../base/enum';
import { Gantt } from '../../base/gantt';
import { IGanttData, IParent, IPredecessor, ITaskAddedEventArgs, ITaskData, ITaskbarEditedEventArgs, IValidateArgs, RowDropEventArgs } from '../../base/interface';
import { isAggregateRow, isCountRequired, isRemoteData, isScheduledTask, updateDates } from '../../base/utils';
import { TaskFieldsModel } from '../../models/models';
import { extend, getValue, isNullOrUndefined } from '@syncfusion/ej2-base';
import { DataManager } from '@syncfusion/ej2-data';
import { Column, Row } from '@syncfusion/ej2-grids';
import { EditCellEditors } from './edit-cell-editors';

/**
 * Update paths and the validation that gates them. Depth 1.
 *
 * One layer of the `Edit` class, not a collaborator. `Edit`
 * extends the top of this chain, so every member below is part of
 * `Edit` at runtime. See ./edit.ts for the full chain.
 */
export abstract class EditRecordUpdate extends EditCellEditors {
    /**
     * Method to update the values to client side from server side.
     *
     * @param {Object} e - Defines the new modified data from the server.
     * @param {Object[]} e.addedRecords .
     * @param {Object[]} e.changedRecords .
     * @param {ITaskAddedEventArgs} args - Defines the client side data.
     * @returns {void} .
     */
    public updateClientDataFromServer(e: { addedRecords: Object[], changedRecords: Object[] }, args: ITaskAddedEventArgs): void {
        const serverReturnedValue: Object = e.addedRecords[0];
        const convertedRecord: Object = Object.assign({}, serverReturnedValue);
        if (this.parent.timezone) {
            this.processStandardDateFields(serverReturnedValue, convertedRecord, this.parent, 'convert');
        }
        this.processCustomDateColumns(convertedRecord, convertedRecord, this.parent, 'convert');
        const customColumnSet: Set<string> = new Set<string>(this.resolveFallback<string[]>(this.parent.customColumns, []));
        const _a: string[] = Object.keys(serverReturnedValue);
        const _aLength: number = _a.length;
        for (let j: number = 0; j < _aLength; j++) {
            const key: string = _a[j as number];
            const isStartDate: boolean = key === this.parent.taskFields.startDate;
            const isEndDate: boolean = key === this.parent.taskFields.endDate;
            const isCustomColumn: boolean = customColumnSet.has(key);
            const isBaselineStartDate: boolean = key === this.parent.taskFields.baselineStartDate;
            const isBaselineEndDate: boolean = key === this.parent.taskFields.baselineEndDate;
            const shouldUseConverted: boolean = isStartDate || isEndDate || isBaselineStartDate || isBaselineEndDate || isCustomColumn;
            (args.data as IGanttData)[key as string] = shouldUseConverted
                ? convertedRecord[key as string]
                : serverReturnedValue[key as string];
        }
        if (this.parent.taskFields.id !== null) {
            (args.data as IGanttData).ganttProperties['taskId'] = serverReturnedValue[this.parent.taskFields.id];
        } else {
            (args.data as IGanttData).ganttProperties['taskId'] = (args.data as IGanttData).ganttProperties['taskId'];
        }
        if (this.parent.taskFields.name !== null) {
            (args.data as IGanttData).ganttProperties['taskName'] = serverReturnedValue[this.parent.taskFields.name];
        } else {
            (args.data as IGanttData).ganttProperties['taskName'] = (args.data as IGanttData).ganttProperties['taskName'];
        }
        if (this.parent.taskFields.startDate !== null) {
            (args.data as IGanttData).ganttProperties['startDate'] = convertedRecord[this.parent.taskFields.startDate];
        } else {
            (args.data as IGanttData).ganttProperties['startDate'] = (args.data as IGanttData).ganttProperties['startDate'];
        }
        if (this.parent.taskFields.endDate !== null) {
            (args.data as IGanttData).ganttProperties['endDate'] = convertedRecord[this.parent.taskFields.endDate];
        } else {
            (args.data as IGanttData).ganttProperties['endDate'] = (args.data as IGanttData).ganttProperties['endDate'];
        }
        if (this.parent.taskFields.duration !== null) {
            (args.data as IGanttData).ganttProperties['duration'] = parseFloat(serverReturnedValue[this.parent.taskFields.duration]);
        } else {
            (args.data as IGanttData).ganttProperties['duration'] = (args.data as IGanttData).ganttProperties['duration'];
        }
        if (this.parent.taskFields.durationUnit !== null) {
            (args.data as IGanttData).ganttProperties['durationUnit'] = serverReturnedValue[this.parent.taskFields.durationUnit];
        } else {
            (args.data as IGanttData).ganttProperties['durationUnit'] = (args.data as IGanttData).ganttProperties['durationUnit'];
        }
        if (this.parent.taskFields.progress !== null) {
            (args.data as IGanttData).ganttProperties['progress'] = serverReturnedValue[this.parent.taskFields.progress];
        } else {
            (args.data as IGanttData).ganttProperties['progress'] = (args.data as IGanttData).ganttProperties['progress'];
        }
        if (this.parent.taskFields.dependency !== null) {
            (args.data as IGanttData).ganttProperties['dependency'] = serverReturnedValue[this.parent.taskFields.dependency];
        } else {
            (args.data as IGanttData).ganttProperties['dependency'] = (args.data as IGanttData).ganttProperties['dependency'];
        }
        if (this.parent.taskFields.parentID !== null) {
            (args.data as IGanttData).ganttProperties['parentID'] = serverReturnedValue[this.parent.taskFields.parentID];
        } else {
            (args.data as IGanttData).ganttProperties['parentID'] = (args.data as IGanttData).ganttProperties['parentID'];
        }
        if (this.parent.taskFields.baselineEndDate !== null) {
            (args.data as IGanttData).ganttProperties['baselineEndDate'] = convertedRecord[this.parent.taskFields.baselineEndDate];
        } else {
            (args.data as IGanttData).ganttProperties['baselineEndDate'] = (args.data as IGanttData).ganttProperties['baselineEndDate'];
        }
        if (this.parent.taskFields.baselineStartDate !== null) {
            (args.data as IGanttData).ganttProperties['baselineStartDate'] = convertedRecord[this.parent.taskFields.baselineStartDate];
        } else {
            (args.data as IGanttData).ganttProperties['baselineStartDate'] = (args.data as IGanttData).ganttProperties['baselineStartDate'];
        }
        if (this.parent.taskFields.resourceInfo !== null) {
            (args.data as IGanttData).ganttProperties['resources'] = serverReturnedValue[this.parent.taskFields.resourceInfo];
        } else {
            (args.data as IGanttData).ganttProperties['resources'] = (args.data as IGanttData).ganttProperties['resources'];
        }
    }

    protected refreshDataSource(): void {
        const draggedRec: IGanttData = this.draggedRecord;
        const droppedRec: IGanttData = this.droppedRecord;
        const proxy: Gantt = this.parent;
        let tempData: Object;
        let indx: number;
        if (this.parent.dataSource instanceof DataManager) {
            tempData = getValue('dataOperation.dataArray', this.parent);
        } else {
            tempData = proxy.dataSource;
        }
        if ((tempData as IGanttData[]).length > 0 && (!isNullOrUndefined(droppedRec) && !droppedRec.parentItem)) {
            for (let i: number = 0; i < Object.keys(tempData).length; i++) {
                if (tempData[i as number][this.parent.taskFields.child] === droppedRec.taskData[this.parent.taskFields.child]) {
                    indx = i;
                }
            }
            if (this.dropPosition === 'topSegment') {
                if (!this.parent.taskFields.parentID) {
                    (tempData as IGanttData[]).splice(indx, 0, draggedRec.taskData);
                }
            } else if (this.dropPosition === 'bottomSegment') {
                if (!this.parent.taskFields.parentID) {
                    (tempData as IGanttData[]).splice(indx + 1, 0, draggedRec.taskData);
                }
            }
        } else if (!this.parent.taskFields.parentID && (!isNullOrUndefined(droppedRec) && droppedRec.parentItem)) {
            if (this.dropPosition === 'topSegment' || this.dropPosition === 'bottomSegment') {
                const rowPos: RowPosition = this.resolveCondition(
                    this.dropPosition === 'topSegment',
                    'Above',
                    'Below'
                );
                this.parent.editModule.addRowSelectedItem = droppedRec;
                let dragRecord: IGanttData[] = [];
                if (!Array.isArray(draggedRec)) {
                    dragRecord[0] = draggedRec;
                }
                else {
                    dragRecord = draggedRec;
                }
                this.parent.editModule.updateRealDataSource(dragRecord, rowPos);
                delete this.parent.editModule.addRowSelectedItem;
            }
        }
        if (this.parent.taskFields.parentID) {
            if (draggedRec.parentItem) {
                if (this.dropPosition === 'topSegment' || this.dropPosition === 'bottomSegment') {
                    draggedRec[this.parent.taskFields.parentID] = droppedRec[this.parent.taskFields.parentID];
                    draggedRec.taskData[this.parent.taskFields.parentID] = droppedRec[this.parent.taskFields.parentID];
                    draggedRec.ganttProperties['parentId'] = droppedRec[this.parent.taskFields.parentID];
                } else {
                    draggedRec[this.parent.taskFields.parentID] = droppedRec[this.parent.taskFields.id];
                    draggedRec.taskData[this.parent.taskFields.parentID] = droppedRec[this.parent.taskFields.id];
                    draggedRec.ganttProperties['parentId'] = droppedRec[this.parent.taskFields.id];
                }
            } else {
                draggedRec[this.parent.taskFields.parentID] = null;
                draggedRec.taskData[this.parent.taskFields.parentID] = null;
                draggedRec.ganttProperties['parentId'] = null;
            }
        }
    }

    /**
     * @param {IGanttData} addedRecord .
     * @param {RowPosition} rowPosition .
     * @returns {void} .
     * @private
     */
    public updateRealDataSource(addedRecord: IGanttData | IGanttData[], rowPosition: RowPosition): void {
        const taskFields: TaskFieldsModel = this.parent.taskFields;
        let dataSource: Object[] = isCountRequired(this.parent) ? getValue('result', this.parent.dataSource) :
            this.parent.dataSource as Object[];
        if (this.parent.dataSource instanceof DataManager) {
            dataSource = this.parent.dataSource.dataSource.json;
        }
        for (let i: number = 0; i < (addedRecord as IGanttData[]).length; i++) {
            if (isNullOrUndefined(rowPosition) || isNullOrUndefined(this.addRowSelectedItem)) {
                rowPosition = rowPosition === 'Bottom' ? 'Bottom' : 'Top';
            }
            if (rowPosition === 'Top') {
                dataSource.splice(0, 0, addedRecord[i as number].taskData);
            } else if (rowPosition === 'Bottom') {
                dataSource.push(addedRecord[i as number].taskData);
            } else {
                if (!isNullOrUndefined(taskFields.id) && !isNullOrUndefined(taskFields.parentID) && rowPosition === 'Child') {
                    dataSource.push(addedRecord[i as number].taskData);
                } else {
                    this.addDataInRealDataSource(dataSource, addedRecord[i as number].taskData, rowPosition);
                }
            }
            this.isBreakLoop = false;
        }
    }

    /* eslint-disable-next-line */
    protected updateEditedFields(e: any) {
        let eLength: number;
        let rec: ITaskData;
        if (e.changedRecords) {
            eLength = e.changedRecords['length'];
        }
        else {
            eLength = e['length'];
        }
        for (let i: number = 0; i < eLength; i++) {
            if (e.changedRecords) {
                rec = e.changedRecords[parseInt(i.toString(), 10)];
                rec = (rec && !isNullOrUndefined((rec as any).result)) ? (rec as any).result : rec;
            }
            else {
                rec = e[parseInt(i.toString(), 10)];
            }
            if (this.parent.timezone) {
                this.processStandardDateFields(rec, rec, this.parent, 'convert');
            }
            this.processCustomDateColumns(rec, rec, this.parent, 'convert');
            const _aLength: number = Object.keys(rec).length;
            for (let j: number = 0, _a: string[] = Object.keys(rec); j < _aLength; j++) {
                const key: string = _a[parseInt(j.toString(), 10)];
                this.parent.editedRecords[parseInt(i.toString(), 10)][`${key}`] = rec[`${key}`];
                this.parent.editedRecords[parseInt(i.toString(), 10)].taskData[`${key}`] = rec[`${key}`];
            }
            this.updateEditedRecordFields(rec, this.parent.editedRecords[parseInt(i.toString(), 10)]);
        }
    }

    protected updateSuccessorChildren(record?: IGanttData[]): void {
        let childQueue: IGanttData[] = Object.assign([], record);
        const visitedChildren: Set<string> = new Set<string>();
        while (childQueue.length > 0) {
            const child: IGanttData = childQueue.shift()!;
            const childId: string = this.getTaskId(child);
            if (visitedChildren.has(childId)) {
                continue;
            }
            visitedChildren.add(childId);
            if (child.ganttProperties.predecessor) {
                for (const link of child.ganttProperties.predecessor) {
                    if (link.from === childId) {
                        const toRec: IGanttData | null = this.parent.connectorLineModule.getRecordByID(link.to) as IGanttData;
                        if (toRec) {
                            const fromRec: IGanttData = this.parent.connectorLineModule.getRecordByID(link.from) as IGanttData;
                            this.parent.predecessorModule['validateChildGanttRecord'](fromRec, toRec);
                            if (toRec.hasChildRecords) {
                                this.parent.predecessorModule['updateChildItems'](toRec);
                            }
                        }
                    }
                }
            }
            if (child.hasChildRecords) {
                childQueue = childQueue.concat(child.childRecords);
            }
        }
    }

    protected updateSharedTask(data: IGanttData): void {
        const ids: string[] = data.ganttProperties.sharedTaskUniqueIds;
        for (let i: number = 0; i < ids.length; i++) {
            const editRecord: IGanttData = this.parent.flatData[this.parent.ids.indexOf(ids[i as number].toString())];
            if (editRecord && editRecord.uniqueID !== data.uniqueID) {
                this.updateGanttProperties(data, editRecord);
                this.parent.setRecordValue('taskData', data.taskData, editRecord, true);
                this.parent.dataOperation.updateTaskData(editRecord);
                this.parent.dataOperation.updateResourceName(editRecord);
                if (!isNullOrUndefined(editRecord.parentItem)) {
                    this.parent.dataOperation.updateParentItems(editRecord.parentItem);
                } else {
                    continue;
                }
            }
        }
    }

    protected updatePredecessorOnUpdateId(currentGanttRecord: IGanttData, cId: string, nId: string): void {
        if (this.parent.flatData.indexOf(currentGanttRecord) > -1) {
            const pred: IPredecessor[] = currentGanttRecord.ganttProperties.predecessor;
            for (let j: number = 0; j < pred.length; j++) {
                const pre: IPredecessor = pred[j as number];
                if (pre.to === cId) {
                    pre.to = nId;
                } else if (pre.from === cId) {
                    pre.from = nId;
                }
            }
        }
        this.updatePredecessorValues(currentGanttRecord, currentGanttRecord.ganttProperties.predecessor);
    }

    /**
     * To update progress value of parent tasks
     *
     * @param {IParent} cloneParent .
     * @returns {void} .
     * @private
     */
    public updateParentProgress(cloneParent: IParent): void {
        let parentProgress: number = 0;
        const parent: IGanttData = this.parent.getParentTask(cloneParent);
        const childRecords: IGanttData[] = parent.childRecords;
        const childCount: number = this.getValueOrFallback(childRecords, 'length', 0) as number;
        let totalProgress: number = 0;
        let milesStoneCount: number = 0;
        let taskCount: number = 0;
        let totalDuration: number = 0;
        let progressValues: Object = {};
        if (childRecords) {
            for (let i: number = 0; i < childCount; i++) {
                if (isAggregateRow(childRecords[i as number])) {
                    continue;
                }
                if ((!childRecords[i as number].ganttProperties.isMilestone || childRecords[i as number].hasChildRecords) &&
                    isScheduledTask(childRecords[i as number].ganttProperties)) {
                    progressValues = this.parent.dataOperation.getParentProgress(childRecords[i as number]);
                    totalProgress += getValue('totalProgress', progressValues);
                    totalDuration += getValue('totalDuration', progressValues);
                } else {
                    milesStoneCount += 1;
                }
            }
            taskCount = childCount - milesStoneCount;
            parentProgress = this.resolveCondition<number>(
                taskCount > 0,
                Math.round(totalProgress / totalDuration),
                0
            );
            if (isNaN(parentProgress)) {
                parentProgress = 0;
            }
            this.parent.setRecordValue(
                'progressWidth',
                this.parent.dataOperation.getProgressWidth(
                    this.resolveCondition<number>(
                        parent.ganttProperties.isAutoSchedule,
                        parent.ganttProperties.width,
                        parent.ganttProperties.autoWidth
                    ),
                    parentProgress),
                parent.ganttProperties,
                true);
            this.parent.setRecordValue('progress', Math.floor(parentProgress), parent.ganttProperties, true);
            this.parent.setRecordValue('totalProgress', totalProgress, parent.ganttProperties, true);
            this.parent.setRecordValue('totalDuration', totalDuration, parent.ganttProperties, true);
        }
        this.parent.dataOperation.updateTaskData(parent);
        if (parent.parentItem) {
            this.updateParentProgress(parent.parentItem);
        }
    }

    protected recordLevel(): void {
        const obj: Gantt = this.parent;
        const draggedRec: IGanttData = this.draggedRecord;
        const droppedRec: IGanttData = this.droppedRecord;
        const childItem: string = obj.taskFields.child;
        if (!droppedRec.hasChildRecords) {
            droppedRec.hasChildRecords = true;
            if (!droppedRec.childRecords.length) {
                droppedRec.childRecords = [];
                if (!obj.taskFields.parentID && isNullOrUndefined(droppedRec.taskData[childItem as string])) {
                    droppedRec.taskData[childItem as string] = [];
                }
            }
        }
        if (this.dropPosition === 'middleSegment') {
            const parentItem: IGanttData = extend({}, droppedRec);
            delete parentItem.childRecords;
            const createParentItem: IParent = {
                uniqueID: parentItem.uniqueID,
                expanded: parentItem.expanded,
                level: parentItem.level,
                index: parentItem.index,
                taskId: parentItem.ganttProperties.rowUniqueID
            };
            this.parent.setRecordValue('parentItem', createParentItem, draggedRec);
            this.parent.setRecordValue('parentUniqueID', droppedRec.uniqueID, draggedRec);
            this.insertDraggedRecordAtIndex(droppedRec, draggedRec);
            if (!isNullOrUndefined(draggedRec) && !obj.taskFields.parentID &&
            !isNullOrUndefined(droppedRec.taskData[childItem as string])) {
                droppedRec.taskData[obj.taskFields.child].splice(droppedRec.childRecords.length, 0, draggedRec.taskData);
            }
            if (!isNullOrUndefined(droppedRec.ganttProperties.segments) && droppedRec.ganttProperties.segments.length > 0) {
                if (isRemoteData(this.parent.dataSource)) {
                    droppedRec.ganttProperties.segments = [];
                    droppedRec.taskData[obj.taskFields.segments] = [];
                } else {
                    droppedRec.ganttProperties.segments = null;
                    droppedRec.taskData[obj.taskFields.segments] = null;
                }
            }
            if (!draggedRec.hasChildRecords) {
                draggedRec.level = droppedRec.level + 1;
            } else {
                const level: number = 1;
                draggedRec.level = droppedRec.level + 1;
                this.updateChildRecordLevel(draggedRec, level);
            }
            droppedRec.expanded = true;
        }
    }

    protected indentOutdentSuccess(args: RowDropEventArgs, isDrag: boolean): void {
        this.parent.treeGrid.parentData = [];
        if (this.parent.viewType === 'ProjectView' && this.parent.allowParentDependency) {
            this.parent['validateCycles']();
        }
        if (this.parent.treeGrid.editModule) {
            this.parent.treeGrid.editModule['isOnBatch'] = false;
        }
        if (this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed']) {
            this.parent.undoRedoModule['isPreventRowDeselectOnUndoRedo'] = true;
        }
        if (this.parent.isReact &&
            this.parent.treeGrid.grid.element.querySelectorAll('.e-templatecell').length > 0) {
            this.parent.chartRowsModule.refreshRecords(this.parent.editedRecords);
        } else {
            this.parent.treeGrid.refresh();
        }
        if (this.parent.enableImmutableMode) {
            this.refreshRecordInImmutableMode(args.data, isDrag);
            this.parent.chartRowsModule.refreshRecords(this.parent.editedRecords);
        }
        if (isDrag) {
            args.requestType = 'rowDropped';
        } else {
            if (this.dropPosition === 'middleSegment') {
                args.requestType = 'indented';
            } else if (this.dropPosition === 'bottomSegment') {
                args.requestType = 'outdented';
            }
        }
        // Updates hierarchy checkbox selection state in Gantt after row drag-and-drop and indent/outdent actions.
        if (this.parent.hierarchyCheckboxMode === 'hierarchy' &&
            this.parent.selectionModule && this.parent.allowSelection) {
            args.draggedRecords = args.data as IGanttData[];
            this.parent.treeGrid.selectionModule['rowDropCompleteSelection'](args);
        }
        args.modifiedRecords = this.parent.editedRecords;
        if (this.parent.timezone) {
            for (let i: number = 0; i < args.modifiedRecords.length; i++) {
                updateDates(args.modifiedRecords[i as number], this.parent);
            }
        }
        if (this.canReset) {
            this.parent.previousRecords = {};
            if (this.parent.inactiveTaskModule) {
                this.parent.inactiveTaskModule.resetDateSnapshots();
            }
        }
        this.canReset = false;
        this.parent.trigger('actionComplete', args);
        this.parent['hideLoadingIndicator']();
        if (this.parent.rowDragAndDropModule) {
            this.parent.rowDragAndDropModule['draggedRecord'] = null;
        }
        this.parent.staticSelectedRowIndex = -1;
    }

    /**
     * @param {boolean} isRefreshChart .
     * @param {boolean} isRefreshGrid .
     * @param {string} key .
     * @returns {void} .
     * @private
     */
    public reUpdatePreviousRecords(isRefreshChart?: boolean, isRefreshGrid?: boolean, key?: string): void {
        const collection: object = this.parent.previousRecords;
        const keys: string[] = key ? [key] : Object.keys(collection);
        for (let i: number = 0; i < keys.length; i++) {
            const uniqueId: string = keys[i as number];
            const prevTask: IGanttData = collection[uniqueId as string] as IGanttData;
            if (!prevTask) {
                continue;
            }
            const originalData: IGanttData = this.parent.getTaskByUniqueID(uniqueId);
            this.copyTaskData(originalData.taskData, prevTask.taskData);
            // Incase if `prevTask.taskData` is undefined, in that case need to update taskdata dependency to previous value-T1048844
            if (isNullOrUndefined(prevTask.taskData) && originalData.taskData &&
            !isNullOrUndefined(prevTask[this.parent.taskFields.dependency])) {
                originalData.taskData[this.parent.taskFields.dependency] = prevTask[this.parent.taskFields.dependency];
            }
            delete prevTask.taskData;
            this.copyTaskData(originalData.ganttProperties, prevTask.ganttProperties);
            delete prevTask.ganttProperties;
            this.copyTaskData(originalData, prevTask);
            const rowIndex: number = this.parent.currentViewData.indexOf(originalData);
            if (isRefreshChart) {
                this.parent.chartRowsModule.refreshRow(rowIndex);
            }
            if (isRefreshGrid) {
                const dataId: number | string = this.resolveCondition<number | string>(
                    this.parent.viewType === 'ProjectView',
                    originalData.ganttProperties.taskId,
                    originalData.ganttProperties.rowUniqueID
                );
                this.parent.treeGrid.setRowData(dataId, originalData);
                const row: Row<Column> = this.parent.treeGrid.grid.getRowObjectFromUID(
                    this.parent.treeGrid.grid.getDataRows()[rowIndex as number].getAttribute('data-uid'));
                row.data = originalData;
            }
        }
    }

    protected resetEditProperties(args?: object): void {
        this.parent.currentEditedArgs = {};
        this.resetValidateArgs();
        this.parent.isOnEdit = false;
        this.parent.predecessorModule.validatedChildItems = [];
        this.parent.isConnectorLineUpdate = false;
        this.parent.editedPredecessorRecords = [];
        this.taskbarMoved = false;
        this.predecessorUpdated = false;
        if (!isNullOrUndefined(this.dialogModule) && (isNullOrUndefined(args) ||
        (!isNullOrUndefined(args) && args['requestType'] === 'beforeSave' && !args['cancel']))) {
            if (this.dialogModule.dialog && !this.dialogModule.dialogObj.isDestroyed) {
                this.dialogModule.dialogObj.hide();
            }
            if (this.dialogModule.dialog && !this.dialogModule.dialogObj.isDestroyed &&
                this.dialogModule.dialogObj['dialogOpen']) {
                this.dialogModule.dialogClose();
            }
        }
        this.parent.hideSpinner();
        this.parent.initiateEditAction(false);
    }

    protected isPredecessorUpdated(data: IGanttData): boolean {
        let isPredecessorUpdated: boolean = false;
        const prevData: IGanttData = this.parent.previousRecords[data.uniqueID];
        // eslint-disable-next-line
        if (prevData && prevData.ganttProperties && prevData.ganttProperties.hasOwnProperty('predecessor')) {
            if (data.ganttProperties.predecessorsName !== prevData.ganttProperties.predecessorsName &&
                !(isNullOrUndefined(data.ganttProperties.predecessorsName) &&
                    isNullOrUndefined(prevData.ganttProperties.predecessorsName))) {
                isPredecessorUpdated = true;
            } else if (isNullOrUndefined(data.ganttProperties.predecessorsName)
                && isNullOrUndefined(prevData.ganttProperties.predecessorsName)
                && this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed']) {
                return isPredecessorUpdated;
            } else {
                const cleanedPredecessors: IPredecessor[] =
                    this.removeImmediateParentDependency(
                        prevData.ganttProperties.predecessor,
                        this.parent
                    );
                this.parent.setRecordValue('predecessor', cleanedPredecessors, data.ganttProperties, true);
            }
        }
        return isPredecessorUpdated;
    }

    /**
     * Method to check need to open predecessor validate dialog
     *
     * @param {IGanttData} data .
     * @returns {boolean} .
     */
    protected isCheckPredecessor(data: IGanttData): boolean {
        let isValidatePredecessor: boolean = false;
        const prevData: IGanttData = this.parent.previousRecords[data.uniqueID];

        if (prevData && this.parent.taskFields.dependency && this.parent.isInPredecessorValidation &&
            this.parent.predecessorModule.getValidPredecessor(data).length > 0) {

            if (this.isTaskbarMoved(data)) {
                isValidatePredecessor = true;
            }
        }
        return isValidatePredecessor;
    }

    protected validateConstraintViolation(editedEventArgs: ITaskbarEditedEventArgs): IValidateArgs {
        const newArgs: IValidateArgs = {};
        this.resetValidateArgs();
        this.parent.currentEditedArgs = newArgs;
        newArgs.cancel = false;
        newArgs.data = editedEventArgs.data;
        newArgs.requestType = 'validateTaskViolation';
        newArgs.violationType = this.parent.constraintViolationType;
        newArgs.validateMode = this.parent.dialogValidateMode;
        newArgs.editEventArgs = editedEventArgs;
        this.parent.actionBeginTask(newArgs);
        return newArgs;
    }

    /**
     *
     * @param {ITaskbarEditedEventArgs} editedEventArgs method to trigger validate predecessor link by dialog
     * @returns {IValidateArgs} .
     */
    protected validateTaskEvent(editedEventArgs: ITaskbarEditedEventArgs): IValidateArgs {
        const newArgs: IValidateArgs = {};
        this.resetValidateArgs();
        this.parent.currentEditedArgs = newArgs;
        newArgs.cancel = false;
        newArgs.data = editedEventArgs.data;
        newArgs.requestType = 'validateLinkedTask';
        newArgs.validateMode = this.parent.dialogValidateMode;
        newArgs.editEventArgs = editedEventArgs;
        this.parent.actionBeginTask(newArgs);
        return newArgs;
    }

    protected validateScheduleValues(fieldNames: string[], ganttData: IGanttData, data: Object): void {
        const ganttObj: Gantt = this.parent;
        if (fieldNames.length > 2) {
            ganttObj.dataOperation.calculateScheduledValues(ganttData, data, false);
        } else if (fieldNames.length > 1) {
            this.validateScheduleByTwoValues(data, fieldNames, ganttData);
        } else {
            this.dialogModule.validateScheduleValuesByCurrentField(fieldNames[0], data[fieldNames[0]], ganttData);
        }
    }
}
