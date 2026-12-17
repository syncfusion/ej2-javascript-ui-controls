import { CalendarContext } from '../../base/calendar-context';
import { ITaskSegment } from '../../base/common';
import { RowPosition } from '../../base/enum';
import { Gantt } from '../../base/gantt';
import { IGanttData, ITaskAddedEventArgs, ITaskData, ITaskbarEditedEventArgs } from '../../base/interface';
import { getSwapKey } from '../../base/utils';
import { ColumnModel } from '../../models/column';
import { ProjectCalendarModel, TaskFieldsModel } from '../../models/models';
import { extend, isNullOrUndefined } from '@syncfusion/ej2-base';
import { EditRecordUpdate } from './edit-record-update';

/**
 * Validating the values a cell or dialog save is about to write. Depth 2.
 *
 * One layer of the `Edit` class, not a collaborator. `Edit`
 * extends the top of this chain, so every member below is part of
 * `Edit` at runtime. See ./edit.ts for the full chain.
 */
export abstract class EditSaveValues extends EditRecordUpdate {
    /**
     *
     * @param {object} data .
     * @param {IGanttData} ganttData .
     * @param {boolean} isFromDialog .
     * @returns {void} .
     * @private
     */
    public validateUpdateValues(data: Object, ganttData: IGanttData, isFromDialog?: boolean): void {
        const ganttObj: Gantt = this.parent;
        const tasks: TaskFieldsModel = ganttObj.taskFields;
        const ganttPropByMapping: Object = getSwapKey(ganttObj.columnMapping);
        const scheduleFieldNames: string[] = [];
        let isScheduleValueUpdated: boolean = false;
        for (const key of Object.keys(data)) {
            if (tasks.startDate === key || tasks.endDate === key || tasks.duration === key || tasks.baselineDuration === key) {
                const isBaseline: boolean = (tasks.baselineDuration === key) ? true : false;
                if (isNullOrUndefined(data[`${key}`]) && !ganttObj.allowUnscheduledTasks) {
                    continue;
                }
                const ganttProps : ITaskData = ganttData.ganttProperties;
                const isDurationKey : boolean = tasks.duration === key || tasks.baselineDuration === key;
                if (isFromDialog) {
                    if (isDurationKey) {
                        ganttObj.dataOperation.updateDurationValue(data[key as string], ganttProps, isBaseline);
                        if (!isBaseline) {
                            ganttObj.dataOperation.updateMappingData(ganttData, 'duration');
                        }
                        if (!isBaseline && ganttProps.duration > 0 && ganttProps.isMilestone) {
                            this.parent.setRecordValue('isMilestone', false, ganttProps, true);
                        }
                    } else {
                        let tempDate: Date = typeof data[key as string] === 'string' ? new Date(data[key as string] as string) : data[key as string];
                        if (key === tasks.endDate && isNullOrUndefined(ganttProps.startDate) && (isNullOrUndefined(data[tasks.duration]) || data[tasks.duration] === '' || Number.isNaN(data[tasks.duration]))) {
                            tempDate = this.resolveCondition<Date>(
                                this.parent.editModule.dialogModule['isFromEditDialog'],
                                ganttData.ganttProperties.endDate,
                                data[tasks.endDate]
                            );
                        }
                        ganttObj.setRecordValue(ganttPropByMapping[key as string], tempDate, ganttProps, true);
                        if (ganttData[tasks.startDate] && !(ganttData[tasks.startDate] instanceof Date)) {
                            ganttData[tasks.startDate] = new Date(ganttData[tasks.startDate]);
                        }
                        if (ganttData[tasks.endDate] && !(ganttData[tasks.endDate] instanceof Date)) {
                            ganttData[tasks.endDate] = new Date(ganttData[tasks.endDate]);
                        }
                    }
                    ganttObj.dataOperation.updateMappingData(ganttData, ganttPropByMapping[key as string]);
                } else {
                    scheduleFieldNames.push(key);
                    isScheduleValueUpdated = true;
                }
            }
            else if (tasks.resourceInfo === key) {
                const resourceData: Object[] = ganttObj.dataOperation.setResourceInfo(data);
                if (this.parent.viewType === 'ResourceView') {
                    if (JSON.stringify(resourceData) !== JSON.stringify(ganttData.ganttProperties.resourceInfo)) {
                        this.parent.editModule.dialogModule.isResourceUpdate  = true;
                        this.parent.editModule.dialogModule.previousResource = !isNullOrUndefined(ganttData.ganttProperties.resourceInfo) ?
                            Object.assign([], ganttData.ganttProperties.resourceInfo) : [];
                    } else if (!isFromDialog) {
                        this.parent.editModule.dialogModule.isResourceUpdate = false;
                    }
                }
                if (!this.parent.undoRedoModule || !this.parent.undoRedoModule['isUndoRedoPerformed']) {
                    ganttData.ganttProperties.resourceInfo = resourceData;
                }
                ganttObj.dataOperation.updateMappingData(ganttData, 'resourceInfo');
            }
            else if (tasks.dependency === key) {
                //..
            }
            else if (
                [
                    tasks.progress,
                    tasks.notes,
                    tasks.durationUnit,
                    tasks.milestone,
                    tasks.name,
                    tasks.baselineStartDate,
                    tasks.baselineStartDate1,
                    tasks.baselineStartDate2,
                    tasks.baselineStartDate3,
                    tasks.baselineStartDate4,
                    tasks.baselineStartDate5,
                    tasks.baselineEndDate,
                    tasks.baselineEndDate1,
                    tasks.baselineEndDate2,
                    tasks.baselineEndDate3,
                    tasks.baselineEndDate4,
                    tasks.baselineEndDate5,
                    tasks.baselineDuration1,
                    tasks.baselineDuration2,
                    tasks.baselineDuration3,
                    tasks.baselineDuration4,
                    tasks.baselineDuration5,
                    tasks.id,
                    tasks.segments,
                    tasks.cssClass,
                    tasks.constraintDate,
                    tasks.constraintType,
                    tasks.isRollup
                ].indexOf(key) !== -1
            ) {
                const column: ColumnModel = ganttObj.columnByField[key as string];
                /* eslint-disable-next-line */
                let value: any = data[key as string];
                if (!isNullOrUndefined(column) && (column.editType === 'datepickeredit' || column.editType === 'datetimepickeredit')) {
                    value = ganttObj.dataOperation.getDateFromFormat(value);
                }
                let ganttPropKey: string = ganttPropByMapping[key as string];
                switch (key) {
                case tasks.id:
                    ganttPropKey = 'taskId';
                    break;
                case tasks.name:
                    ganttPropKey = 'taskName';
                    break;
                case tasks.constraintDate:
                    ganttPropKey = 'constraintDate';
                    break;
                case tasks.constraintType:
                    ganttPropKey = 'constraintType';
                    break;
                case tasks.cssClass:
                    ganttPropKey = 'cssClass';
                    break;
                case tasks.isRollup:
                    ganttPropKey = 'isRollup';
                    break;
                case tasks.milestone:
                    ganttPropKey = 'isMilestone';
                    if (!isNullOrUndefined(tasks.duration)) {
                        const ganttProp: ITaskData = ganttData.ganttProperties;
                        let durationValue: number = data[tasks.duration];
                        if (value) {
                            durationValue = 0;
                        } else {
                            durationValue = this.resolveCondition<number>(
                                durationValue <= 0,
                                1,
                                durationValue
                            );
                        }
                        ganttObj.setRecordValue(tasks.duration, durationValue, ganttData, true);
                        ganttObj.setRecordValue('duration', durationValue, ganttProp, true);
                        ganttObj.setRecordValue('taskData.' + tasks.duration, durationValue, ganttData);
                    }
                    break;
                case tasks.segments:
                    if (ganttData.ganttProperties.segments) {
                        ganttPropKey = 'segments';
                        /* eslint-disable-next-line */
                        if (data && !isNullOrUndefined(data[tasks.segments]) && data[tasks.segments].length > 0
                            && data['ganttProperties'] && data['ganttProperties'].segments) {
                            if (this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed']) {
                                ganttData.ganttProperties.segments = data['ganttProperties'].segments;
                            }
                            const totDuration: number = ganttData.ganttProperties.segments.reduce(
                                (acc: number, segment: ITaskSegment) => acc + segment.duration, 0);
                            const sdate: Date = ganttData.ganttProperties.startDate;
                            /* eslint-disable-next-line */
                            const edate: Date = this.parent.dataOperation.getEndDate(sdate, totDuration,
                                                                                     ganttData.ganttProperties.durationUnit,
                                                                                     ganttData.ganttProperties, false);
                            ganttObj.setRecordValue('endDate', ganttObj.dataOperation.getDateFromFormat(edate), ganttData.ganttProperties, true);
                        }
                    }
                    break;
                }
                if (!isNullOrUndefined(ganttPropKey)) {
                    const seg: Object[] = [];
                    if (ganttPropKey === 'segments' && value && value.length > 0 && !isNullOrUndefined(ganttData.ganttProperties.segments)) {
                        for (let i: number = 0; i < value.length; i++) {
                            const segment: Object = {};
                            if (value[i as number][tasks.startDate]) {
                                segment['startDate'] = value[i as number][tasks.startDate];
                            }
                            if (value[i as number][tasks.endDate]) {
                                segment['endDate'] = value[i as number][tasks.endDate];
                            }
                            if (value[i as number][tasks.duration]) {
                                segment['duration'] = parseFloat(value[i as number][tasks.duration]);
                            }
                            if (value[i as number][tasks.id]) {
                                segment['id'] = value[i as number][tasks.id];
                            }
                            seg.push(segment);
                        }
                        ganttObj.setRecordValue(ganttPropKey, seg, ganttData.ganttProperties, true);
                    }
                    else {
                        if (ganttPropKey !== 'segments' || (ganttPropKey === 'segments' && (isNullOrUndefined(value) || (Array.isArray(value) && value.length === 0)))) {
                            ganttObj.setRecordValue(ganttPropKey, value, ganttData.ganttProperties, true);
                        }
                    }
                }
                if ((key === tasks.baselineStartDate || key === tasks.baselineEndDate) &&
                    (ganttData.ganttProperties.baselineStartDate && ganttData.ganttProperties.baselineEndDate)) {
                    const ganttProps : ITaskData = ganttData.ganttProperties;
                    ganttObj.setRecordValue('baselineStartDate', ganttObj.dataOperation.checkBaselineStartDate(
                        ganttProps.baselineStartDate, ganttProps), ganttProps, true);
                    const calendarContext: CalendarContext = ganttProps && ganttProps.calendarContext ?
                        ganttProps.calendarContext : this.parent.defaultCalendarContext;
                    const dayEndTime: number = this.parent['getCurrentDayEndTime'](ganttProps.baselineEndDate, calendarContext);
                    if (ganttProps.baselineEndDate && ganttProps.baselineEndDate.getHours() === 0 &&
                    dayEndTime !== 86400) {
                        ganttObj.dataOperation.setTime(dayEndTime, ganttProps.baselineEndDate);
                    }
                    if ((ganttProps.baselineStartDate && ganttProps.baselineEndDate &&
                        (ganttProps.baselineStartDate.getTime() > ganttProps.baselineEndDate.getTime())) ||
                        ((!isNullOrUndefined(ganttProps.baselineStartDate) &&
                        !isNullOrUndefined(ganttProps.startDate) &&
                        (ganttProps.baselineStartDate.getTime() === ganttProps.startDate.getTime()))
                        && (!isNullOrUndefined(ganttProps.baselineEndDate) &&
                        !isNullOrUndefined(ganttProps.endDate) &&
                        (ganttProps.baselineEndDate.toLocaleDateString() ===
                        ganttProps.endDate.toLocaleDateString())) &&
                        ganttProps.isMilestone)) {
                        ganttProps.baselineEndDate = ganttProps.baselineStartDate;
                    }
                    ganttObj.setRecordValue('baselineEndDate', ganttObj.dataOperation.checkBaselineEndDate(ganttProps.baselineEndDate, ganttProps), ganttProps, true);
                    ganttObj.setRecordValue(
                        'baselineLeft', ganttObj.dataOperation.calculateBaselineLeft(
                            ganttProps),
                        ganttProps, true);
                    ganttObj.setRecordValue(
                        'baselineWidth', ganttObj.dataOperation.calculateBaselineWidth(
                            ganttProps),
                        ganttProps, true);
                    if (ganttData[tasks.baselineStartDate] && !(ganttData[tasks.baselineStartDate] instanceof Date)) {
                        ganttData[tasks.baselineStartDate] = new Date(ganttData[tasks.baselineStartDate]);
                    }
                    if (ganttData[tasks.baselineEndDate]  && !(ganttData[tasks.baselineEndDate] instanceof Date)) {
                        ganttData[tasks.baselineEndDate] = new Date(ganttData[tasks.baselineEndDate]);
                    }
                }
                this.updateMultipleBaselineDuration(ganttData, ganttObj, tasks, key);
                ganttObj.setRecordValue('taskData.' + key, value, ganttData);
                /* eslint-disable-next-line */
                if (key === tasks.segments && data && !isNullOrUndefined(data[tasks.segments]) && data[tasks.segments].length > 0) {
                    if (this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed'] && data['ganttProperties']
                        && data['ganttProperties'].segments) {
                        ganttData.ganttProperties.segments = data['ganttProperties'].segments;
                    }
                    ganttObj.dataOperation.setSegmentsInfo(ganttData, true);
                }
                ganttObj.setRecordValue(key, value, ganttData);
            }
            else if (tasks.indicators === key) {
                const value: Object[] = data[key as string];
                ganttObj.setRecordValue('indicators', value, ganttData.ganttProperties, true);
                ganttObj.setRecordValue('taskData.' + key, value, ganttData);
                ganttObj.setRecordValue(key, value, ganttData);
            } else if (this.parent.inactiveTaskModule && tasks.inactiveState === key) {
                const rawState: string | boolean = data[key as string];
                const normalizedState: boolean = rawState === true || rawState === 'true' ||
                    rawState === 'InActive' || rawState === 'Inactive';
                ganttObj.inactiveTaskModule.changeTaskInactiveState(ganttData, normalizedState);
            } else if (tasks.work === key) {
                ganttObj.setRecordValue('work', data[key as string], ganttData.ganttProperties, true);
                this.parent.dataOperation.updateMappingData(ganttData, 'work');
                this.parent.dataOperation.updateMappingData(ganttData, 'duration');
                this.parent.dataOperation.updateMappingData(ganttData, 'endDate');
            } else if (key === tasks.type) {
                const value: string = data[key as string];
                ganttObj.setRecordValue('taskType', value, ganttData.ganttProperties, true);
                ganttObj.setRecordValue(key, value, ganttData);
                ganttObj.setRecordValue('taskData.' + key, value, ganttData);
            }
            else if (key === tasks.expandState) {
                const value: boolean = data[key as string];
                this.parent.setRecordValue('taskData.' + key, value, ganttData);
                this.parent.setRecordValue(this.parent.taskFields.expandState, value, ganttData);
                this.parent.setRecordValue('expanded', value, ganttData);
                this.parent.treeGrid.refresh();
            }  else if (ganttObj.customColumns.indexOf(key) !== -1) {
                const column: ColumnModel = ganttObj.columnByField[key as string];
                /* eslint-disable-next-line */
                let value: any = data[key as string];
                if (isNullOrUndefined(column.edit)) {
                    if (column.editType === 'datepickeredit' || column.editType === 'datetimepickeredit') {
                        value = ganttObj.dataOperation.getDateFromFormat(value);
                    }
                }
                ganttObj.setRecordValue('taskData.' + key, value, ganttData);
                ganttObj.setRecordValue(key, value, ganttData);
            } else if (tasks.manual === key) {
                ganttObj.setRecordValue('isAutoSchedule', !data[key as string], ganttData.ganttProperties, true);
                this.parent.setRecordValue(key, data[key as string], ganttData);
                this.updateTaskScheduleModes(ganttData);
            }
            else if (tasks.calendarId === key) {
                const value: string = data[key as string];
                ganttObj.setRecordValue('calendarId', value, ganttData.ganttProperties, true);
                ganttObj.setRecordValue('taskData.' + key, value, ganttData);
                ganttObj.setRecordValue(key, value, ganttData);
                const calendarModel: ProjectCalendarModel = this.parent.calendarModule.getCalendarById(value);
                const context: CalendarContext = new CalendarContext(this.parent, calendarModel);
                ganttData.ganttProperties.calendarContext = context;
                this.parent.dataOperation.calculateScheduledValues(ganttData, ganttData.taskData, false);
            }
        }
        if (isScheduleValueUpdated) {
            this.validateScheduleValues(scheduleFieldNames, ganttData, data);
        }
    }

