import { isNullOrUndefined, extend, getValue, setValue, formatUnit } from '@syncfusion/ej2-base';
import { Gantt } from '../../base/gantt';
import { getTaskData } from '../../base/utils';
import * as cls from '../../base/css-constants';
import { IGanttData, ITaskData, ITaskSegment } from '../../base/interface';
import { NotifyArgs } from '@syncfusion/ej2-grids';
import { TaskFieldsModel, TimelineTierSettingsModel } from '../../models/models';
import { CObject } from '../../base/enum';
import { CriticalPath } from '../../actions/critical-path';
import { CalendarContext } from '../../base/calendar-context';
import { ChartRowsRowRefresh } from './chart-rows-row-refresh';

/**
 * Configures the rendering of chart rows in the Gantt.
 *
 * This is one class split across eleven files. The chain, bottom up, follows
 * the measured internal call graph so that every call points downward:
 *
 *   ChartRowsDom             fields + HTML template engine        (depth 0)
 *     ChartRowsMetrics       geometry/label calculations          (depth 0-2)
 *       ChartRowsConnectorPoint  resizer & connector-point nodes  (depth 1)
 *         ChartRowsBaseline  milestone & baseline node builders   (depth 2)
 *           ChartRowsTaskbarTemplate  taskbar/split node builders (depth 3)
 *             ChartRowsLabel  indicator/label nodes + templates   (depth 4)
 *               ChartRowsLifecycle  table init & event wiring     (depth 5)
 *                 ChartRowsEvents  queryTaskbarInfo pipeline       (depth 6)
 *                   ChartRowsRowBuilder  per-row DOM assembly     (depth 7)
 *                     ChartRowsRowRefresh  refresh/render pipeline (depth 8)
 *                       ChartRows  segment split/merge, entry points (depth 9-11)
 *
 * Every method of every layer is inherited here, so all existing call sites,
 * `instanceof` checks and the published surface are unchanged.
 */
export class ChartRows extends ChartRowsRowRefresh {
    constructor(ganttObj?: Gantt) {
        super(ganttObj);
        this.parent = ganttObj;
        this.initPublicProp();
        this.addEventListener();
    }

    public refreshChartByTimeline(): void {
        this.taskTable.style.width = formatUnit(this.parent.enableTimelineVirtualization ?
            this.parent.timelineModule.wholeTimelineWidth : this.parent.timelineModule.totalTimelineWidth);
        const prevDate: Date = getValue('prevProjectStartDate', this.parent.dataOperation);
        let isUpdated: boolean = false;
        if (prevDate) {
            isUpdated = prevDate.getTime() === this.parent.cloneProjectStartDate.getTime();
        }
        this.isUpdated =  this.parent.isFromOnPropertyChange && isUpdated &&
         getValue('mutableData', this.parent.treeGrid.grid.contentModule) ? true : false;
        this.refreshGanttRows();
        this.isUpdated = true;
    }

