import { CalendarContext } from '../../base/calendar-context';
import { CObject, DialogFieldType } from '../../base/enum';
import { Gantt } from '../../base/gantt';
import { IGanttData, ITaskData, ITaskbarEditedEventArgs } from '../../base/interface';
import { ColumnModel as GanttColumnModel } from '../../models/column';
import { TaskFieldsModel } from '../../models/models';
import { extend, getValue, isNullOrUndefined } from '@syncfusion/ej2-base';
import { ActionEventArgs, ColumnModel, Edit, GridModel } from '@syncfusion/ej2-grids';
import { FormValidator, FormValidatorModel } from '@syncfusion/ej2-inputs';
import { TabItemModel, TabModel } from '@syncfusion/ej2-navigations';
import { DialogEditForm } from './dialog-edit-form';

/**
 * Validate, save and close: the write path out of the dialog. Depth 3.
 *
 * One layer of the `DialogEdit` class, not a collaborator. `DialogEdit`
 * extends the top of this chain, so every member below is part of
 * `DialogEdit` at runtime. See ./dialog-edit.ts for the full chain.
 */
export abstract class DialogEditSave extends DialogEditForm {
    protected initiateDialogSave(): boolean {
        if (this.isEdit) {
            this.parent.initiateEditAction(true);
        } else {
            this.addedRecord = {};
        }
        if (this.currentResources) {
            this.currentResources = null;
        }
        if (this.parent.undoRedoModule && this.parent['isUndoRedoItemPresent']('Edit')) {
            if (this.parent.undoRedoModule['redoEnabled']) {
                this.parent.undoRedoModule['disableRedo']();
            }
            if (this.isEdit) {
                this.parent.undoRedoModule['createUndoCollection']();
                const action: Object = {};
                action['action'] = 'DialogEdit';
                action['modifiedRecords'] = [];
                this.parent.undoRedoModule['getUndoCollection'][this.parent.undoRedoModule['getUndoCollection'].length - 1] = action;
                if (this.parent.viewType === 'ResourceView') {
                    let isValid: boolean = false;
                    if (!this.rowData.ganttProperties.resourceInfo) {
                        if (this.ganttResources.length > 0) {
                            isValid = true;
                        }
                    }
                    else if (this.ganttResources.length !== this.rowData.ganttProperties.resourceInfo.length) {
                        isValid = true;
                    }
                    else {
                        for (let i: number = 0; i < this.rowData.ganttProperties.resourceInfo.length; i++) {
                            if (this.ganttResources[i as number][this.parent.resourceFields.id] !==
                                this.rowData.ganttProperties.resourceInfo[i as number][this.parent.resourceFields.id]) {
                                isValid = true;
                                break;
                            }
                        }
                    }
                    if (isValid) {
                        const indexes: Object = {};
                        indexes['deletedIndexes'] = [];
                        const id: string = 'T' + this.rowData.ganttProperties.taskId;
                        const rowItems: IGanttData[] = [];
                        this.parent.taskIds.reduce(function (e: string, i: string): void {
                            if (i === id) {
                                if (this.ganttResources.length === 0) {
                                    rowItems.push(this.parent.flatData[this.parent.taskIds.indexOf(i)]);
                                }
                                else {
                                    const parent: IGanttData = this.parent.getTaskByUniqueID(
                                        this.parent.flatData[this.parent.taskIds.indexOf(i)].parentUniqueID);
                                    for (let j: number = 0; j < this.ganttResources.length; j++) {
                                        if (parent.ganttProperties.taskId !==
                                            this.ganttResources[j as number][this.parent.resourceFields.id] &&
                                            rowItems.indexOf(this.parent.flatData[this.parent.taskIds.indexOf(i)]) === -1) {
                                            rowItems.push(this.parent.flatData[this.parent.taskIds.indexOf(i)]);
                                        }
                                    }
                                }
                            }
                        }.bind(this), []);
                        this.parent.undoRedoModule['findPosition'](extend([], [], rowItems, true) as IGanttData[], indexes, 'deletedIndexes');
                        if (this['indexes']) {
                            this['indexes']['deletedIndexes'][this['indexes']['deletedIndexes'].length] = indexes['deletedIndexes'][0];
                        }
                        else {
                            this['indexes'] = indexes;
                        }
                    }
                }
            }
        }
        this.parent['updateDuration'] = true;
        const ganttObj: Gantt = this.parent;
        const tabModel: TabModel = this.beforeOpenArgs.tabModel;
        const items: TabItemModel[] = tabModel.items;
        for (let i: number = 0; i < items.length; i++) {
            const element: HTMLElement = items[i as number].content as HTMLElement;
            let id: string = element.getAttribute('id');
            if (!isNullOrUndefined(id)) {
                id = id.replace(ganttObj.element.id, '');
                id = id.replace('TabContainer', '');
                if (id === 'General') {
                    this.updateGeneralTab(element, false);
                } else if (id === 'Advanced') {
                    this.updateAdvancedTab(element);
                } else if (id === 'Dependency') {
                    this.isFromDialogPredecessor = true;
                    this.updatePredecessorTab(element);
                    this.isFromDialogPredecessor = false;
                } else if (id === 'Notes') {
                    this.updateNotesTab();
                } else if (id === 'Resources') {
                    this.updateResourceTab(element);
                    this.dialogEditValidationFlag = false;
                } else if (id.indexOf('Custom') !== -1) {
                    this.updateCustomTab(element);
                } else if (id === 'Segments') {
                    this.updateSegmentsData(element);
                }
            }
        }
        if (!this.disableUndo && this.parent.undoRedoModule) {
            this.parent.undoRedoModule['getUndoCollection'].splice(this.parent.undoRedoModule['getUndoCollection'].length - 1, 1);
            if (this.parent.toolbarModule && this.parent.undoRedoModule['getUndoCollection'].length === 0) {
                this.parent.toolbarModule.enableItems([this.parent.controlId + '_undo'], false);
            }
            this.parent['totalUndoAction']--;
        }
        if (this.isEdit) {
            /**
             * If any update on edited task do it here
             */
            this.parent.editModule['editedRecord'] = this.rowData;
            this.parent.dataOperation.updateWidthLeft(this.rowData);
            const editArgs: ITaskbarEditedEventArgs = {
                data: this.rowData,
                action: 'DialogEditing'
            };
            this.parent.editModule.initiateUpdateAction(editArgs);
        } else {
            this.parent.editModule['editedRecord'] = this.addedRecord;
            if (this.parent.viewType === 'ResourceView') {
                const newRecords: Object = extend({}, this.addedRecord, true);
                if (newRecords[this.parent.taskFields.resourceInfo].length) {
                    for (let i: number = 0; i < newRecords[this.parent.taskFields.resourceInfo].length; i++) {
                        const id: string = newRecords[this.parent.taskFields.resourceInfo][i as number].toString();
                        const parentRecordIndex: number = this.parent.getTaskIds().indexOf('R' + id.toString());
                        if (parentRecordIndex !== -1) {
                            this.parent.editModule.addRecord(this.addedRecord, 'Child', parentRecordIndex);
                            break;
                        }
                    }
                } else {
                    this.parent.editModule.addRecord(this.addedRecord, 'Bottom');
                }
            } else {
                this.parent.editModule.addRecord(this.addedRecord, this.parent.editSettings.newRowPosition, this.parent.selectedRowIndex);
            }
        }
        return true;
    }

