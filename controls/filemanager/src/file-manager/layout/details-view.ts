import { Grid, Resize, ContextMenu, Sort, VirtualScroll, RowSelectEventArgs, RowDeselectEventArgs, Column, GridModel } from '@syncfusion/ej2-grids';
import { select, KeyboardEvents, EventHandler, KeyboardEventArgs, getValue, isNullOrUndefined } from '@syncfusion/ej2-base';
import { isNullOrUndefined as isNOU, Touch, TapEventArgs, setValue, addClass, removeClass } from '@syncfusion/ej2-base';
import { Internationalization, closest, DragEventArgs, Draggable, initializeCSPTemplate, extend, SanitizeHtmlHelper } from '@syncfusion/ej2-base';
import { FileManager } from '../base/file-manager';
import { DataManager, Query } from '@syncfusion/ej2-data';
import { hideSpinner, showSpinner } from '@syncfusion/ej2-popups';
import * as events from '../base/constant';
import * as CLS from '../base/classes';
import { ReadArgs, SearchArgs, FileDetails, NotifyArgs, SortOrder, BeforeImageLoadEventArgs, FileOpenAction } from '../base/interface';
import { FileSelectEventArgs, FileSelectionEventArgs } from '../base/interface';
import { FileOpenEventArgs } from '../base/interface';
import { createDialog, createImageDialog } from '../pop-up/dialog';
import { removeBlur, openAction, getImageUrl, fileType, getSortedData, getLocaleText, updateLayout, notifyFileLoad } from '../common/utility';
import { createEmptyElement } from '../common/utility';
import { read, Download, GetDetails, Delete } from '../common/operations';
import { cutFiles, addBlur, openSearchFolder, copyFiles, removeActive, pasteHandler, getPathObject, getName } from '../common/index';
import { hasReadAccess, hasEditAccess, hasDownloadAccess, doRename, getAccessClass, createDeniedDialog, rename } from '../common/index';
import { createVirtualDragElement, dragStopHandler, dragStartHandler, draggingHandler, getModule, getFullPath } from '../common/index';
import { getDirectoryPath, updateRenamingData, getItemName, doDeleteFiles, doDownloadFiles } from '../common/index';
import { RecordDoubleClickEventArgs, RowDataBoundEventArgs, SortEventArgs, HeaderCellInfoEventArgs } from '@syncfusion/ej2-grids';
import { BeforeDataBoundArgs, ColumnModel, SortDescriptorModel, BeforeCopyEventArgs, RowSelectingEventArgs, RowDeselectingEventArgs  } from '@syncfusion/ej2-grids';
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * DetailsView module — grid/list layout for the FileManager details view.
 * Owns Grid lifecycle, selection, sort, keyboard, and open/rename/delete flows for this layout.
 */

/**
 * Snapshot of Grid state resolved once per keyboard event and passed to the
 * `keyupHandler` action handlers. Avoids recomputing the same values inside
 * every `case` branch and gives the action handlers a typed view of the
 * current Grid context.
 */
interface KeyContext {
    /** Currently visible rows in their effective (sorted / filtered) order. */
    gridItems: object[];
    /** Convenience length of `gridItems`. */
    gridLength: number;
    /** Row index of the focused row, or `null` if no row is focused. */
    focIndex: number;
    /** Currently selected row index on the Grid (`-1` when nothing is selected). */
    selIndex: number;
    /** Currently selected row indexes (may be empty). */
    selRowIndexes: number[];
}

export class DetailsView {

    /* Internal variables */
    public element: HTMLElement;
    private parent: FileManager;
    private keyboardModule: KeyboardEvents | null = null;
    private keyboardDownModule: KeyboardEvents | null = null;
    private keyConfigs: { [key: string]: string };
    private sortItem: boolean = false;
    private isInteracted: boolean = true;
    private interaction: boolean = true;
    private isPasteOperation: boolean = false;
    private isColumnRefresh: boolean = false;
    private clickObj: Touch | null = null;
    private sortSelectedNodes: string[] = [];
    private emptyArgs: ReadArgs | SearchArgs | null = null;
    private dragObj: Draggable | null = null;
    private startIndex: number | null = null;
    private firstItemIndex: number | null = null;
    private currentColumnIndex: number = 0;
    private isSelectionUpdate: boolean = false;
    private currentSelectedItem: string[] = [];
    private count: number = 0;
    private isRendered: boolean = true;
    private isLoaded: boolean = false;
    private isNameWidth: boolean = false;
    private isMultiSelect: boolean = false;
    private isTabKeypressed: boolean = false;

    /* public variable */
    /** Grid instance for the details layout; assigned during render. */
    public gridObj!: Grid;
    public pasteOperation: boolean = false;
    public uploadOperation: boolean = false;

    /**
     * Creates the Details view module and wires keyboard shortcut configuration.
     *
     * @param {FileManager} parent - Host FileManager instance that owns this layout module.
     * @returns {void} see JSDoc summary for behavior.
     * @hidden
     */
    constructor(parent?: FileManager) {
        Grid.Inject(Resize, ContextMenu, Sort, VirtualScroll);
        this.parent = parent as FileManager;
        this.element = <HTMLElement>select('#' + this.parent.element.id + CLS.GRID_ID, this.parent.element);
        this.addEventListener();
        this.keyConfigs = this.buildKeyConfigs();
    }

    /**
     * What this method does: Builds the keyboard shortcut map used by the details-view KeyboardEvents modules.
     *
     * @returns {void} {{ [key: string]: string }} Shortcut name to key-combination map (Mac-aware cut/copy/paste).
     */
    private buildKeyConfigs(): { [key: string]: string } {
        return {
            altEnter: 'alt+enter',
            esc: 'escape',
            tab: 'tab',
            shiftTab: 'shift+tab',
            moveDown: 'downarrow',
            ctrlEnd: 'ctrl+end',
            ctrlHome: 'ctrl+home',
            ctrlDown: 'ctrl+downarrow',
            ctrlLeft: 'ctrl+leftarrow',
            ctrlRight: 'ctrl+rightarrow',
            shiftEnd: 'shift+end',
            shiftHome: 'shift+home',
            shiftDown: 'shift+downarrow',
            shiftUp: 'shift+uparrow',
            ctrlUp: 'ctrl+uparrow',
            csEnd: 'ctrl+shift+end',
            csHome: 'ctrl+shift+home',
            csDown: 'ctrl+shift+downarrow',
            csUp: 'ctrl+shift+uparrow',
            space: 'space',
            ctrlSpace: 'ctrl+space',
            shiftSpace: 'shift+space',
            csSpace: 'ctrl+shift+space',
            end: 'end',
            home: 'home',
            moveUp: 'uparrow',
            moveLeft: 'leftarrow',
            moveRight: 'rightarrow',
            del: 'delete',
            ctrlX: this.parent.isMac ? 'cmd+x' : 'ctrl+x',
            ctrlC: this.parent.isMac ? 'cmd+c' : 'ctrl+c',
            ctrlV: this.parent.isMac ? 'cmd+v' : 'ctrl+v',
            ctrlShiftN: 'ctrl+shift+n',
            shiftdel: 'shift+delete',
            ctrlD: 'ctrl+d',
            f2: 'f2',
            ctrlA: 'ctrl+a',
            enter: 'enter',
            back: 'backspace'
        };
    }

    /**
     * What this method does: builds and mounts the details Grid for the current folder or search payload.
     *
     * @param {ReadArgs|SearchArgs} args - Read or search response containing the files details to display.
     * @returns {void} void - Side effects: may scrub persisted Grid sortSettings, shows spinner,
     */
    /* istanbul ignore next */
    private render(args: ReadArgs | SearchArgs): void {
        this.clearPersistedGridSortSettings();
        showSpinner(this.parent.element);
        if (this.parent.view === 'Details') {
            removeClass([this.parent.element], CLS.MULTI_SELECT);
            const items: Object[] = getSortedData(this.parent, args.files || []);
            this.checkNameWidth();
            const columns: ColumnModel[] = this.getColumns();
            const sortSettings: SortDescriptorModel[] = this.getInitialSortSettings(columns);
            this.gridObj = this.createDetailsGrid(items, columns, sortSettings);
            this.mountDetailsGrid();
            this.wireEvents();
            this.adjustHeight();
            this.emptyArgs = args;
        }
    }

    /**
     * What this method does: Removes persisted Grid sortSettings so FileManager sort state stays authoritative.
     *
     * @returns {void} void - Side effects: may rewrite localStorage grid persistence JSON without sortSettings.
     */
    private clearPersistedGridSortSettings(): void {
        if (!this.parent.enablePersistence) {
            return;
        }
        const gridPersistenceValue: string | null =
            window.localStorage.getItem('grid' + this.parent.element.id + '_grid');
        if (!isNOU(gridPersistenceValue)) {
            const model: GridModel = JSON.parse(gridPersistenceValue as string);
            if (!isNOU(model) && Object.keys(model).length > 0 && 'sortSettings' in model) {
                delete model.sortSettings;
                window.localStorage.setItem('grid' + this.parent.element.id + '_grid', JSON.stringify(model));
            }
        }
    }

    /**
     * What this method does: Resolves the initial Grid sort descriptors from parent sortBy/sortOrder and column fields.
     *
     * @param {ColumnModel} columns - Column models used to validate that sortBy exists as a field.
     * @returns {SortDescriptorModel} Empty when mobile/invalid field/None; otherwise one descriptor.
     */
    private getInitialSortSettings(columns: ColumnModel[]): SortDescriptorModel[] {
        const isValidSortField: boolean = !isNullOrUndefined(columns) &&
            columns.findIndex((col: ColumnModel) => col.field === this.parent.sortBy) !== -1;
        if (this.parent.isMobile || !isValidSortField) {
            return [];
        }
        if (this.parent.sortOrder !== 'None') {
            return [{ direction: this.parent.sortOrder, field: this.parent.sortBy }];
        }
        return [];
    }

    /**
     * What this method does: Instantiates the details Grid with FileManager selection, sort, and bind handlers.
     *
     * @param {Object[]} items - Sorted row data for the Grid dataSource.
     * @param {ColumnModel[]} columns - Column definitions from getColumns.
     * @param {SortDescriptorModel[]} sortSettings - Initial sort descriptors from getInitialSortSettings.
     * @returns {Grid} Configured Grid instance (not yet appended).
     */
    private createDetailsGrid(
        items: Object[], columns: ColumnModel[], sortSettings: SortDescriptorModel[]): Grid {
        return new Grid({
            dataSource: items,
            allowSorting: true,
            rowSelecting: this.onSelection.bind(this, 'select'),
            rowDeselecting: this.onSelection.bind(this, 'unselect'),
            rowSelected: this.onSelected.bind(this),
            rowDeselected: this.onDeSelection.bind(this),
            allowResizing: this.parent.detailsViewSettings.columnResizing,
            selectionSettings: {
                type: this.parent.allowMultiSelection ? 'Multiple' : 'Single',
                checkboxMode: 'ResetOnRowClick'
            },
            enableRtl: this.parent.enableRtl,
            pageSettings: { pageSize: 20 },
            enableVirtualization: this.parent.enableVirtualization,
            enablePersistence: this.parent.enablePersistence,
            enableVirtualMaskRow: true,
            sortSettings: { allowUnsort: false, columns: sortSettings },
            columns: columns,
            recordDoubleClick: this.DblClickEvents.bind(this),
            beforeDataBound: this.onBeforeDataBound.bind(this),
            dataBound: this.onDataBound.bind(this),
            rowDataBound: this.onRowDataBound.bind(this),
            actionBegin: this.onActionBegin.bind(this),
            headerCellInfo: this.onHeaderCellInfo.bind(this),
            width: '100%',
            height: (this.parent.enableVirtualization) ? this.getGridHeight() : 'auto',
            beforeCopy: (copyArgs: BeforeCopyEventArgs) => { copyArgs.cancel = true; },
            load: function (this: Grid): void {
                (this as Grid & { focusModule: { destroy: () => void } }).focusModule.destroy();
            },
            locale: this.parent.locale
        });
    }

    /**
     * What this method does: Applies React portal wiring (when needed), appends the Grid, and sets virtualization load flag.
     *
     * @returns {void} void - Side effects: mutates gridObj React flags/events, appendTo host, may set isLoaded.
     */
    private mountDetailsGrid(): void {
        if ((this as any).parent.isReact) {
            (<{ isReact?: boolean }>this.gridObj).isReact = true;
            (<{ portals?: object[] }>this.gridObj).portals = [];
            this.gridObj.on('reactTemplateRender', this.reactTemplateRender, this);
        }
        this.gridObj.isStringTemplate = true;
        this.gridObj.appendTo('#' + this.parent.element.id + CLS.GRID_ID);
        if (this.parent.selectedItems.length !== 0 && this.parent.enableVirtualization && this.parent.enablePersistence) {
            this.isLoaded = true;
        }
    }

    /**
     * What this method does: Merges React portals from the grid, toolbar, and navigation pane, then triggers React template render.
     *
     * @param {object} args - Portal objects emitted by the Grid React template pipeline.
     * @returns {void} void - Side effects: updates parent portals, notifies renderReactTemplate, and calls renderReactTemplates.
     */
    private reactTemplateRender(args: Object[]): void {
        (this.parent as any)['portals'] = args;
        if ((this.parent as any).portals && this.parent.toolbarModule && this.parent.toolbarModule.toolbarObj &&
            (this.parent.toolbarModule.toolbarObj as any).portals) {
            (this.parent as any)['portals'] = (this.parent as any)['portals'].concat((this.parent.toolbarModule.toolbarObj as any).portals);
        }
        if ((this.parent as any).portals && this.parent.navigationpaneModule &&
            this.parent.navigationpaneModule.treeObj && this.parent.navigationpaneModule.treeObj.portals) {
            (this.parent as any)['portals'] = (this.parent as any)['portals'].concat(this.parent.navigationpaneModule.treeObj.portals);
        }
        this.parent.notify('renderReactTemplate', (this.parent as any)['portals']);
        (this.parent as any)['renderReactTemplates']();
    }

    /**
     * What this method does: Computes the details Grid body height from the content pane and breadcrumb bar.
     *
     * @returns {number} Available height in pixels (pane height minus breadcrumb and a 36px header allowance).
     * @private
     */
    private getGridHeight(): number {
        // Get the content pane and breadcrumb bar elements
        const pane: HTMLElement = <HTMLElement>select('#' + this.parent.element.id + CLS.CONTENT_ID, this.parent.element);
        const bar: HTMLElement = <HTMLElement>select('#' + this.parent.element.id + CLS.BREADCRUMBBAR_ID, this.parent.element);
        // The maximum height of the header is 36
        const headerMaxHeight: number = 36;
        // Calculate and return the grid height
        return (pane.offsetHeight - bar.offsetHeight - headerMaxHeight);
    }

    /**
     * What this method does: Detects whether the Name column has a configured width other than 'auto'.
     *
     * @returns {void} void - Side effects: sets this.isNameWidth true for an explicit Name width; otherwise false.
     */
    private checkNameWidth(): void {
        const initialColumn: ColumnModel[] = this.parent.detailsViewSettings.columns || [];
        this.isNameWidth = false;
        for (let i: number = 0; i < initialColumn.length; i++) {
            if (initialColumn[i as number].field === 'name') {
                const width: string | number = initialColumn[i as number].width;
                this.isNameWidth = !isNOU(width) && width !== 'auto';
                return;
            }
        }
    }

    /**
     * What this method does: Applies responsive width heuristics to the column matching fieldName.
     *
     * @param {ColumnModel} columns - Grid column models mutated in place.
     * @param {string} fieldName - Column field to adjust (typically 'name' or 'filterPath').
     * @returns {void} void - Side effects: updates columns[i].width when the field matches and name width is not fixed.
     */
    private adjustWidth(columns: ColumnModel[], fieldName: string): void {
        if (this.isNameWidth && (fieldName === 'name')) { return; }
        for (let i: number = 0; i < columns.length; i++) {
            if (columns[i as number].field === fieldName) {
                let nameWidth: string;
                if (this.parent.breadcrumbbarModule.searchObj.element.value === '' && !this.parent.isFiltered) {
                    nameWidth = (this.element.clientWidth <= 500) ? '120px' : 'auto';
                } else {
                    nameWidth = (this.element.clientWidth <= 680) ? ((fieldName === 'name') ? '120px' : '180px') : 'auto';
                }
                columns[i as number].width = nameWidth;
            }
        }
    }

    /**
     * What this method does: Builds the final details-view ColumnModel list (icon, optional checkbox, locale headers, templates).
     *
     * @returns {ColumnModel} Column definitions ready for Grid binding.
     */
    private getColumns(): ColumnModel[] {
        const enableHtmlSanitizer: boolean = this.parent.enableHtmlSanitizer;
        const columns: ColumnModel[] = this.parent.isMobile
            ? this.getMobileColumns(enableHtmlSanitizer)
            : this.getDesktopColumns(enableHtmlSanitizer);
        columns.unshift(this.createIconColumn());
        this.insertCheckboxColumn(columns);
        for (let i: number = 0, len: number = columns.length; i < len; i++) {
            columns[i as number].disableHtmlEncode = !this.parent.enableHtmlSanitizer;
        }
        if (this.parent.enableRangeSelection) {
            columns.push({ field: 'name', visible: false, customAttributes: { class: 'e-drag-text' } });
        }
        return columns;
    }

    /**
     * What this method does: Builds the single combined name/date/size column used on mobile details view.
     *
     * @param {boolean} enableHtmlSanitizer - When true, sanitizes the file name before template render.
     * @returns {ColumnModel} One-element column array for the mobile layout.
     */
    private getMobileColumns(enableHtmlSanitizer: boolean): ColumnModel[] {
        return [
            {
                field: 'name', headerText: getLocaleText(this.parent, 'Name'), width: 'auto', minWidth: 120, headerTextAlign: 'Left',
                template: initializeCSPTemplate(function(data: any): string | Function {
                    const name: string = enableHtmlSanitizer ? SanitizeHtmlHelper.sanitize(data.name) : data.name;
                    return `<div class="e-fe-text">${name}</div><div class="e-fe-date">${data._fm_modified}</div><span class="e-fe-size">${data.size}</span>`;
                }) as string | Function
            }
        ];
    }

