import * as cls from '../../base/css-constants';
import { DateProcessor } from '../../base/date-processor';
import { Gantt } from '../../base/gantt';
import { IGanttData, ITaskData, ITaskbarEditedEventArgs, MousePoint } from '../../base/interface';
import { EditTooltip } from '../../renderer/edit-tooltip';
import { TaskbarEditDraw } from '../taskbar-edit-draw';
import { addClass, classList, createElement, isNullOrUndefined, remove, removeClass } from '@syncfusion/ej2-base';

/**
 * Editing elements, CSS classes, borders, error markers and coordinates. Depth 0.
 *
 * One layer of the `TaskbarEdit` class, not a collaborator. `TaskbarEdit`
 * extends the top of this chain, so every member below is part of
 * `TaskbarEdit` at runtime. See ./taskbar-edit.ts for the full chain.
 *
 * Sits at the bottom of the chain and keeps the class's original base,
 * `DateProcessor`, so every member inherited from it is still inherited.
 */
export abstract class TaskbarEditDom extends DateProcessor {
    protected parent: Gantt;
    public taskBarEditElement: HTMLElement;
    public taskBarEditRecord: IGanttData;
    public taskBarEditAction: string;
    public roundOffDuration: boolean;
    protected droppedTarget: Element;
    public leftValue: number = 0;
    protected previousLeftValue: number = 0;
    protected mouseDownX: number;
    protected mouseDownY: number;
    public mouseMoveX: number;
    public mouseMoveY: number;
    public previousItem: ITaskData;
    public previousItemProperty: string[];
    public taskbarEditedArgs: ITaskbarEditedEventArgs;
    protected progressBorderRadius: number;
    protected scrollTimer: number;
    public timerCount: number;
    public dragMouseLeave: boolean;
    public tooltipPositionX: number;
    public isMouseDragged: boolean = false;
    protected falseLine: HTMLElement;
    public connectorSecondElement: Element;
    public connectorSecondRecord: IGanttData;
    public connectorSecondAction: string;
    public fromPredecessorText: string;
    public toPredecessorText: string;
    public finalPredecessor: string;
    public dependencyCancel: boolean = false;
    public drawPredecessor: boolean;
    protected highlightedSecondElement: Element;
    protected editTooltip: EditTooltip;
    protected isDragged: boolean = false;
    protected canDrag: boolean;
    protected mainElement: Element;
    protected currentSegmentIndex: number;
    protected progressValue: number;
    /** @private */
    public tapPointOnFocus: boolean;
    protected editElement: Element = null;
    public touchEdit: boolean;
    protected prevZIndex: string;
    protected previousMouseMove: number;
    protected elementOffsetLeft: number = 0;
    protected elementOffsetTop: number = 0;
    protected elementOffsetWidth: number = 0;
    protected elementOffsetHeight: number = 0;
    protected rootContainerOffsetLeft: number = 0;
    protected rootContainerOffsetTop: number = 0;
    public segmentIndex: number = -1;
    protected targetElement: Element;
    public currentItemTop: number = 0;
    public currentItemPrevTop: number = 0;
    public topValue: number = 0;
    public draggedRecordMarginTop: string = '0px';
    public dragMoveY: number;
    protected realTaskbarElement: Element;
    protected cloneTaskbarElement: HTMLElement ;
    protected taskbarElement: HTMLElement;
    protected taskbarResizer: HTMLElement;
    protected currentIndex: string;
    protected currentData: IGanttData;
    protected isClonedElement: boolean = false;
    protected draggedTreeGridRowElement: Element;
    protected draggedTreeGridRowHeight: number;
    protected updatePosition: boolean = false;
    protected tooltipValue: number = 0;
    public previousFlatData: object[];
    public previousIds: string[];
    protected oldData: IGanttData;
    public taskbarEditDrawModule: TaskbarEditDraw;

