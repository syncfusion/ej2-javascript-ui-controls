import { isNullOrUndefined, extend, setValue } from '@syncfusion/ej2-base';
import { Gantt } from '../base/gantt';
import { IGanttData, ITaskbarEditedEventArgs, ITaskData, IPredecessor, IDateSnapshot } from '../base/interface';

/**
 * The `InactiveTask` module handles the Inactive Task feature: it keeps tasks visible
 * while excluding them from scheduling calculations, critical path, resource workload
 * and parent aggregation. The feature is active only when this module is injected into
 * the Gantt component (`Gantt.Inject(InactiveTask)`) and `taskFields.inactiveState` is
 * mapped. Without injection the core Gantt behaviour is completely unchanged.
 */
export class InactiveTask {
    public parent: Gantt;

    /**
     * Constructor for the InactiveTask module.
     *
     * @param {Gantt} parent - Parent Gantt instance.
     * @private
     */
    constructor(parent?: Gantt) {
        this.parent = parent;
    }

    /**
     * Returns the module name of the module.
     *
     * @returns {string} The module name.
     * @private
     */
    public getModuleName(): string {
        return 'inactiveTask';
    }

    /**
     * To destroy the InactiveTask module.
     *
     * @returns {void} .
     * @private
     */
    public destroy(): void {
        return;
    }

    /**
     * Whether the feature is available on this Gantt instance: module injected AND
     * `taskFields.inactiveState` mapped. Every inactive-task touchpoint in the core
     * modules checks this single gate instead of duplicating the condition.
     *
     * @param {Gantt} parent - Parent Gantt instance.
     * @returns {boolean} True when the inactive task feature is active.
     * @private
     */
    public static isEnabled(parent: Gantt): boolean {
        return !isNullOrUndefined(parent && parent.inactiveTaskModule) &&
            !isNullOrUndefined(parent.taskFields && parent.taskFields.inactiveState);
    }

