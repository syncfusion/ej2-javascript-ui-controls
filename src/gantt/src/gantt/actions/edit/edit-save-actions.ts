import { CriticalPath, UndoRedo } from '../..';
import { IActionBeginEventArgs, IGanttData, IPredecessor, ITaskAddedEventArgs, ITaskData, ITaskDeletedEventArgs, ITaskbarEditedEventArgs, RowDropEventArgs } from '../../base/interface';
import { getTaskData, isRemoteData, updateDates } from '../../base/utils';
import { extend, getValue, isNullOrUndefined, setValue } from '@syncfusion/ej2-base';
import { AdaptorOptions, DataManager, GraphQLAdaptor, ODataAdaptor, ODataV4Adaptor, Query, WebApiAdaptor } from '@syncfusion/ej2-data';
import { NotifyArgs, Row } from '@syncfusion/ej2-grids';
import { EditDeleteRows } from './edit-delete-rows';

/**
 * Save, delete and indent/outdent action completion. Depths 5-6.
 *
 * One layer of the `Edit` class, not a collaborator. `Edit`
 * extends the top of this chain, so every member below is part of
 * `Edit` at runtime. See ./edit.ts for the full chain.
 */
export abstract class EditSaveActions extends EditDeleteRows {
    /**
     * Method for save action success for local and remote data
     *
     * @param {ITaskAddedEventArgs} args .
     * @returns {void} .
     */
    protected saveSuccess(args: ITaskbarEditedEventArgs): void {
        const eventArgs: IActionBeginEventArgs = {};
        if (this.parent.timelineSettings.updateTimescaleView) {
            const tempArray: IGanttData[] = this.parent.editedRecords;
            this.parent.timelineModule.updateTimeLineOnEditing([tempArray], args.action);
        }
        if (this.parent.viewType === 'ResourceView') {
            if (args.action === 'TaskbarEditing' || args.action === 'DrawConnectorLine' || args.action === 'DeleteConnectorLine') {
                this.updateSharedTask(args.data);
            } else if (args.action === 'DialogEditing' || args.action === 'CellEditing'  || args.action === 'methodUpdate') {
                if (this.parent.editModule.dialogModule.isResourceUpdate) {
                    /* eslint-disable-next-line */
                    this.updateResoures(this.parent.editModule.dialogModule.previousResource, args.data.ganttProperties.resourceInfo, args.data);
                    this.updateSharedTask(args.data);
                    this.updateRowIndex();
                    this.isTreeGridRefresh = true;
                } else {
                    this.updateSharedTask(args.data);
                }
            }
            this.parent.editModule.dialogModule.isResourceUpdate = false;
            this.parent.editModule.dialogModule.previousResource = [];
        }
        // method to update the edited parent records
        for (let k: number = 0; k < this.updateParentRecords.length; k++) {
            this.parent.dataOperation.updateParentItems(this.updateParentRecords[k as number]);
        }
        this.updateParentRecords = [];
        const criticalModule: CriticalPath = this.parent.criticalPathModule;
        if (this.parent.enableCriticalPath && criticalModule && criticalModule.criticalPathCollection) {
            criticalModule.showCriticalPath(true);
            criticalModule.criticalConnectorLine(criticalModule.criticalPathCollection, criticalModule.detailPredecessorCollection,
                                                 true, criticalModule.predecessorCollectionTaskIds);
        }
        if (!this.isTreeGridRefresh) {
            if (!this.parent.focusModule['tabElement']['isTab'] && this.parent.editSettings.allowEditing &&
                this.parent.treeGrid.element.getElementsByClassName('e-editedcell').length > 0) {
                if (!this.parent.treeGrid.grid.element.querySelector('form').ej2_instances[0].validate()) {
                    setValue('isEdit', false, this.parent.treeGrid.grid);
                    this.parent.editModule.cellEditModule.isCellEdit = false;
                }
                this.parent.treeGrid.endEdit();
            }
            this.parent.chartRowsModule.refreshRecords(this.parent.editedRecords);
            if (!this.parent.allowTaskbarOverlap && this.parent.showOverAllocation && !(this.parent as any).enableDomVirtualization) {
                this.parent.contentHeight = this.parent['element'].getElementsByClassName('e-content')[0].children[0]['offsetHeight'];
                this.parent.ganttChartModule.chartBodyContent.style.height = this.parent.contentHeight + 'px';
                this.parent.ganttChartModule.renderRangeContainer(this.parent.currentViewData);
            }
            if ((this.parent.isConnectorLineUpdate || (this.parent.undoRedoModule && this.parent.undoRedoModule['currentAction'] &&
            this.parent.undoRedoModule['currentAction']['connectedRecords'])) && !isNullOrUndefined(this.parent.connectorLineEditModule)) {
                this.parent.updatedConnectorLineCollection = [];
                this.parent.connectorLineIds = [];
                this.parent.connectorLineEditModule.refreshEditedRecordConnectorLine(this.parent.editedRecords);
            }
            if (this.parent.ganttChartModule) {
                this.parent.ganttChartModule.reRenderConnectorLines();
            }
        }
        if (!this.parent.editSettings.allowTaskbarEditing || (this.parent.editSettings.allowTaskbarEditing &&
            !this.taskbarEditModule.dependencyCancel)) {
            eventArgs.requestType = 'save';
            eventArgs.data = args.data;
            eventArgs.modifiedRecords = this.parent.editedRecords;
            eventArgs.modifiedTaskData = getTaskData(this.parent.editedRecords, null, null, this.parent);
            // Prevent currentviewdata index update action while allowTaskbarDragAndDrop is enabled- issue-942005
            if (!this.parent.allowTaskbarDragAndDrop && this.parent.rowDragAndDropModule &&
                this.parent.rowDragAndDropModule['dropPosition'] !== 'middleSegment') {
                this.updateRowIndex();
            }
            if (!isNullOrUndefined(args.action)) {
                setValue('action', args.action, eventArgs);
            }
            if (args.action === 'TaskbarEditing') {
                eventArgs.taskBarEditAction = args.taskBarEditAction;
            }
            // Sending argument to trigger the 'dataSourceChanged' & 'dataStateChange' event for Angular Observable data binding:
            // Covers taskbar edit actions, public update method, & contextmenu dependency delete action:
            if (this.parent.dataSource && 'result' in this.parent.dataSource && (args.action === 'ToMilestone' || args.action === 'ToTask' ||
                args.action === 'TaskbarEditing' || args.action === 'DrawConnectorLine' || args.action === 'DeleteConnectorLine' ||
                args.action === 'methodUpdate')) {
                this.parent.treeGrid.grid.renderModule.refresh(eventArgs as NotifyArgs);
            }
            this.endEditAction(args);
            if (args.action === 'TaskbarEditing' || args.action === 'DialogEditing') {
                const treeGridElement: HTMLElement = this.parent.element.querySelector('.e-treegrid');
                const focusedElement: Element = this.parent.element.contains(document.activeElement) ? document.activeElement : null;
                const isToolbarFocused: boolean = !isNullOrUndefined(focusedElement) && !isNullOrUndefined(focusedElement.closest('.e-toolbar'));
                if (!isNullOrUndefined(treeGridElement) && !isToolbarFocused) {
                    treeGridElement.focus();
                    if (!isNullOrUndefined(this.parent.focusModule)) {
                        this.parent.focusModule.setActiveElement(treeGridElement);
                    }
                }
            }
            this.parent.trigger('actionComplete', eventArgs);
            if (this.parent.allowTaskbarDragAndDrop && this.parent.rowDragAndDropModule && this.parent.rowDragAndDropModule['draggedRecord']) {
                this.parent.rowDragAndDropModule['draggedRecord'] = null;
            }
            this.parent['hideLoadingIndicator']();
        } else {
            this.taskbarEditModule.dependencyCancel = false;
            this.resetEditProperties();
            this.parent['hideLoadingIndicator']();
        }
        if (this.parent.viewType === 'ResourceView' && this.isTreeGridRefresh) {
            this.parent.treeGrid.parentData = [];
            this.parent.updatedConnectorLineCollection = [];
            this.parent.connectorLineIds = [];
            this.parent.predecessorModule.createConnectorLinesCollection(this.parent.flatData);
            if (this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed']) {
                this.parent.undoRedoModule['isPreventRowDeselectOnUndoRedo'] = true;
            }
            this.parent.treeGrid.refresh();
            this.isTreeGridRefresh = false;
        }
        this.parent.editedRecords = [];
    }

