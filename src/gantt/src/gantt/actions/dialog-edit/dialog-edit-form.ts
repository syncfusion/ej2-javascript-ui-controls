import { CalendarContext } from '../../base/calendar-context';
import { CObject, ConstraintType } from '../../base/enum';
import { Gantt } from '../../base/gantt';
import { IGanttData, IPredecessor, ITaskSegment } from '../../base/interface';
import { getUid } from '../../base/utils';
import { ColumnModel as GanttColumnModel } from '../../models/column';
import { AddDialogFieldSettingsModel, TaskFieldsModel } from '../../models/models';
import { closest, getValue, isNullOrUndefined, remove, setValue } from '@syncfusion/ej2-base';
import { DataManager } from '@syncfusion/ej2-data';
import { ChangeEventArgs, ComboBox, ComboBoxModel } from '@syncfusion/ej2-dropdowns';
import { Column, ColumnModel, ColumnModel as GridColumnModel, Edit, ForeignKey, Grid, GridModel, Page, Toolbar as GridToolbar, ToolbarItem } from '@syncfusion/ej2-grids';
import { FormValidator } from '@syncfusion/ej2-inputs';
import { ItemModel } from '@syncfusion/ej2-navigations';
import { EJ2Instance, IPreData } from './dialog-edit-interface';
import { DialogEditFormEvents } from './dialog-edit-form-events';

/**
 * The form object, per-tab assembly and constraint date alignment. Depth 2.
 *
 * One layer of the `DialogEdit` class, not a collaborator. `DialogEdit`
 * extends the top of this chain, so every member below is part of
 * `DialogEdit` at runtime. See ./dialog-edit.ts for the full chain.
 */
