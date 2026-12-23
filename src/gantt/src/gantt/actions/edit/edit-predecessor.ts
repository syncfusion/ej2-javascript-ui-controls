import { ConstraintType } from '../../base/enum';
import { Gantt } from '../../base/gantt';
import { IGanttData, IParent, IPredecessor, ITaskData, ITaskbarEditedEventArgs } from '../../base/interface';
import { getIndex } from '../../base/utils';
import { TaskFieldsModel } from '../../models/models';
import { extend, getValue, isNullOrUndefined } from '@syncfusion/ej2-base';
import { EditRecordTree } from './edit-record-tree';

/**
 * Dependency and constraint primitives used during an edit. Depth 0.
 *
 * One layer of the `Edit` class, not a collaborator. `Edit`
 * extends the top of this chain, so every member below is part of
 * `Edit` at runtime. See ./edit.ts for the full chain.
 */
export abstract class EditPredecessor extends EditRecordTree {
    /**
     * @param {IGanttData} parentRecord .
     * @returns {void} .
     * @private
     */
    public updatePredecessorOnIndentOutdent(parentRecord: IGanttData): void {
        const len: number = parentRecord.ganttProperties.predecessor.length;
        const parentRecordTaskData: ITaskData = parentRecord.ganttProperties;
        const predecessorCollection: IPredecessor[] = parentRecordTaskData.predecessor;
        let childRecord: IGanttData;
        let predecessorIndex: number;
        const updatedPredecessor: IPredecessor[] = [];
        let validPredecessor : boolean;
        for (let count: number = 0; count < len; count++) {
            const fromRecord: IGanttData = this.parent.getRecordByID(predecessorCollection[count as number].from);
            const toRecord: IGanttData = this.parent.getRecordByID(predecessorCollection[count as number].to);
            validPredecessor = this.parent.predecessorModule.validateParentPredecessor(fromRecord, toRecord);
            if (!validPredecessor || !this.parent.allowParentDependency) {
                if (predecessorCollection[count as number].to === parentRecordTaskData.rowUniqueID.toString()) {
                    childRecord = this.parent.getRecordByID(predecessorCollection[count as number].from);
                    predecessorIndex = getIndex(predecessorCollection[count as number], 'from', childRecord.ganttProperties.predecessor, 'to');
                    // eslint-disable-next-line
                    let predecessorCollections: IPredecessor[] = (extend([], childRecord.ganttProperties.predecessor, [], true)) as IPredecessor[];
                    predecessorCollections.splice(predecessorIndex, 1);
                    this.parent.setRecordValue('predecessor', predecessorCollections, childRecord.ganttProperties, true);
                } else if (predecessorCollection[count as number].from === parentRecordTaskData.rowUniqueID.toString()) {
                    childRecord = this.parent.getRecordByID(predecessorCollection[count as number].to);
                    const prdcList: string[] = (childRecord.ganttProperties.predecessorsName.toString()).split(',');
                    const str: string = predecessorCollection[count as number].from + predecessorCollection[count as number].type;
                    const ind: number = prdcList.indexOf(str);
                    prdcList.splice(ind, 1);
                    this.parent.setRecordValue('predecessorsName', prdcList.join(','), childRecord.ganttProperties, true);
                    this.parent.setRecordValue(this.parent.taskFields.dependency, prdcList.join(','), childRecord);
                    predecessorIndex = getIndex(predecessorCollection[count as number], 'from', childRecord.ganttProperties.predecessor, 'to');
                    // eslint-disable-next-line
                    const temppredecessorCollection: IPredecessor[] = (extend([], childRecord.ganttProperties.predecessor, [], true)) as IPredecessor[];
                    temppredecessorCollection.splice(predecessorIndex, 1);
                    this.parent.setRecordValue('predecessor', temppredecessorCollection, childRecord.ganttProperties, true);
                    this.parent.predecessorModule.validatePredecessorDates(childRecord);
                }
            }
        }
        if (!validPredecessor || !this.parent.allowParentDependency) {
            this.parent.setRecordValue('predecessor', updatedPredecessor, parentRecord.ganttProperties, true);
            this.parent.setRecordValue('predecessorsName', '', parentRecord.ganttProperties, true);
        }
    }

