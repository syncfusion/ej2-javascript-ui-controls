import { CalendarContext } from '../../base/calendar-context';
import { IGanttData, IPredecessor, ITaskData, ITaskSegment } from '../../base/interface';
import { classList, isNullOrUndefined } from '@syncfusion/ej2-base';
import { isAggregateRow } from '../../base/utils';
import { TaskbarEditDom } from './taskbar-edit-dom';

/**
 * Segment, duration, progress and DST arithmetic behind an edit. Depth 0.
 *
 * One layer of the `TaskbarEdit` class, not a collaborator. `TaskbarEdit`
 * extends the top of this chain, so every member below is part of
 * `TaskbarEdit` at runtime. See ./taskbar-edit.ts for the full chain.
 */
export abstract class TaskbarEditGeometry extends TaskbarEditDom {
    protected enableSplitTaskLeftResize(item: ITaskData): void {
        const segments: ITaskSegment[] = this.taskBarEditRecord.ganttProperties.segments.map((e: ITaskSegment) => Object.assign({}, e));
        const segment: ITaskSegment = segments[this.segmentIndex];
        let differenceWidth: number = 0;
        //when decrease the left and increase the width
        if (this.mouseDownX > this.mouseMoveX) {
            if (this.mouseMoveX < (item.left + segment.width + segment.left)) {
                differenceWidth = isNullOrUndefined(this.previousMouseMove) ?
                    (this.mouseDownX - this.mouseMoveX) : (this.previousMouseMove - this.mouseMoveX);
                this.previousMouseMove = this.mouseMoveX;
                // when resize other than 0th segment
                if (segment.left > 0) {
                    segment.left = segment.left - differenceWidth;
                    segment.width = segment.width + differenceWidth;
                    if (this.segmentIndex !== 0) {
                        const previousSegment: ITaskSegment = segments[this.segmentIndex - 1];
                        if ((item.left + segment.left) < (item.left + previousSegment.left + previousSegment.width)) {
                            const difference: number =
                                (item.left + previousSegment.left + previousSegment.width) - (item.left + segment.left);
                            segment.width -= difference;
                            segment.left = segment.left + difference;
                        }
                    }
                } else if (segment.left <= 0 && this.segmentIndex === 0) {
                    this.parent.setRecordValue('left', item.left - differenceWidth, item, true);
                    this.parent.setRecordValue('width', item.width + differenceWidth, item, true);
                    segment.width = segment.width + differenceWidth;
                    for (let i: number = 1; i < item.segments.length; i++) {
                        const segment: ITaskSegment = segments[i as number];
                        segment.left = segment.left + differenceWidth;
                    }
                }
            } else {
                if (this.mouseMoveX > (item.left + segment.width + segment.left)) {
                    differenceWidth = isNullOrUndefined(this.previousMouseMove) ?
                        (this.mouseDownX - this.mouseMoveX) : (this.previousMouseMove - this.mouseMoveX);
                    this.previousMouseMove = this.mouseMoveX;
                    segment.left = segment.left - differenceWidth;
                    segment.width = this.parent.perDayWidth;
                }
            }
        } else {
            // when increase left value and decrease width of segment
            if (this.mouseMoveX < (item.left + segment.width + segment.left - this.parent.perDayWidth)) {
                differenceWidth = isNullOrUndefined(this.previousMouseMove) ?
                    (this.mouseMoveX - this.mouseDownX) : (this.mouseMoveX - this.previousMouseMove);
                this.previousMouseMove = this.mouseMoveX;
                // when decrease the first segment width
                if (this.segmentIndex === 0 && segment.left <= 0) {
                    this.parent.setRecordValue('left', item.left + differenceWidth, item, true);
                    this.parent.setRecordValue('width', item.width - differenceWidth, item, true);
                    segment.width = segment.width - differenceWidth;
                    for (let i: number = 1; i < item.segments.length; i++) {
                        const segment: ITaskSegment = segments[i as number];
                        segment.left = segment.left - differenceWidth;
                    }
                    // when decrease remaining segments
                } else if ((segment.left) < (segment.left + segment.width) &&
                    ((segment.left + differenceWidth) <= (segment.left + segment.width))) {
                    segment.left = segment.left + differenceWidth;
                    segment.width = segment.width - differenceWidth;
                }
                // when mouse move goes beyond one day width of task bar.
            } else {
                if (this.mouseMoveX < (item.left + segment.left + segment.width)) {
                    if (segment.width > this.parent.perDayWidth) {
                        differenceWidth = isNullOrUndefined(this.previousMouseMove) ?
                            (this.mouseMoveX - this.mouseDownX) : (this.mouseMoveX - this.previousMouseMove);
                        this.previousMouseMove = this.mouseMoveX;
                        const singleDayDifference: number = (segment.width - differenceWidth) < this.parent.perDayWidth ?
                            this.parent.perDayWidth > segment.width ?
                                this.parent.perDayWidth - segment.width : segment.width - this.parent.perDayWidth : 0;
                        differenceWidth -= singleDayDifference;
                        if (this.segmentIndex === 0) {
                            this.parent.setRecordValue('width', item.width - differenceWidth, item, true);
                            this.parent.setRecordValue('left', item.left + differenceWidth, item, true);
                            segment.width = segment.width - differenceWidth;
                            for (let i: number = 1; i < item.segments.length; i++) {
                                const segment: ITaskSegment = segments[i as number];
                                segment.left = segment.left - differenceWidth;
                            }
                        } else {
                            segment.left = segment.left + differenceWidth;
                            segment.width = segment.width - differenceWidth;
                        }
                    }
                }
            }
        }
        this.parent.setRecordValue('segments', segments, item, true);
        this.parent.dataOperation.updateMappingData(this.taskBarEditRecord, 'segments');
    }

