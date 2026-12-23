import { CObject } from '../../base/enum';
import { Gantt } from '../../base/gantt';
import { ActionBeginArgs } from '../../base/interface';
import { ColumnModel as GanttColumnModel } from '../../models/column';
import { AddDialogFieldSettingsModel, TaskFieldsModel } from '../../models/models';
import { createElement, getValue, isNullOrUndefined, setValue } from '@syncfusion/ej2-base';
import { DatePicker, DatePickerModel } from '@syncfusion/ej2-calendars';
import { ColumnModel, ColumnModel as GridColumnModel, Filter, GridModel } from '@syncfusion/ej2-grids';
import { TextBox, TextBoxModel } from '@syncfusion/ej2-inputs';
import { Tab, TabItemModel, TabModel } from '@syncfusion/ej2-navigations';
import { Dialog, DialogModel, PositionDataModel } from '@syncfusion/ej2-popups';
import { EJ2Instance } from './dialog-edit-interface';
import { DialogEditInput } from './dialog-edit-input';

/**
 * Tab construction and the dialog itself. Depths 5-9.
 *
 * One layer of the `DialogEdit` class, not a collaborator. `DialogEdit`
 * extends the top of this chain, so every member below is part of
 * `DialogEdit` at runtime. See ./dialog-edit.ts for the full chain.
 */
export abstract class DialogEditTabs extends DialogEditInput {
    protected renderGeneralTab(itemName: string, isCustomTab?: boolean): HTMLElement {
        const ganttObj: Gantt = this.parent;
        /* eslint-disable-next-line */
        const addFields: any = [];
        let divElement: HTMLElement;
        const itemModel: Object = this.beforeOpenArgs[itemName as string];
        if (isCustomTab) {
            divElement = this.createDivElement('e-edit-form-row', ganttObj.element.id
            + '' + itemName + 'TabContainer');
        }
        else {
            divElement = this.createFormElement('e-edit-form-row', ganttObj.element.id
            + '' + itemName + 'TabContainer');
        }
        let table: HTMLElement;
        let tbody: HTMLElement;
        if (this.parent.enableAdaptiveUI) {
            divElement.style.height = '100%';
            table = createElement('table', { className: 'e-table' });
            table.style.width = '100%';
            tbody = createElement('tbody');
        }
        const getId: string = divElement.id;
        for (const key of Object.keys(itemModel)) {
            if (this.parent.columnByField[key as string].visible === false || key === 'WBSCode' || key === 'WBSPredecessor' || key === 'SerialNumber') {
                continue;
            }
            const column: GanttColumnModel = this.parent.columnByField[key as string];
            const inputModel: any = itemModel[key as string];
            let inputElements: HTMLElement;
            if (column['editTemplate']) {
                const childElement: HTMLElement = this.createDivElement('e-edit-form-column');
                inputModel.forEach((el : any)  => childElement.appendChild(el));
                inputElements = childElement;
            }
            else {
                inputElements = this.renderInputElements(inputModel, column);
            }
            if (this.parent.enableAdaptiveUI) {
                tbody.appendChild(inputElements);
            }
            else {
                divElement.appendChild(inputElements);
            }
            addFields.push(key);
        }
        if (this.parent.enableAdaptiveUI) {
            table.appendChild(tbody);
            divElement.appendChild(table);
        }
        if (getId !== divElement.id) {
            divElement.id = getId;
        }
        const tabIndex: number = this.getDialogTabIndex('General');
        let fields: string[] = [];
        if (!this.isEdit && !isNullOrUndefined(this.parent.addDialogFields[tabIndex as number]) &&
        !isNullOrUndefined(this.parent.addDialogFields[tabIndex as number].fields)) {
            fields = this.parent.addDialogFields[tabIndex as number].fields;
        }
        else if (this.isEdit && !isNullOrUndefined(this.parent.editDialogFields[tabIndex as number]) &&
        !isNullOrUndefined(this.parent.editDialogFields[tabIndex as number].fields)) {
            fields = this.parent.editDialogFields[tabIndex as number].fields;
        }
        if (!isNullOrUndefined(fields)) {
            const templateFields: string[] = fields.filter((item: string) => !addFields.includes(item));
            if (!isNullOrUndefined(templateFields)) {
                const template: string[] = templateFields;
                for (let i: number = 0; i <= template.length - 1; i++) {
                    const scriptElement: HTMLScriptElement | null = document.getElementById(template[i as number]) as HTMLScriptElement;
                    if (!isNullOrUndefined(scriptElement)) {
                        const templateContent: string = scriptElement.innerHTML;
                        const div: Element = createElement('div');
                        div.innerHTML = templateContent;
                        divElement.appendChild(div.children[0]);
                    }
                }
            }
        }
        return divElement;
    }

