import { isNullOrUndefined, getValue } from '@syncfusion/ej2-base';
import { IGanttData, IWorkingTimeRange, ITaskData, ITaskSegment, IParent } from '../interface';
import { TaskFieldsModel } from '../../models/models';
import { ColumnModel as GanttColumnModel } from '../../models/column';
import { TextBox } from '@syncfusion/ej2-inputs';
interface EJ2Instance extends HTMLElement {

    // eslint-disable-next-line
    ej2_instances: Object[];
}
import { ConstraintType } from '../enum';
import { CellEdit } from '../../actions/cell-edit';
import { CalendarContext } from '../calendar-context';
import { DateProcessorBaseline } from './date-processor-baseline';

/**
 * Constraint validation + duration calculation, merged into one cluster (not split further)
 * because call-graph analysis found real bidirectional coupling between the two. Extends
 * DateProcessorBaseline. Moved verbatim from `date-processor.ts`.
 */
export class DateProcessorSchedule extends DateProcessorBaseline {
    /**
     * FIX #7b: memo for calculateEndDateFromDuration. During load the same
     * (startDate, totalSeconds, flags, calendar) combinations are recomputed once per record,
     * each running an expensive day-by-day calendar walk. Keyed results stay valid because
     * the cache is cleared by reUpdateGanttData whenever calendar/working-time settings change.
     */
    /* @hidden */
    public endDateFromDurationCache: Map<string, Date> = new Map<string, Date>();
    /**
     * FIX #7b hardening: distinct task calendars must never share memo entries. CalendarContext
     * objects are assigned a stable numeric id on first sight so the cache key can discriminate
     * between them. WeakMap keeps the mapping collectable; a new context instance (built after the
     * calendar settings change and the context cache is cleared) automatically receives a fresh id,
     * so stale entries can never be hit.
     */
    private calendarContextIds: WeakMap<Object, number> = new WeakMap<Object, number>();
    private nextCalendarContextId: number = 1;
    private fromSegments: boolean = false;
    /**
     * @param {ITaskData} ganttProp .
     * @returns {boolean} .
     */
    private isValidateNonWorkDays(ganttProp: ITaskData): boolean {
        return (!isNullOrUndefined(ganttProp) && ganttProp.isAutoSchedule &&
            (
                (
                    !this.parent.includeWeekend ||
                    ganttProp.calendarContext.defaultHolidays.length > 0
                )
            )
        ) ||
            (
                isNullOrUndefined(ganttProp) &&
                (
                    !this.parent.includeWeekend ||
                    this.parent.defaultCalendarContext.defaultHolidays.length > 0
                )
            );
    }

    /**
     * Method to convert given date value as valid start date
     *
     * @param {Date} date .
     * @param {ITaskData} ganttProp - The Gantt properties related to the task.
     * @param {boolean} validateAsMilestone - Indicates whether the date should be validated as a milestone.
     * @param {boolean} isLoad - A flag indicating if the method is called during the loading process.
     * @param {boolean} isBaseline - Indicates whether the calculation is specific to baseline dates.
     * @param {boolean} ignoreAutoSchedule - Indicates whether to consider the autoschedule or not.
     * @returns {Date} .
     * @private
     */
    public checkStartDate(date: Date, ganttProp?: ITaskData, validateAsMilestone?: boolean, isLoad?: boolean,
                          isBaseline?: boolean, ignoreAutoSchedule?: boolean): Date {
        if (isNullOrUndefined(date)) {
            return null;
        }
        const currentDay: Date = new Date(date.getTime());
        if (ganttProp && !ganttProp.calendarContext) {
            ganttProp.calendarContext = this.parent.defaultCalendarContext;
        }
        const calendarContext: CalendarContext = ganttProp
            ? ganttProp.calendarContext
            : this.parent.defaultCalendarContext;
        let dayStartTime: number = this.parent['getCurrentDayStartTime'](currentDay, calendarContext);
        let dayEndTime: number = this.parent['getCurrentDayEndTime'](currentDay, calendarContext);
        let cloneStartDate: Date = new Date(date.getTime()); const hour: number = this.getSecondsInDecimal(cloneStartDate);
        validateAsMilestone = isNullOrUndefined(validateAsMilestone) ? !isNullOrUndefined(ganttProp) ?
            ganttProp.isMilestone : false : validateAsMilestone;
        if (hour < dayStartTime && (!validateAsMilestone || isLoad)) {
            this.setTime(dayStartTime, cloneStartDate);
        } else if (hour < dayStartTime && validateAsMilestone) {
            this.setTime(dayStartTime, cloneStartDate);
        } else if ((hour === dayEndTime && (!ganttProp || !validateAsMilestone)) || hour > dayEndTime) {
            cloneStartDate.setDate(cloneStartDate.getDate() + 1);
            dayStartTime = this.parent['getCurrentDayStartTime'](cloneStartDate, calendarContext);
            this.setTime(dayStartTime, cloneStartDate);
        } else if (hour > dayStartTime && hour < dayEndTime) {
            let workingRange: IWorkingTimeRange[] = this.parent['getWorkingRangeForContext'](cloneStartDate, calendarContext);
            if (!workingRange) {
                workingRange = this.parent.workingTimeRanges;
                if (this.parent.weekWorkingTime.length > 0) {
                    workingRange = this.parent['getWorkingRange'](cloneStartDate);
                }
            }
            for (let index: number = 0; index < workingRange.length; index++) {
                const value: IWorkingTimeRange = workingRange[index as number];
                if (hour >= value.to && (workingRange[index + 1] &&
                    hour < workingRange[index + 1].from)) {
                    // milestone can fall at end any interval time
                    if ((hour === value.to && (!ganttProp || !validateAsMilestone)) || hour !== value.to) {
                        this.setTime(workingRange[index + 1].from, cloneStartDate);
                    }
                    break;
                }
            }
        }
        let tStartDate: Date;
        if (this.parent.autoCalculateDateScheduling && !ignoreAutoSchedule && !(this.parent.isLoad &&
            this.parent.treeGrid.loadChildOnDemand && this.parent.taskFields.hasChildMapping)) {
            // A recurring holiday span without `count`/`until` can cover every
            // day indefinitely; skipping it day-by-day is bounded so a single
            // scheduling call always terminates (the walk stops after the
            // budget even when holiday coverage extends with it). Coverage is
            // ensured once for the input date (a user-driven far date expands
            // here); the walk itself reads materialized data only, so it can
            // never feed back into coverage growth.
            calendarContext.ensureRecurrenceCoverage(cloneStartDate);
            let holidaySkipBudget: number = 3650;
            do {
                tStartDate = new Date(cloneStartDate.getTime());
                // check holidays and weekends
                if (this.isValidateNonWorkDays(ganttProp)) {
                    dayStartTime = this.parent['getCurrentDayStartTime'](tStartDate, calendarContext);
                    if (ganttProp) {
                        if (!isBaseline) {
                            dayEndTime = this.parent['getCurrentDayEndTime'](ganttProp.endDate ? ganttProp.isAutoSchedule ? ganttProp.endDate : ganttProp.autoEndDate : tStartDate, calendarContext);
                        }
                        else {
                            dayEndTime = this.parent['getCurrentDayEndTime'](ganttProp.baselineEndDate ? ganttProp.baselineEndDate : tStartDate, calendarContext);
                        }
                    }
                    let startTime: number = (!validateAsMilestone || isLoad) ? dayStartTime : dayEndTime;
                    if (!this.parent.includeWeekend && !isBaseline) {
                        const tempDate: Date = new Date(cloneStartDate.getTime());
                        cloneStartDate = this.getNextWorkingDay(cloneStartDate, calendarContext);
                        startTime = this.parent['getCurrentDayStartTime'](cloneStartDate, calendarContext);
                        if (tempDate.getTime() !== cloneStartDate.getTime() && !validateAsMilestone) {
                            this.setTime(startTime, cloneStartDate);
                        }
                    }
                    if (!isBaseline) {
                        // Skip holiday days one day at a time, answering each
                        // day's holiday membership from the sorted list by
                        // binary search (a linear scan over every registered
                        // holiday made long recurring spans quadratic here).
                        // The walk reads only already-materialized coverage:
                        // a start date whose remaining days are all inside an
                        // unbounded recurring holiday has no working day to
                        // find, so the walk stops at the coverage edge rather
                        // than expanding a band per step. The landing day's
                        // start time is resolved once, after the walk.
                        let moved: boolean = false;
                        while (holidaySkipBudget > 0 &&
                            this.isDateInHolidayList(cloneStartDate, calendarContext)) {
                            cloneStartDate.setDate(cloneStartDate.getDate() + 1);
                            holidaySkipBudget--;
                            moved = true;
                        }
                        if (moved) {
                            startTime = this.parent['getCurrentDayStartTime'](cloneStartDate, calendarContext);
                            this.setTime(startTime, cloneStartDate);
                        }
                    }
                }
            } while (tStartDate.getTime() !== cloneStartDate.getTime() && holidaySkipBudget > 0);
            return new Date(cloneStartDate.getTime());
        } else {
            return new Date(cloneStartDate.getTime());
        }
    }