    protected refreshNewlyAddedRecord(args: ITaskAddedEventArgs, cAddedRecord: IGanttData[]): void {
        if (this.parent.selectionModule && this.parent.allowSelection &&
            (this.parent.selectionSettings.mode === 'Row' || this.parent.selectionSettings.mode === 'Both')) {
            this.parent.staticSelectedRowIndex = this.parent.currentViewData.indexOf(args.data as IGanttData);
        }
        if (this.parent.timelineSettings.updateTimescaleView) {
            let tempArray: IGanttData[] = [];
            if (args.modifiedRecords.length > 0) {
                tempArray = (args.data as IGanttData[]).length > 0 ?
                    extend([], [], args.data as IGanttData[], true) as IGanttData[] : [args.data as IGanttData];                // eslint-disable-next-line
                tempArray.push.apply(tempArray, args.modifiedRecords);
            } else {
                tempArray = (args.data as IGanttData[]).length > 0 ?
                    extend([], [], args.data as IGanttData[], true) as IGanttData[] : [args.data as IGanttData];
            }
            this.parent.timelineModule.updateTimeLineOnEditing([tempArray], args.action);
            // Update task dates based on the configured timezone after the timeline dates are updated during add action
            if (this.parent.timezone && this.parent.timelineModule['performedTimeSpanAction']) {
                this.processStandardDateFields(args.newTaskData, args.newTaskData, this.parent, 'remove');
            }
            if (args.action === 'beforeAdd' && this.parent.timelineModule['performedTimeSpanAction']) {
                this.parent.timelineModule['performedTimeSpanAction'] = false;
            }
        }
        this.addSuccess(args);
        args = this.constructTaskAddedEventArgs(cAddedRecord, args.modifiedRecords, 'add');
        // Sending argument to trigger the 'dataSourceChanged' & 'dataStateChange' event for Angular Observable data binding:
        if (this.parent.dataSource && 'result' in this.parent.dataSource) {
            args.requestType = 'save';
            this.parent.treeGrid.grid.renderModule.refresh(args as NotifyArgs);
        }
        this.parent.treeGrid.refresh();
        this.updateRowIndex();
        this.parent.trigger('actionComplete', args);
        this.parent['hideLoadingIndicator']();
        if (this.dialogModule.dialog && !this.dialogModule.dialogObj.isDestroyed) {
            this.dialogModule.dialogObj.hide();
        }
        this.dialogModule.dialogClose();
        if (this.parent.viewType === 'ResourceView') {
            if (cAddedRecord.length > 1) {
                for (let i: number = 0; i < cAddedRecord.length; i++) {
                    (args.data[i as number] as IGanttData).ganttProperties.sharedTaskUniqueIds.push((args.data[i as number] as IGanttData)
                        .ganttProperties.rowUniqueID);
                    if ((args.data[i as number] as IGanttData).ganttProperties.resourceInfo) {
                        // if ((args.data[i] as IGanttData).ganttProperties.resourceInfo.length > 1) {
                        const resources: Object[] =
                            extend([], [], (args.data[i as number] as IGanttData).ganttProperties.resourceInfo, true) as Object[];
                        resources.splice(0, 1);
                        this.updateResoures([], resources, args.data[i as number] as IGanttData);
                        // }
                    }
                    else {
                        if (!this.parent.undoRedoModule || (this.parent.undoRedoModule && !args.data[i as number]['hasChildRecords'] && this.parent.undoRedoModule['isUndoRedoPerformed'] || !this.parent.undoRedoModule['isUndoRedoPerformed'])) {
                            this.removeChildRecord(args.data[i as number] as IGanttData);
                            this.parent.editModule.checkWithUnassignedTask(args.data[i as number] as IGanttData);
                        }
                    }
                    for (let k: number = 0; k < this.updateParentRecords.length; k++) {
                        this.parent.dataOperation.updateParentItems(this.updateParentRecords[k as number]);
                    }
                    this.updateParentRecords = [];
                }
            }
            else {
                (args.data as IGanttData).ganttProperties.sharedTaskUniqueIds.push((args.data as IGanttData).ganttProperties.rowUniqueID);
                // eslint-disable-next-line
                const ganttData: IGanttData = args.data as IGanttData;
                const ganttProperties: ITaskData = ganttData.ganttProperties;
                const childRecords: IGanttData[] = ganttData.childRecords;
                const undoRedoModule: UndoRedo = this.parent.undoRedoModule;
                const handleResourceUpdate: Function = (resourceInfo: Object[], targetData: IGanttData) => {
                    if (resourceInfo && resourceInfo.length > 1) {
                        const resources: Object[] = extend([], [], resourceInfo, true) as Object[];
                        resources.splice(0, 1);
                        if (undoRedoModule && undoRedoModule['isUndoRedoPerformed']) {
                            this.parent.editModule.addRowIndex = undefined;
                        }
                        this.updateResoures([], resources, targetData);
                    }
                };
                // eslint-disable-next-line
                if (ganttProperties.resourceInfo && ganttProperties.resourceInfo.length) {
                    handleResourceUpdate(ganttProperties.resourceInfo, ganttData);
                } else if (childRecords.length > 0 && childRecords[0].ganttProperties.resourceInfo &&
                    childRecords[0].ganttProperties.resourceInfo.length) {
                    handleResourceUpdate(childRecords[0].ganttProperties.resourceInfo, (args.data as any).childRecords[0] as IGanttData);
                }
                else {
                    if (!this.parent.undoRedoModule || (this.parent.undoRedoModule && !args.data['hasChildRecords'] && this.parent.undoRedoModule['isUndoRedoPerformed'] || !this.parent.undoRedoModule['isUndoRedoPerformed'])) {
                        this.removeChildRecord(args.data as IGanttData);
                        this.parent.editModule.checkWithUnassignedTask(args.data as IGanttData);
                    }
                }
                for (let k: number = 0; k < this.updateParentRecords.length; k++) {
                    this.parent.dataOperation.updateParentItems(this.updateParentRecords[k as number]);
                }
                this.updateParentRecords = [];
            }
        }
    }

