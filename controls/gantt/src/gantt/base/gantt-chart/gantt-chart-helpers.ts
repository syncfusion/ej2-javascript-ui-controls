import { Gantt } from '../../base/gantt';
import { createElement, formatUnit, KeyboardEvents, KeyboardEventArgs, isNullOrUndefined, closest, addClass, removeClass, getValue } from '@syncfusion/ej2-base';
import { ChartScroll } from '../../actions/chart-scroll';
import { IGanttData, RecordDoubleClickEventArgs, IMouseMoveEventArgs, IIndicator } from '../../base/interface';
import { TooltipEventArgs } from '@syncfusion/ej2-popups';
import { CriticalPath } from '../../actions/critical-path';
import * as cls from '../../base/css-constants';

export class GanttChartHelpers {

    protected parent: Gantt;
    public chartElement: HTMLElement;
    public chartTimelineContainer: HTMLElement;
    public chartBodyContainer: HTMLElement;
    public chartBodyContent: HTMLElement;
    public scrollElement: HTMLElement;
    public scrollObject: ChartScroll;
    public isExpandAll: boolean = false;
    public isCollapseAll: boolean = false;
    protected isTouchMoved: boolean = false;
    protected focusedElement: HTMLElement;
    public debounceTimeoutNext: number = 0;
    public debounceTimeout: number = 0;
    protected isGanttElement: boolean = false;
    public keyboardModule: KeyboardEvents;
    public targetElement: Element;
    protected initPinchDistance: number;
    protected isPinching: boolean = false;
    protected preventScrollIntoView: boolean = false;
    /**
     * method to render timeline, holidays, weekends at load time
     *
     * @returns {void} .
     */
    protected renderInitialContents(): void {
        this.parent.ganttChartModule.chartTimelineContainer.innerHTML = '';
        this.parent.timelineModule.createTimelineSeries();
    }
    protected getTopValue(currentRecord: IGanttData): number {
        const updatedRecords: IGanttData[] = this.parent.expandedRecords;
        let recordIndex: number = updatedRecords.indexOf(currentRecord);
        if (currentRecord.parentItem && recordIndex === -1) {
            const nestedParent: IGanttData = this.parent.getRecordByID(currentRecord.parentItem.taskId);
            recordIndex = updatedRecords.indexOf(nestedParent);
        }
        if (!currentRecord.expanded ) {
            return (recordIndex * this.parent.rowHeight);
        }
        return ((recordIndex + 1) * this.parent.rowHeight);
    }
    // Helper function to append children records to the list.
    protected collectHierarchyChildren(records: IGanttData[], accumulator: IGanttData[]): void {
        for (const record of records) {
            if (record.childRecords && record.childRecords.length > 0) {
                accumulator.push(record);
                this.collectHierarchyChildren(record.childRecords, accumulator);
            }
        }
    }
    // Calculates height when the row is collapsed.
    protected calculateCollapsedRowHeight(heightDifference: number): number {
        return this.parent.rowHeight - heightDifference;
    }
    // Calculates height when the row is expanded and incorporates child records.
    protected calculateExpandedRowHeight(childLength: number, hierarchyChildLength: number, heightDifference: number): number {
        return ((childLength + hierarchyChildLength) * this.parent.rowHeight) - heightDifference;
    }
    /**
     * @returns {void} .
     * @private
     */
    public renderTimelineContainer(): void {
        this.chartTimelineContainer =
            createElement('div', { className: cls.timelineHeaderContainer });
        if (this.parent.enableRtl) {
            this.chartTimelineContainer.style.borderLeftWidth = '1px';
            this.chartTimelineContainer.style.borderRightWidth = '0px';
        }
        this.chartTimelineContainer.setAttribute('role', 'presentation');
        this.chartElement.appendChild(this.chartTimelineContainer);
    }
    /**
     * initiate chart container
     *
     * @returns {void} .
     */
    protected renderBodyContainers(): void {
        this.chartBodyContainer = createElement('div', { className: cls.chartBodyContainer });
        if (this.parent.enableHover) {
            this.chartBodyContainer.classList.add('e-chart-row-hover');
        }
        this.chartElement.appendChild(this.chartBodyContainer);
        this.scrollElement = createElement('div', {
            className: cls.chartScrollElement + ' ' + cls.scrollContent, styles: 'position:relative;'
        });
        this.chartBodyContainer.appendChild(this.scrollElement);
        this.chartBodyContent = createElement('div', { className: cls.chartBodyContent, styles: 'position:relative; overflow:hidden ' });
        if (this.parent.virtualScrollModule && this.parent.enableVirtualization || this.parent.enableTimelineVirtualization) {
            this.parent.ganttChartModule.virtualRender.renderWrapper();
        } else {
            this.scrollElement.appendChild(this.chartBodyContent);
        }

        // this.parent.chartRowsModule.createChartTable();
        this.scrollObject = new ChartScroll(this.parent);
        if ((this.parent as any).enableDomVirtualization && (this.parent as any).domVirtualizationModule) {
            this.scrollObject.updateVirtualScrollbarHeight();
        }
        //this.scrollObject.setWidth(this.chartProperties.width);
        let toolbarHeight: number = 0;
        if (!isNullOrUndefined(this.parent.toolbarModule) && !isNullOrUndefined(this.parent.toolbarModule.element)) {
            toolbarHeight = this.parent.toolbarModule.element.offsetHeight;
        }
        const aggregateHeight: number = this.parent.aggregateModule ? this.parent.aggregateModule.chartAggregateHeight : 0;

        // Aggregate footer: a non-data-driven fixed row that stays visible while vertically scrolling.
        // It is kept outside the virtual wrapper so it does not translate with virtualized rows.
        if (this.parent.aggregateModule) {
            this.parent.aggregateModule.chartAggregateContainer = createElement('div', {
                className: 'e-chart-aggregate-footer-container',
                styles: 'position: relative; z-index: 2; width: 100%; background: inherit; pointer-events: none; height: 0px;'
            });
            this.chartBodyContainer.appendChild(this.parent.aggregateModule.chartAggregateContainer);
        }
        this.scrollObject.
            setHeight(this.parent.ganttHeight - this.chartTimelineContainer.offsetHeight - toolbarHeight - aggregateHeight);
    }
    protected setVirtualHeight(): void {
        if (this.parent.virtualScrollModule && this.parent.enableVirtualization) {
            const wrapper: HTMLElement = getValue('virtualTrack', this.parent.ganttChartModule.virtualRender);
            wrapper.style.height = (this.parent.treeGrid.element.getElementsByClassName('e-virtualtrack')[0] as HTMLElement).style.height;
            const wrapper1: HTMLElement = getValue('wrapper', this.parent.ganttChartModule.virtualRender);
            const treegridVirtualHeight: string = (this.parent.treeGrid.element.getElementsByClassName('e-virtualtable')[0] as HTMLElement).style.transform;
            const virtualTable: string = (document.getElementsByClassName('e-virtualtable')[1] as HTMLElement).style.transform;
            if (this.parent.enableTimelineVirtualization) {
                let translateXValue: string;
                // eslint-disable-next-line no-useless-escape
                const transformRegex: RegExp = /translate(?:3d)?\(([^\)]+)\)/;
                if (virtualTable !== '') {
                    const match: RegExpMatchArray = virtualTable.match(/translate.*\((.+)\)/);
                    translateXValue = match ? match[1].split(', ')[0] : '0px';
                }
                else {
                    const chartTransform: string = (this.parent.ganttChartModule.scrollElement.getElementsByClassName('e-virtualtable')[0] as HTMLElement).style.transform;
                    const match: RegExpMatchArray = chartTransform.match(transformRegex);
                    translateXValue = match ? match[1].split(',')[0].trim() : '0px';
                }
                const match: RegExpMatchArray = treegridVirtualHeight.match(transformRegex);
                const parts: string[] = match ? match[1].split(',') : [];
                const translateYValue: string = parts.length > 1 ? parts[1].trim() : '0px';
                wrapper1.style.transform = `translate3d(${translateXValue}, ${translateYValue}, 0px) translateZ(0)`;
            }
            else {
                wrapper1.style.transform = treegridVirtualHeight;
            }
        }
    }
    /**
     * Method to update bottom border for chart rows
     *
     * @returns {void} .
     */
    public updateLastRowBottomWidth(): void {
        if (this.parent.currentViewData.length > 0 && this.parent.height !== 'auto') {
            const expandedRecords: IGanttData[] = this.parent.virtualScrollModule && this.parent.enableVirtualization ?
                this.parent.currentViewData : this.parent.expandedRecords;
            const lastExpandedRow: IGanttData = expandedRecords[expandedRecords.length - 1];
            const lastExpandedRowIndex: number = this.parent.currentViewData.indexOf(lastExpandedRow);
            const lastRow: HTMLElement = this.parent.getRowByIndex(lastExpandedRowIndex);
            const table: Element = this.parent.chartRowsModule.ganttChartTableBody;
            if (table.querySelectorAll('.e-chart-row-cell.e-chart-row-border.e-lastrow')) {
                removeClass(table.querySelectorAll('.e-chart-row-cell.e-chart-row-border.e-lastrow'), 'e-lastrow');
            }
            if ((this.parent as any).enableDomVirtualization) {
                const contentH: number = this.parent.contentHeight || 0;
                if (contentH > 0) { this.chartBodyContent.style.height = contentH + 'px'; }
            } else if (this.chartBodyContent.clientHeight < this.chartBodyContainer.clientHeight) {
                if (lastRow) {
                    addClass(lastRow.querySelectorAll('td'), 'e-lastrow');
                    const emptydivHeight: number = 36;
                    const divHeight: number = this.parent.flatData.length > 1 ? emptydivHeight : 0;
                    const emptyHeight: number = this.parent.contentHeight === 0 ? divHeight :
                        this.parent.contentHeight;
                    const contentElement: HTMLElement = this.parent.element.getElementsByClassName('e-chart-scroll-container e-content')[0] as HTMLElement;
                    if (emptyHeight >= contentElement['offsetHeight'] || (contentElement['offsetHeight'] - emptyHeight) < emptydivHeight) {
                        this.chartBodyContent.style.height = formatUnit(emptyHeight);
                    } else {
                        const scrollHeight: number =  this.parent.element.getElementsByClassName('e-chart-rows-container')[0]['offsetHeight'];
                        if (contentElement['offsetHeight'] >= scrollHeight) {
                            this.chartBodyContent.style.height = contentElement['offsetHeight'] - 17 + 'px';
                        }
                        else {
                            this.chartBodyContent.style.height = contentElement['offsetHeight'] + 'px';
                        }
                    }
                }
            }
        }
    }
    protected calculatePinchDistance(touch1: Touch, touch2: Touch): number {
        const dx: number = touch2.clientX - touch1.clientX;
        const dy: number = touch2.clientY - touch1.clientY;
        return Math.sqrt(dx * dx + dy * dy);
    }
    /**
     * To focus selected task in chart side
     *
     * @param {number} scrollLeft .
     * @returns {void} .
     * @private
     */
    public updateScrollLeft(scrollLeft: number): void {
        scrollLeft = scrollLeft > 0 ? scrollLeft : 0;
        scrollLeft = this.scrollElement.scrollWidth <= scrollLeft ? this.scrollElement.scrollWidth : scrollLeft;
        if ((this.scrollElement.offsetWidth + this.parent.ganttChartModule.scrollElement.scrollLeft) < scrollLeft
            || (this.scrollElement.scrollLeft > scrollLeft)) {
            this.scrollObject.setScrollLeft(scrollLeft - 50, this.parent.enableRtl ? -1 : 0);
        }
        //  this.parent.ganttChartModule.scrollObject.updateLeftPosition();
    }
    /**
     *  Method trigger while perform mouse up action.
     *
     * @param {PointerEvent} e .
     * @returns {void}
     * @private
     */
    protected mouseUp(e: PointerEvent): void {
        if (e.type === 'touchend') {
            this.initPinchDistance = null;
            this.isPinching = false;
        }
        if (!isNullOrUndefined(this.parent.editModule) && !isNullOrUndefined(this.parent.editModule.taskbarEditModule)){
            this.parent.editModule.taskbarEditModule.removeFalseLine(false);
        }
        const resizeCheck: HTMLElement = this.parent.element.querySelector('.e-taskbar-resize-div');
        if (!isNullOrUndefined(resizeCheck)) {
            resizeCheck.remove();
        }
        if (this.parent.allowTaskbarDragAndDrop && this.parent.editModule && this.parent.editModule.taskbarEditModule) {
            this.parent.editModule.taskbarEditModule['previousLeftValue'] = 0;
        }
        if (this.parent.allowRowDragAndDrop) {
            const ganttDragElemet: HTMLElement = this.parent.element.querySelector('.e-ganttdrag');
            if (ganttDragElemet) {
                ganttDragElemet.remove();
            }
        }
        if (!this.isGanttElement) {
            this.parent.notify('chartMouseUp', e);
        }
        this.isGanttElement = false;
        this.isTouchMoved = false;
    }
    /**
     *  Method trigger while perform mouse leave action.
     *
     * @param {PointerEvent} e .
     * @returns {void} .
     * @private
     */
    protected ganttChartLeave(e: PointerEvent): void {
        if (this.parent.editSettings.allowTaskbarEditing) {
            this.parent.notify('chartMouseLeave', e);
        }
    }
    /**
     *  Method trigger while perform right click action.
     *
     * @param {PointerEvent} e .
     * @returns {void} .
     * @private
     */
    protected contextClick(e: PointerEvent): void {
        if (this.parent.allowFiltering && this.parent.filterModule) {
            this.parent.filterModule.closeFilterOnContextClick(e.srcElement as Element);
        }
        if (this.parent.element.querySelectorAll('.e-focused').length > 0) {
            this.parent.element.querySelectorAll('.e-focused').forEach(function (el: Element): void {
                el.classList.remove('e-focused');
            });
        }
        if (this.parent.allowTaskbarDragAndDrop) {
            const Check: HTMLElement = this.parent.chartPane.querySelector('.e-clone-taskbar');
            if (!isNullOrUndefined(Check)) {
                const clonetbody: HTMLElement = Check.parentElement;
                const cloneTable: HTMLElement = clonetbody.parentElement;
                cloneTable.remove();
            }
        }
    }
    /**
     * Method to trigger while perform mouse move on Gantt.
     *
     * @param {PointerEvent} e .
     * @returns {void} .
     * @private
     */
    public mouseMoveHandler(e: PointerEvent): void {
        if ((this.parent.flatData.length ||
            (<HTMLElement>e.target).classList.contains('e-header-cell-label') ||
            (<HTMLElement>e.target).classList.contains('e-headercell')) && !isNullOrUndefined(this.parent.onMouseMove)) {
            const target: EventTarget = e.target;
            const args: IMouseMoveEventArgs = { originalEvent: e };
            const element: Element = closest((<HTMLElement>target), '.e-chart-row-cell,.e-connector-line-container,' +
                '.e-event-markers,.e-header-cell-label,.e-rowcell,.e-headercell,.e-indicator-span');
            if (element) {
                let rowData: IGanttData;
                const rowElement: Element = closest((<HTMLElement>target), '.e-rowcell,.e-chart-row-cell');
                const columnElement: Element = closest((<HTMLElement>target), '.e-rowcell,.e-headercell');
                if (rowElement) {
                    rowData = this.parent.ganttChartModule.getRecordByTarget(e);
                    args.data = rowData;
                }
                if (columnElement) {
                    const cellIndex: number = getValue('cellIndex', columnElement);
                    args.column = this.parent.treeGrid.columns[cellIndex as number];
                }
                if (closest((<HTMLElement>target), '.e-indicator-span')) {
                    let index: number = 0;
                    const indicators: IIndicator[] = rowData.ganttProperties.indicators;
                    if (indicators.length > 1) {
                        for (index = 0; index < indicators.length; index++) {
                            if (indicators[index as number].name === ((<HTMLElement>element).innerText).trim()) {
                                break;
                            }
                        }
                    }
                    args.indicator = indicators[index as number];
                }
                if (closest((<HTMLElement>target), '.e-connector-line-container')) {
                    const obj: TooltipEventArgs = {} as TooltipEventArgs;
                    obj.target = element as HTMLElement;
                    args.predecessor = this.parent.tooltipModule.getPredecessorTooltipData(obj);
                }
                if (closest((<HTMLElement>target), '.e-event-markers')) {
                    const obj: TooltipEventArgs = {} as TooltipEventArgs;
                    obj.target = element as HTMLElement;
                    args.eventMarkers = this.parent.tooltipModule.getMarkerTooltipData(obj);
                }
                if ((<HTMLElement>target).classList.contains('e-header-cell-label')) {
                    args.date = new Date((<HTMLElement>target).dataset.content);
                }
            }
            this.parent.trigger('onMouseMove', args);
        }
    }
    /**
     * To trigger record double click event.
     *
     * @param {RecordDoubleClickEventArgs} args .
     * @returns {void} .
     * @private
     */
    public recordDoubleClick(args: RecordDoubleClickEventArgs): void {
        this.parent.trigger('recordDoubleClick', args);
    }
    /**
     * @param {PointerEvent | KeyboardEventArgs} e .
     * @returns {IGanttData} .
     * @private
     */
    public getRecordByTarget(e: PointerEvent | KeyboardEventArgs): IGanttData {
        let ganttData: IGanttData;
        let row: Element = closest(e.target as Element, 'div.' + cls.taskBarMainContainer);
        if (!isNullOrUndefined(row)) {
            const id: string = row.getAttribute('rowUniqueId');
            ganttData = this.parent.getRecordByID(id);
        } else {
            row = closest(e.target as Element, 'tr');
            if (row) {
                const rowIndex: number = getValue('rowIndex', closest(e.target as Element, 'tr'));
                if (this.parent.enableDomVirtualization && this.parent.domVirtualizationModule) {
                    const storedTop: number = (this.parent.ganttChartModule.scrollObject as any).currentScrollTop ||
                        (this.parent.ganttChartModule.scrollObject as any).previousScroll.top;
                    const result: { records: IGanttData[], startIndex: number } =
                        this.parent.domVirtualizationModule.getVisibleRecordsFromScroll(storedTop);
                    ganttData = result.records[rowIndex as number];
                } else {
                    ganttData = this.parent.currentViewData[rowIndex as number];
                }
            }
        }
        return ganttData;
    }
    /**
     * To get gantt chart row elements
     *
     * @returns {NodeListOf<Element>} .
     * @private
     */
    public getChartRows(): NodeListOf<Element> {
        if (document.getElementById(this.parent.element.id + 'GanttTaskTableBody') !== null) {
            return document.getElementById(this.parent.element.id + 'GanttTaskTableBody').querySelectorAll('.e-chart-row');
        } else {
            return null;
        }
    }
    /**
     * @returns {void} .
     * @private
     */
    public reRenderConnectorLines(): void {
        this.parent.connectorLineModule.dependencyViewContainer.innerHTML = '';
        this.parent.connectorLineIds = [];
        this.parent.updatedConnectorLineCollection = [];
        if (this.parent.taskFields.dependency) {
            // T-14: when DOM virt is enabled, pass the visible-row record window so
            // createConnectorLinesCollection skips connectors outside the visible range.
            let visibleRecords: any[] | undefined;
            if ((this.parent as any).enableDomVirtualization && (this.parent as any).domVirtualizationModule) {
                const storedTop2: number = (this.parent.ganttChartModule.scrollObject as any).currentScrollTop ||
                    (this.parent.ganttChartModule.scrollObject as any).previousScroll.top;
                const result: { records: any[], startIndex: number } =
                    (this.parent as any).domVirtualizationModule.getVisibleRecordsFromScroll(storedTop2);
                visibleRecords = result.records.length > 0 ? result.records : undefined;
            }
            this.parent.predecessorModule.createConnectorLinesCollection(visibleRecords);
            this.parent.connectorLineModule.renderConnectorLines(this.parent.updatedConnectorLineCollection);
        }
        const criticalModule: CriticalPath = this.parent.criticalPathModule;
        if (this.parent.enableCriticalPath && criticalModule && criticalModule.criticalPathCollection) {
            criticalModule.criticalConnectorLine(criticalModule.criticalPathCollection, criticalModule.detailPredecessorCollection, true,
                                                 criticalModule.predecessorCollectionTaskIds);
        }
    }
    /**
     * Public method to expand or collapse all the rows of Gantt
     *
     * @returns {void}
     * @param {string} action .
     * @private
     */
    public expandCollapseAll(action: string): void {
        if (action === 'expand') {
            this.isExpandAll = true;
            this.parent.treeGrid.expandAll();
        } else {
            this.isCollapseAll = true;
            this.parent.treeGrid.collapseAll();
            if (this.isCollapseAll && !this.parent.allowTaskbarOverlap
                && !(this.parent as any).enableDomVirtualization) {
                const treeGridContentHeight: number = this.parent.enableRtl ? this.parent['element'].getElementsByClassName('e-content')[2].children[0]['offsetHeight'] :
                    this.parent['element'].getElementsByClassName('e-content')['offsetHeight'];
                this.parent.contentHeight = treeGridContentHeight;
                document.getElementsByClassName('e-chart-rows-container')[0]['style'].height = this.parent.contentHeight + 'px';
            }
        }
        this.isExpandAll = false;
        this.isCollapseAll = false;
        if ((this.parent as any).enableDomVirtualization && this.parent.chartRowsModule) {
            (this.parent as any).currentViewData = this.parent.getExpandedRecords(this.parent.currentViewData);
            this.parent.updateContentHeight();
            // Clamp virtual scrollbar to a valid range so the first repaint after
            // collapseAll/expandAll starts from a clean state.
            const vScrollbar: HTMLElement = this.scrollObject && (this.scrollObject as any).virtualScrollbar;
            if (vScrollbar) {
                const totalRows: number = ((this.parent as any).currentViewData as any[]).length;
                const rowH: number = (this.parent.rowHeight as number) || 36;
                const maxTop: number = Math.max(0, totalRows * rowH - vScrollbar.clientHeight);
                vScrollbar.scrollTop = Math.min(vScrollbar.scrollTop, maxTop);
            }
            (this.parent.chartRowsModule as any).clearDomVirtPool();
            this.parent.chartRowsModule.refreshGanttRows();
            if (this.parent.predecessorModule && this.parent.taskFields.dependency) {
                this.reRenderConnectorLines();
            }
        }
    }
    /**
     * Public method to expand particular level of rows.
     *
     * @returns {void} .
     * @param {number} level .
     * @private
     */
    public expandAtLevel(level: number): void {
        this.parent.treeGrid.expandAtLevel(level);
    }
    /**
     * Public method to collapse particular level of rows.
     *
     * @returns {void} .
     * @param {number} level .
     * @private
     */
    public collapseAtLevel(level: number): void {
        if (this.parent.enableVirtualization) {
            this.parent.isExpandCollapseLevelMethod = true;
        }
        this.parent.treeGrid.collapseAtLevel(level);
    }
    protected isTouchpad(deltaY: number): boolean {
        return Math.abs(deltaY) < 75;
    }
    protected updateDebounceTimeout(): void {
        if (this.debounceTimeout) {
            if (((this.debounceTimeoutNext + 20) > this.debounceTimeout)) {
                clearTimeout(this.debounceTimeout);
            }
            if ((this.debounceTimeoutNext + 20) <= this.debounceTimeout) {
                this.debounceTimeoutNext = this.debounceTimeout;
            }
        }
    }
    protected performZoomCheck(deltaY: number, zoomIn: boolean, isTouchpad: boolean): void {
        const verticalScrollDelta: number = Math.abs(deltaY);
        const isValidScrollDelta: boolean = isTouchpad
            ? (verticalScrollDelta > 0.5 && verticalScrollDelta < 15)
            : (verticalScrollDelta > 5 && verticalScrollDelta <= 200);
        if (isValidScrollDelta) {
            this.parent.timelineModule.processZooming(zoomIn);
        }
    }
    protected resolveNextElement(
        condition: boolean,
        elementIfTrue: Element | number | string,
        elementIfFalse: Element | number | string | {}
    ): Element | number | string | {} {
        return condition ? elementIfTrue : elementIfFalse;
    }
    /**
     * Get next/previous row element.
     *
     * @param {number} rowIndex .
     * @param {boolean} isTab .
     * @param {boolean} isChartRow .
     * @returns {Element} .
     */
    protected getNextRowElement(rowIndex: number, isTab: boolean, isChartRow: boolean): Element {
        const expandedRecords: IGanttData[] = this.parent.expandedRecords;
        const currentItem: IGanttData = this.parent.currentViewData[rowIndex as number];
        const expandedRecordIndex: number = expandedRecords.indexOf(currentItem);
        const nextRecord: IGanttData = isTab ? expandedRecords[expandedRecordIndex + 1] : expandedRecords[expandedRecordIndex - 1];
        const nextRowIndex: number = this.parent.currentViewData.indexOf(nextRecord);
        if (nextRecord) {
            // T-21: null-guard — getRowByIndex may return null in DOM virt mode.
            return isChartRow ? this.parent.treeGrid.getRows()[nextRowIndex as number] : (this.parent.getRowByIndex(nextRowIndex) || null);
        } else {
            return null;
        }
    }
    /**
     * Validate next/previous sibling element haschilds.
     *
     * @param {Element} $target .
     * @param {string} className .
     * @returns {boolean} .
     */
    protected validateNextElement($target: Element, className?: string): boolean {
        if ($target && $target.classList.contains('e-rowcell')) {
            return true;
        }
        if ($target && className) {
            const elementByClass: Element = $target.getElementsByClassName(className)[0];
            return (elementByClass && elementByClass.hasChildNodes()) ? true : false;
        } else if ($target) {
            return (!isNullOrUndefined($target) && $target.hasChildNodes()) ? true : false;
        }
        return false;
    }
    /**
     * Getting child element based on row element.
     *
     * @param {Element} rowElement .
     * @param {boolean} isTab .
     * @returns {Element | string} .
     */
    protected getChildElement(rowElement: Element, isTab?: boolean): Element | string {
        let childElement: Element;
        if (rowElement) {
            childElement = isTab ? rowElement.children[0] : rowElement.children[rowElement.children.length - 1];
            while (childElement) {
                if (!childElement.matches('.e-hide') && !childElement.matches('.e-rowdragdrop')) {
                    return childElement;
                }
                childElement = isTab ? childElement.nextElementSibling : childElement.previousElementSibling;
            }
        } else {
            return 'noNextRow';
        }
        return childElement;
    }
    /**
     * Add/Remove active element.
     *
     * @private
     * @param {HTMLElement} element .
     * @param {string} focus .
     * @param {boolean} isChartElement .
     * @param {string} keyAction .
     * @returns {void} .
     */
    public manageFocus(element: HTMLElement, focus: string, isChartElement?: boolean, keyAction?: string): void {
        if (isChartElement) {
            let childElement: Element = null;
            if (element.classList.contains('e-left-label-container') ||
                element.classList.contains('e-right-label-container')) {
                childElement = element.getElementsByTagName('span')[0];
            } else if (element.classList.contains('e-taskbar-main-container')
                || element.classList.contains('e-gantt-child-taskbar-inner-div')) {
                /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
                const rowIndex: number = (closest(element, '.e-chart-row') as any).rowIndex;
                const data: IGanttData = this.parent.currentViewData[rowIndex as number];
                const className: string = data.hasChildRecords ? data.ganttProperties.isAutoSchedule ? 'e-gantt-parent-taskbar' :
                    'e-manualparent-main-container' :
                    data.ganttProperties.isMilestone ? 'e-gantt-milestone' : !isNullOrUndefined(data.ganttProperties.segments)
                        && data.ganttProperties.segments.length > 0 ? 'e-segmented-taskbar' : 'e-gantt-child-taskbar';
                childElement = element.getElementsByClassName(className)[0];
                if (isNullOrUndefined(childElement)) {
                    childElement = element;
                }
            }
            if (element.classList.contains('e-right-label-temp-container') || element.classList.contains('e-left-label-temp-container') || element.classList.contains('e-indicator-span')) {
                if (focus === 'add') {
                    element.setAttribute('tabIndex', '0');
                    addClass([element], 'e-active-container');
                    element.focus();
                } else {
                    removeClass([element], 'e-active-container');
                    element.setAttribute('tabIndex', '-1');
                    element.blur();
                }
            }
            if (focus === 'add' && !isNullOrUndefined(childElement)) {
                element.setAttribute('tabIndex', '0');
                addClass([childElement], 'e-active-container');
                element.focus();
                this.focusedElement = childElement as HTMLElement;
            } else if (!isNullOrUndefined(childElement)) {
                removeClass([childElement], 'e-active-container');
                element.setAttribute('tabIndex', '-1');
                element.blur();
            }
        } else {
            if (focus === 'add') {
                element.setAttribute('tabIndex', '0');
                addClass([element], ['e-focused', 'e-focus']);
                if (!this.preventScrollIntoView) {
                    element.scrollIntoView({
                        block: 'nearest',  // Prevents excessive scrolling
                        inline: 'nearest'  // Keeps horizontal position stable
                    });
                }
                this.preventScrollIntoView = false;
                element.focus();
            } else {
                element.setAttribute('tabIndex', '-1');
                removeClass([element], ['e-focused', 'e-focus']);
                element.blur();
            }
        }
    }
    /**
     * To get index by taskbar element.
     *
     * @param {Element} target .
     * @returns {number} .
     * @private
     */
    public getIndexByTaskBar(target: Element): number {
        let row: Element;
        let recordIndex: number;
        // Rollup elements carry data-rollup-index: resolve to the source child
        // record of the parent row that hosts the rollup container
        const rollupIndex: string = target.getAttribute('data-rollup-index');
        if (!isNullOrUndefined(rollupIndex)) {
            // For rollup elements, find the parent taskbar container and get the parent record's child
            const taskbarContainer: Element = closest(target, 'div.' + cls.taskBarMainContainer);
            if (!isNullOrUndefined(taskbarContainer)) {
                const parentId: string = taskbarContainer.getAttribute('rowUniqueId');
                const parentRecord: IGanttData = this.parent.getRecordByID(parentId);
                if (parentRecord && parentRecord.childRecords) {
                    const childIndex: number = parseInt(rollupIndex, 10);
                    if (!isNaN(childIndex) && childIndex >= 0 && childIndex < parentRecord.childRecords.length) {
                        const childRecord: IGanttData = parentRecord.childRecords[childIndex as number];
                        return this.parent.flatData.indexOf(childRecord);
                    }
                }
            }
        }
        if (!target.classList.contains(cls.taskBarMainContainer)) {
            row = closest(target, 'div.' + cls.taskBarMainContainer);
        } else {
            row = target;
        }
        if (isNullOrUndefined(row)) {
            row = closest(target, 'tr.' + cls.chartRow);
            recordIndex = [].slice.call(this.parent.chartRowsModule.ganttChartTableBody.childNodes).indexOf(row);
        } else {
            const id: string = row.getAttribute('rowUniqueId');
            const record: IGanttData = this.parent.getRecordByID(id);
            if (this.parent.enableVirtualization && this.parent.enableMultiTaskbar) {
                recordIndex = this.parent.flatData.indexOf(record);
            }
            else {
                if (this.parent.pdfExportModule && this.parent.pdfExportModule.helper.exportProps
                    && this.parent.pdfExportModule.helper.exportProps.fitToWidthSettings
                    && this.parent.pdfExportModule.helper.exportProps.fitToWidthSettings.isFitToWidth
                    && this.parent.pdfExportModule.isPdfExport && record) {
                    recordIndex = this.parent.ids.indexOf(record.ganttProperties.taskId.toString());
                }
                else {
                    recordIndex = this.parent.flatData.indexOf(record);
                }
            }
        }
        return recordIndex;
    }
}