    private getAdjustedStartDate(constraintDate: Date, ganttProp: ITaskData): Date {
        const adjustedDate: Date = new Date(constraintDate);
        adjustedDate.setDate(adjustedDate.getDate() + 1);
        const checkedEnd: Date = this.parent.dateValidationModule.checkEndDate(adjustedDate);
        return this.parent.dateValidationModule.getStartDate(
            checkedEnd,
            ganttProp.duration,
            ganttProp.durationUnit,
            ganttProp
        );
    }

    public getDateByConstraint(ganttData: ITaskData , date: Date, validPredecessor?: boolean): Date {
        const ganttProp: any = ganttData['ganttProperties'] ? ganttData['ganttProperties'] : ganttData;
        let constraintDate: Date = new Date(ganttProp.constraintDate);
        const isLoad: boolean = this.parent.isLoad;
        const calendarContext: CalendarContext = ganttProp.calendarContext;
        if (isNullOrUndefined(validPredecessor)) {
            validPredecessor = true;
        }
        if (validPredecessor && (!constraintDate || !date)) {
            return null;
        }
        if (this.parent.editModule && this.parent.editModule.dialogModule && this.parent.editModule.dialogModule['dialogConstraintDate']) {
            constraintDate = new Date(this.parent.editModule.dialogModule['dialogConstraintDate']);
        } else {
            constraintDate = this.parent['assignTimeToDate'](constraintDate, this.parent['getCurrentDayStartTime'](constraintDate, calendarContext));
        }
        switch (ganttProp.constraintType) {
        case ConstraintType.AsSoonAsPossible:
            if (isLoad) {
                return date;
            } else {
                ganttProp.constraintDate = null;
                let parentRecord: IParent | null = null;
                const record: IGanttData = this.parent.getRecordByID(ganttProp.taskId);
                if (record && record.parentItem) {
                    parentRecord = record.parentItem;
                }
                if (ganttProp.predecessor && ganttProp.predecessor.length > 0) {
                    return this.parent['assignTimeToDate'](date, this.parent['getCurrentDayStartTime'](date, calendarContext));
                }
                return this.updateSoonAsPossibleParent(parentRecord);
            }
        case ConstraintType.AsLateAsPossible:
            if (isLoad) {
                return date;
            } else {
                const parentRecord: IGanttData = this.parent.getRecordByID(ganttProp.taskId);
                if (parentRecord && parentRecord.parentItem) {
                    const checkedEnd: Date = this.parent.dateValidationModule.checkEndDate(
                        this.parent.getRecordByID(parentRecord.parentItem.taskId).ganttProperties.endDate
                    );
                    const start: Date = this.parent.dateValidationModule.getStartDate(
                        checkedEnd,
                        ganttProp.duration,
                        ganttProp.durationUnit,
                        ganttProp
                    );
                    return start;
                } else {
                    const checkedEnd: Date = this.parent.dateValidationModule.checkEndDate(new Date(this.parent.projectEndDate));
                    const start: Date = this.parent.dateValidationModule.getStartDate(
                        checkedEnd,
                        ganttProp.duration,
                        ganttProp.durationUnit,
                        ganttProp
                    );
                    return start;
                }
            }
        case ConstraintType.MustStartOn: {
            const isViolation: boolean = constraintDate.getTime() !== ganttProp.startDate.getTime();
            let constraintValue: number;
            if (this.parent.editModule && this.parent.editModule.dialogModule) {
                constraintValue = this.parent.editModule.dialogModule['dialogConstraintValue'];
            }
            const isConstraintTypeRestricted: boolean =
                isNullOrUndefined(constraintValue) || constraintValue === 2 || constraintValue === 3;
            if (isViolation && !isLoad && isConstraintTypeRestricted) {
                this.parent.constraintViolationType = 'MustStartOn';
            }
            constraintValue = null;
            if (isLoad) {
                return this.parent.dateValidationModule.checkStartDate(new Date(constraintDate));
            } else {
                return this.parent['assignTimeToDate'](date, this.parent['getCurrentDayStartTime'](date, calendarContext));
            }
        }
        case ConstraintType.MustFinishOn: {
            const isViolation: boolean = constraintDate.getTime() !== ganttProp.endDate.getTime();
            if (isViolation && !isLoad) {
                this.parent.constraintViolationType = 'MustFinishOn';
            }
            return this.getAdjustedStartDate(constraintDate, ganttProp);
        }
        case ConstraintType.StartNoEarlierThan: {
            if (constraintDate.getTime() < date.getTime() || !isLoad) {
                return this.parent['assignTimeToDate'](date, this.parent['getCurrentDayStartTime'](date, calendarContext));
            }
            return this.parent.dateValidationModule.checkStartDate(new Date(constraintDate));
        }
        case ConstraintType.StartNoLaterThan: {
            const isViolation: boolean = constraintDate.getTime() < date.getTime();
            if (isViolation && !isLoad) {
                this.parent.constraintViolationType = 'StartNoLaterThan';
            }
            if (!isLoad) {
                const cellEditModule: CellEdit = this.parent.editModule && this.parent.editModule.cellEditModule;
                const constraintField: string = this.parent.taskFields && this.parent.taskFields.constraintDate;
                if (
                    cellEditModule &&
                    cellEditModule.isCellEdit &&
                    cellEditModule.editedColumn &&
                    isViolation &&
                    cellEditModule.editedColumn.field === constraintField
                ) {
                    return constraintDate;
                }
                if (this.parent.editModule && this.parent.editModule.dialogModule && isViolation && this.parent.editModule.dialogModule['dialogConstraintDate']) {
                    return constraintDate;
                }
                return this.parent['assignTimeToDate'](date, this.parent['getCurrentDayStartTime'](date, calendarContext));
            }
            if (isLoad && isViolation) {
                return this.parent.dateValidationModule.checkStartDate(new Date(constraintDate));
            } else {
                return date;
            }
        }
        case ConstraintType.FinishNoEarlierThan: {
            const endDate: Date = this.getEndDate(date, ganttProp.duration, ganttProp.durationUnit, ganttProp, false, false);
            if (endDate.getTime() < constraintDate.getTime()) {
                return this.getAdjustedStartDate(constraintDate, ganttProp);
            } else {
                return date;
            }
        }
        case ConstraintType.FinishNoLaterThan: {
            const endDate: Date = this.getEndDate(date, ganttProp.duration, ganttProp.durationUnit, ganttProp, false, false);
            const isViolation: boolean = constraintDate.getTime() < endDate.getTime();
            if (isViolation && !isLoad) {
                this.parent.constraintViolationType = 'FinishNoLaterThan';
            }
            if (!isLoad) {
                if (isViolation) {
                    return this.getAdjustedStartDate(constraintDate, ganttProp);
                }
                return this.parent['assignTimeToDate'](date, this.parent['getCurrentDayEndTime'](date, calendarContext));
            }
            if (isViolation) {
                return this.getAdjustedStartDate(constraintDate, ganttProp);
            } else {
                return date;
            }
        }
        default:
            return date;
        }
    }