export abstract class DialogEditForm extends DialogEditFormEvents {
    protected alignDateWithConstraint(
        constraintDate: Element | null,
        constraintType: Element | null,
        startDateElement: Element | null,
        endDateElement: Element | null
    ): void {
        let dateValue: Date = constraintDate
            ? (constraintDate as HTMLInputElement)['ej2_instances'][0].value
            : this.editedRecord.ganttProperties.constraintDate;

        const typeValue: number = constraintType
            ? (constraintType as HTMLInputElement)['ej2_instances'][0].value
            : this.editedRecord.ganttProperties.constraintType;

        const startDateValue: Date = startDateElement
            ? (startDateElement as HTMLInputElement)['ej2_instances'][0].value
            : this.editedRecord.ganttProperties.startDate;

        const endDateValue: Date = endDateElement
            ? (endDateElement as HTMLInputElement)['ej2_instances'][0].value
            : this.editedRecord.ganttProperties.endDate;
        this.handleMissingConstraintDate(
            dateValue,
            typeValue,
            constraintDate as HTMLInputElement,
            startDateValue,
            endDateValue
        );
        // Convert to Date objects for comparison
        const start: Date = new Date(startDateValue);
        const end: Date = new Date(endDateValue);
        const calendarContext: CalendarContext = this.editedRecord.ganttProperties.calendarContext;
        let constraint: Date = this.parent['assignTimeToDate'](dateValue, this.parent['getCurrentDayStartTime'](dateValue, calendarContext));
        const isValidPredecessor: IPredecessor[] = this.parent.predecessorModule['filterPredecessorsByTarget'](
            this.editedRecord.ganttProperties.predecessor,
            this.editedRecord,
            this.parent.viewType
        );
        // Handle different constraint types
        switch (typeValue) {
        case ConstraintType.MustStartOn: // 2
            constraint = dateValue = this.parent.dateValidationModule.checkStartDate(new Date(constraint));
            if (start.getTime() !== constraint.getTime()) {
                if (startDateElement) {
                    (startDateElement as HTMLInputElement)['ej2_instances'][0].value = dateValue;
                }
            }
            break;
        case ConstraintType.MustFinishOn:
            constraint.setDate(constraint.getDate() + 1);
            constraint = dateValue = this.parent.dateValidationModule.checkEndDate(new Date(constraint));
            if (end.getTime() !== constraint.getTime()) {
                dateValue = this.parent.dateValidationModule.getStartDate(
                    dateValue,
                    this.editedRecord.ganttProperties.duration,
                    this.editedRecord.ganttProperties.durationUnit,
                    this.editedRecord.ganttProperties
                );
                if (startDateElement) {
                    (startDateElement as HTMLInputElement)['ej2_instances'][0].value = dateValue;
                }
            }
            break;
        case ConstraintType.StartNoEarlierThan:
            constraint = dateValue = this.parent.dateValidationModule.checkStartDate(new Date(constraint));
            if (startDateElement) {
                (startDateElement as HTMLInputElement)['ej2_instances'][0].value = dateValue;
            }
            break;
        case ConstraintType.StartNoLaterThan: // 5
            if (
                this.editedRecord.ganttProperties.predecessor &&
                this.editedRecord.ganttProperties.predecessor.length > 0 &&
                isValidPredecessor.length !== 0
            ) {
                this.dialogConstraintDate = new Date(constraint);
                const dependencyValidationResult: {
                    isValid: boolean;
                    maxDate?: Date;
                } = this.parent.editModule.taskbarEditModule['isValidDependency'](this.editedRecord);
                if (startDateElement) {
                    (startDateElement as HTMLInputElement)['ej2_instances'][0].value = dependencyValidationResult.maxDate;
                }
            } else if (this.editedRecord.parentItem) {
                if (startDateElement) {
                    (startDateElement as HTMLInputElement)['ej2_instances'][0].value = this.parent.getRecordByID(this.editedRecord.parentItem.taskId).ganttProperties.startDate;
                }
            } else {
                if (startDateElement) {
                    (startDateElement as HTMLInputElement)['ej2_instances'][0].value = this.parent.dateValidationModule.checkStartDate(new Date(this.parent.projectStartDate));
                }
            }
            break;
        case ConstraintType.FinishNoEarlierThan: // 6
            constraint.setDate(constraint.getDate() + 1);
            constraint = dateValue = this.parent.dateValidationModule.checkEndDate(new Date(constraint));
            if (end.getTime() !== constraint.getTime()) {
                dateValue = this.parent.dateValidationModule.getStartDate(
                    dateValue,
                    this.editedRecord.ganttProperties.duration,
                    this.editedRecord.ganttProperties.durationUnit,
                    this.editedRecord.ganttProperties
                );
                if (startDateElement) {
                    (startDateElement as HTMLInputElement)['ej2_instances'][0].value = dateValue;
                }
            }
            break;
        case ConstraintType.FinishNoLaterThan: // 7
            if (
                this.editedRecord.ganttProperties.predecessor &&
                this.editedRecord.ganttProperties.predecessor.length > 0 &&
                isValidPredecessor.length !== 0
            ) {
                this.dialogConstraintDate = new Date(constraint);
                const dependencyValidationResult: {
                    isValid: boolean;
                    maxDate?: Date;
                } = this.parent.editModule.taskbarEditModule['isValidDependency'](this.editedRecord);
                if (startDateElement) {
                    (startDateElement as HTMLInputElement)['ej2_instances'][0].value = dependencyValidationResult.maxDate;
                }
            } else if (this.editedRecord.parentItem) {
                if (startDateElement) {
                    (startDateElement as HTMLInputElement)['ej2_instances'][0].value = this.parent.getRecordByID(this.editedRecord.parentItem.taskId).ganttProperties.startDate;
                }
            } else {
                if (startDateElement) {
                    (startDateElement as HTMLInputElement)['ej2_instances'][0].value = this.parent.dateValidationModule.checkStartDate(new Date(this.parent.projectStartDate));
                }
            }
            break;
        case ConstraintType.AsSoonAsPossible: // 0
            if (
                this.editedRecord.ganttProperties.predecessor &&
                this.editedRecord.ganttProperties.predecessor.length > 0 &&
                isValidPredecessor.length !== 0
            ) {
                const dependencyValidationResult: {
                    isValid: boolean;
                    maxDate?: Date;
                } = this.parent.editModule.taskbarEditModule['isValidDependency'](this.editedRecord);
                if (dependencyValidationResult.maxDate && startDateElement) {
                    (startDateElement as HTMLInputElement)['ej2_instances'][0].value = dependencyValidationResult.maxDate;
                }
            } else if (this.editedRecord.parentItem) {
                if (startDateElement) {
                    (startDateElement as HTMLInputElement)['ej2_instances'][0].value = this.parent.getRecordByID(this.editedRecord.parentItem.taskId).ganttProperties.startDate;
                }
            } else {
                if (startDateElement) {
                    (startDateElement as HTMLInputElement)['ej2_instances'][0].value = this.parent.dateValidationModule.checkStartDate(new Date(this.parent.projectStartDate));
                }
            }
            if ((constraintDate as HTMLInputElement)) {
                (constraintDate as HTMLInputElement)['ej2_instances'][0].value = null;
            }
            break;
        case ConstraintType.AsLateAsPossible: // 1
            if ((this.editedRecord as IGanttData)['parentItem']) {
                const checkedEnd: Date = this.parent.dateValidationModule.checkEndDate(
                    this.parent.getRecordByID(
                        (this.editedRecord as IGanttData).parentItem.taskId
                    ).ganttProperties.endDate
                );
                const start: Date = this.parent.dateValidationModule.getStartDate(
                    checkedEnd,
                    this.editedRecord.ganttProperties.duration,
                    this.editedRecord.ganttProperties.durationUnit,
                    this.editedRecord.ganttProperties
                );
                if ((startDateElement as HTMLInputElement)) {
                    (startDateElement as HTMLInputElement)['ej2_instances'][0].value = start;
                }
            } else {
                const checkedEnd: Date = this.parent.dateValidationModule.checkEndDate(new Date(this.parent.projectEndDate));
                const start: Date = this.parent.dateValidationModule.getStartDate(
                    checkedEnd,
                    this.editedRecord.ganttProperties.duration,
                    this.editedRecord.ganttProperties.durationUnit,
                    this.editedRecord.ganttProperties
                );
                if ((startDateElement as HTMLInputElement)) {
                    (startDateElement as HTMLInputElement)['ej2_instances'][0].value = start;
                }
            }
            if ((constraintDate as HTMLInputElement)) {
                (constraintDate as HTMLInputElement)['ej2_instances'][0].value = null;
            }
            break;
        }
    }