    /**
     * Recalculate baseline left/width for baselines 1-3 when dates change.
     * Duration-to-date conversion is handled via datasource binding, not here.
     *
     * @param {IGanttData} ganttData .
     * @param {Gantt} ganttObj .
     * @param {TaskFieldsModel} tasks .
     * @param {string} key .
     * @returns {void} .
     * @private
     */
    private updateMultipleBaselineDuration(ganttData: IGanttData, ganttObj: Gantt, tasks: TaskFieldsModel, key: string): void {
        for (let n: number = 1; n <= 5; n++) {
            const baselineStartKey: string = 'baselineStartDate' + n;
            const baselineEndKey: string = 'baselineEndDate' + n;
            const baselineLeftKey: string = 'baseline' + n + 'Left';
            const baselineWidthKey: string = 'baseline' + n + 'Width';
            // Recalculate left/width only when baseline start or end date changes
            if ((key === baselineStartKey || key === baselineEndKey) &&
                (ganttData.ganttProperties[baselineStartKey as string] && ganttData.ganttProperties[baselineEndKey as string])) {
                const ganttProps: ITaskData = ganttData.ganttProperties;
                ganttObj.setRecordValue(
                    baselineLeftKey,
                    ganttObj.dataOperation['calculateBaseline' + n + 'Left'](ganttProps),
                    ganttProps, true);
                ganttObj.setRecordValue(
                    baselineWidthKey,
                    ganttObj.dataOperation['calculateBaseline' + n + 'Width'](ganttProps),
                    ganttProps, true);
                // Ensure dates are converted to Date objects
                if (ganttData[tasks[baselineStartKey as string]] && !(ganttData[tasks[baselineStartKey as string]] instanceof Date)) {
                    ganttData[tasks[baselineStartKey as string]] = new Date(ganttData[tasks[baselineStartKey as string]]);
                }
                if (ganttData[tasks[baselineEndKey as string]] && !(ganttData[tasks[baselineEndKey as string]] instanceof Date)) {
                    ganttData[tasks[baselineEndKey as string]] = new Date(ganttData[tasks[baselineEndKey as string]]);
                }
            }
        }
    }

