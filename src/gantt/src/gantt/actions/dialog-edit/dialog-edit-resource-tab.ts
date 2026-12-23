import { CObject } from '../../base/enum';
import { Gantt } from '../../base/gantt';
import { IGanttData } from '../../base/interface';
import { ColumnModel as GanttColumnModel } from '../../models/column';
import { AddDialogFieldSettingsModel, ResourceFieldsModel } from '../../models/models';
import { extend, isNullOrUndefined } from '@syncfusion/ej2-base';
import { Column, ColumnMenu, ColumnModel, ContextMenu, DetailRow, ExcelExport, PdfExport, Print, RowSelectEventArgs, Search } from '@syncfusion/ej2-grids';
import { ItemModel } from '@syncfusion/ej2-navigations';
import { Aggregate as TreeGridAggregate, ColumnChooser as TreeGridColumnChooser, ColumnModel as TreeGridColumnModel, Edit as TreeGridEdit, Filter as TreeGridFilter, Page as TreeGridPage, Reorder as TreeGridReorder, Resize  as TreeGridResize, RowDD  as TreeGridRowDD, Selection as TreeGridSelection, Sort as TreeGridSort, Toolbar as TreeGridToolbar, ToolbarItem as TreeGridToolbarItem, TreeGrid, TreeGridModel, VirtualScroll } from '@syncfusion/ej2-treegrid';
import { EJ2Instance } from './dialog-edit-interface';
import { DialogEditGeneralTab } from './dialog-edit-general-tab';

/**
 * Resource tab content. Depth 1.
 *
 * One layer of the `DialogEdit` class, not a collaborator. `DialogEdit`
 * extends the top of this chain, so every member below is part of
 * `DialogEdit` at runtime. See ./dialog-edit.ts for the full chain.
 */
