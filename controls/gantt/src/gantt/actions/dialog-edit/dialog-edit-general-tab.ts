import { CalendarContext } from '../../base/calendar-context';
import { CObject, ConstraintType } from '../../base/enum';
import { Gantt } from '../../base/gantt';
import { IDependencyEditData, IGanttData, ITaskData, ITaskbarEditedEventArgs } from '../../base/interface';
import { ColumnModel as GanttColumnModel } from '../../models/column';
import { TaskFieldsModel } from '../../models/models';
import { SanitizeHtmlHelper, getValue, isNullOrUndefined } from '@syncfusion/ej2-base';
import { DatePicker, DateTimePicker } from '@syncfusion/ej2-calendars';
import { getObject } from '@syncfusion/ej2-grids';
import { NumericTextBox, TextBox } from '@syncfusion/ej2-inputs';
import { EJ2Instance } from './dialog-edit-interface';
import { DialogEditTaskFields } from './dialog-edit-task-fields';

/**
 * General and Advanced tab content, and the schedule fields they carry. Depth 1.
 *
 * One layer of the `DialogEdit` class, not a collaborator. `DialogEdit`
 * extends the top of this chain, so every member below is part of
 * `DialogEdit` at runtime. See ./dialog-edit.ts for the full chain.
 */
export abstract class DialogEditGeneralTab extends DialogEditTaskFields {
    protected updateGeneralTab(generalForm: HTMLElement, isCustom: boolean): void {
        const ganttObj: Gantt = this.parent;
        const childNodes: NodeList = generalForm.childNodes;
        let tasksData: Record<string, unknown> = {};
        if (!this.isEdit) {
            tasksData = this.addedRecord;
        }
        for (let i: number = 0; i < childNodes.length; i++) {
            const div: HTMLElement = childNodes[i as number] as HTMLElement;
            let inputElement: HTMLInputElement | HTMLTextAreaElement = div.querySelector('input[id^="' + ganttObj.element.id + '"]') || div.querySelector('textarea[id^="' + ganttObj.element.id + '"]');
            const editorChild: HTMLInputElement | HTMLTextAreaElement = Array.from(div.children).find(
                (child: Element) => child.classList.contains('e-richtexteditor') || child.classList.contains('e-gantt-notes-editor')
            ) as HTMLInputElement | HTMLTextAreaElement | undefined;
            if (editorChild) {
                inputElement = editorChild;
            }
            if (inputElement) {
                const fieldName: string = inputElement.id.replace(ganttObj.element.id, '');
                const controlObj: CObject = <CObject>(<EJ2Instance>div.querySelector('#' + ganttObj.element.id + fieldName)).ej2_instances[0];
                if (this.parent.columnByField[this.parent.taskFields.id].editType === 'stringedit' && fieldName === this.parent.taskFields.id) {
                    const valueString: string = controlObj.value.toString();
                    controlObj.value = valueString;
                }
                const column: GanttColumnModel = ganttObj.columnByField[fieldName as string];
                if (fieldName === this.parent.taskFields.duration || this.parent.taskFields.baselineDuration ?
                    parseInt(this.rowData[fieldName as string], 10) !== parseInt(controlObj.value as string, 10) :
                    this.rowData[fieldName as string] !== controlObj.value) {
                    this.disableUndo = true;
                }
                if (!isNullOrUndefined(column) && !isNullOrUndefined(column.edit) && !isNullOrUndefined(column.edit.read) &&
                isNullOrUndefined(column.edit.params)) {
                    let read: Function = column.edit.read as Function;
                    if (typeof read === 'string') {
                        read = getObject(read, window);
                        tasksData[fieldName as string] = read(inputElement, controlObj.value);
                    } else {
                        tasksData[fieldName as string] = (column.edit.read as Function)(inputElement, controlObj.value);
                    }
                } else if (!isNullOrUndefined(column) && column.editType === 'booleanedit') {
                    if (inputElement instanceof HTMLInputElement && inputElement.checked === true) {
                        tasksData[fieldName as string] = true;
                    } else {
                        tasksData[fieldName as string] = false;
                    }
                } else {
                    if (fieldName === this.parent.taskFields.duration || fieldName === this.parent.taskFields.baselineDuration) {
                        const numericValue: number = parseFloat(String(controlObj.value));
                        tasksData[fieldName as string] = numericValue;
                    }
                    else {
                        if (this.parent.weekWorkingTime.length > 0 && controlObj.value && (fieldName === this.parent.taskFields.startDate ||
                            fieldName === this.parent.taskFields.baselineStartDate)) {
                            const sDate: Date = fieldName === this.parent.taskFields.startDate ? this.beforeOpenArgs.rowData['ganttProperties'].startDate : this.beforeOpenArgs.rowData['ganttProperties'].baselineStartDate;
                            const prevDay: number = this.parent['getStartTime'](sDate);
                            if (prevDay / 3600 === sDate.getHours()) {
                                const dayStartTime: number = this.parent['getStartTime'](controlObj.value as Date);
                                this.parent.dataOperation.setTime(dayStartTime, controlObj.value as Date);
                                tasksData[fieldName as string] = controlObj.value;
                            }
                            else {
                                tasksData[fieldName as string] = controlObj.value;
                            }
                        }
                        else {
                            tasksData[fieldName as string] = controlObj.value;
                        }
                    }
                    if (this.parent.enableHtmlSanitizer && typeof (controlObj.value) === 'string'
                        && this.parent.columnByField[fieldName as string].type === 'string') {
                        if (this.isFromAddDialog && fieldName === this.parent.taskFields.duration) {
                            const durationValue: Object = this.parent.dataOperation.getDurationValue(String(controlObj.value));
                            const durationUnit: string = getValue('durationUnit', durationValue) as string;
                            if (isNullOrUndefined(durationUnit) || this.parent.durationUnit.toLocaleLowerCase() !==
                                durationUnit.toLocaleLowerCase()) {
                                controlObj.value = SanitizeHtmlHelper.sanitize(controlObj.value);
                                tasksData[fieldName as string] = controlObj.value;
                            } else {
                                tasksData[fieldName as string] = getValue('duration', durationValue);
                            }
                        } else {
                            controlObj.value = SanitizeHtmlHelper.sanitize(controlObj.value);
                            tasksData[fieldName as string] = controlObj.value;
                        }
                    }
                }
            }
        }
        if (this.isEdit) {
            if (!isCustom) {
                this.updateScheduleProperties(this.editedRecord, this.rowData);
            }
            ganttObj.editModule.validateUpdateValues(tasksData, this.rowData, true);
        }
    }

