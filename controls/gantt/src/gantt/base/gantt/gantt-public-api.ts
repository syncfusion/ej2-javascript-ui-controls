import { isNullOrUndefined, extend, setValue } from '@syncfusion/ej2-base';
import { IIndex, ISelectedCell } from '@syncfusion/ej2-grids';
import { IGanttData, ITaskData, ITaskbarEditedEventArgs, ITaskAddedEventArgs, IActionBeginEventArgs } from '../interface';
import { TaskFieldsModel } from '../../models/models';
import { RowPosition, TaskType } from '../enum';
import { isAggregateRow, isRemoteData } from '../utils';
import { CriticalPath } from '../../actions/critical-path';
import { GanttLifecycle } from './gantt-lifecycle';

/**
 * The public API surface of `Gantt` that is a thin pass-through to a collaborator module
 * (`editModule`, `undoRedoModule`, `connectorLineEditModule`, `selectionModule`,
 * `rowDragAndDropModule`, `chartRowsModule`, `ganttChartModule`, `timelineModule`, ...) -
 * task CRUD, indent/outdent, undo/redo, zoom, predecessors, dialogs and selection.
 *
 * Depth 5 (top of the abstract chain) - calls down into every layer below it.
 *
 * One layer of the `Gantt` class, not a collaborator. `Gantt` extends this class, so every
 * member below is part of `Gantt` at runtime. See ./gantt.ts for the full chain.
 */
export abstract class GanttPublicApi extends GanttLifecycle {
    /**
     * Splits the taskbar of a specified task into segments based on the given date.
     *
     * @param  {string} taskId - Defines the id of a task to be split.
     * @param  {string} splitDate - Defines in which date the taskbar must be split up.
     * @returns {void} .
     * @public
     */

    public splitTask(taskId: number | string, splitDate: Date | Date[]): void {
        this.isEdit = true;
        this.chartRowsModule.splitTask(taskId, splitDate);
    }

    /**
     * Merge the split taskbar with the given segment indexes.
     *
     * @param  {string} taskId - Defines the id of a task to be split.
     * @param  {string} segmentIndexes - Defines the object array of indexes which must be merged.
     * @returns {void} .
     * @public
     */
    public mergeTask(taskId: number | string, segmentIndexes: { firstSegmentIndex: number, secondSegmentIndex: number }[]): void {
        this.chartRowsModule.mergeTask(taskId, segmentIndexes);
    }

