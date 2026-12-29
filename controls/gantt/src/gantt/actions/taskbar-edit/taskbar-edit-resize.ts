import * as cls from '../../base/css-constants';
import { CalendarContext } from '../../base/calendar-context';
import { Gantt } from '../../base/gantt';
import { IGanttData, ITaskData, ITaskSegment } from '../../base/interface';
import { parentsUntil, isAggregateRow } from '../../base/utils';
import { classList, closest, getValue, isNullOrUndefined } from '@syncfusion/ej2-base';
import { TaskbarEditPosition } from './taskbar-edit-position';

/**
 * Left/right resizing, drop position and the auto-scroll tick. Depth 2.
 *
 * One layer of the `TaskbarEdit` class, not a collaborator. `TaskbarEdit`
 * extends the top of this chain, so every member below is part of
 * `TaskbarEdit` at runtime. See ./taskbar-edit.ts for the full chain.
 */
export abstract class TaskbarEditResize extends TaskbarEditPosition {
    /**
     * To update left and width while perform taskbar right resize operation.
     *
     * @param {PointerEvent} e .
     * @returns {void} .
     * @private
     */
    protected enableRightResizing(e: PointerEvent): void {
        const item: ITaskData = this.taskBarEditRecord.ganttProperties;
        let differenceWidth: number = 0;
        if (this.taskBarEditElement.classList.contains('e-segmented-taskbar') && item.segments.length > 1) {
            const segments: ITaskSegment[] = this.taskBarEditRecord.ganttProperties.segments.map((e: ITaskSegment) => Object.assign({}, e));
            const segment: ITaskSegment = segments[this.segmentIndex];
            if (this.mouseDownX > this.mouseMoveX) {
                if (this.mouseMoveX > (item.left + segment.left) && (this.mouseDownX - this.mouseMoveX) > 3) {
                    differenceWidth = isNullOrUndefined(this.previousMouseMove) ?
                        (this.mouseDownX - this.mouseMoveX) : (this.previousMouseMove - this.mouseMoveX);
                    this.previousMouseMove = this.mouseMoveX;
                    segment.width = segment.width - differenceWidth;
                } else {
                    if (this.mouseMoveX < (item.left + segment.left)) {
                        const segmentWidth: number = (this.parent.timelineModule.isSingleTier &&
                        (this.parent.timelineModule.customTimelineSettings.bottomTier.unit === 'Hour' ||
                          this.parent.timelineModule.customTimelineSettings.topTier.unit === 'Hour' ||
                          this.parent.timelineModule.customTimelineSettings.bottomTier.unit === 'Minutes' ||
                          this.parent.timelineModule.customTimelineSettings.topTier.unit === 'Minutes') ) ||
                          (this.parent.timelineModule.customTimelineSettings.bottomTier.unit === 'Hour' ||
                            this.parent.timelineModule.customTimelineSettings.bottomTier.unit === 'Minutes') ?
                            this.parent.timelineModule.customTimelineSettings.timelineUnitSize :
                            this.parent.perDayWidth;
                        segment.width = segmentWidth;
                    }
                }
            } else {
                if (this.mouseMoveX > segment.left) {
                    differenceWidth = isNullOrUndefined(this.previousMouseMove) ?
                        (this.mouseMoveX - this.mouseDownX) : (this.mouseMoveX - this.previousMouseMove);
                    this.previousMouseMove = this.mouseMoveX;
                    segment.width = segment.width + differenceWidth;
                }
            }
            let width: number;
            const nextSegment: ITaskSegment = this.segmentIndex !== segments.length - 1 ? segments[this.segmentIndex + 1] : null;
            if (!isNullOrUndefined(nextSegment)) {
                if (!this.taskBarEditElement.classList.contains('e-segment-last')) {
                    width = (segment.left + segment.width) > nextSegment.left ? (nextSegment.left - segment.left) : segment.width;
                }
                segment.width = width;
            }
            if (this.segmentIndex === item.segments.length - 1) {
                if (this.segmentIndex === 0) {
                    this.parent.setRecordValue('width', segment.width, item, true);
                }
            }
            this.parent.setRecordValue('segments', segments, item, true);
            this.parent.dataOperation.updateMappingData(this.taskBarEditRecord, 'segments');
        } else {
            if (this.mouseDownX > this.mouseMoveX) {
                if (this.mouseMoveX > item.left && (this.mouseDownX - this.mouseMoveX) > 3) {
                    differenceWidth = this.mouseDownX - this.mouseMoveX;
                    this.parent.setRecordValue('width', this.previousItem.width - differenceWidth, item, true);
                } else {
                    if (this.mouseMoveX < item.left) {
                        this.parent.setRecordValue('width', 3, item, true);
                    }
                }
            } else {
                if (this.mouseMoveX > item.left) {
                    differenceWidth = this.mouseMoveX - this.mouseDownX;
                    this.parent.setRecordValue('width', this.previousItem.width + differenceWidth, item, true);
                }
            }
            if (item.segments && item.segments.length === 1) {
                item.segments[0].width = item.width;
            }
            this.updateEditPosition(e, item);
        }
    }