    /**
     * To update left and width while perform taskbar drag operation.
     *
     * @param {PointerEvent} e .
     * @returns {void} .
     * @private
     */
    // eslint-disable-next-line
    protected enableDragging(e: PointerEvent): void {
        const item: ITaskData = this.taskBarEditRecord.ganttProperties;
        const timelineWidth : number = this.parent.enableTimelineVirtualization ?
            this.parent.timelineModule.wholeTimelineWidth : this.parent.timelineModule.totalTimelineWidth;
        let differenceWidth: number = 0;
        if (this.taskBarEditElement.classList.contains('e-segmented-taskbar') &&
            !this.taskBarEditElement.classList.contains('e-segment-first')) {
            const segments: ITaskSegment[] = this.taskBarEditRecord.ganttProperties.segments.map((e: ITaskSegment) => Object.assign({}, e));
            const segment: ITaskSegment = segments[this.segmentIndex];
            if (this.mouseDownX > this.mouseMoveX) {
                differenceWidth = isNullOrUndefined(this.previousMouseMove) ?
                    (this.mouseDownX - this.mouseMoveX) : (this.previousMouseMove - this.mouseMoveX);
                this.previousMouseMove = this.mouseMoveX;
                segment.left = segment.left - differenceWidth;
            } else {
                differenceWidth = isNullOrUndefined(this.previousMouseMove) ?
                    (this.mouseMoveX - this.mouseDownX) : (this.mouseMoveX - this.previousMouseMove);
                this.previousMouseMove = this.mouseMoveX;
                segment.left = segment.left + differenceWidth;
            }
            const previousSegment: ITaskSegment = segments[this.segmentIndex - 1];
            const nextSegment: ITaskSegment = segments[this.segmentIndex + 1];
            let left: number;
            if (this.taskBarEditElement.classList.contains('e-segment-inprogress')) {
                left = segment.left < (previousSegment.left + previousSegment.width) ? (previousSegment.left + previousSegment.width) :
                    ((segment.width + segment.left) > (nextSegment.left)) ? nextSegment.left - segment.width : segment.left;
            } else {
                left = segment.left < (previousSegment.left + previousSegment.width) ? (previousSegment.left + previousSegment.width) :
                    (item.left + segment.width + segment.left) >= timelineWidth ?
                        (timelineWidth - segment.width) : segment.left;
            }
            segment.left = left;
            this.parent.setRecordValue('segments', segments, item, true);
            this.parent.dataOperation.updateMappingData(this.taskBarEditRecord, 'segments');
        } else {
            if (this.mouseDownX > this.mouseMoveX) {
                differenceWidth = this.mouseDownX - this.mouseMoveX;
                if (differenceWidth > 0) {
                    this.parent.setRecordValue('left', this.previousItem.left - differenceWidth, item, true);
                }
            } else {
                differenceWidth = this.mouseMoveX - this.mouseDownX;
                this.parent.setRecordValue('left', this.previousItem.left + differenceWidth, item, true);
            }
            const left: number = item.left < 0 ? 0 : (item.left + item.width) >= timelineWidth ?
                (timelineWidth - item.width) : item.left;
            this.parent.setRecordValue('left', left, item, true);
        }
    }

