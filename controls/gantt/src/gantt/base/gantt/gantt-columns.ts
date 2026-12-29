import { isNullOrUndefined, isUndefined, KeyboardEvents, KeyboardEventArgs, EventHandler } from '@syncfusion/ej2-base';
import { GridColumn } from '@syncfusion/ej2-grids';
import { IConnectorLineObject } from '../interface';
import { CriticalPath } from '../../actions/critical-path';
import { Column, ColumnModel } from '../../models/column';
import { SortDirection } from '../enum';
import { parentsUntil } from '../utils';
import { TreeGrid } from '@syncfusion/ej2-treegrid';
import { GanttMaskRender } from './gantt-mask-render';

/**
 * Column model synchronization, sort/frozen-column persistence helpers, keyboard/toolbar
 * wiring and tree-column/cycle-validation upkeep.
 *
 * Depth 2 - calls down into `GanttMaskRender` (rendering) and `GanttCore` (record lookup,
 * frozen-column counting).
 *
 * One layer of the `Gantt` class, not a collaborator. `Gantt` extends the top of this
 * chain, so every member below is part of `Gantt` at runtime. See ./gantt.ts for the full
 * chain.
 */
export abstract class GanttColumns extends GanttMaskRender {
    protected keyDownHandler(e: KeyboardEventArgs): void {
        if (e.altKey) {
            if (e.keyCode === 74) {//alt j
                this.ganttChartModule.manageFocus(this.treeGrid.element.childNodes[1] as HTMLElement, 'remove', false);
                this.ganttChartModule.manageFocus(this.element, 'add', false);
            }
        }
        if (e.key === 'Enter' && !this.allowKeyboard && parentsUntil(e.target as Element, 'e-editedcell')) {
            e.preventDefault();
        }
    }
    public keyActionHandler(e: KeyboardEventArgs): void {
        if (this.enableContextMenu && this.contextMenuModule && (e.action === 'downArrow' || e.action === 'upArrow') && document.getElementById(this.element.id + '_contextmenu') && this['args']) {
            const firstMenuItem: HTMLElement = this['args'];
            if (!isNullOrUndefined(firstMenuItem)) {
                (firstMenuItem).focus();
            }
        }
        if ((e.target && (e.action === 'downArrow' || e.action === 'upArrow') && e.target === this.element.querySelector('.e-rowcell')) ||
            (e.target && e.action === 'escape' && this.treeGrid.grid.columnMenuModule &&
                 this.treeGrid.grid.columnMenuModule['columnMenu'].element.style.display === 'block')) {
            this.treeGrid.grid.notify('key-pressed', e);
        }
        else {
            this.focusModule.onKeyPress(e);
        }
    }
    /**
     * Method for updating row height value in connector line collections
     *
     * @param {IConnectorLineObject[]} collection  -Defines the CollectorLine collection.
     * @returns {void} .
     * @private
     */
    protected updateRowHeightInConnectorLine(collection: IConnectorLineObject[]): void {
        if (collection && collection.length) {
            const rowHeight: number = !isNullOrUndefined(this.ganttChartModule) && this.ganttChartModule.getChartRows()[0]
                && this.ganttChartModule.getChartRows()[0].getBoundingClientRect().height;
            if (rowHeight && !isNaN(rowHeight)) {
                for (let count: number = 0; count < collection.length; count++) {
                    collection[count as number].rowHeight = rowHeight;
                }
            }
        }
    }
    /**
     * @returns {void} .
     * @private
     */
    protected renderToolbar(): void {
        if (!isNullOrUndefined(this.toolbarModule)) {
            this.toolbarModule.renderToolbar();
            this.toolbarModule.refreshToolbarItems();
        }
    }
    /**
     * @returns {void} .
     * @private
     */
    protected renderTreeGrid(): void {
        this.treeGridModule.renderTreeGrid();
    }
    protected updateTreeColumns(): void {
        let temp: string;
        // let field: string;
        const gridColumns: GridColumn[] = this.treeGrid.grid.getColumns();
        if (this.treeColumnIndex !== -1 && this.columns[this.treeColumnIndex] &&
            !isNullOrUndefined(this.columns[this.treeColumnIndex]['template'])) {
            temp = this.columns[this.treeColumnIndex]['template'];
            // field = this.columns[this.treeColumnIndex]['field'];
        }
        for (let i: number = 0; i < gridColumns.length; i++) {
            const gridColumn: ColumnModel = {};
            let topIndex: number = -1;
            for (let j: number = 0; j < this.columns.length; j++) {
                if ((this.columns[j as number] as ColumnModel).field === gridColumns[i as number].field) {
                    topIndex = j;
                    break;
                }
            }
            const source: ColumnModel = topIndex > -1
                ? this.columns[topIndex as number] as ColumnModel
                : this.findColumnByField(this.columns as ColumnModel[], gridColumns[i as number].field);
            if (!source) {
                continue;
            }
            for (const prop of Object.keys(source)) {
                if (!isUndefined(source[prop as string])) {
                    gridColumn[prop as string] = gridColumns[i as number][prop as string];
                }
                gridColumn.visible = gridColumns[i as number].visible;
                gridColumn.width = gridColumns[i as number].width;
            }
            if (topIndex > -1) {
                this.columns[topIndex as number] = gridColumn;
                if (this.columns[topIndex as number]['type'] !== 'checkbox' && (!isNullOrUndefined(temp) && temp !== '')) {
                    this.columns[topIndex as number]['template'] = temp;
                }
            } else {
                for (const prop of Object.keys(gridColumn)) {
                    source[prop as string] = gridColumn[prop as string];
                }
                if (source['type'] !== 'checkbox' && (!isNullOrUndefined(temp) && temp !== '')) {
                    source['template'] = temp;
                }
            }
        }
        if (this.columns.length > 0) {
            this.treeGrid.setProperties({ columns: this.columns }, true);
        }
    }
    protected validateCycles(): void {
        this.cyclicValidator['buildMaps']();
        this.cyclicValidator.resolve();
        if (this.cyclicValidator['cycles'].length > 0) {
            const err: string = this.cyclicValidator['getCyclesWithDetails'](this.cyclicValidator['cycles']);
            this.trigger('actionFailure', { error: err });
        }
        this.regenerateCycles = false;
    }
    protected isFrozenGrid(): boolean {
        let isFreeze: boolean;
        const hasFreezeProp: boolean = Array.isArray(this.columns) &&
        this.columnHasFreeze(this.columns as ColumnModel[]);
        if (this.frozenColumns || hasFreezeProp || this.getFrozenColumnsCount()) {
            isFreeze = true;
        }
        return isFreeze;
    }
    public findColumnByField(columns: ColumnModel[], field: string): ColumnModel {
        if (!columns || isNullOrUndefined(field)) {
            return null;
        }
        for (let i: number = 0; i < columns.length; i++) {
            const column: ColumnModel = columns[i as number];
            if (column.field === field) {
                return column;
            }
            if (column.columns && column.columns.length > 0) {
                const nested: ColumnModel = this.findColumnByField(column.columns as ColumnModel[], field);
                if (nested) {
                    return nested;
                }
            }
        }
        return null;
    }
    private columnHasFreeze(columns: ColumnModel[]): boolean {
        if (!columns) {
            return false;
        }
        for (let i: number = 0; i < columns.length; i++) {
            const col: ColumnModel = columns[i as number];
            if (col.freeze) {
                return true;
            }
            if (col.columns && col.columns.length > 0 && this.columnHasFreeze(col.columns as ColumnModel[])) {
                return true;
            }
        }
        return false;
    }
    protected setFrozenCount(): void {
        const persist3: string = 'setFrozenCount';
        this.treeGrid.grid[`${persist3}`].apply(this);
    }
    protected splitFrozenCount(columns: Column[]): void {
        const persist4: string = 'splitFrozenCount';
        this.treeGrid.grid[`${persist4}`].apply(this, [columns]);
    }
    protected removeBorder(columns: Column[]): void {
        const persist5: string = 'removeBorder';
        this.treeGrid.grid[`${persist5}`].apply(this, [columns]);
    }
    protected frozenLeftBorderColumns(columns: Column): void {
        const persist6: string = 'frozenLeftBorderColumns';
        this.treeGrid.grid[`${persist6}`].apply(this, [columns]);
    }
    protected frozenRightBorderColumns(columns: Column): void {
        const persist7: string = 'frozenRightBorderColumns';
        this.treeGrid.grid[`${persist7}`].apply(this, [columns]);
    }
    protected mergePersistGanttData(): void {
        if (!this.treeGrid) {
            this.treeGrid = new TreeGrid();
        }
        const persist1: string = 'mergePersistGridData';
        this.treeGrid.grid[persist1 as string].apply(this);
    }

