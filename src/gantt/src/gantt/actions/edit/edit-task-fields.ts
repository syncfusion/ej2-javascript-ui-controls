import { Gantt } from '../../base/gantt';
import { IGanttData, ITaskAddedEventArgs, ITaskData } from '../../base/interface';
import { getTaskData } from '../../base/utils';
import { Column as GanttColumn, ColumnModel, ColumnModel as GanttColumnModel } from '../../models/column';
import { ResourceFieldsModel, TaskFieldsModel } from '../../models/models';
import { deleteObject, extend, getValue, isNullOrUndefined, setValue } from '@syncfusion/ej2-base';
import { DataManager } from '@syncfusion/ej2-data';
import { CheckBoxSelection, MultiSelect } from '@syncfusion/ej2-dropdowns';
import { EJ2Intance, IEditCell } from '@syncfusion/ej2-grids';
import { TreeGrid } from '@syncfusion/ej2-treegrid';
import { EditUtils } from './edit-utils';

/**
 * Writing fields and Gantt properties onto a single task record. Depth 0.
 *
 * One layer of the `Edit` class, not a collaborator. `Edit`
 * extends the top of this chain, so every member below is part of
 * `Edit` at runtime. See ./edit.ts for the full chain.
 */
export abstract class EditTaskFields extends EditUtils {
    /**
     * To update duration, work, resource unit
     *
     * @param {IGanttData} currentData .
     * @param {string} column .
     * @returns {void} .
     */
    public updateResourceRelatedFields(currentData: IGanttData, column: string): void {
        const ganttProp: ITaskData = currentData.ganttProperties;
        const previousdata: object = this.parent.previousRecords;
        const taskType: string = ganttProp.taskType ? ganttProp.taskType : this.parent.taskType;
        const isAutoSchedule: boolean = ganttProp.isAutoSchedule;
        const resources: Object[] = (this.parent.editModule.dialogModule &&
            this.parent.editModule.dialogModule['currentResources']) ? this.parent.editModule.dialogModule['currentResources']
            : currentData.ganttProperties.resourceInfo;
        if (!isNullOrUndefined(resources)) {
            switch (taskType) {
            case 'FixedUnit':
                if (!isNullOrUndefined(previousdata[ganttProp.uniqueID]) &&
                                                            !isNullOrUndefined(previousdata[ganttProp.uniqueID].ganttProperties) &&
                                                                           ( previousdata[ganttProp.uniqueID].ganttProperties.resourceNames
                                                                            === null ||
                                                                            previousdata[ganttProp.uniqueID].ganttProperties.resourceNames === '')) {
                    this.parent.dataOperation.updateWorkWithDuration(currentData);
                }
                if (resources.length === 0) {
                    return;
                }
                else if (isAutoSchedule && resources.length) {
                    if (column === 'resource' || column === 'work') {
                        if (!isNullOrUndefined(ganttProp.work)) {
                            this.parent.dataOperation.updateDurationWithWork(currentData);
                        }
                    }
                    else if (column === 'duration' || column === 'endDate') {
                        this.parent.dataOperation.updateWorkWithDuration(currentData);
                        if (ganttProp.duration === 0) {
                            this.parent.setRecordValue('isMilestone', true, ganttProp, true);
                        }
                    }
                } else if (!isAutoSchedule && column === 'work') {
                    this.parent.dataOperation.updateUnitWithWork(currentData);
                } else {
                    this.parent.dataOperation.updateWorkWithDuration(currentData);
                }
                break;
            case 'FixedWork':
                if (resources.length === 0) {
                    return;
                } else if (isAutoSchedule) {
                    if (column === 'duration' || column === 'endDate') {
                        this.parent.dataOperation.updateUnitWithWork(currentData);
                        if (ganttProp.duration === 0) {
                            this.parent.setRecordValue('isMilestone', true, ganttProp, true);
                        }
                    } else {
                        this.parent.dataOperation.updateDurationWithWork(currentData);
                    }
                } else {
                    if (column === 'work') {
                        this.parent.dataOperation.updateUnitWithWork(currentData);
                    } else {
                        this.parent.dataOperation.updateWorkWithDuration(currentData);
                    }
                }
                break;
            case 'FixedDuration':
                if (resources.length === 0) {
                    // To validate the work column, if set duration as 0 via celledit action, where resource colection is 0
                    this.parent.dataOperation.updateWorkWithDuration(currentData);
                    return;
                }
                if (resources.length && (column === 'work')) {
                    if (column === 'work') {
                        this.parent.dataOperation.updateUnitWithWork(currentData);
                    }
                    else {
                        this.parent.dataOperation.updateWorkWithDuration(currentData);
                    }
                } else {
                    this.parent.dataOperation.updateWorkWithDuration(currentData);
                }
                break;
            }
        }
        // To validate the work colum if set duration as 0, while resource is null/undefined
        else if (isNullOrUndefined(resources) && taskType === 'FixedDuration' && ganttProp.duration === 0 ) {
            this.parent.dataOperation.updateWorkWithDuration(currentData);
        }
    }