export abstract class DialogEditResourceTab extends DialogEditGeneralTab {
    protected renderResourceTab(itemName: string): HTMLElement {
        const ganttObj: Gantt = this.parent;
        const resourceSettings: ResourceFieldsModel = ganttObj.resourceFields;
        const ganttData: IGanttData = this.beforeOpenArgs.rowData;
        if (((this.beforeOpenArgs.requestType === 'beforeOpenEditDialog' && !isNullOrUndefined(this.editedRecord[this.parent.taskFields.resourceInfo])) || (this.beforeOpenArgs.requestType === 'beforeOpenAddDialog' && !isNullOrUndefined(this.editedRecord[this.parent.taskFields.resourceInfo]))) &&
        (typeof (this.editedRecord[this.parent.taskFields.resourceInfo]) === 'object')) {
            this.parent.setRecordValue('resourceInfo', this.parent.dataOperation.setResourceInfo(this.editedRecord), ganttData.ganttProperties, true);
        }
        const rowResource: Object[] = ganttData.ganttProperties.resourceInfo;
        let inputModel: TreeGridModel = this.beforeOpenArgs[itemName as string];
        inputModel.enableAdaptiveUI = this.parent.enableAdaptiveUI;
        inputModel.enableRtl = this.parent.enableRtl;
        inputModel.locale = this.parent.locale;
        const resourceTreeGridId: string = ganttObj.element.id + '' + itemName + 'TabContainer';
        let resourceData: Object[] = [];
        resourceData = extend([], [], ganttObj.resources, true) as Object[];
        this.parent.dataOperation.updateResourceUnit(resourceData);
        if (!isNullOrUndefined(rowResource)) {
            let count: number;
            const rowResourceLength: number = rowResource.length;
            let index: number;
            const resourceDataLength: number = resourceData.length;
            for (count = 0; count < rowResourceLength; count++) {
                for (index = 0; index < resourceDataLength; index++) {
                    if (rowResource[count as number][resourceSettings.id] === resourceData[index as number][resourceSettings.id]) {
                        resourceData[index as number][resourceSettings.unit] = rowResource[count as number][resourceSettings.unit];
                    }
                }
            }
        }
        inputModel.dataSource = this.reorderResources(rowResource, resourceData, resourceSettings);
        const resourceInfo: Object[] = ganttData.ganttProperties.resourceInfo;
        this.processResourceInfo(this.isEdit, resourceInfo, this.ganttResources);
        /* eslint-disable-next-line */
        inputModel.actionBegin = (args: any): void => {
            if (args.rowData && args.columnName === this.parent.resourceFields.unit && this.editedRecord.ganttProperties.resourceInfo) {
                for (let i: number = 0; i < this.editedRecord.ganttProperties.resourceInfo.length; i++) {
                    if (this.editedRecord.ganttProperties.resourceInfo[i as number][this.parent.resourceFields.id] ===
                        args.rowData[this.parent.resourceFields.id]) {
                        if (args.value) {
                            this.editedRecord.ganttProperties.resourceInfo[i as number][this.parent.resourceFields.unit] = args.value;
                        } else if (args.data) {
                            this.editedRecord.ganttProperties.resourceInfo[i as number][this.parent.resourceFields.unit] =
                            args.data[this.parent.resourceFields.unit];
                        }
                    }
                }
            }
        };
        inputModel.rowSelected = (args: RowSelectEventArgs): void => {
            this.updateResourceCollection(args, resourceTreeGridId);
            this.currentResources = this.ganttResources;
        };
        inputModel.rowDeselected = (args: RowSelectEventArgs): void => {
            this.updateResourceCollection(args, resourceTreeGridId);
            if (this.ganttResources.length === 0) {
                this.currentResources = null;
            }
            else {
                this.currentResources = this.ganttResources;
            }
        };

        const divElement: HTMLElement = this.createDivElement('e-resource-div', resourceTreeGridId);
        const tabIndex: number = this.getDialogTabIndex('Resources');
        let dialogField: AddDialogFieldSettingsModel;
        if (!this.isEdit) {
            dialogField = this.parent.addDialogFields[tabIndex as number];
        } else if (this.isEdit) {
            dialogField = this.parent.editDialogFields[tabIndex as number];
        }
        let allProperty: TreeGridModel;
        /* eslint-disable-next-line */
        let columnCollection: any = [];
        let toolbars: (string | ItemModel | TreeGridToolbarItem)[];
        if (!isNullOrUndefined(dialogField) && !isNullOrUndefined(dialogField.additionalParams)) {
            allProperty = (dialogField.additionalParams) as TreeGridModel;
            for (const i in allProperty) {
                if (Object.prototype.hasOwnProperty.call(allProperty, i)) {
                    switch (i) {
                    case 'allowFiltering':
                        TreeGrid.Inject(TreeGridFilter);
                        break;
                    case 'allowSorting':
                        TreeGrid.Inject(TreeGridSort);
                        break;
                    case 'allowPaging':
                        TreeGrid.Inject(TreeGridPage);
                        break;
                    case 'editSettings':
                        TreeGrid.Inject(TreeGridEdit);
                        break;
                    case 'aggregates':
                        TreeGrid.Inject(TreeGridAggregate);
                        break;
                    case 'showColumnChooser':
                        TreeGrid.Inject(TreeGridColumnChooser);
                        break;
                    case 'showColumnMenu':
                        TreeGrid.Inject(ColumnMenu);
                        break;
                    case 'contextMenuItems':
                        TreeGrid.Inject(ContextMenu);
                        break;
                    case 'allowResizing':
                        TreeGrid.Inject(TreeGridResize);
                        break;
                    case 'allowReordering':
                        TreeGrid.Inject(TreeGridReorder);
                        break;
                    case 'detailTemplate':
                        TreeGrid.Inject(DetailRow);
                        break;
                    case 'allowRowDragAndDrop':
                        TreeGrid.Inject(TreeGridRowDD);
                        break;
                    case 'searchSettings':
                        TreeGrid.Inject(Search);
                        break;
                    case 'selectionSettings':
                        TreeGrid.Inject(TreeGridSelection);
                        break;
                    case 'toolbar':
                        toolbars = allProperty['toolbar'] as (string | ItemModel | TreeGridToolbarItem)[];
                        toolbars.map((item: string | ItemModel | TreeGridToolbarItem) => {
                            switch (item) {
                            case 'Search':
                                TreeGrid.Inject(Search);
                                break;
                            case 'Print':
                                TreeGrid.Inject(Print);
                                break;
                            case 'PdfExport':
                                TreeGrid.Inject(PdfExport);
                                break;
                            case 'ExcelExport':
                                TreeGrid.Inject(ExcelExport);
                                break;
                            default:
                                break;
                            }
                        });
                        if (!isNullOrUndefined(toolbars)) {
                            inputModel.toolbar = [];
                            inputModel.toolbar = (inputModel.toolbar).concat(toolbars);
                        }
                        TreeGrid.Inject(TreeGridToolbar);
                        break;
                    case 'enableVirtualization':
                        TreeGrid.Inject(VirtualScroll);
                        break;
                    case 'columns':
                        columnCollection = inputModel.columns;
                        break;
                    default:
                        break;
                    }
                }
            }
        }
        TreeGrid.Inject(TreeGridSelection, TreeGridFilter, TreeGridEdit, VirtualScroll, TreeGridToolbar);
        inputModel = Object.assign({}, inputModel, allProperty);
        const columnCollections: Column[] | string[] | ColumnModel[] = this.updateColumns(columnCollection, inputModel.columns as Column[]);
        inputModel.columns = columnCollections as TreeGridColumnModel[];
        let isColumnMenu: boolean = false;
        if (inputModel.showColumnMenu) {
            isColumnMenu = inputModel.showColumnMenu;
            inputModel.showColumnMenu = false;
        }
        const treeGridObj: TreeGrid = new TreeGrid(inputModel);
        const resourceColumn: GanttColumnModel = this.parent.columnByField[this.parent.taskFields.resourceInfo];
        if (resourceColumn.allowEditing === false || resourceColumn.isPrimaryKey || this.parent.readOnly) {
            treeGridObj.allowSelection = false;
            treeGridObj.allowFiltering = false;
            treeGridObj.editSettings.allowEditing = false;
        }
        treeGridObj.dataBound = () => {
            if (isColumnMenu) {
                treeGridObj.showColumnMenu = true;
            }
            if (this.parent.editDialogFields.length >= 1 && this.parent.editDialogFields[0].type === 'Resources') {
                const id: string = this.parent.element.id + 'ResourcesTabContainer';
                this.resourceSelection(id);
            }
        };
        treeGridObj.appendTo(divElement);
        return divElement;
    }