    protected mergeColumns(storedColumn: Column[], columns: Column[]): void {
        const persist2: string = 'mergeColumns';
        this.treeGrid.grid[persist2 as string].apply(this, [storedColumn, columns]);
    }
    /**
     * Sorts a column with the given options.
     *
     * @param {string} columnName - Defines the column name to be sorted.
     * @param {SortDirection} direction - Defines the direction of sorting field.
     * @param {boolean} isMultiSort - Specifies whether the previous sorted columns are to be maintained.
     * @returns {void} .
     */
    public sortColumn(columnName: string, direction: SortDirection, isMultiSort?: boolean): void {
        if (this.sortModule && this.allowSorting) {
            this.sortModule.sortColumn(columnName, direction, isMultiSort);
        }
    }
    /**
     * Clears all the sorted columns of the Gantt.
     *
     * @returns {void} .
     */
    public clearSorting(): void {
        this.sortModule.clearSorting();
    }
    /**
     * To remove sorted records of particular column.
     *
     * @param {string} columnName - Defines the sorted column name.
     * @returns {void} .
     */
    public removeSortColumn(columnName: string): void {
        this.sortModule.removeSortColumn(columnName);
    }
    /**
     * Returns the properties to be maintained in persisted state.
     *
     * @returns {string} .
     * @private
     */
    public getPersistData(): string {
        const keyEntity: string[] = ['sortSettings',
            'filterSettings', 'columns', 'searchSettings', 'selectedRowIndex', 'treeColumnIndex', 'currentZoomingLevel', 'cloneProjectStartDate', 'cloneProjectEndDate', 'splitterSettings',
            'cloneTimelineStartDate', 'cloneTimelineEndDate'];
        const ignoreOnPersist: { [x: string]: string[] } = {
            filterSettings: ['type', 'mode', 'showFilterBarStatus', 'immediateModeDelay', 'ignoreAccent', 'hierarchyMode'],
            searchSettings: ['fields', 'operator', 'ignoreCase'],
            sortSettings: [], columns: [], selectedRowIndex: []
        };
        const ignoreOnColumn: string[] = ['filter', 'edit', 'filterBarTemplate', 'headerTemplate', 'template',
            'commandTemplate', 'commands', 'dataSource'];
        for (let i: number = 0; i < keyEntity.length; i++) {
            const currentObject: Object = this[keyEntity[i as number]];
            for (let k: number = 0, val: string[] = ignoreOnPersist[keyEntity[i as number]];
                (!isNullOrUndefined(val) && k < val.length); k++) {
                const objVal: string = val[k as number];
                delete currentObject[objVal as string];
            }
        }
        this.ignoreInArrays(ignoreOnColumn, <Column[]>this.columns);
        return this.addOnPersist(keyEntity);
    }
    protected ignoreInArrays(ignoreOnColumn: string[], columns: Column[]): void {
        for (let i: number = 0; i < columns.length; i++) {
            this.ignoreInColumn(ignoreOnColumn, columns[i as number]);
            if (!isNullOrUndefined(columns[i as number].columns) && columns[i as number].columns.length > 0) {
                this.ignoreInArrays(ignoreOnColumn, columns[i as number].columns as Column[]);
            }
        }
    }
    /**
     * Shows a column by its column name.
     *
     * @param  {string|string[]} keys - Defines a single or collection of column names.
     * @param  {string} showBy - Defines the column key either as field name or header text.
     * @returns {void} .
     * @public
     */
    public showColumn(keys: string | string[], showBy?: string): void {
        this.treeGrid.showColumns(keys, showBy);
        this.updateTreeColumns();
    }

    /**
     * Hides one or more columns in the Gantt chart based on the specified column names or header texts.
     *
     * @param  {string|string[]} keys - Defines a single or collection of column names.
     * @param  {string} hideBy - Defines the column key either as field name or header text.
     * @returns {void} .
     * @public
     */
    public hideColumn(keys: string | string[], hideBy?: string): void {
        this.treeGrid.hideColumns(keys, hideBy);
        this.updateTreeColumns();

    }
}
