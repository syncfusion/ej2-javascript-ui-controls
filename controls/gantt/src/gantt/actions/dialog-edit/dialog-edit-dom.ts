import { CObject } from '../../base/enum';
import { Gantt } from '../../base/gantt';
import { IDependencyEditData, IGanttData, IPredecessor, ITaskData, ITaskSegment } from '../../base/interface';
import { ColumnModel as GanttColumnModel } from '../../models/column';
import { AddDialogFieldSettingsModel, EditDialogFieldSettingsModel, TaskFieldsModel } from '../../models/models';
import { L10n, createElement, extend, getValue, isNullOrUndefined, remove } from '@syncfusion/ej2-base';
import { Aggregate, Column, ColumnChooser, ColumnMenu, ColumnModel, ContextMenu, DetailRow, Edit, ExcelExport, Filter, Grid, GridActionEventArgs, GridModel, Group, Page, PdfExport, Print, Reorder, Resize, RowDD, Search, Sort, Toolbar as GridToolbar, ToolbarItem, getObject } from '@syncfusion/ej2-grids';
import { TextBox } from '@syncfusion/ej2-inputs';
import { ItemModel, Tab } from '@syncfusion/ej2-navigations';
import { Dialog } from '@syncfusion/ej2-popups';
import { VirtualScroll } from '@syncfusion/ej2-treegrid';
import { EJ2Instance } from './dialog-edit-interface';
import { NotesEditor } from '../../actions/notes-editor';

/**
 * Element creation, tooltips, tables and event wiring for the dialog. Depth 0.
 *
 * One layer of the `DialogEdit` class, not a collaborator. `DialogEdit`
 * extends the top of this chain, so every member below is part of
 * `DialogEdit` at runtime. See ./dialog-edit.ts for the full chain.
 */
export abstract class DialogEditDom {
    //Internal variables
    //Module declarations
    protected isEdit: boolean;
    /**
     * @private
     */
    public dialog: HTMLElement;
    public isAddNewResource: boolean;
    /**
     * @private
     */
    public dialogObj: Dialog;
    protected preTableCollection: IDependencyEditData[];
    protected preTaskIds: string[];
    protected localeObj: L10n;
    protected parent: Gantt;
    protected rowIndex: number;
    protected isFromDialogPredecessor: boolean = false;
    protected isTriggered: boolean = false;
    /* eslint-disable-next-line */
    protected formObj: any;
    /* eslint-disable-next-line */
    protected CustomformObj: any;
    protected taskFieldColumn: Array<ColumnModel> = [];
    protected customFieldColumn: Array<ColumnModel> = [];
    protected isFromAddDialog: boolean;
    protected isFromEditDialog: boolean;
    public processedId: { id: string, value: IPredecessor[] }[] = [];
    protected storeColumn: Column[];
    protected taskfields: TaskFieldsModel;
    /* eslint-disable-next-line */
    protected storeValidTab: any;
    protected storeDependencyTab: HTMLElement;
    protected storeResourceTab: HTMLElement;
    protected firstOccuringTab: string;
    protected numericOrString: string;
    protected types: IDependencyEditData[];
    protected editedRecord: IGanttData;
    protected rowData: IGanttData;
    protected beforeOpenArgs: CObject;
    protected inputs: Object;
    protected dialogConstraintValue: number;
    protected idCollection: IDependencyEditData[];
    protected disableUndo: boolean;
    protected currentResources: Object[];
    protected isResourceTab: boolean = false
    protected dialogConstraintDate: Date;
    protected notesEditor: NotesEditor = null;
    /**
     * @private
     */
    public updatedEditFields: EditDialogFieldSettingsModel[] = null;
    protected updatedAddFields: AddDialogFieldSettingsModel[] = null;
    protected addedRecord: Record<string, unknown> = null;
    protected dialogEditValidationFlag: boolean = false;
    protected tabObj: Tab;
    protected selectedSegment: ITaskSegment;
    public ganttResources: Object[] = [];
    protected isValidData: boolean = true;
    protected isResourceTabUpdated: boolean = false;
    /**
     * @private
     */
    public previousResource: Object[] = [];
    /**
     * @private
     */
    public isResourceUpdate: boolean = false;

    protected createDivElement(className?: string, id?: string): HTMLElement {
        return createElement('div', { className: className, id: id });
    }

    protected createFormElement(className?: string, id?: string): HTMLElement {
        return createElement('form', { className: className, id: id });
    }

    protected createInputElement(className: string, id: string, fieldName: string, type?: string): HTMLElement {
        return createElement(type || 'input', {
            className: className, attrs: {
                type: 'text', id: id, name: fieldName,
                title: fieldName
            }
        });
    }