    protected initiateDeleteAction(args: ITaskDeletedEventArgs): void {
        this.parent.showSpinner();
        const eventArgs: IActionBeginEventArgs = {};
        eventArgs.requestType = 'beforeDelete';
        eventArgs.data = args.deletedRecordCollection;
        eventArgs.modifiedRecords = args.updatedRecordCollection;
        eventArgs.modifiedTaskData = getTaskData(args.updatedRecordCollection, null, null, this.parent);
        this.parent.trigger('actionBegin', eventArgs, (eventArg: IActionBeginEventArgs) => {
            if (eventArg.cancel) {
                const deleteRecords: IGanttData[] = this.deletedTaskDetails;
                for (let d: number = 0; d < deleteRecords.length; d++) {
                    deleteRecords[d as number].isDelete = false;
                }
                this.deletedTaskDetails = [];
                this.reUpdatePreviousRecords();
                this.parent.initiateEditAction(false);
                this.parent.hideSpinner();
            } else {
                this.parent['showLoadingIndicator']();
                if (isRemoteData(this.parent.dataSource)) {
                    const data: DataManager = this.parent.dataSource as DataManager;
                    if (this.parent.timezone) {
                        (eventArg.modifiedRecords as IGanttData[]).forEach((modifiedRecord: IGanttData) => {
                            updateDates(modifiedRecord, this.parent);
                        });
                    }
                    const updatedData: object = {
                        deletedRecords: getTaskData(eventArg.data as IGanttData[], null, null, this.parent), // to check
                        changedRecords: eventArg.modifiedTaskData
                    };
                    const adaptor: AdaptorOptions = data.adaptor;
                    const query: Query = this.parent.query instanceof Query ? this.parent.query : new Query();
                    if (!(adaptor instanceof WebApiAdaptor || adaptor instanceof ODataAdaptor
                        || adaptor instanceof ODataV4Adaptor || adaptor instanceof GraphQLAdaptor)
                        || data.dataSource.batchUrl) {
                        const crud: Promise<Object> = data.saveChanges(
                            updatedData, this.parent.taskFields.id, null, query) as Promise<Object>;
                        crud.then(() => this.deleteSuccess(args))
                            .catch((e: { result: Object[] }) => this.dmFailure(e as { result: Object[] }, args));
                    } else {
                        const deletedRecords: string = 'deletedRecords';
                        let deletePromise: Promise<any> = Promise.resolve();
                        const keyField: string = this.parent.taskFields.id;
                        for (let i: number = 0; i < updatedData[deletedRecords as string].length; i++) {
                            const record: any = updatedData[deletedRecords as string][i as number];
                            const keyVal: any = record[keyField as string];
                            deletePromise = deletePromise.then(() => data.remove(keyField, keyVal, null, query) as Promise<Object>);
                        }
                        deletePromise.then(() => {
                            const changedRecords: string = 'changedRecords';
                            for (let i: number = updatedData[changedRecords as string].length - 1; i >= 0; i--) {
                                if (updatedData['deletedRecords' as string].some((record: string) =>
                                    record[this.parent.taskFields.id] ===
                                    updatedData[changedRecords as string][i as number][keyField as string])) {
                                    updatedData[changedRecords as string].splice(i as number, 1);
                                }
                            }
                            let updatePromise: Promise<any> = Promise.resolve();
                            for (let i: number = 0; i < updatedData[changedRecords as string].length; i++) {
                                const record: any = updatedData[changedRecords as string][i as number];
                                updatePromise = updatePromise.then(() => data.update(keyField, record, null, query) as Promise<Object>);
                            }
                            updatePromise.then(() => this.deleteSuccess(args))
                                .catch((e: { result: Object[] }) => this.dmFailure(e as { result: Object[] }, args));
                        }).catch((e: { result: Object[] }) => this.dmFailure(e as { result: Object[] }, args));
                    }
                } else {
                    this.deleteSuccess(args);
                }
            }
        });
    }