    /**
     * Updates the active/inactive state of a task programmatically.
     *
     * When a task is marked inactive it stays visible and its data is preserved, but it is
     * excluded from scheduling calculations, critical path and resource workload. The
     * change cascades through the hierarchy (parent/child synchronization) and is recorded
     * as a single atomic undo/redo transaction.
     *
     * @param {IGanttData | object} data - Task data or Gantt record to update.
     * @param {boolean} state - Boolean indicating inactive state (true = Inactive, false = Active).
     * @returns {void} .
     * @public
     */
    public changeTaskInactiveState(data: IGanttData | object, state: boolean): void {
        const parent: Gantt = this.parent;
        if (isNullOrUndefined(parent.taskFields.inactiveState) || isNullOrUndefined(data)) {
            return;
        }
        if (parent.undoRedoModule && parent.undoRedoModule['isUndoRedoPerformed']) {
            let undoRecord: IGanttData = null;
            const undoTaskId: string = (data as IGanttData).ganttProperties ?
                (data as IGanttData).ganttProperties.taskId :
                (data as object)[parent.taskFields.id];
            if (!isNullOrUndefined(undoTaskId)) {
                undoRecord = parent.getRecordByID(undoTaskId);
            }
            undoRecord = undoRecord ? undoRecord : (data as IGanttData);
            if (isNullOrUndefined(undoRecord) || isNullOrUndefined(undoRecord.ganttProperties)) {
                return;
            }
            const undoConnected: IGanttData[] = [];
            this.applyInactiveStateCore(undoRecord, state, undoConnected, true);
            if (state) {
                this.appendRestoredSuccessors(undoConnected);
            }
            for (let i: number = 0; i < undoConnected.length; i++) {
                parent.dataOperation.updateTaskData(undoConnected[i as number]);
                parent.dataOperation.updateWidthLeft(undoConnected[i as number]);
            }
            return;
        }
        let record: IGanttData = null;
        const taskId: string = (data as IGanttData).ganttProperties ?
            (data as IGanttData).ganttProperties.taskId :
            (data as object)[parent.taskFields.id];
        if (!isNullOrUndefined((data as IGanttData).uniqueID)) {
            // ResourceView clones share a taskId across resource rows; the uniqueID resolves the exact clone. ProjectView is unaffected (uniqueID present too).
            record = parent.getTaskByUniqueID((data as IGanttData).uniqueID);
        }
        if (isNullOrUndefined(record) && !isNullOrUndefined(taskId)) {
            record = parent.getRecordByID(taskId);
            // The ids array may hold rowUniqueIDs that do not align with flatData in ResourceView; guard against a mismatched resolution.
            if (record && String(record.ganttProperties.taskId) !== String(taskId)) {
                record = null;
            }
        }
        record = record ? record : (data as IGanttData);
        if (isNullOrUndefined(record) || isNullOrUndefined(record.ganttProperties)) {
            return;
        }
        if (record.ganttProperties.isInactive === state) {
            // No state change (e.g. checkbox double-click with the same value): the cell-save pipeline already showed the loading indicator, so it must be hidden here.
            parent['hideLoadingIndicator']();
            return;
        }
        const connectedRecords: IGanttData[] = [];
        const isFromEditDialogSave: boolean = parent.editModule && parent.editModule.dialogModule &&
            parent.editModule.dialogModule['isFromEditDialog'] === true &&
            parent.editModule.dialogModule['dialog'] != null;
        if (!isFromEditDialogSave && parent.undoRedoModule) {
            parent.undoRedoModule['createUndoCollection']();
            const action: Object = {};
            action['action'] = 'CellEditing';
            action['editedColumn'] = parent.taskFields.inactiveState;
            action['modifiedRecords'] = [];
            parent.undoRedoModule['getUndoCollection'][parent.undoRedoModule['getUndoCollection'].length - 1] = action;
        }
        if (!isFromEditDialogSave) {
            parent.initiateEditAction(true);
        }
        this.applyInactiveState(record, state, connectedRecords);
        if (state) {
            this.appendRestoredSuccessors(connectedRecords);
        }
        for (let i: number = 0; i < connectedRecords.length; i++) {
            if (parent.editedRecords.indexOf(connectedRecords[i as number]) === -1) {
                parent.editedRecords.push(connectedRecords[i as number]);
            }
        }
        if (!isFromEditDialogSave && parent.undoRedoModule && parent.undoRedoModule['getUndoCollection'].length > 0) {
            const undoAction: Object = parent.undoRedoModule['getUndoCollection'][parent.undoRedoModule['getUndoCollection'].length - 1];
            undoAction['connectedRecords'] = extend([], [], connectedRecords, true);
            for (let m: number = 0; m < (undoAction['connectedRecords'] as IGanttData[]).length; m++) {
                (undoAction['connectedRecords'][m as number] as any).undoConnectedRecords = true;
            }
            for (let i: number = 0; i < connectedRecords.length; i++) {
                const oldRecord: IGanttData = parent.previousFlatData.filter((data: IGanttData) => {
                    return data.ganttProperties.taskId === connectedRecords[i as number].ganttProperties.taskId;
                })[0];
                if (oldRecord && undoAction['modifiedRecords'].indexOf(oldRecord) === -1) {
                    (undoAction['modifiedRecords'] as Object[]).push(oldRecord);
                }
            }
        }
        const editedArgs: ITaskbarEditedEventArgs = {};
        editedArgs.action = 'CellEditing';
        editedArgs.data = record;
        if (parent.autoCalculateDateScheduling && parent.predecessorModule) {
            for (let i: number = 0; i < connectedRecords.length; i++) {
                const reactivatedRecord: IGanttData = connectedRecords[i as number];
                if (reactivatedRecord.ganttProperties.predecessor &&
                    reactivatedRecord.ganttProperties.predecessor.length > 0) {
                    if (!state && !this.hasActiveScheduledPredecessor(reactivatedRecord)) {
                        this.restoreSuccessorFromSnapshot(reactivatedRecord, null, null, connectedRecords);
                    }
                    parent.predecessorModule.validatePredecessor(reactivatedRecord, [], '');
                }
            }
            // An active task drives its successors (active -> active and active -> inactive links are validated; inactive -> active is neutral),
            // so re-validate them and follow the chain, e.g. a reactivated task whose active successor was previously unlinked from its schedule.
            const visited: IGanttData[] = [];
            for (let i: number = 0; i < connectedRecords.length; i++) {
                const source: IGanttData = connectedRecords[i as number];
                if (visited.indexOf(source) !== -1) {
                    continue;
                }
                visited.push(source);
                const links: IPredecessor[] = source.ganttProperties.predecessor || [];
                const sourceId: string = parent.viewType === 'ResourceView'
                    ? String(source.ganttProperties.taskId) : String(source.ganttProperties.rowUniqueID);
                for (let j: number = 0; j < links.length; j++) {
                    if (links[j as number].from !== sourceId || source.ganttProperties.isInactive === true) {
                        continue;
                    }
                    const successor: IGanttData = parent.connectorLineModule.getRecordByID(links[j as number].to);
                    if (successor && successor !== source && visited.indexOf(successor) === -1) {
                        parent.predecessorModule.validatePredecessor(successor, [], '');
                        parent.dataOperation.updateWidthLeft(successor);
                        if (connectedRecords.indexOf(successor) === -1) {
                            connectedRecords.push(successor);
                        }
                        if (parent.editedRecords.indexOf(successor) === -1) {
                            parent.editedRecords.push(successor);
                        }
                    }
                }
            }
            // Dependency validation may have moved children after the cascade; re-aggregate every affected summary.
            for (let i: number = connectedRecords.length - 1; i >= 0; i--) {
                if (connectedRecords[i as number].parentItem) {
                    parent.dataOperation.updateParentItems(connectedRecords[i as number]);
                }
            }
        }
        if (isFromEditDialogSave) {
            for (let i: number = 0; i < connectedRecords.length; i++) {
                parent.dataOperation.updateTaskData(connectedRecords[i as number]);
                parent.dataOperation.updateWidthLeft(connectedRecords[i as number]);
            }
            return;
        }
        if (parent.editModule) {
            parent.editModule.initiateSaveAction(editedArgs);
        } else {
            for (let i: number = 0; i < connectedRecords.length; i++) {
                parent.dataOperation.updateTaskData(connectedRecords[i as number]);
                parent.dataOperation.updateWidthLeft(connectedRecords[i as number]);
            }
            parent['hideLoadingIndicator']();
        }
    }

