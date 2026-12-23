import { createElement, formatUnit, KeyboardEventArgs, isNullOrUndefined, closest, addClass, removeClass, getValue } from '@syncfusion/ej2-base';
import { IGanttData, ITaskbarClickEventArgs, RecordDoubleClickEventArgs } from '../../base/interface';
import { ColumnModel } from '../../models/column';
import * as cls from '../../base/css-constants';
import { isAggregateRow } from '../../base/utils';
import { GanttChartHelpers } from './gantt-chart-helpers';

export class GanttChartInteraction extends GanttChartHelpers {

    public isExpandCollapseFromChart: boolean = false;
    public focusedRowIndex: number;
    public previousPinchDistance: number = 0;
    /**
     * Method to render top level containers in Gantt chart
     *
     * @returns {void} .
     * @private
     */
    public renderChartContainer(): void {
        this.chartElement = createElement('div', { id: this.parent.element.id + 'GanttChart', className: cls.ganttChart });
        this.parent.chartPane.appendChild(this.chartElement);
        this.renderTimelineContainer();
        this.renderBodyContainers();
        // render top level div header and content
        // Get timeline header from timeline class file and append to header div
        // render content div
        // Render scroll able div
        // Render container for all element like, table, weekend and holidays
        // Get rows element from rows renderer class
        // Get label related info label renderer class
        // Get baseline from baseline renderer class
        // Get weekend elements from weekend-holidays renderer class
    }
    // Recursively collects all child records in a hierarchy.
    private getHierarchyChildRecords(records: IGanttData[]): IGanttData[] {
        const hierarchyChildRecords: IGanttData[] = [];
        for (const record of records) {
            if (record.childRecords && record.childRecords.length > 0) {
                hierarchyChildRecords.push(record); // Include the current record
                this.collectHierarchyChildren(record.childRecords, hierarchyChildRecords);
            }
        }
        return hierarchyChildRecords;
    }
    // Calculates the total length from hierarchy children.
    protected calculateHierarchyChildLength(data: IGanttData): number {
        if (!data.childRecords || data.childRecords.length === 0) {
            return 0;
        }
        const hierarchyChildRecords: IGanttData[] = this.getHierarchyChildRecords(data.childRecords);
        let hierarchyChildDataLength: number = 0;
        for (const item of hierarchyChildRecords) {
            if (item.childRecords.length !== 0 && item.expanded) {
                hierarchyChildDataLength += item.childRecords.length;
            }
        }
        return hierarchyChildDataLength;
    }
    /**
     * @returns {void} .
     * @private
     */
    public updateWidthAndHeight(): void {
        if ((this.parent as any).enableDomVirtualization) {
            const contentH: number = this.parent.contentHeight || 0;
            if (contentH > 0) { this.chartBodyContent.style.height = contentH + 'px'; }
            if (!this.parent.enableTimelineVirtualization) {
                this.chartBodyContent.style.width = formatUnit(this.parent.timelineModule.totalTimelineWidth);
            }
        }
        //empty row height
        const emptydivHeight: number = 36;
        const emptyHeight: number = this.parent.contentHeight === 0 ? this.parent.flatData.length > 1 ? emptydivHeight : 0 :
            this.parent.contentHeight;
        const contentElement: HTMLElement = this.parent.element.getElementsByClassName('e-chart-scroll-container e-content')[0] as HTMLElement;
        if (emptyHeight >= contentElement['offsetHeight'] || this.parent.height === 'auto' || (contentElement['offsetHeight'] - emptyHeight) < emptydivHeight) {
            this.chartBodyContent.style.height = formatUnit(emptyHeight);
        } else {
            const scrollHeight: number =  this.parent.element.getElementsByClassName('e-chart-rows-container')[0]['offsetHeight'];
            if (contentElement['offsetHeight'] >= scrollHeight) {
                this.chartBodyContent.style.height = contentElement['offsetHeight'] - 17 + 'px';
            }
            else {
                this.chartBodyContent.style.height = contentElement['offsetHeight'] + 'px';
            }
        }        //let element: HTMLElement = this.chartTimelineContainer.querySelector('.' + cls.timelineHeaderTableContainer);
        // Handled zoomtofit horizontal scrollbar hide while performing different zooming levels in browser at virtualtimeline mode-Task(919516)
        if (this.parent.timelineModule.isZoomToFit && this.parent.enableTimelineVirtualization) {
            this.chartBodyContent.style.width = this.resolveNextElement(
                this.parent.enableTimelineVirtualization &&
                (this.parent.timelineModule.totalTimelineWidth > this.parent.element.offsetWidth * 3),
                formatUnit(this.parent.element.offsetWidth * 3),
                formatUnit(this.parent.timelineModule.totalTimelineWidth - this.parent.timelineModule['clientWidthDifference'])
            ) as string;
        }
        else {
            this.chartBodyContent.style.width = (this.parent.enableTimelineVirtualization
                && (this.parent.timelineModule.totalTimelineWidth > this.parent.element.offsetWidth * 3)) ?
                formatUnit(this.parent.element.offsetWidth * 3)
                : formatUnit(this.parent.timelineModule.totalTimelineWidth);
        }
        // To handle the width of chartbody element after zoomtofit action followed by vertical scroll actions
        if (this.parent.timelineModule.isZoomedToFit && this.parent.enableVirtualization) {
            const clientWidth: number = Math.abs(this.parent.timelineModule.totalTimelineWidth -
                this.parent.element.getElementsByClassName('e-chart-scroll-container e-content')[0].clientWidth);
            this.parent.ganttChartModule.chartBodyContent.style.width =
                formatUnit(this.parent.timelineModule.totalTimelineWidth - clientWidth);
        }
        this.setVirtualHeight();
        this.parent.notify('updateHeight', {});
        this.parent.updateGridLineContainerHeight();
        this.updateLastRowBottomWidth();
        // Ensure aggregate footer keeps the same timeline width as chart content.
        if (this.parent.aggregateModule && this.parent.aggregateModule.chartAggregateContainer) {
            const footerTable: HTMLTableElement = this.parent.aggregateModule.chartAggregateContainer.querySelector('table') as HTMLTableElement;
            if (footerTable) {
                const timelineWidth: number = this.parent.enableTimelineVirtualization ?
                    this.parent.timelineModule.wholeTimelineWidth : this.parent.timelineModule.totalTimelineWidth;
                footerTable.style.width = timelineWidth + 'px';
                const col: HTMLTableColElement | null = footerTable.querySelector('col');
                if (col) {
                    col.style.width = timelineWidth + 'px';
                }
            }
        }
    }
    /**
     * Click event handler in chart side
     *
     * @param {PointerEvent} e .
     * @returns {void} .
     */
    protected ganttChartMouseDown(e: PointerEvent | TouchEvent): void {
        let cancel: boolean = false;
        if ('touches' in e && e.type === 'touchstart' && e instanceof TouchEvent && e.touches && e.touches.length === 2) {
            // Calculate initial distance between two Pinch touch points
            this.initPinchDistance = this.calculatePinchDistance(e.touches[0], e.touches[1]);
            this.isPinching = true;
        }
        if (this.parent.allowTaskbarDragAndDrop && this.parent.editModule &&
            this.parent.editSettings.allowTaskbarEditing && !this.isPinching) {
            const editAction: string = this.parent.editModule.taskbarEditModule['getTaskBarAction'](e as PointerEvent);
            if (editAction === 'ChildDrag' || editAction === 'ParentDrag' || editAction === 'MilestoneDrag' || editAction === 'ManualParentDrag') {
                const args: Object = {
                    cancel: cancel,
                    data: this.getRecordByTaskBar(e.target as Element),
                    target: e.target,
                    chartRow: closest(e.target as Element, 'tr')
                };
                this.parent.trigger('rowDragStartHelper', args);
                cancel = args['cancel'];
            }
        }
        if (this.isTouchMoved) {
            this.isTouchMoved = false;
        }
        if (!cancel && !this.isPinching) {
            if ((e as PointerEvent).which !== 3 && this.parent.editSettings.allowTaskbarEditing) {
                this.parent.notify('chartMouseDown', e);
                this.parent.element.tabIndex = 0;
            }
            let isTaskbarEdited: boolean = false;
            if (this.parent.editSettings.allowTaskbarEditing && (this.parent.element.querySelector('.e-left-resize-gripper') || this.parent.element.querySelector('.e-left-connectorpoint-outer-div') )) {
                isTaskbarEdited = true;
            }
            if (!isTaskbarEdited || (e as PointerEvent).button === 2) {
                if (this.parent.editSettings.allowEditing && this.parent.treeGrid.element.getElementsByClassName('e-editedcell').length > 0) {
                    this.parent.treeGrid.endEdit();
                }
            }
        }
    }
    protected ganttChartMouseClick(e: PointerEvent): void {
        if (this.parent.autoFocusTasks) {
            this.scrollToTarget(e); /** Scroll to task */
        }
        this.parent.notify('chartMouseClick', e);
    }
    /**
     *
     * @param {PointerEvent} e .
     * @returns {void} .
     */
    protected scrollToTarget(e: PointerEvent): void {
        const row: Element = closest(e.target as Element, 'tr');
        if (row && this.parent.element.contains(row) &&
            (this.parent.element.querySelectorAll('.e-chart-rows-container')[0].contains(e.target as Element) ||
                this.parent.element.querySelectorAll('.e-gridcontent')[0].contains(e.target as Element)) &&
            this.parent.currentViewData.length > 0) {
            const rowIndex: number = getValue('rowIndex', closest(e.target as Element, 'tr'));
            const clickedRecord: IGanttData = this.parent.currentViewData[rowIndex as number];
            /* Aggregate rows have no ganttProperties; nothing to scroll to. */
            if (isNullOrUndefined(clickedRecord) || isAggregateRow(clickedRecord)) {
                return;
            }
            const dateObject: Date = clickedRecord.ganttProperties.startDate;
            const dateObjLeft: number = clickedRecord.ganttProperties.left;
            if (!isNullOrUndefined(dateObject)) {
                const left: number | {} = this.resolveNextElement(
                    !this.parent.enableTimelineVirtualization,
                    this.parent.dataOperation.getTaskLeft(
                        dateObject,
                        false,
                        this.parent.currentViewData[rowIndex as number].ganttProperties.calendarContext
                    ),
                    {}
                );
                if (this.parent.autoFocusTasks) {
                    if (this.parent.enableTimelineVirtualization) {
                        this.updateScrollLeft(dateObjLeft as number);
                    } else {
                        this.updateScrollLeft(left as number);
                    }
                }
            }
        }
    }
    /**
     * This event triggered when click on taskbar element
     *
     * @param {PointerEvent | KeyboardEventArgs} e .
     * @param {EventTarget} target .
     * @param {Element} taskbarElement .
     * @returns {void}
     */
    public onTaskbarClick(e: PointerEvent | KeyboardEventArgs, target: EventTarget, taskbarElement: Element): void {
        let rowIndex: number;
        const chartRow: Node = closest(target as Element, 'tr');
        if (!isNullOrUndefined(chartRow)) {
            rowIndex = getValue('rowIndex', chartRow);
        }
        const data: IGanttData = this.getRecordByTarget(e);
        const args: ITaskbarClickEventArgs = {
            data: data,
            taskbarElement: taskbarElement,
            rowIndex: rowIndex,
            target: target as Element
        };
        this.parent.trigger('onTaskbarClick', args);
    }
    /**
     *  Method trigger while perform mouse move action.
     *
     * @param {PointerEvent} e .
     * @returns {void} .
     * @private
     */
    protected ganttChartMove(e: PointerEvent | TouchEvent): void {
        if ('touches' in e && e.type === 'touchmove' && this.isPinching === true && e instanceof TouchEvent && e.touches && e.touches.length === 2) {
            // Calculate current distance between two touch points
            const currentPinchDistance: number = this.calculatePinchDistance(e.touches[0], e.touches[1]);
            if (Math.abs(this.previousPinchDistance - currentPinchDistance) > 15) {
                if (currentPinchDistance > this.previousPinchDistance) {
                    // Pinch out detected - Perform Zoom in
                    this.parent.timelineModule.processZooming(true);
                }
                else if (currentPinchDistance < this.previousPinchDistance) {
                    // Pinch in detected - Perform Zoom out
                    this.parent.timelineModule.processZooming(false);
                }
                this.previousPinchDistance = currentPinchDistance;
            }
        }
        if ('touches' in e && e instanceof TouchEvent && e.type === 'touchmove') {
            this.isTouchMoved = true;
        }
        if (this.parent.editSettings.allowTaskbarEditing && this.isPinching === false) {
            if (!this.parent.enableRtl && this.parent.element.getElementsByClassName('e-clone-taskbar').length > 0) {
                let xValue: number;
                if (e.type === 'touchmove' || e.type === 'touchstart' || e.type === 'touchend') {
                    xValue = e['changedTouches'][0].pageX;
                }
                else {
                    xValue = (e as PointerEvent).pageX;
                }
                if (xValue <= this.parent.getOffsetRect(this.parent.ganttChartModule.chartElement).left) {
                    return;
                }
            }
            this.parent.notify('chartMouseMove', e);
            if (!isNullOrUndefined(this.parent.taskFields.dependency) && this.parent.connectorLineEditModule) {
                this.parent.connectorLineEditModule.updateConnectorLineEditElement(e as PointerEvent);
            }
        }
    }
    /**
     * Double click handler for chart
     *
     * @param {PointerEvent} e .
     * @returns {void} .
     */
    protected doubleClickHandler(e: PointerEvent): void {
        const target: EventTarget = e.target;
        const row: Element = closest(target as Element, 'tr');
        const rowIndex: number = getValue('rowIndex', row);
        const rowData: IGanttData = this.parent.ganttChartModule.getRecordByTarget(e);
        if (this.parent.editSettings.allowEditing && this.parent.treeGrid.element.getElementsByClassName('e-editedcell').length > 0) {
            this.parent.treeGrid.endEdit();
        }
        this.parent.notify('chartDblClick', e);
        const args: RecordDoubleClickEventArgs = {
            row: row,
            rowData: rowData,
            rowIndex: rowIndex,
            target: target as Element
        };
        this.recordDoubleClick(args);
    }
    /**
     * @returns {void} .
     * @param {object} args .
     * @private
     */
    public collapsedGanttRow(args: object): void {
        let record: IGanttData;
        if (this.parent.loadChildOnDemand && this.parent.taskFields.hasChildMapping) {
            record = this.parent.currentViewData.filter((item: IGanttData) => item.ganttProperties[this.parent.taskFields.id] === args['data'][this.parent.taskFields.id])[0];
        } else {
            record = getValue('data', args);
        }
        if ((isNullOrUndefined(args['gridRow']) && this.parent.enableVirtualization) || isNullOrUndefined(args['chartRow'])) {
            if (record) {
                record.expanded = false;
            }
            return;
        }
        if (this.isExpandCollapseFromChart) {
            this.expandCollapseChartRows('collapse', getValue('chartRow', args), record, null);
            const idField: string = this.parent.taskFields.id;
            if (this.parent.loadChildOnDemand && this.parent.taskFields.hasChildMapping) {
                const gridRec: Object = this.parent.treeGrid.getCurrentViewRecords().filter(function (item: Object): boolean { return item[idField as string] === args['data'][idField as string]; })[0];
                this.parent.treeGrid.collapseRow(getValue('gridRow', args), gridRec);
            }
            else {
                this.parent.treeGrid.collapseRow(getValue('gridRow', args), record);
            }
            this.isExpandCollapseFromChart = false;
        } else {
            this.expandCollapseChartRows('collapse', getValue('chartRow', args), record, null);
        }
        if (this.parent.enableMultiTaskbar) {
            this.parent.chartRowsModule.refreshRecords([record], true);
        }
        getValue('chartRow', args).setAttribute('aria-expanded', 'false');
    }
    /**
     * @returns {void} .
     * @param {object} args .
     * @private
     */
    public expandedGanttRow(args: object): void {
        let record: IGanttData;
        if (this.parent.loadChildOnDemand && this.parent.taskFields.hasChildMapping) {
            record = this.parent.currentViewData.filter((item: IGanttData) => item.ganttProperties.taskId === args['data'][this.parent.taskFields.id])[0];
        } else {
            record = getValue('data', args);
        }
        if ((isNullOrUndefined(args['gridRow']) && this.parent.enableVirtualization) || isNullOrUndefined(args['chartRow'])) {
            if (record) {
                record.expanded = true;
            }
            return;
        }
        if (this.isExpandCollapseFromChart) {
            this.expandCollapseChartRows('expand', getValue('chartRow', args), record, null);
            const idField: string = this.parent.taskFields.id;
            if (this.parent.loadChildOnDemand && this.parent.taskFields.hasChildMapping) {
                const gridRec: Object = this.parent.treeGrid.getCurrentViewRecords().filter(function (item: IGanttData): boolean { return item[idField as string] === args['data'][idField as string]; })[0];
                this.parent.treeGrid.expandRow(getValue('gridRow', args), gridRec);
            }
            else {
                this.parent.treeGrid.expandRow(getValue('gridRow', args), record);
            }
            this.isExpandCollapseFromChart = false;
        } else {
            if (!this.parent.isExpandCollapseLevelMethod) {
                this.expandCollapseChartRows('expand', getValue('chartRow', args), record, null);
            }
            this.parent.isExpandCollapseLevelMethod = false;
        }
        if (this.parent.enableMultiTaskbar) {
            this.parent.chartRowsModule.refreshRecords([record], true);
        }
        getValue('chartRow', args).setAttribute('aria-expanded', 'true');
    }
    /**
     * On expand collapse operation row properties will be updated here.
     *
     * @param {string} action .
     * @param {Node} rowElement .
     * @param {IGanttData} record .
     * @param {boolean} isChild .
     * @returns {void} .
     * @private
     */
    private expandCollapseChartRows(action: string, rowElement: Node, record: IGanttData, isChild: boolean): void {
        let displayType: string;
        if (action === 'expand') {
            displayType = 'table-row';
            if (!isChild) {
                record.expanded = true;
            }
            const targetElement: NodeListOf<Element> = (rowElement as HTMLElement).querySelectorAll('.e-row-collapse');
            for (let t: number = 0; t < targetElement.length; t++) {
                addClass([targetElement[t as number]], 'e-row-expand');
                removeClass([targetElement[t as number]], 'e-row-collapse');
            }
        } else if (action === 'collapse') {
            displayType = 'none';
            if (!isChild) {
                record.expanded = false;
            }
            const targetElement: NodeListOf<Element> = (rowElement as HTMLElement).querySelectorAll('.e-row-expand');
            for (let t: number = 0; t < targetElement.length; t++) {
                addClass([targetElement[t as number]], 'e-row-collapse');
                removeClass([targetElement[t as number]], 'e-row-expand');
            }
        }
        if (!this.parent.enableVirtualization && !(this.parent as any).enableDomVirtualization) {
            const childRecords: IGanttData[] = record.childRecords;
            const chartRows: NodeListOf<Element> = this.getChartRows();
            const rows: HTMLElement[] = [];
            for (let i: number = 0; i < chartRows.length; i++) {
                if ((<HTMLElement>chartRows[i as number]).classList.contains(
                    'gridrowtaskId' +
                    record.ganttProperties.rowUniqueID +
                    'level' +
                    (record.level + 1)
                )
                ) {
                    rows.push(<HTMLElement>chartRows[i as number]);
                }
            }
            for (let i: number = 0; i < rows.length; i++) {
                rows[i as number].style.display = displayType;
                if (!isNullOrUndefined(childRecords[i as number]) && childRecords[i as number].childRecords &&
                    childRecords[i as number].childRecords.length &&
                    (action === 'collapse' ||
                        childRecords[i as number].expanded ||
                        this.isExpandAll)
                ) {
                    this.expandCollapseChartRows(
                        action,
                        rows[i as number],
                        childRecords[i as number],
                        true
                    );
                }
            }
        }
    }
    // Triggers while perform ctrl+mouse wheel Pinch IN/OUT actions
    protected onWheelZoom(e: WheelEvent): void {
        if (e.ctrlKey) {
            e.preventDefault();
            const zoomIn1: boolean = e.deltaY < 0;
            // Differentiating between touchpad and mouse wheel
            const isTouchpad: boolean = this.isTouchpad(e.deltaY);
            this.updateDebounceTimeout();
            this.debounceTimeout = setTimeout(function (): void {
                this.performZoomCheck(e.deltaY, zoomIn1, isTouchpad);
            }.bind(this), 100);
        }
    }
    /**
     * To get record by taskbar element.
     *
     * @param {Element} target .
     * @returns {IGanttData} .
     * @private
     */
    public getRecordByTaskBar(target: Element): IGanttData {
        const item: IGanttData = this.parent.flatData[this.getIndexByTaskBar(target)];
        return item;
    }
    protected updateElement(next: Element, currentColumn: ColumnModel, isTab: boolean, isInEditedState: boolean, row: IGanttData): Element {
        if (this.parent.ganttColumns[parseInt(next.getAttribute('aria-colindex'), 10) - 1].field === this.parent.taskFields.progress) {
            let rowIndex: number = row.index;
            do {
                if (row.hasChildRecords) {
                    next = this.getNextElement(next as Element, isTab, isInEditedState) as Element;
                }
                currentColumn = this.parent.ganttColumns[parseInt((next as Element).getAttribute('aria-colindex'), 10) - 1];
                rowIndex = this.parent.treeGrid.getRows().indexOf(next.parentElement as HTMLTableRowElement);
            } while (!currentColumn.allowEditing);
            this.parent.treeGrid.saveCell();
            this.parent.treeGrid.editCell(rowIndex, this.parent.ganttColumns[parseInt(next.getAttribute('aria-colindex'), 10) - 1].field);
        }
        return next;
    }
    /**
     * Get next/previous sibling element.
     *
     * @param {Element} $target .
     * @param {boolean} isTab .
     * @param {boolean} isInEditedState .
     * @returns {Element | string} .
     */
    protected getNextElement($target: Element, isTab: boolean, isInEditedState: boolean): Element | string {
        let nextElement: Element = isTab ? $target.nextElementSibling : $target.previousElementSibling;
        if ($target.parentElement.classList.contains('e-taskbar-main-container')) {
            if (this.parent.labelSettings.rightLabel && isTab) {
                return $target.parentElement.nextElementSibling;
            }
            else if (!isTab && this.parent.labelSettings.leftLabel) {
                return $target.parentElement.previousElementSibling;
            }
        }
        while (nextElement && nextElement.parentElement.classList.contains('e-row')) {
            if (!nextElement.matches('.e-hide') && !nextElement.matches('.e-rowdragdrop')) {
                return nextElement;
            }
            nextElement = isTab ? nextElement.nextElementSibling : nextElement.previousElementSibling;
        }
        if (!isNullOrUndefined(nextElement) && (nextElement.classList.contains('e-taskbar-main-container')
            || nextElement.classList.contains('e-right-connectorpoint-outer-div'))) {
            const record: IGanttData = this.parent.currentViewData[this.focusedRowIndex];
            if (!isNullOrUndefined(record) && !isNullOrUndefined(record.ganttProperties)
                && !isNullOrUndefined(record.ganttProperties.segments) && record.ganttProperties.segments.length > 0) {
                nextElement = this.resolveNextElement(
                    nextElement.classList.contains('e-right-connectorpoint-outer-div'),
                    nextElement.parentElement.nextElementSibling,
                    nextElement.getElementsByClassName('e-gantt-child-taskbar-inner-div')[0]
                ) as Element;
            }
        }
        if (this.validateNextElement(nextElement)) {
            return nextElement;
        } else {
            let rowIndex: number = -1;
            let rowElement: Element = null;
            let childElement: Element | string;
            if ($target.classList.contains('e-rowcell') && isInEditedState && this.parent.editSettings.allowNextRowEdit) {
                /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
                rowIndex = ($target.parentElement as any).rowIndex;
                rowElement = this.getNextRowElement(rowIndex, isTab, true);
                childElement = this.getChildElement(rowElement, isTab);
                return childElement;
            } else if ($target.classList.contains('e-rowcell')) {
                /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
                rowIndex = ($target.parentElement as any).rowIndex;
                if (isTab) {
                    rowElement = this.parent.getRowByIndex(rowIndex);
                    // T-19: null-guard — row may be off-screen in DOM virt mode.
                    if (!rowElement) { return null; }
                    if (this.parent.treeGrid.element.getElementsByClassName('e-editedcell').length > 0) {
                        rowElement = this.getNextRowElement(rowIndex, isTab, true);
                        const childElement: Element | string = this.getChildElement(rowElement, isTab);
                        return childElement;
                    }
                    else {
                        if (this.validateNextElement(rowElement, 'e-left-label-container')) {
                            return rowElement.getElementsByClassName('e-left-label-container')[0];
                        } else if (this.validateNextElement(rowElement, 'e-taskbar-main-container')) {
                            return rowElement.getElementsByClassName('e-taskbar-main-container')[0];
                        } else if (this.validateNextElement(rowElement, 'e-right-label-container')) {
                            return rowElement.getElementsByClassName('e-right-label-container')[0];
                        }
                    }
                } else {
                    rowElement = this.getNextRowElement(rowIndex, isTab, false);
                    if (this.validateNextElement(rowElement, 'e-right-label-container')) {
                        return rowElement.getElementsByClassName('e-right-label-container')[0];
                    } else if (this.validateNextElement(rowElement, 'e-taskbar-main-container')) {
                        return rowElement.getElementsByClassName('e-taskbar-main-container')[0];
                    } else if (this.validateNextElement(rowElement, 'e-left-label-container')) {
                        return rowElement.getElementsByClassName('e-left-label-container')[0];
                    }
                }
            } else if ($target.parentElement.classList.contains('e-chart-row-cell') ||
                $target.parentElement.parentElement.classList.contains('e-chart-row-cell')) {
                /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
                rowIndex = (closest($target, '.e-chart-row') as any).rowIndex;
                if (isTab) {
                    // if (!isTab && this.parent.virtualScrollModule && this.parent.enableVirtualization) {
                    //     /* eslint-disable-next-line */
                    //     const rowRecord: IGanttData = this.parent.currentViewData[rowIndex];
                    //     rowIndex = this.parent.flatData.indexOf(rowRecord);
                    // }
                    rowElement = this.getNextRowElement(rowIndex, isTab, true);
                } else {
                    rowElement = this.parent.treeGrid.getRows()[rowIndex as number];
                }
                const childElement : Element | string = this.getChildElement(rowElement, isTab);
                return childElement;
            }
            nextElement = $target;
        }
        return null;
    }
}
