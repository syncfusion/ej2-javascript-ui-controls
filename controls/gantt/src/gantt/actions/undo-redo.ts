import { Gantt } from '../base/gantt';
import { IGanttData } from '../base/interface';
import { extend, initializeTelemetryFeature, isNullOrUndefined } from '@syncfusion/ej2-base';
import { isAggregateRow } from '../base/utils';
import { UndoRedoEntry, UndoRedoDirection, IUndoRedoHandler } from './undo-redo-entries';
import { actionHandlers, genericFallbackHandler } from './undo-redo-handlers';

export class UndoRedo {
    private parent: Gantt;
    constructor(parent: Gantt) {
        initializeTelemetryFeature('UndoRedo', 'Gantt');
        this.parent = parent;
    }

    private isUndoRedoPerformed: boolean = false;
    public previousZoomingLevel: Object;
    private getRedoCollection: Object[] = [];
    private getUndoCollection: Object[] = [];
    private currentAction: Object;
    private redoEnabled: boolean = false;
    private previousSortedColumns: Object[] = [];
    private searchString: string = '';
    private isUndoReplay: boolean = false;
    private isFromUndoRedo: boolean = false;
    private undoActionDetails: Object = {};
    private sortedColumnsLength: number = 0;
    private isZoomingUndoRedoProgress: boolean = false;
    private isPreventRowDeselectOnUndoRedo: boolean = false;
    // Initialize a collection to store only unique top-level deleted records
    private uniqueDeletedRecords: Object[] = [];

    // Check if a record is a descendant (child or sub-child) of a potential parent record. This avoids re-adding nested tasks if the parent is already handled.
    private isInHierarchyOf(record: IGanttData, potentialParent: IGanttData): boolean {
        let parent: any = record.parentItem;
        while (parent) {
            if (parent.taskId === (potentialParent.ganttProperties.taskId).toString()) {
                return true;
            }
            parent = parent.parentItem;
        }
        return false;
    }
    // Determines if a record is already covered by any of the records in uniqueRecords. This includes direct children and deep descendants.
    private isPartOfExistingHierarchy(record: any): boolean {
        /* eslint-disable-next-line */
        return this.uniqueDeletedRecords.some(function (uniRecord: any) {
            // Case 1: Record is a descendant of a parent already added
            if (this.isInHierarchyOf(record.data, uniRecord.data)) {
                return true;
            }
            // Case 2: Record is directly present as a child of a parent already added
            if (uniRecord.data && uniRecord.data.childRecords && uniRecord.data.childRecords.some((subtask: any) =>
                subtask.ganttProperties.taskId === record.data.ganttProperties.taskId)) {
                return true;
            }
            return false;
        }.bind(this));
    }

    /**
     * Steps the history: pops the top entry off `sourceStack`, builds the entry
     * needed to reverse it (pushed onto `destinationStack`), then applies the
     * popped entry's described change to the live Gantt. Shared by `undoAction()`
     * (direction `'undo'`, source = undo stack) and `redoAction()` (direction
     * `'redo'`, source = redo stack) — replacing what used to be two
     * independently hand-written ~300-line branches with one handler lookup.
     *
     * @param {Object[]} sourceStack The stack containing the action to process.
     * @param {Object[]} destinationStack The stack for the inverse action.
     * @param {UndoRedoDirection} direction Whether the action is being undone or redone.
     * @returns {boolean} true if a step was actually performed (source stack
     * was non-empty); false if it no-opped.
     */
    private stepHistory(sourceStack: Object[], destinationStack: Object[], direction: UndoRedoDirection): boolean {
        if (sourceStack.length === 0) {
            this.refreshToolbarButtons();
            return false;
        }
        const entry: Object = sourceStack[sourceStack.length - 1];
        const actionName: string = entry['action'];
        const handler: IUndoRedoHandler<UndoRedoEntry> = actionHandlers[actionName as string] || genericFallbackHandler;
        const inverseEntry: UndoRedoEntry = handler.invert(entry as UndoRedoEntry, this, direction);
        destinationStack.push(inverseEntry);
        this.isUndoRedoPerformed = true;
        this.currentAction = entry;
        handler.apply(entry as UndoRedoEntry, this, direction);
        sourceStack.splice(sourceStack.length - 1, 1);
        if (direction === 'undo' &&
            (actionName === 'RowDragAndDrop' || actionName === 'TaskbarDragAndDrop' || actionName === 'Indent' || actionName === 'Outdent')) {
            this.undoActionDetails = entry;
        }
        this.refreshToolbarButtons();
        return true;
    }