    protected handleRowDrop(row: Element, flatRecordCol: IGanttData[], draggedRecIndex: number): void {
        if (!row) {
            return;
        }
        const recordIndex: number = Array.from(this.parent.ganttChartModule.getChartRows()).indexOf(row);
        const droppedRecord: IGanttData = flatRecordCol[recordIndex as number];
        if (isAggregateRow(droppedRecord)) {
            // Aggregate rows are not task records - same restriction as Row Drag and Drop.
            return;
        }
        const droppedParentRecordIndex: number = this.parent.getRootParent(droppedRecord, 0).index;
        const draggedParentRecordIndex: number = this.parent.getRootParent(this.taskBarEditRecord, 0).index;
        const e: Object = {
            cancel: false,
            data: this.taskBarEditRecord,
            fromIndex: this.taskBarEditRecord.index,
            dropIndex: droppedRecord.index,
            dropPosition: this.parent.rowDragAndDropModule['dropPosition'],
            dropRecord: droppedRecord
        };
        this.parent.trigger('rowDrop', e);
        if (!e['cancel'] && droppedRecord && recordIndex !== draggedRecIndex && ((droppedParentRecordIndex !== draggedParentRecordIndex ||
            (this.taskBarEditRecord.hasChildRecords && droppedRecord.hasChildRecords)) ||
            !this.taskBarEditRecord.hasChildRecords)) {
            const droppedRecordIndex: number = this.parent.flatData.indexOf(droppedRecord);
            let position: string;
            if (this.parent.viewType === 'ProjectView' && !isNullOrUndefined(this.parent.rowDragAndDropModule['dropPosition'])) {
                position = this.parent.rowDragAndDropModule['dropPosition'];
            }
            else {
                position = (droppedRecord.hasChildRecords || (droppedRecord.childRecords.length === 0 &&
                    !droppedRecord.parentItem)) ? 'child' : this.parent.rowDragAndDropModule['dropPosition'];
            }
            if (this.parent.rowDragAndDropModule) {
                if (this.parent.viewType === 'ResourceView' && (position === 'child' && !droppedRecord.hasChildRecords) && !isNullOrUndefined(droppedRecord.parentItem)) {
                    position = 'Invalid';
                    this.parent.rowDragAndDropModule['dropPosition'] = 'Invalid';
                }
                if (position) {
                    this.parent.rowDragAndDropModule.reorderRows([draggedRecIndex as number], droppedRecordIndex, position);
                }
            }
            this.dragMoveY = 0;
        }
    }

