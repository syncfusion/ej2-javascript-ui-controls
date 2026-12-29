import { CObject } from '../../base/enum';
import { Gantt } from '../../base/gantt';
import { IGanttData, ITaskData, ITaskSegment } from '../../base/interface';
import { ColumnModel as GanttColumnModel } from '../../models/column';
import { AddDialogFieldSettingsModel, TaskFieldsModel } from '../../models/models';
import { closest, createElement, extend, isNullOrUndefined } from '@syncfusion/ej2-base';
import { CheckBoxModel } from '@syncfusion/ej2-buttons';
import { DatePickerModel } from '@syncfusion/ej2-calendars';
import { ChangeEventArgs, DropDownListModel } from '@syncfusion/ej2-dropdowns';
import { Column, ColumnModel, Edit, ForeignKey, Grid, GridModel, Page, Toolbar as GridToolbar, ToolbarItem, getObject } from '@syncfusion/ej2-grids';
import { NumericTextBoxModel, TextBox } from '@syncfusion/ej2-inputs';
import { ItemModel, SelectEventArgs } from '@syncfusion/ej2-navigations';
import { EJ2Instance, Inputs } from './dialog-edit-interface';
import { DialogEdit } from '../dialog-edit';
import { DialogEditSave } from './dialog-edit-save';

/**
 * Input models and rendering, Segments tab, and the button and tab events. Depth 4.
 *
 * One layer of the `DialogEdit` class, not a collaborator. `DialogEdit`
 * extends the top of this chain, so every member below is part of
 * `DialogEdit` at runtime. See ./dialog-edit.ts for the full chain.
 */