    private updateSoonAsPossibleParent(parentItem: IParent | null): Date {
        if (parentItem) {
            return this.parent.getRecordByID(parentItem.taskId).ganttProperties.startDate;
        } else {
            return this.parent.dateValidationModule.checkStartDate(new Date(this.parent.projectStartDate));
        }
    }

    /**
     * To update given date value to valid end date
     *
     * @param {Date} date .
     * @param {ITaskData} ganttProp .
     * @param {boolean} validateAsMilestone .
     * @param {boolean} isBaseline - Indicates whether the calculation is specific to baseline dates.
     * @param {boolean} ignoreAutoSchedule - Indicates whether to consider the autoschedule or not.
     * @returns {Date} .
     * @private
     */
    public checkEndDate(date: Date, ganttProp?: ITaskData, validateAsMilestone?: boolean,
                        isBaseline? : boolean, ignoreAutoSchedule?: boolean): Date {
        if (isNullOrUndefined(date)) {
            return null;
        }
        let dayStartTime: number;
        let dayEndTime: number;
        if (ganttProp && !ganttProp.calendarContext) {
            ganttProp.calendarContext = this.parent.defaultCalendarContext;
        }
        const calendarContext: CalendarContext = ganttProp
            ? ganttProp.calendarContext
            : this.parent.defaultCalendarContext;
        const currentDay: Date = new Date(date.getTime());
        const exception: {
            hasException: boolean;
            data: any;
        } = calendarContext.getExceptionForDate(currentDay);
        if (exception.hasException) {
            // Use exception start/end times if defined
            if (exception.data.startTime != null && exception.data.endTime != null) {
                dayStartTime = exception.data.startTime;
                dayEndTime = exception.data.endTime;
            }
        } else if (calendarContext.hasEffectiveWeeklySchedule()) {
            dayStartTime = calendarContext.getDayStartTime(currentDay);
            dayEndTime = calendarContext.getDayEndTime(currentDay);
        } else if (this.parent.weekWorkingTime.length > 0) {
            let currentDay: Date = new Date(date.getTime());
            if (
                (
                    (!this.parent.includeWeekend) &&
                    ganttProp &&
                    ganttProp.isAutoSchedule
                ) ||
                (
                    this.parent.editModule &&
                    this.parent.editModule.taskbarEditModule &&
                    this.parent.editModule.taskbarEditModule.taskBarEditRecord &&
                    !this.parent.editModule.taskbarEditModule.taskBarEditRecord.ganttProperties.isAutoSchedule
                )
            ) {
                currentDay = this.getNextWorkingDay(currentDay, calendarContext);
            }
            dayStartTime = this.parent['getStartTime'](currentDay);
            dayEndTime = this.parent['getEndTime'](currentDay);
        }
        else {
            dayStartTime = this.parent.defaultStartTime;
            dayEndTime = this.parent.defaultEndTime;
        }
        let cloneEndDate: Date = new Date(date.getTime());
        const hour: number = this.getSecondsInDecimal(cloneEndDate);
        if (hour > dayEndTime) {
            this.setTime(dayEndTime, cloneEndDate);
        } else if (hour <= dayStartTime && dayEndTime !== 86400 && !validateAsMilestone) {
            const taskfields: TaskFieldsModel = this.parent.taskFields;
            if (this.parent.editModule && this.parent.editModule['editedRecord'] && (!this.parent.editModule['editedRecord'][taskfields.startDate] && this.parent.editModule['editedRecord'][taskfields.endDate])) {
                cloneEndDate.setDate(cloneEndDate.getDate());
            }
            else {
                cloneEndDate.setDate(cloneEndDate.getDate() - 1);
            }
            dayEndTime = this.parent['getCurrentDayEndTime'](cloneEndDate, calendarContext);
            this.setTime(dayEndTime, cloneEndDate);
        } else if (hour > dayStartTime && hour < dayEndTime) {
            let workingTimeRanges: IWorkingTimeRange[] = this.parent['getWorkingRangeForContext'](currentDay, calendarContext);
            if (!workingTimeRanges) {
                workingTimeRanges = this.parent.workingTimeRanges;
            }
            for (let index: number = 0; index < workingTimeRanges.length; index++) {
                const value: IWorkingTimeRange = workingTimeRanges[index as number];
                if (hour > value.to && (workingTimeRanges[index + 1] &&
                    hour <= workingTimeRanges[index + 1].from)) {
                    this.setTime(workingTimeRanges[index as number].to, cloneEndDate);
                    break;
                }
            }
        }
        let tempCheckDate: Date;
        if (this.parent.autoCalculateDateScheduling && !ignoreAutoSchedule &&
            !(this.parent.isLoad && this.parent.treeGrid.loadChildOnDemand &&
            this.parent.taskFields.hasChildMapping)) {
            // Same bounded walk as the start-date path: an unbounded recurring
            // holiday span can cover every day indefinitely. Coverage is
            // ensured once for the input date; the walk reads materialized
            // data only.
            calendarContext.ensureRecurrenceCoverage(cloneEndDate);
            let holidaySkipBudget: number = 3650;
            do {
                tempCheckDate = new Date(cloneEndDate.getTime());
                if (this.isValidateNonWorkDays(ganttProp) && !isBaseline) {
                    if (!this.parent.includeWeekend) {
                        const tempDate: Date = new Date(cloneEndDate.getTime());
                        cloneEndDate = this.getPreviousWorkingDay(cloneEndDate, calendarContext);
                        dayEndTime = this.parent['getCurrentDayEndTime'](cloneEndDate, calendarContext);
                        if (tempDate.getTime() !== cloneEndDate.getTime()) {
                            this.setTime(dayEndTime, cloneEndDate);
                        }
                    }
                    // Walk back over holiday days one day at a time, answering
                    // each day's membership from the sorted list by binary
                    // search (a linear scan over every registered holiday made
                    // long recurring spans quadratic here). The -2ms probe of
                    // the original scan is preserved for an end time at
                    // 23:59:59.998.. of a holiday day. As on the start-date
                    // path, the walk reads only materialized coverage; the
                    // landing day's end time is resolved once, after the walk.
                    let endMoved: boolean = false;
                    while (holidaySkipBudget > 0) {
                        const tempHoliday: Date = new Date(cloneEndDate.getTime());
                        tempHoliday.setMinutes(cloneEndDate.getMilliseconds() - 2);
                        const onHoliday: boolean = this.isDateInHolidayList(cloneEndDate, calendarContext) ||
                            this.isDateInHolidayList(tempHoliday, calendarContext);
                        if (!onHoliday) {
                            break;
                        }
                        cloneEndDate.setDate(cloneEndDate.getDate() - 1);
                        holidaySkipBudget--;
                        endMoved = true;
                    }
                    if (endMoved) {
                        dayEndTime = this.parent['getCurrentDayEndTime'](cloneEndDate, calendarContext);
                        this.setTime(dayEndTime, cloneEndDate);
                    }
                }
            } while (tempCheckDate.getTime() !== cloneEndDate.getTime() && holidaySkipBudget > 0);
            return new Date(cloneEndDate.getTime());
        } else {
            if (!isNullOrUndefined(cloneEndDate) && this.parent.defaultEndTime !== 86400) {
                dayEndTime = this.parent['getCurrentDayEndTime'](date, calendarContext);
                this.setTime(dayEndTime, cloneEndDate);
            }
            return new Date(cloneEndDate.getTime());
        }
    }

