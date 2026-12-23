import { CObject } from '../../base/enum';
import { Gantt } from '../../base/gantt';
import { ITaskData, ITaskSegment } from '../../base/interface';
import { ColumnModel as GanttColumnModel } from '../../models/column';
import { AddDialogFieldSettingsModel, TaskFieldsModel } from '../../models/models';
import { getValue, isNullOrUndefined, remove } from '@syncfusion/ej2-base';
import { DatePicker } from '@syncfusion/ej2-calendars';
import { ColumnModel as GridColumnModel, Edit, GridModel } from '@syncfusion/ej2-grids';
import { TextBox } from '@syncfusion/ej2-inputs';
import { EJ2Instance } from './dialog-edit-interface';
import { DialogEditDependencyTab } from './dialog-edit-dependency-tab';
import { NotesEditorModel } from '../../models/notes-editor-model';

/**
 * Notes tab content and segment task data. Depth 1.
 *
 * One layer of the `DialogEdit` class, not a collaborator. `DialogEdit`
 * extends the top of this chain, so every member below is part of
 * `DialogEdit` at runtime. See ./dialog-edit.ts for the full chain.
 */
export abstract class DialogEditNotesSegments extends DialogEditDependencyTab {
    protected renderNotesTab(itemName: string): HTMLElement {
        const ganttObj: Gantt = this.parent;
        let inputModel: NotesEditorModel = this.beforeOpenArgs[itemName as string] as NotesEditorModel;
        const ganttProp: ITaskData = this.editedRecord.ganttProperties;
        const divElement: HTMLElement = this.createDivElement('', ganttObj.element.id + '' + itemName + 'TabContainer');
        const tabIndex: number = this.getDialogTabIndex('Notes');
        let dialogField: AddDialogFieldSettingsModel;
        if (!this.isEdit) {
            dialogField = this.parent.addDialogFields[tabIndex as number];
        } else if (this.isEdit) {
            dialogField = this.parent.editDialogFields[tabIndex as number];
        }
        if (!isNullOrUndefined(dialogField) && !isNullOrUndefined(dialogField.additionalParams)) {
            inputModel = Object.assign({}, inputModel, dialogField.additionalParams as NotesEditorModel);
        }
        inputModel.enableHtmlSanitizer = this.parent.enableHtmlSanitizer;
        inputModel.enableRtl = this.parent.enableRtl;
        inputModel.value = ganttProp.notes;
        const notesColumn: GanttColumnModel = this.parent.columnByField[this.parent.taskFields.notes];
        if (notesColumn.allowEditing === false || notesColumn.isPrimaryKey || this.parent.readOnly) {
            inputModel.enabled = false;
        }
        if (!this.parent.notesEditorModule) {
            return divElement;
        }
        this.notesEditor = this.parent.notesEditorModule;
        this.parent.notesEditorModule.renderInto(divElement, inputModel, ganttProp.notes, this.parent.enableHtmlSanitizer);
        return divElement;
    }

    protected updateSegmentTaskData(dataSource: ITaskSegment[]): void {
        const taskSettings: TaskFieldsModel = this.parent.taskFields;
        if (!this.isEdit) {
            this.addedRecord[taskSettings.segments] = dataSource;
        } else {
            const prevSegments: ITaskSegment[] = this.rowData.ganttProperties.segments;
            // Edit segment with length 1, remove the segment collection
            if (dataSource.length === 1) {
                this.parent.setRecordValue(
                    'taskData.' + this.parent.taskFields.segments,
                    [],
                    this.rowData);
            }
            else {
                this.parent.setRecordValue(
                    'taskData.' + this.parent.taskFields.segments,
                    dataSource,
                    this.rowData);
            }
            const currentSegments: ITaskSegment[] = this.parent.dataOperation.setSegmentsInfo(this.rowData, true);
            if (this.parent.enableUndoRedo && (prevSegments && currentSegments && (prevSegments.length !== currentSegments.length)) ||
                (!prevSegments && currentSegments) || ((prevSegments && !currentSegments)) ||
                this.compareObjects(prevSegments, currentSegments)) {
                this.disableUndo = true;
            }
            this.parent.setRecordValue('segments', currentSegments, this.rowData.ganttProperties, true);
            this.parent.setRecordValue(
                'segments', this.parent.dataOperation.setSegmentsInfo(this.rowData, false), this.rowData.ganttProperties, true
            );
            if (dataSource.length <= 0) {
                this.validateDuration(this.rowData);
            }
        }
    }

    protected updateSegmentField(columnName: string, args: CObject, segment: ITaskSegment): void {
        const dialog: HTMLElement = this.parent.editModule.dialogModule.dialog;
        const gridModel: GridModel = getValue('Segments', this.beforeOpenArgs) as GridModel;
        const col: GridColumnModel = this.getGridColumnByField(columnName, gridModel.columns as GridColumnModel[]);
        const ganttId: string = this.parent.element.id;
        const tempValue: string | Date | number = segment[columnName as string];
        let inputValue: TextBox | DatePicker;

        if (col.editType === 'datepickeredit') {
            inputValue = <DatePicker>(
                (<EJ2Instance>dialog.querySelector(
                    '#' + ganttId + 'SegmentsTabContainer' + columnName
                )).ej2_instances[0] as DatePicker
            );
        } else if (col.editType === 'stringedit') {
            inputValue = <TextBox>(
                (<EJ2Instance>dialog.querySelector(
                    '#' + ganttId + 'SegmentsTabContainer' + columnName
                )).ej2_instances[0] as TextBox
            );
        }
        if ((!isNullOrUndefined(inputValue.value)) && (!isNullOrUndefined(tempValue)) &&
        (inputValue.value.toString() !== tempValue.toString())) {
            inputValue.value = tempValue as string;
            inputValue.dataBind();
        }
    }
}
