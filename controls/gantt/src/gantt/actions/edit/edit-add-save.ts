import { RowPosition } from '../../base/enum';
import { Gantt } from '../../base/gantt';
import { IActionBeginEventArgs, IGanttData, ITaskAddedEventArgs, ITaskData, ITaskbarEditedEventArgs } from '../../base/interface';
import { getTaskData, isCountRequired, isRemoteData } from '../../base/utils';
import { TaskFieldsModel } from '../../models/models';
import { extend, getValue, isNullOrUndefined } from '@syncfusion/ej2-base';
import { AdaptorOptions, DataManager, GraphQLAdaptor, ODataAdaptor, ODataV4Adaptor, Query, WebApiAdaptor } from '@syncfusion/ej2-data';
import { ReturnType } from '@syncfusion/ej2-grids';
import { EditSaveActions } from './edit-save-actions';

/**
 * The two large entry points: addRecord and initiateSaveAction. Depth 7.
 *
 * One layer of the `Edit` class, not a collaborator. `Edit`
 * extends the top of this chain, so every member below is part of
 * `Edit` at runtime. See ./edit.ts for the full chain.
 */
export abstract class EditAddSave extends EditSaveActions {
    /**
     * Method to add new record.
     *
     * @param {Object[] | Object} data - Defines the new data to add.
     * @param {RowPosition} rowPosition - Defines the position of row.
     * @param {number} rowIndex - Defines the row index.
     * @returns {void} .
     * @private
     */
    public addRecord(data?: Object[] | Object, rowPosition?: RowPosition, rowIndex?: number): void {
        const tempTaskID: string = this.parent.taskFields.id;
        if (this.parent.editModule && this.parent.editSettings.allowAdding) {
            this.parent.isDynamicData = true;
            this.parent.treeGrid['isAddedFromGantt'] = true;
            this.parent.isOnAdded = true;
            const cAddedRecord: IGanttData[] = [];
            if (isNullOrUndefined(data)) {
                this.validateTaskPosition(data, rowPosition, rowIndex, cAddedRecord);
            }
            else if (data instanceof Array) {
                if (this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed']) {
                    let addData: Object[] | Object = data;
                    let addIndex: number = rowIndex;
                    if (this.parent.viewType === 'ResourceView') {
                        if (data[0]['position'] === 'below') {
                            rowPosition = 'Below';
                        }
                        else if (data[0]['position'] === 'above') {
                            rowPosition = 'Above';
                        }
                        else if (data[0]['position'] === 'child') {
                            rowPosition = 'Child';
                        }
                        addIndex = this.parent.taskIds.indexOf(data[0]['id'].toString());
                        addData = data[0]['data'];
                    }
                    this.validateTaskPosition(addData, rowPosition, addIndex, cAddedRecord);
                }
                else {
                    // Spec: addRecords-hierarchy — Insert each top-level record through the
                    // existing pipeline, then recursively insert its nested descendants as
                    // 'Child' of the newly added record. validateTaskPosition('Child') performs
                    // the full parent linkage (parentItem/parentId/childRecords/taskData[child])
                    // via updateNewlyAddedDataBeforeAjax + recordCollectionUpdate, so the pasted
                    // tree matches the source hierarchy. All insertion happens inside this one
                    // addRecord call, so the single treeGrid.refresh() in refreshNewlyAddedRecord
                    // (edit-save-actions.ts:163) still runs exactly once for the whole batch.
                    const consumedByParentLink: Object[] = [];
                    for (let i: number = 0; i < data.length; i++) {
                        if (consumedByParentLink.indexOf(data[i as number]) !== -1) {
                            continue;
                        }
                        const addedParent: IGanttData[] = [];
                        this.validateTaskPosition(data[i as number], rowPosition, rowIndex, addedParent);
                        for (let j: number = 0; j < addedParent.length; j++) {
                            cAddedRecord.push(addedParent[j as number]);
                        }
                        if (addedParent.length) {
                            const newParentIndex: number = (this.parent.updatedRecords as IGanttData[]).indexOf(addedParent[0]);
                            this.addRecordHierarchy(addedParent[0], newParentIndex, cAddedRecord);
                            // Spec: addRecords-hierarchy — self-referential batch support. Any later
                            // record in this batch whose taskFields.parentID references this newly
                            // added record is inserted as its 'Child' instead of a flat sibling.
                            this.addSelfReferentialChildren(
                                addedParent[0], data, i + 1, cAddedRecord, consumedByParentLink);
                        }
                    }
                }
            }
            else if (typeof (data) === 'object') {
                this.validateTaskPosition(data, rowPosition, rowIndex, cAddedRecord);
            }
            else {
                return;
            }
            let args: ITaskAddedEventArgs = {};
            args = this.constructTaskAddedEventArgs(cAddedRecord, this.parent.editedRecords, 'beforeAdd');
            if (!isNullOrUndefined(rowPosition)) {
                args.rowPosition = rowPosition;
            }
            if (this.parent.undoRedoModule && !this.parent.undoRedoModule['isUndoRedoPerformed'] && this.parent['isUndoRedoItemPresent']('Add')) {
                if (this.parent.undoRedoModule['redoEnabled']) {
                    this.parent.undoRedoModule['disableRedo']();
                }
                this.parent.undoRedoModule['createUndoCollection']();
            }
            const originalTaskData: Object = extend({}, {}, args.newTaskData, true);
            // Update task dates based on the configured timezone before actionBegin is triggered
            if (this.parent.timezone) {
                this.processStandardDateFields(args.newTaskData, args.newTaskData, this.parent, 'remove');
            }
            this.processCustomDateColumns(args.newTaskData, args.newTaskData, this.parent, 'remove');
            const timezoneAdjustedTaskData: Object = extend({}, {}, args.newTaskData, true);
            this.parent.trigger('actionBegin', args, (args: ITaskAddedEventArgs) => {
                this.parent.previousRecords = {};
                if (this.parent.inactiveTaskModule) {
                    this.parent.inactiveTaskModule.resetDateSnapshots();
                }
                const tasks: TaskFieldsModel = this.parent.taskFields;
                let ganttData: IGanttData;
                if (this.parent.timezone) {
                    // Restore original task date values if they were not modified in actionBegin
                    // If the customer updates a date in actionBegin, preserve the modified value
                    const dateFields: string[] = [tasks.startDate, tasks.endDate,
                        tasks.baselineStartDate, tasks.baselineEndDate
                    ];
                    for (const field of dateFields) {
                        // eslint-disable-next-line
                        if (!isNullOrUndefined(args.newTaskData && args.newTaskData[field]) &&
                            args.newTaskData[field] instanceof Date && // eslint-disable-line
                            !isNullOrUndefined(timezoneAdjustedTaskData[field]) && // eslint-disable-line
                            timezoneAdjustedTaskData[field] instanceof Date && // eslint-disable-line
                            args.newTaskData[field].getTime() === timezoneAdjustedTaskData[field].getTime()) { // eslint-disable-line
                            args.newTaskData[field] = originalTaskData[field]; // eslint-disable-line
                        }
                    }
                }
                // Handle both single record (object) and multi-record (array) scenarios
                const dataArray: IGanttData[] = Array.isArray(args.data)
                    ? (args.data as IGanttData[])
                    : [(args.data as IGanttData)];
                const newTaskDataArray: object[] = Array.isArray(args.newTaskData)
                    ? (args.newTaskData as object[])
                    : [(args.newTaskData as object)];

                for (let dataIndex: number = 0; dataIndex < dataArray.length; dataIndex++) {
                    // eslint-disable-next-line security/detect-object-injection
                    const currentData: IGanttData = dataArray[dataIndex];
                    // eslint-disable-next-line security/detect-object-injection
                    const currentNewTaskData: object = newTaskDataArray[dataIndex];

                    if (this.parent.viewType === 'ResourceView') {
                        if (currentData['childRecords'] && currentData['childRecords'].length > 0) {
                            ganttData = this.parent.flatData[this.parent.getTaskIds().indexOf('R' + currentData[tasks.id])];
                        }
                        else {
                            ganttData = this.parent.flatData[this.parent.getTaskIds().indexOf('T' + currentData[tasks.id])];
                        }
                    }
                    else {
                        ganttData = this.parent.getRecordByID(currentData[tasks.id]);
                    }
                    if (!isNullOrUndefined(ganttData)) {
                        this.validateUpdateValues(currentNewTaskData, ganttData, true);
                        this.parent.dateValidationModule.calculateEndDate(ganttData);
                        this.parent.dataOperation.updateWidthLeft(ganttData);
                        this.parent.dataOperation.updateParentItems(ganttData);
                    }
                    if (!isNullOrUndefined(currentData[`${tempTaskID}`])) {
                        if (currentData[tempTaskID as string] !== currentData['ganttProperties']['taskId']) {
                            for (const key of Object.keys(this.parent.ids)) {
                                if (this.parent.ids[key as string] === currentData['ganttProperties']['taskId'].toString()) {
                                    this.parent.ids[key as string] = currentData[tempTaskID as string].toString();
                                    break;
                                }
                            }
                            currentData['ganttProperties']['taskId'] = currentData[tempTaskID as string];
                            currentNewTaskData[tempTaskID as string] = currentData[tempTaskID as string];
                            currentData['ganttProperties']['rowUniqueID'] = currentData[tempTaskID as string].toString();
                        }
                    }
                }
                if (!args.cancel) {
                    this.parent['showLoadingIndicator']();
                    const record: Object = {};
                    if (this.parent.timezone) {
                        this.processStandardDateFields(args.newTaskData, args.newTaskData, this.parent, 'remove');
                    }
                    this.processCustomDateColumns(args.newTaskData, args.newTaskData, this.parent, 'remove');
                    if (isRemoteData(this.parent.dataSource)) {
                        const data: DataManager = this.parent.dataSource as DataManager;
                        const updatedData: object = {
                            addedRecords: [args.newTaskData], // to check
                            changedRecords: args.modifiedTaskData
                        };
                        /* tslint:disable-next-line */
                        const query: Query = this.resolveQuery(this.parent.query);
                        const adaptor: AdaptorOptions = data.adaptor;
                        if (!(adaptor instanceof WebApiAdaptor || adaptor instanceof ODataAdaptor
                            || adaptor instanceof ODataV4Adaptor || adaptor instanceof GraphQLAdaptor)
                            || data.dataSource.batchUrl) {
                            const processedID: string  = args.data['ganttProperties']['taskId'];
                            /* tslint:disable-next-line */
                            const crud: Promise<Object> =
                                data.saveChanges(updatedData, this.parent.taskFields.id, null, query) as Promise<Object>;
                            crud.then((e: { addedRecords: Object[], changedRecords: Object[] }) => {
                                if (!isNullOrUndefined(e) && !isNullOrUndefined(e.addedRecords) && e.addedRecords[0][this.parent.taskFields.id].toString() !== args.data['ganttProperties']['taskId']) {
                                    const previousIDIndex: number = this.parent.ids.indexOf(processedID);
                                    args.data['ganttProperties']['taskId'] = e.addedRecords[0][this.parent.taskFields.id].toString();
                                    args.newTaskData[tempTaskID as string] = e.addedRecords[0][this.parent.taskFields.id].toString();
                                    args.data['ganttProperties']['rowUniqueID'] = e.addedRecords[0][this.parent.taskFields.id].toString();
                                    const taskId: string = e.addedRecords[0][this.parent.taskFields.id].toString();
                                    const removedBackup: IGanttData = this.newlyAddedRecordBackup;
                                    if (!this.triggerDuplicateIdError(taskId)) {
                                        if (previousIDIndex !== -1) {
                                            this.parent.ids.splice(previousIDIndex, 1, taskId);
                                        } else {
                                            this.parent.ids.push(taskId);
                                        }
                                        // Sync record-lookup caches after the server-assigned ID replaces the local one.
                                        if (this.parent.flatRecordMap && removedBackup && removedBackup.ganttProperties) {
                                            this.parent.flatRecordMap.delete(String(removedBackup.ganttProperties.rowUniqueID));
                                            this.parent.flatRecordMap.set(taskId, removedBackup);
                                        }
                                    }
                                }
                                const prevID: string = (args.data as IGanttData).ganttProperties.taskId.toString();
                                if (this.parent.taskFields.id && !isNullOrUndefined(e) && !isNullOrUndefined(e.addedRecords) &&
                                    !isNullOrUndefined(e.addedRecords[0][this.parent.taskFields.id]) &&
                                    e.addedRecords[0][this.parent.taskFields.id].toString() === prevID) {
                                    this.parent.setRecordValue(
                                        'taskId', e.addedRecords[0][this.parent.taskFields.id], (args.data as IGanttData).ganttProperties, true);
                                    this.parent.setRecordValue(
                                        'taskData', e.addedRecords[0], args.data as IGanttData);
                                    this.parent.setRecordValue(
                                        this.parent.taskFields.id, e.addedRecords[0][this.parent.taskFields.id], args.data as IGanttData);
                                    this.parent.setRecordValue(
                                        'rowUniqueID', e.addedRecords[0][this.parent.taskFields.id].toString(),
                                        (args.data as IGanttData).ganttProperties, true);
                                    this.updateClientDataFromServer(e, args);
                                    const idsIndex: number = this.parent.ids.indexOf(prevID);
                                    if (idsIndex !== -1) {
                                        this.parent.ids[idsIndex as number] = e.addedRecords[0][this.parent.taskFields.id].toString();
                                    }
                                }
                                this.updateNewRecord(cAddedRecord, args);
                            }).catch((e: { result: Object[] }) => {
                                this.removeAddedRecord();
                                this.dmFailure(e as { result: Object[] }, args as ITaskbarEditedEventArgs);
                                this._resetProperties();
                            });
                        } else {
                            const addedRecords: string = 'addedRecords';
                            const insertCrud: Promise<Object> = data.insert(
                                updatedData[addedRecords as string][0], null, query) as Promise<Object>;
                            insertCrud.then((e: ReturnType) => {
                                let addedRecords: Object;
                                if (!isNullOrUndefined(e[0])) {
                                    addedRecords = e[0];
                                }
                                else {
                                    addedRecords = updatedData['addedRecords'][0];
                                }
                                cAddedRecord.forEach((record: IGanttData) => {
                                    if (!isNullOrUndefined(record)) {
                                        this.updateEditedRecordFields(addedRecords, record);
                                        this.parent.dataOperation.updateTaskData(record);
                                    }
                                });
                                this.updateNewRecord(cAddedRecord, args);
                            }).catch((e: { result: Object[] }) => {
                                this.removeAddedRecord();
                                this.dmFailure(e as { result: Object[] }, args as ITaskbarEditedEventArgs);
                                this._resetProperties();
                            });
                        }
                    } else {
                        this.parent.currentSelection = cAddedRecord[0];
                        if (this.parent.viewType === 'ProjectView') {
                            if ((rowPosition === 'Top' || rowPosition === 'Bottom') ||
                                ((rowPosition === 'Above' || rowPosition === 'Below' || rowPosition === 'Child') || isNullOrUndefined(rowPosition) && !(args.data as IGanttData).parentItem)) {
                                if (args.data instanceof Array) {
                                    this.updateRealDataSource(args.data as IGanttData, rowPosition);
                                } else {
                                    const data: Object[] = [];
                                    data.push(args.data);
                                    this.updateRealDataSource(data as IGanttData, rowPosition);
                                    this.parent.currentSelection = cAddedRecord[0];
                                }
                            }
                        } else {
                            const dataSource: Object[] = isCountRequired(this.parent) ? getValue('result', this.parent.dataSource) :
                            this.parent.dataSource as Object[]; // eslint-disable-line
                            // Handle both single record (object) and multi-record (array) scenarios
                            const dataToAdd: IGanttData[] = Array.isArray(args.data)
                                ? (args.data as IGanttData[])
                                : [(args.data as IGanttData)];
                            for (const record of dataToAdd) {
                                dataSource.push(record.taskData);
                            }
                        }
                        if ((cAddedRecord as IGanttData).level === 0) {
                            this.parent.treeGrid.parentData.splice(0, 0, cAddedRecord);
                        }
                        this.updateTreeGridUniqueID(cAddedRecord as IGanttData, 'add');
                        if (this.parent.viewType === 'ResourceView' && this.parent.undoRedoModule && this.parent.undoRedoModule['currentAction']) {
                            let canDelete: boolean = false;
                            if (args.data['hasChildRecords']) {
                                canDelete = true;
                            }
                            else {
                                if (args.data['parentItem']) {
                                    const parentTask: IGanttData = this.parent.getTaskByUniqueID(args.data['parentItem'].uniqueID);
                                    if (parentTask.ganttProperties.taskName !== this.parent.localeObj.getConstant('unassignedTask')) {
                                        canDelete = true;
                                    }
                                }
                            }
                            if (this.parent.taskIds.indexOf('R0') !== -1 && this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed'] && this.parent.undoRedoModule['currentAction']['action'] === 'Delete'
                                && canDelete) {
                                const unassignedTask: IGanttData = this.parent.flatData[this.parent.taskIds.indexOf('R0')];
                                let isPresent: IGanttData[] = unassignedTask.childRecords.filter((data: IGanttData) => { return data.ganttProperties.taskId === args.data['ganttProperties'].taskId; });
                                if (args.data['hasChildRecords']) {
                                    isPresent = args.data['childRecords'];
                                }
                                for (let j: number = 0; j < isPresent.length; j++) {
                                    if (unassignedTask.childRecords.length === 1) {
                                        this.parent.removeRecords(this.parent.taskIds.indexOf('R0'), 2);
                                        this.parent.ids.splice(this.parent.taskIds.indexOf('R0'), 2);
                                        this.parent.taskIds.splice(this.parent.taskIds.indexOf('R0'), 2);
                                    }
                                    else {
                                        let index: number = this.parent.taskIds.indexOf('T' + isPresent[j as number].ganttProperties.taskId);
                                        const id: string = 'T' + isPresent[j as number].ganttProperties.taskId;
                                        const indexes: number[] = this.parent.taskIds.reduce(
                                            function (a: number[], e: string, i: number): number[] {
                                                if (e === id) {
                                                    a.push(i);
                                                }
                                                return a;
                                            }, []);
                                        index = indexes[indexes.length - 1];
                                        this.parent.removeRecords(index as number);
                                        this.parent.taskIds.splice(index, 1);
                                        this.parent.ids.splice(index, 1);
                                    }
                                }
                                if (unassignedTask && this.parent.viewType === 'ResourceView') {
                                    const r0Index: number = this.parent.taskIds.indexOf('R0');
                                    const isValid: IGanttData = this.parent.flatData[r0Index + 1];
                                    if (!isValid) {
                                        this.parent.removeRecords(r0Index);
                                        this.parent.ids.splice(r0Index, 1);
                                        this.parent.taskIds.splice(r0Index, 1);
                                    }
                                }
                            }
                        }
                        this.refreshNewlyAddedRecord(args, cAddedRecord);
                        if (this.parent.viewType === 'ResourceView' && this.parent.taskFields.work && ganttData) {
                            this.parent.dataOperation.updateParentItems(ganttData, true);
                        }
                        this.addNewUndoCollection(record, args);
                        this._resetProperties();
                    }
                    this.parent.isOnAdded = false;
                } else {
                    this.removeAddedRecord();
                    this.reUpdatePreviousRecords();
                    this._resetProperties();
                }
            });
        }
    }

