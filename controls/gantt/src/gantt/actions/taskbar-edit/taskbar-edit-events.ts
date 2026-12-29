import * as cls from '../../base/css-constants';
import { CalendarContext } from '../../base/calendar-context';
import { IDependencyEventArgs, IGanttData, IPredecessor, ITaskData, ITaskSegment, ITaskbarEditedEventArgs } from '../../base/interface';
import { parentsUntil } from '../../base/utils';
import { addClass, classList, closest, extend, isNullOrUndefined, removeClass } from '@syncfusion/ej2-base';
import { TaskbarEditResize } from './taskbar-edit-resize';

/**
 * The dependency and taskbarEdited events, and connector-line updates. Depth 2.
 *
 * One layer of the `TaskbarEdit` class, not a collaborator. `TaskbarEdit`
 * extends the top of this chain, so every member below is part of
 * `TaskbarEdit` at runtime. See ./taskbar-edit.ts for the full chain.
 */
export abstract class TaskbarEditEvents extends TaskbarEditResize {
    // eslint-disable-next-line
    protected triggerDependencyEvent(e: PointerEvent, mouseUp?: boolean): void {
        const parentWithZoomStyle: Element = this.parent.element.closest('[style*="zoom"]');
        let zoomedPageY: number;
        if (parentWithZoomStyle) {
            const zoom1: number = parseFloat((getComputedStyle(parentWithZoomStyle) as CSSStyleDeclaration).zoom);
            zoomedPageY = e.pageY / zoom1;
        }
        const fromItem: ITaskData = this.taskBarEditRecord.ganttProperties;
        const toItem: ITaskData = this.connectorSecondRecord ? this.connectorSecondRecord.ganttProperties : null;
        let predecessor: string;
        let currentTarget: string;
        const target: Element = this.getElementByPosition(e);
        const element: HTMLElement = target as HTMLElement;
        const uniqueId: string = this.parent.viewType === 'ResourceView' ? fromItem.taskId : fromItem.rowUniqueID;

        let predType: string;
        if (this.taskBarEditAction === 'ConnectorPointLeftDrag') {
            predType = this.resolveCondition<string>(
                this.parent.enableRtl,
                'F',
                'S'
            );
            predecessor = uniqueId + predType;
        } else if (this.taskBarEditAction === 'ConnectorPointRightDrag') {
            predType = this.resolveCondition<string>(
                this.parent.enableRtl,
                'S',
                'F'
            );
            predecessor = uniqueId + predType;
        }

        if (this.connectorSecondAction) {
            if (this.connectorSecondAction === 'ConnectorPointLeftDrag') {
                const secondType: 'F' | 'S' = this.resolveCondition<'F' | 'S'>(
                    this.parent.enableRtl,
                    'F',
                    'S'
                );
                predecessor += secondType;
                predType += secondType;
                currentTarget = this.resolveCondition<'finish' | 'start'>(
                    this.parent.enableRtl,
                    'finish',
                    'start'
                );
            } else if (this.connectorSecondAction === 'ConnectorPointRightDrag') {
                const secondType: 'S' | 'F' = this.resolveCondition<'S' | 'F'>(
                    this.parent.enableRtl,
                    'S',
                    'F'
                );
                predecessor += secondType;
                predType += secondType;
                currentTarget = this.resolveCondition<'start' | 'finish'>(
                    this.parent.enableRtl,
                    'start',
                    'finish'
                );
            }
        }

        if (isNullOrUndefined(toItem)) {
            this.drawPredecessor = false;
            return;
        }
        if (toItem.predecessorsName) {
            this.finalPredecessor = toItem.predecessorsName + ',' + predecessor;
        } else {
            this.finalPredecessor = predecessor;
        }
        let isValidLink: boolean =
            this.parent.connectorLineEditModule.validatePredecessorRelation(this.connectorSecondRecord, this.finalPredecessor);
        const predObj: IPredecessor = {
            from: this.taskBarEditRecord.ganttProperties.taskId.toString(), to: toItem.taskId.toString(),
            offset: 0, isDrawn: true, offsetUnit: this.parent.durationUnit.toLocaleLowerCase(), type: predType
        };
        if (isValidLink && this.parent.viewType === 'ProjectView' && this.parent.allowParentDependency) {
            this.parent['cyclicValidator'].resolve();
            isValidLink = !this.parent['cyclicValidator'].wouldCreateCycleWhenAdding(predObj).wouldCreate;
        }
        const ids: string[] = this.parent.viewType === 'ResourceView' ? this.parent.getTaskIds() : this.parent.ids;
        const idsSet: Set<string> = new Set(ids);
        // eslint-disable-next-line
        const predecessorArray: IPredecessor[] = this.parent.predecessorModule.calculatePredecessor(predecessor, this.connectorSecondRecord, null, idsSet);
        const args: IDependencyEventArgs = {} as IDependencyEventArgs;
        args.fromItem = fromItem;
        args.toItem = toItem;
        args.newPredecessorString = this.finalPredecessor;
        args.predecessor = predecessorArray && predecessorArray[0];
        args.isValidLink = isValidLink;
        args.requestType = 'ValidateDependency';
        this.parent.trigger('actionBegin', args);
        if (!isNullOrUndefined(this.parent.loadingIndicator) && this.parent.loadingIndicator.indicatorType === 'Shimmer' && args.requestType !== 'ValidateDependency') {
            this.parent.showMaskRow();
        } else if (args.requestType !== 'ValidateDependency') {
            this.parent.showSpinner();
        }
        args.isValidLink = !isValidLink && args.isValidLink ? false : args.isValidLink;
        if (args.isValidLink) {
            if (!this.editTooltip.toolTipObj && !this.parent.isAdaptive) {
                this.editTooltip.showHideTaskbarEditTooltip(true, this.segmentIndex);
            }
            if (!isNullOrUndefined(this.editTooltip.toolTipObj)) {
                this.parent.connectorLineModule.tooltipTable.innerHTML = '';
                this.parent.connectorLineModule.tooltipTable.appendChild(this.parent.connectorLineModule.getConnectorLineTooltipInnerTd(
                    this.parent.editModule.taskbarEditModule.taskBarEditRecord.ganttProperties.taskName,
                    this.parent.editModule.taskbarEditModule.fromPredecessorText, '', ''
                ));
                const table: NodeList = this.parent.connectorLineModule.tooltipTable.querySelector('#toPredecessor').querySelectorAll('td');
                (table[1] as HTMLElement).innerText = toItem.taskName;
                (table[2] as HTMLElement).innerText = this.parent.localeObj.getConstant(currentTarget);
                if (!isNullOrUndefined(this.parent.connectorLineModule.tooltipTable.parentElement) &&
                    !isNullOrUndefined(this.parent.connectorLineModule.tooltipTable.parentElement.parentElement)) {
                    const tooltipElement: HTMLElement = this.parent.connectorLineModule.tooltipTable.parentElement.parentElement;
                    const effectiveY: number = this.resolveCondition<number>(
                        isNullOrUndefined(zoomedPageY),
                        e.pageY,
                        zoomedPageY
                    );
                    if (tooltipElement.offsetTop + tooltipElement.offsetHeight > effectiveY) {
                        tooltipElement.style.top = (e.pageY - tooltipElement.offsetHeight - 20) + 'px';
                    }
                }
            }
            this.drawPredecessor = true;
        } else {
            if (this.parent.isAdaptive) {
                if (target.classList.contains(cls.connectorPointLeft) ||
                    target.classList.contains(cls.connectorPointRight)) {
                    this.showHideActivePredecessors(true);
                }
            } else {
                addClass([element], [cls.connectorPointAllowBlock]);
            }
            this.drawPredecessor = false;
        }
    }

