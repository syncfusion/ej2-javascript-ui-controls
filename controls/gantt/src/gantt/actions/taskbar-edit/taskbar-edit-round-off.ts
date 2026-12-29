import * as cls from '../../base/css-constants';
import { IGanttData, ITaskData, ITaskSegment, ITaskbarEditedEventArgs, MousePoint } from '../../base/interface';
import { parentsUntil } from '../../base/utils';
import { addClass, classList, createElement, extend, isNullOrUndefined } from '@syncfusion/ej2-base';
import { TaskbarEditEvents } from './taskbar-edit-events';

/**
 * Rounding an edit to the timeline grid, and updating the edit element. Depth 3.
 *
 * One layer of the `TaskbarEdit` class, not a collaborator. `TaskbarEdit`
 * extends the top of this chain, so every member below is part of
 * `TaskbarEdit` at runtime. See ./taskbar-edit.ts for the full chain.
 */
export abstract class TaskbarEditRoundOff extends TaskbarEditEvents {
    /**
     * To update taskbar edited elements on mouse down action.
     *
     * @param {PointerEvent} e .
     * @returns {void} .
     * @private
     */
    public updateTaskBarEditElement(e: PointerEvent): void {
        const target: Element = this.getElementByPosition(e);
        let cloneTaskBar: Node | Element | HTMLElement;
        let element: Element;
        if (target.classList.contains(cls.manualParentRightResizer) || target.classList.contains(cls.manualParentMainContainer)
            || target.classList.contains(cls.manualParentTaskBar)) {
            element = parentsUntil(target, cls.manualParentMainContainer);
        } else if (target.classList.contains(cls.manualParentMilestone)) {
            element = parentsUntil(target, cls.manualParentMilestone);
        } else {
            element = parentsUntil(target, cls.taskBarMainContainer);
            if (!isNullOrUndefined(element) && !target.classList.contains('e-connectorpoint-left') &&
                !target.classList.contains('e-connectorpoint-right')) {
                const currentRecord: IGanttData = this.parent.ganttChartModule.getRecordByTaskBar(element);
                if (currentRecord && currentRecord.ganttProperties && !isNullOrUndefined(currentRecord.ganttProperties.segments) &&
                currentRecord.ganttProperties.segments.length > 0) {
                    if (target.classList.contains('e-progressbar-handler-after')) {
                        for (let i: number = 0; i < currentRecord.ganttProperties.segments.length; i++) {
                            if (currentRecord.ganttProperties.segments[i as number].showProgress) {
                                element = element.querySelectorAll('.e-segmented-taskbar')[i as number];
                                break;
                            }
                        }
                    }
                    else {
                        element = parentsUntil(target, cls.childTaskBarInnerDiv);
                    }
                }
            }
        }
        if (this.parent.editSettings.allowTaskbarEditing && element) {
            this.showHideTaskBarEditingElements(element, this.editElement);
            this.editElement = element;
            this.realTaskbarElement = this.editElement;
            const index: string = this.editElement.getAttribute('data-segment-index');
            if (!isNullOrUndefined(index)) {
                this.segmentIndex = Number(index);
            } else {
                this.segmentIndex = -1;
            }
            this.taskBarEditRecord = this.parent.ganttChartModule.getRecordByTaskBar(this.editElement);
            if (e.type === 'mousedown' || e.type === 'touchstart' || e.type === 'click') {
                this.taskBarEditAction = this.getTaskBarAction(e);
                const index: string = this.editElement.getAttribute('data-segment-index');
                const currentRecord: IGanttData = this.parent.ganttChartModule.getRecordByTaskBar(element);
                const ganttprop: ITaskData = currentRecord.ganttProperties;
                const parentleft: number = this.editElement.parentElement.offsetLeft;
                this.currentData = currentRecord;
                const resizeElement: HTMLElement = createElement(
                    'div', { styles: 'height:100%;border-style:dashed;border-bottom:none;border-top:none;border-width:1px;position:absolute;z-index:10000' });
                addClass([resizeElement as HTMLElement], 'e-taskbar-resize-div');
                (resizeElement as HTMLElement).style.setProperty('width', ganttprop.width + 'px');
                const currentindex: string = this.editElement.getAttribute('data-segment-index');
                if (!isNullOrUndefined(ganttprop.segments) && this.parent.allowTaskbarDragAndDrop && this.taskBarEditAction !== 'LeftResizing' && this.taskBarEditAction !== 'RightResizing' && this.taskBarEditAction !== 'ProgressResizing') {
                    (resizeElement as HTMLElement).style.setProperty('left', ((this.resolveCondition<string>(
                        !isNullOrUndefined(ganttprop.segments),
                        parentleft + 'px',
                        ganttprop.left + 'px'
                    ))));
                }
                else {
                    (resizeElement as HTMLElement).style.setProperty('left', (((!isNullOrUndefined(ganttprop.segments) && ganttprop.segments.length > 1) ? parentleft + ganttprop.segments[Number(currentindex)].left + 'px' : (ganttprop.left) + 'px')));
                }
                const resizeTable: HTMLElement = this.parent.createElement('table');
                const resizetableBody: HTMLElement = this.parent.createElement('tbody');
                resizetableBody.appendChild(resizeElement);
                resizeTable.appendChild(resizetableBody);
                const Check: Element = this.parent.ganttChartModule.chartBodyContainer.querySelector('.e-clone-taskbar');
                let createTable: Element = null;
                if ((this.taskBarEditAction === 'ChildDrag' || this.taskBarEditAction === 'LeftResizing') && !isNullOrUndefined(index) && !isNullOrUndefined(index) ? Number(index) === 0 : false) {
                    cloneTaskBar = this.editElement.parentElement.cloneNode(true) as Node;
                } else {
                    if (this.segmentIndex !== -1 && this.parent.allowTaskbarDragAndDrop && this.taskBarEditAction !== 'LeftResizing' &&
                    this.taskBarEditAction !== 'RightResizing' && this.taskBarEditAction !== 'ProgressResizing') {
                        cloneTaskBar = this.editElement.parentElement.cloneNode(true) as Node;
                    }
                    else {
                        cloneTaskBar = this.editElement.cloneNode(true) as Node;
                    }
                }

                if (!Check) {
                    addClass([cloneTaskBar as HTMLElement], 'e-clone-taskbar');
                    (cloneTaskBar as HTMLElement).style.setProperty('position', 'absolute');
                    if (currentRecord.hasChildRecords && !currentRecord.ganttProperties.isAutoSchedule) {
                        const containerPosition: { top: number, left: number } =
                            this.parent.getOffsetRect(this.parent.ganttChartModule.chartBodyContainer);
                        const taskbarPosition: { top: number, left: number } = this.parent.getOffsetRect(this.editElement as HTMLElement);
                        if (this.editElement.classList.contains('e-manualparent-main-container')) {
                            (cloneTaskBar as HTMLElement).style.setProperty('left', (currentRecord.ganttProperties.left - currentRecord.ganttProperties.autoLeft) + 'px');
                        } else {
                            (cloneTaskBar as HTMLElement).style.setProperty(this.parent.enableRtl ?
                                'right' : 'left', Math.abs(taskbarPosition.left - containerPosition.left + Math.abs(this.parent.ganttChartModule.scrollElement.scrollLeft)) + 'px');
                        }
                    }
                    (cloneTaskBar as HTMLElement).style.setProperty('top', 0 + 'px');
                    createTable = this.parent.createElement('div');
                    const tableBody: HTMLElement = this.parent.createElement('div');
                    tableBody.appendChild(cloneTaskBar);
                    createTable.appendChild(tableBody);
                }
                if ((this.taskBarEditAction === 'ChildDrag' || this.taskBarEditAction === 'LeftResizing') && !isNullOrUndefined(index) && !isNullOrUndefined(index) ? Number(index) === 0 : false) {

                    const segmentedTasks: HTMLCollectionOf<HTMLElement> =
                        (cloneTaskBar as Element).getElementsByClassName('e-segmented-taskbar') as HTMLCollectionOf<HTMLElement>;
                    this.cloneTaskbarElement = segmentedTasks[Number(index)];
                }
                else {

                    this.cloneTaskbarElement = (cloneTaskBar as HTMLElement);
                }
                this.taskBarEditElement = this.cloneTaskbarElement;
                (this.taskbarElement as Element) = createTable;
                (this.taskbarResizer as Element) = resizeTable;
                this.currentIndex = index;
                this.roundOffDuration = true;
                if ((this.taskBarEditAction === 'ConnectorPointLeftDrag' || this.taskBarEditAction === 'ConnectorPointRightDrag') &&
                    isNullOrUndefined(this.parent.taskFields.dependency)) {
                    this.taskBarEditAction = null;
                }
                this.updateMouseDownProperties(e);
                if (this.parent.viewType === 'ResourceView' || this.parent.viewType === 'ProjectView') {
                    if (this.taskBarEditRecord.level === 0) {
                        return;
                    } else if (this.parent.enableMultiTaskbar) {
                        const parentRecord: IGanttData = this.parent.getTaskByUniqueID(this.taskBarEditRecord.parentItem.uniqueID);
                        if (!isNullOrUndefined(parentRecord) && !parentRecord.expanded) {
                            this.prevZIndex = (this.taskBarEditElement).style.zIndex;
                            (this.taskBarEditElement).style.zIndex = '1000';
                            if (this.taskBarEditElement.querySelector('.e-gantt-child-taskbar')) {
                                addClass([this.taskBarEditElement.querySelector('.e-gantt-child-taskbar')], 'e-collapsed-taskbar-drag');
                            }
                        }
                    }
                }
            }
        } else {
            if (this.parent.isAdaptive) {
                if (this.taskBarEditElement) {
                    this.showHideTaskBarEditingElements(element, this.editElement);
                }
                this.initPublicProp();
            } else {
                this.showHideTaskBarEditingElements(element, this.editElement);
            }
        }
    }