    /**
     * Spec: addRecords-hierarchy — Recursively insert the descendants of a newly
     * added record as its children.
     *
     * Each child object in `parent.taskData[taskFields.child]` is inserted through
     * validateTaskPosition with position 'Child' and the row index of its parent in
     * flatData, which is the same path the context-menu 'Add Child' action uses:
     * updateNewlyAddedDataBeforeAjax sets parentItem/parentIndex/parentUniqueID/
     * parentId (edit-save-values.ts:371-385) and recordCollectionUpdate splices the
     * child into parent.childRecords and parent.taskData[child]
     * (edit-data-source.ts:136-153). Grandchildren recurse through the child's own
     * taskData child array, so unlimited depth is supported.
     *
     * The caller runs this INSIDE its single addRecord() call, before
     * refreshNewlyAddedRecord, so no extra UI refresh is triggered here.
     *
     * @param {IGanttData} parent - The just-added record whose raw child array to insert.
     * @param {number} parentRowIndex - The parent's index in parent.flatData.
     * @param {IGanttData[]} cAddedRecord - Accumulator for every added record in the batch.
     * @returns {void}
     * @private
     */
    private addRecordHierarchy(parent: IGanttData, parentRowIndex: number, cAddedRecord: IGanttData[]): void {
        const childField: string = this.parent.taskFields.child;
        if (isNullOrUndefined(parent) || isNullOrUndefined(childField) || parentRowIndex < 0) {
            return;
        }
        const children: Object[] = parent.taskData[childField as string] as Object[];
        if (!children || !children.length) {
            return;
        }
        // Strip the raw nested array; children are inserted as their own records
        // and re-linked into taskData[child] by recordCollectionUpdate.
        parent.taskData[childField as string] = [];
        for (let i: number = 0; i < children.length; i++) {
            const child: Object = children[i as number];
            const addedChildren: IGanttData[] = [];
            this.validateTaskPosition(child, 'Child', parentRowIndex, addedChildren);
            for (let j: number = 0; j < addedChildren.length; j++) {
                cAddedRecord.push(addedChildren[j as number]);
            }
            if (addedChildren.length) {
                const childRowIndex: number = (this.parent.updatedRecords as IGanttData[]).indexOf(addedChildren[0]);
                this.addRecordHierarchy(addedChildren[0], childRowIndex, cAddedRecord);
            }
        }
    }