export abstract class DialogEditInput extends DialogEditSave {
    protected createInputModel(column: GanttColumnModel, fieldsModel: object): object {
        const ganttObj: Gantt = this.parent;
        const locale: string = this.parent.locale;
        const taskSettings: TaskFieldsModel = this.parent.taskFields;
        const common: Object = {
            placeholder: column.headerText,
            floatLabelType: 'Auto'
        };
        if (!isNullOrUndefined(this.parent.taskFields.id) && !isNullOrUndefined(this.parent.columnMapping.id)
        && !isNullOrUndefined(this.numericOrString) ) {
            if (taskSettings.id === column.field) {
                column.editType = this.numericOrString;
            }
        }
        if (column['editTemplate']) {
            const index: number = this.parent.currentViewData.indexOf(this.rowData);
            const templateCompiler: Function = this.parent.chartRowsModule.templateCompiler(column['editTemplate']);
            const template: NodeList = templateCompiler(
                extend({ index: index }, this.editedRecord), this.parent, 'EditTemplate',
                this.parent.chartRowsModule.getTemplateID('EditTemplate'), false, undefined, null, this.parent.treeGrid['root']);
            fieldsModel[column.field] = template;
        }
        else {
            switch (column.editType) {
            case 'booleanedit':
            {
                const checkboxModel: CheckBoxModel = {
                    label: column.headerText,
                    locale: locale,
                    enableRtl: this.parent.enableRtl
                };
                fieldsModel[column.field] = checkboxModel;
                break;
            }
            case 'defaultedit':
            case 'stringedit':
            {
                const textBox: TextBox = common as TextBox;
                textBox.enableRtl = this.parent.enableRtl;
                if (column.field === ganttObj.columnMapping.duration ||
                    column.field === ganttObj.columnMapping.id || column.field === ganttObj.columnMapping.startDate ||
                    column.field === ganttObj.columnMapping.endDate || column.field === ganttObj.columnMapping.baselineDuration) {
                    textBox.change = (args: CObject): void => {
                        if (!this.isTriggered) {
                            if ((column.field === this.parent.taskFields.duration ||
                                column.field === this.parent.taskFields.work ||
                                column.field === this.parent.taskFields.baselineDuration) && !this.isTriggered) {
                                this.isTriggered = true;
                                this.parent['triggeredColumnName'] = column.field;
                            }
                            this.validateScheduleFields(args, column, ganttObj);
                        }
                        else {
                            this.parent['triggeredColumnName'] = '';
                        }
                    };
                }
                fieldsModel[column.field] = common;
                break;
            }
            case 'numericedit':
            {
                const numeric: NumericTextBoxModel = <NumericTextBoxModel>common;
                numeric.enableRtl = this.parent.enableRtl;
                if (taskSettings.progress === column.field) {
                    numeric.min = 0;
                    numeric.max = 100;
                }
                numeric.change = (args: CObject): void => {
                    if (!this.isTriggered) {
                        if ((column.field === this.parent.taskFields.duration ||
                            column.field === this.parent.taskFields.work) && !this.isTriggered) {
                            this.isTriggered = true;
                            this.parent['triggeredColumnName'] = column.field;
                        }
                        this.validateScheduleFields(args, column, ganttObj);
                    }
                    else {
                        this.parent['triggeredColumnName'] = '';
                    }
                };
                fieldsModel[column.field] = numeric;
                break;
            }
            case 'datepickeredit':
            {
                const datePickerObj: DatePickerModel = common as DatePickerModel;
                datePickerObj.format = this.parent.getDateFormat();
                datePickerObj.enableRtl = this.parent.enableRtl;
                datePickerObj.strictMode = true;
                datePickerObj.firstDayOfWeek = ganttObj.timelineModule.customTimelineSettings.weekStartDay;
                if (column.field === ganttObj.columnMapping.startDate ||
                    column.field === ganttObj.columnMapping.endDate ||
                    column.field === ganttObj.columnMapping.constraintDate ||
                    column.field === ganttObj.columnMapping.baselineStartDate ||
                    column.field === ganttObj.columnMapping.baselineEndDate) {
                    const isBaseline: boolean = column.field === ganttObj.columnMapping.baselineStartDate ||
                        column.field === ganttObj.columnMapping.baselineEndDate;
                    if (!isBaseline) {
                        datePickerObj.renderDayCell = this.parent.renderWorkingDayCell.bind(this.parent);
                    }
                    datePickerObj.change = (args: CObject): void => {
                        if (column.field !== taskSettings.constraintDate) {
                            this.validateScheduleFields(args, column, ganttObj);
                        } else {
                            this.processAndValidateScheduleDates(ganttObj, taskSettings);
                        }
                    };
                }
                fieldsModel[column.field] = datePickerObj;
                break;
            }
            case 'datetimepickeredit':
            {
                const dateTimePickerObj: DatePickerModel = common as DatePickerModel;
                dateTimePickerObj.format = this.parent.getDateFormat();
                dateTimePickerObj.enableRtl = this.parent.enableRtl;
                dateTimePickerObj.strictMode = true;
                dateTimePickerObj.firstDayOfWeek = ganttObj.timelineModule.customTimelineSettings.weekStartDay;
                if (column.field === ganttObj.columnMapping.startDate ||
                    column.field === ganttObj.columnMapping.endDate ||
                    column.field === ganttObj.columnMapping.baselineStartDate ||
                    column.field === ganttObj.columnMapping.baselineEndDate) {
                    const isBaseline: boolean = column.field === ganttObj.columnMapping.baselineStartDate ||
                        column.field === ganttObj.columnMapping.baselineEndDate;
                    if (!isBaseline) {
                        dateTimePickerObj.renderDayCell = this.parent.renderWorkingDayCell.bind(this.parent);
                    }
                    dateTimePickerObj.change = (args: CObject): void => {
                        if (column.field !== taskSettings.constraintDate) {
                            this.validateScheduleFields(args, column, ganttObj);
                        } else {
                            this.processAndValidateScheduleDates(ganttObj, taskSettings);
                        }
                    };
                }
                fieldsModel[column.field] = dateTimePickerObj;
                break;
            }
            case 'dropdownedit':
                if (column.field === ganttObj.columnMapping.type || column.field === ganttObj.columnMapping.manual ||
                    column.field === ganttObj.columnMapping.constraintType) {
                    const dataKey: string = 'dataSource';
                    const fieldsKey: string = 'fields';
                    const types: Record<string, unknown>[] = [
                        { 'ID': 1, 'Value': 'FixedUnit' }, { 'ID': 2, 'Value': 'FixedWork' }, { 'ID': 3, 'Value': 'FixedDuration' }];
                    common[dataKey as string] = types;
                    common[fieldsKey as string] = { value: 'Value' };
                    const dropDownListObj: DropDownListModel = common as DropDownListModel;
                    dropDownListObj.enableRtl = this.parent.enableRtl;
                    dropDownListObj.change = (args: CObject | ChangeEventArgs): void => {
                        if (column.field === taskSettings.manual) {
                            this.editedRecord.ganttProperties.isAutoSchedule = !args.value;
                        }
                        if (column.field !== taskSettings.constraintType) {
                            this.validateScheduleFields(args as CObject, column, ganttObj);
                        } else {
                            this.dialogConstraintValue = Number(args.value);
                            this.processAndValidateScheduleDates(ganttObj, taskSettings);
                        }
                    };
                }
                fieldsModel[column.field] = common;
                break;
            case 'maskededit':
                fieldsModel[column.field] = common;
                break;
            }
        }
        if (!isNullOrUndefined(column.edit) && !isNullOrUndefined(column.edit.params)) {
            extend(fieldsModel[column.field], column.edit.params);
        }
        return fieldsModel;
    }