    /**
     * To update left and width while perform taskbar left resize operation.
     *
     * @param {PointerEvent} e .
     * @returns {void} .
     * @private
     */
    protected enableLeftResizing(e: PointerEvent): void {
        const item: ITaskData = this.taskBarEditRecord.ganttProperties;
        let differenceWidth: number = 0;
        if (this.taskBarEditElement.classList.contains('e-segmented-taskbar') && item.segments.length > 1) {
            this.enableSplitTaskLeftResize(item);
        } else {
            if (this.mouseDownX > this.mouseMoveX) {
                if (this.mouseMoveX < (item.left + item.width)) {
                    differenceWidth = this.mouseDownX - this.mouseMoveX;
                    if (item.left > 0) {
                        this.parent.setRecordValue('left', this.previousItem.left - differenceWidth, item, true);
                        this.parent.setRecordValue('width', this.previousItem.width + differenceWidth, item, true);
                    }
                } else {
                    if (this.mouseMoveX > (item.left + item.width)) {
                        differenceWidth = this.mouseDownX - this.mouseMoveX;
                        this.parent.setRecordValue('left', this.previousItem.left - differenceWidth, item, true);
                        this.parent.setRecordValue('width', 3, item, true);
                    }
                }
            } else {
                if (this.mouseMoveX < (item.left + item.width)) {
                    differenceWidth = this.mouseMoveX - this.mouseDownX;
                    if ((item.left) < (item.left + item.width) &&
                        ((this.previousItem.left + differenceWidth) <= (this.previousItem.left + this.previousItem.width))) {
                        this.parent.setRecordValue('left', this.previousItem.left + differenceWidth, item, true);
                        this.parent.setRecordValue('width', this.previousItem.width - differenceWidth, item, true);
                    }
                } else {
                    differenceWidth = this.mouseMoveX - this.mouseDownX;
                    this.parent.setRecordValue('left', this.previousItem.left + differenceWidth, item, true);
                    this.parent.setRecordValue('width', 3, item, true);
                }
            }
            if (item.segments && item.segments.length === 1) {
                item.segments[0].width = item.width;
            }
            this.updateEditPosition(e, item);
            this.parent.setRecordValue(
                'left', (this.previousItem.left + this.previousItem.width - item.width), item, true);
        }
    }