    protected createTooltip(inputElement: HTMLElement, errorMessage: HTMLElement, id: string, display: string = 'block'): void {
        const existingTooltip: HTMLElement = document.getElementById(id);
        if (existingTooltip) {
            existingTooltip.remove();
        }

        const parentElement: HTMLElement = inputElement.parentElement;
        if (parentElement) {
            parentElement.style.position = 'relative';
        }

        const tooltipContainer: HTMLDivElement = document.createElement('div');
        tooltipContainer.className = 'e-tooltip-wrap e-lib e-control e-popup e-griderror';
        tooltipContainer.style.display = display;
        tooltipContainer.style.zIndex = '1000';

        const labelId: string = `${id}-label`;
        const tooltipLabel: HTMLDivElement = document.createElement('div');
        tooltipLabel.id = labelId;
        tooltipLabel.className = 'sr-only';

        const tooltipContent: HTMLDivElement = document.createElement('div');
        tooltipContent.className = 'e-tip-content';

        const errorMessageElement: HTMLDivElement = document.createElement('div');
        errorMessageElement.className = 'error-message';
        errorMessageElement.appendChild(errorMessage.cloneNode(true));

        const arrow: HTMLDivElement = document.createElement('div');
        arrow.className = 'e-arrow-tip e-tip-top';
        arrow.appendChild(document.createElement('div')).className = 'e-arrow-tip-outer e-tip-top';
        arrow.appendChild(document.createElement('div')).className = 'e-arrow-tip-inner e-tip-top';

        tooltipContainer.setAttribute('aria-labelledby', labelId);

        tooltipContent.appendChild(errorMessageElement);
        tooltipContainer.appendChild(tooltipContent);
        tooltipContainer.appendChild(arrow);
        tooltipContainer.style.top = '125%';
        tooltipContainer.style.left = '50%';
        tooltipContainer.style.transform = 'translateX(-50%)';

        if (parentElement) {
            parentElement.appendChild(tooltipLabel);
            parentElement.appendChild(tooltipContainer);
        }
    }

    protected getElemTable(inputElement: Element): HTMLElement | null {
        const parentElement: HTMLElement = inputElement.parentElement;
        if (parentElement) {
            return parentElement.querySelector('.e-tooltip-wrap') as HTMLElement | null;
        } else {
            return null;
        }
    }

    protected updateTextBoxValue(taskField: TaskFieldsModel, columnName: string, textBox: TextBox, ganttProp: ITaskData): void {
        if (taskField.startDate === columnName) {
            textBox.value = ganttProp.startDate.toString();
        }
        else if (taskField.endDate === columnName) {
            textBox.value = ganttProp.endDate.toString();
        }
        else if (taskField.baselineStartDate === columnName) {
            textBox.value = ganttProp.baselineStartDate.toString();
        }
        else if (taskField.baselineEndDate === columnName) {
            textBox.value = ganttProp.baselineEndDate.toString();
        }
        textBox.dataBind();
    }

    protected responsiveTabContent(id: string, ganttObj: Gantt): void {
        const dialogContent: HTMLElement = document.getElementById(ganttObj.element.id + '_dialog_dialog-content');
        let dialogContentHeight: number = dialogContent.clientHeight;
        dialogContentHeight -= (dialogContent.querySelector('.e-tab-header') as HTMLElement).offsetHeight;
        const grid: HTMLElement = document.querySelector('#' + id);
        if (grid.classList.contains('e-grid')) {
            dialogContentHeight -= (((grid as EJ2Instance).ej2_instances[0] as Grid).getHeaderContent() as HTMLElement).offsetHeight;
            const toolbar: HTMLElement = grid.querySelector('.e-toolbar');
            if (toolbar) {
                dialogContentHeight -= toolbar.offsetHeight;
            }
        }
        grid.parentElement.style.height = dialogContentHeight + 'px';
    }

    protected destroyCustomField(element: HTMLElement): void {
        const childNodes: NodeList = element.childNodes;
        const ganttObj: Gantt = this.parent;
        for (let i: number = 0; i < childNodes.length; i++) {
            const div: HTMLElement = childNodes[i as  number] as HTMLElement;
            const inputElement: HTMLInputElement = div.querySelector('input[id^="' + ganttObj.element.id + '"]');
            if (inputElement) {
                const fieldName: string = inputElement.id.replace(ganttObj.element.id, '');
                /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
                const controlObj: any = <any>(<EJ2Instance>div.querySelector('#' + ganttObj.element.id + fieldName)).ej2_instances[0];
                if (!isNullOrUndefined(controlObj)) {
                    const column: GanttColumnModel = ganttObj.columnByField[fieldName as string];
                    if (!isNullOrUndefined(column) && !isNullOrUndefined(column.edit) && !isNullOrUndefined(column.edit.destroy) &&
                    isNullOrUndefined(column.edit.params)) {
                        let destroy: Function = column.edit.destroy as Function;
                        if (typeof destroy === 'string') {
                            destroy = getObject(destroy, window);
                            destroy();
                        } else {
                            (column.edit.destroy as () => void)();
                        }
                    } else {
                        controlObj.destroy();
                    }
                }
            }
        }
    }