    protected renderAdvancedTab(itemName: string, isCustomTab?: boolean): HTMLElement {
        const ganttObj: Gantt = this.parent;
        const addFields: any = [];
        let divElement: HTMLElement;
        const itemModel: Object = this.beforeOpenArgs[itemName as string];
        if (isCustomTab) {
            divElement = this.createDivElement('e-edit-form-row', ganttObj.element.id
                + '' + itemName + 'TabContainer');
        } else {
            divElement = this.createFormElement('e-edit-form-row', ganttObj.element.id
                + '' + itemName + 'TabContainer');
        }
        let table: HTMLElement;
        let tbody: HTMLElement;
        if (this.parent.enableAdaptiveUI) {
            divElement.style.height = '100%';
            table = createElement('table', { className: 'e-table' });
            table.style.width = '100%';
            tbody = createElement('tbody');
        }
        const getId: string = divElement.id;
        for (const key of Object.keys(itemModel)) {
            if (this.parent.columnByField[key as string].visible === false) {
                continue;
            }
            const column: GanttColumnModel = this.parent.columnByField[key as string];
            const inputModel: any = itemModel[key as string];
            let inputElements: HTMLElement;
            if (column['editTemplate']) {
                const childElement: HTMLElement = this.createDivElement('e-edit-form-column');
                inputModel.forEach((el: any) => childElement.appendChild(el));
                inputElements = childElement;
            } else {
                inputElements = this.renderInputElements(inputModel, column);
            }
            if (this.parent.enableAdaptiveUI) {
                tbody.appendChild(inputElements);
            } else {
                divElement.appendChild(inputElements);
            }
            addFields.push(key);
        }
        if (this.parent.enableAdaptiveUI) {
            table.appendChild(tbody);
            divElement.appendChild(table);
        }
        if (getId !== divElement.id) {
            divElement.id = getId;
        }
        const tabIndex: number = this.getDialogTabIndex('Advanced');
        let fields: string[] = [];
        if (!this.isEdit && !isNullOrUndefined(this.parent.addDialogFields[tabIndex as number]) &&
            !isNullOrUndefined(this.parent.addDialogFields[tabIndex as number].fields)) {
            fields = this.parent.addDialogFields[tabIndex as number].fields;
        } else if (this.isEdit && !isNullOrUndefined(this.parent.editDialogFields[tabIndex as number]) &&
            !isNullOrUndefined(this.parent.editDialogFields[tabIndex as number].fields)) {
            fields = this.parent.editDialogFields[tabIndex as number].fields;
        }
        if (!isNullOrUndefined(fields)) {
            const templateFields: string[] = fields.filter((item: string) => !addFields.includes(item));
            if (!isNullOrUndefined(templateFields)) {
                const template: string[] = templateFields;
                this.appendTemplateFields(template, divElement);
            }
        }
        return divElement;
    }

    protected getFieldsModel(fields: string[]): Record<string, unknown> {
        const fieldsModel: Record<string, unknown> = {};
        const columnByField: Object = this.parent.columnByField;
        for (let i: number = 0; i < fields.length; i++) {
            if (fields[i as number] === this.parent.taskFields.dependency ||
                fields[i as number] === this.parent.taskFields.resourceInfo ||
                fields[i as number] === this.parent.taskFields.notes ||
                fields[i as number] === this.parent.taskFields.baselineStartDate1 ||
                fields[i as number] === this.parent.taskFields.baselineStartDate2 ||
                fields[i as number] === this.parent.taskFields.baselineStartDate3 ||
                fields[i as number] === this.parent.taskFields.baselineStartDate4 ||
                fields[i as number] === this.parent.taskFields.baselineStartDate5 ||
                fields[i as number] === this.parent.taskFields.baselineEndDate1 ||
                fields[i as number] === this.parent.taskFields.baselineEndDate2 ||
                fields[i as number] === this.parent.taskFields.baselineEndDate3 ||
                fields[i as number] === this.parent.taskFields.baselineEndDate4 ||
                fields[i as number] === this.parent.taskFields.baselineEndDate5 ||
                fields[i as number] === this.parent.taskFields.baselineDuration1 ||
                fields[i as number] === this.parent.taskFields.baselineDuration2 ||
                fields[i as number] === this.parent.taskFields.baselineDuration3 ||
                fields[i as number] === this.parent.taskFields.baselineDuration4 ||
                fields[i as number] === this.parent.taskFields.baselineDuration5) {
                continue;
            }
            if (!isNullOrUndefined(columnByField[fields[i as number]])) {
                const fieldName: string = fields[i as number];
                this.createInputModel(columnByField[fieldName as string], fieldsModel);
            }
        }
        return fieldsModel;
    }