    /**
     * To trigger taskbar edited event.
     *
     * @param {ITaskbarEditedEventArgs} arg .
     * @returns {void} .
     * @private
     */
    public taskbarEdited(arg: ITaskbarEditedEventArgs): void {
        const args: ITaskbarEditedEventArgs = extend({}, arg);
        const ganttRecord: IGanttData = args.data;
        const taskData: ITaskData = ganttRecord.ganttProperties;
        const calendarContext: CalendarContext = taskData.calendarContext;
        const draggedRecIndex: number = this.parent.flatData.indexOf(ganttRecord);
        if ((this.parent.allowTaskbarDragAndDrop && this.taskBarEditAction === 'ChildDrag' || this.taskBarEditAction === 'ParentDrag' ||
                this.taskBarEditAction === 'MilestoneDrag' || this.taskBarEditAction === 'ManualParentDrag') && this.dragMoveY > 0 &&
                ((this.parent.viewType === 'ResourceView' && !ganttRecord.hasChildRecords) || this.parent.viewType === 'ProjectView')) {
            if (this.parent.rowDragAndDropModule) {
                const flatRecordCol: IGanttData[] = this.parent.enableDomVirtualization ? this.parent.treeGrid['currentDomVirtualRecords'] : this.parent.currentViewData;
                if (this.taskBarEditRecord.parentItem && flatRecordCol[this.taskBarEditRecord.parentItem.index] &&
                    ((this.parent.editedRecords.indexOf(flatRecordCol[this.taskBarEditRecord.parentItem.index as number]) === -1))) {
                    this.parent.editedRecords.push(flatRecordCol[this.taskBarEditRecord.parentItem.index as number]);
                }
                this.removeChildBorder();
                this.removeErrorElem();
                this.removetopOrBottomBorder();
                this.updatePosition = false;
                this.draggedRecordMarginTop = this.taskBarEditElement.style.marginTop;
                let row: Element;
                if (!isNullOrUndefined(this.droppedTarget)) {
                    row = closest(this.droppedTarget, 'tr.' + cls.chartRow);
                }
                this.handleRowDrop(row, flatRecordCol, draggedRecIndex);
                this.isClonedElement = false;
            }
            if (this.parent.showOverAllocation) {
                this.parent.ganttChartModule.renderOverAllocationContainer();
            }
        }
        if (args.taskBarEditAction === 'ProgressResizing') {
            if (args.previousData.progress !== taskData.progress) {
                const progressWidth: number = args.data.ganttProperties.progressWidth;
                const totalTaskWidth: number = args.data.ganttProperties.width;
                /* eslint-disable-next-line */
                const updatedValues: {progressWidth: number, totalTaskWidth: number} = this.validateProgressWidth(args.data.ganttProperties, progressWidth, totalTaskWidth);
                this.parent.setRecordValue(
                    'progress',
                    this.getProgressPercent(updatedValues.totalTaskWidth, updatedValues.progressWidth),
                    taskData,
                    true);
                if (ganttRecord.parentItem) {
                    this.parent.editModule.updateParentProgress(ganttRecord.parentItem);
                }
                if (!isNullOrUndefined(taskData.segments) && taskData.segments.length > 0) {
                    this.updateSegmentProgress(taskData);
                }
            }
        } else {
            const segments: ITaskSegment[] = args.data.ganttProperties.segments;
            if (!isNullOrUndefined(segments) && segments.length > 0
                && ((this.taskBarEditAction === 'LeftResizing' && this.segmentIndex !== 0)
                    || (this.taskBarEditAction === 'ChildDrag' && this.segmentIndex !== 0)
                    || (this.taskBarEditAction === 'RightResizing'))) {
                const segment: ITaskSegment = segments[this.segmentIndex as number];
                const ganttProp: ITaskData = this.taskBarEditRecord.ganttProperties;
                const previousSegment: ITaskSegment = this.segmentIndex === 0 ? null
                    : segments[this.segmentIndex - 1];
                const nextSegment: ITaskSegment = this.segmentIndex === segments.length - 1 ? null
                    : segments[this.segmentIndex + 1];
                const sDate: Date = !isNullOrUndefined(nextSegment) ?
                    new Date(nextSegment.startDate.getTime()) : this.parent.cloneProjectEndDate;
                const eDate: Date = !isNullOrUndefined(previousSegment) ?
                    new Date(previousSegment.endDate.getTime()) : this.parent.cloneProjectStartDate;
                const cStartDate: Date = new Date(segment.startDate.getTime());
                const cEndDate: Date = new Date(segment.endDate.getTime());
                cStartDate.setDate(cStartDate.getDate());
                cEndDate.setDate(cEndDate.getDate());
                if (this.parent.includeWeekend || calendarContext.exceptionsRanges.length > 0) {
                    sDate.setHours(0, 0, 0, 0);
                    eDate.setHours(0, 0, 0, 0);
                    cStartDate.setDate(cStartDate.getDate() - 1);
                    cEndDate.setDate(cEndDate.getDate() + 1);
                    cStartDate.setHours(0, 0, 0, 0);
                    cEndDate.setHours(0, 0, 0, 0);
                    if (cStartDate.getTime() <= eDate.getTime() && !isNullOrUndefined(previousSegment) && !isNullOrUndefined(segment)) {
                        const segmentIndexes: { firstSegmentIndex: number, secondSegmentIndex: number }[] = [
                            { 'firstSegmentIndex': previousSegment.segmentIndex, 'secondSegmentIndex': segment.segmentIndex }
                        ];
                        this.parent.chartRowsModule.mergeTask(ganttProp.taskId, segmentIndexes);
                    } else if (cEndDate.getTime() >= sDate.getTime() && this.segmentIndex !== segments.length - 1) {
                        const segmentIndexes: { firstSegmentIndex: number, secondSegmentIndex: number }[] = [
                            { 'firstSegmentIndex': segment.segmentIndex, 'secondSegmentIndex': nextSegment.segmentIndex }
                        ];
                        this.parent.chartRowsModule.mergeTask(ganttProp.taskId, segmentIndexes);
                    } else if (cEndDate.getTime() >= sDate.getTime()) {
                        segment.endDate.setDate(this.parent.cloneProjectEndDate.getDate() - 1);
                        segment.startDate = this.parent.dataOperation.getStartDate(
                            segment.endDate, segment.duration, ganttProp.durationUnit, ganttProp);
                        // eslint-disable-next-line
                        for (let i = segments.length - 2; i >= 0; i--) {
                            const segment: ITaskSegment = Object.assign({}, segments[i as number]);
                            if (!isNullOrUndefined(segment)) {
                                const eDate: Date = new Date(segment.endDate);
                                eDate.setDate(eDate.getDate() - segment.offsetDuration);
                                segment.endDate = eDate;
                                segment.startDate = this.parent.dataOperation.getStartDate(segment.endDate, segment.duration,
                                                                                           ganttProp.durationUnit, ganttProp);
                            }
                        }
                    }
                }
                else {
                //Hits while dragging taskbar toward right & taskbar rightside resizing:
                    if (cEndDate.getTime() <= sDate.getTime() && this.segmentIndex !== segments.length - 1 &&
                        this.shouldIgnoreWeekendExceptions(calendarContext) &&
                    this.parent.dataOperation.getDuration((this.parent.dataOperation.checkStartDate(
                        cEndDate, taskData, false)), sDate, taskData.durationUnit, false, false, undefined, calendarContext) === 0 ) {
                        const segmentIndexes: { firstSegmentIndex: number; secondSegmentIndex: number }[] = [
                            { 'firstSegmentIndex': segment.segmentIndex, 'secondSegmentIndex': nextSegment.segmentIndex }
                        ];
                        this.parent.chartRowsModule.mergeTask(ganttProp.taskId, segmentIndexes);
                    }
                    //Hits while dragging taskbar toward left & taskbar leftside resizing:
                    else if (cStartDate.getTime() >= eDate.getTime() &&
                        !isNullOrUndefined(previousSegment) && !isNullOrUndefined(segment) &&
                        this.shouldIgnoreWeekendExceptions(calendarContext) &&
                        this.parent.dataOperation.getDuration((this.parent.dataOperation.checkEndDate(
                            cStartDate, taskData, false)), eDate, taskData.durationUnit, false, false, undefined, calendarContext) === 0) {
                        const segmentIndexes: { firstSegmentIndex: number; secondSegmentIndex: number }[] = [
                            { 'firstSegmentIndex': previousSegment.segmentIndex, 'secondSegmentIndex': segment.segmentIndex }
                        ];
                        this.parent.chartRowsModule.mergeTask(ganttProp.taskId, segmentIndexes);
                    }
                }
            }
            this.parent.dataOperation.updateWidthLeft(args.data);
        }
        this.isDragged = false;
        this.parent.dataOperation.updateTaskData(ganttRecord);
        this.parent.editModule.initiateUpdateAction(args);
    }