    /**
     * What this method does: Clones detailsViewSettings columns, applies name width, locale headers, and name template sanitization.
     *
     * @param {boolean} enableHtmlSanitizer - When true, sanitizes the file name in string name templates.
     * @returns {ColumnModel} Desktop column models (without icon/checkbox layers).
     */
    private getDesktopColumns(enableHtmlSanitizer: boolean): ColumnModel[] {
        const columns: ColumnModel[] =
            extend([], this.parent.detailsViewSettings.columns || [], undefined, true) as ColumnModel[];
        this.adjustWidth(columns, 'name');
        for (let i: number = 0, len: number = columns.length; i < len; i++) {
            columns[i as number].headerText = getLocaleText(this.parent, columns[i as number].headerText || '');
            if (columns[i as number].field === 'name' && !isNOU(columns[i as number].template) &&
                !(typeof columns[i as number].template === 'function')) {
                const template: string | Function = columns[i as number].template as string | Function;
                columns[i as number].template = initializeCSPTemplate(function (data: any): string | Function {
                    const name: string = enableHtmlSanitizer ? SanitizeHtmlHelper.sanitize(data.name) : data.name;
                    return (template as any).replace(/\${name}/g, name);
                });
            }
        }
        return columns;
    }

    /**
     * What this method does: Creates the leading type/icon column shared by mobile and desktop details grids.
     *
     * @returns {ColumnModel} Icon column definition (non-resizable).
     */
    private createIconColumn(): ColumnModel {
        const iWidth: string = ((this.parent.isMobile || this.parent.isBigger) ? '70' : '56');
        return {
            field: 'type', width: iWidth, minWidth: iWidth,
            template: initializeCSPTemplate(function(data: any): string | Function  {
                return `<span class="e-fe-icon ${data._fm_iconClass}"></span>`;
            }) as string | Function, allowResizing: false, allowSorting: true, customAttributes: { class: 'e-fe-grid-icon' },
            headerTemplate: initializeCSPTemplate(function(): string | Function {
                return '<span class=\'e-fe-icon e-fe-folder\'></span>';
            }) as string | Function
        };
    }

    /**
     * What this method does: Inserts the optional checkbox column when showItemCheckBoxes is enabled.
     *
     * @param {ColumnModel} columns - Column list mutated in place (push on mobile, unshift on desktop).
     * @returns {void} void - Side effects: may insert a checkbox ColumnModel into columns.
     */
    private insertCheckboxColumn(columns: ColumnModel[]): void {
        if (!this.parent.showItemCheckBoxes) {
            return;
        }
        const cWidth: string = (this.parent.isBigger ? '36' : '26');
        const cBox: ColumnModel = {
            type: 'checkbox', width: cWidth, minWidth: cWidth, customAttributes: { class: 'e-fe-checkbox' },
            allowResizing: false, allowSorting: false
        };
        if (this.parent.isMobile) {
            columns.push(cBox);
        } else {
            columns.unshift(cBox);
        }
    }

    /**
     * What this method does: Recalculates details Grid height from the content pane, breadcrumb, and grid header.
     *
     * @returns {void} void - Side effects: sets gridObj.height and calls dataBind when layout elements exist.
     */
    private adjustHeight(): void {
        if (!this.gridObj) { return; }
        const pane: HTMLElement = <HTMLElement>select('#' + this.parent.element.id + CLS.CONTENT_ID, this.parent.element);
        const bar: HTMLElement = <HTMLElement>select('#' + this.parent.element.id + CLS.BREADCRUMBBAR_ID, this.parent.element);
        const gridHeader: HTMLElement = <HTMLElement>select('.' + CLS.GRID_HEADER, this.parent.element);
        if (isNOU(pane) || isNOU(bar) || isNOU(gridHeader)) {
            return;
        }
        const height: number = (pane.offsetHeight - bar.offsetHeight - gridHeader.offsetHeight);
        this.gridObj.height = height;
        this.gridObj.dataBind();
    }

    /**
     * What this method does: Rebuilds Grid columns (including checkbox column) and refreshes column headers.
     *
     * @returns {void} void - Side effects: assigns getColumns result, sets isColumnRefresh, refreshColumns.
     */
    private renderCheckBox(): void {
        this.gridObj.columns = this.getColumns();
        this.isColumnRefresh = true;
        this.gridObj.refreshColumns();
    }

    /**
     * What this method does: Decorates a bound details row (title, cut blur, size/date, access, fileLoad).
     *
     * @param {RowDataBoundEventArgs} args - Grid rowDataBound payload with row element and file data.
     * @returns {void} void - Side effects: mutates row DOM and triggers parent fileLoad.
     */
    private onRowDataBound(args: RowDataBoundEventArgs): void {
        const row: Element | undefined = args.row;
        const data: Object | undefined = args.data;
        if (!row || data === undefined) {
            return;
        }
        this.applyNameCellTitle(row, data);
        this.applyCutItemBlur(row, data);
        this.stripExtensionFromNameCell(row, data);
        this.formatSizeCell(row, data);
        this.formatMobileDateCell(row, data);
        const checkWrap: Element | null = row.querySelector('.' + CLS.CB_WRAP);
        if (checkWrap) {
            checkWrap.classList.add('e-small');
        }
        if (!hasEditAccess(data)) {
            row.className += ' ' + getAccessClass(data);
        }
        notifyFileLoad(this.parent, row as HTMLElement, data, 'DetailsView');
    }

    /**
     * What this method does: Sets the name cell title attribute from the row's name field.
     *
     * @param {Element} row - Bound grid row element.
     * @param {object} data - File/folder data for the row.
     * @returns {void} void - Side effects: may set title on the name cell.
     */
    private applyNameCellTitle(row: Element, data: Object): void {
        let td: Element | null = select('.e-fe-grid-name', row);
        if (!td) {
            const columns: ColumnModel[] = this.parent.detailsViewSettings.columns || [];
            for (let i: number = 0; i < columns.length; i++) {
                if (columns[i as number].field === 'name') {
                    td = row.children[this.parent.allowMultiSelection ? (i + 2) : (i + 1)] as Element;
                    break;
                }
            }
        }
        if (td) {
            td.setAttribute('title', getValue('name', data));
        }
    }

    /**
     * What this method does: Applies cut/move blur styling when the row is among selectedNodes during layout change.
     *
     * @param {Element} row - Bound grid row element.
     * @param {object} data - File/folder data for the row.
     * @returns {void} void - Side effects: may call addBlur on the row.
     */
    private applyCutItemBlur(row: Element, data: Object): void {
        if (this.parent.isLayoutChange && this.parent.isCut && this.parent.fileAction === 'move' &&
            this.parent.selectedNodes && this.parent.selectedNodes.length !== 0) {
            if (this.parent.selectedNodes.indexOf(getValue('name', data)) !== -1) {
                addBlur(row);
            }
        }
    }

    /**
     * What this method does: When extensions are hidden, strips the type suffix from the named title cell text.
     *
     * @param {Element} row - Bound grid row element.
     * @param {object} data - File/folder data for the row.
     * @returns {void} void - Side effects: may rewrite name cell innerHTML.
     */
    private stripExtensionFromNameCell(row: Element, data: Object): void {
        if (!this.parent.showFileExtension && getValue('isFile', data)) {
            const text: string = getValue('name', data);
            const textEle: Element | null = row.querySelector('[title= "' + text + '"]');
            if (textEle) {
                const name: string = getValue('name', data);
                const type: string = getValue('type', data);
                if (name.indexOf(type) !== -1) {
                    textEle.innerHTML = name.substr(0, name.length - type.length);
                }
            }
        }
    }

    /**
     * What this method does: Formats the mobile/desktop size cell content (folders empty; files as KB locale string).
     *
     * @param {Element} row - Bound grid row element.
     * @param {object} data - File/folder data for the row.
     * @returns {void} void - Side effects: may set .e-fe-size innerHTML.
     */
    private formatSizeCell(row: Element, data: Object): void {
        if (getValue('size', data) === undefined || !row.querySelector('.e-fe-size')) {
            return;
        }
        const sizeEle: Element | null = row.querySelector('.e-fe-size');
        if (!sizeEle) {
            return;
        }
        let modifiedSize: string;
        if (!getValue('isFile', data)) {
            modifiedSize = '';
        } else {
            const sizeValue: number = getValue('size', data);
            const intl: Internationalization = new Internationalization(this.parent.locale);
            let sizeFormat: string = 'n';
            const columns: ColumnModel[] = this.parent.detailsViewSettings.columns || [];
            for (let i: number = 0; i < columns.length; i++) {
                if (columns[i as number].field === 'size') {
                    sizeFormat = !isNullOrUndefined(columns[i as number].format) ?
                        (columns[i as number].format as Object).toString() : 'n';
                    break;
                }
            }
            const value: string = intl.formatNumber((sizeValue / 1024), { format: sizeFormat });
            modifiedSize = value + ' ' + getLocaleText(this.parent, 'KB');
        }
        sizeEle.innerHTML = modifiedSize;
    }

    /**
     * What this method does: On mobile, formats the .e-fe-date cell from _fm_modified using the dateModified column format.
     *
     * @param {Element} row - Bound grid row element.
     * @param {object} data - File/folder data for the row.
     * @returns {void} void - Side effects: may set .e-fe-date innerHTML.
     */
    private formatMobileDateCell(row: Element, data: Object): void {
        if (!this.parent.isMobile) {
            return;
        }
        if (getValue('_fm_modified', data) === undefined || !row.querySelector('.e-fe-date')) {
            return;
        }
        const dateEle: Element | null = row.querySelector('.e-fe-date');
        if (!dateEle) {
            return;
        }
        const intl: Internationalization = new Internationalization(this.parent.locale);
        const columns: ColumnModel[] = this.parent.detailsViewSettings.columns || [];
        let format: Object | string | undefined;
        for (let i: number = 0; i < columns.length; i++) {
            if (columns[i as number].field === 'dateModified') {
                format = columns[i as number].format as Object | string | undefined;
                break;
            }
        }
        const formattedString: string = intl.formatDate(
            new Date(getValue('_fm_modified', data)), format as Object);
        dateEle.innerHTML = formattedString;
    }

    /**
     * What this method does: Captures current selection keys before a Grid sort so rows can be re-selected after bind.
     *
     * @param {SortEventArgs} args - Grid sort actionBegin args (requestType, direction, columnName).
     * @returns {void} void - Side effects: may update parent sortOrder/sortBy, sortItem, sortSelectedNodes, notify sortByChange.
     */
    private onActionBegin(args: SortEventArgs): void {
        if (args.requestType === 'sorting') {
            this.parent.setProperties({ sortOrder: args.direction }, true);
            this.parent.setProperties({ sortBy: args.columnName }, true);
            if (this.parent.selectedItems.length !== 0) {
                this.sortItem = true;
                const rows: number[] = this.gridObj.getSelectedRowIndexes();
                let len: number = rows.length;
                this.sortSelectedNodes = [];
                while (len > 0) {
                    const data: Object = this.gridObj.getRowsObject()[rows[len - 1]].data;
                    this.sortSelectedNodes.push(getValue(this.parent.hasId ? 'id' : 'name', data));
                    len--;
                }
            }
            this.parent.notify(events.sortByChange, {});
        }
    }

    /**
     * What this method does: Marks the header checkbox wrap as e-small when present.
     *
     * @param {HeaderCellInfoEventArgs} args - Grid headerCellInfo args with header node.
     * @returns {void} void - Side effects: may add e-small on the checkbox wrap.
     */
    private onHeaderCellInfo(args: HeaderCellInfoEventArgs): void {
        const node: Element | undefined = args.node;
        if (!node) {
            return;
        }
        const checkWrap: Element | null = node.querySelector('.' + CLS.CB_WRAP);
        if (checkWrap) {
            checkWrap.classList.add('e-small');
        }
    }

    /**
     * What this method does: Re-applies FileManager client sort when the sort column lacks sortComparer or sortOrder is None.
     *
     * @param {BeforeDataBoundArgs} args - Grid beforeDataBound args (result mutated in place).
     * @returns {void} void - Side effects: shows spinner; may replace args.result with getSortedData output.
     */
    private onBeforeDataBound(args: BeforeDataBoundArgs): void {
        showSpinner(this.parent.element);
        const columns: ColumnModel[] = this.parent.detailsViewSettings.columns || [];
        const nameColumn: ColumnModel | undefined =
            columns.find((column: ColumnModel) => column.field === this.parent.sortBy);
        if (nameColumn && !('sortComparer' in nameColumn) || this.parent.sortOrder === 'None') {
            const source: Object[] = (this.parent.enableVirtualization)
                ? (args.result || [])
                : (this.gridObj.dataSource as Object[] || []);
            const items: Object[] = getSortedData(this.parent, source);
            args.result = items;
        }
    }

    /**
     * What this method does: post-bind orchestration: drag, selection restore, scroll padding, empty state, focus.
     * Inputs: none.
     * Output: void - selection, DnD object, spinner hide, empty div, sort icon, focus.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    /* istanbul ignore next */
    private onDataBound(): void {
        this.createDragObj();
        this.applyPostBindSelections();
        this.adjustContentScrollPadding();
        this.isRendered = true;
        this.parent.isLayoutChange = false;
        hideSpinner(this.parent.element);
        const emptyArgs: ReadArgs | SearchArgs | null = this.emptyArgs;
        if (emptyArgs !== null) {
            this.checkEmptyDiv(emptyArgs);
        }
        this.isInteracted = this.isLoaded ? true : this.isInteracted;
        this.isLoaded = false;
        this.clearSortIconWhenNone();
        this.applyPendingRowFocus();
    }

    /**
     * What this method does: Restores multi-source selection state after Grid dataBound (selected, paste, create, rename, upload).
     *
     * @returns {void} void - Side effects: selectRecords/addSelection and related flag resets on parent/module.
     */
    private applyPostBindSelections(): void {
        if ((this.parent.selectedItems.length !== 0 && !this.parent.enableVirtualization) || this.isLoaded) {
            this.selectRecords(this.parent.selectedItems);
        }
        if (this.isPasteOperation === true && (!isNullOrUndefined(this.gridObj.getDataRows()) && this.gridObj.getDataRows().length > 0)) {
            if (!this.isColumnRefresh) {
                this.selectRecords(this.parent.pasteNodes);
                this.isPasteOperation = false;
            } else {
                this.isColumnRefresh = false;
            }
        }
        if (this.parent.createdItem) {
            this.selectRecords([getValue(this.parent.hasId ? 'id' : 'name', this.parent.createdItem)]);
            this.parent.createdItem = null;
        }
        if (this.parent.layoutSelectedItems.length) {
            this.selectRecords(this.parent.layoutSelectedItems);
        }
        if (this.parent.renamedItem && this.parent.selectedItems.length === 0) {
            this.gridObj.clearSelection();
            this.addSelection(this.parent.renamedItem);
            this.parent.renamedItem = null;
        }
        if (this.sortItem === true) {
            this.selectRecords(this.sortSelectedNodes);
            this.sortItem = false;
        }
        if (this.isSelectionUpdate) {
            if (!this.isColumnRefresh) {
                this.selectRecords(this.currentSelectedItem);
                this.isSelectionUpdate = false;
            } else {
                this.isColumnRefresh = false;
            }
        }
        if (this.uploadOperation === true) {
            this.count++;
            this.selectRecords(this.parent.uploadItem);
            if (this.count === this.parent.uploadItem.length) {
                this.uploadOperation = false;
                this.parent.uploadItem = [];
            }
        }
    }

    /**
     * What this method does: Toggles header padding and content overflow based on whether rows fill the grid height.
     *
     * @returns {void} void - Side effects: mutates header/content styles and e-scrollShow class.
     */
    private adjustContentScrollPadding(): void {
        const gridHeight: number = typeof this.gridObj.height === 'number' ?
            this.gridObj.height : parseFloat(String(this.gridObj.height));
        if (this.gridObj.currentViewData.length * this.gridObj.getRowHeight() < gridHeight) {
            const hdTable: HTMLElement = <HTMLElement>this.gridObj.getHeaderContent();
            hdTable.style.paddingRight = '';
            hdTable.style.paddingLeft = '';
            const hdContent: HTMLElement = <HTMLElement>select('.e-headercontent', hdTable);
            hdContent.style.borderRightWidth = '0';
            const cnTable: HTMLElement | null =
                this.gridObj.getContent().querySelector('.e-content') as HTMLElement | null;
            if (cnTable) {
                cnTable.style.overflowY = '';
                cnTable.classList.add('e-scrollShow');
            }
        } else {
            const hdTable: HTMLElement = <HTMLElement>this.gridObj.getHeaderContent();
            if (!this.parent.enableRtl) {
                hdTable.style.paddingRight = '16px';
            } else {
                hdTable.style.paddingLeft = '16px';
            }
            const cnTable: Element | null = this.gridObj.getContent().querySelector('.e-content');
            if (cnTable) {
                cnTable.classList.remove('e-scrollShow');
            }
        }
    }

    /**
     * What this method does: Removes ascending/descending sort icons when parent sortOrder is None.
     *
     * @returns {void} void - Side effects: may strip sort icon classes from the grid header.
     */
    private clearSortIconWhenNone(): void {
        if (this.parent.sortOrder === 'None' && !isNOU(this.gridObj.element)) {
            const sortIconElement: HTMLElement | null =
                this.gridObj.element.querySelector('.e-ascending, .e-descending');
            if (sortIconElement && sortIconElement.classList) {
                sortIconElement.classList.remove('e-icon-ascending', 'e-ascending', 'e-icon-descending', 'e-descending');
            }
        }
    }

    /**
     * What this method does: Applies deferred keyboard focus index after bind when nextFocusIndex is set.
     *
     * @returns {void} void - Side effects: may call addFocus and clear nextFocusIndex.
     */
    private applyPendingRowFocus(): void {
        if (typeof this.nextFocusIndex === 'number') {
            if (!isNOU(this.gridObj.getRows())) {
                const rowCount: number = this.gridObj.getRows().length;
                if (rowCount > 0) {
                    this.addFocus(this.nextFocusIndex >= rowCount ? rowCount : this.nextFocusIndex);
                }
            }
            this.nextFocusIndex = null;
        }
    }