    /**
     * @param {object} obj .
     * @param {number} level .
     * @param {RowPosition} rowPosition .
     * @param {IGanttData} parentItem .
     * @param {number} rowIndex .
     * @returns {IGanttData} .
     * @private
     */
    protected updateNewlyAddedDataBeforeAjax(
        obj: Object, level: number, rowPosition: RowPosition, parentItem?: IGanttData, rowIndex?: number): IGanttData {
        const cAddedRecord: IGanttData = this.parent.dataOperation.createRecord(obj, level);
        switch (rowPosition) {
        case 'Above':
            cAddedRecord.index = rowIndex;
            break;
        case 'Below':
        case 'Child':
            cAddedRecord.index = rowIndex + 1;
            break;
        case 'Bottom':
            cAddedRecord.index = this.parent.enableVirtualization ? this.parent.flatData.length : this.parent.currentViewData.length;
            break;
        case 'Top':
            cAddedRecord.index = 0;
            break;
        default:
            break;
        }
        if (!isNullOrUndefined(parentItem)) {
            this.parent.setRecordValue('parentItem', this.parent.dataOperation.getCloneParent(parentItem), cAddedRecord);
            const pIndex: number = this.getValueOrFallback(cAddedRecord.parentItem, 'index', null) as number;
            this.parent.setRecordValue('parentIndex', pIndex, cAddedRecord);
            const parentUniqId: string = this.getValueOrFallback(cAddedRecord.parentItem, 'uniqueID', null) as string;
            this.parent.setRecordValue('parentUniqueID', parentUniqId, cAddedRecord);
            if (!isNullOrUndefined(this.parent.taskFields.id) &&
                !isNullOrUndefined(this.parent.taskFields.parentID) && cAddedRecord.parentItem) {
                if (this.parent.viewType === 'ProjectView') {
                    this.parent.setRecordValue(
                        this.parent.taskFields.parentID, cAddedRecord.parentItem.taskId, cAddedRecord.taskData, true);
                }
                this.parent.setRecordValue('parentId', cAddedRecord.parentItem.taskId, cAddedRecord.ganttProperties, true);
                this.parent.setRecordValue(this.parent.taskFields.parentID, cAddedRecord.parentItem.taskId, cAddedRecord, true);
            }
        }
        this.parent.isOnEdit = true;
        if (this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed']) {
            if (obj['hasChildRecords']) {
                const totalRecords: IGanttData[] = [];
                const currentAction: Object[] = this.parent.undoRedoModule['currentAction']['deletedRecordsDetails'];
                for (let i: number = 0; i < obj['childRecords'].length; i++) {
                    this.add(obj['childRecords'][i as number], totalRecords);
                }
                for (let j: number = 0; j < currentAction.length; j++) {
                    if (obj['ganttProperties'].taskId === currentAction[j as number]['data'].ganttProperties.taskId) {
                        if (currentAction[j as number]['position'] === 'child') {
                            rowPosition = 'Child';
                        }
                        else if (currentAction[j as number]['position'] === 'below') {
                            rowPosition = 'Below';
                        }
                        else if (currentAction[j as number]['position'] === 'above') {
                            rowPosition = 'Above';
                        }
                        this.backUpAndPushNewlyAddedRecord(cAddedRecord, rowPosition, parentItem);
                        for (let i: number = 0; i < totalRecords.length; i++) {
                            if (this.parent.viewType === 'ProjectView') {
                                if (totalRecords[i as number].parentItem.taskId === cAddedRecord.ganttProperties.taskId) {
                                    totalRecords[i as number].parentItem.index = cAddedRecord.index;
                                    totalRecords[i as number].parentItem.taskId = cAddedRecord.ganttProperties.taskId;
                                    totalRecords[i as number].parentItem.uniqueID = cAddedRecord.ganttProperties.uniqueID;
                                    totalRecords[i as number].parentUniqueID = cAddedRecord.ganttProperties.uniqueID;
                                }
                            }
                            else {
                                totalRecords[i as number].parentItem.index = cAddedRecord.index;
                                totalRecords[i as number].parentItem.taskId = cAddedRecord.ganttProperties.rowUniqueID;
                                totalRecords[i as number].parentItem.uniqueID = cAddedRecord.ganttProperties.uniqueID;
                                totalRecords[i as number].parentUniqueID = cAddedRecord.ganttProperties.uniqueID;
                            }

                        }
                        break;
                    }
                }
                this.addRowSelectedItem = cAddedRecord;
                cAddedRecord.taskData[this.parent.taskFields.child] = [];
                for (let k: number = 0; k < totalRecords.length; k++) {
                    this.parent.isOnEdit = false;
                    const newRecord: IGanttData = this.parent.dataOperation.createRecord(
                        totalRecords[k as number], totalRecords[k as number].level);
                    if (newRecord.childRecords.length === 0 && newRecord.taskData[this.parent.taskFields.child]) {
                        newRecord.taskData[this.parent.taskFields.child] = [];
                    }
                    parentItem = this.parent.getRecordByID(totalRecords[k as number].parentItem.taskId);
                    if (!isNullOrUndefined(parentItem)) {
                        this.parent.setRecordValue('parentItem', this.parent.dataOperation.getCloneParent(parentItem), newRecord);
                        const pIndex: number = this.getValueOrFallback(newRecord.parentItem, 'index', null) as number;
                        this.parent.setRecordValue('parentIndex', pIndex, newRecord);
                        const parentUniqId: string = this.getValueOrFallback(newRecord.parentItem, 'uniqueID', null) as string;
                        this.parent.setRecordValue('parentUniqueID', parentUniqId, newRecord);
                        if (!isNullOrUndefined(this.parent.taskFields.id) &&
                            !isNullOrUndefined(this.parent.taskFields.parentID) && newRecord.parentItem) {
                            if (this.parent.viewType === 'ProjectView') {
                                this.parent.setRecordValue(
                                    this.parent.taskFields.parentID, newRecord.parentItem.taskId, newRecord.taskData, true);
                            }
                            this.parent.setRecordValue('parentId', newRecord.parentItem.taskId, newRecord.ganttProperties, true);
                            this.parent.setRecordValue(this.parent.taskFields.parentID, newRecord.parentItem.taskId, newRecord, true);
                        }
                    }
                    this.parent.isOnEdit = true;
                    if (newRecord.parentItem) {
                        if (parentItem.childRecords.length === 0) {
                            rowPosition = 'Child';
                        }
                        else {
                            rowPosition = 'Below';
                        }
                    }
                    if (this.parent.getParentTask(newRecord.parentItem).childRecords.length > 0) {
                        this.addRowSelectedItem = this.parent.getParentTask(
                            newRecord.parentItem).childRecords[this.parent.getParentTask(newRecord.parentItem).childRecords.length - 1];
                    } else {
                        this.addRowSelectedItem = this.parent.getParentTask(newRecord.parentItem);
                    }
                    this.backUpAndPushNewlyAddedRecord(newRecord, rowPosition, parentItem);
                    for (let i: number = 0; i < totalRecords.length; i++) {
                        if (this.parent.viewType === 'ProjectView') {
                            if (totalRecords[i as number].parentItem.taskId === newRecord.ganttProperties.taskId) {
                                totalRecords[i as number].parentItem.index = newRecord.index;
                                totalRecords[i as number].parentItem.taskId = newRecord.ganttProperties.taskId;
                                totalRecords[i as number].parentItem.uniqueID = newRecord.ganttProperties.uniqueID;
                                totalRecords[i as number].parentUniqueID = newRecord.ganttProperties.uniqueID;
                            }
                        }
                        else {
                            totalRecords[i as number].parentItem.index = cAddedRecord.index;
                            totalRecords[i as number].parentItem.taskId = cAddedRecord.ganttProperties.rowUniqueID;
                            totalRecords[i as number].parentItem.uniqueID = cAddedRecord.ganttProperties.uniqueID;
                            totalRecords[i as number].parentUniqueID = cAddedRecord.ganttProperties.uniqueID;
                        }

                    }
                }
            }
            else {
                this.backUpAndPushNewlyAddedRecord(cAddedRecord, rowPosition, parentItem);
            }
        }
        else {
            this.backUpAndPushNewlyAddedRecord(cAddedRecord, rowPosition, parentItem);
        }
        // need to push in dataSource also.
        if (this.parent.taskFields.dependency) {
            const isUndoRedoAction: boolean = this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed'] ? true : false;
            if (cAddedRecord.ganttProperties.predecessorsName) {
                this.processPredecessors(cAddedRecord, isUndoRedoAction);
            } else if (!cAddedRecord.ganttProperties.predecessorsName && cAddedRecord.childRecords.length > 0 && isUndoRedoAction) {
                for (let i: number = 0; i < cAddedRecord.childRecords.length; i++) {
                    this.processPredecessors(cAddedRecord.childRecords[i as number], isUndoRedoAction);
                }
            }
        }
        if (cAddedRecord.parentItem && this.parent.getParentTask(cAddedRecord.parentItem).ganttProperties.isAutoSchedule) {
            this.parent.dataOperation.updateParentItems(cAddedRecord.parentItem);
        }
        this.parent.isOnEdit = false;
        return cAddedRecord;
    }