    protected updateEditedRecordFields(rec: ITaskData, editedRecord: IGanttData): void {
        const fields: TaskFieldsModel = this.parent.taskFields;
        const _aLength: number = Object.keys(rec).length;
        for (let j: number = 0, _a: string[] = Object.keys(rec); j < _aLength; j++) {
            const key: string = _a[parseInt(j.toString(), 10)];
            (editedRecord as IGanttData)[`${key}`] = rec[`${key}`];
        }
        if (fields.id !== null) {
            editedRecord.ganttProperties['taskId'] = rec[fields.id];
        } else {
            void editedRecord.ganttProperties['taskId'];
        }
        if (fields.name !== null) {
            editedRecord.ganttProperties['taskName'] = rec[fields.name];
        } else {
            void editedRecord.ganttProperties['taskName'];
        }
        if (fields.startDate !== null) {
            editedRecord.ganttProperties['startDate'] = rec[fields.startDate];
        } else {
            void editedRecord.ganttProperties['startDate'];
        }
        if (fields.endDate !== null) {
            editedRecord.ganttProperties['endDate'] = rec[fields.endDate];
        } else {
            void editedRecord.ganttProperties['endDate'];
        }
        if (fields.duration !== null) {
            const val: any = rec[fields.duration as string];

            editedRecord.ganttProperties['duration'] =
                (val !== null && val !== undefined && val !== '')
                    ? parseFloat(val)
                    : null;
        } else {
            void editedRecord.ganttProperties['duration'];
        }
        if (fields.durationUnit !== null) {
            editedRecord.ganttProperties['durationUnit'] = rec[fields.durationUnit];
        } else {
            void editedRecord.ganttProperties['durationUnit'];
        }
        if (fields.progress !== null) {
            editedRecord.ganttProperties['progress'] = rec[fields.progress];
        } else {
            void editedRecord.ganttProperties['progress'];
        }
        if (fields.dependency !== null) {
            editedRecord.ganttProperties['dependency'] = rec[fields.dependency];
        } else {
            void editedRecord.ganttProperties['dependency'];
        }
        if (fields.parentID !== null) {
            editedRecord.ganttProperties['parentID'] = rec[fields.parentID];
        } else {
            void editedRecord.ganttProperties['parentID'];
        }
        if (fields.baselineEndDate !== null) {
            editedRecord.ganttProperties['baselineEndDate'] = rec[fields.baselineEndDate];
        } else {
            void editedRecord.ganttProperties['baselineEndDate'];
        }
        if (fields.baselineStartDate !== null) {
            editedRecord.ganttProperties['baselineStartDate'] = rec[fields.baselineStartDate];
        } else {
            void editedRecord.ganttProperties['baselineStartDate'];
        }
        if (fields.resourceInfo !== null) {
            editedRecord.ganttProperties['resources'] = rec[fields.resourceInfo];
        } else {
            void editedRecord.ganttProperties['resources'];
        }
    }