    /**
     * Changes the TreeGrid column positions by field names.
     *
     * @param  {string} fromFName - Defines origin field name.
     * @param  {string} toFName - Defines destination field name.
     * @returns {void} .
     * @public
     */
    public reorderColumns(fromFName: string | string[], toFName: string): void {
        this.treeGrid.reorderColumns(fromFName, toFName);
    }
    /**
     * Method to clear edited collections in gantt set edit flag value
     *
     * @param {boolean} isStart -Defines whether to initiate edit action.
     * @returns {void} .
     * @private
     */
    public initiateEditAction(isStart: boolean): void {
        this.isOnEdit = isStart;
        this.previousRecords = {};
        this.editedRecords = [];
    }
    /**
     * Updates the active/inactive state of one or more tasks programmatically using task
     * id + inactive flag. This method is an id-based bulk variant of
     * `changeTaskInactiveState()`. Delegates to the `inactiveTaskModule`; without the
     * module injected the call is a no-op.
     *
     * @param {object[]} data - Task id/state collection.
     * @param {number | string} data[].id - Task id.
     * @param {boolean} data[].isInActive - Inactive state (true = Inactive, false = Active).
     * @returns {void} .
     * @public
     */
    public updateInActiveTaskStateByID(
        data: Array<{ id: number | string, isInActive: boolean }>): void {
        if (this.inactiveTaskModule) {
            this.inactiveTaskModule.updateInActiveTaskStateByID(data);
        }
    }
    /**
     * Method to set splitter position.
     *
     * @param {string|number} value - Define value to splitter settings property.
     * @param {string} type - Defines name of internal splitter settings property.
     * @returns {void} .
     */
    public setSplitterPosition(value: string | number, type: string): void {
        const tempSplitterSettings: Object = {};
        tempSplitterSettings[type as string] = value;
        if (type === 'position') {
            this.splitterUpdateType = 'position';
        }
        else if (type === 'columnIndex')
        {
            this.splitterUpdateType = 'columnIndex';
        }
        const splitterPosition: string = this.splitterModule.calculateSplitterPosition(
            tempSplitterSettings);
        switch (type) {
        case 'view':
            this.splitterSettings.view = tempSplitterSettings[type as string];
            break;
        case 'columnIndex':
            this.splitterModule['isSplitterResized'] = true;
            this.splitterSettings.columnIndex = tempSplitterSettings[type as string];
            break;
        case 'position':
            this.splitterModule['isSplitterResized'] = true;
            this.splitterSettings.position = tempSplitterSettings[type as string];
            break;
        default:
            break;
        }
        const pane1: HTMLElement = this.splitterModule.splitterObject.element.querySelectorAll('.e-pane')[0] as HTMLElement;
        const pane2: HTMLElement = this.splitterModule.splitterObject.element.querySelectorAll('.e-pane')[1] as HTMLElement;
        this.splitterModule.splitterPreviousPositionGrid = pane1.scrollWidth + 1 + 'px';
        this.splitterModule.splitterPreviousPositionChart = pane2.scrollWidth + 1 + 'px';
        this.splitterModule.splitterObject.paneSettings[0].size = splitterPosition;
        this.splitterModule.splitterObject.paneSettings[1].size = (parseFloat('99.75%') - parseFloat(splitterPosition)) + '%';
        this.splitterModule.triggerCustomResizedEvent();
    }
    /**
     * Expand the records by index value.
     *
     * @param {number[] | number} index - Defines the index of rows to be expand.
     * @returns {void} .
     * @public
     */
    public expandByIndex(index: number[] | number): void {
        if (typeof index === 'number') {
            const args: object = this.contructExpandCollapseArgs(null, index);
            this.ganttChartModule.isExpandCollapseFromChart = true;
            this.ganttChartModule.expandGanttRow(args);
        } else {
            for (let i: number = 0; i < index.length; i++) {
                if (typeof index[i as number] === 'number') {
                    const ind: number = index[i as number];
                    const args: object = this.contructExpandCollapseArgs(null, ind);
                    this.ganttChartModule.isExpandCollapseFromChart = true;
                    this.ganttChartModule.expandGanttRow(args);
                }
            }
        }
    }
    /**
     * Expand the record by task id.
     *
     * @param {number} id - Defines the id of task.
     * @returns {void} .
     * @public
     */
    public expandByID(id: number | string): void {
        if (this.enableVirtualization) {
            this.isExpandPerformed = true;
        }
        const args: object = this.contructExpandCollapseArgs(id);
        this.ganttChartModule.isExpandCollapseFromChart = true;
        this.ganttChartModule.expandGanttRow(args);
    }
    /**
     * Collapse the record by index value.
     *
     * @param {number} index - Defines the index of row.
     * @returns {void} .
     * @public
     */
    public collapseByIndex(index: number): void {
        const args: object = this.contructExpandCollapseArgs(null, index);
        this.ganttChartModule.isExpandCollapseFromChart = true;
        this.ganttChartModule.collapseGanttRow(args);
    }
    /**
     * Collapse the record by id value.
     *
     * @param {number} id - Defines the id of task.
     * @returns {void} .
     * @public
     */
    public collapseByID(id: number | string): void {
        const args: object = this.contructExpandCollapseArgs(id);
        this.ganttChartModule.isExpandCollapseFromChart = true;
        this.ganttChartModule.collapseGanttRow(args);
    }