    /**
     * Updates the active or inactive state of tasks using their task IDs.
     *
     * For each item in the collection, the specified inactive state is applied to the corresponding task.
     *
     * @param {{id: (number|string), isInActive: boolean}[]} data - Collection of task IDs and inactive states.
     * @returns {void}
     * @public
     */
    public updateInActiveTaskStateByID(
        data: Array<{ id: number | string, isInActive: boolean }>): void {
        const parent: Gantt = this.parent;
        if (isNullOrUndefined(data) || !data.length) {
            return;
        }
        for (let i: number = 0; i < data.length; i++) {
            const item: { id: number | string, isInActive: boolean } = data[i as number];
            if (isNullOrUndefined(item) || isNullOrUndefined(item.id)) {
                continue;
            }
            const record: object = {};
            setValue(parent.taskFields.id as string, item.id, record);
            setValue(parent.taskFields.inactiveState as string, item.isInActive, record);
            this.changeTaskInactiveState(record, item.isInActive);
        }
    }

    /**
     * Applies the inactive state on a record and cascades through the hierarchy.
     *
     * ProjectView rules:
     * Rule 1: parent deactivated -> all descendants deactivated.
     * Rule 2: parent reactivated -> all descendants reactivated (scheduling validation re-runs through the save pipeline).
     * Rule 3: a reactivated child changes ONLY itself - the parent and siblings stay inactive until the parent is explicitly unchecked.
     * Rule 4: parent state derives from children only on deactivation - inactive when every child becomes inactive.
     *
     * ResourceView: resource parent rows are not editable, so the parent state is
     * derived from its children in both directions (all children inactive -> parent
     * inactive; any child active -> parent active).
     *
     * @param {IGanttData} record - The record to update.
     * @param {boolean} state - The inactive state to apply.
     * @param {IGanttData[]} connectedRecords - Collects every record touched by the cascade.
     * @returns {void} .
     * @private
     */
    public applyInactiveState(record: IGanttData, state: boolean, connectedRecords: IGanttData[]): void {
        this.applyInactiveStateCore(record, state, connectedRecords, false);
    }