    /**
     * To calculate start date value from duration and end date
     *
     * @param {IGanttData} ganttData - Defines the gantt data.
     * @param {boolean} isBaseline - Indicates whether the calculation is specific to baseline dates.
     * @returns {void} .
     * @private
     */
    public calculateStartDate(ganttData: IGanttData, isBaseline?: boolean): void {
        const ganttProp: ITaskData = ganttData.ganttProperties;
        let tempStartDate: Date = null;
        if (isBaseline) {
            if (!isNullOrUndefined(ganttProp.baselineEndDate) && !isNullOrUndefined(ganttProp.baselineDuration)) {
                tempStartDate = this.getStartDate(ganttProp.baselineEndDate, ganttProp.baselineDuration,
                                                  ganttProp.durationUnit, ganttProp, undefined, true);
            }
            this.parent.setRecordValue('baselineStartDate', tempStartDate, ganttProp, true);
            if (this.parent.taskFields.baselineStartDate) {
                this.parent.dataOperation.updateMappingData(ganttData, 'baselineStartDate');
            }
        }
        else {
            if (!isNullOrUndefined(ganttProp.endDate) && !isNullOrUndefined(ganttProp.duration)) {
                tempStartDate = this.getStartDate(ganttProp.endDate, ganttProp.duration, ganttProp.durationUnit, ganttProp);
            }
            this.parent.setRecordValue('startDate', tempStartDate, ganttProp, true);
            if (this.parent.taskFields.startDate) {
                this.parent.dataOperation.updateMappingData(ganttData, 'startDate');
            }
        }
    }

    /**
     * Gets task field mappings based on baseline context.
     *
     * @param {boolean} isBaseline - Flag indicating if baseline fields should be used.
     * @param {number|string} baselineIndex - Defines baseline index.
     * @returns {{ startdateField: string, enddateField: string, durationField: string }} - Object containing field names for start date, end date, and duration.
     */
    public getFieldMappings(isBaseline?: boolean, baselineIndex?: number | string):
    { startdateField: string; enddateField: string; durationField: string } {
        const index: string = (isBaseline && !isNullOrUndefined(baselineIndex) &&
            baselineIndex >= 1 && baselineIndex <= 5) ? baselineIndex.toString() : '';
        return {
            startdateField: isBaseline ? 'baselineStartDate' + index : 'startDate',
            enddateField: isBaseline ? 'baselineEndDate' + index : 'endDate',
            durationField: isBaseline ? 'baselineDuration' + index : 'duration'
        };
    }