    /**
     * Method to add record.
     *
     * @param {Object[] | IGanttData | Object} data - Defines record to add.
     * @param {RowPosition} rowPosition - Defines the position of row.
     * @param {number} rowIndex - Defines the row index.
     * @returns {void} .
     * @public
     */
    public addRecord(data?: Object[] | IGanttData | Object, rowPosition?: RowPosition, rowIndex?: number): void {
        if (this.editModule && this.editSettings.allowAdding) {
            if (this.viewType === 'ResourceView') {
                this.editModule.addRowPosition = rowPosition;
                this.editModule.addRowIndex = rowIndex;
                let resources: Object[];
                if (!isNullOrUndefined(data)) {
                    if (this.undoRedoModule && this.undoRedoModule['isUndoRedoPerformed']) {
                        resources = (data as IGanttData).ganttProperties.resourceInfo;
                    }
                    else if (data instanceof Array) {
                        // Multi-record add (keyboard paste): all clones carry the same resource
                        // context on the resourceInfo field, so resolve it from the first item.
                        // Without this, data[resourceInfo] is undefined on the array itself and
                        // the add degrades to position 'Bottom' with no row index, which later
                        // places the records under the Unassigned Task instead of their resource
                        // (resource.md: paste under a resource must stay under that resource).
                        const firstItem: Object = data[0];
                        resources = !isNullOrUndefined(firstItem) && this.taskFields.resourceInfo
                            ? (firstItem as Object)[this.taskFields.resourceInfo as string] as Object[]
                            : null;
                    }
                    else {
                        resources = data[this.taskFields.resourceInfo];
                    }
                }
                let id: string;
                let parentTask: IGanttData;
                if (!isNullOrUndefined(resources) && resources.length) {
                    for (let i: number = 0; i < resources.length; i++) {
                        id = (typeof resources[i as number] === 'object') ? resources[i as number][this.resourceFields.id] :
                            resources[0];
                        parentTask = this.flatData[this.getTaskIds().indexOf('R' + id)];
                        if (parentTask) {
                            break;
                        }
                    }
                    if (parentTask && (parentTask.level === 0 || parentTask.childRecords.length)) {
                        const selectedRecord: IGanttData = this.updatedRecords[rowIndex as number];
                        const dropChildRecord: IGanttData =
                            parentTask.childRecords.filter((record: IGanttData) => record === selectedRecord)[0] || null;
                        if (this.viewType === 'ResourceView' &&  this.undoRedoModule && this.undoRedoModule['isUndoRedoPerformed']) {
                            this.editModule.addRecord(data, rowPosition, rowIndex);
                        }
                        else if (!isAggregateRow(dropChildRecord) && dropChildRecord) {
                            const position: RowPosition = rowPosition === 'Above' || rowPosition === 'Below' ? rowPosition :
                                'Child';
                            if (position === 'Child') {
                                this.editModule.addRecord(data, position, this.getTaskIds().indexOf('R' + id));
                            } else {
                                this.editModule.addRecord(data, position, this.updatedRecords.indexOf(dropChildRecord));
                            }
                        } else {
                            this.editModule.addRecord(data, 'Child', this.getTaskIds().indexOf('R' + id));
                        }
                    } else {
                        this.editModule.addRecord(data, 'Bottom');
                    }
                } else {
                    if (this.undoRedoModule && this.undoRedoModule['isUndoRedoPerformed']) {
                        this.editModule.addRecord(data, rowPosition, rowIndex);
                    }
                    else {
                        this.editModule.addRecord(data, 'Bottom');
                    }
                }
                this.editModule.addRowPosition = null;
                this.editModule.addRowIndex = null;
            } else {
                this.editModule.addRecord(data, rowPosition, rowIndex);
                if (rowPosition === 'Bottom') {
                    this.selectedRowIndex = rowIndex;
                }
            }
        }
    }
    /**
     * Retrieves the current view data, reflecting the latest state after filtering, sorting, and CRUD operations.
     * @returns {Object[]} An array of objects representing the current view data.
     */
    public getCurrentViewData(): Object[] {
        return this.treeGrid.getCurrentViewRecords().map((record: IGanttData) => record.taskData);
    }
    /**
     * Adjusts the width of specified columns to fit their content, preventing wrapping or truncation.
     *
     * Hidden columns are ignored. For initial rendering, call this method during the `dataBound` event.
     *
     * @param { string | string[]} fieldNames - The name(s) of the column(s) to auto-fit. Accepts a single column name or an array of column names.
     * @returns {void} This method does not return a value.
     */
    public autoFitColumns(fieldNames?: string | string[]): void {
        this.treeGrid.autoFitColumns(fieldNames);
    }
    /**
     * To update existing taskId with new unique Id.
     *
     * @param {number | string} currentId - Defines the current Id of the record.
     * @param {number | string} newId - Defines the new Id of the record.
     * @returns {void} .
     */
    public updateTaskId(currentId: number | string, newId: number | string): void {
        if (this.editModule && this.editSettings.allowEditing) {
            this.editModule.updateTaskId(currentId, newId);
        }
    }
    /**
     * Public method to expand particular level of rows.
     *
     * @returns {void} .
     * @param {number} level .
     * @private
     */
    public expandAtLevel(level: number): void {
        if (this.enableVirtualization) {
            this.isExpandCollapseLevelMethod = true;
        }
        this.ganttChartModule.expandAtLevel(level);
    }
    /**
     * To indent the level of selected task to the hierarchical Gantt task.
     *
     * @returns {void} .
     * @public
     */
    public indent(): void {
        if (this.editModule && this.editSettings.allowEditing) {
            this.editModule.indent();
        }
    }
    /**
     * To outdent the level of selected task from the hierarchical Gantt task.
     *
     * @returns {void} .
     * @public
     */
    public outdent(): void {
        if (this.editModule && this.editSettings.allowEditing) {
            this.editModule.outdent();
        }
    }

