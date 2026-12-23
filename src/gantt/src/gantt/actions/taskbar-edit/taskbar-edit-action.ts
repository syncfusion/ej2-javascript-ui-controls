import * as cls from '../../base/css-constants';
import { IGanttData, IPredecessor, ITaskData, ITaskbarEditedEventArgs, MousePoint } from '../../base/interface';
import { parentsUntil } from '../../base/utils';
import { extend, isNullOrUndefined, merge } from '@syncfusion/ej2-base';
import { TaskbarEditMouse } from './taskbar-edit-mouse';

/**
 * The taskbar editing action itself, and the edited item it produces. Depths 5-6.
 *
 * One layer of the `TaskbarEdit` class, not a collaborator. `TaskbarEdit`
 * extends the top of this chain, so every member below is part of
 * `TaskbarEdit` at runtime. See ./taskbar-edit.ts for the full chain.
 */
export abstract class TaskbarEditAction extends TaskbarEditMouse {
    /**
     * To updated startDate and endDate while perform taskbar edit operation.
     *
     * @returns {void} .
     * @private
     */
    protected updateEditedItem(): void {
        const item: ITaskData = this.taskBarEditRecord.ganttProperties;
        let left: number;
        let projectStartDate: Date;
        let endDate: Date;
        let startDate: Date;
        switch (this.taskBarEditAction) {
        case 'ProgressResizing':
        {
            const progressWidth: number = item.progressWidth;
            const totalTaskWidth: number = item.width;
            const updatedValues: {progressWidth: number, totalTaskWidth: number} = this.validateProgressWidth(item, progressWidth,
                                                                                                              totalTaskWidth);
            this.parent.setRecordValue(
                'progress',
                this.getProgressPercent(updatedValues.totalTaskWidth, updatedValues.progressWidth),
                item,
                true);
            break;
        }
        case 'LeftResizing':
            if (this.segmentIndex === -1) {
                left = this.getRoundOffStartLeft(item, this.roundOffDuration);
                projectStartDate = this.getDateByLeft(left);
                if (isNullOrUndefined(item.endDate)) {
                    endDate = this.parent.dateValidationModule.getValidEndDate(item);
                    this.parent.setRecordValue('endDate', endDate, item, true);
                }
                startDate = this.parent.dateValidationModule.checkStartDate(projectStartDate, item, null);
                this.parent.setRecordValue('startDate', new Date(startDate.getTime()), item, true);
                if (this.parent.dateValidationModule.compareDates(item.startDate, item.endDate) === 0
                    && isNullOrUndefined(item.isMilestone) && item.isMilestone === false && item.duration === 0) {
                    this.parent.setRecordValue('duration', 1, item, true);
                }
                if (item.isMilestone) {
                    this.parent.setRecordValue('endDate', new Date(startDate.getTime()), item, true);
                }
                this.parent.dateValidationModule.calculateDuration(this.taskBarEditRecord);
                this.parent.editModule.updateResourceRelatedFields(this.taskBarEditRecord, 'duration');
            } else {
                this.updateSplitLeftResize(item);
            }

            break;
        case 'RightResizing':
        case 'ParentResizing':
            if (this.segmentIndex === -1) {
                left = this.getRoundOffEndLeft(item, this.roundOffDuration);
                const tempEndDate: Date = this.getDateByLeft(left);
                if (isNullOrUndefined(item.startDate)) {
                    startDate = this.parent.dateValidationModule.getValidStartDate(item);
                    this.parent.setRecordValue('startDate', startDate, item, true);
                }
                const tempdate: Date = isNullOrUndefined(item.startDate) ? startDate : item.startDate;
                endDate = item.isMilestone ? tempdate :
                    this.parent.dateValidationModule.checkEndDate(tempEndDate, this.taskBarEditRecord.ganttProperties);
                this.parent.setRecordValue('endDate', new Date(endDate.getTime()), item, true);
                this.parent.dateValidationModule.calculateDuration(this.taskBarEditRecord);
                this.parent.editModule.updateResourceRelatedFields(this.taskBarEditRecord, 'duration');
            } else {
                this.updateSplitRightResizing(item);
            }
            break;
        case 'ParentDrag':
        case 'ChildDrag':
        case 'MilestoneDrag':
        case 'ManualParentDrag':
            if (this.segmentIndex === -1 || this.segmentIndex === 0 || (this.segmentIndex !== -1 && this.parent.allowTaskbarDragAndDrop)) {
                this.updateChildDrag(item);
            } else {
                this.setSplitTaskDrag(item);
            }
            break;
        }
        if (!isNullOrUndefined(this.taskBarEditRecord.ganttProperties.segments)) {
            this.parent.chartRowsModule.updateSegment(this.taskBarEditRecord.ganttProperties.segments,
                                                      this.taskBarEditRecord.ganttProperties.taskId);
        }
    }