    /**
     * What this method does: Selects Grid rows whose id/name match the given node keys (extension-aware when hidden).
     *
     * @param {string} nodes - Item id or name keys to select in the current view.
     * @returns {void} void - Side effects: grid selectRows and addFocus when matches exist.
     */
    private selectRecords(nodes: string[]): void {
        const gridRecords: Object[] = this.gridObj.getCurrentViewRecords();
        const sRecords: number[] = [];
        for (let i: number = 0, len: number = gridRecords.length; i < len; i++) {
            const node: string = this.parent.hasId ? getValue('id', gridRecords[i as number]) : getName(this.parent, gridRecords[i as number]);
            if (nodes.indexOf(node) !== -1) {
                sRecords.push(i);
            }
            else if (!this.parent.showFileExtension && !this.parent.hasId && node.includes('.')){
                const Str2: string = node.split('.').slice(0, -1).join('.');
                if (nodes.indexOf(Str2) !== -1) {
                    sRecords.push(i);
                }
            }
        }
        if (sRecords.length !== 0) {
            this.gridObj.selectRows(sRecords);
            this.addFocus(this.gridObj.selectedRowIndex);
        }
    }

    /**
     * What this method does: Selects the renamed item row by id or by name+filterPath match in the current view.
     *
     * @param {object} data - Renamed file/folder data used when matching by name.
     * @returns {void} void - Side effects: may select a single grid row.
     */
    private addSelection(data: Object): void {
        const items: Object[] = this.gridObj.getCurrentViewRecords();
        let rData: Object[] = [];
        if (this.parent.hasId) {
            rData = new DataManager(items).
                executeLocal(new Query().where('id', 'equal', this.parent.renamedId, false));
        } else {
            const nData: Object[] = new DataManager(items).
                executeLocal(new Query().where('name', 'equal', getValue('name', data), false));
            if (nData.length > 0) {
                rData = new DataManager(nData).
                    executeLocal(new Query().where('filterPath', 'equal', this.parent.filterPath, false));
            }
        }
        if (rData.length > 0) {
            const index: number = items.indexOf(rData[0]);
            this.gridObj.selectRows([index]);
        }
    }

    /**
     * What this method does: Applies parent sortBy/sortOrder to the Grid or re-sorts the dataSource when sort is None/invalid.
     *
     * @returns {void} void - Side effects: sortColumn or dataSource replace; may freezeRefresh when scrolled.
     */
    private onSortColumn(): void {
        const columns: ColumnModel[] = this.gridObj.columns as ColumnModel[];
        const isValidSortField: boolean = !isNullOrUndefined(columns) &&
            columns.some((col: ColumnModel) => col.field === this.parent.sortBy);
        if (this.parent.sortOrder !== 'None' && isValidSortField) {
            this.gridObj.sortModule.sortColumn(this.parent.sortBy, this.parent.sortOrder);
        } else {
            this.gridObj.dataSource = getSortedData(this.parent, this.gridObj.dataSource as Object[]);
        }
        const content: Element | null = this.element.querySelector('.e-content');
        if (content && content.scrollTop !== 0) {
            this.gridObj.freezeRefresh();
        }
    }