    protected indentOutdentRow(fromIndexes: number[], toIndex: number, pos: string): void {
        // eslint-disable-next-line
        if (fromIndexes[0] !== toIndex && (pos === 'above' || pos === 'below' || pos === 'child')) {
            if (pos === 'above') {
                this.dropPosition = 'topSegment';
            }
            if (pos === 'below') {
                this.dropPosition = 'bottomSegment';
            }
            if (pos === 'child') {
                this.dropPosition = 'middleSegment';
            }
            let action: string;
            const record: IGanttData[] = [];
            for (let i: number = 0; i < fromIndexes.length; i++) {
                if (this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed'] && this.parent.undoRedoModule['currentAction']) {
                    if (this.parent.undoRedoModule['currentAction']['modifiedRecord']) {
                        record[i as number] = this.parent.undoRedoModule['currentAction']['modifiedRecord'][i as number].data;
                    }
                    else {
                        record[i as number] = this.parent.undoRedoModule['currentAction']['data'][i as number];
                    }
                }
                else {
                    record[i as number] = this.parent.updatedRecords[fromIndexes[i as number]];
                }
            }
            const isByMethod: boolean = true;
            const args: RowDropEventArgs = {
                data: record,
                dropIndex: toIndex,
                dropPosition: this.dropPosition
            };
            if (this.dropPosition === 'middleSegment') {
                action =  'indenting';
            } else if (this.dropPosition === 'bottomSegment') {
                action =  'outdenting';
            }
            const actionArgs: IActionBeginEventArgs = {
                action : action,
                data: record[0],
                cancel: false
            };
            this.parent.trigger('actionBegin', actionArgs, (actionArg: IActionBeginEventArgs) => {
                if (!actionArg.cancel) {
                    this.parent['showLoadingIndicator']();
                    this.reArrangeRows(args, isByMethod);
                } else {
                    this.parent['hideLoadingIndicator']();
                    return;
                }
            });
        } else {
            return;
        }
    }

