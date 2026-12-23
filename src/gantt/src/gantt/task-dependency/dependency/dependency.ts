import { IGanttData, ITaskData, IPredecessor } from '../../base/interface';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { TaskbarEdit } from '../../actions/taskbar-edit';
import { DependencyValidation } from './dependency-validation';

export class Dependency extends DependencyValidation {

    private validatedParentIds: string[] = [];
    public isValidatedParentTaskID: string;
    private storeId: string[] = [];
    public isChildRecordValidated: Set<string | number> = new Set();
    /**
     * Method to populate predecessor collections in records
     *
     * @returns {void} .
     * @private
     */
    public ensurePredecessorCollection(): void {
        const predecessorTasks: IGanttData[] = this.parent.predecessorsCollection;
        const flatData: IGanttData[] = this.parent.flatData;
        const flatDataMap: Map<string, IGanttData> = new Map();
        if (flatData != null)
        {
            for (const record of flatData) {
                flatDataMap.set(record.ganttProperties.rowUniqueID.toString(), record);
            }
        }
        const ids: string[] = this.parent.viewType === 'ResourceView' ? this.parent.getTaskIds() : this.parent.ids;
        const idsSet: Set<string> = new Set(ids);
        for (const ganttData of predecessorTasks) {
            if ((!ganttData.hasChildRecords && !this.parent.allowParentDependency) || this.parent.allowParentDependency) {
                this.ensurePredecessorCollectionHelper(ganttData, ganttData.ganttProperties, flatDataMap, idsSet);
            }
        }
    }
    /**
     * Returns true when the dependency propagation must be ignored because the link
     * would let an INACTIVE task drive an ACTIVE successor: an inactive task never
     * moves an active successor (Bryntum parity - moving an inactive task must not
     * reschedule active tasks).
     * All other combinations still validate:
     *   - inactive predecessor -> inactive successor: validated (both frozen,
     *     relationship preserved and re-checked on reactivation)
     *   - active predecessor -> inactive successor: validated (active task date
     *     changes propagate into linked inactive tasks, Bryntum parity)
     * The dependency record itself is always preserved.
     *
     * @param {IGanttData} predecessor .
     * @param {IGanttData} successor .
     * @returns {boolean} True when propagation must be skipped.
     * @private
     */
    private isInActiveLink(predecessor: IGanttData, successor: IGanttData): boolean {
        if (!this.parent.inactiveTaskModule) {
            return false;
        }
        return predecessor && predecessor.ganttProperties.isInactive === true &&
            successor && successor.ganttProperties.isInactive !== true;
    }
    /**
     * Method to validate date of tasks with predecessor values for all records
     *
     * @param {Map<string, IGanttData>} flatDataCollection .
     * @returns {void} .
     * @private
     */
    public updatedRecordsDateByPredecessor(flatDataCollection: Map<string, IGanttData> = null): void {
        if (!this.parent.autoCalculateDateScheduling ||
            (this.parent.isLoad && this.parent.treeGrid.loadChildOnDemand && this.parent.taskFields.hasChildMapping)) {
            return;
        }
        const flatData: IGanttData[] = this.parent.flatData;
        const totLength: number = flatData.length;
        if (totLength === 0) {
            return;
        }
        if (isNullOrUndefined(flatDataCollection)) {
            flatDataCollection = new Map<string, IGanttData>();
            for (const record of flatData) {
                flatDataCollection.set(record.ganttProperties.rowUniqueID.toString(), record);
            }
        }
        const parentsToUpdate: Set<string> = new Set<string>();
        const isProjectView: boolean = this.parent.viewType === 'ProjectView';
        const allowParentDependency: boolean = this.parent.allowParentDependency;
        const validatedRecords: Set<string> = new Set<string>();
        for (let count: number = 0; count < totLength; count++) {
            const currentTask: IGanttData = flatData[count as number];
            const properties: ITaskData = currentTask.ganttProperties;
            if (!properties.predecessorsName) {
                continue;
            }
            const currentTaskKey: string = currentTask.ganttProperties.taskId.toString();
            if (!validatedRecords.has(currentTaskKey)) {
                this.validatePredecessorDates(currentTask, flatDataCollection);
            }
            if (currentTask.hasChildRecords && properties.startDate && allowParentDependency) {
                this.updateChildItems(currentTask);
            }
            const predecessorCollection: IPredecessor[] = properties.predecessor;
            if (predecessorCollection && predecessorCollection.length > 1) {
                const currentTaskId: string = currentTask.ganttProperties.taskId.toString();
                for (const predecessor of predecessorCollection) {
                    const validateRecord: IGanttData = isProjectView
                        ? flatDataCollection.get(predecessor.to)
                        : this.parent.connectorLineModule.getRecordByID(predecessor.to);
                    if (validateRecord && validateRecord.ganttProperties.taskId.toString() !== currentTaskId) {
                        if (!this.isInActiveLink(currentTask, validateRecord)) {
                            this.validatePredecessorDates(validateRecord, flatDataCollection);
                        }
                        validatedRecords.add(validateRecord.ganttProperties.taskId.toString());
                    }
                }
            }
            if (currentTask.parentItem || currentTask.hasChildRecords) {
                const parentId: string = currentTask.parentItem ? currentTask.parentItem.taskId : currentTask.ganttProperties.taskId;
                parentsToUpdate.add(parentId);
            }
        }
        if (!this.parent.isLoad) {
            parentsToUpdate.forEach((parentId: string) => {
                if (!parentsToUpdate.has(parentId)) {
                    return;
                }
                const parentRecord: IGanttData = isProjectView
                    ? flatDataCollection.get(parentId)
                    : this.parent.getRecordByID(parentId);
                if (parentRecord) {
                    this.traverseParents(parentRecord, true);
                }
            });
        }
        this.parent.dataOperation['processedParentItems'].clear();
    }
    public updateParentPredecessor (flatDataCollection: Map<string, IGanttData> = null): void  {
        if (flatDataCollection.size === 0) {
            this.parentPredecessors = [];
            return;
        }
        if (this.parent.enablePredecessorValidation)
        {
            const parentPredecessorLength: number = this.parentPredecessors.length;
            for (let i: number = parentPredecessorLength - 1; i >= 0; i--)
            {
                const item: IGanttData = this.parentPredecessors[i as number];
                this.validatePredecessorDates(item, flatDataCollection);
                if (item.ganttProperties.startDate) {
                    this.updateChildItems(item);
                }
            }
        }
    }
    private validateAllChildPredecessorsWithUpdate(record: IGanttData): void {
        const stack: IGanttData[] = [];
        // Start from all direct children
        for (let i: number = record.childRecords.length - 1; i >= 0; i--) {
            stack.push(record.childRecords[i as number]);
        }
        while (stack.length > 0) {
            const currentChild: IGanttData = stack.pop()!;
            const ganttProp: ITaskData = currentChild.ganttProperties;
            // === YOUR ORIGINAL CHECK — PRESERVED 100% ===
            if (this.isChildRecordValidated.has(ganttProp.taskId)) {
                continue; // skip, already processed
            }
            this.isChildRecordValidated.add(ganttProp.taskId);
            // === YOUR ORIGINAL PREDECESSOR LOGIC — PRESERVED ===
            if (ganttProp.predecessor && ganttProp.predecessor.length > 0) {
                for (let j: number = 0; j < ganttProp.predecessor.length; j++) {
                    const pred: IPredecessor = ganttProp.predecessor[j as number];
                    let linkedTaskId: string;
                    if (pred.to !== record.ganttProperties.taskId.toString()) {
                        linkedTaskId = pred.to;
                    } else {
                        linkedTaskId = pred.from;
                    }
                    const childRec: IGanttData = this.parent.getRecordByID(linkedTaskId);
                    if (childRec) {
                        {
                            this.validatePredecessor(childRec, [], '');
                            // === YOUR ORIGINAL updateChildItems CALL — PRESERVED ===
                            if (childRec.hasChildRecords && this.parent.editModule['editedRecord'].hasChildRecords) {
                                this.updateChildItems(childRec);
                            }
                            // === YOUR ORIGINAL assignment — PRESERVED ===
                            this.isValidatedParentTaskID = childRec.ganttProperties.taskId;
                        }
                    }
                }
            }
            // === PUSH NEXT LEVEL CHILDREN — THIS MAKES IT WORK FOR ALL LEVELS ===
            if (currentChild.hasChildRecords) {
                for (let i: number = currentChild.childRecords.length - 1; i >= 0; i--) {
                    stack.push(currentChild.childRecords[i as number]);
                }
            }
        }
    }
    /**
     *
     * @param {IGanttData} childGanttRecord .
     * @param {IPredecessor[]} previousValue .
     * @param {string} validationOn .
     * @returns {void} .
     * @private
     */
    public validatePredecessor(childGanttRecord: IGanttData, previousValue: IPredecessor[], validationOn: string): void {
        if (!this.parent.isInPredecessorValidation) {
            return;
        }
        if (!childGanttRecord.ganttProperties.predecessor) {
            return;
        }
        const isResourceView: boolean = this.parent.viewType === 'ResourceView';
        const editedRecord: IGanttData = this.parent.editModule['editedRecord'];
        const taskBarModule: TaskbarEdit = this.parent.editModule.taskbarEditModule;
        const ganttProp: IGanttData = taskBarModule ? taskBarModule.taskBarEditRecord : undefined;
        const predecessorsCollection: IPredecessor[] = childGanttRecord.ganttProperties.predecessor;
        const currentTaskId: string = isResourceView
            ? childGanttRecord.ganttProperties.taskId.toString()
            : childGanttRecord.ganttProperties.rowUniqueID.toString();
        const predecessors: IPredecessor[] = predecessorsCollection.filter((data: IPredecessor) => data.to === currentTaskId);
        const successors: IPredecessor[] = predecessorsCollection.filter((data: IPredecessor) => data.from === currentTaskId);
        const updateParentSet: Set<string> = new Set(
            this.parent.editModule['updateParentRecords'].map((r: IGanttData) => r.uniqueID)
        );
        const visitedPairs: Set<string> = new Set();
        let parentGanttRecord: IGanttData;
        let record: IGanttData;
        for (let i: number = 0; i < predecessors.length; i++) {
            const predecessor: IPredecessor = predecessors[i as number];
            parentGanttRecord = this.parent.connectorLineModule.getRecordByID(predecessor.from);
            record = this.parent.connectorLineModule.getRecordByID(predecessor.to);
            // Add parents to update list (using Set to avoid duplicates)
            this.updateParentCollection(record, parentGanttRecord, updateParentSet);
            // ProjectView fallback (unchanged logic)
            if (this.parent.viewType === 'ProjectView' && this.parent.allowTaskbarDragAndDrop &&
                !(record == null && parentGanttRecord == null)) {
                if (record == null) {
                    record = this.getRecord(parentGanttRecord, record, predecessor);
                }
                if (parentGanttRecord == null) {
                    parentGanttRecord = this.getRecord(parentGanttRecord, record, predecessor);
                }
            }

            this.parent.isValidationEnabled =
                this.parent.isInPredecessorValidation && (record.ganttProperties.isAutoSchedule);
            const id: string = isResourceView
                ? childGanttRecord.ganttProperties.taskId
                : childGanttRecord.ganttProperties.rowUniqueID;
            if ((id.toString() === predecessor.to || id.toString() === predecessor.from) &&
                (!validationOn || validationOn === 'predecessor')) {
                const parentId: string = parentGanttRecord && parentGanttRecord.ganttProperties ?
                    String(parentGanttRecord.ganttProperties.taskId) : 'null';
                const childId: string = record && record.ganttProperties ? String(record.ganttProperties.taskId) : 'null';
                const pairKey: string = parentId + '_' + childId;
                if (!visitedPairs.has(pairKey)) {
                    visitedPairs.add(pairKey);
                    this.handleTaskUpdate(parentGanttRecord, record);
                }
                if (editedRecord && editedRecord.hasChildRecords && !editedRecord.parentItem) {
                    this.isValidatedParentTaskID = record.ganttProperties.taskId;
                }
            }
        }
        for (let i: number = 0; i < successors.length; i++) {
            const successor: IPredecessor = successors[i as number];
            parentGanttRecord = this.parent.connectorLineModule.getRecordByID(successor.from);
            record = this.parent.connectorLineModule.getRecordByID(successor.to);
            this.updateParentCollection(record, parentGanttRecord, updateParentSet);
            // ProjectView fallback (identical logic)
            if (this.parent.viewType === 'ProjectView' && this.parent.allowTaskbarDragAndDrop &&
                !(record == null && parentGanttRecord == null)) {
                if (record == null) {
                    record = this.getRecord(parentGanttRecord, record, successor);
                }
                if (parentGanttRecord == null) {
                    parentGanttRecord = this.getRecord(parentGanttRecord, record, successor);
                }
            }
            this.parent.isValidationEnabled =
                this.parent.isInPredecessorValidation && (record.ganttProperties.isAutoSchedule);
            if (validationOn !== 'predecessor' && this.parent.isValidationEnabled) {
                const parentId: string = parentGanttRecord && parentGanttRecord.ganttProperties ?
                    String(parentGanttRecord.ganttProperties.taskId) : 'null';
                const childId: string = record && record.ganttProperties ? String(record.ganttProperties.taskId) : 'null';
                const pairKey: string = parentId + '_' + childId;
                if (!visitedPairs.has(pairKey)) {
                    visitedPairs.add(pairKey);
                    this.handleTaskUpdate(parentGanttRecord, record);
                }
                if (editedRecord && record) {
                    const rootParent: IGanttData = parentGanttRecord.parentItem
                        ? this.getRootParent(parentGanttRecord)
                        : null;
                    if (record.hasChildRecords &&
                        (!editedRecord.hasChildRecords ||
                            (!record.parentItem &&
                                (!rootParent || rootParent.ganttProperties.taskId === editedRecord.ganttProperties.taskId))) &&
                        this.isValidatedParentTaskID !== record.ganttProperties.taskId) {
                        this.updateChildItems(record);
                        this.validateAllChildPredecessorsWithUpdate(record);
                        this.isValidatedParentTaskID = record.ganttProperties.taskId;
                    }
                    if (editedRecord.hasChildRecords && !editedRecord.parentItem) {
                        this.isValidatedParentTaskID = record.ganttProperties.taskId;
                    }
                }
            }
            else if (!record.ganttProperties.isAutoSchedule && this.parent.updateOffsetOnTaskbarEdit) {
                this.validatedOffsetIds = [];
                this.calculateOffset(record);
            }

            // Expanded check & recursion
            if ((parentGanttRecord.expanded === false || record.expanded === false) && record) {
                this.validatePredecessor(record, undefined, 'successor');
                continue;
            }
            if (record) {
                if (this.parent.editModule.isFirstCall) {
                    const taskIdsForView: string[] = isResourceView ? this.parent.getTaskIds() : this.parent.ids;
                    this.storeId = [...taskIdsForView];
                    this.parent.editModule.isFirstCall = false;
                }

                if (this.storeId) {
                    const idAsString: string = (record as any)[this.parent.taskFields.id].toString();
                    const searchId: string = isResourceView ? `T${idAsString}` : idAsString;
                    const index: number = this.storeId.indexOf(searchId);
                    if (index !== -1) {
                        this.storeId.splice(index, 1);
                        this.validatePredecessor(record, undefined, 'successor');
                    }
                }
                else {
                    this.validatePredecessor(record, undefined, 'successor');
                }
            }
        }
        if (record && !record.hasChildRecords && record.parentItem &&
            !this.validatedParentIds.indexOf(record.parentItem.taskId)) {
            this.validatedParentIds.push(record.parentItem.taskId);
        }
        let validUpdate: boolean = true;
        if (record && record.hasChildRecords &&
            this.validatedParentIds.indexOf(record.ganttProperties.taskId.toString())) {
            validUpdate = false;
        }
        if (validUpdate && record) {
            if (record.ganttProperties.taskId !== this.isValidatedParentTaskID && ganttProp) {
                if (taskBarModule.taskBarEditAction !== 'ParentDrag' &&
                    taskBarModule.taskBarEditAction !== 'ChildDrag') {
                    if (!ganttProp.hasChildRecords && record.hasChildRecords) {
                        this.updateChildItems(record);
                        this.isValidatedParentTaskID = record.ganttProperties.taskId;
                    }
                }
                if (record.parentItem) {
                    this.parent.dataOperation.updateParentItems(record, true);
                    const parentData: IGanttData = this.parent.getParentTask(record.parentItem);
                    if (this.storeId && parentData.ganttProperties.predecessor && parentData.ganttProperties.predecessor.length > 0) {
                        const parentIdStr: string = parentData[this.parent.taskFields.id].toString();
                        const index: number = this.storeId.indexOf(parentIdStr);
                        if (index !== -1) {
                            for (let i: number = 0; i < parentData.ganttProperties.predecessor.length; i++) {
                                const pred: IPredecessor = parentData.ganttProperties.predecessor[i as number];
                                if (pred.to !== parentData.ganttProperties.taskId.toString()) {
                                    const childRec: IGanttData = this.parent.flatData[
                                        this.parent.ids.indexOf(pred.to)
                                    ];
                                    if (childRec && childRec.parentItem) {
                                        this.validateChildGanttRecord(record, childRec);
                                    }
                                }
                            }
                        }
                    }
                }
            }
            else if (record.hasChildRecords &&
                this.isValidatedParentTaskID !== record.ganttProperties.taskId &&
                !ganttProp) {
                this.updateChildItems(record);
                this.isValidatedParentTaskID = record.ganttProperties.taskId;
            }
        }
    }
}