    /**
     * To retrieve the collection of previously recorded actions. This method returns an object as a collection that holds the following details.
     * `modifiedRecords` - retrieves the modified records.
     * `action` - shows the current performed action such as 'sorting','columnReorder','columnResize','progressResizing','rightResizing','leftResizing','add','delete','search','filtering','zoomIn','zoomOut','zoomToFit','columnState','previousTimeSpan','nextTimeSpan','indent','outdent','rowDragAndDrop','taskbarDragAndDrop','dialogEdit'
     *
     * @returns {Object[]} To get the collection of actions
     * @public
     */
    public getUndoActions(): Object[] {
        if (this.undoRedoModule) {
            // Defensive copy — the caller can no longer mutate the live undo
            // stack through the returned reference.
            return extend([], this.undoRedoModule['getUndoCollection'], [], true) as Object[];
        }
        else {
            return [];
        }
    }

    /**
     * To retrieve the collection of actions to reapply.
     * `modifiedRecords` - retrieves the modified records.
     * `action` - shows the current performed action such as 'sorting','columnReorder','columnResize','progressResizing','rightResizing','leftResizing','add','delete','search','filtering','zoomIn','zoomOut','zoomToFit','columnState','previousTimeSpan','nextTimeSpan','indent','outdent','rowDragAndDrop','taskbarDragAndDrop','dialogEdit'
     *
     * @returns {Object[]} To get the collection of actions
     *
     * @public
     */
    public getRedoActions(): Object[] {
        if (this.undoRedoModule) {
            // Defensive copy — the caller can no longer mutate the live redo
            // stack through the returned reference.
            return extend([], this.undoRedoModule['getRedoCollection'], [], true) as Object[];
        }
        else {
            return [];
        }
    }

    /**
     * Clears the stack collection for undo action.
     *
     * @public
     * @returns {void}
     */
    public clearUndoCollection(): void {
        if (this.undoRedoModule) {
            this.undoRedoModule['getUndoCollection'] = [];
            if (this.toolbarModule) {
                this.toolbarModule.enableItems([this.controlId + '_undo'], false);
            }
        }
    }

    /**
     * Clears the stack collection for redo action.
     *
     * @public
     * @returns {void}
     */
    public clearRedoCollection(): void {
        if (this.undoRedoModule) {
            this.undoRedoModule['getRedoCollection'] = [];
            if (this.toolbarModule) {
                this.toolbarModule.enableItems([this.controlId + '_redo'], false);
            }
        }
    }


    /**
     * Initiates an undo action to revert the most recent change performed.
     *
     * @returns {void} .
     * @public
     */
    public undo(): void {
        if (this.undoRedoModule) {
            this.undoRedoModule['undoAction']();
        }
    }

    /**
     * Initiates a redo action to reapply the most recent undone change performed.
     *
     * @returns {void} .
     * @public
     */
    public redo(): void {
        if (this.undoRedoModule) {
            this.undoRedoModule['redoAction']();
        }
    }
    /**
     * To render the critical path tasks in Gantt.
     *
     * @returns {void} .
     * @param {boolean} isCritical - To checks whether to render critical path or not .
     * @public
     */
    protected showCriticalPath(isCritical: boolean): void {
        if (this.criticalPathModule) {
            this.criticalPathModule.showCriticalPath(isCritical);
            const criticalModule : CriticalPath = this.criticalPathModule;
            this.criticalPathModule.criticalConnectorLine(criticalModule.criticalPathCollection,
                                                          criticalModule.detailPredecessorCollection,
                                                          true, criticalModule.predecessorCollectionTaskIds);
        }
    }
    /**
     * To get all the critical tasks in Gantt.
     *
     * @returns {IGanttData[]} .
     * @public
     */
    public getCriticalTasks(): IGanttData[] {
        if (!isNullOrUndefined(this.criticalPathModule) && this.enableCriticalPath) {
            return this.criticalPathModule.getCriticalTasks();
        }
        else {
            return null;
        }
    }
    /**
     * To perform Zoom in action on Gantt timeline.
     *
     * @returns {void} .
     * @public
     */
    public zoomIn(): void {
        this.timelineModule.processZooming(true);
    }
    /**
     * To perform zoom out action on Gantt timeline.
     *
     * @returns {void} .
     * @public
     */
    public zoomOut(): void {
        this.timelineModule.processZooming(false);
    }
    /**
     * To show all project task in available chart width.
     *
     * @returns {void} .
     * @public
     */
    public fitToProject(): void {
        this.timelineModule.isZoomIn = false;
        this.timelineModule.processZoomToFit();
        this.ganttChartModule.updateScrollLeft(0);
    }
    /**
     * Reorder the rows based on given indexes and position.
     *
     * @param {number[]} fromIndexes - Defines the indexes of the dragged records.
     * @param {number} toIndex - Defines the index where the dragged rows will be dropped.
     * @param {string} position - Defines the position of the dropped row.
     * @returns {void} .
     */
    public reorderRows(fromIndexes: number[], toIndex: number, position: string): void {
        this.rowDragAndDropModule.reorderRows(fromIndexes, toIndex, position);
    }
    /**
     * Method to update record by Index.
     *
     * @param  {number} index - Defines the index of data to modify.
     * @param  {object} data - Defines the data to modify.
     * @returns {void} .
     * @public
     */
    public updateRecordByIndex(index: number, data: Object): void {
        if (this.editModule && this.editSettings.allowEditing) {
            const tasks: TaskFieldsModel = this.taskFields;
            const record: IGanttData = this.updatedRecords.length > 0 ?
                !isNullOrUndefined(this.updatedRecords[index as number]) ? this.updatedRecords[index as number] : null : null;
            if (!isNullOrUndefined(record)) {
                data[tasks.id] = record[tasks.id];
                this.editModule.updateRecordByID(data);
            }
        }
    }