    protected deleteRow(tasks: IGanttData[]): void {
        let rowItems: IGanttData[] = tasks && tasks.length ? tasks :
            this.parent.selectionModule.getSelectedRecords();
        this.parent.addDeleteRecord = true;
        if (rowItems.length) {
            this.parent.isOnDelete = true;
            rowItems.forEach((item: IGanttData): void => {
                if (this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed']) {
                    let rec: IGanttData;
                    if (this.parent.viewType === 'ProjectView') {
                        rec = this.parent.getRecordByID(item.ganttProperties.taskId);
                    }
                    else {
                        rec = this.parent.flatData[this.parent.taskIds.indexOf((item.hasChildRecords ? 'R' : 'T') + item.ganttProperties.taskId)];
                    }
                    rec.isDelete = true;
                }
                item.isDelete = true;
            });
            if (this.parent.viewType === 'ResourceView' && !tasks.length) {
                rowItems = [];
            }
            if (this.parent.undoRedoModule && !this.parent.undoRedoModule['isUndoRedoPerformed'] && this.parent['isUndoRedoItemPresent']('Delete')) {
                if (this.parent.undoRedoModule['redoEnabled'] && !this.parent.undoRedoModule['isUndoRedoPerformed']) {
                    this.parent.undoRedoModule['disableRedo']();
                    this.parent.undoRedoModule['getUndoCollection'][0] = [];
                }
                if (!this.parent.undoRedoModule['isUndoRedoPerformed']) {
                    this.parent.undoRedoModule['createUndoCollection']();
                }
                const records: Object = {};
                records['action'] = 'Delete';
                records['deletedRecordsDetails'] = [];
                this.parent.undoRedoModule['findPosition'](extend([], [], rowItems, true) as IGanttData[], records, 'deletedRecordsDetails');
                (this.parent.undoRedoModule['getUndoCollection'][this.parent.undoRedoModule['getUndoCollection'].length - 1] as object) = records;
            }
            for (let i: number = 0; i < rowItems.length; i++) {
                const deleteRecord: IGanttData = rowItems[i as number];
                if (this.deletedTaskDetails.indexOf(deleteRecord) !== -1) {
                    continue;
                }
                let deleteItems: IGanttData[] = [deleteRecord];
                if (this.parent.viewType === 'ResourceView' && this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed'] && rowItems[i as number].ganttProperties.resourceInfo && rowItems[i as number].ganttProperties.resourceInfo.length > 1) {
                    deleteItems = [];
                    if (!rowItems[i as number].hasChildRecords) {
                        const id: string = 'T' + rowItems[i as number].ganttProperties.taskId;
                        this.parent.taskIds.reduce(function (acc: string[], j: string, idx: number): string[] {
                            if (j === id) {
                                deleteItems.push(this.parent.flatData[idx as number]);
                            }
                            return acc;
                        }.bind(this), []);
                    }
                }
                for (let j: number = 0; j < deleteItems.length; j++) {
                    const parentTask: IGanttData = this.parent.getParentTask(deleteItems[j as number].parentItem);
                    if (deleteItems[j as number].parentItem) {
                        let childRecord: IGanttData[];
                        if (!isNullOrUndefined(parentTask)) {
                            childRecord = parentTask.childRecords;
                            const filteredRecord: IGanttData[] = childRecord.length === 1 ?
                                childRecord : childRecord.filter((data: IGanttData): boolean => {
                                    return !data.isDelete;
                                });
                            if (filteredRecord.length > 0) {
                                this.parent.dataOperation.updateParentItems(deleteItems[j as number].parentItem);
                            }
                        }
                    }
                    const predecessor: IPredecessor[] = deleteItems[j as number].ganttProperties.predecessor;
                    let canDeletePredecessor: boolean = true;
                    if (this.parent.viewType === 'ResourceView' && parentTask && parentTask.ganttProperties.taskName !==
                        this.parent.localeObj.getConstant('unassignedTask')) {
                        canDeletePredecessor = false;
                    }
                    if (predecessor && predecessor.length && canDeletePredecessor) {
                        this.removePredecessorOnDelete(deleteItems[j as number]);
                    }
                    this.deletedTaskDetails.push(deleteItems[j as number]);
                    if (deleteItems[j as number].hasChildRecords) {
                        this.deleteChildRecords(deleteItems[j as number]);
                    }
                }
            }
            if (this.parent.selectionModule && this.parent.allowSelection) {
                // clear selection
                this.parent.selectionModule.clearSelection();
            }
            const delereArgs: ITaskDeletedEventArgs = {};
            delereArgs.deletedRecordCollection = this.deletedTaskDetails;
            delereArgs.updatedRecordCollection = this.parent.editedRecords;
            delereArgs.cancel = false;
            delereArgs.action = 'delete';
            this.initiateDeleteAction(delereArgs);
            this.parent.isOnDelete = false;
        }
        if (!isNullOrUndefined(this.parent.toolbarModule)) {
            this.parent.toolbarModule.refreshToolbarItems();
        }
    }