    protected removeImmediateParentDependency(predecessorArray: IPredecessor[], ganttInstance: Gantt): IPredecessor[] {
        if (!Array.isArray(predecessorArray)) {
            return [];
        }
        const filtered: IPredecessor[] = [];
        for (let i: number = 0; i < predecessorArray.length; i++) {
            const dependency: IPredecessor = predecessorArray[i as number];
            const fromTask: IGanttData = ganttInstance.getRecordByID(dependency.from);
            const toTask: IGanttData = ganttInstance.getRecordByID(dependency.to);
            if (!fromTask || !toTask || !fromTask.ganttProperties || !toTask.ganttProperties) {
                filtered.push(dependency);
                continue;
            }
            const fromTaskId: string = fromTask.ganttProperties.taskId;
            const toTaskId: string = toTask.ganttProperties.taskId;
            const fromParent: IParent = fromTask.parentItem;
            const toParent: IParent = toTask.parentItem;
            const fromParentId: string = fromParent && fromParent.taskId;
            const toParentId: string = toParent && toParent.taskId;
            const isFromParentOfTo: boolean = !isNullOrUndefined(fromParentId) &&
                !isNullOrUndefined(toTaskId) &&
                fromParentId.toString() === toTaskId.toString();
            const isToParentOfFrom: boolean = !isNullOrUndefined(toParentId) &&
                !isNullOrUndefined(fromTaskId) &&
                toParentId.toString() === fromTaskId.toString();

            if (isFromParentOfTo || isToParentOfFrom) {
                continue;
            }
            filtered.push(dependency);
        }
        return filtered;
    }

    protected validateChildPredecessors(): void {
        for (let i: number = 0; i < this.parent.predecessorModule.validatedChildItems.length; i++) {
            const child: IGanttData = this.parent.predecessorModule.validatedChildItems[i as number];
            if (child.ganttProperties.predecessor && child.ganttProperties.predecessor.length > 0) {
                if (!this.parent.editedPredecessorRecords.some((item: IGanttData) =>
                    item[this.parent.taskFields.id] === child[this.parent.taskFields.id])) {
                    this.parent.editedPredecessorRecords.push(child);
                }
                if (!this.isValidatedEditedRecord) {
                    this.isFirstCall = true;
                }
                this.parent.predecessorModule.validatePredecessor(child, [], '');
            }
        }
    }

    /**
     * Validate all predecessors in a record against `allowedDependencyTypes`
     * @param {IGanttData} record - The record containing predecessors
     * @returns {boolean} - Return `true` if `allowedDependencyTypes` matches record predecessor type value, `false` if not match the type
     * @private
     */
    protected validatePredecessorTypeAllowed(record: IGanttData): boolean {
        if (!record || !record.ganttProperties || !record.ganttProperties.predecessor ||
            record.ganttProperties.predecessor.length === 0) {
            return true;
        }
        if (!isNullOrUndefined(record.ganttProperties && record.ganttProperties.predecessor)) {
            const predecessors: IPredecessor[] = record.ganttProperties.predecessor;
            for (const pred of predecessors) {
                if (this.parent.predecessorModule.isAllowedDependencyType(pred.type)) {
                    return true;
                }
            }
        }
        return false;
    }

    protected updatePredecessorValues(record: IGanttData, predcessorArray: IPredecessor[]): void {
        this.parent.setRecordValue('predecessor', predcessorArray, record.ganttProperties, true);
        const predecessorString: string = this.parent.predecessorModule.getPredecessorStringValue(record);
        this.parent.setRecordValue('predecessorsName', predecessorString, record.ganttProperties, true);
        this.parent.setRecordValue('taskData.' + this.parent.taskFields.dependency, predecessorString, record);
        this.parent.setRecordValue(this.parent.taskFields.dependency, predecessorString, record);
    }