    protected processDropPosition(event: PointerEvent, target: Element, chartRowElement: Element): void {
        if (!chartRowElement) {
            return;
        }
        let droppedTreeGridRowElement: Element;
        let rowPositionHeight: number = 0;
        if (this.parent.enableVirtualization || this.parent.enableDomVirtualization) {
            droppedTreeGridRowElement = this.parent.treeGrid.getRows().filter((data: HTMLTableRowElement) => {
                return parseInt(data.getAttribute('aria-rowindex'), 10) - 1 === parseInt(chartRowElement.getAttribute('aria-rowindex'), 10) - 1;
            })[0];
        }
        else {
            droppedTreeGridRowElement = this.parent.treeGrid.getRows()[parseInt(chartRowElement.getAttribute('aria-rowindex'), 10) - 1];
        }
        this.removeFirstBorder(droppedTreeGridRowElement);
        this.removeLastBorder(droppedTreeGridRowElement);
        if (!isNullOrUndefined(droppedTreeGridRowElement) && droppedTreeGridRowElement.getAttribute('data-uid') === this.draggedTreeGridRowElement.getAttribute('data-uid')
            || !parentsUntil(target, 'e-chart-rows-container')) {
            this.parent.rowDragAndDropModule['dropPosition'] = 'Invalid';
            this.addErrorElem();
        }
        const tObj: Gantt = this.parent;
        let rowTop: number = 0;
        const toolHeight: number = tObj.toolbarModule ?
            this.parent.toolbarModule.element.offsetHeight : 0;
        const positionOffSet: { top: number, left: number, width?: number, height?: number } =
        this.parent.getOffsetRect(tObj.element);
        const contentHeight: number =
        (tObj.treeGrid.getHeaderContent() as HTMLElement).offsetHeight + positionOffSet.top + toolHeight;
        const scrollTop: number = (tObj.treeGrid.getContent() as HTMLElement).firstElementChild.scrollTop;
        if (!isNullOrUndefined(droppedTreeGridRowElement)) {
            rowPositionHeight = (droppedTreeGridRowElement as HTMLElement).offsetTop - scrollTop;
        }
        if (this.parent.enableVirtualization || this.parent.enableDomVirtualization) {
            rowTop = this.parent.getOffsetRect(droppedTreeGridRowElement as HTMLElement).top;
        }
        else {
            rowTop = rowPositionHeight + contentHeight;
        }
        const rowBottom: number = rowTop + this.draggedTreeGridRowHeight;
        const difference: number = rowBottom - rowTop;
        const divide: number = difference / 3;
        const topRowSegment: number = rowTop + divide;
        const middleRowSegment: number = topRowSegment + divide;
        const bottomRowSegment: number = middleRowSegment + divide;
        const posy: number = (event.type === 'mousemove') ? event.pageY : ((
            !isNullOrUndefined(event['changedTouches'])) ? event['changedTouches'][0].pageY : null);
        const isTopSegment: boolean = posy <= topRowSegment;
        const isMiddleRowSegment: boolean = (posy <= middleRowSegment && posy > topRowSegment);
        const isBottomRowSegment: boolean = (posy <= bottomRowSegment && posy > middleRowSegment);
        if (isMiddleRowSegment || isBottomRowSegment || isTopSegment) {
            let rowElement: HTMLElement;
            if (this.parent.enableVirtualization) {
                const index: number = this.parent.treeGrid.getRows().indexOf(droppedTreeGridRowElement as HTMLTableRowElement);
                rowElement = this.parent.getRowByIndex(index);
            }
            else {
                rowElement = this.parent.getRowByIndex(parseInt(droppedTreeGridRowElement.getAttribute('aria-rowindex'), 10) - 1);
            }
            if (!rowElement) { return; }
            const rowIndex: number = getValue('rowIndex', rowElement);
            const droppedTreeGridRecord: IGanttData = this.parent.currentViewData[rowIndex as number];
            if (isAggregateRow(droppedTreeGridRecord)) {
                return;
            }
            let isValid: boolean = true;
            if (this.parent.viewType === 'ResourceView' && !this.taskBarEditRecord.hasChildRecords && !droppedTreeGridRecord.hasChildRecords &&
            !isNullOrUndefined(droppedTreeGridRecord.parentItem) &&
            this.taskBarEditRecord.parentItem.taskId === droppedTreeGridRecord.parentItem.taskId) {
                isValid = false;
            }
            if (droppedTreeGridRecord) {
                this.ensurePosition([this.taskBarEditRecord], droppedTreeGridRecord);
            }
            if (isValid) {
                if (this.parent.rowDragAndDropModule['dropPosition'] !== 'Invalid') {
                    if (isTopSegment) {
                        this.parent.rowDragAndDropModule['dropPosition'] = 'above';
                        this.removeChildBorder();
                        this.removeErrorElem();
                        this.removetopOrBottomBorder();
                        this.topOrBottomBorder(rowElement);
                    }
                    if (isMiddleRowSegment) {
                        this.parent.rowDragAndDropModule['dropPosition'] = 'child';
                        this.removetopOrBottomBorder();
                        this.addRemoveClasses(rowElement.children, true, 'e-childborder');
                    }
                    if (isBottomRowSegment) {
                        this.parent.rowDragAndDropModule['dropPosition'] = 'below';
                        this.removetopOrBottomBorder();
                        this.removeErrorElem();
                        this.removeChildBorder();
                        this.removeFirstBorder(droppedTreeGridRowElement);
                        this.topOrBottomBorder(droppedTreeGridRowElement);
                    }
                }
            }
        }
    }

