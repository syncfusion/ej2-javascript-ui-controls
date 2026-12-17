import { RowPosition } from '../../base/enum';
import { Gantt } from '../../base/gantt';
import { IGanttData, IPredecessor, ITaskbarEditedEventArgs, RowDropEventArgs } from '../../base/interface';
import { getTaskData, isRemoteData, isAggregateRow } from '../../base/utils';
import { ColumnModel } from '../../models/column';
import { TaskFieldsModel } from '../../models/models';
import { extend, isNullOrUndefined, isUndefined } from '@syncfusion/ej2-base';
import { AdaptorOptions, DataManager, GraphQLAdaptor, ODataAdaptor, ODataV4Adaptor, Query, WebApiAdaptor } from '@syncfusion/ej2-data';
import { ReturnType, Row } from '@syncfusion/ej2-grids';
import { EditIndentOutdent } from './edit-indent-outdent';

/**
 * Refreshing a record by id, and position validation. Depth 3.
 *
 * One layer of the `Edit` class, not a collaborator. `Edit`
 * extends the top of this chain, so every member below is part of
 * `Edit` at runtime. See ./edit.ts for the full chain.
 */
export abstract class EditRecordRefresh extends EditIndentOutdent {
    /**
     * Method to update record with new values.
     *
     * @param {Object} data - Defines new data to update.
     * @returns {void} .
     */
    public updateRecordByID(data: Object): void {
        if (this.parent.enableImmutableMode && this.parent.editSettings.allowEditing &&
            this.parent.treeGrid.element.getElementsByClassName('e-editedcell').length > 0) {
            this.parent.treeGrid.endEdit();
        }
        if (!this.parent.readOnly) {
            const tasks: TaskFieldsModel = this.parent.taskFields;
            if (isNullOrUndefined(data) || isNullOrUndefined(data[tasks.id])) {
                return;
            }
            const targetRecord: IGanttData = this.parent.getRecordByID(data[tasks.id]);
            if (isAggregateRow(targetRecord)) {
                return;
            }
            const ganttData: IGanttData = this.parent.viewType === 'ResourceView' ?
                this.parent.flatData[this.parent.getTaskIds().indexOf((data['hasChildRecords'] ? 'R' : 'T') + data[tasks.id])] : this.parent.getRecordByID(data[tasks.id]);
            if (!isNullOrUndefined(ganttData[tasks.milestone])) {
                if (ganttData[tasks.milestone] === true) {
                    ganttData[tasks.milestone] = false;
                }
            }
            if (this.parent.undoRedoModule && !this.parent.undoRedoModule['isUndoRedoPerformed'] && this.parent['isUndoRedoItemPresent']('Edit') && ganttData) {
                this.parent.undoRedoModule['createUndoCollection']();
                const details: Object = {};
                details['requestType'] = ((this.parent.contextMenuModule && this.parent.contextMenuModule.item) ? this.parent.contextMenuModule.item : 'methodUpdate');
                details['modifiedRecords'] = extend([], [ganttData], [], true);
                (this.parent.undoRedoModule['getUndoCollection'][this.parent.undoRedoModule['getUndoCollection'].length - 1] as object) = details;
            }
            if (!isNullOrUndefined(this.parent.editModule) && ganttData) {
                this.parent.isOnEdit = true;
                this.validateUpdateValues(data, ganttData, true);
                if (this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed']) {
                    if (this.parent.viewType === 'ProjectView' && data['ganttProperties'].predecessor && ganttData['ganttProperties'].predecessor) {
                        for (let i: number = 0; i < data['ganttProperties'].predecessor.length; i++) {
                            const isValid: IPredecessor[] = ganttData.ganttProperties.predecessor.filter((pred: IPredecessor) => {
                                if ((pred.from === data['ganttProperties'].predecessor[i as number].from &&
                                     pred.to === data['ganttProperties'].predecessor[i as number].to
                                     && data['ganttProperties'].predecessor[i as number].offset !== pred.offset)) {
                                    const record: IGanttData = this.parent.flatData[this.parent.ids.indexOf(pred.to)];
                                    const changeValue: IPredecessor[] = record.ganttProperties.predecessor.filter((pred: IPredecessor) => {
                                        return (pred.from === data['ganttProperties'].predecessor[i as number].from && pred.to === data['ganttProperties'].predecessor[i as number].to);
                                    });
                                    changeValue[0].offset = data['ganttProperties'].predecessor[i as number].offset;
                                }
                                return pred.from !== data['ganttProperties'].predecessor[i as number].from && pred.from !== data['ganttProperties'].predecessor[i as number].to;
                            });
                            if (isValid.length > 0) {
                                for (let j: number = 0; j < isValid.length; j++) {
                                    const record: IGanttData = this.parent.flatData[this.parent.ids.indexOf(isValid[j as number].from)];
                                    for (let k: number = 0; k < record.ganttProperties.predecessor.length; k++) {
                                        if (record.ganttProperties.predecessor[k as number].from === isValid[j as number].from &&
                                            record.ganttProperties.predecessor[k as number].to === isValid[j as number].to) {
                                            record.ganttProperties.predecessor.splice(k, 1);
                                            break;
                                        }
                                    }
                                }
                                break;
                            }
                        }
                    }
                    else if (!data['ganttProperties'].predecessor && ganttData.ganttProperties.predecessor) {
                        for (let i: number = 0; i < ganttData.ganttProperties.predecessor.length; i++) {
                            let id: string;
                            if (ganttData.ganttProperties.taskId.toString() === ganttData.ganttProperties.predecessor[i as number].from) {
                                id = ganttData.ganttProperties.predecessor[i as number].to;
                            }
                            else {
                                id = ganttData.ganttProperties.predecessor[i as number].from;
                            }
                            const parentRec: IGanttData = this.parent.flatData[this.parent.ids.indexOf(id)];
                            if (!isNullOrUndefined(parentRec) && !isNullOrUndefined(parentRec.ganttProperties) &&
                                            !isNullOrUndefined(parentRec.ganttProperties.predecessor)) {
                                for (let j: number = 0; j < parentRec.ganttProperties.predecessor.length; j++) {
                                    if (parentRec.ganttProperties.predecessor[j as number].from ===
                                        ganttData.ganttProperties.predecessor[i as number].from &&
                                        parentRec.ganttProperties.predecessor[j as number].to ===
                                        ganttData.ganttProperties.predecessor[i as number].to) {
                                        parentRec.ganttProperties.predecessor.splice(j, 1);
                                    }
                                }
                            }
                        }
                    }
                    ganttData.ganttProperties.resourceInfo = data['ganttProperties'].resourceInfo;
                    ganttData[this.parent.taskFields.resourceInfo] = data[this.parent.taskFields.resourceInfo];
                    ganttData['taskData'][this.parent.taskFields.resourceInfo] = data['taskData'][this.parent.taskFields.resourceInfo];
                    this.parent.setRecordValue('resourceNames', data['ganttProperties'].resourceNames, ganttData.ganttProperties, true);
                    this.parent.setRecordValue('predecessorsName', data['ganttProperties'].predecessorsName, ganttData.ganttProperties, true);
                    if (this.parent.taskFields.dependency) {
                        this.parent.setRecordValue(this.parent.taskFields.dependency, data[this.parent.taskFields.dependency], ganttData);
                    }
                    this.parent.setRecordValue('predecessor', data['ganttProperties'].predecessor, ganttData.ganttProperties, true);
                }
                if (data[this.parent.taskFields.resourceInfo]) {
                    if (ganttData.ganttProperties.duration === 0 &&
                        (ganttData.ganttProperties.taskType !== 'FixedWork' || this.parent['isConvertedMilestone'])) {
                        this.parent.dataOperation.updateWorkWithDuration(ganttData);
                    }
                    if (!this.parent.undoRedoModule || !this.parent.undoRedoModule['isUndoRedoPerformed']) {
                        this.updateResourceRelatedFields(ganttData, 'resource');
                    }
                    this.parent.dateValidationModule.calculateEndDate(ganttData);
                }
                const keys: string[] = Object.keys(data);
                if (keys.indexOf(tasks.startDate) !== -1 || keys.indexOf(tasks.endDate) !== -1 ||
                    keys.indexOf(tasks.duration) !== -1) {
                    this.parent.dataOperation.calculateScheduledValues(ganttData, ganttData.taskData, false);
                }
                if (keys.indexOf(tasks.baselineDuration) !== -1) {
                    this.parent.dataOperation.calculateScheduledValuesforBaseline(ganttData, ganttData.taskData, false);
                }
                this.parent.dataOperation.updateWidthLeft(ganttData);
                if (!isUndefined(data[this.parent.taskFields.dependency]) &&
                    data[this.parent.taskFields.dependency] !== ganttData.ganttProperties.predecessorsName) {
                    this.parent.connectorLineEditModule.updatePredecessor(
                        ganttData, data[this.parent.taskFields.dependency]);
                } else {
                    const args: ITaskbarEditedEventArgs = {} as ITaskbarEditedEventArgs;
                    args.data = ganttData;
                    if (!(this.parent['isConvertedMilestone'] || (this.parent.contextMenuModule &&
                        this.parent.contextMenuModule.isOpen && this.parent.contextMenuModule.item === 'ToTask'))) {
                        args.action = 'methodUpdate';
                    }
                    this.parent.editModule.initiateUpdateAction(args);
                }
            }
        }
    }