    /**
     * Updates the rollup state of one or more task records.
     *
     * @param {object[]} rollupTasks - Defines the collection of task IDs and rollup values to update.
     * @returns {void} .
     * @public
     */
    public updateRollup(rollupTasks: { taskId: string | number; isRollup: boolean }[]): void {
        if (isNullOrUndefined(rollupTasks) || rollupTasks.length === 0) {
            return;
        }
        const tasks: TaskFieldsModel = this.taskFields;
        if (isNullOrUndefined(tasks.isRollup)) {
            return;
        }
        const eventArgs: IActionBeginEventArgs = {};
        eventArgs.requestType = 'beforeSave';
        eventArgs.action = 'rollup';
        eventArgs.cancel = false;
        const resolvedTasks: { record: IGanttData; isRollup: boolean }[] = [];
        for (let i: number = 0; i < rollupTasks.length; i++) {
            const rollupTask: { taskId: string | number; isRollup: boolean } = rollupTasks[i as number];
            if (isNullOrUndefined(rollupTask) || isNullOrUndefined(rollupTask.taskId)) {
                continue;
            }
            const record: IGanttData = this.getRecordByID(rollupTask.taskId.toString());
            if (isNullOrUndefined(record)) {
                continue;
            }
            resolvedTasks.push({ record: record, isRollup: rollupTask.isRollup === true });
        }
        if (resolvedTasks.length === 0) {
            return;
        }
        eventArgs.data = resolvedTasks[0].record;
        const recordsToRefresh: IGanttData[] = [];
        // Create undo/redo entries before values change (same pattern as dialog edit).
        if (this.undoRedoModule && !this.undoRedoModule['isUndoRedoPerformed'] && this['isUndoRedoItemPresent']('Edit')) {
            if (this.undoRedoModule['redoEnabled']) {
                this.undoRedoModule['disableRedo']();
            }
            this.undoRedoModule['createUndoCollection']();
            const details: Object = {};
            details['action'] = 'Edit';
            details['requestType'] = 'methodUpdate';
            details['modifiedRecords'] = extend([], resolvedTasks.map((item: { record: IGanttData }) => item.record), [], true);
            (this.undoRedoModule['getUndoCollection'][this.undoRedoModule['getUndoCollection'].length - 1] as object) = details;
        }
        this.trigger('actionBegin', eventArgs, (arg: IActionBeginEventArgs) => {
            if (arg.cancel) {
                return;
            }
            for (let i: number = 0; i < resolvedTasks.length; i++) {
                const record: IGanttData = resolvedTasks[i as number].record as IGanttData;
                const rollupValue: boolean = resolvedTasks[i as number].isRollup as boolean;
                this.setRecordValue('taskData.' + tasks.isRollup, rollupValue, record);
                this.setRecordValue(tasks.isRollup, rollupValue, record);
                this.setRecordValue('isRollup', rollupValue, record.ganttProperties, true);
                if (recordsToRefresh.indexOf(record) === -1) {
                    recordsToRefresh.push(record);
                }
                const parentRecord: IGanttData = !isNullOrUndefined(record.parentItem) ?
                    this.getRecordByID(record.parentItem.taskId) : null;
                if (!isNullOrUndefined(parentRecord) && recordsToRefresh.indexOf(parentRecord) === -1) {
                    recordsToRefresh.push(parentRecord);
                }
            }
            if (recordsToRefresh.length > 0 && !isNullOrUndefined(this.chartRowsModule)) {
                this.chartRowsModule.refreshRecords(recordsToRefresh);
            }
            eventArgs.requestType = 'save';
            this.trigger('actionComplete', eventArgs);
        });
    }

