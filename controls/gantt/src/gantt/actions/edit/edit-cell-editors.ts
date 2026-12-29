import { Gantt } from '../../base/gantt';
import { IGanttData } from '../../base/interface';
import { Column as GanttColumn, ColumnModel } from '../../models/column';
import { getValue, isNullOrUndefined } from '@syncfusion/ej2-base';
import { DataManager } from '@syncfusion/ej2-data';
import { DropDownList } from '@syncfusion/ej2-dropdowns';
import { EJ2Intance, IEditCell } from '@syncfusion/ej2-grids';
import { NumericTextBoxModel } from '@syncfusion/ej2-inputs';
import { EditDeleteRecord } from './edit-delete-record';

/**
 * Column editor construction and edit params. Depth 1.
 *
 * One layer of the `Edit` class, not a collaborator. `Edit`
 * extends the top of this chain, so every member below is part of
 * `Edit` at runtime. See ./edit.ts for the full chain.
 */
export abstract class EditCellEditors extends EditDeleteRecord {
    /**
     * Method to create task type custom editor
     *
     * @returns {IEditCell} .
     */
    protected getTaskTypeEditor(): IEditCell {
        const editObject: IEditCell = {};
        let editor: DropDownList;
        const types: Object[] = [{ 'ID': 1, 'Value': 'FixedUnit' }, { 'ID': 2, 'Value': 'FixedWork' }, { 'ID': 3, 'Value': 'FixedDuration' }];
        editObject.write = (args: { rowData: Object, element: Element, column: GanttColumn, row: HTMLElement, requestType: string }) => {
            this.parent.treeGridModule.currentEditRow = {};
            editor = new DropDownList({
                dataSource: new DataManager(types),
                enableRtl: this.parent.enableRtl,
                fields: { value: 'Value' },
                popupHeight: '350px',
                value: getValue('taskType', (args.rowData as IGanttData).ganttProperties)
            });
            editor.appendTo(args.element as HTMLElement);
        };
        editObject.read = (element: HTMLElement): string => {
            const value: string = (<EJ2Intance>element).ej2_instances[0].value;
            const key: string = this.resolveFallback<string>(this.parent.taskFields.type, 'taskType');
            this.parent.treeGridModule.currentEditRow[key as string] = value;
            return value;
        };
        editObject.destroy = () => {
            if (editor) {
                editor.destroy();
            }
        };
        return editObject;
    }

    /**
     * Method to update editors for id column in Gantt
     *
     * @param {ColumnModel} column .
     * @returns {void} .
     */
    protected updateIDColumnEditParams(column: ColumnModel): void {
        const editParam: NumericTextBoxModel = {
            min: 0,
            decimals: 0,
            enableRtl: this.parent.enableRtl,
            validateDecimalOnType: true,
            format: 'n0',
            showSpinButton: false
        };
        this.updateEditParams(column, editParam);
    }

    /**
     * Method to update edit params of default progress column
     *
     * @param {ColumnModel} column .
     * @returns {void} .
     */
    protected updateProgessColumnEditParams(column: ColumnModel): void {
        const editParam: NumericTextBoxModel = {
            min: 0,
            enableRtl: this.parent.enableRtl,
            decimals: 0,
            validateDecimalOnType: true,
            max: 100,
            format: 'n0'
        };
        this.updateEditParams(column, editParam);
    }

    /**
     * Method to update resource column editor for default resource column
     *
     * @param {ColumnModel} column .
     * @returns {void} .
     */
    protected updateResourceColumnEditor(column: ColumnModel): void {
        this.parent.treeGridModule.currentEditRow = {};
        if (this.parent.editSettings.allowEditing && isNullOrUndefined(column.edit) && this.parent.editSettings.mode === 'Auto') {
            column.editType = 'dropdownedit';
            column.edit = this.getResourceEditor();
            const ganttColumn: ColumnModel = this.parent.getColumnByField(column.field, this.parent.ganttColumns);
            ganttColumn.editType = 'dropdownedit';
            ganttColumn.edit = column.edit;
        }
    }
}