    public getSegmentIndex(splitStartDate: Date, record: IGanttData): number {
        let segmentIndex: number = -1;
        const ganttProp: ITaskData = record.ganttProperties;
        const segments: ITaskSegment[] = ganttProp.segments;
        if (!isNullOrUndefined(segments)) {
            segments.sort((a: ITaskSegment, b: ITaskSegment) => {
                return a.startDate.getTime() - b.startDate.getTime();
            });
            const length: number = segments.length;
            for (let i: number = 0; i < length; i++) {
                const segment: ITaskSegment = segments[i as number];
                // To find if user tend to split the start date of a main taskbar
                // purpose of this to restrict the split action
                if (splitStartDate.getTime() === ganttProp.startDate.getTime()) {
                    this.dropSplit = true;
                    segmentIndex = 0;
                    // To find the if user tend to split the first date of already segmented task.
                    // purpose of this to move on day of a segment
                } else if (splitStartDate.getTime() === segment.startDate.getTime()) {
                    this.dropSplit = true;
                    const sDate: Date = segment.startDate;
                    // Clone the Date object before mutating it to prevent the same date reference from being updated across the segment collection T1011215
                    let segmentStartDateClone: Date = new Date(sDate.getTime());
                    const bottomTier: TimelineTierSettingsModel = this.parent.timelineModule.customTimelineSettings.bottomTier;
                    // To update the segment to next day, if perform split-action on initial date of segment based on timeline modes
                    if (!this.parent.contextMenuModule['isFromContextMenuBeforeOpen']) {
                        if (bottomTier.unit === 'Day') {
                            segmentStartDateClone.setDate(segmentStartDateClone.getDate() + 1);
                        }
                        else if (bottomTier.unit === 'Hour') {
                            segmentStartDateClone.setHours(segmentStartDateClone.getHours() + 1);
                        }
                        else if (bottomTier.unit === 'Minutes') {
                            segmentStartDateClone.setMinutes(segmentStartDateClone.getMinutes() + 1);
                        }
                    }
                    segmentStartDateClone = segment.startDate = this.parent.dataOperation.checkStartDate(
                        segmentStartDateClone, ganttProp, false);
                    segment.startDate = segmentStartDateClone;
                    let eDate: Date = segment.endDate;
                    eDate = this.parent.dataOperation.getEndDate(
                        segmentStartDateClone, segment.duration, ganttProp.durationUnit, ganttProp, false
                    );
                    segment.endDate = eDate;
                    if (i === segments.length - 1) {
                        this.parent.setRecordValue('endDate', eDate, ganttProp, true);
                    }
                    this.incrementSegments(segments, i, record);
                    segmentIndex = segment.segmentIndex;
                    // To find if the user tend to split the segment and find the segment index
                } else {
                    segment.endDate = this.parent.dataOperation.getEndDate(
                        segment.startDate, segment.duration, ganttProp.durationUnit, ganttProp, false
                    );
                    if (splitStartDate.getTime() >= segment.startDate.getTime() && splitStartDate.getTime() <= segment.endDate.getTime()) {
                        segmentIndex = segment.segmentIndex;
                    }
                }
                this.parent.setRecordValue('segments', ganttProp.segments, ganttProp, true);
            }
        }
        if (segmentIndex === -1) {
            this.dropSplit = true;
        }
        return segmentIndex;
    }