    /**
     * To show/hide taskbar editing elements.
     *
     * @param {Element} element .
     * @param {Element} secondElement .
     * @param {boolean} fadeConnectorLine .
     * @returns {void} .
     * @private
     */
    public showHideTaskBarEditingElements(element: Element, secondElement: Element, fadeConnectorLine?: boolean): void {
        secondElement = secondElement ? secondElement : this.editElement;
        const isShowProgressResizer: boolean = this.parent.taskFields.progress ? true : false;
        let isShowConnectorPoints: boolean = true;
        if (this.parent.readOnly) {
            return;
        }
        const record: IGanttData = element ? this.parent.ganttChartModule.getRecordByTaskBar(element) :
            secondElement ? this.parent.ganttChartModule.getRecordByTaskBar(secondElement) : null;
        if (this.parent.enableMultiTaskbar && element) {
            const parentRecord: IGanttData = this.parent.getParentTask(record.parentItem);
            if (!isNullOrUndefined(parentRecord)) {
                if (!parentRecord.expanded) {
                    isShowConnectorPoints = false;
                    if (record && record.ganttProperties.segments &&
                        record.ganttProperties.segments.length > 0) {
                        addClass([element.parentElement], [cls.collapseMultiTaskBar]);
                    }
                    else {
                        addClass([element], [cls.collapseMultiTaskBar]);
                    }
                }
            }
        }
        if (element) {
            if (element.querySelector('.' + cls.taskBarLeftResizer)) {
                addClass([element.querySelector('.' + cls.taskBarLeftResizer)], [cls.leftResizeGripper]);
                addClass([element.querySelector('.' + cls.taskBarRightResizer)], [cls.rightResizeGripper]);
                if (isShowProgressResizer) {
                    const progressElement: HTMLElement = (record && record.ganttProperties.segments &&
                                                        record.ganttProperties.segments.length > 0) ?
                        element.parentElement.querySelector('.' + cls.childProgressResizer) as HTMLElement :
                        element.querySelector('.' + cls.childProgressResizer) as HTMLElement;
                    if (!isNullOrUndefined(progressElement)) {
                        addClass([progressElement], [cls.progressResizeGripper]);
                        progressElement.style.top = '3px';
                    }
                }
            } else if (this.parent.isAdaptive && isShowProgressResizer) {
                const record: IGanttData = this.parent.ganttChartModule.getRecordByTaskBar(element);
                if (record.hasChildRecords) {
                    addClass([element], [cls.activeParentTask]);
                }
            }
            addClass(
                this.parent.ganttChartModule.scrollElement.querySelectorAll('.' + cls.connectorLineContainer), [cls.connectorLineZIndex]);
            if (!isNullOrUndefined(this.parent.taskFields.dependency)
                && (element.querySelector('.' + cls.connectorPointLeft)
                    || element.parentElement.querySelector('.' + cls.connectorPointLeft))
                && isShowConnectorPoints) {
                const connectorElement: Element = !isNullOrUndefined(element.querySelector('.' + cls.connectorPointLeft)) ?
                    element : element.parentElement;
                if (! isNullOrUndefined(connectorElement.querySelector('.' + cls.connectorPointLeft))) {
                    addClass(
                        [connectorElement.querySelector('.' + cls.connectorPointLeft)], [cls.connectorPointLeftHover]); }
                if (!isNullOrUndefined(connectorElement.querySelector('.' + cls.connectorPointRight))) {
                    addClass(
                        [connectorElement.querySelector('.' + cls.connectorPointRight)], [cls.connectorPointRightHover]);
                }
            }
        } else if (!fadeConnectorLine) {
            removeClass(
                this.parent.ganttChartModule.scrollElement.querySelectorAll('.' + cls.connectorLineContainer), [cls.connectorLineZIndex]);
        }
        if (secondElement && element !== secondElement) {
            if (secondElement.querySelector('.' + cls.taskBarLeftResizer)) {
                removeClass([secondElement.querySelector('.' + cls.taskBarLeftResizer)], [cls.leftResizeGripper]);
                removeClass([secondElement.querySelector('.' + cls.taskBarRightResizer)], [cls.rightResizeGripper]);
                const progressElement: Element = (record && record.ganttProperties.segments && record.ganttProperties.segments.length > 0) ?
                    secondElement.parentElement : secondElement;
                if (progressElement && progressElement.querySelector('.' + cls.childProgressResizer)) {
                    removeClass([progressElement.querySelector('.' + cls.childProgressResizer)], [cls.progressResizeGripper]);
                }
            }
            if (!isNullOrUndefined(this.parent.taskFields.dependency)
                && (secondElement.querySelector('.' + cls.connectorPointLeft)
                    || secondElement.parentElement.querySelector('.' + cls.connectorPointLeft))) {
                const connectorElement: Element = !isNullOrUndefined(secondElement.querySelector('.' + cls.connectorPointLeft)) ?
                    secondElement : secondElement.parentElement;
                const leftConnector: Element = connectorElement.querySelector('.' + cls.connectorPointLeft);
                const rightConnector: Element = connectorElement.querySelector('.' + cls.connectorPointRight);
                if (leftConnector) {
                    removeClass([leftConnector], [cls.connectorPointLeftHover]);
                }
                if (rightConnector) {
                    removeClass([rightConnector], [cls.connectorPointRightHover]);
                }
            } else if (this.parent.isAdaptive) {
                const record: IGanttData = this.parent.ganttChartModule.getRecordByTaskBar(secondElement);
                if (record && record.hasChildRecords) {
                    removeClass([secondElement], [cls.activeParentTask]);
                }
            }
            this.editElement = null;
        }
    }