    protected renderPredecessorTab(itemName: string): HTMLElement {
        const ganttObj: Gantt = this.parent;
        let gridModel: GridModel = this.beforeOpenArgs[itemName as string];
        const dependencyColumn: GanttColumnModel = this.parent.columnByField[this.parent.taskFields.dependency];
        if (dependencyColumn.allowEditing === false || dependencyColumn.isPrimaryKey || this.parent.readOnly) {
            gridModel.editSettings.allowEditing = false;
            gridModel.editSettings.allowAdding = false;
            gridModel.editSettings.allowDeleting = false;
        }
        const ganttData: IGanttData = this.beforeOpenArgs.rowData;
        let preData: IPreData[] = [];
        this.taskNameCollection();
        if (this.isEdit) {
            preData = this.predecessorEditCollection(ganttData);
            this.updatePredecessorDropDownData(ganttData);
        }
        let predecessorLength: number;
        if (ganttData[this.parent.taskFields.dependency]) {
            predecessorLength = ganttData[this.parent.taskFields.dependency].split(',').length;
        }
        if (this.preTableCollection.length === 0 || this.preTableCollection.length === predecessorLength) {
            gridModel.editSettings.allowAdding = false;
        }
        gridModel.actionComplete = this.gridActionComplete.bind(this);
        gridModel.dataSource = preData;
        gridModel.enableAdaptiveUI = this.parent.enableAdaptiveUI;
        gridModel.enableRtl = this.parent.enableRtl;
        gridModel.locale = this.parent.locale;
        gridModel.actionBegin = this.gridActionBegin.bind(this);
        const columns: GridColumnModel[] = <GridColumnModel[]>gridModel.columns;
        columns[1].edit = {
            write: (args: CObject): void => {
                if (getValue('requestType', args) === 'add') {
                    setValue('rowData.uniqueId', getUid(), args);
                }
                const field: string = 'name';
                const autoObj: ComboBox = new ComboBox({
                    dataSource: new DataManager(this.idCollection),
                    popupHeight: '180px',
                    allowCustom: false,
                    enableRtl: this.parent.enableRtl,
                    fields: { value: 'text' },
                    value: args.rowData[field as string],
                    change: (arg: ChangeEventArgs) => {
                        const tr: HTMLElement = closest(arg.element, 'tr') as HTMLElement;
                        const idInput: HTMLInputElement = tr.querySelector('#' + this.parent.element.id + 'DependencyTabContainerid');
                        if (idInput) {
                            if (!isNullOrUndefined(arg.itemData) && !isNullOrUndefined(arg.item)) {
                                idInput.value = (arg.itemData as IPreData).id;
                            } else {
                                idInput.value = '';
                            }
                        }
                    },
                    autofill: true
                });
                autoObj.appendTo(args.element as HTMLElement);
            },
            read: (args: HTMLElement): string => {
                const ej2Instance: ComboBoxModel =
                    <CObject>(<EJ2Instance>args).ej2_instances[0];
                return ej2Instance.value as string;
            }
        };
        const tabIndex: number = this.getDialogTabIndex('Dependency');
        let dialogField: AddDialogFieldSettingsModel;
        if (!this.isEdit) {
            dialogField = this.parent.addDialogFields[tabIndex as number];
        } else if (this.isEdit) {
            dialogField = this.parent.editDialogFields[tabIndex as number];
        }
        const toolbarCollection: (string | ItemModel | ToolbarItem)[] = [];
        let allProperty: GridModel;
        const columnCollection: any = [];
        let toolbar: (string | ItemModel | ToolbarItem)[];
        if (!isNullOrUndefined(dialogField) && !isNullOrUndefined(dialogField.additionalParams)) {
            allProperty = dialogField.additionalParams as GridModel;
        }
        this.setInjected(dialogField, allProperty, Grid, toolbar, toolbarCollection, gridModel, columnCollection);
        Grid.Inject(Edit, Page, GridToolbar, ForeignKey);
        gridModel = Object.assign({}, gridModel, allProperty);
        gridModel.toolbar = (gridModel.toolbar || []).concat(toolbarCollection);
        const columnCollections: Column[] | string[] | ColumnModel[] = this.updateColumns(columnCollection, gridModel.columns as Column[]);
        gridModel.columns = columnCollections;
        const gridObj: Grid = new Grid(gridModel);
        const divElement: HTMLElement = this.createDivElement('e-dependent-div', ganttObj.element.id + '' + itemName + 'TabContainer');
        gridObj.appendTo(divElement);
        return divElement;
    }