    /**
     * Spec: addRecords-hierarchy — Insert self-referential batch records whose
     * `taskFields.parentID` points at a record added earlier in the same batch.
     *
     * For a batch like [{id:1},{id:2,parentID:1},{id:3,parentID:2}], after record 1
     * is inserted this helper scans the remaining batch for `parentID === 1` and
     * inserts those records as 'Child' of the newly added record 1 — the same
     * validateTaskPosition('Child') path used for nested subtasks. Their own
     * descendants (found via parentID or nested child arrays) recurse through
     * addRecordHierarchy, so mixed input shapes are supported. Consumed objects are
     * recorded in `consumedByParentLink` so the caller's main loop skips them.
     *
     * @param {IGanttData} newParent - The just-added record to match parentIDs against.
     * @param {Object[]} data - The full input batch (for scanning later members).
     * @param {number} fromIndex - Batch index to start scanning from.
     * @param {IGanttData[]} cAddedRecord - Accumulator for every added record.
     * @param {Object[]} consumedByParentLink - Raw objects already inserted via parentID linkage.
     * @returns {void}
     * @private
     */
    private addSelfReferentialChildren(
        newParent: IGanttData, data: Object[], fromIndex: number, cAddedRecord: IGanttData[],
        consumedByParentLink: Object[]): void {
        const parentIDField: string = this.parent.taskFields.parentID;
        const idField: string = this.parent.taskFields.id;
        if (isNullOrUndefined(newParent) || isNullOrUndefined(parentIDField) || isNullOrUndefined(idField)) {
            return;
        }
        const newParentId: string = newParent.ganttProperties.taskId.toString();
        const parentRowIndex: number = (this.parent.updatedRecords as IGanttData[]).indexOf(newParent);
        if (parentRowIndex < 0) {
            return;
        }
        for (let i: number = fromIndex; i < data.length; i++) {
            const candidate: Object = data[i as number];
            if (isNullOrUndefined(candidate) || consumedByParentLink.indexOf(candidate) !== -1) {
                continue;
            }
            const candidateParentId: string = candidate ? (candidate[parentIDField as string] || '').toString() : '';
            if (candidateParentId && candidateParentId === newParentId) {
                consumedByParentLink.push(candidate);
                const addedChild: IGanttData[] = [];
                this.validateTaskPosition(candidate, 'Child', parentRowIndex, addedChild);
                for (let j: number = 0; j < addedChild.length; j++) {
                    cAddedRecord.push(addedChild[j as number]);
                }
                if (addedChild.length) {
                    const childRowIndex: number = this.parent.flatData.indexOf(addedChild[0]);
                    this.addRecordHierarchy(addedChild[0], childRowIndex, cAddedRecord);
                    // The child may itself be the parent of later batch records.
                    this.addSelfReferentialChildren(
                        addedChild[0], data, i + 1, cAddedRecord, consumedByParentLink);
                }
            }
        }
    }