    /**
     * Applies the inactive state to a task and updates related parent and child tasks.
     *
     * When a parent task is updated, the same state is cascaded to its children.
     * When a child task is updated, the parent and ancestor tasks are derived or
     * activated as needed based on the current hierarchy state.
     *
     * @param {IGanttData} record - Task record to update.
     * @param {boolean} state - Inactive state to apply.
     * @param {IGanttData[]} connectedRecords - Collection of updated records.
     * @param {boolean} isFromCascade - Indicates whether the call is part of a child cascade operation.
     * @param {boolean} fromDerivation - Indicates whether the update originated from parent state derivation.
     * @returns {void}
     * @private
     */
    public applyInactiveStateCore(record: IGanttData, state: boolean, connectedRecords: IGanttData[],
                                  isFromCascade: boolean, fromDerivation?: boolean): void {
        const parent: Gantt = this.parent;
        if (isNullOrUndefined(record) || isNullOrUndefined(record.ganttProperties)) {
            return;
        }
        if (record.ganttProperties.isInactive === state) {
            return;
        }
        parent.setRecordValue('isInactive', state, record.ganttProperties, true);
        parent.setRecordValue(parent.taskFields.inactiveState, state, record);
        parent.setRecordValue('taskData.' + parent.taskFields.inactiveState, state, record);
        if (connectedRecords.indexOf(record) === -1) {
            connectedRecords.push(record);
        }
        if (record.hasChildRecords && record.childRecords && !fromDerivation) {
            for (let i: number = 0; i < record.childRecords.length; i++) {
                this.applyInactiveStateCore(record.childRecords[i as number], state, connectedRecords, true);
            }
        }
        if (isFromCascade) {
            return;
        }
        if (record.parentItem) {
            if (parent.viewType === 'ResourceView') {
                this.deriveParentInactiveState(parent.getParentTask(record.parentItem), connectedRecords, false);
            } else if (state) {
                this.deriveParentInactiveState(parent.getParentTask(record.parentItem), connectedRecords, true);
            }
        }
        if (!state && record.parentItem && parent.viewType === 'ResourceView') {
            const inactiveParent: IGanttData = parent.getParentTask(record.parentItem);
            if (inactiveParent && inactiveParent.ganttProperties.isInactive === true) {
                parent.setRecordValue('isInactive', false, inactiveParent.ganttProperties, true);
                parent.setRecordValue(parent.taskFields.inactiveState, false, inactiveParent);
                parent.setRecordValue('taskData.' + parent.taskFields.inactiveState, false, inactiveParent);
                if (connectedRecords.indexOf(inactiveParent) === -1) {
                    connectedRecords.push(inactiveParent);
                }
            }
        }
        if (!state && record.parentItem) {
            let ancestor: IGanttData = parent.getParentTask(record.parentItem);
            while (ancestor && ancestor.ganttProperties) {
                if (ancestor.ganttProperties.isInactive === true) {
                    parent.setRecordValue('isInactive', false, ancestor.ganttProperties, true);
                    parent.setRecordValue(parent.taskFields.inactiveState, false, ancestor);
                    parent.setRecordValue('taskData.' + parent.taskFields.inactiveState, false, ancestor);
                    if (connectedRecords.indexOf(ancestor) === -1) {
                        connectedRecords.push(ancestor);
                    }
                    ancestor = ancestor.parentItem ? parent.getParentTask(ancestor.parentItem) : null;
                }
                else {
                    ancestor = null;
                }
            }
        }
    }