    /**
     * To update records while changing schedule mode.
     *
     * @param {IGanttData} data .
     * @returns {void} .
     * @private
     */
    public updateTaskScheduleModes(data: IGanttData): void {
        const currentValue: Date = data[this.parent.taskFields.startDate];
        const ganttProp: ITaskData = data.ganttProperties;
        if (this.parent.taskFields.manual) {
            this.parent.setRecordValue(this.parent.taskFields.manual, !data.ganttProperties.isAutoSchedule, data);
        }
        if (data.hasChildRecords && ganttProp.isAutoSchedule) {
            this.parent.setRecordValue('startDate', ganttProp.autoStartDate, ganttProp, true);
            this.parent.setRecordValue('endDate', ganttProp.autoEndDate, ganttProp, true);
            this.parent.setRecordValue('StartDate', ganttProp.autoStartDate, data, true);
            this.parent.setRecordValue('EndDate', ganttProp.autoEndDate, data, true);
            this.parent.setRecordValue('taskData.StartDate', ganttProp.autoStartDate, data, true);
            this.parent.setRecordValue('taskData.EndDate', ganttProp.autoEndDate, data, true);
            this.parent.setRecordValue('width', this.parent.dataOperation.calculateWidth(data, true), ganttProp, true);
            this.parent.setRecordValue('left', this.parent.dataOperation.calculateLeft(ganttProp, data, true), ganttProp, true);
            this.parent.setRecordValue(
                'progressWidth',
                this.parent.dataOperation.getProgressWidth(ganttProp.width, ganttProp.progress),
                ganttProp,
                true
            );
            this.parent.dataOperation.calculateDuration(data);
        } else if (data.hasChildRecords && !ganttProp.isAutoSchedule) {
            this.parent.dataOperation.updateWidthLeft(data);
            this.parent.dataOperation.calculateDuration(data);
            this.parent.setRecordValue('autoStartDate', ganttProp.autoStartDate, ganttProp, true);
            this.parent.setRecordValue('autoEndDate', ganttProp.autoEndDate, ganttProp, true);
            this.parent.setRecordValue('autoDuration', this.parent.dataOperation.calculateAutoDuration(data), ganttProp, true);
            this.parent.dataOperation.updateAutoWidthLeft(data);
        } else {
            const startDate: Date = this.parent.dateValidationModule.checkStartDate(currentValue, data.ganttProperties);
            this.parent.setRecordValue('startDate', startDate, data.ganttProperties, true);
            this.parent.dataOperation.updateMappingData(data, 'startDate');
            this.parent.dateValidationModule.calculateEndDate(data);
            this.parent.setRecordValue(
                'taskData.' + this.parent.taskFields.manual,
                data[this.parent.taskFields.manual], data);
            this.parent.dataOperation.updateWidthLeft(data);
        }
    }

    /**
     * Method to copy the ganttProperties values
     *
     * @param {IGanttData} data .
     * @param {IGanttData} updateData .
     * @returns {void} .
     * @private
     */
    public updateGanttProperties(data: IGanttData, updateData: IGanttData): void {
        const skipProperty: string[] = ['taskId', 'uniqueID', 'rowUniqueID', 'parentId', 'predecessor'];
        Object.keys(data.ganttProperties).forEach((property: string) => {
            if (skipProperty.indexOf(property) === -1) {
                updateData.ganttProperties[property as string] = data.ganttProperties[property as string];
            }
        });
    }

