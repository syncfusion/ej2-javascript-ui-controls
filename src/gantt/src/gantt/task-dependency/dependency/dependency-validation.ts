import { IGanttData, ITaskData, IPredecessor, ITaskSegment, IParent } from '../../base/interface';
import { TaskFieldsModel } from '../../models/models';
import { isScheduledTask } from '../../base/utils';
import { getValue, isNullOrUndefined } from '@syncfusion/ej2-base';
import { ConstraintType } from '../../base/enum';
import { DependencyCalculation } from './dependency-calculation';

export class DependencyValidation extends DependencyCalculation {

    private parentRecord: IParent[] = [];
    private parentIds: string[] = [];
    protected parentPredecessors: IGanttData[] = [];
    /**
     *
     * @param {IGanttData} ganttData .
     * @param {ITaskData} ganttProp .
     * @param {Map<string, IGanttData>} flatDataMap .
     * @param {Set<string>} idsSet .
     * @returns {void} .
     * @private
     */
    public ensurePredecessorCollectionHelper(ganttData: IGanttData, ganttProp: ITaskData,
                                             flatDataMap?: Map<string, IGanttData>,
                                             idsSet?: Set<string>): void {
        const predecessorVal: object[] | string | number | undefined = ganttProp.predecessorsName;
        if (predecessorVal && (typeof predecessorVal === 'string' || typeof predecessorVal === 'number')) {
            this.parent.setRecordValue('predecessor', this.calculatePredecessor(predecessorVal, ganttData, flatDataMap, idsSet), ganttProp, true);
        } else if (predecessorVal && typeof predecessorVal === 'object' && predecessorVal.length) {
            const preValues: IPredecessor[] = [];
            for (let c: number = 0; c < predecessorVal.length; c++) {
                const predecessorItem: object = predecessorVal[c as number];
                const preValue: IPredecessor = {};
                preValue.from = getValue('from', predecessorItem) ? getValue('from', predecessorItem) : predecessorVal[c as number];
                preValue.to = getValue('to', predecessorItem) ? getValue('to', predecessorItem) : ganttProp.rowUniqueID;
                preValue.type = getValue('type', predecessorItem) ? getValue('type', predecessorItem) : 'FS';
                // RESTRICTION CHECK: Skip if dependency type is not listed in `allowedDependencyTypes` on initial load time with dependency object type data mapping case
                if (this.isAllowedDependencyActive() && !this.isAllowedDependencyType(preValue.type)) {
                    continue;
                }
                const offsetUnits: Record<string, unknown> = getValue('offset', predecessorItem);
                if (isNullOrUndefined(offsetUnits)) {
                    preValue.offset = 0;
                    if (!isNullOrUndefined(this.parent.durationUnit)) {
                        preValue.offsetUnit = this.parent.durationUnit.toLocaleLowerCase();
                    }
                } else if (typeof offsetUnits === 'string') {
                    const tempOffsetUnits: { duration: number, durationUnit: string } = this.getOffsetDurationUnit(
                        getValue('offset', predecessorItem));
                    preValue.offset = tempOffsetUnits.duration;
                    preValue.offsetUnit = tempOffsetUnits.durationUnit;
                } else {
                    preValue.offset = parseFloat(offsetUnits.toString());
                    if (!isNullOrUndefined(this.parent.durationUnit)) {
                        preValue.offsetUnit = this.parent.durationUnit.toLocaleLowerCase();
                    }
                }
                const isOwnParent: boolean = this.checkIsParent(preValue.from.toString());
                if (!isOwnParent) {
                    preValues.push(preValue);
                }
            }
            this.parent.setRecordValue('predecessor', preValues, ganttProp, true);
        }
        this.parent.setRecordValue('predecessorsName', this.getPredecessorStringValue(ganttData), ganttProp, true);
        this.parent.setRecordValue(
            'taskData.' + this.parent.taskFields.dependency,
            ganttProp.predecessorsName,
            ganttData);
        this.parent.setRecordValue(
            this.parent.taskFields.dependency,
            ganttProp.predecessorsName,
            ganttData);
    }
    /**
     * Get predecessor collection object from predecessor string value
     *
     * @param {string | number} predecessorValue .
     * @param {IGanttData} ganttRecord .
     * @param {Map<string, IGanttData>} flatDataMap .
     * @param {Set<string>} idsSet .
     * @returns {IPredecessor[]} .
     * @private
     */
    public calculatePredecessor(predecessorValue: string | number, ganttRecord?: IGanttData,
                                flatDataMap?: Map<string, IGanttData>,
                                idsSet?: Set<string>): IPredecessor[] {
        const predecessor: string = predecessorValue.toString();
        const collection: IPredecessor[] = [];
        const parentRecords: IGanttData[] = [];
        const isResourceView: boolean = this.parent.viewType === 'ResourceView';
        const isProjectView: boolean = this.parent.viewType === 'ProjectView';
        const allowParentDependency: boolean = this.parent.allowParentDependency;
        const ids: string[] = isResourceView ? this.parent.getTaskIds() : this.parent.ids;
        const effectiveIdsSet: Set<string> = idsSet || new Set(ids);
        const targetId: string = isResourceView
            ? ganttRecord.ganttProperties.taskId.toString()
            : ganttRecord.ganttProperties.rowUniqueID.toString();
        const guidRegex: RegExp = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
        const alphaRegex: RegExp = /[A-Za-z]/;
        const validTypes: Set<string> = new Set(['FS', 'FF', 'SF', 'SS']);
        const predecessorParts: string[] = predecessor.replace(/\s+/g, '').split(',');
        for (const el of predecessorParts) {
            const result: {
                match: string[];
                predecessorText: string;
                offsetValue: string;
                values: string[];
            } = this.processPredecessorElement(
                el, effectiveIdsSet, isResourceView, guidRegex, alphaRegex, validTypes
            );
            if (!result) {
                continue;
            }
            const { match, predecessorText, offsetValue, values } = result;
            // RESTRICTION CHECK: Skip if dependency type is not listed in `allowedDependencyTypes` on initial load time with dependency string/number format data mapping case
            if (this.isAllowedDependencyActive() && !this.isAllowedDependencyType(predecessorText)) {
                continue;
            }
            const predecessorRecord: IGanttData = this.getPredecessorRecord(match[0], flatDataMap);
            if (this.shouldSkipUnscheduledPredecessor(predecessorRecord)) {
                continue;
            }
            const tempOffset: string = values.length > 1 ? offsetValue + values[1] : '0';
            const offsetUnits: {
                duration: number;
                durationUnit: string;
            } = this.getOffsetDurationUnit(tempOffset);
            const obj: IPredecessor = {
                from: match[0],
                type: predecessorText,
                isDrawn: false,
                to: targetId,
                offsetUnit: offsetUnits.durationUnit,
                offset: offsetUnits.duration
            };
            if (!allowParentDependency) {
                if (!this.checkIsParent(match[0])) {
                    collection.push(obj);
                }
            } else {
                this.handleParentDependency(obj, collection, parentRecords, flatDataMap, isProjectView);
            }
        }
        this.handleUndoRedoParentRecords(parentRecords);
        return this.removeDuplicatePredecessors(collection);
    }
    /**
     * To validate task date values with dependency
     *
     * @param {IGanttData} ganttRecord .
     * @param {Map<string, IGanttData>} flatDataCollection .
     * @returns {void} .
     * @private
     */
    public validatePredecessorDates(ganttRecord: IGanttData, flatDataCollection: Map<string, IGanttData> = null): void {
        const predecessorsCollection: IPredecessor[] = ganttRecord.ganttProperties.predecessor;
        if (!predecessorsCollection || predecessorsCollection.length === 0) {
            return;
        }
        const isResourceView: boolean = this.parent.viewType === 'ResourceView';
        const isProjectView: boolean = this.parent.viewType === 'ProjectView';
        const allowParentDependency: boolean = this.parent.allowParentDependency;
        const allowTaskbarDragAndDrop: boolean = this.parent.allowTaskbarDragAndDrop;
        const validateManualTasks: boolean = this.parent.validateManualTasksOnLinking;
        const isLoad: boolean = this.parent.isLoad;
        const hasValidFlatData: boolean = isProjectView && !isNullOrUndefined(flatDataCollection);
        const currentTaskId: string = isResourceView
            ? ganttRecord.ganttProperties.taskId.toString()
            : ganttRecord.ganttProperties.rowUniqueID.toString();
        const predecessors: IPredecessor[] = predecessorsCollection.filter((data: IPredecessor) =>
            data.to === currentTaskId
        );
        if (predecessors.length === 0) {
            return;
        }
        const predecessor: IPredecessor = predecessors[0];
        let parentGanttRecord: IGanttData;
        let record: IGanttData;
        let originalStartDate: Date | null = null;
        let originalEndDate: Date | null = null;
        if (hasValidFlatData) {
            parentGanttRecord = flatDataCollection.get(predecessor.from);
            record = flatDataCollection.get(predecessor.to);
        } else {
            parentGanttRecord = this.parent.connectorLineModule.getRecordByID(predecessor.from);
            record = this.parent.connectorLineModule.getRecordByID(predecessor.to);
        }
        const taskFields: TaskFieldsModel = this.parent.taskFields;
        if (this.parent.autoCalculateDateScheduling && this.parent.isLoad) {
            // Resolve and store original start date with working time applied
            if (record && record[taskFields.startDate]) {
                const naiveStartDate: Date = record[taskFields.startDate];
                this.parent.dataOperation['resolveAndApplyWorkingTimes'](naiveStartDate);
                originalStartDate = new Date(naiveStartDate.getTime());
            }
            // Resolve and store original end date with working time applied
            if (record && record[taskFields.endDate]) {
                const naiveEndDate: Date = record[taskFields.endDate];
                this.parent.dataOperation['resolveAndApplyWorkingTimes'](null, naiveEndDate);
                originalEndDate = new Date(naiveEndDate.getTime());
            }
        }
        if (allowParentDependency && parentGanttRecord && parentGanttRecord.hasChildRecords) {
            this.parent.dataOperation.updateParentItems(parentGanttRecord);
        }
        if (isProjectView && allowTaskbarDragAndDrop) {
            if (isNullOrUndefined(record)) {
                const index: number = this.parent.editModule.taskbarEditModule.previousIds.indexOf(predecessor.to);
                if (index !== -1) {
                    record = this.parent.editModule.taskbarEditModule.previousFlatData[index as number];
                }
            } else if (isNullOrUndefined(parentGanttRecord)) {
                const index: number = this.parent.editModule.taskbarEditModule.previousIds.indexOf(predecessor.from);
                if (index !== -1) {
                    parentGanttRecord = this.parent.editModule.taskbarEditModule.previousFlatData[index as number];
                }
            }
        }
        if (allowParentDependency && isLoad &&
            this.parentPredecessors.indexOf(ganttRecord) === -1 &&
            (ganttRecord.hasChildRecords || (record && record.hasChildRecords))) {
            this.parentPredecessors.push(ganttRecord);
        }
        if (this.parent.predecessorModule && this.parent.predecessorModule['isInActiveLink'](parentGanttRecord, record)) {
            // Dependency is preserved, but scheduling is neutral across the active-inactive boundary.
            return;
        }
        if (record && (record.ganttProperties.isAutoSchedule || validateManualTasks)) {
            this.validateChildGanttRecord(parentGanttRecord, record, flatDataCollection, predecessors);
        }
        else if (record) {
            if (this.parent.inactiveTaskModule) {
                this.parent.inactiveTaskModule.captureDateSnapshot(record);
            }
        }
        // Auto-schedule validation: check if dates were adjusted due to working time rules
        if (this.parent.autoCalculateDateScheduling && this.parent.isLoad &&
            isNullOrUndefined(record[taskFields.constraintDate]) &&
            (
                (record[taskFields.startDate] && originalStartDate &&
                originalStartDate.getTime() !== record[taskFields.startDate].getTime()) ||
                (record[taskFields.endDate] && originalEndDate &&
                originalEndDate.getTime() !== record[taskFields.endDate].getTime())
            )
        ) {
            this.parent.dataOperation['validatedGanttData'].set(record.ganttProperties.taskId, record);
        }
    }
    /**
     * Method to validate task with predecessor
     *
     * @param {IGanttData} parentGanttRecord .
     * @param {IGanttData} childGanttRecord .
     * @param {Map<string, IGanttData>} flatDataCollection .
     * @param {IPredecessor[]} childPredecessorCollection .
     * @returns {void} .
     */
    protected validateChildGanttRecord(parentGanttRecord: IGanttData, childGanttRecord: IGanttData,
                                       flatDataCollection: Map<string, IGanttData> = null,
                                       childPredecessorCollection?: IPredecessor[]): void {
        if (this.parent.editedPredecessorRecords.indexOf(childGanttRecord) !== -1) {
            return;
        }
        if (this.parent.predecessorModule && this.parent.predecessorModule['isInActiveLink'](parentGanttRecord, childGanttRecord)) {
            // Dependency is preserved, but scheduling is neutral across the active-inactive boundary.
            return;
        }
        if (parentGanttRecord && isNullOrUndefined(isScheduledTask(parentGanttRecord.ganttProperties))) {
            return;
        }
        if (childGanttRecord && isNullOrUndefined(isScheduledTask(childGanttRecord.ganttProperties))) {
            return;
        }
        const isInPredecessorValidation: boolean = this.parent.isInPredecessorValidation;
        const validateManualTasks: boolean = this.parent.validateManualTasksOnLinking;
        const childRecordProperty: ITaskData = childGanttRecord.ganttProperties;
        if (!isInPredecessorValidation || !(childRecordProperty.isAutoSchedule || validateManualTasks)) {
            return;
        }
        const isResourceView: boolean = this.parent.viewType === 'ResourceView';
        const taskFields: TaskFieldsModel = this.parent.taskFields;
        const hasConstraintFields: string = taskFields.constraintDate && taskFields.constraintType;
        const isLoad: boolean = this.parent.isLoad;
        const isFromOnPropertyChange: boolean = this.parent.isFromOnPropertyChange;
        const updateOffsetOnTaskbarEdit: boolean = this.parent.updateOffsetOnTaskbarEdit;
        const currentTaskId: string = isResourceView
            ? childRecordProperty.taskId.toString()
            : childRecordProperty.rowUniqueID.toString();
        let childPredecessor: IPredecessor[];
        if (!isNullOrUndefined(childPredecessorCollection)) {
            childPredecessor = childPredecessorCollection;
        } else {
            const predecessorsCollection: IPredecessor[] = childRecordProperty.predecessor;
            childPredecessor = predecessorsCollection.filter((data: IPredecessor) =>
                data.to === currentTaskId
            );
        }
        if (childPredecessor.length === 0 && this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed']) {
            if (parentGanttRecord.ganttProperties.predecessor.length > 0) {
                childPredecessor = parentGanttRecord.ganttProperties.predecessor
                    .filter((pred: IPredecessor) => pred.to === childGanttRecord.ganttProperties.taskId.toString());
            }
        }
        if (this.parent.inactiveTaskModule) {
            this.parent.inactiveTaskModule.captureDateSnapshot(childGanttRecord);
        }
        this.parent.isDependencyRescheduling = true;
        const startDate: Date = this.getPredecessorDate(childGanttRecord, childPredecessor, flatDataCollection);
        const isEndDateOnly: boolean = isNullOrUndefined(childRecordProperty.startDate) &&
            !isNullOrUndefined(childRecordProperty.endDate) && isNullOrUndefined(childRecordProperty.duration);
        // To handled for Task-1073024 issue-2
        if (!isEndDateOnly) {
            this.parent.setRecordValue('startDate', startDate, childRecordProperty, true);
            this.parent.dataOperation.updateMappingData(childGanttRecord, 'startDate');
            if (hasConstraintFields && updateOffsetOnTaskbarEdit) {
                this.calculateOffset(childGanttRecord);
            }
            const segments: ITaskSegment[] = childRecordProperty.segments;
            if (isNullOrUndefined(segments) || segments.length === 0) {
                this.dateValidateModule.calculateEndDate(childGanttRecord);
            }
        }
        this.parent.dataOperation.updateWidthLeft(childGanttRecord);
        this.parent.isDependencyRescheduling = false;
        if (!isLoad && !isFromOnPropertyChange && childGanttRecord.parentItem &&
            isInPredecessorValidation &&
            this.parent.getParentTask(childGanttRecord.parentItem).ganttProperties.isAutoSchedule) {
            const parentUniqueID: string = childGanttRecord.parentItem.uniqueID;
            if (this.parentIds.indexOf(parentUniqueID) === -1) {
                this.parentIds.push(parentUniqueID);
                this.parentRecord.push(childGanttRecord.parentItem);
            }
        }
        if (hasConstraintFields) {
            const constraintType: ConstraintType = childRecordProperty.constraintType;
            const startDate: Date = childRecordProperty.startDate;
            const endDate: Date = childRecordProperty.endDate;
            const constraintDate: Date = this.getConstraintDate(constraintType, startDate, endDate, childRecordProperty.constraintDate);
            this.parent.setRecordValue('constraintDate', constraintDate, childRecordProperty, true);
            if (this.parent.autoCalculateDateScheduling && this.parent.isLoad && childRecordProperty.constraintDate &&
                startDate.getTime() !== childRecordProperty.constraintDate.getTime()) {
                this.parent.dataOperation['validatedGanttData'].set(childGanttRecord.ganttProperties.taskId, childGanttRecord);
            }
            this.parent.dataOperation.updateMappingData(childGanttRecord, 'constraintDate');
        }
        this.parent.isDependencyRescheduling = false;
    }
    /**
     * Handles the update logic for a task's dependency and validates whether child tasks should be updated.
     * It retrieves the previous start and end dates from the stored records to determine if dependency validation is required.
     * If predecessor updates are needed or offset updates are enabled, it triggers child task validation.
     *
     * @param {IGanttData} parentGanttRecord - The parent task whose dependencies are being evaluated.
     * @param {IGanttData} record - The current task being updated.
     * @returns {void}
     */
    protected handleTaskUpdate(parentGanttRecord: IGanttData, record: IGanttData): void {
        let previousStartDate: Date;
        let previousEndDate: Date;
        const previousRecord: IGanttData = this.parent.previousRecords[parentGanttRecord.uniqueID];
        let previousGanttProps: ITaskData;
        if (previousRecord && previousRecord['ganttProperties']) {
            previousGanttProps = previousRecord['ganttProperties'];
            if (this.parent.editModule.isDialogEditing) {
                previousStartDate = null;
                previousEndDate = null;
                this.parent.editModule.isDialogEditing = false;
            } else {
                previousStartDate = previousGanttProps['startDate'];
                previousEndDate = previousGanttProps['endDate'];
            }
        }
        const isPredecessorDrawn: boolean = previousGanttProps && 'predecessor' in previousGanttProps;
        const isUpdateSucessorTask: boolean = this.shouldUpdatePredecessor(
            parentGanttRecord,
            record,
            previousStartDate,
            previousEndDate,
            isPredecessorDrawn
        );
        if (this.parent.updateOffsetOnTaskbarEdit || isUpdateSucessorTask) {
            this.validateChildGanttRecord(parentGanttRecord, record);
            if (record.hasChildRecords && record.ganttProperties.isAutoSchedule) {
                this.updateChildItems(record);
            }
        }
    }
}