    protected updateAdvancedTab(advancedForm: HTMLElement): void {
        const ganttObj: Gantt = this.parent;
        const childNodes: NodeList = advancedForm.childNodes;
        const tasksData: Record<string, unknown> = this.isEdit
            ? this.rowData as Record<string, unknown>
            : this.addedRecord as Record<string, unknown>;
        for (let i: number = 0; i < childNodes.length; i++) {
            const div: HTMLElement = childNodes[i as number] as HTMLElement;
            // Get input or textarea element
            let inputElement: HTMLInputElement | HTMLTextAreaElement =
                div.querySelector(`input[id^="${ganttObj.element.id}"]`);

            // Check if Notes editor is present
            const editorChild: HTMLInputElement | HTMLTextAreaElement = Array.from(div.children).find((child: Element) =>
                child.classList.contains('e-gantt-notes-editor')
            ) as HTMLInputElement | HTMLTextAreaElement | undefined;

            if (editorChild) {
                inputElement = editorChild;
            }

            if (inputElement) {
                const fieldName: string = inputElement.id.replace(ganttObj.element.id, '');
                const controlObj: CObject = (<EJ2Instance>(
                    div.querySelector(`#${ganttObj.element.id}${fieldName}`)
                )).ej2_instances[0] as CObject;
                const column: GanttColumnModel = ganttObj.columnByField[fieldName as string];

                // Disable undo if value has changed
                if (
                    (this.rowData[fieldName as string] !== controlObj.value)
                ) {
                    this.disableUndo = true;
                }
                if (column && column.edit && !column.edit.params) {
                    tasksData[fieldName as string] = this.executeReadFunction(column, inputElement, controlObj);
                } else if (column && column.editType === 'booleanedit') {
                    tasksData[fieldName as string] =
                        (inputElement as HTMLInputElement).checked === true ? true : false;
                } else {
                    tasksData[fieldName as string] = (inputElement as HTMLInputElement)['ej2_instances'][0].value;
                }
            }
        }
        if (this.isEdit) {
            ganttObj.editModule.validateUpdateValues(tasksData, this.rowData, true);
        }
    }