    /**
     * To update parent records while perform drag action.
     *
     * @param {IGanttData} data .
     * @returns {void} .
     * @private
     */
    public updateParentChildRecord(data: IGanttData): void {
        const ganttRecord: IGanttData = data;
        if (ganttRecord.hasChildRecords && this.taskbarMoved && (ganttRecord[this.parent.taskFields.manual] === false ||
            this.parent.taskMode === 'Auto') && (!isNullOrUndefined(this.parent.editModule.cellEditModule) &&
            !this.parent.editModule.cellEditModule.isResourceCellEdited)) {
            this.parent.predecessorModule['updateChildItems'](ganttRecord);
        }
        if (!isNullOrUndefined(this.parent.editModule.cellEditModule)) {
            this.parent.editModule.cellEditModule.isResourceCellEdited = false;
        }
    }

    /**
     * Copy previous task data value to edited task data
     *
     * @param {object} existing .
     * @param {object} newValue .
     * @returns {void} .
     */
    protected copyTaskData(existing: Object, newValue: object): void {
        if (!isNullOrUndefined(newValue)) {
            extend(existing, newValue);
        }
    }

    public createNewRecord(): IGanttData {
        const tempRecord: IGanttData = {};
        const ganttColumns: GanttColumnModel[] = this.parent.ganttColumns;
        const taskSettingsFields: TaskFieldsModel = this.parent.taskFields;
        const taskId: number | string = this.parent.editModule.getNewTaskId();
        for (let i: number = 0; i < ganttColumns.length; i++) {
            const fieldName: string = ganttColumns[i as number].field;
            if (fieldName === taskSettingsFields.id) {
                tempRecord[fieldName as string] = taskId;
            } else if (ganttColumns[i as number].field === taskSettingsFields.startDate) {
                if (isNullOrUndefined(tempRecord[taskSettingsFields.endDate])) {
                    tempRecord[fieldName as string] = this.parent.editModule.dialogModule.getMinimumStartDate();
                } else {
                    tempRecord[fieldName as string] = new Date(tempRecord[taskSettingsFields.endDate]);
                }
            } else if (ganttColumns[i as number].field === taskSettingsFields.endDate) {
                if (isNullOrUndefined(tempRecord[taskSettingsFields.startDate])) {
                    tempRecord[fieldName as string] = this.parent.editModule.dialogModule.getMinimumStartDate();
                } else {
                    tempRecord[fieldName as string] = new Date(tempRecord[taskSettingsFields.startDate]);
                }
            } else if (ganttColumns[i as number].field === taskSettingsFields.duration) {
                tempRecord[fieldName as string] = 1;
            } else if (ganttColumns[i as number].field === taskSettingsFields.name) {
                tempRecord[fieldName as string] = this.parent.editModule.dialogModule['localeObj'].getConstant('addDialogTitle') + ' ' + taskId;
            } else if (ganttColumns[i as number].field === taskSettingsFields.progress) {
                tempRecord[fieldName as string] = 0;
            } else if (ganttColumns[i as number].field === taskSettingsFields.work) {
                tempRecord[fieldName as string] = 0;
            } else if (ganttColumns[i as number].field === taskSettingsFields.type || ganttColumns[i as number].field === 'taskType') {
                tempRecord[fieldName as string] = this.parent.taskType;
            } else if (ganttColumns[i as number].field === taskSettingsFields.milestone) {
                tempRecord[fieldName as string] = null;
            } else if (ganttColumns[i as number].field === taskSettingsFields.segments) {
                tempRecord[this.parent.ganttColumns[i as number].field] = [];
            } else {
                tempRecord[this.parent.ganttColumns[i as number].field] = '';
            }
        }
        return tempRecord;
    }