    /**
     * Method to update taskbar editing action on mous move.
     *
     * @param {PointerEvent} e .
     * @param {boolean} isMouseClick .
     * @returns {void} .
     * @private
     */
    public taskBarEditingAction(e: PointerEvent, isMouseClick: boolean): void {
        const args: ITaskbarEditedEventArgs = {} as ITaskbarEditedEventArgs;
        const recordIndex: number = this.parent.ganttChartModule.getIndexByTaskBar(this.taskBarEditElement);
        if (this.taskBarEditRecord !== null) {
            args.editingFields = this.taskBarEditRecord.ganttProperties;
            args.data = this.taskBarEditRecord;
            if (this.parent.viewType === 'ResourceView' && args.data.level === 0) {
                return;
            }
            args.recordIndex = recordIndex;
            args.taskBarEditAction = this.taskBarEditAction;
            args.roundOffDuration = this.roundOffDuration;
            args.cancel = false;
            args.previousData = this.previousItem;
            args.segmentIndex = this.segmentIndex;
            this.roundOffDuration = args.roundOffDuration;
            this.targetElement = args.target = this.cloneTaskbarElement;
            this.updateMouseMoveProperties(e);
            if (!this.oldData) {
                this.oldData = extend([], [], [this.taskBarEditRecord], true)[0];
            }
            let segmentIndex: number = this.segmentIndex !== -1 ? this.segmentIndex : null;
            if (this.taskBarEditAction === 'ProgressResizing') {
                this.mainElement = parentsUntil(this.taskBarEditElement, cls.taskBarMainContainer);
                if (this.taskBarEditRecord.ganttProperties.segments && this.taskBarEditRecord.ganttProperties.segments.length > 0) {
                    segmentIndex = -1;
                    for (let i: number = 0; i < this.taskBarEditRecord.ganttProperties.segments.length; i++) {
                        const resizeGripper: HTMLCollectionOf<Element> = document.getElementsByClassName('e-child-progress-resizer e-progress-resize-gripper')[0]['style'];
                        const currentWidth: number = this.resolveCondition<number>(
                            this.parent.enableRtl,
                            parseInt(resizeGripper['right'], 10) - 8,
                            parseInt(resizeGripper['left'], 10) + 8
                        );
                        if (currentWidth < this.taskBarEditRecord.ganttProperties.segments[i as number].width && i === 0) {
                            segmentIndex = i;
                        }
                        if (this.taskBarEditRecord.ganttProperties.segments[i + 1] &&
                            currentWidth < this.taskBarEditRecord.ganttProperties.segments[i + 1].width +
                            this.taskBarEditRecord.ganttProperties.segments[i + 1].left && currentWidth >
                            this.taskBarEditRecord.ganttProperties.segments[i + 1].left) {
                            segmentIndex = i + 1;
                        }
                    }
                }
                this.performProgressResize(e, segmentIndex);
            } else if (this.taskBarEditAction === 'LeftResizing') {
                this.enableLeftResizing(e);
            } else if (this.taskBarEditAction === 'RightResizing' || this.taskBarEditAction === 'ParentResizing') {
                this.enableRightResizing(e);
            } else if (this.taskBarEditAction === 'ParentDrag' || this.taskBarEditAction === 'ChildDrag' ||
                this.taskBarEditAction === 'MilestoneDrag' || this.taskBarEditAction === 'ManualParentDrag') {
                this.enableDragging(e);
            } else if (this.taskBarEditAction === 'ConnectorPointLeftDrag' ||
                this.taskBarEditAction === 'ConnectorPointRightDrag') {
                this.updateConnectorLineSecondProperties(e);
                this.triggerDependencyEvent(e);
                this.drawFalseLine();
            }
            if (this.parent.allowTaskbarDragAndDrop && this.taskBarEditAction !== 'LeftResizing' && this.taskBarEditAction !== 'RightResizing' && this.taskBarEditAction !== 'ProgressResizing') {
                const parentClientRect: { top: number, left: number, width?: number, height?: number } =
                this.parent.getOffsetRect(this.parent.chartPane);
                const coordinates: MousePoint = this.getCoordinate(e);
                const position: { top: number, left: number} = {top: coordinates.pageY, left: coordinates.pageX};
                const pos: { top: number, left: number} =
                { left: Math.abs(position.left - parentClientRect.left), top: position.top - parentClientRect.top };
                if (this.parent.viewType === 'ResourceView' && this.parent.enableMultiTaskbar) {
                    const parentRecord: IGanttData = this.parent.getRecordByID(this.taskBarEditRecord.parentItem.taskId);
                    if (!this.parent.allowTaskbarOverlap && this.taskBarEditRecord.parentItem && !parentRecord.expanded) {
                        let reduceHeight: number = 0;
                        if (parseInt(this.editElement['style'].marginTop, 10) > this.parent.rowHeight) {
                            for (let i: number = 0; i < parentRecord.childRecords.length; i++) {
                                if (parentRecord.childRecords[i as number].ganttProperties.taskId !==
                                    this.taskBarEditRecord.ganttProperties.taskId) {
                                    reduceHeight = reduceHeight + this.parent.rowHeight;
                                }
                                else {
                                    break;
                                }
                            }
                            pos.top = pos.top - reduceHeight;
                        }
                    }
                }
                this.topValue = pos.top;
                let xValue: number;
                if (e.type === 'touchmove' || e.type === 'touchstart' || e.type === 'touchend') {
                    xValue = e['changedTouches'][0].pageX;
                }
                else {
                    xValue = e.pageX;
                }
                if (this.parent.enableRtl) {
                    this.leftValue = pos.left - Math.abs(xValue - (this.parent.getOffsetRect(this.taskBarEditElement).left)) -
                        (this.resolveCondition<number>(
                            this.previousLeftValue !== 0,
                            xValue - this.previousLeftValue,
                            0
                        ));
                }
                else {
                    this.leftValue = pos.left - (xValue - this.parent.getOffsetRect(this.taskBarEditElement).left) +
                    (this.resolveCondition<number>(
                        this.previousLeftValue !== 0,
                        xValue - this.previousLeftValue,
                        0
                    ));
                }
                if (this.previousLeftValue === 0) {
                    if (!this.parent.enableRtl) {
                        this.leftValue = this.leftValue - this.parent.ganttChartModule.scrollObject.previousScroll.left;
                    }
                    else {
                        this.leftValue = this.leftValue - (this.parent.ganttChartModule.scrollObject.previousScroll.left);
                        if (this.parent.ganttChartModule.scrollObject.previousScroll.left === 0) {
                            this.leftValue = this.leftValue - 60;
                        }
                    }
                }
                this.previousLeftValue = xValue;
            }
            else {
                this.leftValue = this.taskBarEditRecord.ganttProperties.left;
            }
            this.currentSegmentIndex = segmentIndex;
            this.setItemPosition();
            this.updateEditedItem();
            if (this.taskBarEditAction === 'ProgressResizing') {
                this.parent.notify('refreshProgressLine', {});
            }
            this.tooltipValue = (e.type === 'touchmove' || e.type === 'touchstart' || e.type === 'touchend') ? e['changedTouches'][0].pageX : e.pageX;
            if ((!this.taskBarEditRecord.ganttProperties.segments || segmentIndex !== -1)) {
                this.editTooltip.updateTooltip(segmentIndex);
            }
            if (isMouseClick) {
                this.taskBarEditedAction(e);
            }
            this.parent.trigger('taskbarEditing', args, (arg: ITaskbarEditedEventArgs) => {
                const isContraintMapped: boolean = !!this.parent.taskFields.constraintType && !!this.parent.taskFields.constraintDate;
                if (
                    arg.cancel !== true &&
                    isContraintMapped &&
                    arg.data.ganttProperties.constraintType !== 2 &&
                    arg.data.ganttProperties.constraintType !== 3 &&
                    ['ChildDrag', 'ParentDrag', 'MilestoneDrag', 'LeftResizing', 'RightResizing'].indexOf(arg.taskBarEditAction) !== -1
                ) {
                    args.data.ganttProperties.constraintType = 4;
                    args.data.ganttProperties.constraintDate = args.data.ganttProperties.startDate;
                }
                if (
                    (
                        arg.taskBarEditAction === 'ChildDrag' ||
                        arg.taskBarEditAction === 'ParentDrag' ||
                        arg.taskBarEditAction === 'MilestoneDrag'
                    ) &&
                    (
                        arg.data.ganttProperties.constraintType === 2 ||
                        arg.data.ganttProperties.constraintType === 3
                    ) ||
                    (
                        arg.taskBarEditAction === 'LeftResizing' &&
                        arg.data.ganttProperties.constraintType === 2
                    ) ||
                    (
                        arg.taskBarEditAction === 'RightResizing' &&
                        arg.data.ganttProperties.constraintType === 3
                    )
                ) {
                    const isValidPredecessor: IPredecessor[] = this.parent.predecessorModule['filterPredecessorsByTarget'](
                        args.data.ganttProperties.predecessor,
                        args.data,
                        this.parent.viewType
                    );
                    let hasPredecessor: boolean = (arg.data.ganttProperties.predecessor && arg.data.ganttProperties.predecessor.length > 0);
                    if (hasPredecessor && isValidPredecessor.length === 0) {
                        hasPredecessor = false;
                    }
                    if (!hasPredecessor) {
                        arg.cancel = true;
                    }
                }
                if (arg.cancel && this.taskBarEditRecord !== null) {
                    this.tapPointOnFocus = false;
                    merge(this.taskBarEditRecord.ganttProperties, arg.previousData);
                }

            });
        } else {
            return;
        }

    }
}