    protected updateScheduleFields(dialog: HTMLElement, ganttProp: ITaskData, ganttField: string): void {
        const ganttObj: Gantt = this.parent;
        const ganttId: string = ganttObj.element.id;
        const columnName: string = getValue(ganttField, ganttObj.columnMapping);
        const col: GanttColumnModel = ganttObj.columnByField[columnName as string];
        let tempValue: string | Date | number;
        const taskField: TaskFieldsModel = this.parent.taskFields;
        if (col) {
            let element: Element = dialog.querySelector('#' + ganttId + columnName);
            if (col.editType === 'stringedit') {
                if (element) {
                    const textBox: TextBox = <TextBox>(<EJ2Instance>element).ej2_instances[0];
                    if (textBox) {
                        tempValue = !isNullOrUndefined(col.edit) && !isNullOrUndefined(col.edit.read) ? (col.edit.read as () => void)() :
                            !isNullOrUndefined(col.valueAccessor) ?
                                (col.valueAccessor as Function)(columnName, ganttObj.editModule.dialogModule.editedRecord, col) :
                                this.parent.dataOperation.getDurationString(ganttProp[ganttField as keyof ITaskData] as number,
                                                                            ganttProp.durationUnit);
                        if (textBox.value !== tempValue.toString() && taskField[ganttField as keyof TaskFieldsModel] === columnName) {
                            textBox.value = tempValue as string;
                            textBox.dataBind();
                        } else if (taskField.startDate === columnName || taskField.endDate === columnName ||
                            taskField.baselineStartDate === columnName || taskField.baselineEndDate === columnName) {
                            this.updateTextBoxValue(taskField, columnName, textBox, ganttProp);
                        }
                    }
                }
            } else if (col.editType === 'datepickeredit' || col.editType === 'datetimepickeredit') {
                if (!element) {
                    element = this.getConstraintDateElement(ganttId, columnName, taskField);
                }
                if (element) {
                    const picker: DatePicker = col.editType === 'datepickeredit' ?
                        (<DatePicker>(<EJ2Instance>element).ej2_instances[0]) :
                        (<DateTimePicker>(<EJ2Instance>element).ej2_instances[0]);
                    if (picker) {
                        tempValue = ganttProp[ganttField as string];
                        if (((isNullOrUndefined(picker.value)) && !isNullOrUndefined(tempValue)) ||
                            (isNullOrUndefined(tempValue) && !isNullOrUndefined(picker.value)) ||
                            (picker.value !== tempValue && !isNullOrUndefined(picker.value) && !isNullOrUndefined(tempValue)
                                && picker.value.toString() !== tempValue.toString())) {
                            picker.value = tempValue as Date;
                            picker.dataBind();
                        }
                    }
                }
            }
            else if (col.editType === 'numericedit' && element) {
                const numericTextBox: NumericTextBox = <NumericTextBox>(
                    <EJ2Instance>element).ej2_instances[0];
                tempValue = ganttProp[ganttField as string];
                if (!isNullOrUndefined(tempValue) && numericTextBox.value !== tempValue) {
                    numericTextBox.value = tempValue as number;
                    numericTextBox.dataBind();
                }
            }
        }
    }