    /**
     *
     * @param {PointerEvent} e .
     * @returns {void} .
     * @private
     */
    public updateConnectorLineSecondProperties(e: PointerEvent): void {
        const target: Element = this.getElementByPosition(e);
        const element: Element = parentsUntil(target, cls.taskBarMainContainer);
        const isBigger: boolean = document.body.className.includes('e-bigger');
        this.connectorSecondAction = null;
        let scrollTop: number = 0;
        if (parentsUntil(target, cls.connectorPointLeft)) {
            this.connectorSecondAction = 'ConnectorPointLeftDrag';
            this.toPredecessorText = 'Start';
        } else if (parentsUntil(target, cls.connectorPointRight)) {
            this.connectorSecondAction = 'ConnectorPointRightDrag';
            this.toPredecessorText = 'Finish';
        } else {
            this.connectorSecondAction = null;
            this.toPredecessorText = null;
        }
        if (this.taskBarEditElement !== element && this.taskBarEditElement !== this.highlightedSecondElement) {
            if (this.parent.enableDomVirtualization && this.parent.domVirtualizationModule) {
                const taskTable: HTMLElement = this.parent.chartRowsModule.taskTable;
                const transform: string = taskTable ? taskTable.style.transform : '';
                const rowPosition: number = transform.indexOf('(') === -1 ? 0 :
                    parseFloat(transform.substring(transform.indexOf('(') + 1));
                if (!isNaN(rowPosition)) {
                    scrollTop = rowPosition;
                }
            } else if (this.parent.virtualScrollModule && this.parent.enableVirtualization) {
                const top: number = this.parent.virtualScrollModule.getTopPosition();
                scrollTop = top;
            }
            if ((this.parent.virtualScrollModule && this.parent.enableVirtualization &&
                !this.elementOffsetLeft) || !this.parent.enableVirtualization) {
                const chartRoot: HTMLElement = this.parent.ganttChartModule.chartBodyContainer;
                if (chartRoot && chartRoot.style.position === 'relative') {
                    this.rootContainerOffsetLeft = chartRoot.offsetLeft;
                    this.rootContainerOffsetTop = chartRoot.offsetTop;
                } else {
                    this.rootContainerOffsetLeft = 0;
                    this.rootContainerOffsetTop = 0;
                }
                if (!this.parent.allowParentDependency) {
                    this.elementOffsetLeft = (this.realTaskbarElement as HTMLElement).offsetLeft - ((isBigger) ? 10 : 0);
                    this.elementOffsetTop = (this.realTaskbarElement as HTMLElement).parentElement.offsetTop +
                    (this.realTaskbarElement as HTMLElement).offsetHeight / 3 + scrollTop;
                }
                else {
                    if (this.taskBarEditElement.children[0].classList.contains('e-manualparent-main-container')) {
                        this.elementOffsetLeft = (this.realTaskbarElement as HTMLElement).children[0]['offsetLeft'] +
                        (this.realTaskbarElement as HTMLElement).offsetLeft - ((isBigger) ? 10 : 0);
                        this.elementOffsetTop = (((this.realTaskbarElement as HTMLElement).parentElement.offsetTop + (this.realTaskbarElement as HTMLElement).offsetHeight / 3 - 5) + this.taskBarEditElement.children[0]['offsetTop']) + scrollTop;
                    }
                    else {
                        this.elementOffsetLeft = (this.realTaskbarElement as HTMLElement).offsetLeft - (this.resolveCondition<number>(
                            isBigger,
                            10,
                            0
                        ));
                        this.elementOffsetTop = (this.realTaskbarElement as HTMLElement).parentElement.offsetTop +
                        (this.realTaskbarElement as HTMLElement).offsetHeight / 3 + scrollTop;
                    }
                }
                this.elementOffsetWidth = (this.realTaskbarElement as HTMLElement).offsetWidth + (this.resolveCondition<number>(
                    isBigger,
                    20,
                    0
                ));
                this.elementOffsetHeight = (this.realTaskbarElement as HTMLElement).offsetHeight;
            }
            this.showHideTaskBarEditingElements(element, this.highlightedSecondElement, true);
        }
        if (isNullOrUndefined(this.connectorSecondAction) && !isNullOrUndefined(this.connectorSecondElement) &&
                (!this.connectorSecondRecord.hasChildRecords || this.connectorSecondRecord.hasChildRecords &&
                this.parent.allowParentDependency)) {
            this.editTooltip.showHideTaskbarEditTooltip(false, this.segmentIndex);
            removeClass([this.connectorSecondElement.querySelector('.' + cls.connectorPointLeft)], [cls.connectorPointAllowBlock]);
            removeClass([this.connectorSecondElement.querySelector('.' + cls.connectorPointRight)], [cls.connectorPointAllowBlock]);
        }
        this.connectorSecondElement = this.connectorSecondAction ? element : null;
        this.highlightedSecondElement = element;
        this.connectorSecondRecord = isNullOrUndefined(this.connectorSecondElement) ?
            null : this.parent.ganttChartModule.getRecordByTaskBar(this.connectorSecondElement);
    }
}