    /**
     * To add dependency for Task.
     *
     * @param  {number} id - Defines the ID of data to modify.
     * @param  {string} predecessorString - Defines the predecessor string to add.
     * @returns {void} .
     * @public
     */
    public addPredecessor(id: number | string, predecessorString: string): void {
        if (this.connectorLineModule) {
            const ganttRecord: IGanttData = this.connectorLineModule.getRecordByID(id.toString());
            if (this.editModule && !isNullOrUndefined(ganttRecord) && this.editSettings.allowTaskbarEditing) {
                this.connectorLineEditModule.addPredecessor(ganttRecord, predecessorString);
            }
        }
    }
    /**
     * To remove dependency from task.
     *
     * @param  {number} id - Defines the ID of the task from which the dependency will be removed.
     * @returns {void} .
     * @public
     */
    public removePredecessor(id: number | string): void {
        if (this.connectorLineModule) {
            const ganttRecord: IGanttData = this.connectorLineModule.getRecordByID(id.toString());
            if (this.editModule && !isNullOrUndefined(ganttRecord) && this.editSettings.allowTaskbarEditing) {
                this.connectorLineEditModule.removePredecessor(ganttRecord);
            }
        }
    }
    /**
     * To modify current dependency values of Task by task id.
     *
     * @param  {number} id - Defines the ID of data to modify.
     * @param  {string} predecessorString - Defines the predecessor string to update.
     * @returns {void} .
     * @public
     */
    public updatePredecessor(id: number | string, predecessorString: string): void {
        if (this.connectorLineModule) {
            const fieldName: string = this.taskFields.dependency;
            const ganttRecord: IGanttData = this.connectorLineModule.getRecordByID(id.toString());
            if (this.editModule && !isNullOrUndefined(ganttRecord) && this.editSettings.allowTaskbarEditing) {
                const splits: string[] = predecessorString.split(',');
                const maxLimits: number = this.treeGridModule.maxLimits(this.durationUnit);
                const predecessorStringValue: string = this.treeGridModule.updatePredecessorLimits(splits,
                                                                                                   ganttRecord[fieldName as string],
                                                                                                   maxLimits);
                this.connectorLineEditModule.updatePredecessor(ganttRecord, predecessorStringValue);
            }
        }
    }

    /**
     * Method to open Add dialog.
     *
     * @returns {void} .
     * @public
     */
    public openAddDialog(): void {
        if (this.editModule && this.editModule.dialogModule && this.editSettings.allowAdding) {
            this.editModule.dialogModule.openAddDialog();
        }
    }

    /**
     * Method to open Edit dialog.
     *
     * @param {number } taskId - Defines the id of task.
     * @returns {void} .
     * @public
     */
    public openEditDialog(taskId?: number | string): void {
        if (this.editModule && this.editModule.dialogModule && this.editSettings.allowEditing) {
            this.editModule.dialogModule.openEditDialog(taskId);
        }
    }
    /**
     * Method to get predecessor value as string.
     *
     * @param {string} type .
     * @returns {HTMLElement} .
     * @private
     */
    public getPredecessorTextValue(type: string): string {
        let textValue: string;
        switch (type) {
        case 'SS':
            textValue = this.localeObj.getConstant('start') + '-' + this.localeObj.getConstant('start');
            break;
        case 'FF':
            textValue = this.localeObj.getConstant('finish') + '-' + this.localeObj.getConstant('finish');
            break;
        case 'SF':
            textValue = this.localeObj.getConstant('start') + '-' + this.localeObj.getConstant('finish');
            break;
        case 'FS':
            textValue = this.localeObj.getConstant('finish') + '-' + this.localeObj.getConstant('start');
            break;
        }
        return textValue;
    }
    /**
     * Method to perform search action in Gantt.
     *
     * @param {string} keyVal - Defines key value to search.
     * @returns {void} .
     */
    public search(keyVal: string): void {
        if (this.filterModule) {
            this.searchSettings.key = keyVal;
            this.dataBind();
        }
    }

    /**
     * Method to get offset rect value
     *
     * @param {HTMLElement} element .
     * @returns {number} .
     * @hidden
     */
    public getOffsetRect(element: HTMLElement): { top: number, left: number, width?: number, height?: number } {
        if (isNullOrUndefined(element)) {
            return { top: 0, left: 0, width: 0, height: 0 };
        }
        const box: ClientRect = element.getBoundingClientRect();
        const scrollTop: number = window.pageYOffset || document.documentElement.scrollTop
            || document.body.scrollTop;
        const scrollLeft: number = window.pageXOffset || document.documentElement.scrollLeft ||
            document.body.scrollLeft;
        const clientTop: number = document.documentElement.clientTop || document.body.clientTop || 0;
        const clientLeft: number = document.documentElement.clientLeft || document.body.clientLeft || 0;
        const top: number = box.top + scrollTop - clientTop;
        const left: number = this.enableRtl ? box.right + scrollLeft - clientLeft : box.left + scrollLeft - clientLeft;
        return { top: Math.round(top), left: Math.round(left), width: box.width, height: box.height };
    }