    /**
     *
     * @param {string} columnName .
     * @param {string} value .
     * @param {IGanttData} currentData .
     * @param {boolean} isBaseline - Indicates whether the calculation is specific to baseline dates.
     * @returns {boolean} .
     * @private
     */
    public validateScheduleValuesByCurrentField(columnName: string, value: string, currentData: IGanttData, isBaseline?: boolean): boolean {
        const ganttObj: Gantt = this.parent;
        const ganttProp: ITaskData = currentData.ganttProperties;
        const taskSettings: TaskFieldsModel = ganttObj.taskFields;
        const calendarContext: CalendarContext = ganttProp && ganttProp.calendarContext ?
            ganttProp.calendarContext : this.parent.defaultCalendarContext;
        if (taskSettings.duration === columnName || taskSettings.baselineDuration === columnName) {
            const isValidValue: boolean = !isNullOrUndefined(value) && value !== '' && (parseFloat(value) >= 0);
            const isInvalidFormat: boolean = /^[^\d.-]+$/.test(value);
            const isEmpty: boolean = value === '';
            const durationMapping: string = isBaseline ? taskSettings.baselineDuration : taskSettings.duration;
            const { startdateField, enddateField, durationField } = this.parent.dateValidationModule.getFieldMappings(isBaseline);
            if (isValidValue) {
                ganttObj.dataOperation.updateDurationValue(value, ganttProp, isBaseline);
                this.parent.setRecordValue(durationMapping, value, currentData);
                this.parent.setRecordValue(`taskData.${durationMapping}`, ganttProp[durationField as keyof ITaskData], currentData);

                if (!isBaseline && ganttProp.isMilestone && !isNullOrUndefined(this.parent.editModule.cellEditModule)) {
                    const editedArgs: ITaskbarEditedEventArgs = {};
                    editedArgs.data = currentData;
                    this.parent.editModule.cellEditModule['updateDates'](editedArgs);
                }
                this.validateDuration(currentData, isBaseline);
            } else {
                if ((isBaseline && isValidValue) || ganttObj.allowUnscheduledTasks) {
                    if ((ganttProp[startdateField as keyof ITaskData] && ganttProp[enddateField as keyof ITaskData] && (ganttProp[startdateField as keyof ITaskData] as Date).getTime() > (ganttProp[enddateField as keyof ITaskData] as Date).getTime()) || value.indexOf('-') !== -1) {
                        this.parent.setRecordValue(durationField, 0, ganttProp, true);
                        if (ganttProp[enddateField as keyof ITaskData]) {
                            this.parent.setRecordValue(startdateField, ganttProp[enddateField as keyof ITaskData], ganttProp, true);
                        }
                    } else if (isEmpty) {
                        this.parent.setRecordValue(durationField, null, ganttProp, true);
                        if (ganttProp[startdateField as keyof ITaskData] && ganttProp[startdateField as keyof ITaskData]) {
                            this.parent.setRecordValue(enddateField, null, ganttProp, true);
                        }
                    } else {
                        if (isInvalidFormat) {
                            const field: string = isBaseline ? taskSettings.baselineDuration : taskSettings.duration;
                            const err: string = `The provided value for the ${field} field is invalid. Please ensure it contains only valid numeric values.`;
                            this.parent.trigger('actionFailure', { error: err });
                        }
                        this.parent.setRecordValue(durationField, ganttProp[durationField as keyof ITaskData], ganttProp, true);
                    }
                }
            }
            if (!isBaseline) {
                this.parent.editModule.updateResourceRelatedFields(currentData, 'duration');
            }
        }
        if (taskSettings.startDate === columnName || taskSettings.baselineStartDate === columnName) {
            if (value !== '') {
                const startField: string = isBaseline ? 'baselineStartDate' : 'startDate';
                let startDate: Date = this.parent.dateValidationModule.getDateFromFormat(value);
                startDate = this.parent.dateValidationModule.checkStartDate(startDate, ganttProp, undefined, undefined, isBaseline);
                this.parent.setRecordValue(startField, startDate, ganttProp, true);
                this.validateStartDate(currentData, isBaseline);
                if (this.parent.taskFields.constraintType) {
                    this.updateConstraintDate(ganttProp, currentData);
                }
            } else {
                if (!isBaseline && ganttObj.allowUnscheduledTasks && !(currentData.hasChildRecords)) {
                    this.parent.setRecordValue('startDate', null, ganttProp, true);
                    this.parent.setRecordValue('duration', null, ganttProp, true);
                    this.parent.setRecordValue('isMilestone', false, ganttProp, true);
                }
            }
        }
        if (taskSettings.endDate === columnName || taskSettings.baselineEndDate === columnName) {
            const { startdateField, enddateField, durationField } = this.parent.dateValidationModule.getFieldMappings(isBaseline);
            if (value !== '') {
                let endDate: Date = this.parent.dateValidationModule.getDateFromFormat(value);
                const dayEndTime: number = this.parent['getCurrentDayEndTime'](endDate, calendarContext);
                if (endDate.getHours() === 0 && dayEndTime !== 86400) {
                    this.parent.dateValidationModule.setTime(dayEndTime, endDate);
                }
                if (!isNullOrUndefined(ganttProp[startdateField as keyof ITaskData]) &&
                    !isNullOrUndefined(ganttProp[enddateField as keyof ITaskData]) &&
                    !isNullOrUndefined(endDate) &&
                    (ganttProp[startdateField as keyof ITaskData] as Date).getTime() > endDate.getTime()) {
                    endDate = ganttProp[enddateField as keyof ITaskData] as Date;
                }
                endDate = this.parent.dateValidationModule.checkEndDate(endDate, ganttProp, undefined, isBaseline);
                if (isNullOrUndefined(ganttProp[startdateField as keyof ITaskData]) ||
                    endDate.getTime() >= (ganttProp[startdateField as keyof ITaskData] as Date).getTime()) {
                    this.parent.setRecordValue(enddateField, endDate, ganttProp, true);
                }
                this.validateEndDate(currentData, isBaseline);
                if (!isBaseline && ganttProp.isMilestone && !isNullOrUndefined(this.parent.editModule.cellEditModule)) {
                    const editedArgs: ITaskbarEditedEventArgs = {};
                    editedArgs.data = currentData;
                    this.parent.editModule.cellEditModule['updateDates'](editedArgs);
                }
            } else {
                if (ganttObj.allowUnscheduledTasks && !isBaseline) {
                    this.parent.setRecordValue(enddateField, null, ganttProp, true);
                    this.parent.setRecordValue(durationField, null, ganttProp, true);
                    if (!isBaseline) {
                        this.parent.setRecordValue('isMilestone', false, ganttProp, true);
                    }
                }
            }
        }
        if (taskSettings.work === columnName) {
            if (!isNullOrUndefined(value) && value !== '') {
                this.parent.setRecordValue('work', value, ganttProp, true);
                this.parent.editModule.updateResourceRelatedFields(currentData, 'work');
                this.validateDuration(currentData);
            }
        }
        if (columnName === taskSettings.type) {
            this.parent.setRecordValue('taskType', value, ganttProp, true);
            // To validate the work column as well, if duartion column value is 0, when FixedDuration type
            if (value && value === 'FixedDuration' && ganttProp.duration === 0) {
                this.parent.editModule.updateResourceRelatedFields(currentData, 'work');
            }
        }
        if (taskSettings.manual === columnName) {
            this.parent.editModule.updateTaskScheduleModes(currentData);
        }
        return true;
    }