    /**
     * indent a selected record
     *
     * @returns {void} .
     */
    public indent(): void {
        const index: number = this.parent.selectedRowIndex;
        const isSelected: boolean = this.parent.selectionModule.selectedRowIndexes.length === 1 ||
            this.resolveCondition(
                this.parent.selectionModule.getSelectedRowCellIndexes().length === 1,
                true,
                false
            );
        let dropIndex: number;
        const prevRecord: IGanttData = this.parent.updatedRecords[this.parent.selectionModule.getSelectedRowIndexes()[0] - 1];
        const selectedRecord: IGanttData = this.parent.selectionModule.getSelectedRecords()[0];
        if (!this.parent.editSettings.allowEditing || index === 0 || index === -1 || !isSelected ||
            this.parent.viewType === 'ResourceView' || !isNullOrUndefined(this.parent.updatedRecords[index as number]) && this.parent.updatedRecords[index as number].level - prevRecord.level === 1) {
            return;
        } else {
            if (prevRecord.level - selectedRecord.level === 0) {
                dropIndex = this.parent.selectionModule.getSelectedRowIndexes()[0] - 1;
            } else {
                dropIndex = this.getPrevRecordIndex();
            }
            this.indentOutdentRow([this.parent.selectionModule.getSelectedRowIndexes()[0]], dropIndex, 'child');
        }
    }

