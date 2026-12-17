import { DialogFieldType } from '../../base/enum';
import { Gantt } from '../../base/gantt';
import { AddDialogFieldSettings, AddDialogFieldSettingsModel, EditDialogFieldSettingsModel, ResourceFieldsModel, TaskFieldsModel } from '../../models/models';
import { getValue, isNullOrUndefined } from '@syncfusion/ej2-base';
import { Column, ColumnModel, ColumnModel as GridColumnModel, Print } from '@syncfusion/ej2-grids';
import { ColumnModel as TreeGridColumnModel, TreeGridModel } from '@syncfusion/ej2-treegrid';
import { EJ2Instance } from './dialog-edit-interface';
import { DialogEditDom } from './dialog-edit-dom';
import { NotesEditor } from '../notes-editor';
import { NotesEditorModel } from '../../models/notes-editor-model';

/**
 * Which columns and fields each dialog tab shows, and their models. Depth 0.
 *
 * One layer of the `DialogEdit` class, not a collaborator. `DialogEdit`
 * extends the top of this chain, so every member below is part of
 * `DialogEdit` at runtime. See ./dialog-edit.ts for the full chain.
 */
export abstract class DialogEditFieldModel extends DialogEditDom {
    /**
     * Get default dialog fields when fields are not defined for add and edit dialogs
     *
     * @returns {AddDialogFieldSettings} .
     */
    protected getDefaultDialogFields(): AddDialogFieldSettingsModel[] {
        const dialogFields: AddDialogFieldSettingsModel[] = [];
        let fieldItem: AddDialogFieldSettingsModel = {};
        const taskFields: TaskFieldsModel = this.parent.taskFields;
        const columnMapping: { [key: string]: string; } = this.parent.columnMapping;
        if (Object.keys(columnMapping).length !== 0) {
            fieldItem.type = 'General';
            dialogFields.push(fieldItem);
        }
        if (!isNullOrUndefined(getValue('dependency', columnMapping))) {
            fieldItem = {};
            if (this.parent.columnByField[columnMapping.dependency.valueOf()].visible !== false) {
                fieldItem.type = 'Dependency';
            }
            dialogFields.push(fieldItem);
        }
        if (!isNullOrUndefined(getValue('resourceInfo', columnMapping))) {
            fieldItem = {};
            if (this.parent.columnByField[columnMapping.resourceInfo.valueOf()].visible !== false) {
                fieldItem.type = 'Resources';
            }
            dialogFields.push(fieldItem);
        }
        if (!isNullOrUndefined(getValue('constraintType', columnMapping)) && !isNullOrUndefined(getValue('constraintDate', columnMapping))
        || !isNullOrUndefined(getValue('calendarId', columnMapping))
        || !isNullOrUndefined(getValue('isRollup', columnMapping))
        || (this.parent.inactiveTaskModule && !isNullOrUndefined(taskFields.inactiveState))) {
            fieldItem = {};
            fieldItem.type = 'Advanced';
            dialogFields.push(fieldItem);
        }
        if (!isNullOrUndefined(getValue('notes', columnMapping))) {
            fieldItem = {};
            if (this.parent.columnByField[columnMapping.notes.valueOf()].visible !== false) {
                fieldItem.type = 'Notes';
            }
            dialogFields.push(fieldItem);
        }
        if (!isNullOrUndefined(getValue('segments', taskFields))) {
            fieldItem = {};
            fieldItem.type = 'Segments';
            dialogFields.push(fieldItem);
        }
        if (this.parent.customColumns.length > 0) {
            fieldItem = {};
            fieldItem.type = 'Custom';
            dialogFields.push(fieldItem);
        }
        return dialogFields;
    }

    protected getAdvancedColumnFields(): string[] {
        let fields: string[] = [];
        if (this.parent.columnMapping.constraintType) {
            fields.push(this.parent.columnMapping.constraintType);
        } else {
            fields = [];
        }
        if (this.parent.columnMapping.constraintDate) {
            fields.push(this.parent.columnMapping.constraintDate);
        } else {
            fields = Object.assign([], fields);
        }
        if (this.parent.columnMapping.calendarId){
            fields.push(this.parent.columnMapping.calendarId);
        } else {
            fields = Object.assign([], fields);
        }
        if (this.parent.inactiveTaskModule) {
            fields.push(this.parent.taskFields.inactiveState);
        } else {
            fields = Object.assign([], fields);
        }
        // Rollup field belongs to the Advanced tab when the isRollup task field is mapped
        if (this.parent.columnMapping.isRollup) {
            fields.push(this.parent.columnMapping.isRollup);
        } else {
            fields = Object.assign([], fields);
        }
        return fields;
    }