    protected handleScrollTimerTick(direction: string, leftSign: number): number {
        if (this.parent.isDestroyed || !this.parent.ganttChartModule || !this.parent.ganttChartModule.scrollObject
            || !this.parent.treeGrid || !this.parent.treeGrid.element) {
            this.stopScrollTimer();
            return leftSign;
        }
        if (Math.sign(this.timerCount) === -1) {
            leftSign = -1;
            this.timerCount = Math.abs(this.timerCount);
        }
        if (direction === 'right') {
            const timelineWidth: number = this.resolveCondition<number>(
                this.parent.enableTimelineVirtualization,
                this.parent.timelineModule.wholeTimelineWidth,
                this.parent.timelineModule.totalTimelineWidth
            );
            this.timerCount = this.resolveCondition<number>(
                (this.timerCount + 1) >= timelineWidth,
                timelineWidth,
                this.timerCount + 1
            );
        }
        else if (direction === 'bottom') {
            this.timerCount = this.timerCount + 1;
        }
        else {
            this.timerCount = (this.timerCount - 1) < 0 ? 0 : (this.timerCount - 1);
        }
        if (direction === 'bottom' || direction === 'top') {
            this.parent.ganttChartModule.scrollObject.setScrollTop(this.timerCount);
        } else {
            this.parent.ganttChartModule.scrollObject.setScrollLeft(this.timerCount, leftSign);
        }
        if (this.taskBarEditAction === 'ConnectorPointLeftDrag'
            || this.taskBarEditAction === 'ConnectorPointRightDrag') {
            this.drawFalseLine();
        }
        return leftSign;
    }

    /**
     * To get taskbar edit actions.
     *
     * @param {PointerEvent} e .
     * @returns {string} .
     * @private
     */
    protected getTaskBarAction(e: PointerEvent): string {
        const mouseDownElement: Element = this.getElementByPosition(e);
        const data: IGanttData = this.taskBarEditRecord;
        let action: string = '';
        if (mouseDownElement.classList.contains(cls.taskBarLeftResizer)) {
            action = 'LeftResizing';
        } else if (mouseDownElement.classList.contains(cls.taskBarRightResizer)) {
            action = 'RightResizing';
        } else if ((mouseDownElement.classList.contains(cls.childProgressResizer) ||
            closest(mouseDownElement, '.' + cls.childProgressResizer)) && (this.parent.taskFields.progress)) {
            action = 'ProgressResizing';
        } else if (mouseDownElement.classList.contains(cls.connectorPointLeft)) {
            action = 'ConnectorPointLeftDrag';
        } else if (mouseDownElement.classList.contains(cls.connectorPointRight)) {
            action = 'ConnectorPointRightDrag';
        } else if (mouseDownElement.classList.contains(cls.manualParentRightResizer)) {
            action = 'ParentResizing';
        } else if (mouseDownElement.classList.contains(cls.manualParentTaskBar) ||
            mouseDownElement.classList.contains(cls.manualParentMainContainer) ||
            mouseDownElement.classList.contains(cls.manualParentMilestone)
        ) {
            action = 'ManualParentDrag';
        } else if (data) {
            action = data.hasChildRecords ? this.resolveCondition<string>(
                data[this.parent.taskFields.manual],
                '',
                'ParentDrag'
            ) : data.ganttProperties.isMilestone ? 'MilestoneDrag' : 'ChildDrag';
        }
        return action;
    }