    protected validateConnectorPoint(): boolean {
        const parentRecord: ITaskData = this.taskBarEditRecord.ganttProperties;
        const childRecord: ITaskData = this.connectorSecondRecord.ganttProperties;
        let isValid: boolean = true;
        const parentId: string = this.parent.viewType === 'ResourceView' ? parentRecord.taskId : parentRecord.rowUniqueID;
        const childId: string = this.parent.viewType === 'ResourceView' ? childRecord.taskId : childRecord.rowUniqueID;
        if (this.connectorSecondRecord.hasChildRecords) {
            isValid = false;
        } else if (childRecord.predecessor) {
            for (let i: number = 0; i < childRecord.predecessor.length; i++) {
                const predecessor: IPredecessor = childRecord.predecessor[i as number];
                if (predecessor.from === parentId.toString() &&
                    predecessor.to === childId.toString()) {
                    this.parent.connectorLineEditModule.childRecord = this.connectorSecondRecord;
                    this.parent.connectorLineEditModule.predecessorIndex = i;
                    this.parent.connectorLineEditModule.renderPredecessorDeleteConfirmDialog();
                    isValid = false;
                    break;
                } else if (predecessor.from === childId.toString() &&
                    predecessor.to === parentId.toString()) {
                    this.parent.connectorLineEditModule.childRecord = this.taskBarEditRecord;
                    this.parent.connectorLineEditModule.predecessorIndex = i;
                    this.parent.connectorLineEditModule.renderPredecessorDeleteConfirmDialog();
                    isValid = false;
                    break;
                }
            }
        } else {
            void 0;
        }
        return isValid;
    }

    public updateSegmentProgress(taskData: ITaskData): void {
        const segments: ITaskSegment[] = taskData.segments;
        let fixedWidth: boolean = true;
        const totalTaskWidth: number = this.splitTasksDuration(segments) * this.parent.perDayWidth;
        const progress: number = (taskData.progressWidth / totalTaskWidth) * 100;
        let totalProgressWidth: number = (totalTaskWidth * progress) / 100;
        const tempWidth: number = totalProgressWidth;
        for (let i: number = 0; i < segments.length; i++) {
            const segment: ITaskSegment = segments[i as number];
            if (i !== 0) {
                if (segment.left <= tempWidth){
                    const newWidth: number = (tempWidth - segment.left);
                    totalProgressWidth = newWidth;
                }
                else{
                    totalProgressWidth = 0;
                }
            }
            delete segment.progressWidth;
            if (totalProgressWidth > 0 && totalProgressWidth > segment.width) {
                totalProgressWidth = totalProgressWidth - segment.width;
                segment.progressWidth = segment.width;
                segment.showProgress = false;
            }
            else if (fixedWidth) {
                segment.progressWidth = totalProgressWidth;
                segment.showProgress = true;
                totalProgressWidth = totalProgressWidth - segment.width;
                fixedWidth = false;
            }
            segment.progress = segment.progressWidth > 0 && segment.width > 0 ?
                Math.min(100, Math.round((segment.progressWidth / segment.width) * 100)) : 0;
        }
    }

    /**
     * Extracts the maximum end date from a list of predecessor relationships.
     * The end date is selected based on the type of dependency:
     * - FS (Finish to Start) and FF (Finish to Finish): uses the end date.
     * - SS (Start to Start) and SF (Start to Finish): uses the start date.
     *
     * @param {IPredecessor[]} predecessorList - An array of predecessor links to analyze.
     * @returns {{ maxEndDate: Date }} - The latest relevant date among all predecessors.
     */
    protected extractEndDates(
        predecessorList: IPredecessor[]
    ): {
            maxEndDate: Date;
        } {
        let maxEndDate: Date = new Date(0);
        predecessorList.forEach((item: IPredecessor) => {
            const predecessorRecord: IGanttData = this.parent.getRecordByID(item.from);
            if (!predecessorRecord || !predecessorRecord.ganttProperties) {
                return;
            }
            let compareDate: Date = null;
            switch (item.type) {
            case 'FS':
            case 'FF':
                compareDate = predecessorRecord.ganttProperties.endDate || predecessorRecord.ganttProperties.startDate;
                break;
            case 'SS':
            case 'SF':
                compareDate = predecessorRecord.ganttProperties.startDate || predecessorRecord.ganttProperties.endDate;
                break;
            }
            if (compareDate && compareDate.getTime() > maxEndDate.getTime()) {
                maxEndDate = compareDate;
            }
        });
        return {
            maxEndDate
        };
    }