    protected addNewRecord(updateRecord: IGanttData, parentRecord: IGanttData): void {
        let cAddedRecord: IGanttData = null;
        cAddedRecord = extend({}, {}, updateRecord, true);
        this.parent.setRecordValue('uniqueID', this.parent.dataOperation['getGanttUid'](this.parent.element.id + '_data_'), cAddedRecord);
        this.parent.setRecordValue('uniqueID', cAddedRecord.uniqueID, cAddedRecord.ganttProperties, true);
        const uniqueId: string = cAddedRecord.uniqueID.replace(this.parent.element.id + '_data_', '');
        this.parent.setRecordValue('rowUniqueID', uniqueId, cAddedRecord);
        this.parent.setRecordValue('rowUniqueID', uniqueId, cAddedRecord.ganttProperties, true);
        this.parent.setRecordValue('level', 1, cAddedRecord);
        if (this.parent.taskFields.parentID) {
            this.parent.setRecordValue('parentId', parentRecord.ganttProperties.taskId, cAddedRecord.ganttProperties, true);
        }
        this.parent.setRecordValue('parentItem', this.parent.dataOperation.getCloneParent(parentRecord), cAddedRecord);
        const parentUniqId: string = this.getValueOrFallback(cAddedRecord.parentItem, 'uniqueID', null) as string;
        this.parent.setRecordValue('parentUniqueID', parentUniqId, cAddedRecord);
        updateRecord.ganttProperties.sharedTaskUniqueIds.push(uniqueId);
        cAddedRecord.ganttProperties.sharedTaskUniqueIds = updateRecord.ganttProperties.sharedTaskUniqueIds;
        this.addRecordAsChild(parentRecord, cAddedRecord);
    }