    protected getPredecessorModel(fields: string[]): Object {
        if (isNullOrUndefined(fields) || fields.length === 0) {
            fields = ['ID', 'Name', 'Type', 'Offset', 'UniqueId'];
        }
        const inputModel: GridModel = {};
        inputModel.editSettings = { allowEditing: true, allowAdding: true, allowDeleting: true, mode: 'Normal' };
        inputModel.locale = this.parent.locale;
        inputModel.dataSource = [];
        inputModel.rowHeight = this.parent.isAdaptive ? 48 : null;
        inputModel.toolbar = [
            {
                id: this.parent.element.id + 'DependencyTabContainer' + '_add', prefixIcon: 'e-add',
                tooltipText: this.localeObj.getConstant('add'), align: 'Right',
                text: this.resolveCondition(
                    this.parent.isAdaptive as boolean,
                    '',
                    this.localeObj.getConstant('add')
                )
            },
            {
                id: this.parent.element.id + 'DependencyTabContainer' + '_delete', prefixIcon: 'e-delete',
                tooltipText: this.localeObj.getConstant('delete'), align: 'Right',
                text: this.resolveCondition(
                    this.parent.isAdaptive as boolean,
                    '',
                    this.localeObj.getConstant('delete')
                )
            }
        ];
        const columns: GridColumnModel[] = [];
        for (let i: number = 0; i < fields.length; i++) {
            let column: GridColumnModel = {};
            if (fields[i as number].toLowerCase() === 'id') {
                column = {
                    field: 'id', headerText: this.localeObj.getConstant('id'), allowEditing: false, width: '70px'
                };
                columns.push(column);
            } else if (fields[i as number].toLowerCase() === 'name') {
                column = {
                    field: 'name', headerText: this.localeObj.getConstant('name'), editType: 'stringedit', width: '250px',
                    validationRules: { required: true }
                };
                columns.push(column);
            } else if (fields[i as number].toLowerCase() === 'type') {
                column = {
                    field: 'type', headerText: this.localeObj.getConstant('type'), editType: 'dropdownedit',
                    dataSource: this.getAvailableDependencyTypes(), foreignKeyField: 'id', foreignKeyValue: 'text',
                    defaultValue: 'FS', validationRules: { required: true }, width: '150px'
                };
                columns.push(column);
            } else if (fields[i as number].toLowerCase() === 'offset') {
                column = {
                    field: 'offset', headerText: this.localeObj.getConstant('offset'), editType: 'stringedit',
                    defaultValue: this.parent.dataOperation.getDurationString(
                        0, (this.beforeOpenArgs.rowData as IGanttData).ganttProperties.durationUnit),
                    validationRules: { required: true }, width: '100px'
                };
                columns.push(column);
            } else if (fields[i as number].toLowerCase() === 'uniqueid') {
                column = {
                    field: 'uniqueId', isPrimaryKey: true, visible: false, defaultValue: getUid().toString()
                };
                columns.push(column);
            }
        }
        inputModel.columns = columns;
        inputModel.height = this.resolveCondition(
            (this.parent.isAdaptive || this.parent.enableAdaptiveUI) as boolean,
            '100%',
            '153px'
        );
        return inputModel;
    }