    /* eslint-disable */
    public calculateEndDate(ganttData: IGanttData , isBaseline? : boolean, baselineIndex?: number | string): void {
        const ganttProp: ITaskData = ganttData.ganttProperties;
        let tempEndDate: Date = null;
        let dayStartTime: number;
        let dayEndTime: number;
        const { startdateField, enddateField, durationField } = this.getFieldMappings(isBaseline, baselineIndex);
        const calendarContext: CalendarContext = ganttProp.calendarContext;
        if (!isNullOrUndefined(ganttProp[startdateField])) {
            if (!isNullOrUndefined(ganttProp[enddateField]) && isNullOrUndefined(ganttProp[durationField])) {
                if (this.compareDates(ganttProp[startdateField], ganttProp[enddateField]) === 1) {
                    this.parent.setRecordValue(startdateField, new Date(ganttProp[enddateField].getTime()), ganttProp, true);
                    dayStartTime = this.parent['getCurrentDayStartTime'](ganttProp.isAutoSchedule && !isBaseline ? ganttProp.autoStartDate : ganttProp[startdateField], calendarContext);
                    dayEndTime = this.parent['getCurrentDayEndTime'](ganttProp.isAutoSchedule && !isBaseline ? ganttProp.autoEndDate : ganttProp[enddateField], calendarContext);
                    this.setTime(dayStartTime, ganttProp[startdateField]);
                }
                this.calculateDuration(ganttData, isBaseline, baselineIndex);
            }
            if (!isNullOrUndefined(ganttProp[durationField])) {
                const duration: number = !isBaseline && !isNullOrUndefined(ganttProp.segments) && ganttProp.segments.length > 1 ?
                    this.totalDuration(ganttProp.segments) : ganttProp[durationField];
                tempEndDate = this.getEndDate(ganttProp[startdateField], duration, ganttProp.durationUnit, ganttProp, false, isBaseline, ganttData);
            }
            this.parent.setRecordValue(enddateField, tempEndDate, ganttProp, true);
        } else {
            tempEndDate = ganttData[this.parent.taskFields[enddateField]];
            if (!isNullOrUndefined(tempEndDate)) {
                dayEndTime = this.parent['getCurrentDayEndTime'](tempEndDate, calendarContext);
                this.setTime(dayEndTime, tempEndDate);
            }
            this.parent.setRecordValue(enddateField, tempEndDate, ganttProp, true);
        }
        if (this.parent.taskFields[enddateField]) {
            this.parent.dataOperation.updateMappingData(ganttData, enddateField);
        }
    }

    /* eslint-enable */
    public totalDuration(segments: ITaskSegment[]): number {
        let duration: number = 0;
        let unit: string;
        if (!isNullOrUndefined(this.parent.timelineSettings.bottomTier)) {
            unit = this.parent.timelineSettings.bottomTier.unit;
        }
        for (let i: number = 0; i < segments.length; i++) {
            let segmentOffset: number = segments[i as number].offsetDuration;
            if (unit === 'Hour') {
                segmentOffset = segmentOffset / 24;
            }
            else if (unit === 'Minutes') {
                segmentOffset = segmentOffset / (24 * 60);
            }
            duration += segments[i as number].duration + segmentOffset;
        }
        duration = Math.ceil(duration);
        return duration;
    }

    /**
     * To calculate duration from start date and end date
     *
     * @param {IGanttData} ganttData - Defines the gantt data.
     * @param {boolean} isBaseline - Indicates whether the calculation is specific to baseline dates.
     * @param {number|string} baselineIndex - Defines baseline index.
     * @returns {void} .
     */
    public calculateDuration(ganttData: IGanttData, isBaseline?: boolean, baselineIndex?: number | string): void {
        const ganttProperties: ITaskData = ganttData.ganttProperties;
        const calendarContext: CalendarContext = ganttProperties.calendarContext;
        let tDuration: number;
        const { startdateField, enddateField, durationField } = this.getFieldMappings(isBaseline, baselineIndex);
        if (!isBaseline && !isNullOrUndefined(ganttProperties.segments) && ganttProperties.segments.length > 0 &&
            !isNullOrUndefined(this.parent.editModule) &&
            !isNullOrUndefined(this.parent.editModule.taskbarEditModule)) {
            tDuration = this.parent.editModule.taskbarEditModule.sumOfDuration(ganttProperties.segments);
        } else {
            if (!isBaseline && (!isNullOrUndefined(this.parent.taskFields.milestone)) && (!isNullOrUndefined(ganttProperties.startDate))
            && !isNullOrUndefined(ganttProperties.endDate) &&
                (ganttProperties.startDate).getTime() === (ganttProperties.endDate).getTime()
                && (ganttData.taskData[this.parent.taskFields.milestone] === false)) {
                tDuration = 1;
            } else {
                const startDate: Date = isBaseline ? ganttProperties[startdateField as string] : ganttProperties.startDate;
                const endDate: Date = isBaseline ? ganttProperties[enddateField as string] : ganttProperties.endDate;
                const durationUnit: string = ganttProperties.durationUnit;
                const isAutoSchedule: boolean = isBaseline ? false : ganttProperties.isAutoSchedule;
                const isMilestone: boolean = isBaseline ? false : ganttProperties.isMilestone;
                tDuration = this.getDuration(startDate, endDate, durationUnit, isAutoSchedule, isMilestone, undefined, calendarContext);
                // Add child calendar credit: working days contributed by child task calendar
                // exceptions only, when the parent's own calendar treats them as non-working days.
                if (!isBaseline && isAutoSchedule && !isMilestone && ganttData.hasChildRecords &&
                    (isNullOrUndefined(ganttProperties.segments) || ganttProperties.segments.length === 0)) {
                    const childDuration: number | null = this.getChildCalendarCredit(ganttData, startDate, endDate, durationUnit);
                    tDuration = !isNullOrUndefined(childDuration) ? tDuration + childDuration : tDuration;
                }
            }
        }
        const duration: string = durationField;
        this.parent.setRecordValue(duration, tDuration, ganttProperties, true);
        const col: GanttColumnModel = isBaseline ? this.parent.columnByField[this.parent.columnMapping[durationField as string]] :
            this.parent.columnByField[this.parent.columnMapping.duration];
        if (!isNullOrUndefined(this.parent.editModule) && !isNullOrUndefined(this.parent.editModule.cellEditModule) &&
            !this.parent.editModule.cellEditModule.isCellEdit && !isNullOrUndefined(col)) {
            if (!isNullOrUndefined(col.edit) && !isNullOrUndefined(col.edit.read)) {
                const dialog: HTMLElement = this.parent.editModule.dialogModule.dialog;
                if (!isNullOrUndefined(dialog)) {
                    const textBoxElement: Element = isBaseline ? dialog.querySelector('#' + this.parent.element.id + 'BaselineDuration') :
                        dialog.querySelector('#' + this.parent.element.id + 'Duration');
                    if (!isNullOrUndefined(textBoxElement)) {
                        const textBox: TextBox = <TextBox>(<EJ2Instance>textBoxElement).ej2_instances[0];
                        if (!isNullOrUndefined(textBox) && textBox.value !== tDuration.toString()) {
                            textBox.value = tDuration.toString();
                            textBox.dataBind();
                        }
                    }
                }
            }
            if (this.parent.taskFields.duration || this.parent.taskFields.baselineDuration) {
                this.parent.dataOperation.updateMappingData(ganttData, duration);
                if (this.parent.taskFields.durationUnit) {
                    this.parent.dataOperation.updateMappingData(ganttData, 'durationUnit');
                }
            }
        }
    }