    /* eslint-disable */
    protected validateScheduleFields(args: CObject, column: GanttColumnModel, ganttObj: Gantt): boolean {
        let dialog: HTMLElement;
        if (!isNullOrUndefined(ganttObj.editModule.dialogModule.dialog)) {
            dialog = ganttObj.editModule.dialogModule.dialog;
        }
        let targetId: string = null; let inputElement: HTMLInputElement;
        const currentData: IGanttData = ganttObj.editModule.dialogModule.editedRecord;
        let cellValue: string = null;
        let colName: string = null;
        let formObject: FormValidator;
        const ids: string[] = this.parent.viewType === 'ResourceView' ? this.parent.getTaskIds() : this.parent.ids;
        const strViewType: string = this.parent.viewType;
        if (!isNullOrUndefined(args.element)) {
            inputElement = args.element as HTMLInputElement;
            targetId = inputElement.getAttribute('id');
        } else if (!isNullOrUndefined(args.container)) {
            inputElement = args.container as HTMLInputElement;
            targetId = inputElement.querySelector('input').getAttribute('id');
            inputElement = inputElement.querySelector('#' + targetId);
        } else if (!isNullOrUndefined(args.event) && !isNullOrUndefined((args.event as CObject).path) &&
            !isNullOrUndefined((args.event as CObject).path[1])) {
            inputElement = (args.event as CObject).path[1] as HTMLInputElement;
            targetId = inputElement.querySelector('input').getAttribute('id');
            inputElement = inputElement.querySelector('#' + targetId);
        }
        if (isNullOrUndefined(inputElement)) {
            cellValue = args.value as string;
            colName = column.field;
        } else {
            if (column.editType === 'datetimepickeredit') {
                cellValue = args.value as string;
            }
            else {
                cellValue = inputElement.value;
            }
            colName = targetId.replace(ganttObj.element.id, '');
            if (this.parent.columnByField[this.parent.taskFields.id].editType === 'stringedit') {
                const options: FormValidatorModel = {
                    rules: {
                        [this.parent.taskFields.id]: { required: true, minLength: [this.uniqueIdValidatorFn(ids, strViewType), 'ID is already present, please enter new value'] }
                    }
                };
                /* eslint-disable-next-line */
                formObject = new FormValidator('#' + this.parent.element.id + 'GeneralTabContainer', options);
            }
        }
        if (colName.search('Segments') === 0) {
            colName = colName.replace('SegmentsTabContainer', '');
            this.validateSegmentFields(ganttObj, colName, cellValue, args);
            this.isTriggered = false;
            return true;
        } else {
            let isBaseline: boolean = false;
            if (this.parent.taskFields.baselineDuration === colName ||
                this.parent.taskFields.baselineStartDate === colName ||
                this.parent.taskFields.baselineEndDate === colName) {
                isBaseline = true;
            }
            this.validateScheduleValuesByCurrentField(colName, cellValue, this.editedRecord, isBaseline);
            const ganttProp: ITaskData = currentData.ganttProperties;
            const { startdateField, enddateField, durationField } = this.parent.dateValidationModule.getFieldMappings(isBaseline);
            const tasks: TaskFieldsModel = ganttObj.taskFields;
            if (!isNullOrUndefined(tasks.startDate || !isNullOrUndefined(tasks.baselineStartDate)) && tasks[startdateField] !== colName) {
                this.updateScheduleFields(dialog, ganttProp, startdateField);
            }
            if (tasks[enddateField] === colName && !isNullOrUndefined(ganttProp[startdateField]) && !isNullOrUndefined(args.value) &&
                ganttProp[startdateField].getTime() > args.value) {
                this.updateScheduleFields(dialog, ganttProp, enddateField);
            }
            if (!isNullOrUndefined(tasks[enddateField]) && tasks[enddateField] !== colName) {
                this.updateScheduleFields(dialog, ganttProp, enddateField);
                if (this.parent.taskFields.constraintType) {
                    this.updateScheduleFields(dialog, ganttProp, 'constraintDate');
                }
            }
            if (!isNullOrUndefined(tasks[durationField]) && tasks[durationField] !== colName || ganttProp[durationField] >= 0) {
                this.updateScheduleFields(dialog, ganttProp, durationField);
            }
            if (!isNullOrUndefined(tasks.work) && (tasks.work !== colName || ganttProp.taskType !== 'FixedWork')) {
                this.updateScheduleFields(dialog, ganttProp, 'work');
            }
            this.dialogEditValidationFlag = false;
            this.isTriggered = false;
            isBaseline = false;
            return true;
        }
    }