    protected updateResourceTab(resourceElement: HTMLElement): void {
        const treeGridObj: TreeGrid = <TreeGrid>(<EJ2Instance>resourceElement).ej2_instances[0];
        if (treeGridObj) {
            // Only call endEdit() if there are actual cell edits to prevent console error
            if (this.parent.editModule.dialogModule['isResourceTab']) {
                treeGridObj.grid.endEdit();
            } else {
                treeGridObj.grid.editModule.editModule['cellEditModule'].endEdit();
            }
        }
        this.parent.editModule.dialogModule['isResourceTab'] = false;
        const selectedItems: CObject[] = <CObject[]>this.ganttResources;
        selectedItems.forEach((item: CObject) => {
            if (item[this.parent.resourceFields.unit] === null) {
                item[this.parent.resourceFields.unit] = 0;
            }
        });
        if (this.parent.viewType === 'ResourceView' && !isNullOrUndefined(this.rowData.ganttProperties)) {
            if (JSON.stringify(this.ganttResources) !== JSON.stringify(this.rowData.ganttProperties.resourceInfo)) {
                this.isResourceUpdate = true;
                this.parent.editModule.dialogModule.isResourceUpdate = true;
                this.parent.editModule.dialogModule.previousResource = !isNullOrUndefined(this.rowData.ganttProperties.resourceInfo) ?
                    Object.assign([], this.rowData.ganttProperties.resourceInfo) : [];
                this.previousResource = this.parent.editModule.dialogModule.previousResource;
            } else {
                this.isResourceUpdate = false;
                this.parent.editModule.dialogModule.isResourceUpdate = false;
            }
        }
        const idArray: object[] = [];
        if (this.isEdit) {
            if ((this.rowData.ganttProperties.resourceInfo && selectedItems.length !== this.rowData.ganttProperties.resourceInfo.length) ||
            (isNullOrUndefined(this.rowData.ganttProperties.resourceInfo) && selectedItems.length > 0)) {
                this.disableUndo = true;
            }
            if (!this.disableUndo) {
                for (let i: number = 0; i < selectedItems.length; i++) {
                    if (JSON.stringify(selectedItems[i as number]) !==
                    JSON.stringify(this.rowData.ganttProperties.resourceInfo[i as number])) {
                        this.disableUndo = true;
                        break;
                    }
                }
            }
            this.parent.setRecordValue('resourceInfo', selectedItems, this.editedRecord.ganttProperties, true);
            this.parent.dataOperation.updateMappingData(this.editedRecord, 'resourceInfo');
            this.parent.editModule.updateResourceRelatedFields(this.editedRecord, 'resource');
            this.validateDuration(this.editedRecord);
            this.updateScheduleProperties(this.editedRecord, this.rowData);
        } else {
            for (let i: number = 0; i < selectedItems.length; i++) {
                idArray.push(selectedItems[i as number][this.parent.resourceFields.id]);
                this.isAddNewResource = true;
            }
            this.addedRecord[this.parent.taskFields.resourceInfo] = idArray;
        }
    }
}