    /**
     * Method to get general column fields
     *
     * @returns {string[]} .
     */
    protected getGeneralColumnFields(): string[] {
        const fields: string[] = [];
        for (const key of Object.keys(this.parent.columnMapping)) {
            if (key === 'dependency' || key === 'resourceInfo' || key === 'notes' ||
                key === 'constraintType' || key === 'constraintDate' ||
                key === 'calendarId' || key === 'isRollup' || key === 'inactiveState'
            ) {
                continue;
            }
            fields.push(this.parent.columnMapping[key as string]);
        }
        return fields;
    }

    /**
     * Method to get custom column fields
     *
     * @returns {void} .
     */
    protected getCustomColumnFields(): string[] {
        const fields: string[] = [];
        for (let i: number = 0; i < this.parent.customColumns.length; i++) {
            fields.push(this.parent.customColumns[i as number]);
        }
        return fields;
    }

    protected getFilteredDialogFields(): AddDialogFieldSettingsModel[] | EditDialogFieldSettingsModel[] | null {
        const dialogFields: EditDialogFieldSettingsModel[] = this.isFromAddDialog
            ? this.parent.addDialogFields
            : this.parent.editDialogFields;

        if (dialogFields.length !== 0) {
            return dialogFields.filter((obj: EditDialogFieldSettingsModel) => obj.type === 'General' || obj.type === 'Custom');
        }
        return null;
    }

    /**
     * Method to get current edit dialog fields value
     *
     * @returns {AddDialogFieldSettings} .
     */
    protected getEditFields(): AddDialogFieldSettingsModel[] {
        if (this.isEdit) {
            return this.updatedEditFields;
        } else {
            return this.updatedAddFields;

        }
    }

    protected filterGeneralTabs(dialogSettings: AddDialogFieldSettingsModel[]): AddDialogFieldSettingsModel[] {
        return dialogSettings.filter((tab: AddDialogFieldSettingsModel) => tab.type === 'General');
    }

    /* eslint-enable */
    protected getGridColumnByField(fieldName: string, columns: GridColumnModel[]): GridColumnModel {
        let column: GridColumnModel;
        for (let i: number = 0; i < columns.length; i++) {
            if (columns[i as number].field === fieldName) {
                column = columns[i as number];
            }
        }
        return column;
    }

    protected updateColumns(existingColumns: Column[], newColumns: Column[]): Column[] | string[] | ColumnModel[] {
        const columnMap: { [key: string]: Column | string | ColumnModel } = {};
        existingColumns.forEach((column: any) => {
            if (typeof column === 'object') {
                columnMap[(column as Column | ColumnModel).field] = column as Column | ColumnModel;
            }
        });
        newColumns.forEach((newColumn: any) => {
            if (typeof newColumn === 'object') {
                const field: string = (newColumn as Column).field;
                if (columnMap[field as string]) {
                    Object.assign(columnMap[field as string], newColumn);
                } else {
                    existingColumns.push(newColumn);
                }
            }
        });
        return existingColumns;
    }

    public getDialogTabIndex(tabName: DialogFieldType): number {
        let indexValue: number;
        if (!this.isEdit) {
            this.parent.addDialogFields.map((item: AddDialogFieldSettingsModel, index: number) => {
                if (item.type === tabName) {
                    indexValue = index;
                }
            });
        }
        else {
            this.parent.editDialogFields.map((item: EditDialogFieldSettingsModel, index: number) => {
                if (item.type === tabName) {
                    indexValue = index;
                }
            });
        }
        return indexValue;
    }