    protected taskNameCollection(): void {
        const flatData: IGanttData[] = this.parent.flatData;
        this.preTaskIds = [];
        this.preTableCollection = [];
        for (let i: number = 0; i < flatData.length; i++) {
            const data: IGanttData = flatData[i as number];
            if (this.parent.allowParentDependency) {
                let currentFlatData: IGanttData = data;
                if (data.parentUniqueID === this.beforeOpenArgs.rowData['uniqueID']) {
                    this.isValidData = false;
                }
                else {
                    do {
                        if (currentFlatData.parentItem) {
                            currentFlatData = this.parent.flatData[this.parent.ids.indexOf(currentFlatData.parentItem.taskId)];
                            if (currentFlatData.uniqueID === this.beforeOpenArgs.rowData['uniqueID']) {
                                this.isValidData = false;
                                break;
                            }
                        }
                    }
                    while (currentFlatData.parentItem);
                }
                if (data.hasChildRecords && this.isValidData) {
                    this.isValidData = this.isParentValid(data.childRecords);
                }
                if (!this.isValidData) {
                    this.isValidData = true;
                    continue;
                }
            }
            else {
                if (data.hasChildRecords) {
                    continue;
                }
            }
            const taskId: string = this.parent.viewType === 'ResourceView' ? data.ganttProperties.taskId.toString()
                : data.ganttProperties.rowUniqueID.toString();
            const tempObject: IDependencyEditData = {
                id: taskId,
                text: (taskId + '-' + data.ganttProperties.taskName),
                value: taskId
            };
            this.preTaskIds.push(tempObject.id);
            this.preTableCollection.push(tempObject);
        }
    }