    /**
     * @param {ITaskAddedEventArgs} args .
     * @returns {void} .
     * @private
     */
    public endEditAction(args: ITaskbarEditedEventArgs): void {
        this.resetEditProperties();
        if (args.action === 'TaskbarEditing') {
            args.target = this.taskbarEditModule['editElement'];
            this.parent.trigger('taskbarEdited', args);
        } else if (args.action === 'CellEditing') {
            this.parent.trigger('endEdit', args);
        } else if (args.action === 'DialogEditing') {
            if (this.dialogModule.dialog && !this.dialogModule.dialogObj.isDestroyed) {
                this.dialogModule.dialogObj.hide();
            }
            this.dialogModule.dialogClose();
        }
    }

    /**
     * Method to revert cell edit action
     *
     * @param {object} args .
     * @returns {void} .
     * @private
     */
    // eslint-disable-next-line
    public revertCellEdit(args: object): void {
        this.parent.editModule.reUpdatePreviousRecords(false, true);
        this.resetEditProperties();
    }

    // eslint-disable-next-line
    protected saveFailed(args: ITaskbarEditedEventArgs): void {
        this.reUpdatePreviousRecords();
        if (this.parent.predecessorModule) {
            this.parent.predecessorModule.createConnectorLinesCollection(this.parent.flatData);
        }
        if (this.parent.ganttChartModule) {
            this.parent.ganttChartModule.reRenderConnectorLines();
        }
        this.parent.trigger('actionFailure', { error: args });
        this.parent.hideSpinner();
    }