    /**
     * Calculate parent duration credit for working days contributed only through child task calendar exceptions when the parent calendar treats them as non-working days.
     *
     * @param {IGanttData} ganttData - The parent record.
     * @param {Date} startDate - The parent start date.
     * @param {Date} endDate - The parent end date.
     * @param {string} durationUnit - The duration unit of the parent task.
     * @returns {number} - The credit in the parent duration unit; 0 when no credit applies.
     */
    private getChildCalendarCredit(ganttData: IGanttData, startDate: Date, endDate: Date, durationUnit: string): number {
        if (isNullOrUndefined(startDate) || isNullOrUndefined(endDate)) {
            return null;
        }
        const parentContext: CalendarContext = ganttData.ganttProperties.calendarContext;
        if (isNullOrUndefined(parentContext)) {
            return 0;
        }
        const contexts: CalendarContext[] = this.collectChildCalendarContexts(ganttData, []);
        let hasDistinctContext: boolean = false;
        for (let i: number = 0; i < contexts.length; i++) {
            if (contexts[i as number] !== parentContext) {
                hasDistinctContext = true;
                break;
            }
        }
        if (!hasDistinctContext) {
            return 0;
        }
        const considerWeekend: boolean = this.parent.includeWeekend;
        const current: Date = new Date(startDate.getTime());
        current.setHours(0, 0, 0, 0);
        const endDay: Date = new Date(endDate.getTime());
        endDay.setHours(0, 0, 0, 0);
        const endSeconds: number = this.getSecondsInDecimal(endDate);
        let credit: number = 0;
        while (current.getTime() <= endDay.getTime()) {
            const isDayIncluded: boolean = current.getTime() < endDay.getTime() || endSeconds > 0;
            if (isDayIncluded) {
                const isParentNonWorkingDay: boolean = this.isOnHolidayOrWeekEnd(current, considerWeekend, parentContext);
                if (isParentNonWorkingDay) {
                    for (let i: number = 0; i < contexts.length; i++) {
                        if (contexts[i as number] !== parentContext &&
                            !this.isOnHolidayOrWeekEnd(current, considerWeekend, contexts[i as number])) {
                            credit++;
                            break;
                        }
                    }
                }
            }
            current.setDate(current.getDate() + 1);
        }
        if (credit === 0) {
            return 0;
        }
        return this.calculateDurationValue(durationUnit, credit, this.parent.secondsPerDay);
    }

    /**
     *
     * @param {Date} startDate .
     * @param {Date} endDate .
     * @param {string} durationUnit .
     * @param {boolean} isAutoSchedule .
     * @param {boolean} isMilestone .
     * @param {boolean} isCheckTimeZone .
     * @param {CalendarContext} calendarContext .
     * @param {boolean} calculateSeconds .
     * @returns {number} .
     * @private
     */
    public getDuration(
        startDate: Date, endDate: Date, durationUnit: string, isAutoSchedule: boolean,
        isMilestone: boolean, isCheckTimeZone: boolean = true, calendarContext: CalendarContext, calculateSeconds?: boolean): number {
        if (!startDate || !endDate) {
            return null;
        }
        let durationValue: number = 0;
        const isSameDay: boolean = this.parent.getFormatedDate(startDate) === this.parent.getFormatedDate(endDate);
        let totSeconds: number;
        if (this.parent.weekWorkingTime.length > 0 || (calendarContext && calendarContext.hasEffectiveWeeklySchedule())) {
            const tempStartDate: Date = new Date(startDate);
            totSeconds = this.nonWorkingSeconds(startDate, endDate, isAutoSchedule, undefined, calendarContext, true);
            let totalDurationInDays: number = 0;
            while (tempStartDate <= endDate) {
                const currentDateString: string = this.parent.getFormatedDate(tempStartDate);
                const dayWorkingSeconds: number = this.parent['getSecondsPerDayForContext'](tempStartDate, calendarContext);
                const currentStartDate: Date = new Date(tempStartDate);
                const currentEndDate: Date = new Date(tempStartDate);
                currentStartDate.setHours(0, 0, 0, 0);
                currentEndDate.setHours(0, 0, 0, 0);
                currentStartDate.setSeconds(this.parent['getCurrentDayStartTime'](tempStartDate, calendarContext));
                currentEndDate.setSeconds(this.parent['getCurrentDayEndTime'](tempStartDate, calendarContext));
                if (currentDateString === this.parent.getFormatedDate(startDate)) {
                    currentStartDate.setTime(startDate.getTime());
                }
                if (currentDateString === this.parent.getFormatedDate(endDate)) {
                    currentEndDate.setTime(endDate.getTime());
                }
                const timeDiffSeconds: number = this.getTimeDifference(currentStartDate, currentEndDate, isCheckTimeZone) / 1000;
                const nonWorkSeconds: number = this.getNonworkingTime(
                    currentStartDate, currentEndDate, isAutoSchedule, calendarContext
                );
                if (dayWorkingSeconds > 0) {
                    totalDurationInDays += Math.max(0, timeDiffSeconds - nonWorkSeconds) / dayWorkingSeconds;
                }
                tempStartDate.setDate(tempStartDate.getDate() + 1);
            }
            if (!(isMilestone && isSameDay)) {
                durationValue = this.calculateDurationValue(durationUnit, totalDurationInDays, totSeconds);
            }
        } else {
            if (calculateSeconds) {
                const exception: {
                    hasException: boolean;
                    data: any;
                } = calendarContext.getExceptionForDate(startDate);
                if (exception.hasException) {
                    totSeconds = exception.data.secondsPerDay;
                } else {
                    totSeconds = this.parent.defaultSecondsPerDay;
                }
            } else {
                totSeconds = this.parent.secondsPerDay;
            }
            const timeDiff: number = this.getTimeDifference(startDate, endDate, isCheckTimeZone) / 1000;
            const nonWorkHours: number = this.getNonworkingTime(startDate, endDate, isAutoSchedule, calendarContext);
            const durationHours: number = timeDiff - nonWorkHours;
            if (!(isSameDay && isMilestone)) {
                durationValue = this.calculateDurationValue(durationUnit, durationHours / totSeconds, totSeconds);
            }
        }
        return parseFloat(durationValue.toString());
    }