    protected getSegmentsModel(fields: string[]): Object {
        const taskSettings: TaskFieldsModel = this.parent.taskFields;
        if (isNullOrUndefined(fields) || fields.length === 0) {
            fields = [];
            if (!isNullOrUndefined(taskSettings.startDate)) {
                fields.push(this.parent.taskFields.startDate);
            }
            if (!isNullOrUndefined(taskSettings.endDate)) {
                fields.push(this.parent.taskFields.endDate);
            }
            if (!isNullOrUndefined(taskSettings.duration)) {
                fields.push(this.parent.taskFields.duration);
            }
            if (!isNullOrUndefined(taskSettings.id)) {
                fields.push(this.parent.taskFields.id);
            }
        }
        const segmentInputModel: GridModel = {};
        segmentInputModel.editSettings = {
            allowEditing: true, allowAdding: true, allowDeleting: true, mode: 'Normal', newRowPosition: 'Bottom'
        };
        segmentInputModel.locale = this.parent.locale;
        segmentInputModel.dataSource = [];
        segmentInputModel.rowHeight = this.resolveCondition(
            this.parent.isAdaptive as boolean,
            48,
            null
        );
        segmentInputModel.toolbar = [
            {
                id: this.parent.element.id + 'SegmentsTabContainer' + '_add', prefixIcon: 'e-add',
                tooltipText: this.localeObj.getConstant('add'), align: 'Right',
                text: this.resolveCondition(
                    this.parent.isAdaptive as boolean,
                    '',
                    this.localeObj.getConstant('add')
                )
            },
            {
                id: this.parent.element.id + 'SegmentsTabContainer' + '_delete', prefixIcon: 'e-delete',
                tooltipText: this.localeObj.getConstant('delete'), align: 'Right',
                text: this.resolveCondition(
                    this.parent.isAdaptive as boolean,
                    '',
                    this.localeObj.getConstant('delete')
                )
            }
        ];
        const gridColumns: GridColumnModel[] = [];
        for (let i: number = 0; i < fields.length; i++) {
            let gridColumn: GridColumnModel = {};
            const generalTabString: string = 'General';
            switch (fields[i as number]) {
            case this.parent.taskFields.id:
                gridColumn = {
                    field: fields[i as number], visible: false, isPrimaryKey: true
                };
                gridColumns.push(gridColumn);
                break;
            case this.parent.taskFields.startDate:
            case this.parent.taskFields.endDate:
                gridColumn = {
                    field: fields[i as number], headerText: this.localeObj.getConstant((fields[i as number] === this.parent.taskFields.startDate ) ? 'startDate' : 'endDate'), editType: 'stringedit', width: '200px',
                    edit: {
                        write: (args: CObject): void => {
                            let datePickerModel: object;
                            if (!isNullOrUndefined(this.beforeOpenArgs[generalTabString as string]) &&
                                !isNullOrUndefined(this.beforeOpenArgs[generalTabString as string][fields[i as number]])) {
                                datePickerModel = this.beforeOpenArgs[generalTabString as string][fields[i as number]];
                            } else {
                                const columnFields: string[] = this.getGeneralColumnFields();
                                const columnModel: object = this.getFieldsModel(columnFields);
                                datePickerModel = columnModel[fields[i as number]];
                            }
                            const value: string = args.rowData[(args.column as GridColumnModel).field];
                            setValue('value', value, datePickerModel);
                            const datePicker: DatePicker =
                            new this.inputs[this.parent.columnByField[fields[i as number]].editType](datePickerModel);
                            datePicker.appendTo(args.element as HTMLElement);
                        },
                        read: (args: HTMLElement): Date => {
                            const ej2Instance: DatePickerModel =
                                    <CObject>(<EJ2Instance>args).ej2_instances[0];
                            return ej2Instance.value as Date;
                        }

                    },
                    format: this.parent.getDateFormat()
                };
                if (fields[i as number] === this.parent.taskFields.startDate) {
                    gridColumn.validationRules = { required: true };
                }
                gridColumns.push(gridColumn);
                break;
            case this.parent.taskFields.duration:
                gridColumn = {
                    field: fields[i as number], headerText: this.localeObj.getConstant(fields[i as number].toLocaleLowerCase()), editType: 'stringedit',
                    width: '100px', edit: {
                        write: (args: CObject): void => {
                            let inputTextModel: object;
                            if (!isNullOrUndefined(this.beforeOpenArgs[generalTabString as string]) &&
                                !isNullOrUndefined(this.beforeOpenArgs[generalTabString as string][fields[i as number]])) {
                                inputTextModel = this.beforeOpenArgs[generalTabString as string][fields[i as number]];
                            } else {
                                const columnFields: string[] = this.getGeneralColumnFields();
                                const columnModel: object = this.getFieldsModel(columnFields);
                                inputTextModel = columnModel[fields[i as number]];
                            }
                            (inputTextModel as TextBox).floatLabelType = 'Never';
                            const value: string = args.rowData[(args.column as GridColumnModel).field];
                            if (!isNullOrUndefined(value)) {
                                setValue('value', value, inputTextModel);
                            } else {
                                setValue('value', null, inputTextModel);
                            }
                            setValue('value', value, inputTextModel);
                            const inputModel: TextBox = new TextBox(inputTextModel);
                            inputModel.appendTo(args.element as HTMLElement);
                        },
                        read: (args: HTMLElement): string => {
                            const ej2Instance: TextBoxModel =
                                <CObject>(<EJ2Instance>args).ej2_instances[0];
                            return ej2Instance.value.toString();
                        }
                    }
                };
                gridColumns.push(gridColumn);
                break;
            }
        }
        segmentInputModel.columns = gridColumns;
        segmentInputModel.height = this.resolveCondition(
            (this.parent.isAdaptive || this.parent.enableAdaptiveUI) as boolean,
            '100%',
            '153px'
        );
        return segmentInputModel;
    }