    public mergeTask(taskId: number | string, segmentIndexes: { firstSegmentIndex: number, secondSegmentIndex: number }[]): void {
        const mergeArrayLength: number = segmentIndexes.length;
        const taskFields: TaskFieldsModel = this.parent.taskFields;
        const mergeData: IGanttData = this.parent.flatData.filter((x: IGanttData): IGanttData => {
            if (x[taskFields.id] === taskId) {
                return x;
            } else {
                return null;
            }
        })[0];
        if (this.parent.undoRedoModule && !this.parent.undoRedoModule['isUndoRedoPerformed']) {
            const details: Object = {};
            details['action'] = 'MergeTaskbar';
            if (this.parent['isUndoRedoItemPresent']('Edit')) {
                if (this.parent.editModule && this.parent.editModule.taskbarEditModule['isDragged'] && this.parent.getUndoActions().length > 0) {
                    this.parent.undoRedoModule['getUndoCollection'].splice(this.parent.undoRedoModule['getUndoCollection'].length - 1, 1);
                }
                this.parent.undoRedoModule['createUndoCollection']();
                const rec: IGanttData = this.parent.previousFlatData[mergeData.index];
                details['modifiedRecords'] = extend([], [rec], [], true);
                (this.parent.undoRedoModule['getUndoCollection'][this.parent.undoRedoModule['getUndoCollection'].length - 1] as object) = details;
            }
        }
        const segments: ITaskSegment[] = mergeData.ganttProperties.segments;
        segmentIndexes = segmentIndexes.sort((a: { firstSegmentIndex: number, secondSegmentIndex: number },
                                              b: { firstSegmentIndex: number, secondSegmentIndex: number }): number => {
            return b.firstSegmentIndex - a.firstSegmentIndex;
        });
        for (let arrayLength: number = 0; arrayLength < mergeArrayLength; arrayLength++) {
            const firstSegment: ITaskSegment = segments[segmentIndexes[arrayLength as number].firstSegmentIndex];
            const secondSegment: ITaskSegment = segments[segmentIndexes[arrayLength as number].secondSegmentIndex];
            const duration: number = firstSegment.duration + secondSegment.duration;
            const endDate: Date = this.parent.dataOperation.getEndDate(
                firstSegment.startDate, duration, mergeData.ganttProperties.durationUnit, mergeData.ganttProperties, false
            );
            const segment: ITaskSegment = {
                startDate: firstSegment.startDate,
                endDate: endDate,
                duration: duration
            };
            const insertIndex: number = segmentIndexes[arrayLength as number].firstSegmentIndex;
            segments.splice(insertIndex, 2, segment);
            this.parent.setRecordValue('segments', segments, mergeData.ganttProperties, true);
            this.parent.dataOperation.updateMappingData(mergeData, 'segments');
            if (segments.length === 1) {
                this.parent.setRecordValue('endDate', endDate, mergeData.ganttProperties, true);
                this.parent.setRecordValue('EndDate', endDate, mergeData, true);
                this.parent.setRecordValue('segments', null, mergeData.ganttProperties, true);
                this.parent.dataOperation.updateMappingData(mergeData, 'segments');
            } else if (mergeData.ganttProperties.endDate !== segments[segments.length - 1].endDate) {
                this.parent.setRecordValue('endDate', segments[segments.length - 1].endDate, mergeData.ganttProperties, true);
            }
        }
        let segmentFields: string[];
        if (!isNullOrUndefined(mergeData[taskFields.segments]) && !isNullOrUndefined(mergeData[taskFields.segments][0])) {
            segmentFields = Object.keys(mergeData[taskFields.segments][0]);
        }
        const modifiedSegments: ITaskSegment[] = [];
        for (let i: number = 0; i < segments.length; i++) {
            if (!isNullOrUndefined(segmentFields) && !modifiedSegments[i as number]) {
                modifiedSegments[i as number] = {};
            }
            if (!isNullOrUndefined(segmentFields) && segmentFields.indexOf('StartDate') !== -1) {
                modifiedSegments[i as number][taskFields.startDate] = segments[i as number].startDate;
            }
            if (!isNullOrUndefined(segmentFields) && segmentFields.indexOf('EndDate') !== -1) {
                modifiedSegments[i as number][taskFields.endDate] = segments[i as number].endDate;
            }
            if (!isNullOrUndefined(segmentFields) && segmentFields.indexOf('Duration') !== -1) {
                modifiedSegments[i as number][taskFields.duration] = segments[i as number].duration;
            }
        }
        mergeData[taskFields.segments] = modifiedSegments;
        this.updateSegment(mergeData.ganttProperties.segments, taskId);
        this.refreshChartAfterSegment(mergeData, 'mergeSegment');
    }

    public updateSegment(segmentData: any, taskId: number | string): void {
        if (!isNullOrUndefined(this.parent.taskFields.segmentId) && this.parent.segmentData.length > 0) {
            if (!isNullOrUndefined(segmentData)) {
                const segmentsArray: Object[] = [];
                for (let i: number = 0; i < segmentData.length; i++) {
                    const segmentObj : any = {};
                    const segment: any = segmentData[i as number];
                    segmentObj[this.parent.taskFields.segmentId] = taskId;
                    if (!isNullOrUndefined(this.parent.taskFields.startDate)) {
                        segmentObj[this.parent.taskFields.startDate] = segment.startDate;
                    }
                    if (!isNullOrUndefined(this.parent.taskFields.duration)) {
                        segmentObj[this.parent.taskFields.duration] = segment.duration;
                    }
                    if (!isNullOrUndefined(this.parent.taskFields.endDate)) {
                        segmentObj[this.parent.taskFields.endDate] = segment.endDate;
                    }
                    segmentsArray.push(segmentObj);
                }
                const filterData: Object[] = this.parent.segmentData.filter((data: any) => {
                    return !(taskId === data[this.parent.taskFields.segmentId]);
                });
                for (let i: number = 0; i < segmentsArray.length; i++) {
                    filterData.push(segmentsArray[i as number]);
                }
                this.parent.segmentData = filterData;
            }
            else {
                const filterData: Object[] = this.parent.segmentData.filter((data: any) => {
                    return !(taskId === data[this.parent.taskFields.segmentId]);
                });
                this.parent.segmentData = filterData;
            }
        }
    }

