import { Gantt } from '../../base/gantt';
import { IPredecessor } from '../../base/interface';
import { ColumnModel as GanttColumnModel } from '../../models/column';
import { AddDialogFieldSettingsModel, EditDialogFieldSettingsModel } from '../../models/models';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { Grid, GridActionEventArgs, getActualProperties } from '@syncfusion/ej2-grids';
import { TabItemModel, TabModel } from '@syncfusion/ej2-navigations';
import { TreeGrid } from '@syncfusion/ej2-treegrid';
import { EJ2Instance } from './dialog-edit-interface';
import { DialogEditNotesSegments } from './dialog-edit-notes-segments';

/**
 * Grid and form event handlers, and validation error placement. Depth 1.
 *
 * One layer of the `DialogEdit` class, not a collaborator. `DialogEdit`
 * extends the top of this chain, so every member below is part of
 * `DialogEdit` at runtime. See ./dialog-edit.ts for the full chain.
 */
export abstract class DialogEditFormEvents extends DialogEditNotesSegments {
    protected gridActionComplete(args: GridActionEventArgs): void {
        const dialogElement: HTMLElement = this.parent.editModule.dialogModule.dialog.querySelector('#' + this.parent.element.id + 'DependencyTabContainer');
        if (args.requestType === 'save') {
            if (this.parent.viewType === 'ProjectView' && args['data']) {
                const predObj: IPredecessor = {
                    from: args['data'].id, to: this.editedRecord[this.parent.taskFields.id].toString(), offset: args['data'].offset, type: args['data'].type
                };
                this.parent['cyclicValidator'].resolve();
                const cycles: { wouldCreate: boolean, cycles: string[][] } = this.parent['cyclicValidator'].wouldCreateCycleWhenAdding(predObj);
                const gridDataSource: Object[] = this.beforeOpenArgs['Dependency']['dataSource'];
                if (this.hasCyclesAndData(cycles, gridDataSource)) {
                    const modifiedDataSource: Object[] = this.filterDataSourceByCycles(gridDataSource, cycles);
                    const gridObj: Grid = <Grid>(<EJ2Instance>dialogElement).ej2_instances[0];
                    gridObj.dataSource = this.beforeOpenArgs['Dependency']['dataSource'] = modifiedDataSource;
                    /* eslint-disable-next-line */
                    const err: string = `Cyclic Dependency is detected for the newly added dependency from the Task ID ${predObj.from} to Task ID ${predObj.to}. Please provide valid dependency.`;
                    this.parent.trigger('actionFailure', { error: err });
                }
            }
            if (!isNullOrUndefined(dialogElement)) {
                if (!isNullOrUndefined(args['rows']) && args['rows'].length === this.preTableCollection.length) {
                    /* eslint-disable-next-line */
                    const gridObj: any = dialogElement['ej2_instances'][0];
                    if (gridObj) {
                        gridObj.editSettings.allowAdding = false;
                    }
                }
            }
        }
    }

    /* eslint-disable-next-line */
    protected validateColumn(storeColumn: any, taskfields: any, storeValidTab: AddDialogFieldSettingsModel[] | EditDialogFieldSettingsModel[]): void {
        if (storeValidTab) {
            storeValidTab.forEach((element: AddDialogFieldSettingsModel | EditDialogFieldSettingsModel) => {
                /* eslint-disable-next-line */
                const targetArray: any[] = this.resolveCondition(
                    element.type === 'General',
                    this.taskFieldColumn,
                    this.customFieldColumn
                );
                element.fields.forEach((field: string) => {
                    const columnValue: GanttColumnModel = this.parent.getColumnByField(field, storeColumn);
                    if (columnValue !== null) {
                        targetArray.push(columnValue);
                    } else {
                        targetArray.push(this.parent.columnByField[field as string]);
                    }
                });
            });
        } else {
            /* eslint-disable-next-line */
            storeColumn.forEach((column: { field: any }) => {
                if (this.parent.customColumns.indexOf(column.field) !== -1) {
                    this.customFieldColumn.push(column);
                } else {
                    this.taskFieldColumn.push(column);
                }
            });
        }
    }

    protected validateDialogFields(dialogFields: AddDialogFieldSettingsModel[]): AddDialogFieldSettingsModel[] {
        const newDialogFields: AddDialogFieldSettingsModel[] = [];
        let emptyCustomColumn: number = 0;
        for (let i: number = 0; i < dialogFields.length; i++) {
            const fieldItem: AddDialogFieldSettingsModel = getActualProperties(dialogFields[i as number]);
            if (fieldItem.type === 'General' && (isNullOrUndefined(fieldItem.fields) || fieldItem.fields.length === 0)) {
                fieldItem.fields = this.getGeneralColumnFields();
            }
            if (fieldItem.type === 'Advanced' && (isNullOrUndefined(fieldItem.fields) || fieldItem.fields.length === 0)) {
                fieldItem.fields = this.getAdvancedColumnFields(); // Assuming this method exists
            }
            if (fieldItem.type === 'Dependency' && isNullOrUndefined(this.parent.taskFields.dependency)
                || fieldItem.type === 'Resources' && isNullOrUndefined(this.parent.taskFields.resourceInfo)
                || fieldItem.type === 'Notes' && isNullOrUndefined(this.parent.taskFields.notes)) {
                continue;
            }
            if (fieldItem.type === 'Custom' && (isNullOrUndefined(fieldItem.fields) || fieldItem.fields.length === 0)) {
                emptyCustomColumn += 1;
                fieldItem.fields = this.getCustomColumnFields();
            }
            if (emptyCustomColumn > 1) {
                continue;
            } else {
                newDialogFields.push(fieldItem);
            }
        }
        return newDialogFields;
    }

    protected destroyDialogInnerElements(): void {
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
                    this.destroyCustomField(element);
                } else if (id === 'Dependency') {
                    const gridObj: Grid = <Grid>(<EJ2Instance>element).ej2_instances[0];
                    gridObj.destroy();
                } else if (id === 'Notes') {
                    if (this.notesEditor) {
                        this.notesEditor.detach();
                        this.notesEditor = null;
                    }
                } else if (id === 'Resources') {
                    const treeGridObj: TreeGrid = <TreeGrid>(<EJ2Instance>element).ej2_instances[0];
                    treeGridObj.destroy();
                } else if (id.indexOf('Custom') !== -1) {
                    this.destroyCustomField(element);
                }
            }
        }
    }

    protected valErrorPlacement(inputElement: HTMLElement, error: HTMLElement, columnName: string): void {
        const id: string = `${columnName}-tooltip`;
        const elem: HTMLElement | null = this.getElemTable(inputElement);
        if (!elem) {
            this.createTooltip(inputElement, error, id);
        } else {
            const tooltipContent: Element = elem.querySelector('.e-tip-content');
            if (tooltipContent) {
                tooltipContent.innerHTML = error.outerHTML;
            } else {
                return;
            }
        }
    }

    protected validationComplete(args: { status: string, inputName: string, element: HTMLElement, message: string }): void {
        const elem: HTMLElement | null = this.getElemTable(args.element);
        if (elem) {
            if (args.status === 'failure') {
                elem.style.display = '';
            } else {
                elem.style.display = 'none';
            }
        }
    }
}