    protected renderCustomTab(itemName: string, isCustomTab: boolean): HTMLElement {
        return this.renderGeneralTab(itemName, isCustomTab);
    }

    protected renderTabItems(): void {
        const tabModel: TabModel = this.beforeOpenArgs.tabModel;
        let isCustomTab: boolean = false;
        const items: TabItemModel[] = tabModel.items;
        let index: number = 0;
        for (let i: number = 0; i < items.length; i++) {
            const item: TabItemModel = items[i as number];
            if (item.content instanceof HTMLElement) {
                continue;
            } else if (item.content === 'General') {
                item.content = this.renderGeneralTab(item.content);
            } else if (item.content === 'Advanced') {
                item.content = this.renderAdvancedTab(item.content); // Assuming this method exists
            } else if (item.content === 'Dependency') {
                if (this.editedRecord.hasChildRecords && !this.parent.allowParentDependency) {
                    item.disabled = true;
                }
                item.content = this.renderPredecessorTab(item.content);
            } else if (item.content === 'Resources') {
                item.content = this.renderResourceTab(item.content);
            } else if (item.content === ('Custom' + '' + index)) {
                isCustomTab = true;
                item.content = this.renderCustomTab(item.content, isCustomTab);
                index++;
            } else if (item.content === 'Notes') {
                item.content = this.renderNotesTab(item.content);
            } else if (item.content === 'Segments') {
                if (this.editedRecord.hasChildRecords) {
                    item.disabled = true;
                }
                item.content = this.renderSegmentsTab(item.content);
            }
        }
    }