    // eslint-disable-next-line
    protected validateProgressWidth(item: ITaskData, progressWidth: number, totalTaskWidth: number): { progressWidth: number; totalTaskWidth: number;} {
        let reduceWidth: number = 0;
        if (this.currentSegmentIndex !== -1  && item.segments) {
            const startIndex: number  = this.currentSegmentIndex >= this.segmentIndex ? 0 : this.currentSegmentIndex !== 0 ?
                this.currentSegmentIndex : -1;
            const endIndex: number = this.currentSegmentIndex >= this.segmentIndex ? this.currentSegmentIndex : this.segmentIndex;
            if (startIndex !== -1) {
                for (let i: number = startIndex; i < endIndex; i++) {
                    reduceWidth = (item.segments[i + 1].left) - (item.segments[i as number].left + item.segments[i as number].width);
                    progressWidth = progressWidth - reduceWidth;
                }
            }
        }
        let totalWidth: number = 0;
        if (item.segments && item.segments.length > 0) {
            totalTaskWidth = this.splitTasksDuration(item.segments) * this.parent.perDayWidth;
            totalWidth = item.segments.reduce((width: any, segment: any) => {
                return width + segment.width;
            }, 0);
            totalTaskWidth = totalWidth;
        }
        if (progressWidth > totalTaskWidth) {
            progressWidth = totalTaskWidth;
        }
        return {progressWidth, totalTaskWidth};
    }

    protected getDSTTransitions(year: number): { dstStart: Date; dstEnd: Date } {
        let dstStart: Date;
        let dstEnd: Date;
        const startMs: number = Date.UTC(year, 0, 1);
        const endMs: number = Date.UTC(year + 1, 0, 1);
        const HOUR_MS: number = 60 * 60 * 1000;
        let prevOffset: number = new Date(startMs).getTimezoneOffset();
        for (let time: number = startMs; time < endMs; time += HOUR_MS) {
            const d: Date = new Date(time);
            const offset: number = d.getTimezoneOffset();
            if (offset !== prevOffset) {
                if (offset < prevOffset) {
                    dstStart = d;
                } else {
                    dstEnd = d;
                }
                prevOffset = offset;
            }
        }
        return { dstStart, dstEnd };
    }

    /**
     *  To update milestone property.
     *
     * @param {ITaskData} item .
     * @returns {void} .
     * @private
     */
    protected updateIsMilestone(item: ITaskData): void {
        if (item.width <= 3) {
            this.parent.setRecordValue('width', 3, item, true);
            this.parent.setRecordValue('isMilestone', true, item, true);
            if (!isNullOrUndefined(this.taskBarEditRecord[this.parent.taskFields.milestone])) {
                this.parent.setRecordValue(this.parent.taskFields.milestone, true, this.taskBarEditRecord, true);
            }
        } else {
            this.parent.setRecordValue('width', item.width, item, true);
            this.parent.setRecordValue('isMilestone', false, item, true);
            if (!isNullOrUndefined(this.taskBarEditRecord[this.parent.taskFields.milestone])) {
                this.parent.setRecordValue(this.parent.taskFields.milestone, false, this.taskBarEditRecord, true);
            }
        }
    }

    public sumOfDuration(segments: ITaskSegment[]): number {
        let duration: number = 0;
        for (let i: number = 0; i < segments.length; i++) {
            const segment: ITaskSegment = segments[i as number];
            duration += segment.duration;
        }
        return duration;
    }

    protected shouldIgnoreWeekendExceptions(calendarContext: CalendarContext): boolean {
        return (!this.parent.includeWeekend || calendarContext.exceptionsRanges.length === 0);
    }

    /**
     * To get progress in percentage.
     *
     * @param {number} parentwidth .
     * @param {number} progresswidth .
     * @returns {number} .
     * @private
     */
    protected getProgressPercent(parentwidth: number, progresswidth: number): number {
        return Math.ceil(((progresswidth / parentwidth) * 100));
    }
}