    /**
     * Updates the parent's inactive state based on its child tasks.
     *
     * The parent is marked as inactive when all child tasks are inactive.
     * If at least one child task is active, the parent becomes active.
     *
     * @param {IGanttData} parentRecord - Parent task record.
     * @param {IGanttData[]} connectedRecords - Collection of updated records.
     * @param {boolean} deactivationOnly - Specifies whether only deactivation changes should be applied.
     * @returns {void}
     * @private
     */
    public deriveParentInactiveState(parentRecord: IGanttData, connectedRecords: IGanttData[],
                                     deactivationOnly?: boolean): void {
        const parent: Gantt = this.parent;
        if (isNullOrUndefined(parentRecord) || isNullOrUndefined(parentRecord.ganttProperties) ||
            !parentRecord.childRecords || parentRecord.childRecords.length === 0) {
            return;
        }
        let allChildrenInActive: boolean = true;
        for (let i: number = 0; i < parentRecord.childRecords.length; i++) {
            if (parentRecord.childRecords[i as number].ganttProperties.isInactive !== true) {
                allChildrenInActive = false;
                break;
            }
        }
        if (deactivationOnly && !allChildrenInActive) {
            return;
        }
        this.applyInactiveStateCore(parentRecord, allChildrenInActive, connectedRecords, false, true);
    }

    /**
     * Restore successor tasks to their previous schedule when an influencing
     * predecessor task becomes inactive.
     *
     * This method checks successor tasks connected to inactive tasks and restores
     * their saved start/end dates from snapshots when required. Restored successors
     * are added to the connected records collection so normal refresh and update
     * actions are applied.
     *
     * @param {IGanttData[]} connectedRecords - Records affected by the inactive task update.
     * @returns {void}
     * @private
     */
    public appendRestoredSuccessors(connectedRecords: IGanttData[]): void {
        const parent: Gantt = this.parent;
        if (!InactiveTask.isEnabled(parent) || !parent.autoCalculateDateScheduling || !parent.predecessorModule) {
            return;
        }
        // Work on a stable copy: connectedRecords grows as we append restored successors.
        const deactivated: IGanttData[] = connectedRecords.slice();
        for (let i: number = 0; i < deactivated.length; i++) {
            const predecessorRecord: IGanttData = deactivated[i as number];
            const ganttProp: ITaskData = predecessorRecord.ganttProperties;
            if (!ganttProp || ganttProp.isInactive !== true || !ganttProp.predecessor ||
                ganttProp.predecessor.length === 0) {
                continue;
            }
            for (let j: number = 0; j < ganttProp.predecessor.length; j++) {
                const link: IPredecessor = ganttProp.predecessor[j as number];
                if (isNullOrUndefined(link) || isNullOrUndefined(link.to)) {
                    continue;
                }
                const successorRecord: IGanttData = parent.connectorLineModule.getRecordByID(link.to);
                if (!successorRecord || successorRecord === predecessorRecord ||
                    connectedRecords.indexOf(successorRecord) !== -1) {
                    continue;
                }
                const successorProp: ITaskData = successorRecord.ganttProperties;
                if (!successorProp || successorProp.isInactive === true) {
                    // Inactive successors are frozen; their schedule is not restored.
                    continue;
                }
                this.restoreSuccessorFromSnapshot(successorRecord, link, predecessorRecord, connectedRecords);
            }
        }
    }

    /**
     * Captures a task's current dates into the pre-dependency snapshot collection.
     * Capture-once: an existing entry is never overwritten by a load/dependency-driven capture.
     *
     * @param {IGanttData} record - Record to capture the dates for.
     * @returns {void} .
     * @private
     */
    public captureDateSnapshot(record: IGanttData): void {
        if (!record || !record.ganttProperties) {
            return;
        }
        const ganttProp: ITaskData = record.ganttProperties;
        const id: string = this.getSnapshotKey(ganttProp);
        if (!id || this.parent.inactiveDateSnapshots.has(id)) {
            return;
        }
        this.parent.inactiveDateSnapshots.set(id, {
            startDate: ganttProp.startDate ? new Date(ganttProp.startDate.getTime()) : null,
            endDate: ganttProp.endDate ? new Date(ganttProp.endDate.getTime()) : null,
            isUserModified: false
        });
    }