    /**
     * Enables/disables the Undo and Redo toolbar buttons to match the current
     * stack lengths — the single place this happens, replacing ~15 scattered
     * `toolbarModule.enableItems()` calls that each only ever updated one
     * button in one direction.
     *
     * @returns {void} Updates the Undo and Redo toolbar buttons.
     */
    private refreshToolbarButtons(): void {
        if (!this.parent.toolbarModule) {
            return;
        }
        this.parent.toolbarModule.enableItems([this.parent.controlId + '_undo'], this.getUndoCollection.length > 0);
        this.parent.toolbarModule.enableItems([this.parent.controlId + '_redo'], this.getRedoCollection.length > 0);
    }

    /** Empties only the redo stack — never the undo stack (`AC-6`). Thin wrapper
     * over the pre-existing `disableRedo()` so both the new call-site-facing
     * `captureAction()` and every not-yet-migrated legacy call site share one
     * implementation.
     *
     * @returns {void} Clears any stale redo history.
     */
    private clearStaleRedoStack(): void {
        this.disableRedo();
    }

    /**
     * Records a new undo entry for `entry`'s action type, clearing a stale
     * redo stack first if one is pending (`AC-5`) — the single call every
     * action-type capture site should use instead of the old two-step
     * `createUndoCollection()` + manual slot-overwrite protocol. Not yet wired
     * into any call site in this change (that migration is tracked separately
     * in `tasks.md`); `createUndoCollection()`/`disableRedo()` remain
     * available, unchanged, for every site still using the old protocol.
     *
     * @param {UndoRedoEntry} entry The action to add to the undo history.
     * @returns {void} Records the action and clears stale redo history.
     * @public
     */
    public captureAction<T extends UndoRedoEntry>(entry: T): void {
        if (this.redoEnabled || this.getRedoCollection.length > 0) {
            this.clearStaleRedoStack();
        }
        this.createUndoCollection();
        this.getUndoCollection[this.getUndoCollection.length - 1] = entry;
    }

    /**
     *Initiates an undo action to revert the most recent change performed.
     *
     * @returns {void}
     * @public
     */
    private undoAction(): void {
        if (this.stepHistory(this.getUndoCollection, this.getRedoCollection, 'undo')) {
            const args: Object = extend([], [], [this.currentAction], true)[0];
            args['requestType'] = 'afterUndoAction';
            if (this.parent.sCurveModule) {
                this.parent.sCurveModule.refreshSCurve();
            }
            this.parent.trigger('onAfterUndo', args);
        }
        this.parent.timelineModule.isZoomedToFit = false;
    }

    /**
     *Initiates an redo action to reapply the most recent undone change performed.
     *
     * @returns {void}
     * @public
     */
    private redoAction(): void {
        if (this.stepHistory(this.getRedoCollection, this.getUndoCollection, 'redo')) {
            const args: Object = extend([], [], [this.currentAction], true)[0];
            args['requestType'] = 'afterRedoAction';
            if (this.parent.sCurveModule) {
                this.parent.sCurveModule.refreshSCurve();
            }
            this.parent.trigger('onAfterRedo', args);
        }
        this.parent.timelineModule.isZoomedToFit = false;
    }
    private findTaskRowIndex (taskId: string): number {
        return this.parent.updatedRecords.findIndex((data: IGanttData) => {
            if (isAggregateRow(data) || isNullOrUndefined(data.ganttProperties)) {
                return false;
            }
            const dataTaskId: string = data.ganttProperties.taskId.toString();
            if (this.parent.viewType === 'ProjectView') {
                return dataTaskId === taskId;
            } else {
                const prefixedId: string = ((data.level === 0 || data.ganttProperties.taskName === 'Unassigned Task') ? 'R' : 'T') + dataTaskId;
                // Support both prefixed and raw taskId for ResourceView
                return dataTaskId === taskId || prefixedId === taskId;
            }
        });
    }
    private getResourceViewRowIndex(data: IGanttData): number {
        if (data) {
            const prefix: string = data.level === 0 ? 'R' : 'T';
            return this.parent.taskIds.indexOf(prefix + data.ganttProperties.taskId.toString());
        }
        return -1;
    }

