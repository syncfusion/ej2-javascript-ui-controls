import { Gantt } from '../../base/gantt';
import { createElement, EventHandler, Browser, isNullOrUndefined, closest, removeClass, getValue, setValue } from '@syncfusion/ej2-base';
import { IGanttData, IWorkTimelineRanges } from '../../base/interface';
import { click } from '@syncfusion/ej2-grids';
import { VirtualContentRenderer } from '../../renderer/virtual-content-render';
import { CriticalPath } from '../../actions/critical-path';
import * as cls from '../../base/css-constants';
import { GanttChartNavigation } from './gantt-chart-navigation';
import { isAggregateRow } from '../utils';

export class GanttChart extends GanttChartNavigation {

    public virtualRender: VirtualContentRenderer;
    constructor(parent: Gantt) {
        super();
        this.parent = parent;
        this.chartTimelineContainer = null;
        this.rangeViewContainer =
            createElement('div', { className: cls.rangeContainer });
        this.rangeViewContainer.setAttribute('role', 'button');
        this.rangeViewContainer.setAttribute('aria-label', 'RangeContainer');
        this.virtualRender = new VirtualContentRenderer(this.parent);
        this.addEventListener();
    }
    private addEventListener(): void {
        this.parent.on('renderPanels', this.renderChartContainer, this);
        this.parent.on('recordsUpdated', this.renderChartElements, this);
        this.parent.on('dataReady', this.renderInitialContents, this);
        this.parent.on('tree-grid-created', this.renderChartContents, this);
        this.parent.on('destroy', this.destroy, this);
    }
    private renderChartContents(): void {
        this.parent.notify('refreshDayMarkers', {});
        this.wireEvents();
        if (this.parent.aggregateModule) {
            this.parent.aggregateModule.refreshChartAggregateFooter();
        }
    }
    /**
     * @returns {void} .
     * @private
     */
    public renderOverAllocationContainer(): void {
        for (let i: number = 0; i < this.parent.flatData.length; i++) {
            const data: IGanttData = this.parent.flatData[i as number];
            if (data.childRecords.length > 0) {
                if (isAggregateRow(data.childRecords as IGanttData)) {
                    // Aggregate rows do not have ganttProperties and should be skipped from scheduling calculations.
                    continue;
                }
                this.parent.dataOperation.updateOverlappingValues(data);
            }
        }
        const rangeContainer: HTMLElement = this.parent.element.querySelector('.' + cls.rangeContainer);
        if (rangeContainer) {
            rangeContainer.innerHTML = '';
        }
        if (this.parent.treeGrid.grid.filterSettings.columns.length === 0) {
            this.renderRangeContainer(this.parent.currentViewData);
        }
    }
    private renderChartElements(): void {
        if (this.parent.isFromOnPropertyChange) {
            this.rangeViewContainer.innerHTML = '';
            this.parent.updateProjectDates(
                this.parent.cloneProjectStartDate, this.parent.cloneProjectEndDate, this.parent.isTimelineRoundOff);
            this.parent.isFromOnPropertyChange = false;
        } else {
            this.parent.chartRowsModule.renderChartRows();
            if (this.parent.predecessorModule && this.parent.taskFields.dependency) {
                this.parent.connectorLineIds = [];
                this.parent.updatedConnectorLineCollection = [];
                this.parent.predecessorModule.createConnectorLinesCollection();
            }
            this.parent.connectorLineModule.renderConnectorLines(this.parent.updatedConnectorLineCollection);
            for (let i: number = 0; i < this.parent.chartRowsModule.ganttChartTableBody.children.length; i++) {
                if (this.parent.chartRowsModule.ganttChartTableBody.children[i as number].children[0].children[1] &&
                    this.parent.chartRowsModule.ganttChartTableBody.children[i as number].children[0].children[1].children[4]) {
                    (<HTMLElement>this.parent.chartRowsModule.ganttChartTableBody.children[i as number].children[0].children[1].children[1]).setAttribute('tabindex', '-1');
                    (<HTMLElement>this.parent.chartRowsModule.ganttChartTableBody.children[i as number].children[0].children[1].children[2]).setAttribute('tabindex', '-1');
                    (<HTMLElement>this.parent.chartRowsModule.ganttChartTableBody.children[i as number].children[0].children[1].children[4]).setAttribute('tabindex', '-1');
                }
                else {
                    if (this.parent.viewType === 'ProjectView' && this.parent.chartRowsModule.ganttChartTableBody.
                        children[parseInt(i.toString(), 10)].children[0].children[1]) {
                        const node: HTMLElement = this.parent.chartRowsModule.ganttChartTableBody.
                            children[parseInt(i.toString(), 10)].children[0].children[1].children[1] as HTMLElement;
                        if (!isNullOrUndefined(node)) {
                            (<HTMLElement>this.parent.chartRowsModule.ganttChartTableBody.children[i as number].children[0].children[1].children[1]).setAttribute('tabindex', '-1');
                        }
                    }
                    else if (this.parent.chartRowsModule.ganttChartTableBody.children[parseInt(i.toString(), 10)].children[0].
                        children[1] && this.parent.chartRowsModule.ganttChartTableBody.children[parseInt(i.toString(), 10)].children[0].
                        children[1].children[0]) {
                        (<HTMLElement>this.parent.chartRowsModule.ganttChartTableBody.children[i as number].children[0].children[1].children[0]).setAttribute('tabindex', '-1');
                    }
                }
            }
            const criticalModule: CriticalPath = this.parent.criticalPathModule;
            if (this.parent.enableCriticalPath && criticalModule && criticalModule.criticalPathCollection) {
                this.parent.criticalPathModule.criticalConnectorLine(criticalModule.criticalPathCollection,
                                                                     criticalModule.detailPredecessorCollection,
                                                                     this.parent.enableCriticalPath,
                                                                     criticalModule.predecessorCollectionTaskIds);
            }
            if (this.parent.showOverAllocation) {
                this.renderOverAllocationContainer();
            }
        }
        this.updateWidthAndHeight();
        if (this.parent.aggregateModule) {
            this.parent.aggregateModule.refreshChartAggregateFooter();
        }
        const isUpdateRowIndex: boolean = this.parent.loadChildOnDemand &&
                (this.parent['isExpandPerformed'] || (!isNullOrUndefined(this.parent['isVirtualScroll']) && this.parent['isVirtualScroll']));
        if (this.parent.isLoad && !isUpdateRowIndex) {
            this.parent.notify('selectRowByIndex', {});
        }
        if (this.parent.timelineModule.isZoomedToFit && !this.parent['isVirtualScrollAction']) {
            this.parent.timelineModule.processZoomToFit();
        }
        this.parent['isVirtualScrollAction'] = false;
    }
    /**
     * @param {IGanttData[]} records .
     * @returns {void} .
     * @private
     */
    public renderRangeContainer(records: IGanttData[]): void {
        const recordLength: number = records.length;
        let count: number; let ganttRecord: IGanttData;
        let rangeCollection: IWorkTimelineRanges[];
        if (this.parent.treeGrid.grid.filterSettings.columns.length === 0) {
            for (count = 0; count < recordLength; count++) {
                ganttRecord = records[count as number];
                if (isAggregateRow(ganttRecord as IGanttData)) {
                    // Aggregate rows do not have ganttProperties and should be skipped from scheduling calculations.
                    continue;
                }
                rangeCollection = ganttRecord.ganttProperties.workTimelineRanges;
                if (rangeCollection) {
                    this.renderRange(rangeCollection, ganttRecord);
                }
            }
        }
    }
    private removeEventListener(): void {
        if (this.parent.isDestroyed) {
            return;
        }
        this.parent.off('renderPanels', this.renderChartContainer);
        this.parent.off('recordsUpdated', this.renderChartElements);
        this.parent.off('dataReady', this.renderInitialContents);
        this.parent.off('tree-grid-created', this.renderChartContents);
        this.parent.off('destroy', this.destroy);
    }
    private ganttChartMouseUp(e: PointerEvent): void {
        if (e.type === 'touchend') {
            this.initPinchDistance = null;
            this.isPinching = false;
            const resizeCheck: HTMLElement = this.parent.ganttChartModule.chartBodyContainer.querySelector('.e-taskbar-resize-div');
            if (!isNullOrUndefined(resizeCheck)) {
                resizeCheck.remove();
            }
            const Check: HTMLElement = this.parent.ganttChartModule.chartBodyContainer.querySelector('.e-clone-taskbar') || this.parent.chartPane.querySelector('.e-clone-taskbar');
            if (!isNullOrUndefined(Check)) {
                const clonetbody: HTMLElement = Check.parentElement;
                const cloneTable: HTMLElement = clonetbody.parentElement;
                cloneTable.remove();
            }
            const falseline: HTMLElement = this.parent.ganttChartModule.chartBodyContainer.querySelector('.e-gantt-false-line');
            if (!isNullOrUndefined(falseline)) {
                this.parent.editModule.taskbarEditModule.removeFalseLine(true);
            }
        }
        if (this.parent.element.querySelectorAll('.e-editedcell').length > 0 && e.target &&
            closest(e.target as Element, '.' + cls.ganttChartPane)) {
            this.parent.treeGrid.saveCell();
        }
        if (this.parent.editSettings.allowTaskbarEditing) {
            this.parent.notify('chartMouseUp', e);
        }
        if (!this.parent.editSettings.allowEditing) {
            let isTaskbarEdited: boolean = false;
            if (this.parent.editSettings.allowTaskbarEditing &&
                getValue('editModule.taskbarEditModule.isMouseDragged', this.parent) &&
                getValue('editModule.taskbarEditModule.taskBarEditAction', this.parent)) {
                isTaskbarEdited = true;
            }
            if (!isTaskbarEdited) {
                /** Expand/collapse action */
                const target: EventTarget = e.target;
                const isOnTaskbarElement: boolean | Element = (e.target as HTMLElement).classList.contains(cls.taskBarMainContainer)
                    || closest(e.target as Element, '.' + cls.taskBarMainContainer);
                if (closest((<HTMLElement>target), '.e-gantt-parent-taskbar') && !this.parent.editSettings.allowEditing && !this.parent.isAdaptive) {
                    this.chartExpandCollapseRequest(e);
                } else if (!isOnTaskbarElement && this.parent.autoFocusTasks && !this.isTouchMoved) {
                    this.scrollToTarget(e); /** Scroll to task */
                }
            }
        }
    }
    /**
     *  Method trigger while perform mouse up action.
     *
     * @param {PointerEvent} e .
     * @returns {void} .
     * @private
     */
    private documentMouseUp(e: PointerEvent | TouchEvent): void {
        if (e.type === 'touchend') {
            this.initPinchDistance = null;
            this.isPinching = false;
            this.previousPinchDistance = 0;
        }
        if (this.parent.element.querySelectorAll('.e-editedcell').length > 0 && e.target &&
            closest(e.target as Element, '.' + cls.ganttChartPane)) {
            this.parent.treeGrid.saveCell();
        }
        this.isGanttElement = true;
        if ((e.target as HTMLElement).classList.contains('e-treegridexpand') ||
           (e.target as HTMLElement).classList.contains('e-treegridcollapse')) {
            if (getValue('isEditCollapse', this.parent.treeGrid) === true) {
                setValue('isEditCollapse', false, this.parent.treeGrid);
            }
        }
        if (this.parent.allowRowDragAndDrop) {
            const ganttDragElemet: HTMLElement = this.parent.element.querySelector('.e-ganttdrag');
            if (ganttDragElemet) {
                ganttDragElemet.remove();
            }
        }
        if (this.parent.isDestroyed || (e as PointerEvent).which === 3) {
            return;
        }
        const resizeCheck: HTMLElement = this.parent.ganttChartModule.chartBodyContainer.querySelector('.e-taskbar-resize-div');
        if (!isNullOrUndefined(resizeCheck)) {
            resizeCheck.remove();
        }
        const Check: HTMLElement = this.parent.element.getElementsByClassName('e-clone-taskbar')[0] as HTMLElement;
        if (!isNullOrUndefined(Check)) {
            const clonetbody: HTMLElement = Check.parentElement;
            const cloneTable: HTMLElement = clonetbody.parentElement;
            cloneTable.remove();
        }
        let isTaskbarEdited: boolean = false;
        if (this.parent.editSettings.allowTaskbarEditing &&
            getValue('editModule.taskbarEditModule.isMouseDragged', this.parent) &&
            getValue('editModule.taskbarEditModule.taskBarEditAction', this.parent)) {
            isTaskbarEdited = true;
        }
        this.parent.notify('chartMouseUp', e);
        if (this.parent.showActiveElement) {
            this.parent.showIndicator = true;
            if (!(e.target as HTMLElement).classList.contains('e-split-bar') && this.focusedElement) {
                this.focusedElement.tabIndex = this.focusedElement.tabIndex === 0 ? -1 : this.focusedElement.tabIndex;
                removeClass([this.focusedElement], 'e-active-container');
            }
        }
        if (!isTaskbarEdited) {
            /** Expand/collapse action */
            const target: EventTarget = e.target;
            const isOnTaskbarElement: boolean | Element = (e.target as HTMLElement).classList.contains(cls.taskBarMainContainer)
                || closest(e.target as Element, '.' + cls.taskBarMainContainer);
            if (closest((<HTMLElement>target), '.e-gantt-parent-taskbar') && !this.parent.editSettings.allowEditing) {
                this.chartExpandCollapseRequest(e as PointerEvent);
            } else if (!isOnTaskbarElement && this.parent.autoFocusTasks && !this.isTouchMoved) {
                this.scrollToTarget(e as PointerEvent); /** Scroll to task */
            }
        }
        if (this.parent.editModule && this.parent.editModule.taskbarEditModule) {
            this.parent.editModule.taskbarEditModule.removeFalseLine(true);
        }
        if (!isTaskbarEdited && !isNullOrUndefined(this.parent.onTaskbarClick)) {
            const target: EventTarget = e.target;
            const taskbarElement: Element =
                closest((<HTMLElement>target), '.e-gantt-parent-taskbar,.e-gantt-child-taskbar,.e-gantt-milestone');
            if (taskbarElement) {
                this.onTaskbarClick((e as PointerEvent), target, taskbarElement);
            }
        }
    }
    /**
     * Event Binding for gantt chart click
     *
     * @returns {void} .
     */
    private wireEvents(): void {
        const isIE11Pointer: Boolean = Browser.isPointer; // eslint-disable-line
        const mouseDown: string = Browser.touchStartEvent;
        const mouseUp: string = Browser.touchEndEvent;
        const mouseMove: string = Browser.touchMoveEvent;
        const cancel: string = this.resolveNextElement(
            !!isIE11Pointer,
            'pointerleave',
            'mouseleave'
        ) as string;
        EventHandler.add(this.parent.chartPane, mouseDown, this.ganttChartMouseDown, this);
        EventHandler.add(this.parent.chartPane, cancel, this.ganttChartLeave, this);
        EventHandler.add(this.parent.chartPane, mouseMove, this.ganttChartMove, this);
        EventHandler.add(this.parent.chartPane, 'wheel', this.onWheelZoom, this);
        if (this.parent.isAdaptive) {
            // pointerdown event which is used to detect double click for both mobile mode
            let tapTimeout: number;
            EventHandler.add(this.parent.chartRowsModule.ganttChartTableBody, 'pointerdown', (event: PointerEvent) => {
                if (tapTimeout) {
                    clearTimeout(tapTimeout);
                    tapTimeout = null;
                    this.doubleClickHandler(event); // Trigger double-click action
                } else {
                    tapTimeout = setTimeout(() => {
                        tapTimeout = null; // Reset after timeout
                    }, 200); // Wait 300ms to detect second tap
                }
            }, this);
            EventHandler.add(this.parent.chartPane, click, this.ganttChartMouseClick, this);
            EventHandler.add(this.parent.chartPane, mouseUp, this.ganttChartMouseUp, this);
        }
        if (!this.parent.isAdaptive) {
            EventHandler.add(this.parent.chartRowsModule.ganttChartTableBody, 'dblclick', this.doubleClickHandler, this);
            EventHandler.add(this.parent.element, mouseUp, this.documentMouseUp, this);
            EventHandler.add(document, mouseUp, this.mouseUp, this);
        }
        EventHandler.add(this.parent.element, 'mousemove', this.mouseMoveHandler, this);
        EventHandler.add(document.body, 'contextmenu', this.contextClick, this);
        EventHandler.add(document, 'mouseup', this.contextClick, this);
    }
    private unWireEvents(): void {
        const isIE11Pointer: Boolean = Browser.isPointer; // eslint-disable-line
        const mouseDown: string = Browser.touchStartEvent;
        const mouseUp: string = Browser.touchEndEvent;
        const mouseMove: string = Browser.touchMoveEvent;
        const cancel: string = this.resolveNextElement(
            !!isIE11Pointer,
            'pointerleave',
            'mouseleave'
        ) as string;
        if (!isNullOrUndefined(this.parent.chartRowsModule.ganttChartTableBody)) {
            EventHandler.remove(this.parent.chartRowsModule.ganttChartTableBody, mouseDown, this.ganttChartMouseDown);
        }
        if (!isNullOrUndefined(this.parent.chartPane)) {
            EventHandler.remove(this.parent.chartPane, cancel, this.ganttChartLeave);
            EventHandler.remove(this.parent.chartPane, mouseMove, this.ganttChartMove);
            EventHandler.remove(this.parent.chartPane, 'wheel', this.onWheelZoom);
            EventHandler.remove(this.parent.chartPane, mouseDown, this.ganttChartMouseDown);
        }
        if (this.parent.isAdaptive) {
            if (!isNullOrUndefined(this.parent.chartPane)) {
                EventHandler.remove(this.parent.chartPane, click, this.ganttChartMouseClick);
                EventHandler.remove(this.parent.chartPane, mouseUp, this.ganttChartMouseUp);
            }
        }
        if (!this.parent.isAdaptive) {
            if (!isNullOrUndefined(this.parent.element)) {
                EventHandler.remove(this.parent.element, mouseUp, this.documentMouseUp);
            }
            if (!isNullOrUndefined(document)) {
                EventHandler.remove(document, mouseUp, this.mouseUp);
            }
        }
        if (!isNullOrUndefined(this.parent.element)) {
            EventHandler.remove(this.parent.element, 'mousemove', this.mouseMoveHandler);
        }
        if (!isNullOrUndefined(document)) {
            EventHandler.remove(document, 'mouseup', this.contextClick);
            if (!isNullOrUndefined(document.body)) {
                EventHandler.remove(document.body, 'contextmenu', this.contextClick);
            }
        }
        if (!isNullOrUndefined(this.parent.chartRowsModule.ganttChartTableBody)) {
            EventHandler.remove(this.parent.chartRowsModule.ganttChartTableBody, 'dblclick', this.doubleClickHandler);
        }
    }
    private destroy(): void {
        this.removeEventListener();
        this.unWireEvents();
        this.chartElement = null;
        this.rangeViewContainer = null;
        this.chartBodyContent = null;
        if (this.parent.aggregateModule) {
            if (this.parent.aggregateModule.chartAggregateContainer) {
                this.parent.aggregateModule.chartAggregateContainer.innerHTML = '';
                this.parent.aggregateModule.chartAggregateContainer = null;
            }
            this.parent.aggregateModule.chartAggregateHeight = 0;
        }
        this.scrollElement = null;
        this.chartTimelineContainer = null;
        this.chartBodyContainer = null;
        if (!isNullOrUndefined(this.scrollObject)) {
            if (typeof this.scrollObject.destroy === 'function') {
                this.scrollObject.destroy();
            }
            this.scrollObject = null;
        }
    }
}