    protected createTab(dialogModel: DialogModel, dialog: HTMLElement): void {
        const ganttObj: Gantt = this.parent;
        const tabModel: TabModel = {}; const tabItems: TabItemModel[] = [];
        let dialogSettings: AddDialogFieldSettingsModel[] = this.getEditFields();
        if (this.isEdit === true && ganttObj.viewType === 'ResourceView' && this.rowData.hasChildRecords) {
            // Filter to only keep the General tab
            dialogSettings = this.filterGeneralTabs(dialogSettings);
        }
        let tabElement: HTMLElement;
        const tasks: TaskFieldsModel = ganttObj.taskFields;
        const length: number = dialogSettings.length;
        tabModel.items = tabItems;
        tabModel.locale = this.parent.locale;
        tabModel.enableRtl = this.parent.enableRtl;
        tabModel.swipeMode = 'Touch';
        this.beforeOpenArgs.tabModel = tabModel;
        let count: number = 0; let index: number = 0;
        if (length > 0) {
            for (let i: number = 0; i < length; i++) {
                const dialogField: AddDialogFieldSettingsModel = dialogSettings[i as number];
                const tabItem: TabItemModel = {};
                if (dialogField.type === 'General') {
                    if (Object.keys(ganttObj.columnMapping).length === 0) {
                        continue;
                    }
                    if (isNullOrUndefined(dialogField.headerText)) {
                        dialogField.headerText = this.localeObj.getConstant('generalTab');
                    }
                    tabItem.content = 'General';
                    this.beforeOpenArgs[tabItem.content] = this.getFieldsModel(dialogField.fields);
                } else if (dialogField.type === 'Segments') {
                    if (isNullOrUndefined(tasks.segments)) {
                        continue;
                    }
                    if (isNullOrUndefined(dialogField.headerText)) {
                        dialogField.headerText = this.localeObj.getConstant('segments');
                    }
                    tabItem.content = 'Segments';
                    this.beforeOpenArgs[tabItem.content] = this.getSegmentsModel(dialogField.fields);
                } else if (dialogField.type === 'Dependency' && (this.parent && (this.parent.allowParentDependency || !this.rowData.hasChildRecords))) {
                    if (isNullOrUndefined(tasks.dependency)) {
                        continue;
                    }
                    if (isNullOrUndefined(dialogField.headerText)) {
                        dialogField.headerText = this.localeObj.getConstant('dependency');
                    }
                    tabItem.content = 'Dependency';
                    this.beforeOpenArgs[tabItem.content] = this.getPredecessorModel(dialogField.fields);
                } else if (dialogField.type === 'Resources') {
                    if (isNullOrUndefined(tasks.resourceInfo)) {
                        continue;
                    }
                    if (isNullOrUndefined(dialogField.headerText)) {
                        dialogField.headerText = this.localeObj.getConstant('resourceName');
                    }
                    tabItem.content = 'Resources';
                    this.beforeOpenArgs[tabItem.content] = this.getResourcesModel(dialogField.fields);
                } else if (dialogField.type === 'Notes') {
                    if (isNullOrUndefined(tasks.notes)) {
                        continue;
                    }
                    if (isNullOrUndefined(dialogField.headerText)) {
                        dialogField.headerText = this.localeObj.getConstant('notes');
                    }
                    tabItem.content = 'Notes';
                    this.beforeOpenArgs[tabItem.content] = this.getNotesModel(dialogField.fields);
                } else if (dialogField.type === 'Advanced') {
                    if (isNullOrUndefined(dialogField.headerText)) {
                        dialogField.headerText = this.localeObj.getConstant('advancedTab');
                    }
                    tabItem.content = 'Advanced';
                    this.beforeOpenArgs[tabItem.content] = this.getFieldsModel(dialogField.fields);
                } else {
                    if (isNullOrUndefined(dialogField.fields) || dialogField.fields.length === 0) {
                        continue;
                    }
                    if (isNullOrUndefined(dialogField.headerText)) {
                        dialogField.headerText = this.localeObj.getConstant('customTab');   // eslint-disable-next-line
                        count++;
                    }
                    tabItem.content = 'Custom' + '' + index++;
                    this.beforeOpenArgs[tabItem.content] = this.getFieldsModel(dialogField.fields);
                }
                tabItem.header = { text: dialogField.headerText };
                tabItems.push(tabItem);
            }
        }
        this.beforeOpenArgs.requestType = this.isEdit ? 'beforeOpenEditDialog' : 'beforeOpenAddDialog';
        this.parent.trigger('actionBegin', this.beforeOpenArgs, (arg: ActionBeginArgs | CObject) => {
            if (!arg.cancel) {
                this.parent['showLoadingIndicator']();
                this.renderTabItems();
                tabModel.selected = this.tabSelectedEvent.bind(this);
                tabModel.height = this.parent.isAdaptive ? '100%' : 'auto';
                tabModel.overflowMode = 'Scrollable';
                this.tabObj = new Tab(tabModel);
                this.tabObj.isStringTemplate = true;
                tabElement = this.parent.createElement('div', { id: ganttObj.element.id + '_Tab' });
                this.tabObj.appendTo(tabElement);
                dialogModel.content = tabElement;
                this.dialog = dialog;
                this.dialogObj = new Dialog(dialogModel);
                this.dialogObj.isStringTemplate = true;
                this.dialogObj.appendTo(this.dialog);
                const actionCompleteArgs: CObject = {
                    action: 'OpenDialog',
                    requestType: this.isEdit ? 'openEditDialog' : 'openAddDialog',
                    data: this.beforeOpenArgs.rowData,
                    element: this.dialog,
                    cancel: false
                };
                const columns: ColumnModel[] = this.parent.treeGrid.grid.getColumns();
                /* eslint-disable-next-line */
                const isValidateColumn: boolean = columns.some((obj: any) => obj.validationRules);
                if (isValidateColumn) {
                    this.CustomformObj = null;
                    this.formObj = null;
                    this.storeValidTab = null;
                    this.customFieldColumn = [];
                    this.taskFieldColumn = [];
                    this.changeFormObj(actionCompleteArgs.element);
                }
                this.parent.trigger('actionComplete', actionCompleteArgs, (actionCompleteArg: CObject) => {
                    this.parent['hideLoadingIndicator']();
                    if (actionCompleteArg.cancel) {
                        this.resetValues();
                    }
                });
            }
            else {
                arg.cancel = false;
                this.parent['hideLoadingIndicator']();
            }
        });
    }

