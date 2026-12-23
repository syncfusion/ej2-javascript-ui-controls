import { TaskFieldsModel } from '../../models/models';
import { CalendarContext } from '../calendar-context';
import { ConstraintType, DurationUnit, TaskType } from '../enum';
import { IGanttData, ITaskData, ITaskSegment, IWorkTimelineRanges } from '../interface';
import { getBaselineFieldNames } from '../utils';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { DataManager, Query } from '@syncfusion/ej2-data';
import { TaskProcessorSchedule } from './task-processor-schedule';

/**
 * Composing left and width for a record, including merged ranges. Depth 3.
 *
 * One layer of the `TaskProcessor` class, not a collaborator. `TaskProcessor`
 * extends the top of this chain, so every member below is part of
 * `TaskProcessor` at runtime. See ./task-processor.ts for the full chain.
 */
export abstract class TaskProcessorLeftWidth extends TaskProcessorSchedule {
    /**
     *
     * @param {IGanttData} ganttData .
     * @param {object} data .
     * @param {boolean} isLoad .
     * @returns {void} .
     * @private
     */
    public calculateScheduledValues(ganttData: IGanttData, data: Object, isLoad: boolean): void {
        const taskSettings: TaskFieldsModel = this.parent.taskFields;
        const ganttProperties: ITaskData = ganttData.ganttProperties;
        if (taskSettings.inactiveState && this.parent.inactiveTaskModule && ganttProperties.isInactive) {
            if (!ganttData.hasChildRecords && ganttProperties.isMilestone === true &&
                !isNullOrUndefined(ganttProperties.duration) && ganttProperties.duration > 0 &&
                !(taskSettings.milestone && data[taskSettings.milestone] === true)) {
                if (isLoad) {
                    ganttProperties.isMilestone = false;
                } else {
                    this.parent.setRecordValue('isMilestone', false, ganttProperties, true);
                }
                if (!isLoad) {
                    this.updateTaskData(ganttData);
                }
            }
            if (ganttProperties.startDate || ganttProperties.endDate) {
                this.originalStartDate = this.getDateFromFormat(
                    ganttProperties.startDate ? ganttProperties.startDate : data[taskSettings.startDate], false);
                this.originalEndDate = this.getDateFromFormat(
                    ganttProperties.endDate ? ganttProperties.endDate : data[taskSettings.endDate], false);
            }
            else {
                this.originalStartDate = this.getDateFromFormat(data[taskSettings.startDate], false);
                this.originalEndDate = this.getDateFromFormat(data[taskSettings.endDate], false);
            }
            const inActiveStartDate: Date = this.getDateFromFormat(
                ganttProperties.startDate ? ganttProperties.startDate : data[taskSettings.startDate], true);
            const inActiveEndDate: Date = this.getDateFromFormat(
                ganttProperties.endDate ? ganttProperties.endDate : data[taskSettings.endDate], true);
            const durationMapping: string = data[taskSettings.durationUnit] ? data[taskSettings.durationUnit] : '';
            const inActiveDurationUnit: string = this.validateDurationUnitMapping(durationMapping);
            let inActiveDuration: number = (!isNullOrUndefined(data[taskSettings.duration]) &&
                data[taskSettings.duration] !== '') ? parseFloat(data[taskSettings.duration]) : null;
            if (isLoad) {
                ganttProperties.startDate = inActiveStartDate;
                ganttProperties.endDate = inActiveEndDate;
                ganttProperties.durationUnit = inActiveDurationUnit;
                ganttProperties.duration = inActiveDuration;
                if (taskSettings.work && !isNullOrUndefined(data[taskSettings.work])) {
                    const workValue: string | number = data[taskSettings.work];
                    ganttProperties.work = typeof workValue === 'string' ? parseFloat(workValue) : workValue;
                }
            } else {
                this.parent.setRecordValue('startDate', inActiveStartDate, ganttProperties, true);
                this.parent.setRecordValue('endDate', inActiveEndDate, ganttProperties, true);
                this.parent.setRecordValue('durationUnit', inActiveDurationUnit, ganttProperties, true);
                this.parent.setRecordValue('duration', inActiveDuration, ganttProperties, true);
            }
            if (taskSettings.milestone && data[taskSettings.milestone] === true && !ganttData.hasChildRecords) {
                if (isLoad) {
                    ganttProperties.duration = 0;
                    ganttProperties.isMilestone = true;
                    ganttProperties.endDate = ganttProperties.startDate;
                } else {
                    this.parent.setRecordValue('duration', 0, ganttProperties, true);
                    this.parent.setRecordValue('isMilestone', true, ganttProperties, true);
                    this.parent.setRecordValue('endDate', ganttProperties.startDate, ganttProperties, true);
                }
                if (!isLoad) {
                    this.updateTaskData(ganttData);
                }
                return;
            }
            if (inActiveStartDate && inActiveEndDate && isNullOrUndefined(inActiveDuration)) {
                inActiveDuration = this.parent.dataOperation.getDuration(
                    inActiveStartDate, inActiveEndDate, inActiveDurationUnit,
                    ganttProperties.isAutoSchedule, false, true, ganttProperties.calendarContext);
                if (isLoad) {
                    ganttProperties.duration = inActiveDuration;
                } else {
                    this.parent.setRecordValue('duration', inActiveDuration, ganttProperties, true);
                }
            }
            if (inActiveStartDate && !isNullOrUndefined(inActiveDuration) && (!inActiveEndDate || isLoad)) {
                const endDate: Date = this.getEndDate(inActiveStartDate, inActiveDuration, inActiveDurationUnit,
                                                      ganttProperties,
                                                      false);
                if (isLoad) {
                    ganttProperties.endDate = endDate;
                } else {
                    this.parent.setRecordValue('endDate', endDate, ganttProperties, true);
                }
            } else if (!inActiveStartDate && inActiveEndDate && !isNullOrUndefined(inActiveDuration)) {
                if (isLoad) {
                    ganttProperties.startDate = this.getStartDate(
                        inActiveEndDate, inActiveDuration, inActiveDurationUnit, ganttProperties);
                } else {
                    this.parent.setRecordValue('startDate',
                                               this.getStartDate(inActiveEndDate, inActiveDuration, inActiveDurationUnit, ganttProperties),
                                               ganttProperties, true);
                }
            }
            this.applyWorkAndTaskType(ganttData, data, isLoad);
            const inActiveSegments: ITaskSegment[] = taskSettings.segments ? (data[taskSettings.segments] ||
                ganttData.taskData[taskSettings.segments]) : null;
            if (!isNullOrUndefined(inActiveSegments) && !ganttData.hasChildRecords) {
                if (isLoad) {
                    ganttProperties.segments = this.setSegmentsInfo(ganttData, true);
                } else {
                    this.parent.setRecordValue('segments', this.setSegmentsInfo(ganttData, true), ganttProperties, true);
                }
            }
            if (!isNullOrUndefined(inActiveDuration) && inActiveDuration === 0 &&
                !isNullOrUndefined(ganttProperties.startDate)) {
                if (isLoad) {
                    ganttProperties.isMilestone = true;
                    ganttProperties.endDate = ganttProperties.startDate;
                } else {
                    this.parent.setRecordValue('isMilestone', true, ganttProperties, true);
                    this.parent.setRecordValue('endDate', ganttProperties.startDate, ganttProperties, true);
                }
                if (!isLoad) {
                    this.updateTaskData(ganttData);
                }
                return;
            }
            if (!isLoad) {
                this.updateTaskData(ganttData);
            }
            return;
        }
        let duration: string = data[taskSettings.duration];
        duration = isNullOrUndefined(duration) || duration === '' ? null : duration;
        let startDate: Date;
        let endDate: Date;
        if (ganttProperties.startDate && ganttProperties.endDate) {
            // Store original formatted datasource values before timezone conversion to handle for autovalidation
            this.originalStartDate = this.getDateFromFormat(ganttProperties.startDate, false);
            this.originalEndDate = this.getDateFromFormat(ganttProperties.endDate, false);
            startDate = this.getDateFromFormat(ganttProperties.startDate, true);
            endDate = this.getDateFromFormat(ganttProperties.endDate, true);
        } else {
            // Store original formatted datasource values before timezone conversion to handle for autovalidation
            this.originalStartDate = this.getDateFromFormat(data[taskSettings.startDate], false);
            this.originalEndDate = this.getDateFromFormat(data[taskSettings.endDate], false);
            startDate = this.getDateFromFormat(data[taskSettings.startDate], true);
            endDate = this.getDateFromFormat(data[taskSettings.endDate], true);
        }
        const segments: ITaskSegment[] = taskSettings.segments ? (data[taskSettings.segments] ||
            ganttData.taskData[taskSettings.segments]) : null;
        const isMileStone: boolean = taskSettings.milestone ? data[taskSettings.milestone] ? true : false : false;
        const durationMapping: string = data[taskSettings.durationUnit] ? data[taskSettings.durationUnit]
            : (!isNullOrUndefined(ganttProperties.durationUnit) ? ganttProperties.durationUnit : '');
        if (isLoad) {
            ganttProperties.durationUnit = this.validateDurationUnitMapping(durationMapping);
        } else {
            this.parent.setRecordValue('durationUnit', this.validateDurationUnitMapping(durationMapping), ganttProperties, true);
        }
        const work: number = !isNullOrUndefined(data[taskSettings.work]) ? parseFloat(data[taskSettings.work]) : 0;
        if (isLoad) {
            ganttProperties.workUnit = this.validateWorkUnitMapping(this.parent.workUnit);
        } else {
            this.parent.setRecordValue('workUnit', this.validateWorkUnitMapping(this.parent.workUnit), ganttProperties, true);
        }
        const taskTypeMapping: string = data[taskSettings.type] ? data[taskSettings.type] : '';
        const tType: string = this.validateTaskTypeMapping(taskTypeMapping);
        if (isLoad) {
            ganttProperties.taskType = (tType as TaskType);
        } else {
            this.parent.setRecordValue('taskType', tType, ganttProperties, true);
        }
        const isUnassignedTask: boolean = data[this.parent.resourceFields.name] === this.parent.localeObj.getConstant('unassignedTask');
        if (isUnassignedTask) {
            if (isLoad) {
                ganttProperties.taskType = 'FixedDuration';
            } else {
                this.parent.setRecordValue('taskType', 'FixedDuration', ganttProperties, true);
            }
        }
        if (isLoad && !this.parent.enableValidation && startDate && endDate) {
            this.setValidatedDates(ganttData, data);
        } else {
            if (!endDate && !startDate && (isNullOrUndefined(duration) || duration === '')) {
                if (this.parent.allowUnscheduledTasks) {
                    return;
                } else {
                    if (isLoad) {
                        ganttProperties.duration = 1;
                        ganttProperties.startDate = this.getProjectStartDate(ganttProperties, isLoad);
                    } else {
                        this.parent.setRecordValue('duration', 1, ganttProperties, true);
                        this.parent.setRecordValue('startDate', this.getProjectStartDate(ganttProperties, isLoad), ganttProperties, true);
                    }
                    this.calculateEndDate(ganttData);
                }
            } else if (startDate) {
                this.calculateDateFromStartDate(startDate, endDate, duration, ganttData, isLoad);
            } else if (endDate) {
                this.calculateDateFromEndDate(endDate, duration, ganttData);
            } else if (!isNullOrUndefined(duration) && duration !== '') {
                this.updateDurationValue(duration, ganttProperties);
                const startDate: Date = this.parent.allowUnscheduledTasks ? null : this.getProjectStartDate(ganttProperties, isLoad);
                if (isLoad) {
                    ganttProperties.startDate = startDate;
                    if (this.parent.allowUnscheduledTasks) {
                        ganttProperties.endDate = null;
                    } else {
                        this.calculateEndDate(ganttData); // Relies on calculateEndDate setting ganttProperties.endDate internally
                    }
                } else {
                    this.parent.setRecordValue('startDate', startDate, ganttProperties, true);
                    if (this.parent.allowUnscheduledTasks) {
                        this.parent.setRecordValue('endDate', null, ganttProperties, true);
                    } else {
                        this.calculateEndDate(ganttData);
                    }
                }
            }
            if (!isNullOrUndefined(this.originalStartDate) || !isNullOrUndefined(this.originalEndDate)) {
                this.originalStartDate = null;
                this.originalEndDate = null;
            }
            if (
                this.parent.taskFields.constraintDate &&
                this.parent.taskFields.constraintType &&
                !ganttData[this.parent.taskFields.dependency]
            ) {
                const constraintStartDate: Date = this.getDateByConstraint(ganttProperties, ganttProperties.startDate);
                if (isLoad) {
                    const startDate: Date = ganttProperties.startDate;
                    ganttProperties.startDate = constraintStartDate;
                    this.calculateEndDate(ganttData);
                    const constraintType: ConstraintType = ganttProperties.constraintType;
                    const constraintDate: Date = this.parent.predecessorModule['getConstraintDate'](constraintType, ganttProperties.startDate, ganttProperties.endDate, ganttProperties.constraintDate);
                    ganttProperties.constraintDate = constraintDate;
                    if (this.parent.autoCalculateDateScheduling && startDate.getTime() !== constraintStartDate.getTime()) {
                        this.validatedGanttData.set(ganttData.ganttProperties.taskId, ganttData);
                    }
                } else {
                    this.parent.setRecordValue('startDate', constraintStartDate, ganttProperties, true);
                    this.calculateEndDate(ganttData);
                    const constraintType: ConstraintType = ganttProperties.constraintType;
                    const constraintDate: Date = this.parent.predecessorModule['getConstraintDate'](constraintType, ganttProperties.startDate, ganttProperties.endDate, ganttProperties.constraintDate);
                    this.parent.setRecordValue('constraintDate', constraintDate, ganttProperties, true);
                }
            }
        }
        if (!this.parent.autoCalculateDateScheduling || (this.parent.isLoad && this.parent.treeGrid.loadChildOnDemand &&
            this.parent.taskFields.hasChildMapping)) {
            if (!isNullOrUndefined(ganttData.ganttProperties.startDate) &&
                !isNullOrUndefined(this.parent.taskFields.startDate)) {
                ganttData[this.parent.taskFields.startDate] = ganttData.ganttProperties.startDate;
                ganttData.taskData[this.parent.taskFields.startDate] = ganttData.ganttProperties.startDate;
            }
            if (!isNullOrUndefined(ganttData.ganttProperties.endDate) &&
                !isNullOrUndefined(this.parent.taskFields.endDate)) {
                ganttData[this.parent.taskFields.endDate] = ganttData.ganttProperties.endDate;
                ganttData.taskData[this.parent.taskFields.endDate] = ganttData.ganttProperties.endDate;
            }
        }
        if (!isNullOrUndefined(taskSettings.work)) {
            const durationUnit: DurationUnit = this.parent.taskFields.durationUnit && data[taskSettings.durationUnit] ?
                data[taskSettings.durationUnit] : this.parent.durationUnit;
            if (isLoad) {
                ganttProperties.durationUnit = this.validateDurationUnitMapping(durationUnit);
            } else {
                ganttProperties.durationUnit = this.validateDurationUnitMapping(durationUnit);
            }
            if (isNaN(work) || isNullOrUndefined(work)) {
                if (isLoad) {
                    ganttProperties.work = 0;
                    ganttProperties.duration = 0;
                    ganttProperties.isMilestone = true;
                    if (!isNullOrUndefined(this.parent.taskFields) && !isNullOrUndefined(this.parent.taskFields.milestone)) {
                        ganttData[this.parent.taskFields.milestone] = true;
                    }
                    ganttProperties.endDate = ganttProperties.startDate;
                } else {
                    this.parent.setRecordValue('work', 0, ganttProperties, true);
                    this.parent.setRecordValue('duration', 0, ganttProperties, true);
                    this.parent.setRecordValue('isMilestone', true, ganttProperties, true);
                    if (!isNullOrUndefined(this.parent.taskFields) && !isNullOrUndefined(this.parent.taskFields.milestone)) {
                        this.parent.setRecordValue(this.parent.taskFields.milestone, true, ganttData, true);
                    }
                    this.parent.setRecordValue('endDate', ganttProperties.startDate, ganttProperties, true);
                }
            } else {
                if (isLoad) {
                    ganttProperties.work = work;
                } else {
                    this.parent.setRecordValue('work', work, ganttProperties, true);
                }
                if (!this.parent.undoRedoModule || (this.parent.undoRedoModule && !this.parent.undoRedoModule['isUndoRedoPerformed'])) {
                    switch (tType) {
                    case 'FixedDuration':
                        if ((!isNullOrUndefined(ganttData[this.parent.taskFields.resourceInfo]) &&
                            !isNullOrUndefined(ganttData.ganttProperties.resourceInfo) &&
                            ganttData.ganttProperties.resourceInfo.length !== 0) ||
                            ganttProperties.duration === 0) {
                            this.updateWorkWithDuration(ganttData);
                        }
                        break;
                    case 'FixedWork':
                        if ((!isNullOrUndefined(ganttData[this.parent.taskFields.resourceInfo]) &&
                            !isNullOrUndefined(ganttData.ganttProperties.resourceInfo) &&
                            ganttData.ganttProperties.resourceInfo.length !== 0) ||
                            ganttProperties.work === 0) {
                            this.updateDurationWithWork(ganttData);
                        }
                        break;
                    case 'FixedUnit':
                        if (!ganttData.hasChildRecords) {
                            this.updateDurationWithWork(ganttData);
                        }
                        break;
                    }
                }
                if (!isNullOrUndefined(taskSettings.type)) {
                    this.parent.dataOperation.updateMappingData(ganttData, 'type');
                }
                if (ganttProperties.duration === 0) {
                    if (isLoad) {
                        ganttProperties.isMilestone = true;
                        if (!isNullOrUndefined(this.parent.taskFields) && !isNullOrUndefined(this.parent.taskFields.milestone)) {
                            ganttData[this.parent.taskFields.milestone] = true;
                        }
                        ganttProperties.endDate = ganttProperties.startDate;
                    } else {
                        this.parent.setRecordValue('isMilestone', true, ganttProperties, true);
                        if (!isNullOrUndefined(this.parent.taskFields) && !isNullOrUndefined(this.parent.taskFields.milestone)) {
                            this.parent.setRecordValue(this.parent.taskFields.milestone, true, ganttData, true);
                        }
                        this.parent.setRecordValue('endDate', ganttProperties.startDate, ganttProperties, true);
                    }
                } else if (!isNullOrUndefined(ganttProperties.startDate) && !isNullOrUndefined(ganttProperties.duration)) {
                    if (isLoad) {
                        ganttProperties.isMilestone = false;
                        if (!isNullOrUndefined(this.parent.taskFields) && !isNullOrUndefined(this.parent.taskFields.milestone)) {
                            ganttData[this.parent.taskFields.milestone] = false;
                        }
                        this.calculateEndDate(ganttData);
                    } else {
                        this.parent.setRecordValue('isMilestone', false, ganttProperties, true);
                        if (!isNullOrUndefined(this.parent.taskFields) && !isNullOrUndefined(this.parent.taskFields.milestone)) {
                            this.parent.setRecordValue(this.parent.taskFields.milestone, false, ganttData, true);
                        }
                        this.calculateEndDate(ganttData);
                    }
                }
            }
            this.parent.dataOperation.updateMappingData(ganttData, 'work');
        } else if (taskSettings.type && ganttProperties.taskType) {
            this.parent.dataOperation.updateMappingData(ganttData, 'type');
        }
        if (!isNullOrUndefined(segments)) {
            if (isLoad) {
                ganttProperties.segments = this.setSegmentsInfo(ganttData, true);
            } else {
                this.parent.setRecordValue('segments', this.setSegmentsInfo(ganttData, true), ganttProperties, true);
            }
        }
        if (ganttProperties.duration === 0) {
            if (isLoad) {
                ganttProperties.isMilestone = true;
                if (!isNullOrUndefined(this.parent.taskFields) && !isNullOrUndefined(this.parent.taskFields.milestone)) {
                    ganttData[this.parent.taskFields.milestone] = true;
                }
                ganttProperties.endDate = ganttProperties.startDate;
            } else {
                this.parent.setRecordValue('isMilestone', true, ganttProperties, true);
                if (!isNullOrUndefined(this.parent.taskFields) && !isNullOrUndefined(this.parent.taskFields.milestone)) {
                    this.parent.setRecordValue(this.parent.taskFields.milestone, true, ganttData, true);
                }
                this.parent.setRecordValue('endDate', ganttProperties.startDate, ganttProperties, true);
            }
        }
        if (!isNullOrUndefined(isMileStone) && isMileStone) {
            if (isLoad) {
                ganttProperties.duration = 0;
                ganttProperties.isMilestone = true;
                if (!isNullOrUndefined(this.parent.taskFields) && !isNullOrUndefined(this.parent.taskFields.milestone)) {
                    ganttData[this.parent.taskFields.milestone] = true;
                }
                // To update the mapping task data duration
                if (!isNullOrUndefined(this.parent.taskFields) && !isNullOrUndefined(this.parent.taskFields.duration)) {
                    ganttData[this.parent.taskFields.duration] = ganttProperties.duration;
                }
                ganttProperties.endDate = ganttProperties.startDate;
            } else {
                this.parent.setRecordValue('duration', 0, ganttProperties, true);
                this.parent.setRecordValue('isMilestone', true, ganttProperties, true);
                if (!isNullOrUndefined(this.parent.taskFields) && !isNullOrUndefined(this.parent.taskFields.milestone)) {
                    this.parent.setRecordValue(this.parent.taskFields.milestone, true, ganttData, true);
                }
                this.parent.setRecordValue('endDate', ganttProperties.startDate, ganttProperties, true);
            }
        }
    }