    /**
     * Method to validateTaskPosition.
     *
     * @param {Object | object[] } data - Defines the new data to add.
     * @param {RowPosition} rowPosition - Defines the position of row.
     * @param {number} rowIndex - Defines the row index.
     * @param {IGanttData} cAddedRecord - Defines the single data to validate.
     * @returns {void} .
     * @private
     */
    public validateTaskPosition(data?: Object | object[], rowPosition?: RowPosition, rowIndex?: number, cAddedRecord?: IGanttData[]): void {
        const selectedRowIndex: number = isNullOrUndefined(rowIndex) || isNaN(parseInt(rowIndex.toString(), 10)) ?
            this.parent.selectionModule ?
                (this.parent.selectionSettings.mode === 'Row' || this.parent.selectionSettings.mode === 'Both') &&
                this.parent.selectionModule.selectedRowIndexes.length === 1 ?
                    this.parent.selectionModule.selectedRowIndexes[0] :
                    this.parent.selectionSettings.mode === 'Cell' &&
                    this.parent.selectionModule.getSelectedRowCellIndexes().length === 1 ?
                        this.parent.selectionModule.getSelectedRowCellIndexes()[0].rowIndex : null : null : rowIndex;
        this.addRowSelectedItem = isNullOrUndefined(selectedRowIndex) ? null : this.parent.updatedRecords[selectedRowIndex as number];
        rowPosition = isNullOrUndefined(rowPosition) ? this.parent.editSettings.newRowPosition : rowPosition;
        data = isNullOrUndefined(data) ? this.createNewRecord() : data;
        if (((isNullOrUndefined(selectedRowIndex) || selectedRowIndex < 0 ||
            isNullOrUndefined(this.addRowSelectedItem)) && (rowPosition === 'Above'
                || rowPosition === 'Below'
                || rowPosition === 'Child')) || !rowPosition || (rowPosition !== 'Above'
                    && rowPosition !== 'Below'
                    && rowPosition !== 'Child' && rowPosition !== 'Top' &&
                    rowPosition !== 'Bottom')) {
            rowPosition = 'Top';
        }
        let level: number = 0;
        let parentItem: IGanttData;
        switch (rowPosition) {
        case 'Top':
        case 'Bottom':
            if (this.parent.viewType === 'ResourceView') {
                level = 1;
            } else {
                level = 0;
            }
            break;
        case 'Above':
        case 'Below':
            level = this.addRowSelectedItem.level;
            parentItem = this.parent.getParentTask(this.addRowSelectedItem.parentItem);
            break;
        case 'Child':
            level = this.addRowSelectedItem.level + 1;
            parentItem = this.addRowSelectedItem;
            break;
        }
        if (!this.parent.undoRedoModule || !this.parent.undoRedoModule['isUndoRedoPerformed']) {
            this.prepareNewlyAddedData(data, rowPosition);
        }
        const AddRecord: IGanttData = (this.updateNewlyAddedDataBeforeAjax(data, level, rowPosition, parentItem, rowIndex));
        cAddedRecord.push(AddRecord);
    }