    /**
     * To perform taskbar edit operation.
     *
     * @param {PointerEvent} event .
     * @returns {void} .
     * @private
     */
    public taskBarEditedAction(event: PointerEvent): void {
        const args: ITaskbarEditedEventArgs = {} as ITaskbarEditedEventArgs;
        const x1: number = this.mouseDownX;
        const y1: number = this.mouseDownY;
        const item: IGanttData = this.taskBarEditRecord;
        const recordIndex: number = this.parent.ganttChartModule.getIndexByTaskBar(this.taskBarEditElement);
        const x2: number = this.mouseMoveX;
        const e: MousePoint = this.getCoordinate(event);
        const resMouseY: number = e.pageY - this.parent.ganttChartModule.chartBodyContainer.offsetTop;
        if ((this.taskBarEditAction === 'ConnectorPointLeftDrag' ||
            this.taskBarEditAction === 'ConnectorPointRightDrag') && !this.drawPredecessor) {
            this.dependencyCancel = true;
        }
        const parentRecord: IGanttData[] = [];
        if ((this.taskBarEditAction === 'ConnectorPointLeftDrag' ||
            this.taskBarEditAction === 'ConnectorPointRightDrag') && this.drawPredecessor && (!this.connectorSecondRecord.hasChildRecords ||
                this.connectorSecondRecord.hasChildRecords && this.parent.allowParentDependency)) {
            // RESTRICTION CHECK: Restrict dependency draw, if type is not listed in `allowedDependencyTypes` during taskbar connector line draw, if 'this.drawPredecessor' is true case
            if (this.finalPredecessor) {
                const typeMatches: RegExpMatchArray | null = this.finalPredecessor.match(/(FS|SS|FF|SF)/gi);
                if (typeMatches && this.parent.predecessorModule['isAllowedDependencyActive']()) {
                    for (const depType of typeMatches) {
                        if (!this.parent.predecessorModule.isAllowedDependencyType(depType.toUpperCase())) {
                            // Type is not listed in `allowedDependencyTypes` - cancel the operation
                            this.dependencyCancel = true;
                        }
                    }
                }
            }
            parentRecord.push(extend([], [], [this.taskBarEditRecord], true)[0]);
            if (this.parent.undoRedoModule && this.parent.undoRedoModule['getUndoCollection'].length > 0) {
                this.parent.undoRedoModule['getUndoCollection'][this.parent.undoRedoModule['getUndoCollection'].length - 1]['connectedRecords'] = parentRecord;
                if (this.parent.toolbarModule) {
                    this.parent.toolbarModule.enableItems([this.parent.controlId + '_undo'], true);
                }
            }
            this.parent.connectorLineEditModule.updatePredecessor(this.connectorSecondRecord, this.finalPredecessor);
        } else {
            if ((this.taskBarEditAction === 'ConnectorPointLeftDrag' ||
                this.taskBarEditAction === 'ConnectorPointRightDrag') ||
                (this.oldData &&
                    JSON.stringify(
                        this.parent.removeCalendarContext(item.ganttProperties)
                    ) === JSON.stringify(this.parent.removeCalendarContext(this.oldData.ganttProperties)))) {
                if (this.parent.undoRedoModule && this.parent.undoRedoModule['getUndoCollection'].length > 0) {
                    this.parent['totalUndoAction']--;
                    this.parent.undoRedoModule['getUndoCollection'].splice(this.parent.undoRedoModule['getUndoCollection'].length - 1, 1);
                    if (this.parent.toolbarModule) {
                        this.parent.toolbarModule.enableItems([this.parent.controlId + '_undo'], false);
                    }
                }
            }
            else {
                if (this.parent.undoRedoModule && this.parent.toolbarModule && this.parent.undoRedoModule['getUndoCollection'].length > 0) {
                    this.parent.toolbarModule.enableItems([this.parent.controlId + '_undo'], true);
                }
            }
            if (x1 !== x2 || (Math.abs(y1 - resMouseY) >= (this.parent.rowHeight - this.parent.taskbarHeight) / 2)) {
                if (item !== null) {
                    args.editingFields = item.ganttProperties;
                    args.data = item;
                    args.recordIndex = recordIndex;
                    args.previousData = this.previousItem;
                    args.taskBarEditAction = this.taskBarEditAction;
                    args.action = 'TaskbarEditing';
                    args.roundOffDuration = this.roundOffDuration;
                    args.target = this.targetElement;
                    this.taskbarEditedArgs = args;
                    this.taskbarEdited(args);
                }
            }
        }
        this.parent['isProjectDateUpdated'] = false;
    }