    /**
     * @param {ITaskbarEditedEventArgs} args .
     * @returns {void} .
     * @private
     */
    public initiateSaveAction(args: ITaskbarEditedEventArgs): void {
        this.parent.editModule['updateParentRecords'] = [];
        const eventArgs: IActionBeginEventArgs = {};
        eventArgs.requestType = 'beforeSave';
        eventArgs.data = args.data;
        eventArgs.cancel = false;
        this.createArray = true;
        if (this.parent.toolbarModule && this.parent.undoRedoModule && !this.parent.undoRedoModule['isUndoRedoPerformed'] && this.parent.undoRedoModule['getUndoCollection'].length > 0) {
            this.parent.toolbarModule.enableItems([this.parent.controlId + '_undo'], true); // enable toolbar items.
        }
        eventArgs.modifiedRecords = this.parent.editedRecords;
        if (!isNullOrUndefined(args.target)) {
            eventArgs.target = args.target;
        }
        eventArgs.modifiedTaskData = getTaskData(this.parent.editedRecords, true);
        if (args.action === 'DrawConnectorLine' || args.action === 'DeleteConnectorLine') {
            eventArgs.action = args.action;
            if (args.action === 'DeleteConnectorLine') {
                this.parent.connectorLineEditModule['isPublicDependencyDelete'] = false;
                if (this.parent.contextMenuModule) {
                    this.parent.contextMenuModule['isContextMenuDependencyDelete'] = false;
                }
            }
        }
        if (isNullOrUndefined(args.action) && (this.parent['isConvertedMilestone'] || (this.parent.contextMenuModule && this.parent.contextMenuModule.isOpen &&
            this.parent.contextMenuModule.item === 'ToTask'))) {
            if (this.parent['isConvertedMilestone']) {
                args.action = 'ToMilestone';
            } else if (this.parent.contextMenuModule && this.parent.contextMenuModule.item === 'ToTask') {
                args.action = 'ToTask';
            }
        }
        const ganttObj: Gantt = this.parent;
        const currentBaselineStart: Date = Object.assign({}, eventArgs.data.ganttProperties.baselineStartDate);
        const currentBaselineEnd: Date = Object.assign({}, eventArgs.data.ganttProperties.baselineEndDate);
        const currentProgress: number = eventArgs.data.ganttProperties.progress;
        const currentDuration: number = eventArgs.data.ganttProperties.duration;
        const currentTaskName: string = eventArgs.data.ganttProperties.taskName;
        const currentStartDate: Date = eventArgs.data.ganttProperties.startDate;
        const currentEndDate: Date = eventArgs.data.ganttProperties.endDate;
        const currentWork: number = eventArgs.data.ganttProperties.work;
        const currentMilestone: boolean = eventArgs.data.ganttProperties.isMilestone;
        let isDateValidationOccurs: boolean = false;
        /* eslint-disable-next-line */
        const unModifiedData: any = extend({}, eventArgs.data.ganttProperties, undefined, true);
        this.parent.trigger('actionBegin', eventArgs, (eventArg: IActionBeginEventArgs) => {
            // RESTRICTION CHECK: Validate predecessor dependency types before executing the save action
            if (eventArg.data && eventArg.data[this.parent.taskFields.dependency] &&
                !this.validatePredecessorTypeAllowed(eventArg.data as IGanttData)) {
                eventArg.cancel = true;
                const err: string = `The dependency type ${eventArg.data[this.parent.taskFields.dependency]} is not allowed. Allowed dependency types: ${this.parent.allowedDependencyTypes}.`;
                this.parent.trigger('actionFailure', { error: err });
            }
            this.parent.treeGridModule.setCancelArgs = eventArg.cancel;
            const ganttProps: ITaskData = eventArg.data['ganttProperties'];
            const taskFields: TaskFieldsModel = this.parent.taskFields;
            if (currentBaselineStart !== ganttProps.baselineStartDate
                || currentBaselineEnd !== ganttProps.baselineEndDate) {
                ganttObj.setRecordValue(
                    'baselineLeft', ganttObj.dataOperation.calculateBaselineLeft(
                        ganttProps),
                    ganttProps, true);
                ganttObj.setRecordValue(
                    'baselineWidth', ganttObj.dataOperation.calculateBaselineWidth(
                        ganttProps),
                    ganttProps, true);
            }
            (ganttObj.dataOperation as any).updateMultipleBaselineValues(ganttProps);
            if (this.parent.autoCalculateDateScheduling && unModifiedData !== ganttProps &&
                !isNullOrUndefined(eventArg.data['parentItem'])) {
                this.updateParentItemOnEditing();
                this.parent.dataOperation.updateParentItems(eventArg.data as IGanttData, true);
            }
            const { startDate, endDate, segments, durationUnit, isAutoSchedule, isMilestone } = ganttProps;
            const prevStart: Date = this.parent.treeGridModule['perviousStartDate'];
            const prevEnd: Date = this.parent.treeGridModule['perviousEndDate'];
            if ((isNullOrUndefined(ganttProps.segments) || ganttProps.segments.length === 0) &&
                ((!isNullOrUndefined(prevStart) && prevStart.getTime() !== (!isNullOrUndefined(startDate) && startDate.getTime())) ||
                (!isNullOrUndefined(prevEnd) && prevEnd.getTime() !== (!isNullOrUndefined(endDate) && endDate.getTime())))) {
                const duration: number = this.parent.dateValidationModule.getDuration(
                    startDate,
                    endDate,
                    durationUnit,
                    isAutoSchedule,
                    isMilestone,
                    true,
                    ganttProps.calendarContext
                );
                if (duration !== 0) {
                    ganttProps.isMilestone = false;
                    ganttProps.duration = duration;
                }
            }
            if (!isNullOrUndefined(taskFields.milestone) && !isNullOrUndefined(currentMilestone) &&
            !isNullOrUndefined(eventArg.data[taskFields.milestone]) &&
            currentMilestone !== eventArg.data[taskFields.milestone]) {
                // To handle actionBegin true set for milestone property case
                if (eventArg.data[taskFields.milestone]) {
                    ganttProps.isMilestone = eventArg.data[taskFields.milestone];
                    ganttProps.duration = 0;
                    ganttProps.width = 0;
                    isDateValidationOccurs = true;
                }
                else {
                    ganttProps.isMilestone = eventArg.data[taskFields.milestone];
                    const prevData: IGanttData = this.parent.previousRecords &&
                    this.parent.previousRecords[(eventArg.data as IGanttData).uniqueID];
                    ganttProps.duration = prevData.ganttProperties.duration;
                }
                const endDate: Date = this.parent.dataOperation.getEndDate(ganttProps.startDate,
                                                                           ganttProps.duration,
                                                                           ganttProps.durationUnit,
                                                                           ganttProps, false);
                ganttProps.endDate = endDate;
            }
            if (!isNullOrUndefined(taskFields.duration) && !isNullOrUndefined(eventArg.data[taskFields.duration]) &&
            currentDuration !== eventArg.data[taskFields.duration]) {
                ganttProps.duration = eventArg.data[taskFields.duration];
                if (eventArg.data[taskFields.duration] !== 0) {
                    ganttProps.isMilestone = false;
                    if (!isNullOrUndefined(taskFields.milestone)) {
                        eventArg.data[taskFields.milestone] = false;
                    }
                }
                if (!isNullOrUndefined(taskFields.work) && !isNullOrUndefined(eventArg.data[taskFields.work])) {
                    this.parent.editModule.updateResourceRelatedFields(eventArg.data as IGanttData, 'duration');
                }
                const endDate: Date = this.parent.dataOperation.getEndDate(ganttProps.startDate,
                                                                           ganttProps.duration,
                                                                           ganttProps.durationUnit,
                                                                           ganttProps, false);
                ganttProps.endDate = endDate;
                isDateValidationOccurs = true;
            }
            if (!isNullOrUndefined(taskFields.name) && currentTaskName !== eventArg.data[taskFields.name]) {
                ganttProps.taskName = eventArg.data[taskFields.name];
            }
            if (!isNullOrUndefined(taskFields.startDate) && !isNullOrUndefined(currentStartDate) &&
            !isNullOrUndefined(eventArg.data[taskFields.startDate]) &&
            currentStartDate.getTime() !== eventArg.data[taskFields.startDate].getTime()) {
                const startDate: Date = this.parent.dateValidationModule.checkStartDate(eventArg.data[taskFields.startDate], ganttProps);
                ganttProps.startDate = startDate;
                isDateValidationOccurs = true;
            }
            if (!isNullOrUndefined(taskFields.endDate) && !isNullOrUndefined(currentEndDate) &&
            !isNullOrUndefined(eventArg.data[taskFields.endDate]) &&
            currentEndDate.getTime() !== eventArg.data[taskFields.endDate].getTime()) {
                const endDate: Date = this.parent.dateValidationModule.checkEndDate(eventArg.data[taskFields.endDate], ganttProps);
                ganttProps.endDate = endDate;
                const duration: number = this.parent.dataOperation.getDuration(ganttProps.startDate, endDate, ganttProps.durationUnit,
                                                                               true, false, true, ganttProps.calendarContext);
                ganttProps.duration = duration;
                if (ganttProps.duration !== 0) {
                    ganttProps.isMilestone = false;
                }
                isDateValidationOccurs = true;
            }
            if (!isNullOrUndefined(taskFields.work) && !isNullOrUndefined(currentWork) &&
            !isNullOrUndefined(eventArg.data[taskFields.work]) &&
            currentWork !== eventArg.data[taskFields.work]) {
                ganttProps.work = eventArg.data[taskFields.work];
                this.parent.editModule.updateResourceRelatedFields(eventArg.data as IGanttData, 'work');
                const endDate: Date = this.parent.dataOperation.getEndDate(ganttProps.startDate,
                                                                           ganttProps.duration,
                                                                           ganttProps.durationUnit,
                                                                           ganttProps, false);
                ganttProps.endDate = endDate;
                isDateValidationOccurs = true;
            }
            if (isDateValidationOccurs) {
                this.parent.predecessorModule.validatePredecessor(eventArg.data as IGanttData, [], '');
                isDateValidationOccurs = false;
            }
            this.parent.dataOperation.updateWidthLeft(eventArg.data as IGanttData);
            if (!isNullOrUndefined(taskFields.progress) && !isNullOrUndefined(eventArg.data[taskFields.progress]) &&
            currentProgress !== eventArg.data[taskFields.progress]) {
                const width: number = ganttProps.isAutoSchedule ? ganttProps.width :
                    ganttProps.autoWidth;
                this.parent.setRecordValue(
                    'progressWidth',
                    this.parent.dataOperation.getProgressWidth(width, eventArg.data[taskFields.progress]),
                    ganttProps,
                    true
                );
                if (eventArg.data[taskFields.progress] > 100) {
                    eventArg.data[taskFields.progress] = 100;
                }
                ganttProps.progress = eventArg.data[taskFields.progress];
            }
            this.parent.chartRowsModule.updateSegment(ganttProps.segments, eventArg.data['ganttProperties'].taskId);
            if (eventArg.cancel) {
                this.reUpdatePreviousRecords();
                this.parent.chartRowsModule.refreshRecords([args.data]);
                this.resetEditProperties(eventArgs);
                // Trigger action complete event with save canceled request type
            } else {
                // To update task data for modified records.
                this.parent['showLoadingIndicator']();
                if (eventArg.modifiedRecords) {
                    for (let i: number = 0; i < eventArg.modifiedRecords.length; i++) {
                        if (this.parent.enableWBS) {
                            this.parent['updateWBSPredecessor'](eventArg.modifiedRecords[i as number]);
                        }
                        this.parent.dataOperation.updateTaskData(eventArg.modifiedRecords[i as number]);
                    }
                }
                eventArg.modifiedTaskData = getTaskData(eventArg.modifiedRecords, null, null, this.parent);
                if (isRemoteData(this.parent.dataSource)) {
                    const data: DataManager = this.parent.dataSource as DataManager;
                    const updatedData: object = {
                        changedRecords: eventArg.modifiedTaskData
                    };
                    const query: Query = this.parent.query instanceof Query ? this.parent.query : new Query();
                    let crud: Promise<Object> = null;
                    const dataAdaptor: AdaptorOptions = data.adaptor;
                    if (!(dataAdaptor instanceof WebApiAdaptor || dataAdaptor instanceof ODataAdaptor
                        || dataAdaptor instanceof ODataV4Adaptor || dataAdaptor instanceof GraphQLAdaptor)
                        || data.dataSource.batchUrl) {
                        crud = data.saveChanges(updatedData, this.parent.taskFields.id, null, query) as Promise<Object>;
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
                                    return (data.update(idField, record, null, query) as Promise<Object>)
                                        .then((res: any) => {
                                            results.push(res);
                                            return res;
                                        });
                                });
                            }
                            chain.then(() => {
                                this.dmSuccess({ changedRecords: results }, args);
                            }).catch((err: any) => {
                                this.dmFailure(err, args);
                            });
                        } else {
                            const keyVal: any = records ? records[this.parent.taskFields.id] : null;
                            crud = data.update(this.parent.taskFields.id, records, keyVal, query) as Promise<Object>;
                        }
                    }
                    // for tab key navigation
                    if (!isNullOrUndefined(crud) && !this.remoteCrud) {
                        crud.then((e: ReturnType) => this.dmSuccess(e, args))
                            .catch((e: { result: Object[] }) => this.dmFailure(e as { result: Object[] }, args));
                    }
                } else {
                    this.saveSuccess(args);
                }
                if (this.parent.enableVirtualization && this.parent.enableTimelineVirtualization) {
                    this.parent.ganttChartModule['setVirtualHeight']();
                }
                if (this.parent.undoRedoModule) {
                    this.parent.previousFlatData = extend([], this.parent.flatData, [], true) as IGanttData[];
                }
            }
        });
    }

    /**
     *
     * @param {IGanttData[]} selectedRecords - Defines the deleted records
     * @returns {void} .
     * Method to delete the records from resource view Gantt.
     */
    protected deleteResourceRecords(selectedRecords: IGanttData[]): void {
        const deleteRecords: IGanttData[] = [];
        for (let i: number = 0; i < selectedRecords.length; i++) {
            if (selectedRecords[i as number].parentItem) {
                if (selectedRecords[i as number].ganttProperties.sharedTaskUniqueIds.length === 1) {
                    const data: IGanttData = selectedRecords[i as number];
                    const ids: string[] = data.ganttProperties.sharedTaskUniqueIds;
                    for (let j: number = 0; j < ids.length; j++) {
                        if (this.parent.ids.indexOf(ids[j as number].toString()) !== -1) {
                            deleteRecords.push(this.parent.flatData[this.parent.ids.indexOf(ids[j as number].toString())]);
                        }
                        else if (this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed'] && this.parent.undoRedoModule['currentAction'] && this.parent.undoRedoModule['currentAction']['action'] === 'Delete') {
                            deleteRecords.push(this.parent.flatData[this.parent.taskIds.indexOf('T' + selectedRecords[i as number].ganttProperties.taskId)]);
                        }
                    }
                    if (this.parent.ids.indexOf(data.ganttProperties.rowUniqueID) !== -1 &&
                    deleteRecords.indexOf(this.parent.flatData[this.parent.ids.indexOf(data.ganttProperties.rowUniqueID)]) === -1) {
                        deleteRecords.push(this.parent.flatData[this.parent.ids.indexOf(data.ganttProperties.rowUniqueID)]);
                    }
                }
                else if (selectedRecords[i as number].ganttProperties.sharedTaskUniqueIds.length > 1) {
                    selectedRecords.forEach((record: IGanttData) => {
                        record.ganttProperties.sharedTaskUniqueIds.forEach((uniqueId: string) => {
                            deleteRecords.push(this.parent.getTaskByUniqueID(this.parent.element.id + '_data_' + uniqueId));
                        });
                    });
                }
            }
            else {
                const resourceParent: IGanttData = this.parent.flatData.filter((data: IGanttData) => {
                    return (data.ganttProperties.taskId === selectedRecords[i as number].ganttProperties.taskId &&
                    data.hasChildRecords);
                })[0];
                if (!isNullOrUndefined(resourceParent)) {
                    deleteRecords.push(resourceParent);
                }
            }
        }
        this.deleteRow(deleteRecords);
    }
}