    private refreshChartAfterSegment(data: IGanttData, requestType: string): void {
        this.parent.setRecordValue('segments', this.parent.dataOperation.setSegmentsInfo(data, false), data.ganttProperties, true);
        this.parent.dataOperation.updateMappingData(data, 'segments');
        this.parent.dataOperation.updateWidthLeft(data);
        this.parent.dataOperation.updateParentItems(data);
        if (data.ganttProperties.sharedTaskUniqueIds && data.ganttProperties.sharedTaskUniqueIds.length > 1) {
            this.parent.editModule['updateSharedTask'](data);
        }
        if (this.parent.predecessorModule && this.parent.taskFields.dependency) {
            this.parent.predecessorModule.updatedRecordsDateByPredecessor();
            this.parent.connectorLineModule.removePreviousConnectorLines(this.parent.flatData);
            this.parent.connectorLineEditModule.refreshEditedRecordConnectorLine(this.parent.flatData);
            if (data.parentItem && this.parent.getParentTask(data.parentItem).ganttProperties.isAutoSchedule
                && this.parent.isInPredecessorValidation) {
                this.parent.dataOperation.updateParentItems(data.parentItem);
            }
        }
        this.refreshRecords(this.parent.currentViewData);
        const criticalModule : CriticalPath = this.parent.criticalPathModule;
        if (criticalModule) {
            this.parent.criticalPathModule.criticalConnectorLine(criticalModule.criticalPathCollection,
                                                                 criticalModule.detailPredecessorCollection,
                                                                 true, criticalModule.predecessorCollectionTaskIds);
        }
        const tr: Element = this.ganttChartTableBody.querySelectorAll('tr')[this.parent.currentViewData.indexOf(data)];
        const args: CObject = {
            requestType: requestType,
            rowData: data,
            modifiedRecords: this.parent.editedRecords,
            modifiedTaskData: getTaskData(this.parent.editedRecords, true)
        };
        this.triggerQueryTaskbarInfoByIndex(tr, data);
        if (this.parent.selectionModule) {
            this.parent.selectionModule.clearSelection();
        }
        const segments: ITaskSegment[] = (args.rowData as IGanttData).taskData[this.parent.taskFields.segments];
        if (this.parent.timezone && segments != null) {
            for (let i: number = 0; i < segments.length; i++) {
                segments[i as number][this.parent.taskFields.startDate] = this.parent.dateValidationModule.remove(
                    ((args.rowData as IGanttData).ganttProperties.segments as ITaskSegment)[i as number].startDate, this.parent.timezone);
                if (this.parent.taskFields.endDate) {
                    segments[i as number][this.parent.taskFields.endDate] = this.parent.dateValidationModule.remove(
                        ((args.rowData as IGanttData).ganttProperties.segments as ITaskSegment)[i as number].endDate, this.parent.timezone);
                }
            }
        }

        this.parent.trigger('actionComplete', args);
        // Sending argument to trigger the 'dataSourceChanged' & 'dataStateChange' event for Angular Observable data binding:
        // For contextmenu split and merge action
        if (this.parent.dataSource && 'result' in this.parent.dataSource && (!isNullOrUndefined(this.parent.contextMenuModule) && this.parent.contextMenuModule.isOpen &&
            (this.parent.contextMenuModule.item === 'SplitTask' || this.parent.contextMenuModule.item === 'Left' ||
            this.parent.contextMenuModule.item === 'Right'))) {
            args.action = args.requestType;
            args.requestType = 'save';
            this.parent.treeGrid.grid.renderModule.refresh(args as NotifyArgs);
        }
        this.parent['hideLoadingIndicator']();
        setValue('isEdit', false, this.parent.contextMenuModule);
        setValue('isEdit', false, this.parent);
    }

    /**
     * public method to split task bar.
     *
     * @public
     */