    /**
     * Mirrors the resolved inactive gantt state (dates, duration, milestone flag) back
     * onto the record's mapped top-level fields and taskData. The edit-save pipeline
     * reads those mapped fields (e.g. the milestone/duration revert guards inside
     * initiateSaveAction), so a stale mapping would resurrect pre-conversion values
     * after a context-menu task <-> milestone conversion on an inactive task.
     *
     * @param {IGanttData} ganttData - The inactive record being resolved.
     * @param {ITaskData} ganttProperties - The record's resolved gantt properties.
     * @param {boolean} isLoad - True during initial load (skip undo-clone writes).
     * @returns {void} .
     * @private
     */
    /**
     * Shared Work and TaskType processing used by both the active and the inactive
     * execution paths of calculateScheduledValues: resolves workUnit/taskType,
     * applies the datasource work value, runs the TaskType-driven work/duration
     * recalculation (FixedDuration / FixedWork / FixedUnit) and synchronizes the
     * work and type datasource mappings.
     *
     * @param {IGanttData} ganttData - The gantt record to process.
     * @param {Object} data - The datasource row mapped to the record.
     * @param {boolean} isLoad - True during initial load.
     * @returns {void} .
     */
    private applyWorkAndTaskType(ganttData: IGanttData, data: Object, isLoad: boolean): void {
        const taskSettings: TaskFieldsModel = this.parent.taskFields;
        const ganttProperties: ITaskData = ganttData.ganttProperties;
        const taskType: string = this.validateTaskTypeMapping(data[taskSettings.type] ? data[taskSettings.type] : '');
        if (isLoad) {
            ganttProperties.workUnit = this.validateWorkUnitMapping(this.parent.workUnit);
            ganttProperties.taskType = (taskType as TaskType);
        } else {
            this.parent.setRecordValue('workUnit', this.validateWorkUnitMapping(this.parent.workUnit), ganttProperties, true);
            this.parent.setRecordValue('taskType', taskType, ganttProperties, true);
        }
        if (taskSettings.work) {
            const work: number = (!isNullOrUndefined(data[taskSettings.work]) && data[taskSettings.work] !== '') ?
                parseFloat(data[taskSettings.work]) :
                (!isNullOrUndefined(ganttProperties.work) ? ganttProperties.work : 0);
            if (isLoad) {
                ganttProperties.work = work;
            } else {
                this.parent.setRecordValue('work', work, ganttProperties, true);
            }
            if (!isNaN(work) &&
                (!this.parent.undoRedoModule ||
                    (this.parent.undoRedoModule && !this.parent.undoRedoModule['isUndoRedoPerformed']))) {
                switch (taskType) {
                case 'FixedDuration':
                    if ((!isNullOrUndefined(ganttData[this.parent.taskFields.resourceInfo]) &&
                        !isNullOrUndefined(ganttData.ganttProperties.resourceInfo) &&
                        ganttData.ganttProperties.resourceInfo.length !== 0) ||
                        ganttProperties.duration === 0) {
                        this.updateWorkWithDuration(ganttData);
                    }
                    break;
                case 'FixedWork':
                    if ((!isNullOrUndefined(ganttData[this.parent.taskFields.resourceInfo]) &&
                        !isNullOrUndefined(ganttData.ganttProperties.resourceInfo) &&
                        ganttData.ganttProperties.resourceInfo.length !== 0) ||
                        ganttProperties.work === 0) {
                        this.updateDurationWithWork(ganttData);
                    }
                    break;
                case 'FixedUnit':
                    if (!ganttData.hasChildRecords) {
                        this.updateDurationWithWork(ganttData);
                    }
                    break;
                }
            }
            if (!isNullOrUndefined(taskSettings.type)) {
                this.parent.dataOperation.updateMappingData(ganttData, 'type');
            }
            this.parent.dataOperation.updateMappingData(ganttData, 'work');
        } else if (taskSettings.type && ganttProperties.taskType) {
            this.parent.dataOperation.updateMappingData(ganttData, 'type');
        }
    }