    protected segmentGridActionBegin(args: ActionEventArgs): void {
        const taskFields: TaskFieldsModel = this.parent.taskFields;
        const itemName: string = 'Segments';
        const gridModel: GridModel = this.beforeOpenArgs[itemName as string] as GridModel;
        const calendarContext: CalendarContext = (this.beforeOpenArgs.rowData as IGanttData).ganttProperties
            ? (this.beforeOpenArgs.rowData as IGanttData).ganttProperties.calendarContext
            : this.parent.defaultCalendarContext;
        if (args.requestType === 'add' || args.requestType === 'beginEdit' || args.requestType === 'save') {
            const gridData: Record<string, unknown>[] = gridModel.dataSource as Record<string, unknown>[];
            const selectedItem: Record<string, unknown> = getValue('rowData', args);
            const startDate: Date = (this.beforeOpenArgs.rowData as IGanttData).ganttProperties.startDate;
            if (!isNullOrUndefined(startDate)) {
                if (args.requestType === 'add') {
                    let arg: Record<string, unknown> = {};
                    let sDate: Date = getValue(this.parent.taskFields.startDate, selectedItem);
                    let eDate: Date = this.parent.taskFields.endDate ? getValue(this.parent.taskFields.endDate, selectedItem) : null;
                    let duration: number;
                    if (!isNullOrUndefined(this.parent.taskFields.duration)) {
                        duration = getValue(this.parent.taskFields.duration, selectedItem);
                    }
                    const startDate: Date = !isNullOrUndefined(gridData) && gridData.length > 0 ?
                        (!isNullOrUndefined(taskFields.endDate) && !isNullOrUndefined(gridData[0][taskFields.endDate] as Date)) ?
                            new Date((getValue(taskFields.endDate, gridData[0]) as Date).getTime()) :
                            new Date((getValue(taskFields.startDate, gridData[0]) as Date).getTime()) :
                        !isNullOrUndefined((this.beforeOpenArgs.rowData as IGanttData).ganttProperties.startDate) &&
                        new Date((this.beforeOpenArgs.rowData as IGanttData).ganttProperties.startDate.getTime());
                    startDate.setHours(0, 0, 0, 0);
                    if (!isNullOrUndefined(gridData) && gridData.length > 0) {
                        startDate.setDate(startDate.getDate() + 2);
                    }
                    sDate = this.parent.dataOperation.checkStartDate(startDate);
                    eDate = this.parent.dateValidationModule.getDateFromFormat(sDate);
                    const dayEndTime: number = this.parent['getCurrentDayEndTime'](eDate, calendarContext);
                    if (dayEndTime !== 86400 && eDate.getHours() === 0) {
                        this.parent.dateValidationModule.setTime(dayEndTime, eDate);
                    }
                    eDate = !isNullOrUndefined(taskFields.endDate) && !isNullOrUndefined(gridData) && gridData.length <= 0 ?
                        (this.beforeOpenArgs.rowData as IGanttData).ganttProperties.endDate : eDate;
                    const rowData: ITaskData = (this.beforeOpenArgs.rowData as IGanttData).ganttProperties;
                    duration = this.calculateSegmentDuration(sDate, eDate, rowData, this.beforeOpenArgs);
                    if (!isNullOrUndefined(taskFields['duration'])) {
                        arg = {
                            [taskFields['startDate']]: sDate,
                            [taskFields['endDate']]: eDate,
                            [taskFields['duration']]: duration
                        };
                    }
                    else {
                        arg = {
                            [taskFields['startDate']]: sDate,
                            [taskFields['endDate']]: eDate
                        };
                    }
                    args.rowData = arg;
                }
            }
            if (args.requestType === 'save') {
                const dataSource: Object[] = gridModel.dataSource as Object[];
                const taskIdField: string = this.parent.taskFields.id as string;
                let newId: number = dataSource.length;
                while (dataSource.some((item: Object) => item[taskIdField as string] === newId)) {
                    newId++;
                }
                if (isNullOrUndefined(args.data[taskIdField as string])) {
                    args.data[taskIdField as string] = newId;
                    args.rowData[taskIdField as string] = newId;
                }
            }
            if (!isNullOrUndefined(args.data) && !isNullOrUndefined(args.data[taskFields.duration])) {
                this.validateSegmentFields(this.parent, 'Duration', args.data[taskFields.duration], args.data as CObject);
            }
            this.selectedSegment = args.rowData;
            // Update args.data with the validated & adjusted dates from segment tab edit → ensures correct values are used when grid calls refreshDataManager()
            // after pressing Enter key action for segment tab's duration cell save action (T1010644).
            args.data = this.selectedSegment;
            // if (args.requestType === 'save') {
            //     // let duration: string = 'duration';
            //     // let tempDuration: Object = this.parent.dataOperation.getDurationValue(args.data[duration]);
            //     // args.data[duration] = getValue('duration', tempDuration);
            //     this.selectedSegment = !isNullOrUndefined(this.editedRecord.ganttProperties.segments[args.rowIndex]) ?
            //         this.editedRecord.ganttProperties.segments[args.rowIndex] : !isNullOrUndefined(gridData[args.rowIndex]) ?
            //             gridData[args.rowIndex] : gridData;
            // }
        }
    }