    /**
     * Refreshes a task's snapshot with dates from a direct user edit and marks it user-modified.
     *
     * @param {IGanttData | ITaskData} record - Record to refresh the snapshot for.
     * @returns {void} .
     * @private
     */
    public refreshDateSnapshotFromUserEdit(record: IGanttData | ITaskData): void {
        const ganttProp: ITaskData = record ? ((record as IGanttData).ganttProperties || (record as ITaskData)) : null;
        if (!ganttProp) {
            return;
        }
        const id: string = this.getSnapshotKey(ganttProp);
        if (!id) {
            return;
        }
        const snapshot: IDateSnapshot = this.parent.inactiveDateSnapshots.get(id) || {} as IDateSnapshot;
        snapshot.startDate = ganttProp.startDate ? new Date(ganttProp.startDate.getTime()) : null;
        snapshot.endDate = ganttProp.endDate ? new Date(ganttProp.endDate.getTime()) : null;
        snapshot.isUserModified = true;
        this.parent.inactiveDateSnapshots.set(id, snapshot);
    }

    /**
     * Removes a record's snapshot entry from the collection.
     *
     * @param {IGanttData} record - Record to remove the snapshot for.
     * @returns {void} .
     * @private
     */
    public removeDateSnapshot(record: IGanttData): void {
        if (!record || !record.ganttProperties) {
            return;
        }
        this.parent.inactiveDateSnapshots.delete(this.getSnapshotKey(record.ganttProperties));
    }

    /**
     * Clears the entire snapshot collection (full data rebuild).
     *
     * @returns {void} .
     * @private
     */
    public resetDateSnapshots(): void {
        this.parent.inactiveDateSnapshots.clear();
    }

    /**
     * Resolves the snapshot key for a record, matching the dependency code's view-type discriminator.
     *
     * @param {ITaskData} ganttProp - Task properties to key from.
     * @returns {string} Returns the snapshot key, or null when unavailable.
     * @private
     */
    private getSnapshotKey(ganttProp: ITaskData): string {
        if (isNullOrUndefined(ganttProp)) {
            return null;
        }
        return this.parent.viewType === 'ResourceView'
            ? (isNullOrUndefined(ganttProp.taskId) ? null : ganttProp.taskId.toString())
            : (isNullOrUndefined(ganttProp.rowUniqueID) ? null : ganttProp.rowUniqueID.toString());
    }