    protected renderInputElements(inputModel: CObject, column: GanttColumnModel): HTMLElement {
        const ganttId: string = this.parent.element.id;
        const ganttData: IGanttData = this.editedRecord;
        const divElement: HTMLElement = this.createDivElement('e-edit-form-column');
        let inputElement: HTMLElement;
        let tr: HTMLElement;
        let td: HTMLElement;
        if (this.parent.enableAdaptiveUI) {
            tr = createElement('tr');
            td = createElement('td');
            divElement.style.width = '100%';
        }
        const editArgs: Record<string, unknown> = { column: column, data: ganttData };
        if (!isNullOrUndefined(column.edit) && Object.prototype.hasOwnProperty.call(column.edit, 'create') &&
        !Object.prototype.hasOwnProperty.call(column.edit, 'params')) {
            let create: Function = column.edit.create as Function;
            if (typeof create === 'string') {
                create = getObject(create, window);
                inputElement = create(editArgs);
            } else {
                inputElement = (column.edit.create as Function)(editArgs);
            }
            inputElement.className = '';
            inputElement.setAttribute('type', 'text');
            inputElement.setAttribute('id', ganttId + '' + column.field);
            inputElement.setAttribute('name', column.field);
            inputElement.setAttribute('title', column.field);
            divElement.appendChild(inputElement);
        } else {
            inputElement = this.createInputElement('', ganttId + '' + column.field, column.field);
            divElement.appendChild(inputElement);
        }
        inputModel.enabled = !isNullOrUndefined(inputModel.enabled) ? inputModel.enabled : !this.isCheckIsDisabled(column);
        if (column.field === this.parent.taskFields.constraintType && ganttData.hasChildRecords) {
            const asSoonAsPossibleText: string = this.parent.treeGridModule['getLocalizedConstraintTypeText']('AsSoonAsPossible');
            const startNoEarlierThanText: string = this.parent.treeGridModule['getLocalizedConstraintTypeText']('StartNoEarlierThan');
            const finishNoLaterThanText: string = this.parent.treeGridModule['getLocalizedConstraintTypeText']('FinishNoLaterThan');
            inputModel.dataSource = (inputModel.dataSource as any[]).filter(({ text }: { text: string }) =>
                text === asSoonAsPossibleText ||
                text === startNoEarlierThanText ||
                text === finishNoLaterThanText
            );
        }
        if (column.field === this.parent.taskFields.duration) {
            if (!isNullOrUndefined(column.valueAccessor)) {
                if (typeof column.valueAccessor === 'string') {
                    const valueAccessor: Function = getObject(column.valueAccessor, window);
                    inputModel.value = valueAccessor(column.field, ganttData, column);
                }
                else if (column.editType === 'numericedit') {
                    inputModel.value = ganttData.ganttProperties.duration;
                }
                else {
                    inputModel.value = (column.valueAccessor as Function)(column.field, ganttData, column);
                }
            } else if (isNullOrUndefined(column.edit)) {
                const ganttProp: ITaskData = ganttData.ganttProperties;
                inputModel.value = this.parent.dataOperation.getDurationString(ganttProp.duration, ganttProp.durationUnit);
            }
        }
        else if (column.field === this.parent.taskFields.baselineDuration) {
            if (!isNullOrUndefined(column.valueAccessor)) {
                if (typeof column.valueAccessor === 'string') {
                    const valueAccessor: Function = getObject(column.valueAccessor, window);
                    inputModel.value = valueAccessor(column.field, ganttData, column);
                } else {
                    inputModel.value = (column.valueAccessor as Function)(column.field, ganttData, column);
                }
            } else if (isNullOrUndefined(column.edit)) {
                const ganttProp: ITaskData = ganttData.ganttProperties;
                inputModel.value = this.parent.dataOperation.getDurationString(ganttProp.baselineDuration, ganttProp.durationUnit);
            }
        } else {
            if (column.editType === 'booleanedit') {
                if (ganttData[column.field] === true) {
                    inputModel.checked = true;
                } else {
                    inputModel.checked = false;
                }
            } else {
                if (!this.parent.taskFields[column.field] && column.editType === 'numericedit' && (ganttData[column.field] === '' || ganttData[column.field] === 0)) {
                    inputModel.value = 0;
                }
                else {
                    inputModel.value = ganttData[column.field];
                }
            }
        }
        if (!isNullOrUndefined(column.edit) && Object.prototype.hasOwnProperty.call(column.edit, 'write') &&
        !Object.prototype.hasOwnProperty.call(column.edit, 'params')) {
            let write: Function = column.edit.write as Function;
            let inputObj: Inputs;
            if (typeof write === 'string') {
                write = getObject(write, window);
                inputObj = write({
                    column: column, rowData: ganttData, element: inputElement
                });
            } else {
                inputObj = (column.edit.write as Function)({
                    column: column, rowData: ganttData, element: inputElement
                });
            }
            if (column.field === this.parent.taskFields.duration) {
                inputObj.change = (args: CObject): void => {
                    this.validateScheduleFields(args, column, this.parent);
                };
            }
        } else {
            const inputObj: Inputs = new this.inputs[column.editType](inputModel);
            inputObj.appendTo(inputElement);
        }
        if (this.parent.enableAdaptiveUI) {
            td.appendChild(divElement);
            tr.appendChild(td);
            return tr;
        }
        else {
            return divElement;
        }
    }