    /**
     * Method to update task type column editor for task type
     *
     * @param {ColumnModel} column .
     * @returns {void} .
     */
    protected updateTaskTypeColumnEditor(column: ColumnModel): void {
        if (this.parent.editSettings.allowEditing && isNullOrUndefined(column.edit) && this.parent.editSettings.mode === 'Auto') {
            column.editType = 'dropdownedit';
            column.edit = this.getTaskTypeEditor();
            const ganttColumn: ColumnModel = this.parent.getColumnByField(column.field, this.parent.ganttColumns);
            ganttColumn.editType = 'dropdownedit';
            ganttColumn.edit = column.edit;
        }
    }

    protected dmFailure(e: { result: Object[] }, args: ITaskbarEditedEventArgs): void {// eslint-disable-line
        if (this.deletedTaskDetails.length) {
            const deleteRecords: IGanttData[] = this.deletedTaskDetails;
            for (let d: number = 0; d < deleteRecords.length; d++) {
                deleteRecords[d as number].isDelete = false;
            }
            this.deletedTaskDetails = [];
        }
        this.reUpdatePreviousRecords(true, true);
        if (this.parent.predecessorModule) {
            this.parent.predecessorModule.createConnectorLinesCollection(this.parent.flatData);
        }
        // Ensure connector lines are re-rendered to match the reverted taskbars
        if (this.parent.ganttChartModule) {
            this.parent.ganttChartModule.reRenderConnectorLines();
        }
        this.resetEditProperties();
        this.parent.trigger('actionFailure', { error: e });
    }
}