    /**
     * To perform outdent operation for selected row
     *
     * @returns {void} .
     */
    public outdent(): void {
        const index: number = this.parent.selectionModule.getSelectedRowIndexes()[0];
        let dropIndex: number;
        const isSelected: boolean = this.parent.selectionModule.selectedRowIndexes.length === 1 ||
            this.resolveCondition(
                this.parent.selectionModule.getSelectedRowCellIndexes().length === 1,
                true,
                false
            );
        if (!this.parent.editSettings.allowEditing || index === -1 || index === 0 || !isSelected ||
            this.parent.viewType === 'ResourceView' || this.parent.updatedRecords[index as number].level === 0) {
            return;
        } else {
            const thisParent: IGanttData = this.parent.getTaskByUniqueID((this.parent.selectionModule.getSelectedRecords()[0] as
                IGanttData).parentItem.uniqueID);
            dropIndex = this.parent.updatedRecords.indexOf(thisParent);
            this.indentOutdentRow([index], dropIndex, 'below');
        }
    }

    protected updateNewRecord(cAddedRecord: IGanttData[], args: ITaskAddedEventArgs): void {
        cAddedRecord.forEach((record: IGanttData) => {
            if (record.level === 0) {
                this.parent.treeGrid.parentData.splice(0, 0, record);
                const tempData: ITaskData[] = getValue('dataOperation.dataArray', this.parent);
                tempData.splice(0, 0, record.taskData);
            }
            this.updateTreeGridUniqueID(record, 'add');
        });
        this.updateTreeGridUniqueID(cAddedRecord as IGanttData, 'add');
        this.refreshNewlyAddedRecord(args, cAddedRecord);
        const objCollection: Object = {};
        this.addNewUndoCollection(objCollection, args);
        this._resetProperties();
    }

    /* eslint-disable-next-line */
    protected dmSuccess(e: any, args: ITaskbarEditedEventArgs): void {
        this.updateEditedFields(e);
        this.saveSuccess(args);
        this.remoteCrud = false;
        if (this.parent.focusModule['tabElement']['isTab']) {
            const  editState: boolean = this.parent.treeGrid.grid.isEdit;
            this.parent.treeGrid.grid.isEdit = false;
            if (this.parent.element.querySelectorAll('.e-editedcell').length === 0) {
                this.parent.treeGrid.editCell(this.parent.ganttChartModule.focusedRowIndex, this.parent.focusModule['tabElement']['column']);
            }
            this.parent.focusModule['tabElement'] = Object.assign({}, this.parent.focusModule['tabElement'], { isTab: false });
            this.parent.treeGrid.grid.isEdit = editState;
        }
    }
}