    protected buttonClick(e: MouseEvent): void {
        const target: HTMLElement = e.target as HTMLElement;
        target.style.pointerEvents = 'none';
        if ((this.localeObj.getConstant('cancel')).toLowerCase() === (e.target as HTMLInputElement).innerText.trim().toLowerCase()) {
            if (this.dialog && !this.dialogObj.isDestroyed) {
                this.CustomformObj = null;
                this.formObj = null;
                this.storeValidTab = null;
                this.customFieldColumn = [];
                this.taskFieldColumn = [];
                this.dialogObj.hide();
                this.dialogClose();
            }
        } else {
            if (this.CustomformObj) {
                if (!this.CustomformObj.validate()) {
                    target.style.pointerEvents = '';
                    return;
                }
            }
            if (this.formObj) {
                /* eslint-disable-next-line */
                const formValid: any = this.formObj.validate();
                if (!formValid) {
                    target.style.pointerEvents = '';
                    return;
                }
            }
            if (this.storeDependencyTab || this.firstOccuringTab === 'Dependency') {
                /* eslint-disable-next-line */
                let dependencyTab: any;
                if (this.firstOccuringTab === 'Dependency') {
                    const element: Element = (e.target as Element).closest('#' + this.parent.element.id + '_dialog');
                    dependencyTab = element.querySelector('.e-gridform');
                } else {
                    dependencyTab = this.storeDependencyTab.querySelector('.e-gridform');
                }
                if (dependencyTab) {
                    const dependencyTabValid: boolean = dependencyTab['ej2_instances'][0].validate();
                    if (!dependencyTabValid) {
                        target.style.pointerEvents = '';
                        return;
                    }
                }
            }
            if (this.storeResourceTab || this.firstOccuringTab === 'Resources') {
                /* eslint-disable-next-line */
                let resourceTab: any;
                if (this.firstOccuringTab === 'Resources') {
                    const element: Element = (e.target as Element).closest('#' + this.parent.element.id + '_dialog');
                    resourceTab = element.querySelector('.e-gridform');
                } else {
                    resourceTab = this.storeResourceTab.querySelector('.e-gridform');
                }

                if (resourceTab) {
                    this.parent.editModule.dialogModule['isResourceTab'] = true;
                    const resourceTabValid: boolean = resourceTab['ej2_instances'][0].validate();
                    if (!resourceTabValid) {
                        target.style.pointerEvents = '';
                        return;
                    }
                }
            }
            this.initiateDialogSave();
            this.parent['updateDuration'] = false;
            this.CustomformObj = null;
            this.formObj = null;
            this.storeValidTab = null;
            this.customFieldColumn = [];
            this.taskFieldColumn = [];
            target.style.pointerEvents = 'auto';
        }
    }