    /**
     * What this method does: Handles FileManager property changes that affect the details Grid layout.
     *
     * @param {NotifyArgs} e - NotifyArgs with module name and newProp bag.
     * @returns {void} void - Side effects: DnD, height, columns, selection, read, checkbox, layout, resize.
     */
    private onPropertyChanged(e: NotifyArgs): void {
        if (e.module !== this.getModuleName() && e.module !== 'common') {
            /* istanbul ignore next */
            return;
        }
        const newProp: NotifyArgs['newProp'] = e.newProp;
        if (!newProp) {
            return;
        }
        for (const prop of Object.keys(newProp)) {
            switch (prop) {
            case 'allowDragAndDrop':
                this.createDragObj();
                break;
            case 'height':
                this.adjustHeight();
                break;
            case 'detailsViewSettings':
                if (!isNullOrUndefined(this.gridObj)) {
                    this.checkNameWidth();
                    const columns: ColumnModel[] = this.getColumns();
                    this.gridObj.columns = columns;
                    this.gridObj.allowResizing = this.parent.detailsViewSettings.columnResizing === true;
                    this.gridObj.dataBind();
                    this.gridObj.refreshColumns();
                }
                break;
            case 'selectedItems':
                this.interaction = false;
                if (this.parent.selectedItems.length !== 0) {
                    if (!this.parent.allowMultiSelection) {
                        const slItems: string[] = this.parent.selectedItems.slice(this.parent.selectedItems.length - 1);
                        this.parent.setProperties({ selectedItems: slItems }, true);
                    }
                    this.selectRecords(this.parent.selectedItems);
                    this.parent.setProperties({ selectedItems: this.parent.selectedItems }, true);
                } else if (!isNOU(this.gridObj)) {
                    this.gridObj.clearSelection();
                    this.interaction = true;
                }
                break;
            case 'showFileExtension':
                read(this.parent, events.pathChanged, this.parent.path);
                break;
            case 'showHiddenItems':
                read(this.parent, events.pathChanged, this.parent.path);
                break;
            case 'showItemCheckBoxes':
            case 'allowMultiSelection':
                if (!isNullOrUndefined(this.gridObj)) {
                    this.currentSelectedItem = this.parent.selectedItems;
                    this.gridObj.selectionSettings.type = newProp.allowMultiSelection ? 'Multiple' : 'Single';
                    this.isSelectionUpdate = true;
                    this.renderCheckBox();
                }
                break;
            case 'view':
                updateLayout(this.parent, 'Details');
                break;
            case 'width':
                this.onDetailsResize();
            }
        }
    }
    /**
     * What this method does: handles the pathChanged notification by resetting cut state, reconciling the path column,
     * clearing the persisted blur, refreshing the Grid dataSource, and computing the next focus row.
     * Inputs: args - the read response with the new folder files.
     * Output: void - mutates gridObj.dataSource, emptyArgs, and nextFocusIndex.
     *
     * @param {ReadArgs} args - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private onPathChanged(args: ReadArgs): void {
        this.parent.isCut = false;
        const pathField: ColumnModel = this.parent.detailsViewSettings.columns.find((column: ColumnModel) => column.field === 'filterPath');
        if ((this.parent.breadcrumbbarModule.searchObj.element.value.trim() === '' && this.gridObj)  ||
        (!isNullOrUndefined(pathField) && !isNullOrUndefined(pathField.hideAtMedia) && pathField.hideAtMedia !== '')) {
            this.parent.searchedItems = [];
            if (!this.parent.isFiltered) {
                this.removePathColumn(false);
            } else {
                this.updatePathColumn();
            }
        }
        removeBlur(this.parent);
        if (this.parent.view === 'Details') {
            /* istanbul ignore next */
            this.isInteracted = false;
            showSpinner(this.parent.element);
            this.parent.setProperties({ selectedItems: [] }, true);
            this.gridObj.dataSource = getSortedData(this.parent, args.files);
            if ((this.parent as any)._lastFocused && this.parent.pathId && this.parent.pathId.length) {
                const key: string = this.parent.pathId[this.parent.pathId.length - 1];
                // eslint-disable-next-line security/detect-object-injection
                const mappedId: string = (this.parent as any)._lastFocused[key];
                if (mappedId) {
                    const gridItems: Object[] = getSortedData(this.parent, args.files);
                    for (let i: number = 0; i < gridItems.length; i++) {
                        // eslint-disable-next-line security/detect-object-injection
                        if (getValue('_fm_id', gridItems[i]) === mappedId || (this.parent.hasId && getValue('id', gridItems[i]) === mappedId) || getValue('name', gridItems[i]) === mappedId) {
                            this.nextFocusIndex = i;
                            break;
                        }
                    }
                }
            }
            this.gridObj.freezeRefresh();
            if ((this as any).parent.isReact) {
                this.gridObj.on('reactTemplateRender', this.reactTemplateRender, this);
            }
            this.wireClickEvent(true);
        }
        this.emptyArgs = args;
    }

    /**
     * What this method does: ensures the optional filterPath column is appended when a search/filter is active and the column is not already present.
     * Inputs: none.
     * Output: void - may push a new ColumnModel and call refreshColumns when the path column needs to be shown on desktop.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private updatePathColumn(): void {
        const len: number = this.gridObj.columns.length;
        const columnData: ColumnModel[] = JSON.parse(JSON.stringify(this.gridObj.columns));
        if (columnData[len - 1].field && columnData[len - 1].field !== 'filterPath' && !this.parent.isMobile) {
            const pathColumn: ColumnModel = {
                field: 'filterPath', headerText: getLocaleText(this.parent, 'Path'), minWidth: 180, width: 'auto'
            };
            (<ColumnModel[]>this.gridObj.columns).push(pathColumn);
            this.adjustWidth((<Column[]>this.gridObj.columns), 'filterPath');
            this.adjustWidth((<Column[]>this.gridObj.columns), 'name');
            this.isColumnRefresh = true;
            this.gridObj.refreshColumns();
        }
    }

    /**
     * What this method does: shows or removes the empty-state placeholder when the current view contains no items.
     * Inputs: args - read or search response with files used to derive the item count.
     * Output: void - may create or remove the empty element under this.element.
     *
     * @param {ReadArgs|SearchArgs} args - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private checkEmptyDiv(args: ReadArgs | SearchArgs): void {
        const items: Object[] = getSortedData(this.parent, args.files);
        if (items.length === 0 && !isNOU(this.element.querySelector('.' + CLS.GRID_VIEW))) {
            createEmptyElement(this.parent, this.element, args);
        } else if (items.length !== 0 && this.element.querySelector('.' + CLS.EMPTY)) {
            if (this.element.querySelector('.' + CLS.GRID_VIEW).querySelector('.' + CLS.EMPTY)) {
                const emptyDiv: Element = this.element.querySelector('.' + CLS.GRID_VIEW).querySelector('.' + CLS.EMPTY);
                this.element.querySelector('.' + CLS.GRID_VIEW).removeChild(emptyDiv);
            } else {
                this.element.removeChild(this.element.querySelector('.' + CLS.EMPTY));
            }
        }
    }

    /**
     * What this method does: handles the openInit notification by opening the focused row's content when the
     * FileManager raises the notification while the details view is the active module.
     * Inputs: none.
     * Output: void - calls openContent with the Grid's selected record.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private onOpenInit(): void {
        if (this.parent.activeModule === 'detailsview') {
            const data: Object = this.gridObj.getSelectedRecords()[0];
            this.openContent(data, FileOpenAction.ContextMenu);
        }
    }

    /**
     * What this method does: handler for the Grid's recordDoubleClick event; selects the row at the click index and opens its content.
     * Inputs: args - Grid recordDoubleClick payload with rowIndex and rowData.
     * Output: void - mutates the Grid selection and delegates to openContent.
     *
     * @param {RecordDoubleClickEventArgs} args - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    public DblClickEvents(args: RecordDoubleClickEventArgs): void {
        this.gridObj.selectRows([args.rowIndex]);
        let data: Object;
        if (args.rowData) {
            data = JSON.parse(JSON.stringify(args.rowData));
            this.openContent(data, FileOpenAction.DoubleClick);
        }
    }

    /**
     * What this method does: opens a file or folder from the details Grid. Files open through the read/image dialog;
     * folders navigate via the breadcrumb or open the search folder dialog when filtering is active.
     * Inputs: data - file or folder record from the Grid (uses name, isFile, _fm_iconClass, _fm_id);
     *   action - optional FileOpenAction (DoubleClick, KeyboardEnter, ContextMenu, DragAndDrop)
     *   that is published on the fileOpen event payload so consumers can tell how the open was triggered.
     * Output: void - fires fileOpen, opens dialogs, mutates parent.path/pathId/pathNames, or navigates via openAction.
     *
     * @param {object} data - see JSDoc summary for behavior.
     * @param {FileOpenAction} action - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    public openContent(data: Object, action?: FileOpenAction): void {
        if (!hasReadAccess(data)) {
            createDeniedDialog(this.parent, data, events.permissionRead);
            return;
        }
        const eventArgs: FileOpenEventArgs = { cancel: false, fileDetails: data, module: 'DetailsView', action: action };
        this.parent.trigger('fileOpen', eventArgs, (fileOpenArgs: FileOpenEventArgs) => {
            if (!fileOpenArgs.cancel) {
                const name: string = getValue('name', data);
                if (getValue('isFile', data)) {
                    const icon: string = fileType(data);
                    if (icon === CLS.ICON_IMAGE) {
                        const imageData: BeforeImageLoadEventArgs = getImageUrl(this.parent, data);
                        createImageDialog(this.parent, name, imageData);
                    }
                } else {
                    const val: string = this.parent.breadcrumbbarModule.searchObj.element.value;
                    if (val === '' && !this.parent.isFiltered) {
                        if (this.parent.pathId && this.parent.pathId.length) {
                            (this.parent as any)._lastFocused = Object.assign((this.parent as any)._lastFocused || {}, { [this.parent.pathId[this.parent.pathId.length - 1]]: getValue('_fm_id', data) || getValue('id', data) || name });
                        }
                        const id: string = getValue('id', data);
                        this.parent.oldPath = this.parent.path;
                        const newPath: string = this.parent.path + (isNOU(id) ? name : id) + '/';
                        this.parent.setProperties({ path: newPath }, true);
                        this.parent.pathNames.push(name);
                        this.parent.pathId.push(getValue('_fm_id', data));
                        this.parent.itemData = [data];
                        openAction(this.parent);
                    } else {
                        openSearchFolder(this.parent, data);
                    }
                    this.parent.isFiltered = false;
                }
                this.element.focus();
                if (this.parent.enableVirtualization ) {
                    (this.parent.element.querySelector('#' + this.parent.element.id + CLS.IMG_DIALOG_ID) as HTMLElement).focus();
                }
            }
        });
    }

    /* istanbul ignore next */
    /**
     * What this method does: handles the layoutChange notification by re-rendering the Grid (or applying a path-change
     * refresh) when the active view switches to Details.
     * Inputs: args - read response with the files to display.
     * Output: void - may call render or onPathChanged, refresh the column sort, and notify hideLayout.
     *
     * @param {ReadArgs} args - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private onLayoutChange(args: ReadArgs): void {
        if (this.parent.view === 'Details') {
            if (this.parent.enableVirtualization) { this.parent.setProperties({ selectedItems: [] }, true); }
            if (!this.gridObj) {
                this.render(args);
            } else {
                this.isLoaded = true;
            }
            if (this.parent.isFiltered) {
                this.updatePathColumn();
                this.parent.setProperties({ selectedItems: [] }, true);
            }
            this.gridObj.dataSource = getSortedData(this.parent, args.files);
            this.parent.notify(events.hideLayout, {});
            this.gridObj.element.classList.remove(CLS.DISPLAY_NONE);
            this.isInteracted = false;
            this.gridObj.clearSelection();
            if (this.parent.breadcrumbbarModule.searchObj.element.value.trim() !== '') {
                this.onSearchFiles(args);
            }
            this.adjustHeight();
            if (this.gridObj.sortSettings.columns.length > 0 && this.gridObj.sortSettings.columns[0].field !== this.parent.sortBy) {
                if (this.parent.sortOrder !== 'None') {
                    this.gridObj.sortColumn(this.parent.sortBy, this.parent.sortOrder);
                }
            }
        }
    }

    /* istanbul ignore next */
    /**
     * What this method does: handles the search notification by resetting selection, storing search results, and
     * routing through onPathChanged so the Grid displays the filtered items.
     * Inputs: args - search (or read) response with matched files.
     * Output: void - clears selectedItems, searchedItems, layoutSelectedItems, and triggers the path-change refresh.
     *
     * @param {SearchArgs|ReadArgs} args - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private onSearchFiles(args: SearchArgs | ReadArgs): void {
        if (this.parent.view === 'Details') {
            this.parent.setProperties({ selectedItems: [] }, true);
            this.parent.notify(events.selectionChanged, {});
            if (!this.parent.isLayoutChange) {
                this.parent.layoutSelectedItems = [];
            }
            this.updatePathColumn();
            this.parent.searchedItems = args.files;
            this.onPathChanged(<ReadArgs>args);
        }
    }

    /**
     * What this method does: removes the appended filterPath column when the search has been cleared and the column
     * was not part of the original detailsViewSettings.columns.
     * Inputs: isRefresh - true when called from a column refresh cycle.
     * Output: void - pops the column, may re-sort the Grid by name, and calls refreshColumns when not in a refresh cycle.
     *
     * @param {boolean} isRefresh - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private removePathColumn(isRefresh: boolean): void {
        if (this.gridObj == null) {
            return;
        }
        const len: number = this.gridObj.columns.length;
        const columnData: ColumnModel[] = JSON.parse(JSON.stringify(this.gridObj.columns));
        const filterPathInSettings: boolean = this.parent.detailsViewSettings.columns.some(
            (col: ColumnModel) => col.field === 'filterPath'
        );
        if (columnData[len - 1].field && (columnData[len - 1].field === 'filterPath') && !filterPathInSettings) {
            /* istanbul ignore next */
            if (!isNullOrUndefined(this.gridObj.sortSettings.columns[0]) && this.gridObj.sortSettings.columns[0].field === 'filterPath') {
                if (this.parent.sortOrder !== 'None') {
                    this.gridObj.sortColumn('name', this.parent.sortOrder);
                } else {
                    this.gridObj.dataSource = getSortedData(this.parent, this.gridObj.dataSource as Object[]);
                }
                this.parent.notify(events.sortByChange, {});
            }
            this.gridObj.columns.pop();
            if (!isRefresh) {
                this.isColumnRefresh = true;
                this.gridObj.refreshColumns();
            }
        }
    }

    /**
     * What this method does: handles the finalizeEnd notification by rendering the Grid (when missing) or applying a path-change refresh.
     * Inputs: args - read response used when rendering the Grid.
     * Output: void - calls render or onPathChanged.
     *
     * @param {ReadArgs} args - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private onFinalizeEnd(args: ReadArgs): void {
        if (this.parent.view !== 'Details') { return; }
        if (!this.gridObj) {
            this.render(args);
        } else {
            this.onPathChanged(args);
        }
    }

    /**
     * What this method does: handles the createEnd notification by forwarding the read response to onPathChanged so newly created items appear.
     * Inputs: args - read response with the freshly created item.
     * Output: void - delegates to onPathChanged.
     *
     * @param {ReadArgs} args - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private onCreateEnd(args: ReadArgs): void {
        if (this.parent.view !== 'Details') { return; }
        this.onPathChanged(args);
    }

    /**
     * What this method does: handles the renameInit notification by preparing the rename payload for the single selected row.
     * Inputs: none.
     * Output: void - calls updateRenameData when one row is selected and the details view is active.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private onRenameInit(): void {
        if (this.parent.activeModule === 'detailsview' && this.parent.selectedItems.length === 1) {
            this.updateRenameData();
        }
    }

    /**
     * What this method does: handles the selectedData notification by publishing the Grid's selected records to the host FileManager.
     * Inputs: none.
     * Output: void - assigns parent.itemData from the Grid selection.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private onSelectedData(): void {
        if (this.parent.activeModule === 'detailsview') {
            this.parent.itemData = this.gridObj.getSelectedRecords();
        }
    }

    private nextFocusIndex: number | null = null;
    /**
     * What this method does: handles the deleteInit notification by capturing the selected row index (for focus restoration)
     * and dispatching the deletion through the shared Delete helper.
     * Inputs: none.
     * Output: void - sets nextFocusIndex and triggers Delete.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private onDeleteInit(): void {
        if (this.parent.activeModule === 'detailsview') {
            const selectedIndex: number = this.gridObj.selectedRowIndex;
            this.nextFocusIndex = selectedIndex >= 0 ? selectedIndex : this.nextFocusIndex;
            Delete(this.parent, this.parent.selectedItems, this.parent.path, 'delete');
        }
    }

    /* istanbul ignore next */
    /**
     * What this method does: handles the deleteEnd notification by refreshing the Grid through onPathChanged and clearing selection after a delete.
     * Inputs: args - read response used to refresh the Grid.
     * Output: void - delegates to onPathChanged and resets selection.
     *
     * @param {ReadArgs} args - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private onDeleteEnd(args: ReadArgs): void {
        if (this.parent.view !== 'Details') { return; }
        this.onPathChanged(args);
        this.parent.setProperties({ selectedItems: [] }, true);
    }

    /**
     * What this method does: handles the refreshEnd notification by removing any appended path column and refreshing the Grid dataSource.
     * Inputs: args - read response with the refreshed files.
     * Output: void - calls removePathColumn, updates gridObj.dataSource, and assigns emptyArgs.
     *
     * @param {ReadArgs} args - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private onRefreshEnd(args: ReadArgs): void {
        if (this.parent.view !== 'Details') { return; }
        this.isInteracted = false;
        this.removePathColumn(false);
        this.gridObj.dataSource = getSortedData(this.parent, args.files);
        this.emptyArgs = args;
    }

    /**
     * What this method does: handles the hideLayout notification by adding the display-none class to the Grid element when the active view is no longer Details.
     * Inputs: none.
     * Output: void - toggles CLS.DISPLAY_NONE on the Grid element.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private onHideLayout(): void {
        if (this.parent.view !== 'Details' && this.gridObj) {
            this.gridObj.element.classList.add(CLS.DISPLAY_NONE);
        }
    }

    /**
     * What this method does: handles the selectAllInit notification by selecting either the last row (single-select)
     * or the full row range (multi-select) within the current view.
     * Inputs: none.
     * Output: void - invokes Grid selection APIs and toggles interaction flags.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private onSelectAllInit(): void {
        if (this.parent.view === 'Details') {
            this.isInteracted = false;
            if (this.parent.allowMultiSelection) {
                this.gridObj.selectionModule.selectRowsByRange(0, this.gridObj.getRows().length);
            } else {
                this.gridObj.selectRow(this.gridObj.getRows().length - 1);
            }
            this.isInteracted = true;
            this.interaction = true;
        }
    }

    /**
     * What this method does: handles the clearAllInit notification by removing the current selection and re-enabling interaction.
     * Inputs: none.
     * Output: void - calls removeSelection and resets interaction.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private onClearAllInit(): void {
        if (this.parent.view === 'Details') {
            this.removeSelection();
            this.interaction = true;
        }
    }

    /* istanbul ignore next */
    /**
     * What this method does: handles the selectionChanged notification by toggling the header-check class based on whether any rows are selected.
     * Inputs: none.
     * Output: void - adds or removes CLS.HEADER_CHECK on the layout element.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private onSelectionChanged(): void {
        removeClass([this.element], CLS.HEADER_CHECK);
        if (this.parent.selectedItems.length > 0) {
            addClass([this.element], CLS.HEADER_CHECK);
        }
    }

    /**
     * What this method does: handles the layoutRefresh notification by recomputing the Grid height to match the latest container size.
     * Inputs: none.
     * Output: void - calls adjustHeight when the Details view is active.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private onLayoutRefresh(): void {
        if (this.parent.view !== 'Details') { return; }
        this.adjustHeight();
    }

    /**
     * What this method does: handles the beforeRequest notification by marking the layout as no longer rendered
     * (isRendered = false) so keyboard handlers ignore stale state.
     * Inputs: none.
     * Output: void - toggles isRendered.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private onBeforeRequest(): void {
        this.isRendered = false;
    }

    /**
     * What this method does: handles the afterRequest notification by re-enabling keyboard handling once the host request cycle completes.
     * Inputs: none.
     * Output: void - toggles isRendered back to true.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private onAfterRequest(): void {
        this.isRendered = true;
    }

    /**
     * What this method does: handles the updateSelectionData notification by publishing the Grid's current selection to the host FileManager.
     * Inputs: none.
     * Output: void - assigns parent.itemData from the Grid selection.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private onUpdateSelectionData(): void {
        if (this.parent.view !== 'Details') { return; }
        this.parent.itemData = this.gridObj.getSelectedRecords();
    }

    /**
     * What this method does: subscribes the details-view handlers to the host FileManager notifications
     * (lifecycle, layout, selection, paste, drag, etc.) by binding them to the matching events.* channels.
     * Inputs: none.
     * Output: void - registers parent.on listeners for the entire details-view notification surface.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private addEventListener(): void {
        this.parent.on(events.finalizeEnd, this.onFinalizeEnd, this);
        this.parent.on(events.destroy, this.destroy, this);
        this.parent.on(events.layoutChange, this.onLayoutChange, this);
        this.parent.on(events.pathChanged, this.onPathChanged, this);
        this.parent.on(events.createEnd, this.onCreateEnd, this);
        this.parent.on(events.dropInit, this.onDropInit, this);
        this.parent.on(events.detailsInit, this.onDetailsInit, this);
        this.parent.on(events.refreshEnd, this.onRefreshEnd, this);
        this.parent.on(events.search, this.onSearchFiles, this);
        this.parent.on(events.methodCall, this.onMethodCall, this);
        this.parent.on(events.actionFailure, this.onActionFailure, this);
        this.parent.on(events.modelChanged, this.onPropertyChanged, this);
        this.parent.on(events.deleteInit, this.onDeleteInit, this);
        this.parent.on(events.deleteEnd, this.onDeleteEnd, this);
        this.parent.on(events.selectedData, this.onSelectedData, this);
        this.parent.on(events.renameInit, this.onRenameInit, this);
        this.parent.on(events.renameEnd, this.onPathChanged, this);
        this.parent.on(events.openInit, this.onOpenInit, this);
        this.parent.on(events.sortColumn, this.onSortColumn, this);
        this.parent.on(events.openEnd, this.onPathChanged, this);
        this.parent.on(events.filterEnd, this.onPathChanged, this);
        this.parent.on(events.pasteInit, this.onPasteInit, this);
        this.parent.on(events.hideLayout, this.onHideLayout, this);
        this.parent.on(events.selectAllInit, this.onSelectAllInit, this);
        this.parent.on(events.clearAllInit, this.onClearAllInit, this);
        this.parent.on(events.pathColumn, this.onPathColumn, this);
        this.parent.on(events.selectionChanged, this.onSelectionChanged, this);
        this.parent.on(events.beforeRequest, this.onBeforeRequest, this);
        this.parent.on(events.afterRequest, this.onAfterRequest, this);
        this.parent.on(events.pasteEnd, this.onpasteEnd, this);
        this.parent.on(events.cutCopyInit, this.oncutCopyInit, this);
        this.parent.on(events.menuItemData, this.onMenuItemData, this);
        this.parent.on(events.resizeEnd, this.onDetailsResizeHandler, this);
        this.parent.on(events.splitterResize, this.onDetailsResize, this);
        this.parent.on(events.layoutRefresh, this.onLayoutRefresh, this);
        this.parent.on(events.dropPath, this.onDropPath, this);
        this.parent.on(events.updateSelectionData, this.onUpdateSelectionData, this);
    }

    /**
     * What this method does: unsubscribes every detail-view notification from the host FileManager by calling
     * parent.off with the matching handler pairs registered in addEventListener.
     * Inputs: none.
     * Output: void - unregisters all listeners for tear-down.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private removeEventListener(): void {
        this.parent.off(events.finalizeEnd, this.onFinalizeEnd);
        this.parent.off(events.destroy, this.destroy);
        this.parent.off(events.layoutChange, this.onLayoutChange);
        this.parent.off(events.pathChanged, this.onPathChanged);
        this.parent.off(events.pasteInit, this.onPasteInit);
        this.parent.off(events.createEnd, this.onCreateEnd);
        this.parent.off(events.refreshEnd, this.onRefreshEnd);
        this.parent.off(events.search, this.onSearchFiles);
        this.parent.off(events.methodCall, this.onMethodCall);
        this.parent.off(events.actionFailure, this.onActionFailure);
        this.parent.off(events.modelChanged, this.onPropertyChanged);
        this.parent.off(events.renameInit, this.onRenameInit);
        this.parent.off(events.renameEnd, this.onPathChanged);
        this.parent.off(events.filterEnd, this.onPathChanged);
        this.parent.off(events.openInit, this.onOpenInit);
        this.parent.off(events.sortColumn, this.onSortColumn);
        this.parent.off(events.openEnd, this.onPathChanged);
        this.parent.off(events.hideLayout, this.onHideLayout);
        this.parent.off(events.selectAllInit, this.onSelectAllInit);
        this.parent.off(events.clearAllInit, this.onClearAllInit);
        this.parent.off(events.deleteInit, this.onDeleteInit);
        this.parent.off(events.deleteEnd, this.onDeleteEnd);
        this.parent.off(events.pathColumn, this.onPathColumn);
        this.parent.off(events.selectionChanged, this.onSelectionChanged);
        this.parent.off(events.beforeRequest, this.onBeforeRequest);
        this.parent.off(events.afterRequest, this.onAfterRequest);
        this.parent.off(events.pasteEnd, this.onpasteEnd);
        this.parent.off(events.cutCopyInit, this.oncutCopyInit);
        this.parent.off(events.dropInit, this.onDropInit);
        this.parent.off(events.selectedData, this.onSelectedData);
        this.parent.off(events.detailsInit, this.onDetailsInit);
        this.parent.off(events.menuItemData, this.onMenuItemData);
        this.parent.off(events.resizeEnd, this.onDetailsResizeHandler);
        this.parent.off(events.splitterResize, this.onDetailsResize);
        this.parent.off(events.layoutRefresh, this.onLayoutRefresh);
        this.parent.off(events.dropPath, this.onDropPath);
        this.parent.off(events.updateSelectionData, this.onUpdateSelectionData);
    }

    /**
     * What this method does: handles the actionFailure notification by re-enabling user interaction after a failed action.
     * Inputs: none.
     * Output: void - sets interaction = true.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private onActionFailure(): void { this.interaction = true; }

    /**
     * What this method does: handles the menuItemData notification by assigning the context-menu targeted row's data to parent.itemData.
     * Inputs: args - notification payload with the target element of the menu click.
     * Output: void - mutates parent.itemData.
     *
     * @param {object} args - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private onMenuItemData(args: { [key: string]: Object; }): void {
        if (this.parent.activeModule === this.getModuleName()) {
            this.parent.itemData = [this.gridObj.getRowInfo(<Element>args.target).rowData];
        }
    }

    /**
     * What this method does: handles the pasteInit notification by publishing the items to be pasted
     * (selected rows, or the current folder when nothing is selected) to the host FileManager.
     * Inputs: none.
     * Output: void - assigns parent.itemData.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private onPasteInit(): void {
        if (this.parent.activeModule === this.getModuleName()) {
            this.parent.itemData = (this.parent.folderPath !== '') ? this.gridObj.getSelectedRecords() :
                [getPathObject(this.parent)];
        }
    }

    /**
     * What this method does: handles the detailsInit notification by publishing the selected rows (or current folder)
     * as the payload for the details dialog.
     * Inputs: none.
     * Output: void - assigns parent.itemData.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private onDetailsInit(): void {
        if (this.parent.activeModule === this.getModuleName()) {
            if (this.parent.selectedItems.length !== 0) {
                this.parent.itemData = this.gridObj.getSelectedRecords();
            } else {
                this.parent.itemData = [getValue(this.parent.pathId[this.parent.pathId.length - 1], this.parent.feParent)];
            }
        }
    }

    /**
     * What this method does: builds the visual drag helper for the details Grid by resolving the source row,
     * populating dragData/dragPath, and creating the virtual drag element.
     * Inputs: args - drag event payload with `element` (HTMLElement) and `sender` (MouseEvent & TouchEvent).
     * Output: HTMLElement - virtual drag element appended during drag, or null when no row is found under the pointer.
     *
     * @param {object} args - drag event payload containing the source element and originating mouse/touch event.
     * @param {HTMLElement} args.element - Source element for the drag operation.
     * @param {Event} args.sender - Event that initiated the drag operation.
     * @returns {HTMLElement} virtual drag element appended during drag, or null when no row is found under the pointer.
     */
    public dragHelper(args: { element: HTMLElement, sender: MouseEvent & TouchEvent }): HTMLElement {
        const dragTarget: Element = <Element>args.sender.target;
        const dragLi: Element = dragTarget.closest('tr.e-row');
        if (!dragLi) { return null; }
        let name: string;
        if (<HTMLElement>dragLi.getElementsByClassName('e-fe-text')[0]) {
            name = this.parent.hasId ? (this.gridObj.getRowInfo(dragLi).rowData as {[key: string]: Object}).id as string : (<HTMLElement>dragLi.getElementsByClassName('e-fe-text')[0]).innerText;
        }
        else if (<HTMLElement>dragLi.getElementsByClassName('e-rowcell e-templatecell')[0].nextElementSibling) {
            name = this.parent.hasId ? (this.gridObj.getRowInfo(dragLi).rowData as { [key: string]: Object }).id as string : (<HTMLElement>dragLi.getElementsByClassName('e-rowcell e-templatecell')[0].nextElementSibling).innerText;
        }
        if (dragLi && !dragLi.querySelector('.e-active')) {
            this.selectRecords([name]);
        }
        getModule(this.parent, dragLi);
        this.parent.activeElements = [];
        this.parent.dragData = [];
        this.parent.dragData = <{ [key: string]: Object; }[]>this.gridObj.getSelectedRecords();
        let dragRow: { [key: string]: Object; };
        if (this.parent.dragData.length === 0 && dragLi) {
            dragRow = this.gridObj.getRowInfo(dragLi) as { [key: string]: Object; };
        }
        if (dragRow)
        {
            this.parent.dragData.push(dragRow.rowData as { [key: string]: Object; });
        }
        this.parent.dragPath = this.parent.path;
        this.parent.activeElements = this.gridObj.getSelectedRows();
        createVirtualDragElement(this.parent);
        return this.parent.virtualDragElement;
    }

    /* istanbul ignore next */
    /**
     * What this method does: resizes the name and filterPath columns based on the current layout width and search/filter state.
     * Inputs: none.
     * Output: void - mutates header/content colgroup width styles.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private onDetailsResize(): void {
        if (this.parent.view === 'Details' && !this.parent.isMobile && !isNOU(this.gridObj)) {
            const gridHeader: HTMLElement = <HTMLElement>this.gridObj.getHeaderContent().querySelector('.e-headercontent');
            const gridHeaderColGroup: HTMLElement = gridHeader.querySelector('colgroup');
            const gridContentColGroup: HTMLElement =
                <HTMLElement>this.gridObj.getContent().querySelector('.e-content .e-table').children[0];
            const gridHeaderColNames: ColumnModel[] = this.gridObj.getColumns();
            for (let i: number = 0; i < gridHeaderColNames.length; i++) {
                if ((!this.isNameWidth && gridHeaderColNames[i as number].field === 'name') || gridHeaderColNames[i as number].field === 'filterPath') {
                    if (this.parent.breadcrumbbarModule.searchObj.element.value === '' && !this.parent.isFiltered) {
                        if (this.element.clientWidth <= 500) {
                            (gridHeaderColGroup.children[i as number]as HTMLElement).style.width = '120px';
                            (gridContentColGroup.children[i as number]as HTMLElement).style.width = '120px';
                        } else if (this.element.clientWidth > 500) {
                            (gridHeaderColGroup.children[i as number] as HTMLElement).style.width = 'auto';
                            (gridContentColGroup.children[i as number] as HTMLElement).style.width = 'auto';
                        }
                    } else {
                        if (this.element.clientWidth <= 680) {
                            if (gridHeaderColNames[i as number].field === 'name') {
                                (gridHeaderColGroup.children[i as number]as HTMLElement).style.width = '120px';
                                (gridContentColGroup.children[i as number]as HTMLElement).style.width = '120px';
                            } else {
                                (gridHeaderColGroup.children[i as number]as HTMLElement).style.width = '180px';
                                (gridContentColGroup.children[i as number]as HTMLElement).style.width = '180px';
                            }
                        } else if (this.element.clientWidth > 680) {
                            (gridHeaderColGroup.children[i as number]as HTMLElement).style.width =  'auto';
                            (gridContentColGroup.children[i as number]as HTMLElement).style.width = 'auto';
                        }
                    }
                }
            }
        }
    }

    /**
     * What this method does: handles the resizeEnd notification by combining onDetailsResize with adjustHeight so column
     * widths and overall height are recomputed after a splitter release.
     * Inputs: none.
     * Output: void - applies width and height updates to the Grid.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private onDetailsResizeHandler(): void {
        this.onDetailsResize();
        if (this.parent.view === 'Details' && !this.parent.isMobile && !isNOU(this.gridObj)) {
            this.adjustHeight();
        }
    }

    /**
     * What this method does: lazily creates or destroys the Grid Draggable instance based on parent.allowDragAndDrop.
     * Inputs: none.
     * Output: void - mutates this.dragObj.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private createDragObj(): void {
        if (this.gridObj) {
            if (this.parent.allowDragAndDrop && isNullOrUndefined(this.dragObj)) {
                this.dragObj = new Draggable(this.gridObj.element, {
                    cursorAt: this.parent.dragCursorPosition,
                    distance: 5,
                    enableTailMode: true,
                    dragArea: this.parent.element,
                    dragTarget: '.' + CLS.ROW,
                    drag: draggingHandler.bind(this, this.parent),
                    dragStart: (args: DragEventArgs) => {
                        if (this.dragObj) {
                            dragStartHandler(this.parent, args, this.dragObj);
                        }
                    },
                    dragStop: dragStopHandler.bind(this, this.parent),
                    enableAutoScroll: false,
                    helper: this.dragHelper.bind(this)
                });
            } else if (!this.parent.allowDragAndDrop && this.dragObj) {
                this.dragObj.destroy();
                this.dragObj = null;
            }
        }
    }

    /**
     * What this method does: handles the dropInit notification by resolving the target row (or current folder when
     * no row is hit) into the FileManager drop path and data.
     * Inputs: args - drag event payload with the drop target element.
     * Output: void - mutates parent.dropPath and parent.dropData.
     *
     * @param {DragEventArgs} args - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private onDropInit(args: DragEventArgs): void {
        if (this.parent.targetModule === this.getModuleName()) {
            /* istanbul ignore next */
            const cwdData: Object = getValue(this.parent.pathId[this.parent.pathId.length - 1], this.parent.feParent);
            if (!args.target.closest('tr')) {
                this.parent.dropPath = this.parent.path;
                this.parent.dropData = cwdData;
            } else {
                let info: { [key: string]: Object; } = null;
                info = <{ [key: string]: Object; }>this.gridObj.getRowInfo(args.target).rowData;
                this.parent.dropPath = info.isFile ? this.parent.path : getFullPath(this.parent, info, this.parent.path);
                this.parent.dropData = info.isFile ? cwdData : info;
            }
        }
    }

    /**
     * What this method does: handles the cutCopyInit notification by snapshotting the Grid selection as the active records/elements.
     * Inputs: none.
     * Output: void - mutates parent.activeRecords and parent.activeElements.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private oncutCopyInit(): void {
        if (this.parent.activeModule === this.getModuleName()) {
            this.parent.activeRecords = this.gridObj.getSelectedRecords();
            this.parent.activeElements = this.gridObj.getSelectedRows();
        }
    }

    /**
     * What this method does: handles the pasteEnd notification by marking the pending paste and refreshing the Grid path
     * when the destination matches the current folder.
     * Inputs: args - read response used to refresh the Grid.
     * Output: void - sets isPasteOperation and may call onPathChanged.
     *
     * @param {ReadArgs} args - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private onpasteEnd(args: ReadArgs): void {
        if (this.parent.view === 'Details') {
            this.isPasteOperation = true;
            if (this.parent.path === this.parent.destinationPath ||
                this.parent.path === getDirectoryPath(this.parent, args) || this.parent.hasId) {
                this.onPathChanged(args);
            }
        }
    }

    /**
     * What this method does: handles the dropPath notification by marking the pending paste and refreshing the Grid when the drop completes.
     * Inputs: args - read response with isFileOpenPrevent flag and files.
     * Output: void - sets isPasteOperation and may call onPathChanged.
     *
     * @param {ReadArgs} args - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private onDropPath(args: ReadArgs): void {
        if (this.parent.view === 'Details') {
            this.isPasteOperation = true;
            if (!args.isFileOpenPrevent) {
                this.onPathChanged(args);
            }
        }
    }

    /**
     * What this method does: For internal use only - Get the module name.
     *
     * @returns {string} returns modules name.
     * @private
     */
    private getModuleName(): string {
        return 'detailsview';
    }

    /**
     * What this method does: tears down the DetailsView: removes listeners, destroys the Grid, and unwires keyboard/touch handlers.
     * Inputs: none.
     * Output: void - nullifies gridObj (via destroy) and unregisters notifications.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    public destroy(): void {
        if (this.parent.isDestroyed) { return; }
        this.removeEventListener();
        if (this.gridObj) {
            if ((this as any).parent.isReact) {
                this.gridObj.off('reactTemplateRender', this.reactTemplateRender);
            }
            this.unWireEvents();
            this.gridObj.destroy();
        }
    }

    /**
     * What this method does: updates parent.isFile based on whether the supplied Grid row contains the folder icon class.
     * Inputs: item - Grid row element whose first child is checked.
     * Output: void - mutates parent.isFile.
     *
     * @param {Element} item - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private updateType(item: Element): void {
        const folder: Element = select('.' + CLS.FOLDER, item);
        this.parent.isFile = isNOU(folder) ? true : false;
    }

    /* istanbul ignore next */
    /**
     * What this method does: handles Grid row selecting/deselecting events. Fires the fileSelection event so consumers
     * can cancel, then enforces single-selection shift/ctrl shortcuts by re-selecting the matching row.
     * Inputs: action - 'select' or 'unselect'; args - Grid selecting/deselecting payload.
     * Output: void - may cancel args; calls selectRow for shift/ctrl single-select.
     *
     * @param {string} action - see JSDoc summary for behavior.
     * @param {RowSelectingEventArgs|RowDeselectingEventArgs} args - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private onSelection(action: string, args: RowSelectingEventArgs | RowDeselectingEventArgs ): void {
        const eventArgs: FileSelectionEventArgs = {
            action: action, fileDetails: args.data, isInteracted: this.interaction, cancel: false, target: args.target
        };
        this.parent.trigger('fileSelection', eventArgs);
        args.cancel = eventArgs.cancel;
        if (!this.isMultiSelect) {
            this.isMultiSelect = true;
            if (((args as RowSelectingEventArgs).isShiftPressed || (args as RowSelectingEventArgs).isCtrlPressed) && !this.parent.allowMultiSelection && (args.target && args.target.parentElement && !args.target.parentElement.classList.contains('e-checkbox-wrapper'))) {
                args.cancel = true;
                const rowIndex: number = ((args as RowSelectingEventArgs) && args.rowIndexes)
                    ? args.rowIndexes[args.rowIndexes.length - 1]
                    : args.rowIndex;
                this.gridObj.selectRow(rowIndex);
            }
            this.isMultiSelect = false;
        }
    }

    /* istanbul ignore next */
    /**
     * What this method does: handles Grid row selected events by updating parent selection state, tabindex, focus,
     * currentItemText, and the multi-select tap-to-open flow on devices.
     * Inputs: args - Grid rowSelected payload.
     * Output: void - mutates parent selection state, grid row tabindex, and focus.
     *
     * @param {RowSelectEventArgs} args - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private onSelected(args: RowSelectEventArgs): void {
        this.parent.activeModule = 'detailsview';
        if (!this.parent.isLayoutChange || this.parent.isFiltered) { this.selectedRecords(); }
        this.parent.notify(events.selectionChanged, {});
        if (this.gridObj.getSelectedRowIndexes().length === 1) {
            this.firstItemIndex = this.gridObj.selectedRowIndex;
        }
        this.gridObj.element.setAttribute('tabindex', '-1');
        this.triggerSelect('select', args);
        const item: Element = this.gridObj.getRowByIndex(this.gridObj.selectedRowIndex);
        this.updateType(item);
        if (!isNOU(item) && !isNOU(item.querySelector('.e-checkselect'))) {
            if (this.gridObj.getSelectedRowIndexes().length !== 1) {
                const lastItemIndex: number = this.gridObj.getSelectedRowIndexes()[this.gridObj.getSelectedRowIndexes().length - 2];
                const lastItem: Element = this.gridObj.getRowByIndex(lastItemIndex);
                if (!isNOU(lastItem)) {
                    lastItem.querySelector('.e-checkselect').setAttribute('tabindex', '-1');
                }
            }
            item.querySelector('.e-rowcell.e-fe-checkbox').removeAttribute('tabindex');
        }
        if (!isNOU(this.gridObj) && !isNOU(this.gridObj.element.querySelector('.e-checkselectall'))) {
            this.gridObj.element.querySelector('.e-checkselectall').setAttribute('tabindex', '-1');
        }
        const rows: number[] = this.gridObj.getSelectedRowIndexes();
        if (!this.parent.allowMultiSelection) {
            for (let i: number = 0; i < rows.length; i++) {
                if (rows[i as number] === this.gridObj.selectedRowIndex) {
                    this.gridObj.getRowByIndex(rows[i as number]).setAttribute('tabindex', '0');
                } else {
                    this.gridObj.getRowByIndex(rows[i as number]).removeAttribute('tabindex');
                }
            }
        }
        const len: number = rows.length;
        if (this.parent.enableVirtualization) {
            this.parent.currentItemText = getValue('name', args.data);
        }
        else if (len > 0) {
            const data: Object = this.gridObj.getRowsObject()[rows[len - 1]].data;
            this.parent.currentItemText = getValue('name', data);
        }
        const indexes: number[] = getValue('rowIndexes', args);
        const multiSelect: boolean = getValue('enableSelectMultiTouch', this.gridObj.selectionModule);
        if (this.parent.isDevice && isNOU(indexes) && args.target && !multiSelect && !args.target.closest('.e-headercell')) {
            this.parent.isFile = getValue('isFile', args.data);
            if (!this.parent.isFile) {
                this.openContent(args.data, FileOpenAction.DoubleClick);
            }
        }
        this.parent.visitedItem = <Element>(Array.isArray(args.row) ? args.row[args.row.length - 1] : args.row);
        if ((!this.parent.enableVirtualization) || (!args.isHeaderCheckboxClicked)) {
            this.addFocus(this.gridObj.selectedRowIndex);
        }
        if (!this.parent.isLayoutChange) {
            this.isInteracted = true;
        }
    }
    /* istanbul ignore next */
    /**
     * What this method does: handles the pathColumn notification by removing the path column when the search input
     * is empty and no filter is active.
     * Inputs: none.
     * Output: void - calls removePathColumn(false) when applicable.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private onPathColumn(): void {
        if (this.parent.view === 'Details' && !isNOU(this.gridObj)) {
            if (this.parent.breadcrumbbarModule.searchObj.element.value === '' && !this.parent.isFiltered) {
                this.removePathColumn(false);
            }
        }
    }

    /**
     * What this method does: copies the currently selected Grid record names into parent.selectedItems and re-broadcasts the property change.
     * Inputs: none.
     * Output: void - mutates parent.selectedItems.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private selectedRecords(): void {
        this.parent.setProperties({ selectedItems: [] }, true);
        const selectedRecords: Object[] = this.gridSelectNodes();
        let selectSize: number = 0;
        while (selectSize < selectedRecords.length) {
            const record: FileDetails = <FileDetails>selectedRecords[selectSize as number];
            const name: string = getItemName(this.parent, record);
            this.parent.selectedItems.push(name);
            selectSize++;
        }
        this.parent.setProperties({ selectedItems: this.parent.selectedItems }, true);
    }

    /**
     * What this method does: handles Grid row deselected events by updating tabindex, resetting interaction state,
     * clearing selection-related classes, and firing the fileSelect unselect event.
     * Inputs: args - Grid rowDeselected payload.
     * Output: void - mutates grid row tabindex and selection state.
     *
     * @param {RowDeselectEventArgs} args - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private onDeSelection(args: RowDeselectEventArgs): void {
        /* istanbul ignore next */
        if (!this.parent.allowMultiSelection && isNOU(args.data)) {
            const item: Element = this.gridObj.getRowByIndex(<number>args.rowIndex);
            if (!isNOU(item)) {
                item.removeAttribute('tabindex');
            }
        } else if (this.gridObj.getSelectedRowIndexes().length > 1) {
            const lastItemIndex: number = this.gridObj.getSelectedRowIndexes()[this.gridObj.getSelectedRowIndexes().length - 2];
            const lastItem: Element = this.gridObj.getRowByIndex(lastItemIndex);
            if (!isNOU(lastItem)) {
                lastItem.querySelector('.e-checkselect').removeAttribute('tabindex');
            }
        }
        if (this.gridObj.selectedRowIndex === -1) {
            this.gridObj.element.setAttribute('tabindex', '0');
        }
        if (!this.isInteracted) {
            this.isInteracted = true;
            return;
        }
        this.selectedRecords();
        if (this.parent.selectedItems.length === 0) {
            setValue('enableSelectMultiTouch', false, this.gridObj.selectionModule);
            removeClass([this.parent.element], CLS.MULTI_SELECT);
        }
        this.parent.notify(events.selectionChanged, {});
        this.triggerSelect('unselect', args);
        this.parent.visitedItem = null;
    }

    /**
     * What this method does: fires the fileSelect event with the action and associated file details, then resets
     * the interaction flag so future selections are reported as user-initiated.
     * Inputs: action - 'select' or 'unselect'; args - Grid row event args.
     * Output: void - emits the fileSelect notification.
     *
     * @param {string} action - see JSDoc summary for behavior.
     * @param {RowSelectEventArgs} args - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private triggerSelect(action?: string, args?: RowSelectEventArgs): void {
        const eventArgs: FileSelectEventArgs = { action: action, fileDetails: args.data, isInteracted: this.interaction };
        this.parent.trigger('fileSelect', eventArgs);
        this.interaction = true;
    }
    /**
     * What this method does: wires keyboard handlers (keyup/keydown), blur, and focusout listeners onto the Grid and the layout container.
     * Inputs: none.
     * Output: void - populates keyboardModule, keyboardDownModule, and EventHandler registrations.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private wireEvents(): void {
        this.wireClickEvent(true);
        this.keyboardModule = new KeyboardEvents(
            this.gridObj.element,
            {
                keyAction: this.keyupHandler.bind(this),
                keyConfigs: this.keyConfigs,
                eventName: 'keyup'
            }
        );
        this.keyboardDownModule = new KeyboardEvents(
            this.element,
            {
                keyAction: this.keydownHandler.bind(this),
                keyConfigs: this.keyConfigs,
                eventName: 'keydown'
            }
        );
        EventHandler.add(this.gridObj.element, 'blur', this.removeFocus, this);
        EventHandler.add(this.parent.element, 'focusout', this.onBlur, this);
    }

    /**
     * What this method does: tears down the keyboard and focus listeners registered by wireEvents, destroying the keyboard modules and removing EventHandler bindings.
     * Inputs: none.
     * Output: void - nullifies the keyboard modules.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private unWireEvents(): void {
        this.wireClickEvent(false);
        if (this.keyboardModule) {
            this.keyboardModule.destroy();
        }
        if (this.keyboardDownModule) {
            this.keyboardDownModule.destroy();
        }
        EventHandler.remove(this.gridObj.element, 'blur', this.removeFocus);
        EventHandler.remove(this.parent.element, 'focusout', this.onBlur);
    }

    /**
     * What this method does: attaches (or detaches) the Grid Touch handler for tap and tap-hold interactions that clear
     * selection or toggle multi-select on touch devices.
     * Inputs: toBind - true to install the handler, false to remove it.
     * Output: void - mutates clickObj.
     *
     * @param {boolean} toBind - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private wireClickEvent(toBind: boolean): void {
        if (toBind) {
            const ele: HTMLElement = <HTMLElement>this.gridObj.getContent();
            this.clickObj = new Touch(ele, {
                tap: (eve: TapEventArgs) => {
                    if (eve.tapCount === 1 && (<HTMLElement>eve.originalEvent.target).classList.contains('e-content')) {
                        this.onClearAllInit();
                    }
                },
                tapHold: (e: TapEventArgs) => {
                    if (this.parent.isDevice) {
                        e.originalEvent.preventDefault();
                        if (this.parent.allowMultiSelection) {
                            setValue('enableSelectMultiTouch', this.parent.allowMultiSelection, this.gridObj.selectionModule);
                            addClass([this.parent.element], CLS.MULTI_SELECT);
                        }
                        const target: Element = <Element>e.originalEvent.target;
                        if (target) {
                            const row: Element = closest(target, '.' + CLS.ROW);
                            const index: number = this.gridObj.getRows().indexOf(row);
                            this.gridObj.selectRow(index);
                        }
                    }
                }
            });
        } else {
            if (this.clickObj) {
                this.clickObj.destroy();
            }
        }
    }

    /* istanbul ignore next */
    /**
     * What this method does: clears the current Grid selection, resets the multi-select class, and notifies the host FileManager.
     * Inputs: none.
     * Output: void - clears Grid selection, resets startIndex, and notifies selectionChanged.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private removeSelection(): void {
        removeClass([this.parent.element], CLS.MULTI_SELECT);
        this.gridObj.clearSelection();
        this.parent.setProperties({ selectedItems: [] }, true);
        this.parent.notify(events.selectionChanged, {});
        if (this.gridObj.selectedRowIndex === -1) {
            this.startIndex = null;
        }
        this.isInteracted = true;
    }

    /**
     * What this method does: clears Grid focus when the Grid element loses focus.
     * Inputs: none.
     * Output: void - delegates to addFocus(null).
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private removeFocus(): void {
        this.addFocus(null);
    }

    /**
     * What this method does: handles Grid container focusout by clearing focus when focus leaves the Grid (not to another Grid element).
     * Inputs: e - keyboard event with relatedTarget.
     * Output: void - clears focus via addFocus(null) when applicable.
     *
     * @param {KeyboardEventArgs} e - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private onBlur(e: KeyboardEventArgs): void {
        if (((e as any).relatedTarget !== null && closest((e as any).relatedTarget, '.e-grid') !== (e as any).relatedTarget)) {
            return;
        }
        if (!isNOU(this.gridObj.element)) {
            const thElements: NodeListOf<HTMLElement> = this.gridObj.element.querySelectorAll('th');
            for (let i: number = 0; i < thElements.length; i++) {
                if (thElements[i as number].classList.contains('e-focus')) {
                    this.addFocus(null);
                }
            }
        }
    }

    /**
     * What this method does: returns the row index of the currently focused element, whether the focus is on a row cell (parent row) or directly on a row.
     * Inputs: none.
     * Output: number - focused row index (0-based) or null when no element is focused.
     *
     * @returns {number} see JSDoc summary for behavior.
     */
    private getFocusedItemIndex(): number {
        const focusedItem: Element = this.getFocusedItem();
        if (isNOU(focusedItem)) { return null; }
        if (focusedItem.classList.contains('e-rowcell')) {
            return this.getRowIndexFromParent(focusedItem);
        }
        return parseInt(focusedItem.getAttribute('aria-rowindex'), 10) - 1;
    }

    /**
     * What this method does: returns the parent-row index of a focused cell element, or null when the element does not live inside an e-row.
     * Inputs: focusedItem - focused DOM element whose row index is requested.
     * Output: number - 0-based row index, or null if the parent row is missing.
     *
     * @param {Element} focusedItem - see JSDoc summary for behavior.
     * @returns {number} see JSDoc summary for behavior.
     */
    private getRowIndexFromParent(focusedItem: Element): number {
        const parentRow: HTMLElement = focusedItem.parentElement as HTMLElement;
        if (parentRow && parentRow.classList.contains('e-row')) {
            return parseInt(parentRow.getAttribute('aria-rowindex'), 10) - 1;
        }
        return null;
    }

    /* istanbul ignore next */
    /**
     * What this method does: handles the keydown event by preventing default browser behavior for all FileManager-shortcut keys
     * (preventDefault is required to stop form submission and scroll on supported keys).
     * Inputs: e - keyboard event args from the KeyboardEvents module.
     * Output: void - calls e.preventDefault() for the matching actions.
     *
     * @param {KeyboardEventArgs} e - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private keydownHandler(e: KeyboardEventArgs): void {
        if (!this.isRendered) { return; }
        switch (e.action) {
        case 'end':
        case 'home':
        case 'space':
        case 'ctrlSpace':
        case 'shiftSpace':
        case 'csSpace':
        case 'ctrlA':
        case 'enter':
        case 'altEnter':
        case 'ctrlEnd':
        case 'shiftEnd':
        case 'csEnd':
        case 'ctrlHome':
        case 'shiftHome':
        case 'csHome':
        case 'ctrlDown':
        case 'shiftDown':
        case 'csDown':
        case 'ctrlLeft':
        case 'shiftLeft':
        case 'csLeft':
        case 'tab':
        case 'shiftTab':
        case 'esc':
        case 'del':
        case 'shiftdel':
        case 'ctrlC':
        case 'ctrlV':
        case 'ctrlX':
        case 'f2':
        case 'moveDown':
        case 'moveUp':
        case 'moveLeft':
        case 'moveRight':
        case 'ctrlD':
            e.preventDefault();
            break;
        default:
            break;
        }
    }

    /**
     * Keyboard event dispatcher for the details view.
     *
     * Runs after a key is released while focus is inside the Grid. Resolves
     * the current keyboard context (rows, focused index, selected indexes)
     * once, then routes to a single-purpose handler per `e.action`. Each
     * extracted action handler is responsible for one keyboard interaction
     * (open, sort-toggle, delete, copy, paste, rename, navigation,
     * selection, etc.). Behavior — including selection, sorting,
     * virtualization, keyboard navigation, and accessibility — is preserved
     * exactly by delegating to the same private helpers used previously.
     *
     * Side effects: may mutate `parent.selectedItems`, invoke Grid selection
     * APIs, open dialogs, dispatch notifications, and scroll the Grid
     * content. Ignored when the view has not finished rendering
     * (`!isRendered`).
     *
     * @param {KeyboardEventArgs} e - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private keyupHandler(e: KeyboardEventArgs): void {
        if (!this.isRendered) { return; }
        e.preventDefault();
        const ctx: KeyContext = this.resolveKeyContext();
        switch (e.action) {
        case 'altEnter':
            this.handleAltEnter();
            break;
        case 'esc':
            this.handleEscape();
            break;
        case 'del':
        case 'shiftdel':
            this.handleDeleteKey();
            break;
        case 'enter':
            this.handleEnterKey(e);
            break;
        case 'ctrlC':
            this.handleCopy();
            break;
        case 'ctrlV':
            this.handlePaste();
            break;
        case 'ctrlX':
            this.handleCut();
            break;
        case 'ctrlD':
            this.doDownload();
            break;
        case 'f2':
            this.performRename();
            break;
        case 'ctrlA':
            this.handleSelectAll(ctx);
            break;
        case 'ctrlHome':
        case 'tab':
        case 'shiftTab':
            this.handleCtrlHomeOrTab(e);
            break;
        case 'ctrlEnd':
            this.handleCtrlEnd(ctx);
            break;
        case 'shiftHome':
        case 'shiftEnd':
        case 'csHome':
        case 'csEnd':
            this.handleHomeEndRange(e, ctx);
            break;
        case 'space':
        case 'csSpace':
        case 'shiftSpace':
        case 'ctrlSpace':
            this.spaceSelection(ctx.selRowIndexes, ctx.focIndex, ctx.selIndex, e);
            break;
        case 'csUp':
        case 'csDown':
        case 'shiftUp':
        case 'shiftDown':
            this.shiftMoveMethod(ctx.gridItems, ctx.selIndex, ctx.focIndex, ctx.selRowIndexes, e);
            break;
        case 'ctrlUp':
        case 'ctrlDown':
            this.handleCtrlArrow(ctx, e);
            break;
        case 'home':
            this.handleHome(ctx.gridItems);
            break;
        case 'moveUp':
        case 'moveDown':
            this.moveFunction(ctx.gridItems, e, ctx.selIndex);
            break;
        case 'moveLeft':
        case 'moveRight':
            this.moveColumn(e);
            break;
        case 'end':
            this.handleEnd(ctx.gridItems);
            break;
        case 'back':
            this.parent.traverseBackward();
            break;
        }
    }

    /**
     * What this method does: Resolves the current Grid context used by keyboard action handlers.
     * Centralizes the snapshot that was previously duplicated at the top of
     * `keyupHandler`, so each handler receives a typed, read-only view of
     * the rows, indexes, and focused item.
     *
     * @returns {KeyContext} A `KeyContext` for this keyboard event.
     */
    private resolveKeyContext(): KeyContext {
        const gridItems: object[] = getSortedData(this.parent, this.gridObj.dataSource as Object[]);
        return {
            gridItems: gridItems,
            gridLength: gridItems.length,
            focIndex: this.getFocusedItemIndex(),
            selIndex: this.gridObj.selectedRowIndex,
            selRowIndexes: this.gridObj.getSelectedRowIndexes()
        };
    }

    /**
     * What this method does: Opens the file-details dialog for the currently selected items.
     * Fires the `detailsInit` notification so listeners can react, then
     * requests the details payload for the current selection.
     *
     * @returns {void} void
     */
    private handleAltEnter(): void {
        this.parent.notify(events.detailsInit, {});
        GetDetails(this.parent, this.parent.selectedItems, this.parent.path, 'details');
    }

    /**
     * What this method does: Clears the active (cut/copy/paste) state of the FileManager when the.
     * user presses Escape. Delegates to the shared `removeActive` helper.
     *
     * @returns {void} void
     */
    private handleEscape(): void {
        removeActive(this.parent);
    }

    /**
     * What this method does: Deletes the currently selected files. Triggered by both `del` and.
     * `shiftdel` keys.
     *
     * @returns {void} void
     */
    private handleDeleteKey(): void {
        this.performDelete();
    }

    /**
     * What this method does: Handles the Enter key. When no row is selected and the Grid allows.
     * sorting, Enter toggles the sort direction of the header the user is
     * currently on. Otherwise it opens the focused row's content via the
     * shared `openContent` flow.
     *
     * @param {KeyboardEventArgs} e - Original keyboard event args; used to read `e.target` for
     * @returns {void} void
     */
    private handleEnterKey(e: KeyboardEventArgs): void {
        if (this.gridObj.selectedRowIndex === -1 && this.gridObj.allowSorting === true) {
            this.toggleSortOnHeader(e);
            return;
        }
        const rowData: object = this.gridObj.getRowsObject()[this.gridObj.selectedRowIndex].data;
        if (rowData) {
            const data: object = JSON.parse(JSON.stringify(rowData));
            this.openContent(data, FileOpenAction.KeyboardEnter);
        }
    }

    /**
     * What this method does: Toggles the sort direction of the column header currently under focus.
     * Mirrors the sort behavior previously embedded in the `enter` case of
     * `keyupHandler`. Detects the active column from the focused header cell
     * and moves focus to the next sibling header so keyboard navigation
     * remains usable.
     *
     * @param {KeyboardEventArgs} e - Keyboard event whose `target` is the focused header cell.
     * @returns {void} void
     */
    private toggleSortOnHeader(e: KeyboardEventArgs): void {
        const target: HTMLElement = e.target as HTMLElement;
        if (target.classList.contains('e-fe-grid-icon')) {
            return;
        }
        const headerDiv: HTMLElement = target.querySelector('.e-headercelldiv') as HTMLElement;
        if (!headerDiv) {
            return;
        }
        const mappingUid: string = headerDiv.getAttribute('data-mappinguid') as string;
        const direction: SortOrder = !target.getElementsByClassName('e-ascending').length ? 'Ascending' : 'Descending';
        const currentField: string = this.gridObj.getColumnByUid(mappingUid).field;
        this.gridObj.sortColumn(currentField, direction);
        const focusedItem: Element = this.getFocusedItem();
        if (!isNOU(focusedItem.nextSibling)) {
            (focusedItem.nextSibling as HTMLElement).setAttribute('tabindex', '0');
        }
    }

    /**
     * What this method does: Copies the current selection to the FileManager clipboard.
     *
     * @returns {void} void
     */
    private handleCopy(): void {
        copyFiles(this.parent);
    }

    /**
     * What this method does: Pastes the previously copied/cut items. Resets the folder path so the.
     * paste lands in the currently navigated directory.
     *
     * @returns {void} void
     */
    private handlePaste(): void {
        this.parent.folderPath = '';
        pasteHandler(this.parent);
    }

    /**
     * What this method does: Cuts the current selection.
     *
     * @returns {void} void
     */
    private handleCut(): void {
        cutFiles(this.parent);
    }

    /**
     * What this method does: Implements `ctrlA` (select all rows). Preserves the current scroll.
     * position and refocuses the row that was selected before the
     * select-all, so keyboard navigation remains anchored.
     *
     * @param {KeyContext} ctx - Current keyboard context; `ctx.gridItems.length` drives
     * @returns {void} void
     */
    private handleSelectAll(ctx: KeyContext): void {
        if (isNOU(ctx.gridItems[0]) || !this.parent.allowMultiSelection) {
            return;
        }
        const cnTable: HTMLElement = <HTMLElement>this.gridObj.getContent().querySelector('.e-content');
        const crtSrlPos: number = cnTable.scrollTop;
        const crtFocusIndex: number = this.gridObj.selectedRowIndex;
        this.gridObj.selectionModule.selectRowsByRange(0, ctx.gridItems.length - 1);
        cnTable.scrollTop = crtSrlPos;
        if (crtFocusIndex !== -1) {
            this.addFocus(crtFocusIndex);
        }
    }

    /**
     * What this method does: Handles `ctrlHome`, `tab`, and `shiftTab` keys. The three actions share.
     * this case because they all relate to "first row / header focus":
     * `ctrlHome` selects the first row in single-selection mode, `tab`
     * moves focus into the header, and `shiftTab` performs the reverse
     * navigation. Multi-selection `ctrlHome` falls through to header focus.
     *
     * @param {KeyboardEventArgs} e - Keyboard event args.
     * @returns {void} void
     */
    private handleCtrlHomeOrTab(e: KeyboardEventArgs): void {
        if (!this.parent.allowMultiSelection && e.action === 'ctrlHome') {
            this.gridObj.selectRow(0);
            return;
        }
        if (e.action === 'shiftTab') {
            this.handleReverseTabNavigation(e);
            return;
        }
        if (e.action === 'tab') {
            this.isTabKeypressed = true;
            this.addHeaderFocus(e);
            this.isTabKeypressed = false;
            return;
        }
        this.addHeaderFocus(e);
    }

    /**
     * What this method does: Implements `ctrlEnd`. Selects the last row (single-selection) or moves.
     * focus to the last row (multi-selection).
     *
     * @param {KeyContext} ctx - Current keyboard context.
     * @returns {void} void
     */
    private handleCtrlEnd(ctx: KeyContext): void {
        if (isNOU(ctx.gridItems[0])) {
            return;
        }
        if (!this.parent.allowMultiSelection) {
            this.gridObj.selectRow(ctx.gridLength - 1);
        } else {
            this.addFocus(ctx.gridLength - 1);
        }
    }

    /**
     * What this method does: Handles the four range-selection "home"/"end" keys:.
     * `shiftHome`, `shiftEnd`, `csHome`, `csEnd`. Each selects either the
     * first or the last row depending on the action; multi-selection
     * additionally routes through `checkRowsKey` when there is already an
     * active selection to extend from.
     *
     * @param {KeyboardEventArgs} e - Keyboard event args.
     * @param {KeyContext} ctx - Current keyboard context.
     * @returns {void} void
     */
    private handleHomeEndRange(e: KeyboardEventArgs, ctx: KeyContext): void {
        if (!this.parent.allowMultiSelection) {
            this.gridObj.selectRow(this.isHomeAction(e.action) ? 0 : ctx.gridItems.length - 1);
            return;
        }
        if (isNOU(ctx.gridItems[0])) {
            return;
        }
        if (!isNOU(ctx.selIndex) && ctx.selIndex !== -1) {
            this.checkRowsKey(ctx.gridItems, ctx.selIndex, null, e);
            return;
        }
        if (this.isHomeAction(e.action)) {
            this.gridObj.selectRow(0);
        } else {
            this.gridObj.selectionModule.selectRowsByRange(0, ctx.gridItems.length - 1);
        }
    }

    /**
     * What this method does: Predicate used by {@link handleHomeEndRange} to distinguish.
     * "home-direction" actions (`shiftHome`, `csHome`) from
     * "end-direction" actions (`shiftEnd`, `csEnd`).
     *
     * @param {string} action - The `KeyboardEventArgs.action` value.
     * @returns {boolean} `true` when the action targets the first row.
     */
    private isHomeAction(action: string): boolean {
        return action === 'shiftHome' || action === 'csHome';
    }

    /**
     * What this method does: Routes `ctrlUp` / `ctrlDown` to either single- or multi-selection.
     * arrow movement depending on `parent.allowMultiSelection`.
     *
     * @param {KeyContext} ctx - Current keyboard context.
     * @param {KeyboardEventArgs} e - Keyboard event args.
     * @returns {void} void
     */
    private handleCtrlArrow(ctx: KeyContext, e: KeyboardEventArgs): void {
        if (!this.parent.allowMultiSelection) {
            this.moveFunction(ctx.gridItems, e, ctx.selIndex);
        } else {
            this.ctrlMoveFunction(ctx.gridItems, e, ctx.selIndex);
        }
    }

    /**
     * What this method does: Handles the `home` key by selecting the first row in the current.
     * sorted/filtered view.
     *
     * @param {object} gridItems - Currently visible rows.
     * @returns {void} void
     */
    private handleHome(gridItems: object[]): void {
        this.selectRowByKey(gridItems, 0);
    }

    /**
     * What this method does: Handles the `end` key by selecting the last row in the current.
     * sorted/filtered view.
     *
     * @param {object} gridItems - Currently visible rows.
     * @returns {void} void
     */
    private handleEnd(gridItems: object[]): void {
        this.selectRowByKey(gridItems, gridItems.length - 1);
    }

    /**
     * What this method does: Selects a row at `index` and updates `parent.selectedItems` to match.
     * Centralizes the `home` / `end` selection idiom that was previously
     * duplicated across two switch cases.
     *
     * @param {object} gridItems - Currently visible rows.
     * @param {number} index - Row index to select.
     * @returns {void} void
     */
    private selectRowByKey(gridItems: object[], index: number): void {
        const row: object = gridItems.slice(index, index + 1).pop();
        const item: string[] = [getValue(this.parent.hasId ? 'id' : 'name', row)];
        this.parent.setProperties({ selectedItems: item }, true);
        this.selectRecords(item);
    }

    /**
     * What this method does: returns the currently selected Grid records.
     * Inputs: none.
     * Output: Object[] - array of selected Grid record objects.
     *
     * @returns {object} see JSDoc summary for behavior.
     */
    public gridSelectNodes(): Object[] {
        return this.gridObj.getSelectedRecords();
    }

    /**
     * What this method does: triggers the FileManager download for the current selection after validating download access.
     * Inputs: none.
     * Output: void - calls Download (or createDeniedDialog on access failure).
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private doDownload(): void {
        if (this.parent.selectedItems.length !== 0) {
            this.parent.itemData = this.gridObj.getSelectedRecords();
            const items: Object[] = this.parent.itemData;
            for (let i: number = 0; i < items.length; i++) {
                if (!hasDownloadAccess(items[i as number])) {
                    createDeniedDialog(this.parent, items[i as number], events.permissionDownload);
                    return;
                }
            }
            Download(this.parent, this.parent.path, this.parent.selectedItems);
        }
    }

    /**
     * What this method does: opens the Delete confirmation dialog after validating edit access for each selected item.
     * Inputs: none.
     * Output: void - calls createDialog('Delete') (or createDeniedDialog on failure).
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private performDelete(): void {
        if (this.parent.selectedItems && this.parent.selectedItems.length > 0) {
            this.parent.itemData = this.gridObj.getSelectedRecords();
            const items: Object[] = this.parent.itemData;
            for (let i: number = 0; i < items.length; i++) {
                if (!hasEditAccess(items[i as number])) {
                    createDeniedDialog(this.parent, items[i as number], events.permissionEdit);
                    return;
                }
            }
            createDialog(this.parent, 'Delete');
        }
    }

    /**
     * What this method does: prepares the rename payload for the single selected row and triggers the shared doRename flow.
     * Inputs: none.
     * Output: void - early-returns when there is not exactly one selected item.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private performRename(): void {
        if (this.parent.selectedItems.length === 1) {
            this.updateRenameData();
            doRename(this.parent);
        }
    }

    /**
     * What this method does: copies the first selected row's data into the FileManager's renamingData slot via updateRenamingData.
     * Inputs: none.
     * Output: void - mutates parent.renamingData.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private updateRenameData(): void {
        const data: Object = this.gridSelectNodes()[0];
        updateRenamingData(this.parent, data);
    }

    /**
     * What this method does: dispatches shift/ctrl-shift arrow key actions.
     * Inputs: gridItems - visible rows; selIndex - current selected row index; focIndex - focused row index; selRowIndeces - selected indexes; e - keyboard event args.
     * Output: void - calls moveFunction, ctrlMoveFunction, shiftSelectFocusItem, or shiftSelectedItem.
     *
     * @param {object} gridItems - see JSDoc summary for behavior.
     * @param {number} selIndex - see JSDoc summary for behavior.
     * @param {number} focIndex - see JSDoc summary for behavior.
     * @param {number} selRowIndeces - see JSDoc summary for behavior.
     * @param {KeyboardEventArgs} e - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private shiftMoveMethod(gridItems: object[], selIndex: number, focIndex: number, selRowIndeces: number[], e: KeyboardEventArgs): void {
        if (!this.parent.allowMultiSelection) {
            this.moveFunction(gridItems, e, selIndex);
        } else {
            if (selIndex === -1 && (e.action === 'csUp' || e.action === 'csDown')) {
                this.ctrlMoveFunction(gridItems, e, selIndex);
            } else if (selIndex !== -1 && focIndex !== selIndex &&
                !((e.action === 'csUp' || e.action === 'csDown') && this.isSelected(selRowIndeces, focIndex))) {
                this.shiftSelectFocusItem(selIndex, focIndex, selRowIndeces, e);
            } else {
                this.shiftSelectedItem(selIndex, selRowIndeces, gridItems, e);
            }
        }
    }

    /**
     * What this method does: handles up/down arrow navigation by selecting the next row.
     * Inputs: selectedItems - visible rows; e - keyboard event args; rowIndex - currently selected row index.
     * Output: void - calls gridObj.selectRow for the next row, clamping at the start/end of the view.
     *
     * @param {object} selectedItems - see JSDoc summary for behavior.
     * @param {KeyboardEventArgs} e - see JSDoc summary for behavior.
     * @param {number} rowIndex - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private moveFunction(selectedItems: object[], e: KeyboardEventArgs, rowIndex: number): void {
        if (!isNOU(this.getFocusedItem()) && this.parent.allowMultiSelection) {
            if (e.action === 'moveDown') {
                this.gridObj.selectRow(this.getFocusedItemIndex() + 1);
            } else {
                this.gridObj.selectRow(this.getFocusedItemIndex() - 1);
            }
        } else if (!isNOU(rowIndex) && rowIndex !== -1) {
            if (e.action === 'moveDown' || e.action === 'ctrlDown' || e.action === 'shiftDown' || e.action === 'csDown') {
                this.gridObj.selectRow(rowIndex + ((rowIndex !== selectedItems.length - 1) ? 1 : 0));
            } else {
                this.gridObj.selectRow(rowIndex - ((rowIndex !== 0) ? 1 : 0));
            }
        } else {
            if (!isNOU(selectedItems[0])) {
                this.gridObj.selectRow(0);
            }
        }
    }

    /**
     * What this method does: handles the Space key family (space, shiftSpace, ctrlSpace, csSpace).
     * Inputs: selRowIndeces - selected row indexes; focIndex - focused row index; selIndex - current selected row index; e - keyboard event args.
     * Output: void - mutates Grid selection through selectRows, selectRowsByRange, or addFocus.
     *
     * @param {number} selRowIndeces - see JSDoc summary for behavior.
     * @param {number} focIndex - see JSDoc summary for behavior.
     * @param {number} selIndex - see JSDoc summary for behavior.
     * @param {KeyboardEventArgs} e - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private spaceSelection(selRowIndeces: number[], focIndex: number, selIndex: number, e: KeyboardEventArgs): void {
        if (!this.isSelected(selRowIndeces, focIndex) && selIndex !== -1 && (e.action === 'shiftSpace' || e.action === 'csSpace')) {
            if (focIndex < selIndex) {
                this.gridObj.selectionModule.selectRowsByRange(focIndex, selIndex);
            } else {
                this.gridObj.selectionModule.selectRowsByRange(selIndex, focIndex);
            }
        } else if (!isNOU(this.getFocusedItem()) && focIndex !== selIndex) {
            selRowIndeces.push(this.getFocusedItemIndex());
            this.gridObj.selectRows(selRowIndeces);
        } else if (selIndex !== -1 && e.action === 'ctrlSpace' && this.parent.allowMultiSelection) {
            const lItem: number = selIndex;
            selRowIndeces.pop();
            this.gridObj.selectRows(selRowIndeces);
            this.addFocus(lItem);
        } else if (e.action === 'space' && this.isSelected(selRowIndeces, focIndex)) {
            const indexToRemove: number = selRowIndeces.indexOf(focIndex);
            if (indexToRemove > -1) {
                selRowIndeces.splice(indexToRemove, 1);
                this.gridObj.selectRows(selRowIndeces);
                this.addFocus(focIndex);
            }
        } else if (e.action === 'shiftSpace') {
            this.gridObj.selectRow(selIndex);
        }
    }

    /**
     * What this method does: handles multi-selection arrow navigation (ctrlDown / ctrlUp).
     * Inputs: items - visible rows; e - keyboard event args; rowIndex - currently selected row index.
     * Output: void - calls addFocus for the next row.
     *
     * @param {object} items - see JSDoc summary for behavior.
     * @param {KeyboardEventArgs} e - see JSDoc summary for behavior.
     * @param {number} rowIndex - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private ctrlMoveFunction(items: object[], e: KeyboardEventArgs, rowIndex: number): void {
        let nextItem: number;
        if (!isNOU(this.getFocusedItem())) {
            const nextIndex: number = this.getFocusedItemIndex();
            nextItem = (e.action === 'ctrlDown' || e.action === 'csDown') ?
                nextIndex + ((nextIndex < items.length - 1) ? 1 : 0) : nextIndex - ((nextIndex < 1) ? 0 : 1);
        } else if (!isNOU(rowIndex) && rowIndex !== -1) {
            nextItem = (e.action === 'ctrlDown' || e.action === 'csDown') ?
                rowIndex + ((rowIndex < items.length) ? 1 : 0) : rowIndex - ((rowIndex < 1) ? 0 : 1);
        } else {
            if (!isNOU(items[0])) {
                nextItem = 0;
            }
        }
        this.addFocus(nextItem);
    }

    /**
     * What this method does: handles left/right arrow navigation between header cells or row cells.
     * Inputs: e - keyboard event args (action moveLeft or moveRight).
     * Output: void - mutates DOM tabindex, focus, and CSS classes on header/row/cell elements.
     *
     * @param {KeyboardEventArgs} e - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private moveColumn(e: KeyboardEventArgs): void {
        const focusedItem: Element = this.getFocusedItem();
        if (isNOU(focusedItem)) { return; }
        const isHeaderFocused: boolean = focusedItem.classList.contains('e-headercell');
        const isRowFocused: boolean = focusedItem.classList.contains('e-row');
        const isCellFocused: boolean = focusedItem.classList.contains('e-rowcell');
        if (!isHeaderFocused && !isRowFocused && !isCellFocused) { return; }
        if (isHeaderFocused) {
            const headers: HTMLElement[] = Array.from(this.element.querySelectorAll('th.e-headercell:not(.e-fe-checkbox)')) as HTMLElement[];
            const currentIndex: number = headers.indexOf(focusedItem as HTMLElement);
            if (currentIndex === -1) { return; }
            const nextIndex: number = this.getNextColumnIndex(currentIndex, headers.length, e.action === 'moveRight');
            // eslint-disable-next-line security/detect-object-injection
            const headerElement: HTMLElement = headers[nextIndex];
            focusedItem.setAttribute('tabindex', '-1');
            removeClass([focusedItem], [CLS.FOCUS, CLS.FOCUSED]);
            headerElement.setAttribute('tabindex', '0');
            headerElement.focus();
            addClass([headerElement], [CLS.FOCUS, CLS.FOCUSED]);
        } else if (isRowFocused || isCellFocused) {
            const row: HTMLElement = (isRowFocused ? focusedItem : focusedItem.parentElement) as HTMLElement;
            if (!isRowFocused && (!row || !row.classList.contains('e-row'))) { return; }
            const cells: HTMLElement[] = Array.from(row.querySelectorAll('.e-rowcell')) as HTMLElement[];
            if (cells.length === 0) { return; }
            const currentCellIndex: number = this.currentColumnIndex || 0;
            const nextColumnIndex: number = this.getNextColumnIndex(currentCellIndex, cells.length, e.action === 'moveRight');
            this.currentColumnIndex = nextColumnIndex;
            if (isRowFocused) {
                removeClass([row], [CLS.FOCUS, CLS.FOCUSED]);
                row.setAttribute('tabindex', '-1');
            } else {
                removeClass([focusedItem], [CLS.FOCUS, CLS.FOCUSED]);
                (focusedItem as HTMLElement).setAttribute('tabindex', '-1');
            }
            this.clearCellFocus(cells);
            // eslint-disable-next-line security/detect-object-injection
            const nextCell: HTMLElement = cells[nextColumnIndex];
            nextCell.setAttribute('tabindex', '0');
            addClass([nextCell], [CLS.FOCUS, CLS.FOCUSED]);
            nextCell.focus();
        }
    }

    /**
     * What this method does: removes focus styling and tabindex from each provided cell element.
     * Inputs: cells - array of cell elements to clear.
     * Output: void - mutates DOM attributes and classes.
     *
     * @param {HTMLElement} cells - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private clearCellFocus(cells: HTMLElement[]): void {
        for (let i: number = 0; i < cells.length; i++) {
            cells[i as number].setAttribute('tabindex', '-1');
            removeClass([cells[i as number]], [CLS.FOCUS, CLS.FOCUSED]);
        }
    }

    /**
     * What this method does: returns the next column index when moving left or right, clamped to the valid [0, maxLength - 1] range.
     * Inputs: currentIndex - current index; maxLength - column count; isRight - true to increment, false to decrement.
     * Output: number - clamped next index.
     *
     * @param {number} currentIndex - see JSDoc summary for behavior.
     * @param {number} maxLength - see JSDoc summary for behavior.
     * @param {boolean} isRight - see JSDoc summary for behavior.
     * @returns {number} see JSDoc summary for behavior.
     */
    private getNextColumnIndex(currentIndex : number, maxLength: number, isRight: boolean): number {
        if (isRight) {
            return Math.min(currentIndex  + 1, maxLength - 1);
        }
        return Math.max(currentIndex  - 1, 0);
    }

    /**
     * Extends the multi-selection range when the user presses shift/cs Home/End combinations.
     *
     * @param {object[]} items - visible rows.
     * @param {number} indexValue - current row index.
     * @param {number | null} focIndex - focused row index (may be null).
     * @param {KeyboardEventArgs} e - keyboard event args.
     * @returns {void}
     */
    private checkRowsKey(items: object[], indexValue: number, focIndex: (null | number), e: KeyboardEventArgs): void {
        if (this.gridObj.checkAllRows === 'Uncheck' || this.gridObj.checkAllRows === 'Intermediate') {
            if (e.action !== 'csHome' && e.action !== 'csEnd') {
                if (isNOU(this.startIndex) && this.firstItemIndex !== indexValue) {
                    this.firstItemIndex = indexValue;
                }
                if (e.action === 'shiftEnd') {
                    this.gridObj.selectionModule.selectRowsByRange(this.firstItemIndex as number, items.length - 1);
                } else {
                    this.gridObj.selectionModule.selectRowsByRange(0, this.firstItemIndex as number);
                }
                this.startIndex = indexValue;
            } else {
                if (e.action === 'csEnd') {
                    this.gridObj.
                        selectRows(this.InnerItems(isNOU(indexValue) ? 0 : indexValue, isNOU(focIndex) ? items.length - 1 : focIndex, e));
                } else {
                    if (isNOU(indexValue)) {
                        this.gridObj.selectRow(0);
                    } else {
                        this.gridObj.selectRows(this.InnerItems(isNOU(focIndex) ? 0 : focIndex, indexValue, e));
                    }
                }
            }
        } else {
            this.gridObj.selectionModule.selectRow(((e.action === 'shiftHome' || e.action === 'csHome') ? 0 : items.length - 1));
        }
    }

    /**
     * What this method does: appends indexes between fItem and lItem to the Grid's current selection array.
     * Inputs: fItem - first index; lItem - last index; e - keyboard event args.
     * Output: number[] - updated row index list.
     *
     * @param {number} fItem - see JSDoc summary for behavior.
     * @param {number} lItem - see JSDoc summary for behavior.
     * @param {KeyboardEventArgs} e - see JSDoc summary for behavior.
     * @returns {number} see JSDoc summary for behavior.
     */
    private InnerItems(fItem: number, lItem: number, e: KeyboardEventArgs): number[] {
        const itemArr: number[] = this.gridObj.getSelectedRowIndexes();
        if (e.action === 'csEnd') {
            for (let i: number = fItem + 1; i <= lItem; i++) {
                itemArr.push(i);
            }
        } else {
            for (let i: number = lItem - 1; fItem <= i; i--) {
                itemArr.push(i);
            }
        }
        return itemArr;
    }

    /**
     * What this method does: applies a contiguous range selection when shift+arrow keys extend the focus.
     * Inputs: selIndex - current selected row index; fIndex - focused row index; selRowIndexes - selected indexes; e - keyboard event args.
     * Output: void - mutates startIndex and Grid selection.
     *
     * @param {number} selIndex - see JSDoc summary for behavior.
     * @param {number} fIndex - see JSDoc summary for behavior.
     * @param {number} selRowIndexes - see JSDoc summary for behavior.
     * @param {KeyboardEventArgs} e - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private shiftSelectFocusItem(selIndex: number, fIndex: number, selRowIndexes: number[], e: KeyboardEventArgs): void {
        const lItem: number = fIndex + ((e.action === 'shiftDown' || e.action === 'csDown') ? 1 : -1);
        const fItem: number = isNOU(this.startIndex) ? selIndex : selRowIndexes[0];
        if (fItem === lItem) {
            this.gridObj.selectRow(fItem);
        } else {
            if (fItem < lItem) {
                if (e.action === 'shiftDown' || e.action === 'csDown') {
                    this.gridObj.selectionModule.selectRowsByRange(fItem, lItem);
                } else {
                    this.gridObj.selectionModule.selectRowsByRange(lItem, fItem);
                }
            } else if (e.action === 'shiftDown' || e.action === 'csDown'){
                this.gridObj.selectionModule.selectRowsByRange(lItem, fItem);
            } else{
                this.gridObj.selectionModule.selectRowsByRange(fItem, lItem);
            }
        }
        this.startIndex = this.gridObj.selectedRowIndex;
    }

    /**
     * What this method does: Adds focus to the specified grid row.
     *
     * @param {number|null} item - The row index of the item to focus.
     * @returns {void} {void}
     * @hidden
     */
    public addFocus(item: number | null): void {
        const fItem: Element = this.getFocusedItem();
        const itemElement: HTMLElement = <HTMLElement>this.gridObj.getRowByIndex(item);
        if (fItem) {
            fItem.removeAttribute('tabindex');
            removeClass([fItem], [CLS.FOCUS, CLS.FOCUSED]);
            if (fItem.classList.contains('e-rowcell')) {
                const parentRow: HTMLElement = fItem.parentElement as HTMLElement;
                if (parentRow) {
                    removeClass([parentRow], [CLS.FOCUS, CLS.FOCUSED]);
                    parentRow.removeAttribute('tabindex');
                }
            }
            if (fItem.classList.contains('e-row')) {
                const focusedCells: NodeListOf<HTMLElement> = fItem.querySelectorAll('.e-rowcell');
                for (let i: number = 0; i < focusedCells.length; i++) {
                    if (focusedCells[i as number].classList.contains('e-focus') || focusedCells[i as number].classList.contains('e-focused')) {
                        focusedCells[i as number].removeAttribute('tabindex');
                        removeClass([focusedCells[i as number]], [CLS.FOCUS, CLS.FOCUSED]);
                    }
                }
            }
        }
        if (!isNOU(itemElement)) {
            this.gridObj.element.setAttribute('tabindex', '-1');
            const targetRow: HTMLElement = itemElement;
            targetRow.setAttribute('tabindex', '0');
            const cells: NodeListOf<HTMLElement> = targetRow.querySelectorAll('.e-rowcell');
            this.clearCellFocus(Array.from(cells));
            targetRow.focus();
            addClass([targetRow], [CLS.FOCUS, CLS.FOCUSED]);
            this.currentColumnIndex = 0;
        }
    }

    /**
     * What this method does: moves keyboard focus into the Grid header, picking the best target based on the currently focused row/cell/header.
     * Inputs: e - keyboard event args from the keyup dispatch.
     * Output: void - may call tryNavigateToNextCellInRow or focus the header cell directly.
     *
     * @param {KeyboardEventArgs} e - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private addHeaderFocus(e: KeyboardEventArgs) : void {
        const treeFocus: HTMLElement = select('.e-row', this.element);
        this.gridObj.element.setAttribute('tabindex', '-1');
        const isHeaderFocused: Element = this.getFocusedItem();
        let nameFocus: Element;
        const focusedRow: HTMLElement = select('.e-row.e-focus', this.element);
        let gridIconCell: HTMLElement;
        if (!isNOU(focusedRow) && this.isTabKeypressed) {
            gridIconCell = select('.e-rowcell.e-fe-grid-icon', focusedRow) as HTMLElement;
        } else {
            if (this.isTabKeypressed) {
                const activeCell: HTMLElement = this.getFocusedItem() as HTMLElement;
                if (activeCell && activeCell.classList.contains('e-rowcell')) {
                    gridIconCell = select('.e-rowcell.e-fe-grid-icon', activeCell.closest('.e-row')) as HTMLElement;
                } else {
                    gridIconCell = select('.e-rowcell.e-fe-grid-icon', this.element) as HTMLElement;
                }
            }
        }
        if (this.tryNavigateToNextCellInRow(focusedRow, gridIconCell, isHeaderFocused)) {
            return;
        }
        if (!isNOU(e.target as HTMLElement) && (e.target as HTMLElement).classList.contains('e-defaultcursor')) {
            this.addFocus(0);
            nameFocus = (e.target as HTMLElement).nextElementSibling;
        }
        else if (!isNOU(this.gridObj.element.querySelector('.e-focus')) && (this.gridObj.element.querySelector('.e-focus').tagName === 'TH')) {
            nameFocus = this.gridObj.element.querySelector('.e-focus').nextElementSibling;
            this.addFocus(0);
        }
        else {
            nameFocus = select('th.e-fe-grid-icon', this.element);
        }
        if (!isNOU(nameFocus)) {
            nameFocus.setAttribute('tabindex', '0');
            (nameFocus as HTMLElement).focus();
            addClass([nameFocus], [CLS.FOCUS, CLS.FOCUSED]);
            if (!isNOU(treeFocus)) {
                treeFocus.setAttribute('tabindex', '0');
                if (treeFocus.tabIndex === 0 && (nameFocus as HTMLElement).tabIndex === 0) {
                    removeClass([treeFocus], [CLS.FOCUS, CLS.FOCUSED]);
                }
            }
        }
    }

    /**
     * What this method does: moves focus to the next cell in the focused row, or to the next row when at the end of the current row.
     * Inputs: focusedRow - currently focused row element; gridIconCell - icon cell for tab navigation; isHeaderFocused - currently focused header element.
     * Output: boolean - true when focus was moved and the caller should stop further processing.
     *
     * @param {HTMLElement} focusedRow - currently focused row element.
     * @param {HTMLElement} gridIconCell - icon cell for tab navigation.
     * @param {Element} isHeaderFocused - currently focused header element.
     * @returns {boolean} true when focus was moved and the caller should stop further processing.
     */
    private tryNavigateToNextCellInRow(focusedRow: HTMLElement, gridIconCell: HTMLElement,
                                       isHeaderFocused: Element): boolean {
        if ((!isNOU(focusedRow) || !isNOU(gridIconCell)) && (!isNOU(isHeaderFocused) && !isHeaderFocused.classList.contains('e-headercell'))) {
            if (!isNOU(gridIconCell)) {
                const activeCell: HTMLElement = this.getFocusedItem() as HTMLElement;
                if (activeCell && activeCell.classList.contains('e-rowcell')) {
                    const row: HTMLElement = activeCell.parentElement as HTMLElement;
                    const cells: HTMLElement[] = row ? Array.from(row.querySelectorAll('.e-rowcell')) as HTMLElement[] : [];
                    const currentIndex: number = cells.indexOf(activeCell);
                    const nextIndex: number = currentIndex + 1;
                    if (nextIndex < cells.length) {
                        this.currentColumnIndex = nextIndex;
                        activeCell.setAttribute('tabindex', '-1');
                        removeClass([activeCell], [CLS.FOCUS, CLS.FOCUSED]);
                        // eslint-disable-next-line security/detect-object-injection
                        const nextCell: HTMLElement = cells[nextIndex];
                        nextCell.setAttribute('tabindex', '0');
                        addClass([nextCell], [CLS.FOCUS, CLS.FOCUSED]);
                        nextCell.focus();
                        return true;
                    } else {
                        const currentRow: HTMLElement = activeCell.parentElement as HTMLElement;
                        const rows: Element[] = this.gridObj.getRows();
                        const currentRowIndex: number = rows.indexOf(currentRow);
                        if (currentRowIndex !== -1) {
                            const nextRow: Element =
                                this.gridObj.getRowByIndex(currentRowIndex + 1);
                            if (!isNOU(nextRow)) {
                                activeCell.setAttribute('tabindex', '-1');
                                removeClass([activeCell], [CLS.FOCUS, CLS.FOCUSED]);
                                this.addFocus(currentRowIndex + 1);
                                return true;
                            } else {
                                activeCell.setAttribute('tabindex', '-1');
                                removeClass([activeCell], [CLS.FOCUS, CLS.FOCUSED]);
                                activeCell.blur();
                                return true;
                            }
                        }
                        return false;
                    }
                }
                const focusedRow: HTMLElement = this.getFocusedItem() as HTMLElement;
                if (!isNOU(focusedRow) && focusedRow.classList.contains('e-row')) {
                    focusedRow.setAttribute('tabindex', '-1');
                    removeClass([focusedRow], [CLS.FOCUS, CLS.FOCUSED]);
                }
                gridIconCell.setAttribute('tabindex', '0');
                addClass([gridIconCell], [CLS.FOCUS, CLS.FOCUSED]);
                gridIconCell.focus();
                return true;
            }
        }
        return false;
    }

    /**
     * What this method does: handles the shiftTab key by walking focus back through the focused cell, row, or header.
     * Inputs: e - keyboard event args.
     * Output: void - moves focus and updates tabindex/aria styling.
     *
     * @param {KeyboardEventArgs} e - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private handleReverseTabNavigation(e: KeyboardEventArgs): void {
        e.preventDefault();
        const focusedItem: Element = this.getFocusedItem();
        const headers: HTMLElement[] = Array.from(this.element.querySelectorAll('th.e-headercell:not(.e-fe-checkbox)')) as HTMLElement[];
        if (headers.length === 0) {
            return;
        }
        if (isNOU(focusedItem)) {
            this.moveFocusToHeader(headers[headers.length - 1]);
            return;
        }
        if (!isNOU(focusedItem) && focusedItem.classList.contains('e-rowcell')) {
            const row: HTMLElement = focusedItem.parentElement as HTMLElement;
            const cells: HTMLElement[] = row ? Array.from(row.querySelectorAll('.e-rowcell:not(.e-gridchkbox)')) as HTMLElement[] : [];
            const currentTargetIndex: number = cells.indexOf(focusedItem as HTMLElement);
            const prevIndex: number = currentTargetIndex - 1;
            // eslint-disable-next-line security/detect-object-injection
            const targetElement: HTMLElement = prevIndex >= 0 ? cells[prevIndex] : row;
            (focusedItem as HTMLElement).setAttribute('tabindex', '-1');
            removeClass([focusedItem], [CLS.FOCUS, CLS.FOCUSED]);
            targetElement.setAttribute('tabindex', '0');
            addClass([targetElement], [CLS.FOCUS, CLS.FOCUSED]);
            targetElement.focus();
            return;
        }
        if (!isNOU(focusedItem) && focusedItem.classList.contains('e-row')) {
            const rows: HTMLElement[] = this.gridObj.getRows() as HTMLElement[];
            const currentRowIndex: number =
                rows.indexOf(focusedItem as HTMLElement);
            if (currentRowIndex > 0) {
                const previousRow: HTMLElement =
                    rows[currentRowIndex - 1];
                const previousRowCells: HTMLElement[] =
                    Array.from(
                        previousRow.querySelectorAll('.e-rowcell:not(.e-gridchkbox)')
                    ) as HTMLElement[];
                const lastCell: HTMLElement =
                    previousRowCells[previousRowCells.length - 1];
                (focusedItem as HTMLElement).setAttribute('tabindex', '-1');
                removeClass([focusedItem], [CLS.FOCUS, CLS.FOCUSED]);
                lastCell.setAttribute('tabindex', '0');
                addClass([lastCell], [CLS.FOCUS, CLS.FOCUSED]);
                lastCell.focus();
                return;
            }
            (focusedItem as HTMLElement).setAttribute('tabindex', '-1');
            removeClass([focusedItem], [CLS.FOCUS, CLS.FOCUSED]);
            this.moveFocusToHeader(headers[headers.length - 1]);
            return;
        }
        if (!isNOU(focusedItem) && focusedItem.classList.contains('e-headercell')) {
            const currentIndex: number = headers.indexOf(focusedItem as HTMLElement);
            if (currentIndex > 0) {
                this.moveFocusToHeader(headers[currentIndex - 1]);
            } else if (currentIndex === 0) {
                this.clearDetailsFocus();
            }
            return;
        }
        if (!isNOU(focusedItem)) {
            this.moveFocusToHeader(headers[headers.length - 1]);
        }
    }

    /**
     * What this method does: transfers focus to the supplied header element, clearing the previous focus styling.
     * Inputs: header - header cell element to focus.
     * Output: void - mutates DOM tabindex and focus.
     *
     * @param {HTMLElement} header - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private moveFocusToHeader(header: HTMLElement): void {
        const focusedItem: Element = this.getFocusedItem();
        if (!isNOU(focusedItem)) {
            focusedItem.setAttribute('tabindex', '-1');
            removeClass([focusedItem], [CLS.FOCUS, CLS.FOCUSED]);
        }
        header.setAttribute('tabindex', '0');
        header.focus();
        addClass([header], [CLS.FOCUS, CLS.FOCUSED]);
    }

    /**
     * What this method does: clears focus from the details view and refocuses the breadcrumb search/last item so keyboard navigation can leave the Grid.
     * Inputs: none.
     * Output: void - updates focus and tabindex on the breadcrumb bar.
     *
     * @returns {void} see JSDoc summary for behavior.
     */
    private clearDetailsFocus(): void {
        const focusedItem: Element = this.getFocusedItem();
        if (!isNOU(focusedItem)) {
            focusedItem.setAttribute('tabindex', '-1');
            removeClass([focusedItem], [CLS.FOCUS, CLS.FOCUSED]);
        }
        const breadcrumbBar: HTMLElement = select('.' + CLS.BREADCRUMBS, this.parent.element) as HTMLElement;
        if (!isNOU(breadcrumbBar)) {
            const searchInput: HTMLElement = breadcrumbBar.querySelector('input[aria-label="Search"]') as HTMLElement;
            if (!isNOU(searchInput)) {
                searchInput.setAttribute('tabindex', '0');
                searchInput.focus();
            } else {
                const lastBreadcrumb: HTMLElement = breadcrumbBar.querySelector('.e-address-list-item:last-child') as HTMLElement;
                if (!isNOU(lastBreadcrumb)) {
                    lastBreadcrumb.setAttribute('tabindex', '0');
                    lastBreadcrumb.focus();
                }
            }
        }
    }

    /**
     * What this method does: returns the focused element by selecting the element with CLS.FOCUSED class inside the layout.
     * Inputs: none.
     * Output: Element - focused element or null.
     *
     * @returns {Element} see JSDoc summary for behavior.
     */
    private getFocusedItem(): Element {
        return select('.' + CLS.FOCUSED, this.element);
    }

    /**
     * What this method does: checks whether focIndex is present in the provided selected indexes array.
     * Inputs: selRowIndexes - selected row indexes; focIndex - focused row index.
     * Output: boolean - true when the row is selected.
     *
     * @param {number} selRowIndexes - see JSDoc summary for behavior.
     * @param {number} focIndex - see JSDoc summary for behavior.
     * @returns {boolean} see JSDoc summary for behavior.
     */
    private isSelected(selRowIndexes: number[], focIndex: number): boolean {
        let check: boolean = false;
        for (let i: number = 0; i <= selRowIndexes.length - 1; i++) {
            if (selRowIndexes[i as number] === focIndex) {
                check = true;
                break;
            }
        }
        return check;
    }

    /**
     * What this method does: applies range adjustments when the user shift-extends or shrinks the current multi-selection.
     * Inputs: selIndex - selected row index; selRowIndexes - selected indexes; gridItems - visible rows; e - keyboard event args.
     * Output: void - mutates Grid selection and focus.
     *
     * @param {number} selIndex - see JSDoc summary for behavior.
     * @param {number} selRowIndexes - see JSDoc summary for behavior.
     * @param {object} gridItems - see JSDoc summary for behavior.
     * @param {KeyboardEventArgs} e - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private shiftSelectedItem(selIndex: number, selRowIndexes: number[], gridItems: object[], e: KeyboardEventArgs): void {
        if (selIndex === -1) {
            this.gridObj.selectRow(0);
        } else {
            if (isNOU(this.startIndex) && e.shiftKey) {
                this.startIndex = this.gridObj.selectedRowIndex;
                this.gridObj.selectRows([selIndex, (e.action === 'shiftDown' || e.action === 'csDown') ?
                    (selIndex + ((selIndex !== gridItems.length - 1) ? 1 : 0)) : (selIndex - ((selIndex !== 0) ? 1 : 0))]);
            } else {
                if (e.action === 'shiftDown' || e.action === 'shiftUp') {
                    if (e.action === 'shiftDown' && selRowIndexes.indexOf(selIndex + 1) === -1) {
                        if (selIndex !== gridItems.length - 1) { selRowIndexes.push(selIndex + 1); }
                    } else if (e.action === 'shiftUp' && selRowIndexes.indexOf(selIndex - 1) === -1) {
                        if (selIndex !== 0) { selRowIndexes.push(selIndex - 1); }
                    } else {
                        selRowIndexes.pop();
                    }
                    this.gridObj.selectRows(selRowIndexes);
                } else {
                    if (e.action === 'csDown') {
                        if (!this.isSelected(selRowIndexes, this.getFocusedItemIndex() + 1)) {
                            selRowIndexes.push((this.getFocusedItemIndex() + 1));
                            this.gridObj.selectRows(selRowIndexes);
                        } else {
                            this.addFocus(this.getFocusedItemIndex() + 1);
                        }
                    } else if (!this.isSelected(selRowIndexes, this.getFocusedItemIndex() - 1)) {
                        selRowIndexes.push((this.getFocusedItemIndex() - 1));
                        this.gridObj.selectRows(selRowIndexes);
                    } else {
                        this.addFocus(this.getFocusedItemIndex() - 1);
                    }
                }
            }
        }
    }

    /**
     * What this method does: dispatches the methodCall notification's action to the matching local handler.
     * Inputs: e - notification payload with action and any action-specific fields.
     * Output: void - calls the corresponding action handler.
     *
     * @param {object} e - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private onMethodCall(e: Object): void {
        if (this.parent.view !== 'Details') { return; }
        const action: string = getValue('action', e);
        switch (action) {
        case 'deleteFiles':
            this.deleteFiles(getValue('ids', e));
            break;
        case 'downloadFiles':
            this.downloadFiles(getValue('ids', e));
            break;
        case 'openFile':
            this.openFile(getValue('id', e));
            break;
        case 'createFolder':
            this.interaction = false;
            break;
        case 'renameFile':
            this.interaction = false;
            this.renameFile(getValue('id', e), getValue('newName', e));
            break;
        case 'selectAll':
            this.interaction = false;
            this.onSelectAllInit();
            break;
        case 'clearSelection':
            this.interaction = false;
            this.onClearAllInit();
            break;
        }
    }

    /**
     * What this method does: resolves row records in the current Grid view whose id/name (or filterPath+name when filtered) matches the supplied node keys.
     * Inputs: nodes - id or name keys to match.
     * Output: Object[] - matched Grid records.
     *
     * @param {string} nodes - see JSDoc summary for behavior.
     * @returns {object} see JSDoc summary for behavior.
     */
    private getRecords(nodes: string[]): Object[] {
        const gridRecords: Object[] = this.gridObj.getCurrentViewRecords();
        const records: Object[] = [];
        const hasFilter: boolean = (this.parent.breadcrumbbarModule.searchObj.element.value !== '' || this.parent.isFiltered) ? true : false;
        const filter: string = this.parent.hasId ? 'id' : 'name';
        if (this.parent.hasId || !hasFilter) {
            for (let i: number = 0, len: number = gridRecords.length; i < len; i++) {
                if (nodes.indexOf(getValue(filter, gridRecords[i as number])) !== -1) {
                    records.push(gridRecords[i as number]);
                }
            }
        } else {
            for (let i: number = 0, len: number = gridRecords.length; i < len; i++) {
                const name: string = getValue('filterPath', gridRecords[i as number]) + getValue('name', gridRecords[i as number]);
                if (nodes.indexOf(name) !== -1) {
                    records.push(gridRecords[i as number]);
                }
            }
        }
        return records;
    }

    /**
     * What this method does: handles methodCall deleteFiles by resolving the matching records and triggering doDeleteFiles.
     * Inputs: ids - ids/names to delete; when null, uses current Grid selection.
     * Output: void - calls doDeleteFiles.
     *
     * @param {string} ids - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private deleteFiles(ids: string[]): void {
        this.parent.activeModule = 'detailsview';
        if (isNOU(ids)) {
            this.performDelete();
            return;
        }
        const records: Object[] = this.getRecords(ids);
        if (records.length === 0) { return; }
        const data: Object[] = [];
        const newIds: string[] = [];
        for (let i: number = 0; i < records.length; i++) {
            data[i as number] = records[i as number];
            newIds[i as number] = getItemName(this.parent, data[i as number]);
        }
        doDeleteFiles(this.parent, data, newIds);
    }

    /**
     * What this method does: handles methodCall downloadFiles by resolving the matching records and triggering doDownloadFiles.
     * Inputs: ids - ids/names to download; when null, uses current Grid selection.
     * Output: void - calls doDownloadFiles.
     *
     * @param {string} ids - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private downloadFiles(ids: string[]): void {
        if (isNOU(ids)) {
            this.doDownload();
            return;
        }
        const dRecords: Object[] = this.getRecords(ids);
        if (dRecords.length === 0) { return; }
        const data: Object[] = [];
        const newIds: string[] = [];
        for (let i: number = 0; i < dRecords.length; i++) {
            data[i as number] = dRecords[i as number];
            newIds[i as number] = getItemName(this.parent, data[i as number]);
        }
        doDownloadFiles(this.parent, data, newIds);
    }

    /**
     * What this method does: handles methodCall openFile by resolving the matching record and opening its content.
     * Inputs: id - id or name of the file to open; null returns immediately.
     * Output: void - calls openContent when a record matches.
     *
     * @param {string} id - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private openFile(id: string): void {
        if (isNOU(id)) { return; }
        const records: Object[] = this.getRecords([id]);
        if (records.length > 0) {
            this.openContent(records[0], FileOpenAction.DoubleClick);
        }
    }

    /**
     * What this method does: handles methodCall renameFile by resolving the record, applying edit-access checks, and calling rename or doRename.
     * Inputs: id - id or name of the file to rename; name - new name (when present).
     * Output: void - may call rename, doRename, or createDeniedDialog.
     *
     * @param {string} id - see JSDoc summary for behavior.
     * @param {string} name - see JSDoc summary for behavior.
     * @returns {void} see JSDoc summary for behavior.
     */
    private renameFile(id: string, name: string): void {
        this.parent.activeModule = 'detailsview';
        if (isNOU(id)) {
            this.performRename();
            return;
        }
        const records: Object[] = this.getRecords([id]);
        if (records.length > 0) {
            updateRenamingData(this.parent, records[0]);
            if (!isNOU(name)) {
                if (hasEditAccess(this.parent.itemData[0])) {
                    rename(this.parent, this.parent.path, name);
                } else {
                    createDeniedDialog(this.parent, this.parent.itemData[0], events.permissionEdit);
                }
            } else {
                doRename(this.parent);
            }
        }
    }
}