    public splitTask(taskId: number | string, splitDates: Date | Date[]): void {
        const taskFields: TaskFieldsModel = this.parent.taskFields;
        const splitDate: Date = splitDates as Date;
        const splitRecord: IGanttData = this.parent.flatData.filter((x: IGanttData): IGanttData => {
            if (x[taskFields.id] === taskId) {
                return x;
            } else {
                return null;
            }
        })[0];
        if (this.parent.undoRedoModule && !this.parent.undoRedoModule['isUndoRedoPerformed']) {
            const details: Object = {};
            details['action'] = 'MergeTaskbar';
            if (this.parent['isUndoRedoItemPresent']('Edit')) {
                this.parent.undoRedoModule['createUndoCollection']();
                details['modifiedRecords'] = extend([], [splitRecord], [], true);
                (this.parent.undoRedoModule['getUndoCollection'][this.parent.undoRedoModule['getUndoCollection'].length - 1] as object) = details;
            }
        }
        const ganttProp: ITaskData = splitRecord.ganttProperties;
        this.dropSplit = false;
        let segmentIndex: number = -1;
        let segments: ITaskSegment[] = ganttProp.segments;
        const calendarContext: CalendarContext = ganttProp.calendarContext;
        if (isNullOrUndefined((splitDates as Date[]).length) || (splitDates as Date[]).length < 0) {
            const splitStartDate: Date = this.parent.dataOperation.checkStartDate(splitDate, ganttProp, false);
            if (splitStartDate.getTime() !== ganttProp.startDate.getTime()) {
                if (ganttProp.isAutoSchedule) {
                    if (!isNullOrUndefined(segments) && segments.length > 0) {
                        segmentIndex = this.getSegmentIndex(splitStartDate, splitRecord);
                    }
                    //check atleast one day difference is there to split
                    if (this.dropSplit === false && (splitDate as Date).getTime() > ganttProp.startDate.getTime() &&
                        (splitDate as Date).getTime() < ganttProp.endDate.getTime()) {
                        segments = segmentIndex !== -1 ? segments : [];
                        const startDate: Date = segmentIndex !== -1 ?
                            segments[segmentIndex as number].startDate : new Date(ganttProp.startDate.getTime());
                        const endDate: Date = segmentIndex !== -1 ?
                            segments[segmentIndex as number].endDate : new Date(ganttProp.endDate.getTime());
                        const segmentDuration: number = this.parent.dataOperation.getDuration(
                            startDate, endDate, ganttProp.durationUnit, ganttProp.isAutoSchedule,
                            ganttProp.isMilestone, undefined, calendarContext
                        );
                        this.parent.setRecordValue(
                            'segments', this.splitSegmentedTaskbar(
                                startDate, endDate, splitDate, segmentIndex, segments, splitRecord, segmentDuration
                            ),
                            ganttProp, true
                        );
                        const modifiedSegments: ITaskSegment[] = [];
                        for (let i: number = 0; i < segments.length; i++) {
                            if (!modifiedSegments[i as number]) {
                                modifiedSegments[i as number] = {};
                            }
                            modifiedSegments[i as number][taskFields.startDate] = segments[i as number].startDate;
                            modifiedSegments[i as number][taskFields.endDate] = segments[i as number].endDate;
                            modifiedSegments[i as number][taskFields.duration] = segments[i as number].duration;
                        }
                        splitRecord[taskFields.segments] = modifiedSegments;
                        if (segmentIndex !== -1) {
                            this.incrementSegments(segments, segmentIndex + 1, splitRecord);
                        }
                        this.parent.setRecordValue('endDate', segments[segments.length - 1].endDate, ganttProp, true);
                        if (this.parent.taskFields.endDate) {
                            this.parent.dataOperation.updateMappingData(splitRecord, 'endDate');
                        }
                    }
                    this.updateSegment(splitRecord.ganttProperties.segments, taskId);
                    this.refreshChartAfterSegment(splitRecord, 'splitTaskbar');
                }
            }
            else {
                this.parent['hideLoadingIndicator']();
            }
        } else {
            (splitDates as Date[]).sort((a: Date, b: Date) => {
                return a.getTime() - b.getTime();
            });
            this.parent.setRecordValue(
                'segments', this.constructSegments(
                    splitDates as Date[], splitRecord.ganttProperties
                ),
                splitRecord.ganttProperties, true
            );
            this.updateSegment(splitRecord.ganttProperties.segments, taskId);
            this.refreshChartAfterSegment(splitRecord, 'splitTask');
        }
    }