    protected applyActiveColor(from: string, to: string, enable?: boolean): void {
        const taskId: string = this.parent.viewType === 'ProjectView' ? this.taskBarEditRecord.ganttProperties.taskId.toString() :
            this.taskBarEditRecord.ganttProperties.rowUniqueID.toString();
        const ganttRecord: IGanttData = (taskId === from) ? this.parent.connectorLineModule.getRecordByID(to) :
            this.parent.connectorLineModule.getRecordByID(from);
        const viewIndex: number = this.parent.currentViewData.indexOf(ganttRecord);
        const $tr: Element = viewIndex > -1 && viewIndex < this.parent.ganttChartModule.getChartRows().length
            ? this.parent.ganttChartModule.getChartRows().item(viewIndex) : null;
        if (!isNullOrUndefined($tr)) {
            const $taskbar: Element = $tr.querySelector('.' + cls.taskBarMainContainer);
            const $connectorElement: Element = this.parent.element.querySelector('#ConnectorLineparent' + from + 'child' + to);
            if (enable) {
                addClass([$taskbar], [cls.activeConnectedTask]);
                if ($connectorElement) {
                    addClass([$connectorElement], [cls.activeConnectedTask]);
                }
            } else {
                removeClass([$taskbar], [cls.activeConnectedTask]);
                if ($connectorElement) {
                    removeClass([$connectorElement], [cls.activeConnectedTask]);
                }
            }
        } else {
            return;
        }
    }

    public removeLastBorder (element: Element): void {
        const isEmptyRow: boolean = element && (element.classList.contains('e-emptyrow') || element.classList.contains('e-columnheader')
            || element.classList.contains('e-detailrow'));
        let islastRowIndex: boolean;
        if (this.parent.enableVirtualization) {
            islastRowIndex = element && !isEmptyRow &&
                this.parent.treeGrid.getRows()[this.parent.treeGrid.getCurrentViewRecords().length - 1].getAttribute('data-uid') !==
                    element.getAttribute('data-uid');
        } else if (this.parent.enableDomVirtualization) {
            islastRowIndex = element && !isEmptyRow &&
                this.parent.treeGrid.getRows()[this.parent.treeGrid['currentDomVirtualRecords'].length - 1].getAttribute('data-uid') !==
                    element.getAttribute('data-uid');
        }
        else {
            islastRowIndex = element && !isEmptyRow &&
                this.parent.treeGrid.getRowByIndex(this.parent.treeGrid.getCurrentViewRecords().length - 1).getAttribute('data-uid') !==
                    element.getAttribute('data-uid');
        }
        const canremove: boolean = this.parent.rowDragAndDropModule['dropPosition'] === 'topSegment' || islastRowIndex;
        if (this.parent.element.getElementsByClassName('e-lastrow-border').length > 0 && element && (canremove || islastRowIndex)) {
            this.parent.element.getElementsByClassName('e-lastrow-border')[0].remove();
        }
    }

    /**
     *
     * @param {boolean} isRemoveConnectorPointDisplay .
     * @returns {void} .
     * @private
     */
    public removeFalseLine(isRemoveConnectorPointDisplay: boolean): void {
        if (this.falseLine) {
            remove(this.falseLine);
            this.falseLine = null;
            if (isRemoveConnectorPointDisplay) {
                this.elementOffsetLeft = 0;
                this.elementOffsetTop = 0;
                this.elementOffsetWidth = 0;
                this.elementOffsetHeight = 0;
                removeClass(
                    this.parent.ganttChartModule.scrollElement.querySelectorAll(
                        '.' + cls.connectorLineContainer),
                    [cls.connectorLineZIndex]);
            }
        }
    }

    protected addErrorElem(): void {
        const dragelem: Element = document.getElementsByClassName('e-clone-taskbar')[0];
        const errorelem: number = document.querySelectorAll('.e-errorelem').length;
        if (!errorelem) {
            const ele: HTMLElement = document.createElement('div');
            classList(ele, ['e-errorcontainer'], []);
            classList(ele, ['e-icons', 'e-errorelem'], []);
            if (this.taskBarEditRecord.ganttProperties.segments && this.taskBarEditRecord.ganttProperties.segments.length > 0) {
                ele.style.paddingTop = this.parent.taskbarHeight + 'px';
            }
            dragelem.appendChild(ele);
        }
    }

    protected addRemoveClasses(cells: HTMLCollection, add: boolean, className: string): void {
        for (let i: number = 0, len: number = cells.length; i < len; i++) {
            if (add) {
                cells[parseInt(i.toString(), 10)].classList.add(className);
            } else {
                cells[parseInt(i.toString(), 10)].classList.remove(className);
            }
        }
    }