    /**
     * Restores one successor's schedule from its inactive-date snapshot when the
     * snapshot position differs from the dependency-validated current position.
     *
     * @param {IGanttData} successorRecord - The successor record to restore.
     * @param {IPredecessor} link - The dependency from the deactivated task to this successor.
     * @param {IGanttData} predecessorRecord - The task that just became inactive.
     * @param {IGanttData[]} connectedRecords - Collects restored records for the caller's refresh loop.
     * @returns {void} .
     * @private
     */
    public restoreSuccessorFromSnapshot(successorRecord: IGanttData, link: IPredecessor,
                                        predecessorRecord: IGanttData, connectedRecords: IGanttData[]): void {
        const parent: Gantt = this.parent;
        const successorProp: ITaskData = successorRecord.ganttProperties;
        const snapshot: IDateSnapshot = this.parent.inactiveDateSnapshots.get(
            this.getSnapshotKey(successorProp) || String(successorProp.rowUniqueID || successorProp.taskId));
        if (!snapshot || isNullOrUndefined(snapshot.startDate) || isNullOrUndefined(successorProp.startDate) ||
            snapshot.startDate.getTime() === successorProp.startDate.getTime()) {
            return;
        }
        const restoredStart: Date = new Date(snapshot.startDate.getTime());
        const restoredEnd: Date = snapshot.endDate ? new Date(snapshot.endDate.getTime()) : null;
        parent.isDependencyRescheduling = true;
        parent.isOnEdit = true;
        parent.setRecordValue('startDate', restoredStart, successorProp, true);
        if (restoredEnd) {
            parent.setRecordValue('endDate', restoredEnd, successorProp, true);
        }
        else if (isNullOrUndefined(successorProp.duration) || successorProp.duration <= 0) {
            // Start-date-only (unscheduled) task: keep it start-only instead of deriving an end date from a missing duration.
            parent.setRecordValue('endDate', null, successorProp, true);
            parent.setRecordValue('duration', null, successorProp, true);
        }
        else {
            const recalculatedEnd: Date = parent.dataOperation.getEndDate(
                restoredStart, successorProp.duration, successorProp.durationUnit, successorProp, false);
            if (recalculatedEnd) {
                parent.setRecordValue('endDate', recalculatedEnd, successorProp, true);
            }
        }
        parent.isOnEdit = false;
        parent.isDependencyRescheduling = false;
        parent.dataOperation.updateMappingData(successorRecord, 'startDate');
        parent.dataOperation.updateMappingData(successorRecord, 'endDate');
        parent.dataOperation.updateWidthLeft(successorRecord);
        if (successorRecord.parentItem) {
            parent.dataOperation.updateParentItems(successorRecord);
        }
        if (connectedRecords.indexOf(successorRecord) === -1) {
            connectedRecords.push(successorRecord);
        }
        if (successorRecord.parentItem) {
            let ancestor: IGanttData = parent.getParentTask(successorRecord.parentItem);
            while (ancestor && ancestor.ganttProperties) {
                const previousRecord: IGanttData = parent.previousFlatData ? parent.previousFlatData.filter(
                    (data: IGanttData) =>
                        data.ganttProperties.taskId === ancestor.ganttProperties.taskId)[0] : null;
                const changed: boolean = !previousRecord ||
                    !previousRecord.ganttProperties ||
                    (previousRecord.ganttProperties.startDate ?
                        previousRecord.ganttProperties.startDate.getTime() : 0) !==
                        (ancestor.ganttProperties.startDate ?
                            ancestor.ganttProperties.startDate.getTime() : 0) ||
                    (previousRecord.ganttProperties.endDate ?
                        previousRecord.ganttProperties.endDate.getTime() : 0) !==
                        (ancestor.ganttProperties.endDate ?
                            ancestor.ganttProperties.endDate.getTime() : 0);
                if (changed && connectedRecords.indexOf(ancestor) === -1) {
                    connectedRecords.push(ancestor);
                }
                ancestor = ancestor.parentItem ? parent.getParentTask(ancestor.parentItem) : null;
            }
        }
        const successorLinkId: string = parent.viewType === 'ResourceView'
            ? successorProp.taskId.toString()
            : successorProp.rowUniqueID.toString();
        const nestedSuccessors: IPredecessor[] = (successorProp.predecessor || []).filter(
            (data: IPredecessor) => data.from === successorLinkId);
        for (let k: number = 0; k < nestedSuccessors.length; k++) {
            const nestedLink: IPredecessor = nestedSuccessors[k as number];
            const nestedRecord: IGanttData = parent.connectorLineModule.getRecordByID(nestedLink.to);
            if (nestedRecord && connectedRecords.indexOf(nestedRecord) === -1) {
                this.restoreSuccessorFromSnapshot(nestedRecord, nestedLink, successorRecord, connectedRecords);
            }
        }
    }

    /**
     * Whether the record has at least one incoming link from an active, scheduled
     * task - i.e. a link that dependency validation is allowed to drive it with
     * (inactive predecessors are scheduling-neutral, see `isInActiveLink`).
     *
     * @param {IGanttData} record - The record whose incoming links are inspected.
     * @returns {boolean} True when at least one active predecessor exists.
     * @private
     */
    private hasActiveScheduledPredecessor(record: IGanttData): boolean {
        const parent: Gantt = this.parent;
        const predecessorCollection: IPredecessor[] = record.ganttProperties.predecessor || [];
        const selfId: string = parent.viewType === 'ResourceView'
            ? record.ganttProperties.taskId.toString()
            : record.ganttProperties.rowUniqueID.toString();
        for (let i: number = 0; i < predecessorCollection.length; i++) {
            const link: IPredecessor = predecessorCollection[i as number];
            if (link.to !== selfId) {
                continue;
            }
            const predecessorRecord: IGanttData = parent.connectorLineModule.getRecordByID(link.from);
            if (predecessorRecord && predecessorRecord.ganttProperties &&
                predecessorRecord.ganttProperties.isInactive !== true) {
                return true;
            }
        }
        return false;
    }
}