    protected validateSegmentFields(ganttObj: Gantt, columnName: string, cellValue: string, args: CObject): void {
        const taskSettings: TaskFieldsModel = this.parent.taskFields;
        const calendarContext: CalendarContext = this.parent.defaultCalendarContext;
        if (!isNullOrUndefined(taskSettings.duration) && taskSettings.duration.toLowerCase() === columnName.toLowerCase()) {
            if (!isNullOrUndefined(cellValue) && cellValue !== '') {
                // To update the positive value if negative value is updated in segement tab duration fields
                const tempDuration: Object = this.parent.dateValidationModule.getDurationValue(cellValue);
                this.selectedSegment[taskSettings.duration] = Math.abs(Number(getValue('duration', tempDuration)));
                let endDate: Date = ganttObj.dataOperation.getEndDate(
                    this.selectedSegment[taskSettings.startDate], Math.abs(Number(getValue('duration', tempDuration))),
                    this.editedRecord.ganttProperties.durationUnit, this.editedRecord.ganttProperties, false
                );
                endDate = ganttObj.dataOperation.checkEndDate(endDate, this.editedRecord.ganttProperties, false);
                this.selectedSegment[taskSettings.endDate] = endDate;
            }
        }
        if (!isNullOrUndefined(taskSettings.startDate) && taskSettings.startDate.toLowerCase() === columnName.toLowerCase()) {
            if (cellValue !== '') {
                let startDate: Date = this.parent.dateValidationModule.getDateFromFormat(cellValue);
                startDate = this.parent.dateValidationModule.checkStartDate(startDate);
                this.selectedSegment[taskSettings.startDate] = startDate;

                if (!isNullOrUndefined(taskSettings.endDate)) {
                    this.selectedSegment.endDate = this.parent.dataOperation.getEndDate(
                        startDate, this.selectedSegment[taskSettings.duration], this.editedRecord.ganttProperties.durationUnit,
                        this.editedRecord.ganttProperties, false
                    );
                }
            }
        }
        if (!isNullOrUndefined(taskSettings.endDate) && taskSettings.endDate.toLowerCase() === columnName.toLowerCase()) {
            if (cellValue !== '') {
                let endDate: Date = this.parent.dateValidationModule.getDateFromFormat(cellValue);
                const dayEndTime: number = this.parent['getCurrentDayEndTime'](endDate, calendarContext);
                if (endDate.getHours() === 0 && dayEndTime !== 86400) {
                    this.parent.dateValidationModule.setTime(dayEndTime, endDate);
                }
                endDate = this.parent.dateValidationModule.checkEndDate(endDate, this.editedRecord.ganttProperties);
                this.selectedSegment[taskSettings.endDate] = endDate;
                this.selectedSegment[taskSettings.duration] = this.parent.dataOperation.getDuration(
                    this.selectedSegment[taskSettings.startDate], this.selectedSegment[taskSettings.endDate],
                    this.editedRecord.ganttProperties.durationUnit,
                    true, false, true, calendarContext
                );
            }
        }
        if (!isNullOrUndefined(taskSettings.startDate)) {
            this.updateSegmentField(taskSettings.startDate, args, this.selectedSegment);
        }
        if (!isNullOrUndefined(taskSettings.endDate)) {
            this.updateSegmentField(taskSettings.endDate, args, this.selectedSegment);
        }
        if (!isNullOrUndefined(taskSettings.duration)) {
            this.updateSegmentField(taskSettings.duration, args, this.selectedSegment);
        }
    }