    /**
     * To get roundoff enddate.
     *
     * @param {ITaskData} ganttRecord .
     * @param {boolean} isRoundOff .
     * @returns {number} .
     * @private
     */
    protected getRoundOffEndLeft(ganttRecord: ITaskData, isRoundOff: boolean): number {
        const tierMode: string = this.parent.timelineModule.bottomTier !== 'None' ? this.parent.timelineModule.bottomTier :
            this.parent.timelineModule.topTier;
        let totalLeft: number = ganttRecord.width + ganttRecord.left;
        if (this.segmentIndex !== -1  && !isNullOrUndefined(ganttRecord.segments) && ganttRecord.segments.length > 1) {
            const segment: ITaskSegment = ganttRecord.segments[this.segmentIndex];
            totalLeft = totalLeft - ganttRecord.width + segment.width + segment.left;
        }
        let remainingContribution: number =
            (1 / (this.parent.timelineModule.getIncrement(this.getDateByLeft(totalLeft), 1, 'Day') / (1000 * 60 * 60 * 24)));
        let remainingLeft: number = this.parent.perDayWidth - (this.parent.perDayWidth / remainingContribution);
        const positionValue: number = remainingLeft / this.parent.perDayWidth;
        if (isRoundOff === undefined) {
            isRoundOff = false;
        }
        /*Rounding the decimal value for week-month-year schedule mode*/
        if (!isRoundOff) {
            if ((tierMode !== 'Hour' && tierMode !== 'Minutes')) {
                if (positionValue > 0.5) {
                    totalLeft = totalLeft - remainingLeft + this.parent.perDayWidth;
                } else if (positionValue < 0.5) {
                    totalLeft = (totalLeft - remainingLeft) + (this.parent.perDayWidth / 2);
                }
            }
        } else if (isRoundOff) {
            if (tierMode === 'Hour') {
                const inHour: number = (this.parent.perDayWidth / 24);
                remainingContribution =
                    (1 / (this.parent.timelineModule.getIncrement(this.getDateByLeft(totalLeft), 1, 'Hour') / (1000 * 60 * 60)));
                remainingLeft = (this.parent.perDayWidth / 24) - ((this.parent.perDayWidth / 24) / remainingContribution);
                if (remainingLeft !== 0) {
                    totalLeft = (totalLeft - remainingLeft) + inHour;
                }
            } else if (tierMode === 'Minutes') {
                const inMinutes: number = (this.parent.perDayWidth / (24 * 60));
                remainingContribution =
                    (1 / (this.parent.timelineModule.getIncrement(this.getDateByLeft(totalLeft), 1, 'Minutes') / (1000 * 60)));
                remainingLeft = (this.parent.perDayWidth / (24 * 60)) - ((this.parent.perDayWidth / (24 * 60)) / remainingContribution);
                if (remainingLeft !== 0) {
                    totalLeft = (totalLeft - remainingLeft) + inMinutes;
                }
            } else {
                if (remainingLeft !== 0) {
                    totalLeft = (totalLeft - remainingLeft) + this.parent.perDayWidth;
                }
            }
        }
        return totalLeft;
    }