    private calculateDurationValue(durationUnit: string, duration: number, totSeconds: number): number {
        if (!durationUnit || durationUnit === 'day') {
            return duration;
        } else if (durationUnit === 'minute') {
            return duration * (totSeconds / 60);
        } else if (durationUnit === 'week') {
            return duration / this.parent.daysPerWeek;
        } else if (durationUnit === 'month') {
            return duration / this.parent.daysPerMonth;
        } else {
            return duration * (totSeconds / 3600);
        }
    }

    /**
     *
     * @param {number} duration .
     * @param {string} durationUnit .
     * @param {Date} date .
     * @param {CalendarContext} calendarContext .
     *  @returns {number} .
     */
    private getDurationAsSeconds(duration: number, durationUnit: string, date: Date, calendarContext?: CalendarContext): number {
        let value: number = 0;
        let totSeconds: number;
        // Effective TaskCalendar rules precede Gantt-level weekWorkingTime.
        if (calendarContext && calendarContext.hasEffectiveWeeklySchedule()) {
            totSeconds = this.parent['getSecondsPerDayForContext'](date, calendarContext);
        }
        else if (this.parent.weekWorkingTime.length > 0) {
            totSeconds = this.parent['getSecondsPerDay'](date);
        }
        else {
            totSeconds = this.parent.secondsPerDay;
        }
        if (!durationUnit || durationUnit.toLocaleLowerCase() === 'day') {
            value = totSeconds * duration;
        } else if (durationUnit.toLocaleLowerCase() === 'hour') {
            value = duration * 3600;
        } else if (durationUnit.toLocaleLowerCase() === 'week') {
            value = duration * this.parent.daysPerWeek * totSeconds;
        } else if (durationUnit.toLocaleLowerCase() === 'month') {
            value = duration * this.parent.daysPerMonth * totSeconds;
        } else {
            value = duration * 60;
        }
        return value;
    }

    /**
     * To get date from start date and duration
     *
     * @param {Date} startDate .
     * @param {number} duration .
     * @param {string} durationUnit .
     * @param {ITaskData} ganttProp .
     * @param {boolean} validateAsMilestone .
     * @param {boolean} isBaseline - Indicates whether the calculation is specific to baseline dates.
     * @param {IGanttData} ganttData .
     * @returns {Date} .
     * @private
     */
    public getEndDate(
        startDate: Date, duration: number, durationUnit: string, ganttProp: ITaskData, validateAsMilestone: boolean,
        isBaseline?: boolean, ganttData?: IGanttData): Date {
        const sDate: Date = new Date(startDate.getTime());
        let secondDuration: number;
        if (!ganttProp.calendarContext) {
            ganttProp.calendarContext = this.parent.defaultCalendarContext;
        }
        if (
            this.parent.weekWorkingTime.length > 0 &&
            (!durationUnit || durationUnit.toLocaleLowerCase() === 'day')
        ) {
            secondDuration = this.calculateSecondDuration(duration, sDate, secondDuration, startDate, true, ganttProp.calendarContext);
        } else {
            secondDuration = this.getDurationAsSeconds(duration, durationUnit, startDate, ganttProp.calendarContext);
        }
        // Calculate actual end date considering working time
        const endDate: Date = this.calculateEndDateFromDuration(startDate, secondDuration, ganttProp,
                                                                validateAsMilestone, ganttProp.calendarContext, isBaseline, false);
        // Handle auto-validated tasks for dataSource have startdate and duration, no enddate value mapping case:
        if (this.parent.autoCalculateDateScheduling && this.parent.isLoad && !isNullOrUndefined(ganttData) &&
        isNullOrUndefined(ganttData[this.parent.taskFields.endDate])
        && !isNullOrUndefined(ganttData[this.parent.taskFields.startDate])
        && !ganttData.hasChildRecords) {
            const userStartDate: Date = this.getDateFromFormat(ganttData[this.parent.taskFields.startDate]);
            this.parent.dataOperation['resolveAndApplyWorkingTimes'](userStartDate);
            const formattedStartDate: Date = this.checkStartDate(userStartDate, ganttProp, validateAsMilestone,
                                                                 this.parent.isLoad, false, true);
            const naiveSeconds: number = this.getDurationAsSeconds(duration, durationUnit, userStartDate);
            const naiveEndDate: Date = this.calculateEndDateFromDuration(formattedStartDate, naiveSeconds, ganttProp,
                                                                         validateAsMilestone, ganttProp.calendarContext, false,
                                                                         ganttProp.isAutoSchedule);
            // Compare the dates: if calculated end date is greater than naive end date, push to collection
            if (endDate.getTime() !== naiveEndDate.getTime() || userStartDate.getTime() !== formattedStartDate.getTime()) {
                this.parent.dataOperation['validatedGanttData'].set(ganttData.ganttProperties.taskId, ganttData);
            }
        }
        return endDate;
    }

    private calculateEndDateFromDuration(startDate: Date, totalSeconds: number, ganttProp: ITaskData, validateAsMilestone: boolean,
                                         calendarContext: CalendarContext, isBaseline: boolean, ignoreAutoSchedule?: boolean): Date {
        // FIX #7b: identical (startDate, totalSeconds, isAutoSchedule, isBaseline, ignoreAutoSchedule,
        // validateAsMilestone, calendar) inputs yield identical results; memoize to avoid re-running the
        // day-by-day walk per record during load. The cache is invalidated on calendar changes
        // (see reUpdateGanttData) so entries can never go stale within a settings cycle.
        if (!this.calendarContextIds.has(calendarContext)) {
            this.calendarContextIds.set(calendarContext, this.nextCalendarContextId++);
        }
        const contextId: number = this.calendarContextIds.get(calendarContext);
        const cacheKey: string = startDate.getTime() + '|' + totalSeconds + '|' +
            (ganttProp.isAutoSchedule ? 1 : 0) + '|' + (isBaseline ? 1 : 0) + '|' +
            (ignoreAutoSchedule ? 1 : 0) + '|' + (validateAsMilestone ? 1 : 0) +
            '|' + contextId;
        const cached: Date = this.endDateFromDurationCache.get(cacheKey);
        if (cached !== undefined) {
            return new Date(cached.getTime());
        }
        let current: Date = new Date(startDate.getTime());
        let endDate: Date = new Date(startDate.getTime());
        let remainingSeconds: number = totalSeconds;
        while (remainingSeconds > 0) {
            endDate.setSeconds(endDate.getSeconds() + remainingSeconds);
            const nonWork: number = this.getNonworkingTime(current, endDate, ganttProp.isAutoSchedule,
                                                           calendarContext, isBaseline, ignoreAutoSchedule);
            const workHours: number = remainingSeconds - nonWork;
            remainingSeconds -= workHours;
            if (remainingSeconds > 0) {
                endDate = this.checkStartDate(endDate, ganttProp, validateAsMilestone, undefined, isBaseline, ignoreAutoSchedule);
            }
            current = new Date(endDate.getTime());
        }
        this.endDateFromDurationCache.set(cacheKey, new Date(endDate.getTime()));
        return endDate;
    }