    /* eslint-disable-next-line */
    protected setInjected(dialogField: any, allProperty: any, Grid: any, toolbar: (string | ItemModel | ToolbarItem)[], toolbarCollection: (string | ItemModel | ToolbarItem)[], gridModel: GridModel,columnCollection:any): void {
        if (!isNullOrUndefined(dialogField) && !isNullOrUndefined(dialogField.additionalParams)) {
            allProperty = (dialogField.additionalParams) as GridModel;
            for (const i in allProperty) {
                if (Object.prototype.hasOwnProperty.call(allProperty, i)) {
                    switch (i) {
                    case 'allowFiltering':
                        Grid.Inject(Filter);
                        break;
                    case 'allowSorting':
                        Grid.Inject(Sort);
                        break;
                    case 'allowPaging':
                        Grid.Inject(Page);
                        break;
                    case 'allowGrouping':
                        Grid.Inject(Group);
                        break;
                    case 'editSettings':
                        Grid.Inject(Edit);
                        break;
                    case 'aggregates':
                        Grid.Inject(Aggregate);
                        break;
                    case 'showColumnChooser':
                        Grid.Inject(ColumnChooser);
                        break;
                    case 'showColumnMenu':
                        Grid.Inject(ColumnMenu);
                        break;
                    case 'contextMenuItems':
                        Grid.Inject(ContextMenu);
                        break;
                    case 'allowResizing':
                        Grid.Inject(Resize);
                        break;
                    case 'allowReordering':
                        Grid.Inject(Reorder);
                        break;
                    case 'detailTemplate':
                        Grid.Inject(DetailRow);
                        break;
                    case 'allowRowDragAndDrop':
                        Grid.Inject(RowDD);
                        break;
                    case 'searchSettings':
                        Grid.Inject(Search);
                        break;
                    case 'selectionSettings':
                        Grid.Inject(Selection);
                        break;
                    case 'enableVirtualization':
                        Grid.Inject(VirtualScroll);
                        break;
                    case 'toolbar':
                        toolbar = allProperty['toolbar'] as (string | ItemModel | ToolbarItem)[];
                        toolbar.map((item: string | ItemModel | ToolbarItem) => {
                            switch (item) {
                            case 'Search':
                                Grid.Inject(Search);
                                break;
                            case 'Print':
                                Grid.Inject(Print);
                                break;
                            case 'PdfExport':
                                Grid.Inject(PdfExport);
                                break;
                            case 'ExcelExport':
                                Grid.Inject(ExcelExport);
                                break;
                            default:
                                break;
                            }
                        });
                        toolbarCollection = gridModel.toolbar;
                        Grid.Inject(GridToolbar);
                        break;
                    case 'columns':
                        columnCollection = gridModel.columns;
                        break;
                    default:
                        break;
                    }
                }
            }
        }

    }

    protected executeReadFunction(
        column: GanttColumnModel,
        inputElement: HTMLInputElement | HTMLTextAreaElement,
        controlObj: CObject
    ): string | number | Date {
        let read: Function = column.edit.read as Function;
        if (typeof read === 'string') {
            read = getObject(read, window);
        }
        return read(inputElement, controlObj.value);
    }

    protected gridActionBegin(args: GridActionEventArgs): void {
        const itemName: string = 'Dependency';
        const gridModel: GridModel = this.beforeOpenArgs[itemName as string] as GridModel;
        if (args.requestType === 'add' || args.requestType === 'beginEdit') {
            const isEdit: boolean = args.requestType === 'add' ? false : true;
            this.idCollection = extend([], [], this.preTableCollection, true) as IDependencyEditData[];
            const gridData: Record<string, unknown>[] = gridModel.dataSource as Record<string, unknown>[];
            for (let i: number = 0; i <= gridData.length; i++) {
                // eslint-disable-next-line
                this.idCollection.forEach((data: IDependencyEditData, index: number): void => {
                    if (data.id === getValue('id', gridData[i as number])) {
                        const selectedItem: object = getValue('rowData', args);
                        if (isEdit && getValue('id', selectedItem) === data.id) {
                            return;
                        }
                        this.idCollection.splice(this.idCollection.indexOf(data), 1);
                    }
                });
            }
        }
    }

    protected appendTemplateFields(template: string[], divElement: HTMLElement): void {
        for (let i: number = 0; i <= template.length - 1; i++) {
            const scriptElement: HTMLScriptElement | null = document.getElementById(template[i as number]) as HTMLScriptElement;
            if (!isNullOrUndefined(scriptElement)) {
                const templateContent: string = scriptElement.innerHTML;
                const div: Element = createElement('div');
                div.innerHTML = templateContent;
                divElement.appendChild(div.children[0]);
            } else {
                continue;
            }
        }
    }
}