    protected updateSegmentsData(segmentForm: HTMLElement): void {
        const gridObj: Grid = <Grid>(<EJ2Instance>segmentForm).ej2_instances[0];
        const isEdit: boolean = gridObj.isEdit;
        let dataSource: ITaskSegment[];
        if (gridObj.isEdit) {
            gridObj.endEdit();
        }
        if (isEdit && gridObj.currentViewData.length !== gridObj.dataSource['length']) {
            dataSource = (gridObj.dataSource as ITaskSegment[]).map((item: any) => {
                const copy: any = Object.assign({}, item) as any;
                delete copy[this.parent.taskFields.id as string];
                return copy as ITaskSegment;
            });
        } else {
            dataSource = (gridObj.currentViewData as ITaskSegment[]).map((item: any) => {
                const copy: any = Object.assign({}, item) as any;
                delete copy[this.parent.taskFields.id as string];
                return copy as ITaskSegment;
            });
        }
        this.updateSegmentTaskData(dataSource);
    }

    protected resetValues(): void {
        this.isEdit = false;
        this.isAddNewResource = false;
        this.editedRecord = {};
        this.parent['triggeredColumnName'] = '';
        this.rowData = {};
        this.rowIndex = -1;
        this.addedRecord = null;
        this.ganttResources = [];
        this.dialogEditValidationFlag = false;
        this.isFromAddDialog = false;
        this.isFromEditDialog = false;
        this.dialogConstraintDate = null;
        if (this.dialog && !this.dialogObj.isDestroyed) {
            this.destroyDialogInnerElements();
            this.dialogObj.destroy();
            remove(this.dialog);
            this.dialog = null;
        }
    }

    protected createFormObj(form: HTMLFormElement, rules: { [name: string]: { [rule: string]: Object } }): FormValidator {
        return new FormValidator(form, {
            rules: rules,
            locale: this.parent.locale,
            validationComplete: (args: { status: string, inputName: string, element: HTMLElement, message: string }) => {
                this.validationComplete(args);
            },
            customPlacement: (inputElement: HTMLElement, error: HTMLElement) => {
                const nameAttribute: string = inputElement.getAttribute('name');
                if (nameAttribute) {
                    const columnName: string = nameAttribute;
                    this.valErrorPlacement(inputElement, error, columnName);
                } else {
                    return;
                }
            }
        });
    }

    /**
     * Method to validate add and edit dialog fields property.
     *
     * @returns {void} .
     * @private
     */
    public processDialogFields(): void {
        if (isNullOrUndefined(this.parent.editDialogFields) ||
            this.parent.editDialogFields && this.parent.editDialogFields.length === 0) {
            this.updatedEditFields = this.getDefaultDialogFields();
            this.updatedEditFields = this.validateDialogFields(this.updatedEditFields);
        } else {
            this.updatedEditFields = this.validateDialogFields(this.parent.editDialogFields);
        }
        if (isNullOrUndefined(this.parent.addDialogFields) ||
            this.parent.addDialogFields && this.parent.addDialogFields.length === 0) {
            this.updatedAddFields = this.getDefaultDialogFields();
            this.updatedAddFields = this.validateDialogFields(this.updatedAddFields);
        } else {
            this.updatedAddFields = this.validateDialogFields(this.parent.addDialogFields);
        }
    }

    protected updateCustomTab(customElement: HTMLElement): void {
        this.updateGeneralTab(customElement, true);
    }
}