    /**
     * Calculate start date based on end date and duration.
     *
     * @param {Date} endDate - To calculate start date value from end date and duration.
     * @param {number} duration - The duration value.
     * @param {string} durationUnit - The unit of duration.
     * @param {ITaskData} ganttProp - The Gantt task properties.
     * @param {boolean} fromValidation - A flag indicating if the calculation is from validation.
     * @param {boolean} isBaseline - Indicates whether the calculation is specific to baseline dates.
     * @returns {Date} The calculated start date.
     * @private
     */
    public getStartDate(endDate: Date, duration: number, durationUnit: string, ganttProp: ITaskData, fromValidation?: boolean,
                        isBaseline?: boolean): Date {
        let tempEnd: Date = new Date(endDate.getTime());
        let startDate: Date = new Date(endDate.getTime());
        let secondDuration: number;
        const eDate: Date = new Date(tempEnd.getTime());
        if (!ganttProp.calendarContext) {
            ganttProp.calendarContext = this.parent.defaultCalendarContext;
        }
        if (this.parent.weekWorkingTime.length > 0) {
            secondDuration = this.calculateSecondDuration(duration, eDate, secondDuration, tempEnd, false, ganttProp.calendarContext);
        }
        else {
            secondDuration = this.getDurationAsSeconds(duration, durationUnit, tempEnd, ganttProp.calendarContext);
        }
        let nonWork: number = 0;
        let workHours: number = 0;
        while (secondDuration > 0) {
            startDate.setSeconds(startDate.getSeconds() - secondDuration);
            nonWork = this.getNonworkingTime(startDate, tempEnd, ganttProp.isAutoSchedule, ganttProp.calendarContext, isBaseline);
            workHours = secondDuration - nonWork;
            secondDuration = secondDuration - workHours;
            if (secondDuration > 0) {
                tempEnd = this.checkEndDate(startDate, ganttProp, isBaseline);
            }
            tempEnd = new Date(startDate.getTime());
        }
        /* To render the milestone in proper date while loading */
        if (fromValidation && ganttProp.isMilestone) {
            startDate.setDate(startDate.getDate() - 1);
            const dayEndTime: number = this.parent['getCurrentDayEndTime'](ganttProp.endDate ? ganttProp.isAutoSchedule ? ganttProp.endDate : ganttProp.autoEndDate : startDate, ganttProp.calendarContext);
            this.parent.dateValidationModule.setTime(dayEndTime, startDate);
            startDate = this.parent.dateValidationModule.checkStartDate(startDate, ganttProp, true);
        }
        return startDate;
    }

    private calculateSecondDuration(
        duration: number,
        sDate: Date,
        secondDuration: number,
        startDate: Date,
        fromEndDate: boolean,
        calendarContext: CalendarContext
    ): number {
        if (duration < 1) {
            secondDuration = this.parent['getSecondsPerDayForContext'](sDate, calendarContext) * duration;
        }
        else {
            secondDuration = 0;
            let durationValue: number = duration;
            const dayStartTime: number = this.parent['getCurrentDayStartTime'](sDate, calendarContext);
            const dayEndTime: number = this.parent['getCurrentDayEndTime'](sDate, calendarContext);
            if (!(sDate.getHours() < dayEndTime / 3600 && sDate.getHours() > dayStartTime / 3600) && this.fromSegments) {
                if (fromEndDate) {
                    sDate.setDate(sDate.getDate() + 1);
                } else {
                    sDate.setDate(sDate.getDate() - 1);
                }
            }
            while (durationValue > 0) {
                if (this.isOnHolidayOrWeekEnd(sDate, true, calendarContext)) {
                    do {
                        if (fromEndDate) {
                            sDate.setDate(sDate.getDate() + 1);
                        } else {
                            sDate.setDate(sDate.getDate() - 1);
                        }
                    }
                    while (this.isOnHolidayOrWeekEnd(sDate, true, calendarContext));
                }
                if ((!this.parent.includeWeekend)) {
                    sDate = fromEndDate ?
                        this.getNextWorkingDay(sDate, calendarContext) :
                        this.getPreviousWorkingDay(sDate, calendarContext);
                }
                let totSeconds: number = this.parent['getSecondsPerDayForContext'](sDate, calendarContext);
                let num: number = 0;
                if (this.getSecondsInDecimal(startDate) !== this.parent['getStartTime'](startDate) && !Number.isInteger(durationValue)) {
                    const deciNumber: string[] = duration.toString().split('.');
                    num = parseFloat('.' + deciNumber[1]);
                    totSeconds = totSeconds * num;
                    durationValue = durationValue - num;
                }
                if (durationValue < 1) {
                    totSeconds = totSeconds * durationValue;
                }
                secondDuration = secondDuration + totSeconds;
                if (fromEndDate) {
                    sDate.setDate(sDate.getDate() + 1);
                } else {
                    sDate.setDate(sDate.getDate() - 1);
                }
                if (!num) {
                    durationValue--;
                }
            }
        }
        return secondDuration;
    }

    public getDurationValue(value: string | number): Object {
        let durationUnit: string = null;
        let duration: number = null;

        if (typeof value === 'string') {
            const values: Object[] = value.match(/(\d*\.*\d+|.+$)/g);
            if (values && values.length <= 2) {
                duration = parseFloat(values[0].toString().trim());
                const unit: string = values[1] ? values[1].toString().trim().toLowerCase() : null;
                if (getValue('minute', this.parent.durationUnitEditText).indexOf(unit) !== -1) {
                    durationUnit = 'minute';
                } else if (getValue('hour', this.parent.durationUnitEditText).indexOf(unit) !== -1) {
                    durationUnit = 'hour';
                } else if (getValue('day', this.parent.durationUnitEditText).indexOf(unit) !== -1) {
                    durationUnit = 'day';
                } else if (getValue('week', this.parent.durationUnitEditText).indexOf(unit) !== -1) {
                    durationUnit = 'week';
                } else if (getValue('month', this.parent.durationUnitEditText).indexOf(unit) !== -1) {
                    durationUnit = 'month';
                }
            }
        } else {
            duration = value;
            durationUnit = null;
        }
        const output: Object = {
            duration: duration,
            durationUnit: durationUnit
        };
        return output;
    }
}