    /**
     * @returns {void} .
     * @param {RowDropEventArgs} args .
     * @param {boolean} isDrag .
     * @private
     */
    public refreshRecord(args: RowDropEventArgs, isDrag?: boolean): void {
        if (isRemoteData(this.parent.dataSource)) {
            const data: DataManager = this.parent.dataSource as DataManager;
            const updatedData: object = {
                changedRecords: getTaskData(this.parent.editedRecords, null, null, this.parent)
            };
            const queryValue: Query = this.resolveQuery(this.parent.query);
            let crud: Promise<Object> = null;
            const adaptor: AdaptorOptions = data.adaptor;
            if (!(adaptor instanceof WebApiAdaptor || adaptor instanceof ODataAdaptor
                || adaptor instanceof ODataV4Adaptor || adaptor instanceof GraphQLAdaptor)
                || data.dataSource.batchUrl) {
                crud = data.saveChanges(updatedData, this.parent.taskFields.id, null, queryValue) as Promise<Object>;
            } else {
                const changedRecordsKey: string = 'changedRecords';
                const records: any = updatedData[changedRecordsKey as string];
                if (records instanceof Array) {
                    const idField: string = this.parent.taskFields.id as string;
                    let chain: Promise<any> = Promise.resolve();
                    const results: any[] = [];

                    for (const record of records) {
                        const key: any = record[idField as string];
                        chain = chain.then(() => {
                            return (data.update(idField, record, null, queryValue) as Promise<Object>)
                                .then((res: any) => {
                                    results.push(res);
                                    return res;
                                });
                        });
                    }
                    chain.then(() => {
                        this.indentSuccess({ changedRecords: results }, args, isDrag);
                    }).catch((e: { result: Object[] }) => this.indentFailure(e as { result: Object[] }));
                } else {
                    const keyVal: any = records ? records[this.parent.taskFields.id] : null;
                    crud = data.update(this.parent.taskFields.id, records, keyVal, queryValue) as Promise<Object>;
                }
            }
            if (!isNullOrUndefined(crud)) {
                crud.then((e: ReturnType) => this.indentSuccess(e, args, isDrag))
                    .catch((e: { result: Object[] }) => this.indentFailure(e as { result: Object[] }));
            }
        } else {
            this.indentOutdentSuccess(args, isDrag);
        }
    }