    /**
     * Generates a new task ID for a Gantt chart component, ensuring it's unique within the current context.
     * @returns {number | string} - The new unique task ID.
     * @private
     */
    public getNewTaskId(): number | string {
        let newTaskId: number | string ;
        const ids: string[] = this.parent.viewType === 'ResourceView' ? this.parent.getTaskIds() : this.parent.ids;
        const maxId: number = ids.length;
        if (this.parent.dataOperation['isTaskIDInteger'] && this.parent.ids.length > 0) {
            newTaskId = Math.max.apply(null, this.parent.ids.map((id: string) => Number(id))) as number;
        }
        else {
            newTaskId = maxId + 1;
        }
        if (this.parent.viewType === 'ResourceView') {
            if (ids.indexOf('T' + newTaskId) !== -1 || ids.indexOf('R' + newTaskId) !== -1) {
                newTaskId = newTaskId + 1;
                if (ids.indexOf('T' + newTaskId) !== -1 || ids.indexOf('R' + newTaskId) !== -1) {
                    do {
                        newTaskId = newTaskId + 1;
                    } while (ids.indexOf('T' + newTaskId) !== -1 || ids.indexOf('R' + newTaskId) !== -1);
                }
            }
        } else {
            if (ids.indexOf(newTaskId.toString()) !== -1) {
                newTaskId = newTaskId + 1;
                if (ids.indexOf(newTaskId.toString()) !== -1) {
                    do {
                        newTaskId = newTaskId + 1;
                    } while (ids.indexOf(newTaskId.toString()) !== -1);
                }
            }
        }
        if (this.parent.columnByField[this.parent.taskFields.id].type === 'string' &&
            this.parent.columnByField[this.parent.taskFields.id].editType === 'stringedit') {
            return newTaskId = newTaskId.toString();
        } else {
            return newTaskId;
        }
    }

    protected getTaskId(rec: IGanttData): string {
        return this.parent.viewType === 'ResourceView'
            ? rec.ganttProperties.taskId.toString()
            : rec.ganttProperties.rowUniqueID.toString();
    }

    /**
     * Method to update unique id collection in TreeGrid
     *
     * @param {IGanttData} data .
     * @param {string} action .
     * @returns {void} .
     */
    protected updateTreeGridUniqueID(data: IGanttData, action: string): void {
        if (action === 'add') {
            setValue('uniqueIDCollection.' + data.uniqueID, data, this.parent.treeGrid);
        } else if (action === 'delete') {
            deleteObject(getValue('uniqueIDCollection', this.parent.treeGrid), data.uniqueID);
        }
    }

    protected processStandardDateFields(
        sourceRecord: ITaskData | object | IGanttData,
        targetRecord: ITaskData | object | IGanttData,
        parentContext: Gantt,
        operation: 'convert' | 'remove'
    ): void {
        if (!parentContext.timezone) {
            return;
        }
        const taskFields: TaskFieldsModel = parentContext.taskFields;
        const fields: string[] = [
            taskFields.startDate,
            taskFields.endDate,
            taskFields.baselineStartDate,
            taskFields.baselineEndDate
        ];
        for (let i: number = 0; i < fields.length; i++) {
            const field: string = fields[i as number];
            if (field && sourceRecord[field as string] && sourceRecord[field as string] instanceof Date) {
                targetRecord[field as string] =
                    parentContext.dateValidationModule[operation as string](
                        sourceRecord[field as string],
                        parentContext.timezone
                    );
            }
        }
    }

    protected processCustomDateColumns(
        sourceRecord: ITaskData | object | IGanttData,
        targetRecord: ITaskData | object | IGanttData,
        parentContext: Gantt,
        operation: 'convert' | 'remove'
    ): void {
        if (!parentContext.customColumns || parentContext.customColumns.length === 0) {
            return;
        }
        parentContext.customColumns.forEach((column: string) => {
            const value: Date = sourceRecord[column as string];
            if (value instanceof Date) {
                const processedDate: Date = parentContext.dateValidationModule[operation as 'convert' | 'remove'](value, parentContext.timezone);
                targetRecord[column as string] = processedDate;
            }
        });
    }