    protected tabSelectedEvent(args: SelectEventArgs): void {
        const ganttObj: Gantt = this.parent;
        const id: string = (args.selectedContent.childNodes[0] as HTMLElement).id;
        const dialogModule: DialogEdit = this.parent.editModule.dialogModule;
        const dialog: HTMLElement = dialogModule.dialog;
        const hasEditedBatchCell: boolean = dialog.getElementsByClassName('e-editedcell').length > 0;
        const hasEditedOrAddedRow: boolean = dialog.getElementsByClassName('e-editedrow').length > 0 ||
            dialog.getElementsByClassName('e-addedrow').length > 0;

        if (dialogModule.storeResourceTab && hasEditedBatchCell) {
            (document.querySelector('#' + ganttObj.element.id + '' + 'Resources' +
                'TabContainer_gridcontrol') as any).ej2_instances[0].saveCell();
        }
        else if (hasEditedOrAddedRow && dialogModule.storeDependencyTab) {
            (document.querySelector('#' + ganttObj.element.id + '' + 'Dependency' +
                'TabContainer') as any).ej2_instances[0].editModule.batchSave();
        }
        if (id === ganttObj.element.id + 'DependencyTabContainer') {
            this.storeDependencyTab = args.selectedContent;
        }
        if (id === ganttObj.element.id + 'ResourcesTabContainer') {
            this.storeResourceTab = args.selectedContent;
        }
        if (id === ganttObj.element.id + 'Custom0TabContainer') {
            const columns: ColumnModel[] = this.parent.treeGrid.grid.getColumns();
            /* eslint-disable-next-line */
            const isValidateColumn: boolean = columns.some((obj: any) => obj.validationRules);
            if (isValidateColumn) {
                this.changeFormObj(args.selectedContent);
            }
        }
        if (id === ganttObj.element.id + 'GeneralTabContainer') {
            const columns: ColumnModel[] = this.parent.treeGrid.grid.getColumns();
            /* eslint-disable-next-line */
            const isValidateColumn: boolean = columns.some((obj: any) => obj.validationRules);
            if (isValidateColumn) {
                this.changeFormObj(args.selectedContent);
            }
        }
        if (this.parent.isAdaptive || this.parent.enableAdaptiveUI) {
            this.responsiveTabContent(id, ganttObj);
        }
        if (id === ganttObj.element.id + 'ResourcesTabContainer') {
            this.resourceSelection(id);
        } else if (id === ganttObj.element.id + 'NotesTabContainer') {
            if (this.notesEditor) {
                this.notesEditor.refresh();
            }
        } else if (id === ganttObj.element.id + 'SegmentsTabContainer') {
            if (isNullOrUndefined((this.beforeOpenArgs.rowData as IGanttData).ganttProperties.startDate)) {
                ((<EJ2Instance>document.getElementById(id)).ej2_instances[0] as Grid)
                    .enableToolbarItems([this.parent.element.id + 'SegmentsTabContainer' + '_add'], false);
            } else {
                ((<EJ2Instance>document.getElementById(id)).ej2_instances[0] as Grid)
                    .enableToolbarItems([this.parent.element.id + 'SegmentsTabContainer' + '_add'], true);
            }

        }
    }