    /**
     * To get roundoff startdate.
     *
     * @param {ITaskData | ITaskSegment} ganttRecord .
     * @param {boolean} isRoundOff .
     * @returns {number} .
     * @private
     */
    public getRoundOffStartLeft(ganttRecord: ITaskData | ITaskSegment, isRoundOff: boolean): number {
        let left: number = isNullOrUndefined(ganttRecord as ITaskData) ? (ganttRecord as ITaskSegment).left
            : (ganttRecord as ITaskData).left;
        if (this.segmentIndex !== -1 && isNullOrUndefined((ganttRecord as ITaskData).segments)
            && !isNullOrUndefined(this.taskBarEditRecord)) {
            left = ganttRecord.left + this.taskBarEditRecord.ganttProperties.left;
        }
        const tierMode: string = this.resolveCondition<string>(
            this.parent.timelineModule.bottomTier !== 'None',
            this.parent.timelineModule.bottomTier,
            this.parent.timelineModule.topTier
        );
        let remainingContribution: number =
            (1 / (this.parent.timelineModule.getIncrement(this.getDateByLeft(left, isNullOrUndefined(ganttRecord as ITaskData) ? (ganttRecord as ITaskData).isMilestone : null, (ganttRecord as ITaskData)), 1, 'Day') / (1000 * 60 * 60 * 24)));
        let remainDays: number = this.parent.perDayWidth - (this.parent.perDayWidth / remainingContribution);
        const remainDaysInDecimal: number = remainDays / this.parent.perDayWidth;
        if (isRoundOff === undefined) {
            isRoundOff = false;
        }
        /*Rounding the decimal value for week-month-year schedule mode*/
        if (!isRoundOff) {
            if ((tierMode !== 'Hour' && tierMode !== 'Minutes')) {
                if (remainDaysInDecimal <= 0.5) {
                    left = left - remainDays;
                } else if (remainDaysInDecimal > 0.5) {
                    left = (left - remainDays) + this.parent.perDayWidth / 2;
                }
            }
        } else if (isRoundOff) {
            if (tierMode === 'Hour') {
                remainingContribution =
                    (1 / (this.parent.timelineModule.getIncrement(this.getDateByLeft(left), 1, 'Hour') / (1000 * 60 * 60)));
                remainDays = (this.parent.perDayWidth / 24) - ((this.parent.perDayWidth / 24) / remainingContribution);
                left = left - remainDays;
            } else if (tierMode === 'Minutes') {
                remainingContribution =
                    (1 / (this.parent.timelineModule.getIncrement(this.getDateByLeft(left), 1, 'Minutes') / (1000 * 60)));
                remainDays = (this.parent.perDayWidth / (24 * 60)) - ((this.parent.perDayWidth / (24 * 60)) / remainingContribution);
                left = left - remainDays;
            } else {
                left = left - remainDays;
            }
        }
        return left;
    }

    /**
     * To start the scroll timer.
     *
     * @param {string} direction .
     * @returns {void} .
     * @private
     */
    public startScrollTimer(direction: string): void {
        this.stopScrollTimer();
        let leftSign: number = 0;
        this.scrollTimer = window.setInterval(
            () => { leftSign = this.handleScrollTimerTick(direction, leftSign); },
            0);
    }
}