    /**
     * @param {IWorkTimelineRanges[]} ranges .
     * @param {boolean} isSplit .
     * @returns {IWorkTimelineRanges[]} .
     * @private
     */
    public mergeRangeCollections(ranges: IWorkTimelineRanges[], isSplit?: boolean): IWorkTimelineRanges[] {
        let finalRange: IWorkTimelineRanges[] = [];
        let currentTopRange: IWorkTimelineRanges = {};
        let cCompareRange: IWorkTimelineRanges = {};
        let cStartDate: Date;
        let cEndDate: Date;
        let tStartDate: Date;
        let tEndDate: Date;
        const sortedRanges: IWorkTimelineRanges[] = new DataManager(ranges).executeLocal(new Query()
            .sortBy(this.parent.taskFields.startDate, 'Ascending'));
        for (let i: number = 0; i < sortedRanges.length; i++) {
            if (finalRange.length === 0 && i === 0) {
                finalRange.push(sortedRanges[i as number]);
                continue;
            }
            currentTopRange = finalRange[finalRange.length - 1];
            cStartDate = currentTopRange.from;
            cEndDate = currentTopRange.to;
            cCompareRange = sortedRanges[i as number];
            tStartDate = cCompareRange.from;
            tEndDate = cCompareRange.to;
            if ((cStartDate.getTime() === tStartDate.getTime() && cEndDate.getTime() >= tEndDate.getTime())
                || (cStartDate.getTime() < tStartDate.getTime() && cEndDate.getTime() >= tEndDate.getTime())
            ) {
                continue;
            }
            /* eslint-disable-next-line */
            else if ((cStartDate.getTime() <= tStartDate.getTime() && cEndDate.getTime() >= tStartDate.getTime() && cEndDate.getTime() < tEndDate.getTime())
                || (cEndDate.getTime() < tStartDate.getTime() && this.checkStartDate(cEndDate).getTime() === tStartDate.getTime())) {
                currentTopRange.to = tEndDate;
            } else if (cEndDate.getTime() < tStartDate.getTime() && this.checkStartDate(cEndDate).getTime() !== tStartDate.getTime()) {
                finalRange.push(sortedRanges[i as number]);
            }
        }
        if (isSplit) {
            finalRange = this.splitRangeCollection(finalRange);
        }
        return finalRange;
    }