    /**
     * @param {IGanttData} updateRecord .
     * @returns {void} .
     * @private
     */
    public checkWithUnassignedTask(updateRecord: IGanttData): void {
        let unassignedTasks: IGanttData = null;
        // Block for check the unassigned task.
        for (let i: number = 0; i < this.parent.flatData.length; i++) {
            if (this.parent.flatData[i as number].ganttProperties.taskName === this.parent.localeObj.getConstant('unassignedTask')) {
                unassignedTasks = this.parent.flatData[i as number];
            }
        }
        if (!isNullOrUndefined(unassignedTasks)) {
            this.addNewRecord(updateRecord, unassignedTasks);
            this.isFlatDataHaveUnAsignedTask = true;
        } else {
            // Block for create the unassigned task.
            const unassignTaskObj: Object = {};
            unassignTaskObj[this.parent.taskFields.id] = 0;
            unassignTaskObj[this.parent.taskFields.name] = this.parent.localeObj.getConstant('unassignedTask');
            const beforeEditStatus: boolean = this.parent.isOnEdit;
            this.parent.isOnEdit = false;
            const cAddedRecord: IGanttData = this.parent.dataOperation.createRecord(unassignTaskObj, 0);
            this.parent.isOnEdit = beforeEditStatus;
            this.addRecordAsBottom(cAddedRecord);
            const parentRecord: IGanttData = this.parent.flatData[this.parent.flatData.length - 1];
            const index: number = this.parent.flatData.indexOf(parentRecord);
            const childIndex: number = (index + 1) + parentRecord.childRecords.length;
            updateRecord.index = childIndex;
            updateRecord.level = parentRecord.level + 1;
            this.addNewRecord(updateRecord, parentRecord);
        }
        const updatedData: IGanttData = this.parent.currentViewData.filter((data: IGanttData) => {
            return (!isAggregateRow(data) && data.ganttProperties.taskId === updateRecord.ganttProperties.taskId &&
                (data.hasChildRecords === updateRecord.hasChildRecords));
        })[0];
        updateRecord.parentItem = updatedData.parentItem;
        updateRecord.parentUniqueID = updatedData.parentUniqueID;
    }

    /**
     * Method to update default edit params and editors for Gantt
     *
     * @returns {void} .
     */
    protected updateDefaultColumnEditors(): void {
        const customEditorColumns: string[] =
            [this.parent.taskFields.id, this.parent.taskFields.progress, this.parent.taskFields.resourceInfo,
                this.parent.taskFields.type, 'taskType'];
        for (let i: number = 0; i < customEditorColumns.length; i++) {
            if (!isNullOrUndefined(customEditorColumns[i as number]) && customEditorColumns[i as number].length > 0) {
                const column: ColumnModel = this.parent.getColumnByField(customEditorColumns[parseInt(i.toString(), 10)],
                                                                         this.parent.treeGridModule.treeGridColumns);
                if (column) {
                    if (column.field === this.parent.taskFields.id) {
                        this.updateIDColumnEditParams(column);
                    } else if (column.field === this.parent.taskFields.progress && isNullOrUndefined(column.edit)) {
                        this.updateProgessColumnEditParams(column);
                    } else if (column.field === this.parent.taskFields.resourceInfo) {
                        this.updateResourceColumnEditor(column);
                    } else if (column.field === this.parent.taskFields.type || column.field === 'taskType') {
                        this.updateTaskTypeColumnEditor(column);
                    }
                }
            }
        }
    }
}