    /**
     * To get date by left value.
     *
     * @param {number} left .
     * @param {boolean} isMilestone .
     * @param {ITaskData} property .
     * @returns {Date} .
     * @private
     */
    public getDateByLeft(left: number, isMilestone?: boolean, property?: ITaskData): Date {
        const timelineStartDate: Date = new Date(this.parent.timelineModule.timelineStartDate.toString());
        let pStartDate: Date = new Date(timelineStartDate);
        const milliSecondsPerPixel: number = (24 * 60 * 60 * 1000) / this.parent.perDayWidth;
        let calculatedDate: Date = new Date(pStartDate); // Renamed from tempStartDate
        const calendarContext: CalendarContext = property && property.calendarContext ?
            property.calendarContext : this.parent.defaultCalendarContext;
        // while dragging to get date without weekends
        if (!this.parent.timelineSettings.showWeekend) {
            calculatedDate = this.parent.timelineModule.calculateDateExcludingNonWorkingDays(left, pStartDate);
            pStartDate = calculatedDate;
        }
        else {
            calculatedDate.setTime(calculatedDate.getTime() + (left * milliSecondsPerPixel));
        }
        if (!this.parent.timelineSettings.showWeekend) {
            pStartDate = calculatedDate;
        }
        else {
            if (this.shouldAdjustForDst(calculatedDate, timelineStartDate, pStartDate)) {
                pStartDate.setTime(pStartDate.getTime() + ((left - (this.parent.perDayWidth / 24)) * milliSecondsPerPixel));
            } else {
                pStartDate.setTime(pStartDate.getTime() + (left * milliSecondsPerPixel));
            }
        }
        /* To render the milestone in proper date while editing */
        if (isMilestone && !isNullOrUndefined(property.predecessorsName) && property.predecessorsName !== '') {
            //  pStartDate.setDate(pStartDate.getDate() -1);
            const dayEndTime: number = this.parent['getCurrentDayEndTime'](
                this.resolveCondition<Date>(
                    property.isAutoSchedule,
                    property.autoEndDate,
                    property.endDate
                ),
                calendarContext
            );
            this.parent.dateValidationModule.setTime(dayEndTime, pStartDate);
            pStartDate = this.parent.dateValidationModule.checkStartDate(pStartDate, property, true);
        }
        const tierMode: string = this.resolveCondition<string>(
            this.parent.timelineModule.bottomTier !== 'None',
            this.parent.timelineModule.topTier,
            this.parent.timelineModule.bottomTier
        );
        if (tierMode !== 'Hour' && tierMode !== 'Minutes') {
            if (!this.parent.isInDst(pStartDate) && this.parent.isInDst(
                new Date(this.parent.timelineModule.timelineStartDate.toString()))) {
                pStartDate.setTime(pStartDate.getTime() + (60 * 60 * 1000));
            }
            // else if (!this.parent.isInDst(new Date(this.parent.timelineModule.timelineStartDate.toString())) && this.parent.isInDst(pStartDate)) {
            //     pStartDate.setTime(pStartDate.getTime() - (60 * 60 * 1000));
            // }
        }
        return pStartDate;
    }
}