    /**
     * Method to calculate left
     *
     * @param {ITaskData} ganttProp .
     * @param {IGanttData} ganttRecord .
     * @param {boolean} isAuto .
     * @returns {number} .
     * @private
     */
    public calculateLeft(ganttProp: ITaskData, ganttRecord: IGanttData, isAuto?: boolean): number {
        let sDate: Date = null; let left: number = -300;
        let startDate: Date = isAuto ? ganttProp.autoStartDate : ganttProp.startDate;
        const endDate: Date = isAuto ? ganttProp.autoEndDate : ganttProp.endDate;
        const duration: number = isAuto ? ganttProp.autoDuration : ganttProp.duration;   // eslint-disable-line
        let milestone: boolean = ganttProp.isMilestone;
        if (ganttRecord && this.parent.allowUnscheduledTasks && isNullOrUndefined(startDate) && isNullOrUndefined(endDate)
            && !isNullOrUndefined(duration) && !ganttRecord.hasChildRecords && ganttRecord.parentItem &&
            (this.parent.taskMode === 'Manual' || (this.parent.taskMode === 'Custom' && ganttRecord[this.parent.taskFields.manual]))) {
            const parentRec: IGanttData = this.parent.getParentTask(ganttRecord.parentItem);
            if (parentRec.ganttProperties.startDate) {
                startDate = parentRec.ganttProperties.startDate;
            }
        }
        if (startDate) {
            sDate = new Date(startDate.getTime());
        } else if (endDate) {
            sDate = new Date(endDate.getTime());
            milestone = isNullOrUndefined(startDate) && this.parent.allowUnscheduledTasks ? false : true;
        } else {
            sDate = this.getValidStartDate(ganttProp);
        }
        if (!isNullOrUndefined(sDate)) {
            left = this.getTaskLeft(sDate, milestone, ganttProp.calendarContext);
        }
        return left;
    }

