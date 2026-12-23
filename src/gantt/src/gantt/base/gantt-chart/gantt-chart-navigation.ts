import { createElement, KeyboardEventArgs, isNullOrUndefined, closest, getValue } from '@syncfusion/ej2-base';
import { isRemoteData } from '../utils';
import { IGanttData, IWorkTimelineRanges } from '../../base/interface';
import { ColumnModel } from '../../models/column';
import { FocusStrategy } from '@syncfusion/ej2-grids/src/grid/services/focus-strategy';
import * as cls from '../../base/css-constants';
import { GanttChartInteraction } from './gantt-chart-interaction';

export class GanttChartNavigation extends GanttChartInteraction {

    public rangeViewContainer: HTMLElement;
    public isEditableElement: boolean;
    /* eslint-disable-next-line */
    public tempNextElement: any;
    public nextElementIndex: number;
    public childrenIndex: number;
    private currentToolbarIndex: number = -1;
    // Get height for range bar, considering hierarchy child records.
    private getRangeHeight(data: IGanttData): number {
        const heightDifference: number = Math.floor(this.parent.rowHeight - this.parent.chartRowsModule.taskBarHeight);
        if (!data.expanded && data.hasChildRecords) {
            return this.calculateCollapsedRowHeight(heightDifference);
        }
        const hierarchyChildLength: number = this.calculateHierarchyChildLength(data);
        return this.calculateExpandedRowHeight(data.childRecords.length, hierarchyChildLength, heightDifference);
    }
    protected renderRange(rangeCollection: IWorkTimelineRanges[], currentRecord: IGanttData): void {
        let topValue: number = 0;
        let rowIndex: number = this.parent.currentViewData.indexOf(currentRecord);
        if (!this.parent.allowTaskbarOverlap && this.parent.enableMultiTaskbar) {
            // Handling overallocation lines for multiple hierarchy-level record collapse actions - Task:887301
            const parentRecord: IGanttData = currentRecord.parentItem ? this.parent.getParentTask(currentRecord.parentItem) : null;
            if (currentRecord.parentItem &&
                parentRecord &&
                !parentRecord.expanded &&
                currentRecord.hasChildRecords &&
                !currentRecord.expanded
            ) {
                // T-20: null-guard with mathematical offsetTop fallback for off-screen rows.
                const rootIdx: number = this.parent.getRootParent(currentRecord, 0).index;
                const rootRow: HTMLElement = this.parent.getRowByIndex(rootIdx);
                topValue = rootRow ? rootRow.offsetTop : rootIdx * (this.parent.rowHeight as number);
            }
            else {
                // T-20: null-guard with mathematical offsetTop fallback for off-screen rows.
                const rowEl: HTMLElement = this.parent.getRowByIndex(rowIndex as number);
                const rowOffset: number = rowEl ? rowEl.offsetTop : rowIndex * (this.parent.rowHeight as number);
                topValue = !currentRecord.expanded ? rowOffset : rowOffset + (this.parent.rowHeight as number);
            }
        }
        else {
            topValue = this.getTopValue(currentRecord);
        }
        const sameIDElement: Element = this.rangeViewContainer.querySelector('.' + 'rangeContainer' + currentRecord.ganttProperties.rowUniqueID);
        if (sameIDElement) {
            sameIDElement.remove();
        }
        const parentDiv: HTMLElement = createElement('div', {
            className: 'rangeContainer' + currentRecord.ganttProperties.rowUniqueID, styles: `top:${topValue}px; position: absolute;`
        });
        if (currentRecord.level === 0 && !currentRecord.expanded && isNullOrUndefined(currentRecord.parentItem)
            && !this.parent.enableMultiTaskbar) {
            return;
        }
        if (currentRecord.level > 0 && currentRecord.expanded && !this.parent.getRecordByID(currentRecord.parentItem.taskId).expanded) {
            return;
        }
        for (let i: number = 0; i < rangeCollection.length; i++) {
            let height: number;
            const node: NodeListOf<ChildNode> = this.parent.chartRowsModule.ganttChartTableBody.childNodes;
            if (!this.parent.allowTaskbarOverlap && !currentRecord.expanded && this.parent.enableMultiTaskbar) {
                // Render proper overallocation line height during collapseall actions - Task:872518
                const parentRecord: IGanttData = this.parent.getRootParent(currentRecord, 0);
                rowIndex = this.resolveNextElement(
                    parentRecord.expanded,
                    rowIndex,
                    this.parent.currentViewData.indexOf(parentRecord)
                ) as number;
                height = parseInt((node[rowIndex as number] as HTMLElement).style.height, 10) -
                         (this.parent.rowHeight - this.parent.chartRowsModule.taskBarHeight);
            }
            else {
                height = this.getRangeHeight(currentRecord);
            }
            const leftDiv: HTMLElement = createElement('div', {
                className: cls.rangeChildContainer + ' ' + 'e-leftarc', styles: (this.parent.enableRtl ? 'right:' : 'left:') +
                `${(this.parent.enableRtl ? rangeCollection[i as number].left + rangeCollection[i as number].width - 5 : rangeCollection[i as number].left)}px;
                top: ${Math.floor((this.parent.rowHeight - this.parent.chartRowsModule.taskBarHeight) / 2)}px;
                height: ${height + 1}px; border-right: 0px;
                z-index: ${(this.parent.viewType === 'ProjectView') ? currentRecord.childRecords.length > 1 ? currentRecord.childRecords.length + 1 : currentRecord.childRecords.length : 6}`
            });
            const rightDiv: HTMLElement = createElement('div', {
                className: cls.rangeChildContainer + ' ' + 'e-rightarc',
                styles: (this.parent.enableRtl ? 'right:' : 'left:') + `${(this.parent.enableRtl ? rangeCollection[i as number].left :
                    rangeCollection[i as number].left + rangeCollection[i as number].width - 5)}px;
                top: ${Math.floor((this.parent.rowHeight - this.parent.chartRowsModule.taskBarHeight) / 2)}px; height: ${height + 1}px;
                border-left: 0px;
                z-index: ${(this.parent.viewType === 'ProjectView') ? currentRecord.childRecords.length > 1 ? currentRecord.childRecords.length + 1 : currentRecord.childRecords.length : 6}`
            });
            parentDiv.appendChild(leftDiv);
            parentDiv.appendChild(rightDiv);
            this.rangeViewContainer.appendChild(parentDiv);
        }
        this.parent.ganttChartModule.chartBodyContent.appendChild(this.rangeViewContainer);
    }
    /**
     * Expand Collapse operations from gantt chart side
     *
     * @param {PointerEvent} e .
     * @returns {void} .
     * @private
     */
    protected chartExpandCollapseRequest(e: PointerEvent): void {
        if (this.parent.enableMultiTaskbar) {
            return;
        }
        const target: EventTarget = e.target;
        const parentElement: Element = closest((<HTMLElement>target), '.e-gantt-parent-taskbar');
        const record: IGanttData = this.getRecordByTarget(e);
        const chartRow: Node = closest(target as Element, 'tr');
        let rowIndex: number;
        if ((this.parent as any).enableDomVirtualization) {
            // aria-rowindex is 1-based absolute index set by refreshDomVirtualRows
            const ariaIdx: string = (chartRow as Element).getAttribute('aria-rowindex');
            rowIndex = ariaIdx ? (parseInt(ariaIdx, 10) - 1) : getValue('rowIndex', chartRow);
        } else {
            rowIndex = getValue('rowIndex', chartRow);
        }
        const gridRow: Node = this.parent.treeGrid.getRows()[rowIndex as number];
        const args: object = { data: record, gridRow: gridRow, chartRow: chartRow, cancel: false };
        this.isExpandCollapseFromChart = true;
        if (parentElement.classList.contains('e-row-expand')) {
            this.collapseGanttRow(args);
        } else if (parentElement.classList.contains('e-row-collapse')) {
            this.expandGanttRow(args);
        }
    }
    /**
     * To collapse gantt rows
     *
     * @param {object} args .
     * @param {boolean} isCancel .
     * @returns {void} .
     * @private
     */
    public collapseGanttRow(args: object): void {
        this.parent.trigger('collapsing', args, (arg: object) => {
            if (this.isExpandCollapseFromChart && !getValue('cancel', arg)) {
                this.collapsedGanttRow(arg);
            }
            this.isExpandCollapseFromChart = false;
        });
    }
    /**
     * To expand gantt rows
     *
     * @returns {void} .
     * @param {object} args .
     * @param {boolean} isCancel .
     * @private
     */
    public expandGanttRow(args: object): void {
        this.parent.trigger('expanding', args, (arg: object) => {
            if (this.isExpandCollapseFromChart && !getValue('cancel', arg)) {
                this.expandedGanttRow(arg);
            }
            this.isExpandCollapseFromChart = false;
        });
    }
    /**
     * Trigger Tab & Shift + Tab keypress to highlight active element.
     *
     * @param {KeyboardEventArgs} e .
     * @returns {void} .
     * @private
     */
    public onTabAction(e: KeyboardEventArgs): void {
        this.parent.treeGrid.grid.enableHeaderFocus = this.parent.enableHeaderFocus;
        const toolbarItems: HTMLCollectionOf<Element> = document.getElementsByClassName('e-toolbar-item');
        let isInEditedState: boolean = this.parent.editModule && this.parent.editModule.cellEditModule &&
            this.parent.editModule.cellEditModule.isCellEdit;
        if (this.parent.element.querySelectorAll('.e-editedcell').length > 0 && isRemoteData(this.parent.dataSource)) {
            isInEditedState = true;
        }
        if (!isInEditedState && !this.parent.showActiveElement) {
            return;
        }
        let $target: Element = isInEditedState ? (e.target as Element).closest('.e-rowcell') : e.target as Element;
        if (this.parent.element.querySelectorAll('.e-focused').length > 0) {
            $target = this.parent.element.querySelectorAll('.e-focused')[0];
        }
        if ($target && !($target.classList.contains('e-toolbar-item') ||
            $target.classList.contains('e-input') || $target.classList.contains('e-btn'))) {
            this.currentToolbarIndex = -1;
        }
        if ($target.closest('.e-rowcell') || $target.closest('.e-chart-row')) {
            this.parent.focusModule.setActiveElement($target as HTMLElement);
        }
        /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
        this.focusedRowIndex = $target.closest('.e-rowcell') ? ($target.parentElement as any).rowIndex :
            /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
            $target.closest('.e-chart-row') ? ($target.closest('.e-chart-row') as any).rowIndex : -1;
        const isTab: boolean = (e.action === 'tab') ? true : false;
        let nextElement: Element | string = this.getNextElement($target, isTab, isInEditedState);
        if (nextElement && (nextElement === 'noNextRow' || (nextElement as HTMLElement).classList.contains('e-rowdragheader'))) {
            // eslint-disable-next-line
            (nextElement === 'noNextRow' && this.parent.treeGrid.element.getElementsByClassName('e-editedcell').length > 0) ? this.parent.treeGrid.saveCell() : '';
            nextElement = null;
        }
        if (nextElement && $target.classList.contains('e-headercell')) {
            let colIndex: number = parseInt((nextElement as HTMLElement).getAttribute('aria-colindex'), 10) - 1;
            if (e.action === 'shiftTab') {
                while (colIndex !== -1 && !this.parent.treeGrid.columns[colIndex as number]['visible']) {
                    colIndex = colIndex - 1;
                }
                if (colIndex !== -1) {
                    colIndex = this.resolveNextElement(
                        this.parent.allowRowDragAndDrop,
                        colIndex + 1,
                        colIndex
                    ) as number;
                    nextElement = document.getElementsByClassName('e-columnheader')[0].childNodes[colIndex as number] as HTMLElement;
                }
                else {
                    const toolbarItems: HTMLCollectionOf<Element> = document.getElementsByClassName('e-toolbar-item');
                    for (let i: number = toolbarItems.length - 1; i > 0; i--) {
                        if (!document.getElementsByClassName('e-toolbar-item')[i as number].classList.contains('e-hidden')) {
                            nextElement = document.getElementsByClassName('e-toolbar-item')[i as number];
                            this.currentToolbarIndex = i;
                            break;
                        }
                    }
                }
            }
            else {
                while (!this.parent.treeGrid.columns[colIndex as number]['visible']) {
                    colIndex = colIndex + 1;
                }
                colIndex = this.parent.allowRowDragAndDrop ? colIndex + 1 : colIndex;
                nextElement = document.getElementsByClassName('e-columnheader')[0].childNodes[colIndex as number] as HTMLElement;
            }
        }
        if (this.parent.toolbarModule && this.parent.toolbar.length > 0 &&
            ($target.classList.contains('e-headercell') || $target.classList.contains('e-toolbar-item') ||
            $target.classList.contains('e-treegrid') ||
            $target.classList.contains('e-input') || $target.classList.contains('e-btn')) && !nextElement) {
            let itemIndex: number = this.currentToolbarIndex !== -1 ? (this.resolveNextElement(e.action === 'tab', this.currentToolbarIndex + 1, this.currentToolbarIndex - 1) as number) : (this.resolveNextElement(e.action === 'shiftTab', toolbarItems.length - 1, 1) as number);
            let isUpdated: boolean = false;
            if (itemIndex !== -1 && (e.action === 'shiftTab' || (e.action === 'tab' && itemIndex < toolbarItems.length))) {
                do {
                    if (!toolbarItems[itemIndex as number].classList.contains('e-hidden')) {
                        nextElement = toolbarItems[itemIndex as number];
                        nextElement.setAttribute('tabindex', '-1');
                        if (nextElement.querySelector('.e-btn') === $target) {
                            // eslint-disable-next-line
                            e.action === 'tab' ? itemIndex++ : itemIndex--;
                            nextElement = toolbarItems[itemIndex as number];
                        }
                        if (nextElement.querySelector('.e-btn')) {
                            (nextElement.querySelector('.e-btn')).setAttribute('tabindex', '0');
                        }
                        isUpdated = true;
                        this.currentToolbarIndex = itemIndex;
                    }
                    else {
                        // eslint-disable-next-line
                        e.action === 'tab' ? itemIndex++ : itemIndex--;
                    }
                }
                while (!isUpdated);
            }
        }
        if (e.action === 'tab' && !nextElement && (this.currentToolbarIndex === toolbarItems.length - 1 &&
            ($target.classList.contains('e-toolbar-item') || $target.classList.contains('e-input') ||
            $target.classList.contains('e-btn')))) {
            for (let i: number = 0; i < this.parent.treeGrid.columns.length; i++) {
                if (this.parent.treeGrid.columns[i as number]['visible']) {
                    nextElement = document.getElementsByClassName('e-columnheader')[0].childNodes[i as number] as HTMLElement;
                    break;
                }
            }
        }
        this.tempNextElement = nextElement;
        if (!isNullOrUndefined(nextElement) && !isNullOrUndefined(nextElement['cellIndex'])) {
            if (this.parent.allowRowDragAndDrop) {
                this.childrenIndex = nextElement['cellIndex'];
                this.nextElementIndex = nextElement['cellIndex'] - 1;
            }
            else {
                this.childrenIndex = nextElement['cellIndex'];
                this.nextElementIndex = nextElement['cellIndex'];
            }
            if (this.nextElementIndex !== -1 && !this.parent.ganttColumns[this.nextElementIndex]['allowEditing'] &&
                this.parent.ganttColumns[this.nextElementIndex]['field'] !== this.parent.taskFields.id) {
                this.isEditableElement = true;
            }
            else {
                this.isEditableElement = false;
            }
        }
        if (isNullOrUndefined(nextElement) || nextElement === 'noNextRow') {
            this.manageFocus($target as HTMLElement, 'remove', true);
            return;
        }
        if (typeof nextElement !== 'string') {
            if ($target.closest('.e-chart-row-cell') && nextElement.closest('.e-rowcell')) {
                this.preventScrollIntoView = true;
            }
            if ($target.classList.contains('e-rowcell') || $target.closest('.e-chart-row-cell') ||
                $target.classList.contains('e-headercell') || $target.closest('.e-segmented-taskbar')) {
                e.preventDefault();
            }
            if (isTab && $target.classList.contains('e-rowdragdrop')) {
                this.parent.treeGrid.grid.notify('key-pressed', e);
                return;
            }
            if ($target.classList.contains('e-rowcell') && (nextElement && nextElement.classList.contains('e-rowcell')) ||
                $target.classList.contains('e-headercell')) {     // eslint-disable-line                                                                                                                                                                                                                                    
                if (isTab) {
                    if (this.parent.editSettings.allowNextRowEdit) {
                        const rowData: IGanttData = this.parent.currentViewData[this.focusedRowIndex];
                        const columnName: string = this.parent.ganttColumns[parseInt(nextElement.getAttribute('aria-colindex'), 10) - 1].field;
                        if (rowData.hasChildRecords) {
                            if (columnName === this.parent.taskFields.endDate || columnName ===
                                this.parent.taskFields.duration || columnName === this.parent.taskFields.dependency ||
                                columnName === this.parent.taskFields.progress || columnName === this.parent.taskFields.work ||
                                columnName === this.parent.taskFields.type || columnName === 'taskType') {
                                this.parent.treeGrid.grid.endEdit();
                                this.parent.treeGrid.grid.notify('key-pressed', e);
                            } else if (columnName === this.parent.taskFields.name || columnName === this.parent.taskFields.startDate) {
                                this.parent.treeGrid.grid.notify('key-pressed', e);
                            } else {
                                this.parent.treeGrid.grid.notify('key-pressed', e);
                                if (isInEditedState) {
                                    this.parent.treeGrid.editCell(this.focusedRowIndex, columnName);
                                }
                            }
                        } else {
                            this.parent.treeGrid.grid.notify('key-pressed', e);
                        }
                    } else {
                        if (!nextElement || (nextElement && !nextElement.classList.contains('e-headercell'))) {
                            if ($target.classList.contains('e-headercell')) {
                                this.manageFocus($target as HTMLElement, 'remove', false);
                            }
                            /* eslint-disable-next-line */
                            const row: IGanttData = this.parent.currentViewData[($target.parentElement as any).rowIndex];
                            let next: Element = nextElement;
                            if (row.hasChildRecords &&
                                (this.parent.ganttColumns[parseInt(next.getAttribute('aria-colindex'), 10) - 1].field === this.parent.taskFields.progress ||
                                !this.parent.ganttColumns[parseInt(next.getAttribute('aria-colindex'), 10) - 1].allowEditing) &&
                                this.parent.ganttColumns[parseInt(next.getAttribute('aria-colindex'), 10) - 1].field !== this.parent.taskFields.id
                                && $target.classList.contains('e-editedcell')) {
                                let currentColumn: ColumnModel;
                                next = this.updateElement(next, currentColumn, isTab, isInEditedState, row);
                                while (!this.parent.ganttColumns[parseInt(next.getAttribute('aria-colindex'), 10) - 1].allowEditing) {
                                    next = this.getNextElement(next as Element, isTab, isInEditedState) as Element;
                                }
                                next = this.updateElement(next, currentColumn, isTab, isInEditedState, row);
                            }
                            else if (!nextElement || $target.classList.contains('e-editedcell')) {
                                this.parent.treeGrid.grid.notify('key-pressed', e);
                            }
                        }
                    }
                } else {
                    if (nextElement && !nextElement.classList.contains('e-headercell') && nextElement.classList.contains('e-rowcell')
                        && !nextElement.classList.contains('e-toolbar-item')) {
                        /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
                        const row: IGanttData = this.parent.currentViewData[($target.parentElement as any).rowIndex];
                        let next: Element = nextElement;
                        if (row.hasChildRecords &&
                            (this.parent.ganttColumns[parseInt(next.getAttribute('aria-colindex'), 10) - 1].field === this.parent.taskFields.progress ||
                            !this.parent.ganttColumns[parseInt(next.getAttribute('aria-colindex'), 10) - 1].allowEditing) &&
                            this.parent.ganttColumns[parseInt(next.getAttribute('aria-colindex'), 10)  - 1].field !== this.parent.taskFields.id
                            && $target.classList.contains('e-editedcell')) {
                            let currentColumn: ColumnModel;
                            next = this.updateElement(next, currentColumn, isTab, isInEditedState, row);
                            while (!this.parent.ganttColumns[parseInt(next.getAttribute('aria-colindex'), 10) - 1].allowEditing) {
                                next = this.getNextElement(next as Element, isTab, isInEditedState) as Element;
                            }
                            next = this.updateElement(next, currentColumn, isTab, isInEditedState, row);
                        }
                        else if (parseInt(next.parentElement.getAttribute('aria-rowindex'), 10) - 1 !== 0 &&
                        parseInt(next.getAttribute('aria-colindex'), 10) - 1 === 0 &&
                        this.parent.ganttColumns[parseInt(next.getAttribute('aria-colindex'), 10) - 1].field === this.parent.taskFields.id &&
                            $target.classList.contains('e-editedcell')) {
                            /* eslint-disable-next-line */
                            const rowIndex: number = ($target.parentElement as any).rowIndex;
                            const rowElement: Element = this.getNextRowElement(rowIndex, isTab, true);
                            next = this.getChildElement(rowElement, isTab) as Element;
                            const rowData: IGanttData = this.parent.flatData[parseInt(rowElement.getAttribute('aria-rowindex'), 10) - 1];
                            if (rowData.hasChildRecords && (!this.parent.ganttColumns[parseInt(next.getAttribute('aria-colindex'), 10) - 1].allowEditing ||
                                                            this.parent.ganttColumns[parseInt(next.getAttribute('aria-colindex'), 10) - 1].field ===
                                                            this.parent.taskFields.progress)) {
                                let currentColumn: ColumnModel;
                                next = this.updateElement(next, currentColumn, isTab, isInEditedState, rowData);
                                while (!this.parent.ganttColumns[parseInt(next.getAttribute('aria-colindex'), 10) - 1].allowEditing) {
                                    next = this.getNextElement(next as Element, isTab, isInEditedState) as Element;
                                }
                                next = this.updateElement(next, currentColumn, isTab, isInEditedState, rowData);
                            }
                            else {
                                this.parent.treeGrid.grid.notify('key-pressed', e);
                            }
                        }
                        else {
                            this.parent.treeGrid.grid.notify('key-pressed', e);
                        }
                    }
                }
            }
            if (this.parent.element.querySelectorAll('.e-focused').length > 0) {
                this.manageFocus(this.parent.element.querySelectorAll('.e-focused')[0] as HTMLElement, 'remove', false);
            }
            if (!(this.parent.editModule && this.parent.editModule.cellEditModule
                && !isNullOrUndefined(this.parent.editModule.cellEditModule.editedColumn))) {
                if (nextElement) {
                    if ($target.classList.contains('e-rowcell')) {
                        this.manageFocus($target as HTMLElement, 'remove', false);
                    } else {
                        this.manageFocus($target as HTMLElement, 'remove', true);
                    }
                    const fmodule: FocusStrategy = getValue('focusModule', this.parent.treeGrid.grid);
                    if ((nextElement.classList.contains('e-rowcell') && $target.nextElementSibling)
                        || $target.classList.contains('e-right-label-container')) {
                        const gridRowElement: any = this.resolveNextElement(
                            nextElement.parentElement.classList.contains('e-chart-row-cell'),
                            nextElement.parentElement.parentElement,
                            nextElement.parentElement
                        );
                        if (!$target.classList.contains('e-rowcell')) {
                            this.parent.treeGrid.grid.notify('key-pressed', e);
                        }
                        this.manageFocus(nextElement as HTMLElement, 'add', false);
                        fmodule.currentInfo.element = nextElement as HTMLElement;
                        fmodule.currentInfo.elementToFocus = nextElement as HTMLElement;
                        /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
                        fmodule.content.matrix.current = [(gridRowElement as any).rowIndex, (nextElement as any).cellIndex];

                    } else {
                        if (nextElement && (nextElement.classList.contains('e-toolbar-item') || nextElement.classList.contains('e-headercell')
                            || nextElement.classList.contains('e-rowcell'))) {
                            this.manageFocus($target as HTMLElement, 'remove', false);
                            if (!nextElement.classList.contains('e-toolbar-item')) {
                                this.manageFocus(nextElement as HTMLElement, 'add', false);
                            }
                            if ($target.classList.contains('e-treegrid')) {
                                e.preventDefault();
                            }
                        }
                        else {
                            this.manageFocus(nextElement as HTMLElement, 'add', true);
                        }
                    }
                    this.parent.focusModule.setActiveElement(nextElement as HTMLElement);
                }
            }
        }
    }
}