    /**
     * Method to expand all the rows of Gantt.
     *
     * @returns {void} .
     * @public
     */
    public expandAll(): void {
        this.ganttChartModule.expandCollapseAll('expand');
    }
    /**
     * Method to update data source.
     *
     * @returns {void} .
     * @param {object[]} dataSource - Defines a collection of data.
     * @param {object} args - Defines the projectStartDate and projectEndDate values.
     * @public
     */
    public updateDataSource(dataSource: Object[], args: object): void {
        this.isDynamicData = true;
        if (!isNullOrUndefined(args)) {
            for (let prop of Object.keys(args)) { // eslint-disable-line
                switch (prop) {
                case 'projectStartDate':
                    this.setProperties({ projectStartDate: args[prop as string] }, true);
                    break;
                case 'projectEndDate':
                    this.setProperties({ projectEndDate: args[prop as string] }, true);
                    break;
                }
            }
        }
        this.ganttChartModule.scrollObject.element.scrollLeft = 0;
        this.dataSource = dataSource;
    }

    /**
     * Method to collapse all the rows of Gantt.
     *
     * @returns {void} .
     * @public
     */
    public collapseAll(): void {
        this.ganttChartModule.expandCollapseAll('collapse');
    }
    /**
     * To set scroll top for chart scroll container.
     *
     * @param {number} scrollTop - Defines scroll top value for scroll container.
     * @returns {void} .
     * @public
     */
    public setScrollTop(scrollTop: number): void {
        this.ganttChartModule.scrollObject.setScrollTop(scrollTop);
    }

    /**
     * Cancels the current edit operation and reverts the changes made during editing.
     *
     * @returns {void} .
     * @public
     */
    public cancelEdit(): void {
        this.isCancelled = true;
        this.closeGanttActions();
    }

    /**
     * Selects a cell by the given index.
     *
     * @param  {IIndex} cellIndex - Defines the row and column indexes.
     * @param  {boolean} isToggle - If set to true, then it toggles the selection.
     * @returns {void} .
     */
    public selectCell(cellIndex: IIndex, isToggle?: boolean): void {
        if (this.selectionModule) {
            this.selectionModule.selectCell(cellIndex, isToggle);
        }
    }

    /**
     * Selects a collection of cells by row and column indexes.
     *
     * @param  {ISelectedCell[]} rowCellIndexes - Specifies the row and column indexes.
     * @returns {void} .
     */
    public selectCells(rowCellIndexes: ISelectedCell[]): void {
        if (this.selectionModule) {
            this.selectionModule.selectCells(rowCellIndexes);
        }
    }
    /**
     * Selects a row by given index.
     *
     * @param  {number} index - Defines the row index.
     * @param  {boolean} isToggle - If set to true, then it toggles the selection.
     * @returns {void} .
     */
    public selectRow(index: number, isToggle?: boolean): void {
        if (this.selectionModule) {
            this.selectionModule.selectRow(index, isToggle);
        }
    }