    /**
     * calculate the left margin of the baseline element
     *
     * @param {ITaskData} ganttProperties .
     * @param {number} baselineIndex .
     * @returns {number} .
     * @private
     */
    public calculateBaselineLeft(ganttProperties: ITaskData, baselineIndex: number = 0): number {
        const fieldNames: { startDateField: string; endDateField: string; } = getBaselineFieldNames(baselineIndex);
        const baselineStartDate: Date = this.getDateFromFormat(ganttProperties[fieldNames.startDateField]);
        let baselineEndDate: Date = this.getDateFromFormat(ganttProperties[fieldNames.endDateField]);
        if (baselineStartDate && baselineEndDate) {
            if (baselineStartDate.getTime() > baselineEndDate.getTime()) {
                baselineEndDate = baselineStartDate;
            }
            return (this.getTaskLeft(baselineStartDate, ganttProperties.isMilestone, ganttProperties.calendarContext));
        } else {
            return 0;
        }
    }

    /**
     * Method to calculate the left and width value of oarlapping ranges
     *
     * @param {IWorkTimelineRanges[]} ranges .
     * @param {CalendarContext} calendarContext .
     * @returns {void} .
     * @private
     */
    public calculateRangeLeftWidth(ranges: IWorkTimelineRanges[], calendarContext: CalendarContext): void {
        for (let count: number = 0; count < ranges.length; count++) {
            ranges[count as number].left = this.getTaskLeft(ranges[count as number].from, false, calendarContext);
            ranges[count as number].width = this.getTaskWidth(ranges[count as number].from, ranges[count as number].to);
        }
    }

    /**
     * calculate the left position of the auto scheduled taskbar
     *
     * @param {ITaskData} ganttProperties - Defines the gantt data.
     * @returns {number} .
     * @private
     */
    public calculateAutoLeft(ganttProperties: ITaskData): number {
        return this.getTaskLeft(ganttProperties.autoStartDate, ganttProperties.isMilestone, ganttProperties.calendarContext);
    }
}