    protected handleMissingConstraintDate(
        dateValue: Date,
        typeValue: number,
        constraintDate: HTMLInputElement | null,
        startDateValue: Date,
        endDateValue: Date
    ): void {
        if (
            !dateValue &&
            typeValue !== ConstraintType.AsSoonAsPossible &&
            typeValue !== ConstraintType.AsLateAsPossible &&
            constraintDate
        ) {
            this.setConstraintDateBasedOnType(
                dateValue,
                typeValue,
                constraintDate['ej2_instances'][0],
                startDateValue,
                endDateValue
            );
        } else {
            return;
        }
    }

    /**
     * @returns {IGanttData} .
     * @private
     */
    public composeAddRecord(): IGanttData {
        const tempData: IGanttData = {};
        tempData.ganttProperties = {};
        const columns: GanttColumnModel[] = this.parent.ganttColumns;
        const taskSettings: TaskFieldsModel = this.parent.taskFields;
        const id: number | string = this.parent.editModule.getNewTaskId();
        tempData.ganttProperties.isAutoSchedule = (this.parent.taskMode === 'Auto') ? true :
            (this.parent.taskMode === 'Manual') ? false :
                this.resolveCondition<boolean>(
                    tempData[taskSettings.manual] === true,
                    false,
                    true
                );
        tempData.ganttProperties.calendarContext = this.resolveCondition(
            !isNullOrUndefined(this.parent.defaultCalendarContext),
            this.parent.defaultCalendarContext,
            null
        );
        for (let i: number = 0; i < columns.length; i++) {
            const field: string = columns[i as number].field;
            if (field === taskSettings.id) {
                tempData[field as string] = id;
                tempData.ganttProperties.rowUniqueID = tempData[field as string];
            } else if (columns[i as number].field === taskSettings.startDate) {
                if (isNullOrUndefined(tempData[taskSettings.endDate])) {
                    tempData[field as string] = this.getMinimumStartDate();
                } else {
                    tempData[field as string] = new Date(tempData[taskSettings.endDate]);
                }
                tempData.ganttProperties.startDate = new Date(tempData[field as string]);
            } else if (columns[i as number].field === taskSettings.endDate) {
                if (isNullOrUndefined(tempData[taskSettings.startDate])) {
                    tempData[field as string] = this.getMinimumStartDate();
                } else {
                    tempData[field as string] = new Date(tempData[taskSettings.startDate]);
                }
                tempData.ganttProperties.endDate = new Date(this.parent.dataOperation.getEndDate(tempData[field as string],
                                                                                                 tempData[taskSettings.duration],
                                                                                                 tempData.ganttProperties.durationUnit,
                                                                                                 tempData.ganttProperties, false));
                tempData[field as string] = new Date(tempData.ganttProperties.endDate);
            } else if (columns[i as number].field === taskSettings.duration) {
                tempData[field as string] = 1;
                tempData.ganttProperties.duration = tempData[field as string];
                tempData.ganttProperties.durationUnit = this.parent.durationUnit.toLocaleLowerCase();
            } else if (columns[i as number].field === taskSettings.name) {
                tempData[field as string] = this.localeObj.getConstant('addDialogTitle') + ' ' + id;
                tempData.ganttProperties.taskName = tempData[field as string];
            } else if (columns[i as number].field === taskSettings.progress) {
                tempData[field as string] = 0;
                tempData.ganttProperties.progress = tempData[field as string];
            } else if (columns[i as number].field === taskSettings.work) {
                tempData[field as string] = 0;
                tempData.ganttProperties.work = tempData[field as string];
            } else if (columns[i as number].field === taskSettings.type) {
                tempData[field as string] = this.parent.taskType;
                tempData.ganttProperties.taskType = tempData[field as string];
            } else if (columns[i as number].type === 'number') {
                tempData[field as string] = 0;
            } else {
                tempData[this.parent.ganttColumns[i as number].field] = '';
            }
        }
        return tempData;
    }
}