    private createUndoCollection(): void {
        if (this.parent['totalUndoAction'] + 1 > this.parent.undoRedoStepsCount && this.getUndoCollection.length === this.parent['totalUndoAction']) {
            this.getUndoCollection.splice(0, 1);
            this.disableRedo();
        }
        if (this.parent.toolbarModule) {
            this.parent.toolbarModule.enableItems([this.parent.controlId + '_undo'], true);
        }
        if (this.getUndoCollection.length === 0) {
            this.getUndoCollection[0] = [];
            if (this.parent['totalUndoAction'] + 1 <= this.parent.undoRedoStepsCount) {
                this.parent['totalUndoAction']++;
            }
        }
        else if (Object.keys(this['getUndoCollection'][this['getUndoCollection'].length - 1])['length'] > 0) {
            this.getUndoCollection[this.getUndoCollection.length] = [];
            if (this.parent['totalUndoAction'] + 1 <= this.parent.undoRedoStepsCount) {
                this.parent['totalUndoAction']++;
            }
        }
    }

    private disableRedo(): void {
        this.redoEnabled = false;
        this.getRedoCollection = [];
        if (this.parent.toolbarModule) {
            this.parent.toolbarModule.enableItems([this.parent.controlId + '_redo'], false);
        }
    }

    private findPosition(rowItems: IGanttData[], records: Object, detail: string): void {
        for (let i: number = 0; i < rowItems.length; i++) {
            const record: Object = {};
            record['data'] = rowItems[i as number];
            if (this.parent.viewType === 'ProjectView') {
                if (!rowItems[i as number].hasChildRecords && rowItems[i as number].parentItem) {
                    const parentItem: IGanttData = this.parent.getRecordByID(rowItems[i as number].parentItem.taskId);
                    if (parentItem.childRecords.length > 1) {
                        const recIndex: number = this.parent.ids.indexOf(rowItems[i as number].ganttProperties.taskId.toString());
                        const previousRecord: IGanttData = this.parent.flatData[recIndex - 1];
                        if (previousRecord.parentItem &&
                            previousRecord.parentItem.taskId.toString() === parentItem.ganttProperties.taskId.toString()) {
                            record['position'] = 'below';
                            record['id'] = extend([], [this.parent.flatData[this.parent.ids.indexOf(rowItems[i as number].ganttProperties.taskId.toString()) - 1].ganttProperties.taskId], [], true)[0];
                        }
                        else {
                            record['position'] = 'above';
                            let currentData: IGanttData = this.parent.flatData[this.parent.ids.indexOf(
                                rowItems[i as number].ganttProperties.taskId.toString()) + 1];
                            let index: number = this.parent.ids.indexOf(rowItems[i as number].ganttProperties.taskId.toString()) + 1;
                            let rowIndex: number = i;
                            do {
                                const rowData: IGanttData = rowItems[rowIndex + 1];
                                if (!rowData ||
                                    (rowData && currentData.ganttProperties.taskId.toString() !==
                                     rowData.ganttProperties.taskId.toString())) {
                                    if (currentData && currentData.parentItem) {
                                        record['id'] = extend([], [currentData.ganttProperties.taskId], [], true)[0];
                                    }
                                    else {
                                        record['id'] = extend([], [rowItems[i as number].parentItem.taskId], [], true)[0];
                                        record['position'] = 'child';
                                    }
                                }
                                else {
                                    rowIndex++;
                                    index++;
                                    currentData = this.parent.flatData[index as number];
                                }
                            }
                            while (!record['id']);
                        }
                    }
                    else {
                        record['position'] = 'child';
                        record['id'] = extend([], [parentItem.ganttProperties.taskId], [], true)[0];
                    }
                }
                else if (!rowItems[i as number].hasChildRecords && !rowItems[i as number].parentItem) {
                    if (this.parent.ids.indexOf(rowItems[i as number].ganttProperties.taskId.toString()) === this.parent.ids.length - 1) {
                        record['position'] = 'below';
                    }
                    else {
                        record['position'] = 'above';
                    }
                    let parentIndex: number;
                    let currentData: IGanttData;
                    let prevInd: number;
                    for (let k: number = 0; k < this.parent.treeGrid.parentData.length; k++) {
                        if (this.parent.treeGrid.parentData[k as number]['ganttProperties'].taskId.toString() === rowItems[i as number].ganttProperties.taskId.toString()) {
                            parentIndex = k;
                            currentData = this.parent.treeGrid.parentData[k + 1];
                            prevInd = k + 1;
                            break;
                        }
                    }
                    let rowIndex: number = i;
                    do {
                        const rowData: IGanttData = rowItems[rowIndex + 1];
                        if (!rowData || (rowData && currentData['ganttProperties'].taskId.toString() !== rowData.ganttProperties.taskId.toString())) {
                            if (currentData) {
                                record['id'] = extend([], [currentData['ganttProperties'].taskId], [], true)[0];
                            }
                            else {
                                currentData = this.parent.treeGrid.parentData[parentIndex - 1];
                                if (!currentData) {
                                    currentData = this.parent.treeGrid.parentData[parentIndex as number];
                                }
                                record['id'] = extend([], [currentData['ganttProperties'].taskId], [], true)[0];
                            }
                        }
                        else {
                            rowIndex++;
                            prevInd++;
                            currentData = this.parent.treeGrid.parentData[prevInd as number];
                        }
                    } while (!record['id']);
                }
                else if (rowItems[i as number].hasChildRecords && !rowItems[i as number].parentItem) {
                    let parentIndex: number;
                    let currentData: IGanttData;
                    let prevInd: number;
                    for (let k: number = 0; k < this.parent.treeGrid.parentData.length; k++) {
                        if (this.parent.treeGrid.parentData[k as number]['ganttProperties'].taskId.toString() === rowItems[i as number].ganttProperties.taskId.toString()) {
                            parentIndex = k;
                            currentData = this.parent.treeGrid.parentData[k + 1];
                            prevInd = k + 1;
                            break;
                        }
                    }
                    if (parentIndex !== -1) {
                        if (parentIndex === 0) {
                            record['position'] = 'above';
                            let rowIndex: number = i;
                            do {
                                const rowData: IGanttData = rowItems[rowIndex + 1];
                                if (!rowData || (rowData && currentData['ganttProperties'].taskId.toString() !== rowData.ganttProperties.taskId.toString())) {
                                    if (!currentData) {
                                        currentData = this.parent.treeGrid.parentData[parentIndex as number];
                                    }
                                    record['id'] = extend([], [currentData['ganttProperties'].taskId], [], true)[0];
                                }
                                else {
                                    rowIndex++;
                                    prevInd++;
                                    currentData = this.parent.treeGrid.parentData[prevInd as number];
                                }
                            } while (!record['id']);
                        }
                        else {
                            record['position'] = 'below';
                            record['id'] = extend([], [(this.parent.treeGrid.parentData[parentIndex - 1] as IGanttData).ganttProperties.taskId], [], true)[0];
                        }
                    }
                }
                else if (rowItems[i as number].hasChildRecords && rowItems[i as number].parentItem) {
                    const parentItem: IGanttData = this.parent.getRecordByID(rowItems[i as number].parentItem.taskId);
                    const childRecords: IGanttData[] = parentItem.childRecords;
                    const childCount: number = childRecords.length;
                    const currentTaskId: string = rowItems[i as number].ganttProperties.taskId.toString();
                    if (childCount === 1) {
                        record['position'] = 'child';
                        record['id'] =  extend([], [parentItem.ganttProperties.taskId], [], true)[0];
                    } else {
                        const childIndex: number = childRecords.findIndex((child : IGanttData) =>
                            child.ganttProperties.taskId.toString() === currentTaskId
                        );
                        if (childIndex !== -1) {
                            if (childIndex === 0) {
                                record['position'] = 'above';
                                record['id'] = childRecords[1].ganttProperties.taskId;
                            } else {
                                record['position'] = 'below';
                                record['id'] = childRecords[childIndex - 1].ganttProperties.taskId;
                            }
                        }
                    }
                }
            }
            else {
                if (rowItems[i as number].parentItem) {
                    let parentRecord: IGanttData;
                    if (rowItems[i as number].parentItem.index) {
                        parentRecord = this.parent.flatData[rowItems[i as number].parentItem.index];
                    }
                    else {
                        parentRecord = this.parent.flatData[this.parent.ids.indexOf(rowItems[i as number].parentItem.taskId)];
                    }
                    if (parentRecord.childRecords.length === 1) {
                        record['position'] = 'child';
                        record['id'] = 'R' + parentRecord.ganttProperties.taskId;
                        if (detail === 'deletedIndexes') {
                            record['position'] = 'child';
                            record['index'] = parentRecord.index;
                        }
                    }
                    else {
                        let currentIndex: number;
                        for (let j: number = 0; j < parentRecord.childRecords.length; j++) {
                            if (parentRecord.childRecords[j as number].ganttProperties.taskId.toString() ===
                                rowItems[i as number].ganttProperties.taskId.toString()) {
                                currentIndex = j;
                                break;
                            }
                        }
                        const previousRecord: IGanttData = parentRecord.childRecords[currentIndex - 1];
                        if (previousRecord && previousRecord.parentItem && previousRecord.parentUniqueID === parentRecord.uniqueID) {
                            record['position'] = 'below';
                            record['id'] = extend([], ['T' + this.parent.flatData[this.parent.taskIds.indexOf('T' + rowItems[i as number].ganttProperties.taskId.toString()) - 1].ganttProperties.taskId], [], true)[0];
                            if (detail === 'deletedIndexes') {
                                record['index'] = this.parent.taskIds.indexOf('T' + rowItems[i as number].ganttProperties.taskId.toString()) - 1;
                            }
                        }
                        else {
                            let index: number;
                            if (currentIndex !== parentRecord.childRecords.length - 1) {
                                record['position'] = 'above';
                                if (currentIndex === 0 && parentRecord.childRecords[1]) {
                                    index = parentRecord.childRecords[1].index;
                                }
                                else if (parentRecord.childRecords[currentIndex - 1]) {
                                    index = parentRecord.childRecords[currentIndex - 1].index;
                                }
                                let currentData: IGanttData = this.parent.flatData[index as number];
                                let recIndex: number = index;
                                let rowIndex: number = i;
                                do {
                                    const rowData: IGanttData = rowItems[rowIndex + 1];
                                    if (!rowData ||
                                        (rowData && currentData.ganttProperties.taskId.toString() !==
                                         rowData.ganttProperties.taskId.toString())) {
                                        if (currentData && currentData.parentItem) {
                                            record['id'] = extend([], ['T' + currentData.ganttProperties.taskId], [], true)[0];
                                            if (detail === 'deletedIndexes') {
                                                record['index'] = extend([], [currentData.index], [], true)[0];
                                                if (currentIndex === 0 && parentRecord.childRecords[1].ganttProperties.taskId ===
                                                    currentData.ganttProperties.taskId) {
                                                    record['index'] = record['index'] - 1;
                                                }
                                            }
                                        }
                                        else {
                                            record['id'] = extend([], ['R' + rowItems[i as number].parentItem.taskId], [], true)[0];
                                            record['position'] = 'child';
                                            if (detail === 'deletedIndexes') {
                                                record['index'] = rowItems[i as number].parentItem.index;
                                            }
                                        }
                                    }
                                    else {
                                        rowIndex++;
                                        recIndex++;
                                        currentData = this.parent.flatData[recIndex as number];
                                    }
                                }
                                while (!record['id']);
                            }
                            else {
                                record['position'] = 'below';
                                record['id'] = 'T' + parentRecord.childRecords[currentIndex - 1].ganttProperties.taskId;
                                if (detail === 'deletedIndexes') {
                                    record['index'] = parentRecord.childRecords[currentIndex - 1].index;
                                }
                            }
                        }
                    }
                }
                else {
                    const parentData: IGanttData = this.parent.treeGrid.parentData.filter((parentData: IGanttData) => {
                        return parentData.ganttProperties.taskId === rowItems[i as number].ganttProperties.taskId;
                    })[0];
                    const parentDataIndex: number = this.parent.treeGrid.parentData.indexOf(parentData);
                    if (parentDataIndex === 0) {
                        record['position'] = 'above';
                        let currentData: IGanttData;
                        let prevInd: number;
                        for (let k: number = 0; k < this.parent.treeGrid.parentData.length; k++) {
                            if (this.parent.treeGrid.parentData[k as number]['ganttProperties'].taskId === rowItems[i as number].ganttProperties.taskId) {
                                currentData = this.parent.treeGrid.parentData[k + 1];
                                prevInd = k + 1;
                                break;
                            }
                        }
                        let rowIndex: number = i;
                        do {
                            const rowData: IGanttData = rowItems[rowIndex + 1];
                            if (!rowData || (rowData && currentData['ganttProperties'].taskId !== rowData.ganttProperties.taskId)) {
                                record['id'] = 'R' + currentData['ganttProperties'].taskId;
                                if (detail === 'deletedIndexes') {
                                    record['index'] = currentData['index'];
                                }
                            }
                            else {
                                rowIndex++;
                                prevInd++;
                                currentData = this.parent.treeGrid.parentData[prevInd as number];
                            }
                        } while (!record['id']);
                    }
                    else {
                        record['position'] = 'below';
                        record['id'] = 'R' + this.parent.treeGrid.parentData[parentDataIndex - 1]['ganttProperties']['taskId'];
                        if (detail === 'deletedIndexes') {
                            record['index'] = this.parent.treeGrid.parentData[parentDataIndex - 1]['index'];
                        }
                    }
                }
            }
            if (detail === 'deletedIndexes') {
                const parent: IGanttData = this.parent.getTaskByUniqueID(record['data'].parentUniqueID);
                if (this.parent.editModule.dialogModule.ganttResources.length === 0 && records[detail as string].indexOf(record) === -1) {
                    records[detail as string].push(record);
                }
                else {
                    for (let j: number = 0; j < this.parent.editModule.dialogModule.ganttResources.length; j++) {
                        if (this.parent.editModule.dialogModule.ganttResources[j as number][this.parent.resourceFields.id] !==
                            parent.ganttProperties.taskId && records[detail as string].indexOf(record) === -1) {
                            records[detail as string].push(record);
                        }
                    }
                }
            }
            else {
                if (!records[detail as string].some((existingRecord: any) => existingRecord.data.ganttProperties.taskId === (record as any)['data'].ganttProperties.taskId)) {
                    records[detail as string].push(record);
                }
            }
        }
    }


    public getModuleName(): string {
        return 'undoRedo';
    }

    /**
     * Destroys the UndoRedo of Gantt.
     *
     * @returns {void} .
     * @private
     */
    public destroy(): void {
        if (!this.parent.enableUndoRedo && this.parent.undoRedoModule) {
            this.parent.undoRedoModule = undefined;
        }
    }
}