    protected processPredecessors(record: IGanttData, isUndoRedoAction: boolean): void {
        if (record.ganttProperties.predecessorsName) {
            if (!this.parent.undoRedoModule || !this.parent.undoRedoModule['isUndoRedoPerformed']) {
                this.parent.predecessorModule.ensurePredecessorCollectionHelper(record, record.ganttProperties);
            }
            this.parent.predecessorModule.updatePredecessorHelper(record);
            this.parent.predecessorModule.validatePredecessorDates(record);
        }
        if (record.childRecords && record.childRecords.length > 0 && isUndoRedoAction) {
            for (let i: number = 0; i < record.childRecords.length; i++) {
                this.processPredecessors(record.childRecords[i as number], isUndoRedoAction);
            }
        }
    }

    protected updateConstraintViolationAction(editedField: string, constraintType: ConstraintType, taskFields: TaskFieldsModel,
                                              shouldRespectLink: boolean, args: ITaskbarEditedEventArgs, action: string,
                                              showDialog: boolean ): { shouldRespectLink: boolean; showDialog: boolean } {
        if (editedField && editedField.trim() !== '') {
            if (constraintType === ConstraintType.MustStartOn && editedField === taskFields.startDate) {
                shouldRespectLink = true;
                this.parent.constraintViolationType = 'MustStartOn';
                this.taskViolation = 'MustStartOn';
            } else if (constraintType === ConstraintType.MustFinishOn && editedField === taskFields.endDate) {
                shouldRespectLink = true;
                this.parent.constraintViolationType = 'MustFinishOn';
                this.taskViolation = 'MustFinishOn';
            }
        } else if (args.action !== 'DialogEditing') {
            if (constraintType === ConstraintType.MustStartOn) {
                if (action !== 'ProgressResizing' && action !== 'RightResizing') {
                    shouldRespectLink = true;
                    this.parent.constraintViolationType = 'MustStartOn';
                    this.taskViolation = 'MustStartOn';
                } else if (action !== 'ProgressResizing') {
                    showDialog = false;
                }
            } else if (constraintType === ConstraintType.MustFinishOn) {
                if (action !== 'ProgressResizing' && action !== 'LeftResizing') {
                    shouldRespectLink = true;
                    this.parent.constraintViolationType = 'MustFinishOn';
                    this.taskViolation = 'MustFinishOn';
                } else if (action !== 'ProgressResizing') {
                    showDialog = false;
                }
            }
        }
        return { shouldRespectLink, showDialog };
    }

    protected updateConstraintViolationType(constraintType: ConstraintType): void {
        if (constraintType === ConstraintType.MustStartOn) {
            this.parent.constraintViolationType = 'MustStartOn';
        } else if (constraintType === ConstraintType.MustFinishOn) {
            this.parent.constraintViolationType = 'MustFinishOn';
        } else if (constraintType === ConstraintType.StartNoLaterThan) {
            this.parent.constraintViolationType = 'StartNoLaterThan';
        } else if (constraintType === ConstraintType.FinishNoLaterThan) {
            this.parent.constraintViolationType = 'FinishNoLaterThan';
        }
    }

    protected validateScheduleByTwoValues(data: Object, fieldNames: string[], ganttData: IGanttData): void {
        const ganttObj: Gantt = this.parent; let startDate: Date; let endDate: Date; let duration: string;
        const tasks: TaskFieldsModel = ganttObj.taskFields; const ganttProp: ITaskData = ganttData.ganttProperties;
        const isUnscheduledTask: boolean = ganttObj.allowUnscheduledTasks;
        if (fieldNames.indexOf(tasks.startDate) !== -1) {
            startDate = data[tasks.startDate];
        }
        if (fieldNames.indexOf(tasks.endDate) !== -1) {
            endDate = data[tasks.endDate];
        }
        if (fieldNames.indexOf(tasks.duration) !== -1) {
            duration = data[tasks.duration];
        }
        if (startDate && endDate || (isUnscheduledTask && (fieldNames.indexOf(tasks.startDate) !== -1) &&
            (fieldNames.indexOf(tasks.endDate) !== -1))) {
            ganttObj.setRecordValue('startDate', ganttObj.dataOperation.getDateFromFormat(startDate), ganttProp, true);
            ganttObj.setRecordValue('endDate', ganttObj.dataOperation.getDateFromFormat(endDate), ganttProp, true);
            ganttObj.dataOperation.calculateDuration(ganttData);
        } else if (endDate && duration || (isUnscheduledTask &&
            (fieldNames.indexOf(tasks.endDate) !== -1) && (fieldNames.indexOf(tasks.duration) !== -1))) {
            ganttObj.setRecordValue('endDate', ganttObj.dataOperation.getDateFromFormat(endDate), ganttProp, true);
            ganttObj.dataOperation.updateDurationValue(duration, ganttProp);
        } else if (startDate && duration || (isUnscheduledTask && (fieldNames.indexOf(tasks.startDate) !== -1)
            && (fieldNames.indexOf(tasks.duration) !== -1))) {
            ganttObj.setRecordValue('startDate', ganttObj.dataOperation.getDateFromFormat(startDate), ganttProp, true);
            ganttObj.dataOperation.updateDurationValue(duration, ganttProp);
        }
    }