    /* eslint-disable-next-line */
    public removeFirstBorder (element: any): void {
        const canremove: boolean = this.parent.rowDragAndDropModule['dropPosition'] === 'bottomSegment';
        if (canremove || this.parent.element.getElementsByClassName('e-firstrow-border').length > 0 && element &&
            (element.getAttribute('aria-rowindex') - 1 !== 0)) {
            this.parent.element.getElementsByClassName('e-firstrow-border')[0].remove();
        }
    }

    protected removeErrorElem(): void {
        const errorelem: HTMLElement = document.querySelector('.e-errorelem');
        if (errorelem) {
            errorelem.remove();
        }
    }

    // Get XY coordinates for touch and non-touch device
    protected getCoordinate(event: TouchEvent | PointerEvent): MousePoint {
        const coordinates: MousePoint = {};
        const e: PointerEvent = event as PointerEvent;
        coordinates.pageX = e.pageX;
        coordinates.pageY = e.pageY;
        if (event && event.type !== 'click') {
            const e: TouchEvent = event as TouchEvent;
            if (e.type === 'touchmove' || e.type === 'touchstart' || e.type === 'touchend') {
                coordinates.pageX = e.changedTouches[0].pageX;
                coordinates.pageY = e.changedTouches[0].pageY;
            }
        }
        return coordinates;
    }

    // eslint-disable-next-line
    protected mouseLeaveHandler(e: PointerEvent): void {
        if (this.taskBarEditAction === 'ChildDrag' || this.taskBarEditAction === 'ParentDrag' ||
        this.taskBarEditAction === 'ProgressResizing' || this.taskBarEditAction === 'LeftResizing' ||
        this.taskBarEditAction === 'RightResizing') {
            this.dragMouseLeave = false;
        }
        else {
            this.dragMouseLeave = true;
        }
    }

    /**
     * To cancel the taskbar edt action.
     *
     * @returns {void} .
     * @private
     */
    public cancelTaskbarEditActionInMouseLeave(): void {
        this.parent.editModule.reUpdatePreviousRecords(true);
    }

    /**
     * To stop the scroll timer.
     *
     * @returns {void} .
     * @private
     */
    public stopScrollTimer(): void {
        window.clearInterval(this.scrollTimer);
        this.scrollTimer = null;
    }

    /**
     * To initialize the public property.
     *
     * @returns {void} .
     * @private
     */
    protected initPublicProp(): void {
        this.taskBarEditElement = null;
        this.taskBarEditRecord = null;
        this.taskBarEditAction = null;
        this.connectorSecondElement = null;
        this.connectorSecondRecord = null;
        this.connectorSecondAction = null;
        this.highlightedSecondElement = null;
        this.fromPredecessorText = null;
        this.toPredecessorText = null;
        this.finalPredecessor = null;
        this.drawPredecessor = false;
        this.roundOffDuration = true;
        this.dragMouseLeave = false;
        this.isMouseDragged = false;
        this.previousItemProperty = ['left', 'progress', 'duration', 'isMilestone', 'startDate', 'endDate', 'width', 'progressWidth',
            'autoLeft', 'autoDuration', 'autoStartDate', 'autoEndDate', 'autoWidth', 'segments'];
        this.tapPointOnFocus = false;
        this.touchEdit = false;
    }

    protected resolveCondition<T>(condition: boolean, ifTrue: T, ifFalse: T): T {
        return condition ? ifTrue : ifFalse;
    }

    protected multipleSelectionEnabled(): void {
        if (this.parent.selectionModule &&
            this.parent.selectionSettings.mode !== 'Cell'
            && this.parent.selectionSettings.type === 'Multiple') {
            this.parent.selectionModule.hidePopUp();
        }
    }

    protected isMouseDragCheck(): void {
        if (!this.isMouseDragged && this.taskBarEditAction && ((this.mouseDownX !== this.mouseMoveX) &&
            ((this.mouseDownX + 3) < this.mouseMoveX || (this.mouseDownX - 3) > this.mouseMoveX)
            || (this.mouseDownY !== this.mouseMoveY) &&
            ((this.mouseDownY + 3) < this.mouseMoveY || (this.mouseDownY - 3) > this.mouseMoveY))) {
            this.isMouseDragged = true;
            this.parent.initiateEditAction(true);
            const item: ITaskData = this.taskBarEditRecord.ganttProperties;
            this.previousItem = this.parent.timelineModule.extendFunction(item, this.previousItemProperty) as ITaskData;
            if (this.taskBarEditAction !== 'ConnectorPointLeftDrag' &&
                this.taskBarEditAction !== 'ConnectorPointRightDrag' &&
                !(this.parent.viewType === 'ResourceView' && this.taskBarEditAction === 'ParentDrag')) {
                this.editTooltip.showHideTaskbarEditTooltip(true, this.segmentIndex);
            }
            this.taskBarEditElement.setAttribute('aria-grabbed', 'true');
        }
    }
}