    /**
     * Selects a collection of rows by indexes.
     *
     * @param  {number[]} records - Defines the collection of row indexes.
     * @returns {void} .
     */
    public selectRows(records: number[]): void {
        if (this.selectionModule) {
            this.selectionModule.selectRows(records);
        }
    }
    /**
     * Method to delete record.
     *
     * @param {number | string } taskDetail - Defines the details of data to delete.
     * @returns {void} .
     * @public
     */
    public deleteRecord(taskDetail: number | string | number[] | string[] | IGanttData | IGanttData[]): void {
        if (this.editModule) {
            this.editModule.deleteRecord(taskDetail);
        }
    }
    /**
     * Enables or disables ToolBar items.
     *
     * @param {string[]} items - Defines the collection of itemID of ToolBar items.
     * @param {boolean} isEnable - Defines the items to be enabled or disabled.
     * @returns {void} .
     */
    public enableItems(items: string[], isEnable: boolean): void {
        if (this.toolbarModule) {
            this.toolbarModule.enableItems(items, isEnable);
        }
    }
    /**
     * Deselects the current selected rows and cells.
     *
     * @returns {void} .
     */
    public clearSelection(): void {
        if (this.selectionModule) {
            this.selectionModule.clearSelection();
        }
    }
    /**
     * @param {ITaskAddedEventArgs | IActionBeginEventArgs} args .
     * @returns {ITaskAddedEventArgs | IActionBeginEventArgs} .
     * @hidden
     */
    public updateDataArgs(args: ITaskAddedEventArgs | IActionBeginEventArgs): ITaskAddedEventArgs | IActionBeginEventArgs {
        if (!Array.isArray(args.data)) {
            const customData: IGanttData[] = [];
            customData.push(args.data);
            setValue('data', customData, args);
        }
        return args;
    }
    /**
     * Method to convert task data to milestone data.
     *
     * @param {string} id - Defines id of record.
     * @returns {void} .
     * @public
     */
    public convertToMilestone(id: string): void {
        const rowData: IGanttData = this.getRecordByID(id);
        if (!isNullOrUndefined(rowData)) {
            const data: Object = extend({}, {}, rowData.taskData, true);
            const taskfields: TaskFieldsModel = this.taskFields;
            if (data[taskfields.startDate]) {
                this.setRecordValue(taskfields.startDate, rowData.ganttProperties.startDate, data, true);
            }
            if (!isNullOrUndefined(taskfields.duration)) {
                data[taskfields.duration] = 0;
            } else {
                data[taskfields.startDate] = new Date(rowData.ganttProperties.startDate);
                data[taskfields.endDate] = new Date(rowData.ganttProperties.endDate);
            }
            if (!isNullOrUndefined(taskfields.work)) {
                data[taskfields.work] = null;
            }
            if (!isNullOrUndefined(taskfields.milestone)) {
                if (data[taskfields.milestone] === false) {
                    data[taskfields.milestone] = true;
                }
            }
            if (!isNullOrUndefined(taskfields.progress)) {
                data[taskfields.progress] = 0;
            }
            if (!isNullOrUndefined(taskfields.child) && data[taskfields.child]) {
                data[taskfields.child] = [];
            }
            if (!isNullOrUndefined(taskfields.parentID) && data[taskfields.parentID]) {
                data[taskfields.parentID] = null;
            }
            if (!isNullOrUndefined(taskfields.segments)) {
                if (isRemoteData(this.dataSource)) {
                    data[taskfields.segments] = [];
                } else {
                    data[taskfields.segments] = null;
                }
            }
            const taskType: TaskType = !isNullOrUndefined(rowData.ganttProperties.taskType) ? rowData.ganttProperties.taskType
                : this.taskType;
            if (taskType === 'FixedWork') {
                if (!isNullOrUndefined(data[taskfields.work])) {
                    data[taskfields.work] = 0;
                }
                else {
                    rowData.ganttProperties.work = 0;
                }
            }
            if (!isNullOrUndefined(this.contextMenuModule) &&
                this.contextMenuModule.isOpen &&
                this.contextMenuModule.item === 'Milestone') {
                if (!isNullOrUndefined(taskfields.dependency)) {
                    data[taskfields.dependency] = null;
                }
                const position: RowPosition = this.editSettings.newRowPosition;
                this.addRecord(data, position, this.selectedRowIndex);
            } else {
                if (!rowData.hasChildRecords && !rowData.ganttProperties.isMilestone) {
                    this.isConvertedMilestone = true;
                    this.updateRecordByID(data);
                    this.isConvertedMilestone = false;
                }
            }
        }
    }
    /**
     * To change the mode of a record.
     *
     * @param {object} data - Use to change the TaskMode either manual, auto or custom.
     * @returns {void} .
     */
    public changeTaskMode(data: Object): void {
        if (this.undoRedoModule && !this.undoRedoModule['isUndoRedoPerformed']) {
            if (this.undoRedoModule['redoEnabled']) {
                this.undoRedoModule['disableRedo']();
            }
            this.undoRedoModule['createUndoCollection']();
            const details: Object = {};
            details['action'] = 'TaskMode';
            details['modifiedRecords'] = extend([], [data], [], true);
            (this.undoRedoModule['getUndoCollection'][this.undoRedoModule['getUndoCollection'].length - 1] as Object) = details;
        }
        const tasks: TaskFieldsModel = this.taskFields;
        const ganttData: IGanttData = this.getRecordByID(data[tasks.id]);
        const ganttProp: ITaskData = ganttData.ganttProperties;
        this.isOnEdit = true;
        this.setRecordValue('isAutoSchedule', !ganttProp.isAutoSchedule, ganttProp, true);
        if (!isNullOrUndefined(this.taskFields.manual)) {
            this.setRecordValue('taskData.' + tasks.manual, !ganttProp.isAutoSchedule, ganttData);
            this.setRecordValue(tasks.manual, !ganttProp.isAutoSchedule, ganttData);
        }
        this.editModule.updateTaskScheduleModes(ganttData);
        const args: ITaskbarEditedEventArgs = {
            data: ganttData
        };
        this.editModule.initiateUpdateAction(args);
    }
}