    protected createDialog(): void {
        const ganttObj: Gantt = this.parent;
        const dialogModel: DialogModel = {};
        this.beforeOpenArgs.dialogModel = dialogModel;
        this.beforeOpenArgs.rowData = this.editedRecord;
        this.beforeOpenArgs.rowIndex = this.rowIndex;
        const dialogMaxWidth: string = this.parent.isAdaptive ? '' : '600px';
        const dialog: HTMLElement = this.parent.createElement(
            'div', { id: ganttObj.element.id + '_dialog', styles: 'max-width:' + dialogMaxWidth });
        dialog.classList.add('e-gantt-dialog');
        ganttObj.element.appendChild(dialog);
        dialogModel.animationSettings = { effect: 'None' };
        dialogModel.header = this.localeObj.getConstant(this.isEdit ? 'editDialogTitle' : 'addDialogTitle');
        dialogModel.isModal = true;
        dialogModel.enableRtl = this.parent.enableRtl;
        dialogModel.allowDragging = (this.parent.isAdaptive || this.parent.enableAdaptiveUI) ? false : true;
        dialogModel.showCloseIcon = true;
        const position: PositionDataModel = this.parent.isAdaptive ? { X: 'top', Y: 'left' } : { X: 'center', Y: 'center' };
        dialogModel.position = position;
        //dialogModel.width = '750px';
        dialogModel.height = this.parent.isAdaptive ? '100%' : 'auto';
        dialogModel.target = document.body;
        dialogModel.close = this.dialogClose.bind(this);
        dialogModel.closeOnEscape = true;
        /* eslint-disable-next-line */
        dialogModel.beforeClose = function (args: any): void {
            if (args.closedBy === 'escape') {
                if (args.event.name === 'key-pressed' && args.event.target.nodeName === 'INPUT') {
                    args.cancel = true;
                }
            }
        };
        dialogModel.open = (args: Record<string, unknown>) => {
            const dialogElement: HTMLElement = getValue('element', args);
            const generalTabElement: HTMLElement = dialogElement.querySelector('#' + this.parent.element.id + 'GeneralTabContainer');
            if (generalTabElement && generalTabElement.scrollHeight > generalTabElement.offsetHeight) {
                generalTabElement.classList.add('e-scroll');
            }
            if (this.tabObj.selectedItem === 0) {
                this.tabObj.select(0);
            }
            if (this.parent.isAdaptive) {
                dialogElement.style.maxHeight = 'none';
            }
            else {
                void 0;
            }
            if (this.parent.focusModule) {
                this.parent.focusModule.setActiveElement(dialogElement);
            }
            else {
                void 0;
            }
        };
        dialogModel.locale = this.parent.locale;
        dialogModel.buttons = [{
            buttonModel: {
                content: this.localeObj.getConstant('saveButton'), cssClass: 'e-primary'
            },
            click: this.buttonClick.bind(this)
        }, {
            buttonModel: { cssClass: 'e-flat', content: this.localeObj.getConstant('cancel') },
            click: this.buttonClick.bind(this)
        }];
        this.createTab(dialogModel, dialog);
    }
}