    protected renderSegmentsTab(itemName: string): HTMLElement {
        const ganttObj: Gantt = this.parent;
        let gridModel: GridModel = this.beforeOpenArgs[itemName as string];
        gridModel.enableAdaptiveUI = this.parent.enableAdaptiveUI;
        gridModel['isFromGantt'] = true;
        const ganttData: IGanttData = this.beforeOpenArgs.rowData;
        let preData: ITaskSegment[] = [];
        if (this.isEdit) {
            preData = isNullOrUndefined(ganttData.taskData[this.parent.taskFields['segments']]) ? [] : ganttData.taskData[this.parent.taskFields['segments']];
        }
        /* eslint-disable-next-line */
        preData.map((item: any, index: number) => {
            if (isNullOrUndefined(item[this.parent.taskFields['id']])) {
                item[this.parent.taskFields['id']] = index;
            }
        });
        gridModel.dataSource = preData;
        gridModel.actionBegin = this.segmentGridActionBegin.bind(this);
        const tabIndex: number = this.getDialogTabIndex('Segments');
        let dialogField: AddDialogFieldSettingsModel;
        if (!this.isEdit) {
            dialogField = this.parent.addDialogFields[tabIndex as number];
        } else if (this.isEdit) {
            dialogField = this.parent.editDialogFields[tabIndex as number];
        }
        let allProperty: GridModel;
        const toolbarCollection: (string | ItemModel | ToolbarItem)[] = [];
        /* eslint-disable-next-line */
        let columnCollection: any = [];
        let toolbar: (string | ItemModel | ToolbarItem)[];
        if (!isNullOrUndefined(dialogField) && !isNullOrUndefined(dialogField.additionalParams)) {
            allProperty = (dialogField.additionalParams) as GridModel;
        }
        this.setInjected(dialogField, allProperty, Grid, toolbar, toolbarCollection, gridModel, columnCollection);
        Grid.Inject(Edit, Page, GridToolbar, ForeignKey);
        gridModel = Object.assign({}, gridModel, allProperty);
        gridModel.toolbar = toolbarCollection.concat(gridModel.toolbar);
        const columnCollections: Column[] | string[] | ColumnModel[] = this.updateColumns(columnCollection, gridModel.columns as Column[]);
        gridModel.columns = columnCollections;
        const gridObj: Grid = new Grid(gridModel);
        const divElement: HTMLElement = this.createDivElement('', ganttObj.element.id + '' + itemName + 'TabContainer');
        gridObj.appendTo(divElement);
        return divElement;
    }
}