    private constructSegments(dates: Date[], taskData: ITaskData): ITaskSegment[] {
        const segmentsArray: ITaskSegment[] = [];
        let segment: ITaskSegment;
        let startDate: Date = new Date();
        let endDate: Date;
        let duration: number;
        for (let i: number = 0; i < dates.length + 1; i++) {
            startDate = i === 0 ? taskData.startDate : startDate;
            startDate = this.parent.dataOperation.checkStartDate(startDate, taskData, false);
            endDate = i !== dates.length ? new Date(dates[i as number].getTime()) > taskData.endDate ? taskData.endDate
                : new Date(dates[i as number].getTime()) : taskData.endDate;
            endDate = this.parent.dataOperation.checkEndDate(endDate, taskData, false);
            duration = this.parent.dataOperation.getDuration(
                startDate, endDate, taskData.durationUnit, taskData.isAutoSchedule,
                taskData.isMilestone, undefined, taskData.calendarContext
            );
            if (endDate.getTime() >= startDate.getTime()) {
                segment = {
                    startDate: startDate,
                    endDate: endDate,
                    duration: duration
                };
                segmentsArray.push(segment);
            }
            if (i === dates.length) {
                break;
            }
            startDate = new Date(dates[i as number].getTime());
            startDate.setDate(dates[i as number].getDate() + 1);
        }
        return segmentsArray;
    }