    /* eslint-disable-next-line */
    protected changeFormObj(actionCompleteArgs: any): void {
        if (!this.storeColumn) {
            this.storeColumn = this.parent.treeGrid.grid.getColumns();
        }
        if (!this.taskfields) {
            this.taskfields = this.parent.taskFields['properties'];
        }
        if (!this.storeValidTab) {
            this.storeValidTab = this.getFilteredDialogFields();
        }
        if (this.customFieldColumn.length === 0 || this.taskFieldColumn.length === 0) {
            this.validateColumn(this.storeColumn, this.taskfields, this.storeValidTab);
        }

        if (this.isFromAddDialog && this.parent.addDialogFields && this.parent.addDialogFields.length > 0) {
            const firstFieldType: DialogFieldType = this.parent.addDialogFields[0].type;
            if (firstFieldType === 'Resources' || firstFieldType === 'Dependency') {
                this.firstOccuringTab = firstFieldType;
            }
        } else if (this.isFromEditDialog && this.parent.editDialogFields && this.parent.editDialogFields.length > 0) {
            const firstFieldType: DialogFieldType = this.parent.editDialogFields[0].type;
            if (firstFieldType === 'Resources' || firstFieldType === 'Dependency') {
                this.firstOccuringTab = firstFieldType;
            }
        }
        if (!this.CustomformObj || !this.formObj) {
            const customFieldColumns: ColumnModel[] = this.customFieldColumn;
            const taskFieldColumns: ColumnModel[] = this.taskFieldColumn;
            if (!this.CustomformObj && customFieldColumns && customFieldColumns.length > 0) {
                /* eslint-disable-next-line */
                const validationRulesArray: { [key: string]: { [rule: string]: any } } = {};
                for (let i: number = 0; i < customFieldColumns.length; i++) {
                    const customColumn: ColumnModel = customFieldColumns[i as number]; // Rename the variable
                    if (customColumn.visible && customColumn.validationRules) {
                        validationRulesArray[customColumn.field] = customColumn.validationRules;
                    }
                }
                if (Object.keys(validationRulesArray).length > 0) {
                    this.CustomformObj = actionCompleteArgs.querySelector('#' + this.parent.element.id + 'Custom0TabContainer') as HTMLElement;
                    if (this.CustomformObj) {
                        this.CustomformObj = this.createFormObj(this.CustomformObj, validationRulesArray);
                    }
                }
            }
            if (!this.formObj && taskFieldColumns && taskFieldColumns.length > 0) {
                /* eslint-disable-next-line */
                const validationRulesArray: { [key: string]: { [rule: string]: any } } = {};
                for (let i: number = 0; i < taskFieldColumns.length; i++) {
                    const taskColumn: ColumnModel = taskFieldColumns[i as number]; // Rename the variable
                    if (taskColumn.visible && taskColumn.validationRules) {
                        validationRulesArray[taskColumn.field] = taskColumn.validationRules;
                    }
                }
                if (Object.keys(validationRulesArray).length > 0) {
                    this.formObj = actionCompleteArgs.querySelector('#' + this.parent.element.id + 'GeneralTabContainer') as HTMLElement;
                    if (this.formObj) {
                        this.formObj = this.createFormObj(this.formObj, validationRulesArray);
                    }
                }
            }
        }
        this.isFromAddDialog = false;
        this.isFromEditDialog = false;
    }

    /**
     * @returns {void} .
     * @private
     */
    public dialogClose(): void {
        if (this.dialog) {
            this.resetValues();
        }
        if (!isNullOrUndefined(this.parent.focusModule) &&
            !isNullOrUndefined(this.parent.focusModule.getActiveElement(true))) {
            this.parent.focusModule.getActiveElement(true).focus();
        }
    }

    protected processAndValidateScheduleDates(ganttObj: Gantt, taskSettings: TaskFieldsModel): void {
        const constraintDate: Element = ganttObj.editModule.dialogModule.dialog.querySelector('#' + ganttObj.element.id + taskSettings.constraintDate);
        const constraintType: Element = ganttObj.editModule.dialogModule.dialog.querySelector('#' + ganttObj.element.id + taskSettings.constraintType);
        const startDateElement: Element = this.dialog.querySelector('#' + ganttObj.element.id + taskSettings.startDate);
        const endDateElement: Element = this.dialog.querySelector('#' + ganttObj.element.id + taskSettings.endDate);
        this.alignDateWithConstraint(constraintDate, constraintType, startDateElement, endDateElement);
    }
}