    protected isTaskToMilestone(args: ITaskbarEditedEventArgs): boolean {
        let isMilestone: boolean = false;
        if (args && args.data) {
            const ganttProps: ITaskData = args.data.ganttProperties;
            const duration: number = ganttProps.duration;
            const startDate: Date = ganttProps.startDate;
            const endDate: Date = ganttProps.endDate;
            if (!isNullOrUndefined(this.parent.taskFields.duration)) {
                if (duration === 0) {
                    isMilestone = true;
                }
            } else if (
                startDate &&
                endDate &&
                new Date(startDate).getTime() === new Date(endDate).getTime()
            ) {
                isMilestone = true;
            }
            const previousData: IGanttData = this.parent.previousRecords && this.parent.previousRecords[ganttProps.uniqueID as string];
            if (previousData && previousData.ganttProperties && !isNullOrUndefined(previousData.ganttProperties.isMilestone)) {
                const prevStart: Date = previousData.ganttProperties.startDate;
                const isSameStart: boolean = startDate && prevStart && new Date(startDate).getTime() === new Date(prevStart).getTime();
                if (!previousData.ganttProperties.isMilestone && isMilestone && (isSameStart || !prevStart)) {
                    isMilestone = true;
                } else {
                    isMilestone = false;
                }
            } else {
                isMilestone = false;
            }
        }
        return isMilestone;
    }

    protected isTaskbarMoved(data: IGanttData): boolean {
        let isMoved: boolean = false;
        const taskData: ITaskData = data.ganttProperties;
        const prevData: IGanttData = this.parent.previousRecords &&
            this.parent.previousRecords[data.uniqueID];
        if (prevData && prevData.ganttProperties) {
            const prevStart: Date = getValue('ganttProperties.startDate', prevData) as Date;
            const prevEnd: Date = getValue('ganttProperties.endDate', prevData) as Date;
            const prevDuration: number = getValue('ganttProperties.duration', prevData);
            const prevDurationUnit: string = getValue('ganttProperties.durationUnit', prevData);
            const keys: string[] = Object.keys(prevData.ganttProperties);
            if (keys.indexOf('startDate') !== -1 || keys.indexOf('endDate') !== -1 ||
                keys.indexOf('duration') !== -1 || keys.indexOf('durationUnit') !== -1) {
                if ((isNullOrUndefined(prevStart) && !isNullOrUndefined(taskData.startDate)) ||
                    (isNullOrUndefined(prevEnd) && !isNullOrUndefined(taskData.endDate)) ||
                    (isNullOrUndefined(taskData.startDate) && !isNullOrUndefined(prevStart)) ||
                    (isNullOrUndefined(taskData.endDate) && !isNullOrUndefined(prevEnd)) ||
                    (prevStart && prevStart.getTime() !== taskData.startDate.getTime())
                    || (prevEnd && prevEnd.getTime() !== taskData.endDate.getTime())
                    || (!isNullOrUndefined(prevDuration) && prevDuration !== taskData.duration)
                    || (!isNullOrUndefined(prevDuration) && prevDuration === taskData.duration &&
                        prevDurationUnit !== taskData.durationUnit)) {
                    isMoved = true;
                }
            }
        }
        return isMoved;
    }
}