    private splitSegmentedTaskbar(
        startDate: Date, endDate: Date, splitDate: Date, segmentIndex: number, segments: ITaskSegment[], ganttData: IGanttData,
        segmentDuration: number): ITaskSegment[] {
        const ganttProp: ITaskData = ganttData.ganttProperties;
        const calendarContext: CalendarContext = ganttProp.calendarContext;
        let checkClickState: number;
        let endDateState: number;
        if (this.parent.includeWeekend || calendarContext.exceptionsRanges.length > 0) {
            checkClickState = -1;
        } else {
            checkClickState = this.parent.nonWorkingDayIndex.indexOf(splitDate.getDay());
        }
        const increment: number = checkClickState === -1 ? 0 : checkClickState === 0 ? 1 : checkClickState === 1 ? 1 : 2;
        startDate = this.parent.dataOperation.checkStartDate(startDate, ganttProp, false);
        let segmentEndDate: Date = new Date(splitDate.getTime());
        segmentEndDate = this.parent.dataOperation.checkEndDate(segmentEndDate, ganttProp, false);
        for (let i: number = 0; i < 2; i++) {
            if (this.parent.weekWorkingTime.length > 0) {
                const dayEndTime: number = this.parent['getCurrentDayEndTime'](segmentEndDate, calendarContext);
                this.setTime(dayEndTime, segmentEndDate);
            }
            const segment: ITaskSegment = {
                startDate: startDate,
                endDate: segmentEndDate,
                duration: this.parent.dataOperation.getDuration(
                    startDate, segmentEndDate, ganttProp.durationUnit,
                    ganttProp.isAutoSchedule, ganttProp.isMilestone, undefined, calendarContext),
                offsetDuration: 1
            };
            if (this.parent.includeWeekend || calendarContext.exceptionsRanges.length > 0) {
                endDateState = -1;
            } else {
                endDateState = this.parent.nonWorkingDayIndex.indexOf(segmentEndDate.getDay());
            }
            if (segmentIndex !== -1) {
                segments.splice(segmentIndex, 1);
                segmentIndex = -1;
            }
            segments.push(segment);
            const bottomTier: TimelineTierSettingsModel = this.parent.timelineModule.customTimelineSettings.bottomTier;
            const mode: string = bottomTier.unit;
            if (mode === 'Hour' || mode === 'Minutes') {
                startDate = new Date(splitDate.getTime());
                startDate = this.parent.dataOperation.checkStartDate(startDate, ganttProp, false);
                segmentEndDate = new Date(endDate.getTime());
                // Prevent incorrect split duration updates caused by wrong start/end date adjustments when timeline count changes-T1008879
                if (bottomTier.count !== 12 && bottomTier.count !== 6) {
                    const count: number = bottomTier.count;
                    const mode: string = bottomTier.unit;
                    let timeIncrement: number = this.parent.timelineModule.getIncrement(startDate, count, mode);
                    let newTime: number = startDate.getTime() + timeIncrement;
                    startDate.setTime(newTime + increment);
                    timeIncrement = this.parent.timelineModule.getIncrement(segmentEndDate, count, mode);
                    newTime = segmentEndDate.getTime() + timeIncrement;
                    segmentEndDate.setTime(newTime + increment);
                }
            } else {
                startDate = new Date(splitDate.getTime());
                startDate.setDate(startDate.getDate() + 1 + increment);
                const dayStartTime: number = this.parent['getCurrentDayStartTime'](startDate, calendarContext);
                this.setTime(dayStartTime, startDate);
                startDate = this.parent.dataOperation.checkStartDate(startDate, ganttProp, false);
                if (!this.parent.taskFields.duration && increment <= 0) {
                    startDate.setDate(startDate.getDate() + 1);
                }
                segmentEndDate = new Date(endDate.getTime());
                if (segmentEndDate < startDate) {
                    segmentEndDate.setDate(segmentEndDate.getDate() + 1);
                }
                if (this.isOnHolidayOrWeekEnd(segmentEndDate, true, calendarContext)) {
                    do {
                        segmentEndDate.setDate(segmentEndDate.getDate() + 1);
                    }
                    while (this.isOnHolidayOrWeekEnd(segmentEndDate, true, calendarContext));
                }
                if (!this.parent.includeWeekend) {
                    segmentEndDate = this.getNextWorkingDay(segmentEndDate, calendarContext);
                }
            }
            if (endDateState !== -1) {
                const diff: number = segmentDuration - segment.duration;
                segmentEndDate =
                    this.parent.dataOperation.getEndDate(startDate, diff, ganttProp.durationUnit, ganttProp, false);
            } else {
                segmentEndDate = this.parent.dataOperation.checkEndDate(segmentEndDate, ganttProp, false);
            }
        }
        segments.sort((a: ITaskSegment, b: ITaskSegment) => {
            return a.startDate.getTime() - b.startDate.getTime();
        });
        return segments;
    }

    public incrementSegments(segments: ITaskSegment[], segmentIndex: number, ganttData: IGanttData): void {
        const ganttProp: ITaskData = ganttData.ganttProperties;
        for (let i: number = segmentIndex + 1; i < segments.length; i++) {
            const segment: ITaskSegment = segments[i as number];
            let startDate: Date = i !== 0 ? new Date(segments[i - 1].endDate.getTime()) : new Date(segment.startDate.getTime());
            this.parent.dataOperation['fromSegments'] = true;
            startDate = this.parent.dataOperation.getEndDate(startDate, segment.offsetDuration, ganttProp.durationUnit, ganttProp, false);
            this.parent.dataOperation['fromSegments'] = false;
            startDate = this.parent.dataOperation.checkStartDate(startDate, ganttProp, false);
            segment.startDate = startDate;
            const endDate: Date = segment.endDate = this.parent.dataOperation.getEndDate(
                startDate, segment.duration, ganttProp.durationUnit, ganttProp, false
            );
            segment.endDate = endDate;
            if (i === segments.length - 1) {
                this.parent.setRecordValue('endDate', endDate, ganttProp, true);
                if (this.parent.taskFields.endDate) {
                    this.parent.dataOperation.updateMappingData(ganttData, 'endDate');
                }
            }
        }
        segments.sort((a: ITaskSegment, b: ITaskSegment) => {
            return a.startDate.getTime() - b.startDate.getTime();
        });
        this.parent.setRecordValue('segments', segments, ganttProp, true);
        this.parent.dataOperation.updateMappingData(ganttData, 'segments');
    }
}