    /**
     * @param {IGanttData} cAddedRecord .
     * @param {IGanttData} modifiedRecords .
     * @param {string} event .
     * @returns {ITaskAddedEventArgs} .
     * @private
     */
    protected constructTaskAddedEventArgs(
        cAddedRecord: IGanttData[], modifiedRecords: IGanttData[], event: string): ITaskAddedEventArgs {
        const eventArgs: ITaskAddedEventArgs = {};
        eventArgs.action = eventArgs.requestType = event;
        if (cAddedRecord.length > 1) {
            eventArgs.data = [];
            eventArgs.newTaskData = [];
            eventArgs.recordIndex = [];
            for (let i: number = 0; i < cAddedRecord.length; i++) {
                (eventArgs.data[i as number] as IGanttData[]) = (cAddedRecord[i as number] as IGanttData[]);
                (eventArgs.newTaskData[i as number]) = (getTaskData([cAddedRecord[i as number]], eventArgs.data[i as number] as boolean,
                                                                    eventArgs, this.parent));
                eventArgs.recordIndex[i as number] = cAddedRecord[i as number].index;
            }
        }
        else if (cAddedRecord.length === 1) {
            for (let i: number = 0; i < cAddedRecord.length; i++) {
                (eventArgs.data) = (cAddedRecord[i as number]);
                (eventArgs.newTaskData) = (getTaskData([cAddedRecord[i as number]], eventArgs.data as boolean, eventArgs, this.parent));
                eventArgs.recordIndex = cAddedRecord[i as number].index;
            }
        }
        const isRecordAdded: boolean = cAddedRecord && cAddedRecord.length > 0;
        eventArgs.modifiedRecords = modifiedRecords;
        eventArgs.modifiedTaskData = getTaskData(modifiedRecords, null, null, this.parent, isRecordAdded);
        return eventArgs;
    }

    /**
     * Method to create resource custom editor
     *
     * @returns {IEditCell} .
     */
    protected getResourceEditor(): IEditCell {
        const resourceSettings: ResourceFieldsModel = this.parent.resourceFields;
        const editObject: IEditCell = {};
        let editor: MultiSelect;
        MultiSelect.Inject(CheckBoxSelection);
        editObject.write = (args: { rowData: Object, element: Element, column: GanttColumn, row: HTMLElement, requestType: string }) => {
            this.parent.treeGridModule.currentEditRow = {};
            editor = new MultiSelect({
                dataSource: new DataManager(this.parent.resources),
                fields: { text: resourceSettings.name, value: resourceSettings.id },
                enableRtl: this.parent.enableRtl,
                mode: 'CheckBox',
                showDropDownIcon: true,
                popupHeight: '350px',
                delimiterChar: ',',
                value: this.parent.treeGridModule.getResourceIds(args.rowData as IGanttData) as number[]
            });
            editor.appendTo(args.element as HTMLElement);
        };
        editObject.read = (element: HTMLElement): string => {
            let value: Object[] = (<EJ2Intance>element).ej2_instances[0].value;
            const resourcesName: string[] = [];
            if (isNullOrUndefined(value)) {
                value = [];
            }
            for (let i: number = 0; i < value.length; i++) {
                for (let j: number = 0; j < this.parent.resources.length; j++) {
                    if (this.parent.resources[j as number][resourceSettings.id] === value[i as number]) {
                        resourcesName.push(this.parent.resources[j as number][resourceSettings.name]);
                        break;
                    }
                }
            }
            this.parent.treeGridModule.currentEditRow[this.parent.taskFields.resourceInfo] = value;
            return resourcesName.join(',');
        };
        editObject.destroy = () => {
            if (editor) {
                editor.destroy();
            }
        };
        return editObject;
    }

    /**
     * Assign edit params for id and progress columns
     *
     * @param {ColumnModel} column .
     * @param {object} editParam .
     * @returns {void} .
     */
    protected updateEditParams(column: ColumnModel, editParam: object): void {
        if (isNullOrUndefined(column.edit)) {
            column.edit = {};
            column.edit.params = {};
        } else if (isNullOrUndefined(column.edit.params)) {
            column.edit.params = {};
        }
        extend(editParam, column.edit.params);
        column.edit.params = editParam;
        const ganttColumn: ColumnModel = this.parent.getColumnByField(column.field, this.parent.ganttColumns);
        ganttColumn.edit = column.edit;
    }
}