    protected getNotesModel(fields: string[]): Object {
        if (isNullOrUndefined(fields) || fields.length === 0) {
            fields = ['Bold', 'Italic', 'Underline', '|', 'FontName', 'FontSize', '|',
                'FontColor', 'BackgroundColor', '|', 'OrderedList', 'UnorderedList', '|', 'CreateLink'];
        }
        const inputModel: NotesEditorModel = {
            placeholder: this.localeObj.getConstant('writeNotes'),
            toolbarLabels: {
                toolbar: this.localeObj.getConstant('notesToolbar'),
                Bold: this.localeObj.getConstant('bold'),
                Italic: this.localeObj.getConstant('italic'),
                Underline: this.localeObj.getConstant('underline'),
                OrderedList: this.localeObj.getConstant('orderedList'),
                UnorderedList: this.localeObj.getConstant('unorderedList'),
                CreateLink: this.localeObj.getConstant('createLink'),
                FontName: this.localeObj.getConstant('fontName'),
                FontSize: this.localeObj.getConstant('fontSize'),
                FontColor: this.localeObj.getConstant('fontColor'),
                BackgroundColor: this.localeObj.getConstant('backgroundColor'),
                LinkHeader: this.localeObj.getConstant('linkHeader'),
                LinkUrl: this.localeObj.getConstant('linkWebUrl'),
                LinkText: this.localeObj.getConstant('linkText'),
                LinkTitle: this.localeObj.getConstant('linkTitle'),
                LinkOpenInNewWindow: this.localeObj.getConstant('linkOpenInNewWindow'),
                LinkAriaLabel: this.localeObj.getConstant('linkAriaLabel'),
                Insert: this.localeObj.getConstant('dialogInsert'),
                Cancel: this.localeObj.getConstant('dialogCancel')
            },
            toolbarSettings: {
                items: fields
            },
            height: (this.parent.isAdaptive || this.parent.enableAdaptiveUI) ? '100%' : 'auto',
            locale: this.parent.locale
        };
        return inputModel;
    }

    protected getResourcesModel(fields: string[]): Object {
        const ganttObj: Gantt = this.parent;
        const resourceSettings: ResourceFieldsModel = ganttObj.resourceFields;
        if (isNullOrUndefined(fields) || fields.length === 0) {
            fields = [resourceSettings.id, resourceSettings.name, resourceSettings.unit, resourceSettings.group];
        }

        const inputModel: TreeGridModel = {
            allowFiltering: true,
            treeColumnIndex: -1,
            childMapping: '',
            editSettings: { allowEditing: true, mode: 'Cell' },
            locale: this.parent.locale,
            allowSelection: true,
            rowHeight: this.parent.isAdaptive ? 48 : null,
            filterSettings: { type: 'Menu' },
            selectionSettings: { checkboxOnly: true, checkboxMode: 'Default', persistSelection: true, type: 'Multiple' }
        };
        const columns: TreeGridColumnModel[] = [
            { type: 'checkbox', allowEditing: false, allowSorting: false, allowFiltering: false, width: 60 }
        ];
        for (let i: number = 0; i < fields.length; i++) {
            let column: TreeGridColumnModel = {};
            if (fields[i as number] === resourceSettings.id) {
                column = {
                    field: resourceSettings.id,
                    headerText: this.localeObj.getConstant('id'), isPrimaryKey: true, width: '100px',
                    allowEditing: false
                };
                columns.push(column);
            } else if (fields[i as number] === resourceSettings.name) {
                column = {
                    field: resourceSettings.name, headerText: this.localeObj.getConstant('name'),
                    allowEditing: false
                };
                columns.push(column);
            } else if (fields[i as number] === resourceSettings.unit) {
                column = {
                    field: resourceSettings.unit,
                    headerText: this.localeObj.getConstant('unit'),
                    editType: 'numericedit',
                    edit: { params: { min: 0 } }
                };
                columns.push(column);
            } else if (fields[i as number] === resourceSettings.group && !isNullOrUndefined(resourceSettings.group)) {
                column = {
                    field: resourceSettings.group,
                    headerText: this.localeObj.getConstant('group'),
                    allowEditing: false
                };
                columns.push(column);
            }
        }
        inputModel.columns = columns;
        inputModel.height = (this.parent.isAdaptive || this.parent.enableAdaptiveUI) ? '100%' : '196px';
        return inputModel;
    }

    protected updateNotesTab(): void {
        const ganttObj: Gantt = this.parent;
        const notesEditor: NotesEditor = this.notesEditor;
        if (!notesEditor) {
            return;
        }
        const notesHtml: string = notesEditor.getHtml();
        const notesText: string = notesEditor.getText();
        const shouldSaveHtml: boolean = ganttObj.columnByField[ganttObj.taskFields.notes].disableHtmlEncode &&
            notesHtml !== '<p><br></p>';
        const notesValue: string = shouldSaveHtml ? notesHtml : notesText;
        if (this.isEdit) {
            if (this.rowData.ganttProperties.notes !== notesValue &&
                (this.rowData.ganttProperties.notes !== null || notesValue !== (notesValue === notesHtml ? '<p><br></p>' : '')) &&
                !this.disableUndo) {
                this.disableUndo = true;
            }
            this.parent.setRecordValue('notes', notesValue, this.rowData.ganttProperties, true);
            ganttObj.dataOperation.updateMappingData(this.rowData, 'notes');
        } else {
            this.addedRecord[this.parent.taskFields.notes] = notesValue;
        }
    }
}
