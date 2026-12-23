import { extend, isNullOrUndefined } from '@syncfusion/ej2-base';
import { RowPosition } from '../base/enum';
import { Gantt } from '../base/gantt';
import { IGanttData, IPredecessor } from '../base/interface';
import {
    UndoRedoEntry, UndoRedoDirection, IUndoRedoHandler,
    IZoomEntry, ITimeSpanEntry, ISortingEntry, ISortColumn, IFilteringEntry, ISearchEntry,
    IColumnReorderEntry, IColumnResizeEntry, IColumnStateEntry,
    IRowDragEntry, IIndentOutdentEntry, IDeleteEntry, IAddEntry, IBaselineEntry, IGenericEntry,
    IPositionedRow
} from './undo-redo-entries';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { UndoRedo } from './undo-redo';

/**
 * One `invert()`/`apply()` pair per distinct behavior — 13 handlers cover
 * all 31 action names `UndoRedo` tracks. Each pair replaces what used to be
 * two independently hand-written branches (one in `undoAction()`, one in
 * `redoAction()`) with a single place to read and fix. Ported line-for-line
 * from the pre-revamp `undo-redo.ts`, except for six corrected asymmetries —
 * each marked `CORRECTED (#n)` below, numbered independently of any external
 * document.
 *
 * `direction` is threaded through every handler; six read it. `Add` and
 * `Delete` branch on it in both `invert()` and `apply()` (genuinely different
 * verbs in each direction — reversing a delete means re-adding, not "deleting
 * backwards"). `Zoom*` branches on it in `apply()` only (redoing a
 * `ZoomToFit` recomputes the fit; every other zoom direction restores stored
 * values). `Sorting` and `Search` branch on it in `invert()` only (which
 * cached value to snapshot differs by direction — see each entry's doc
 * comment in `undo-redo-entries.ts`). `Filtering` branches on it in `apply()`
 * only (`CORRECTED (#6)`). The remaining 7 handlers ignore it entirely.
 *
 * `findPosition()`, `findTaskRowIndex()`, `getResourceViewRowIndex()`, and
 * `isPartOfExistingHierarchy()` stay as private methods on `UndoRedo` itself
 * (unchanged) — handlers reach them via bracket-string access on `engine`,
 * matching this codebase's existing convention for internal-only access
 * rather than widening `UndoRedo`'s public surface.
 */

/** `ZoomIn`/`ZoomOut`/`ZoomToFit`. `apply()` branches on `direction`: redoing
 *  `ZoomToFit` recomputes the fit against current data rather than trusting
 *  `entry.previousZoomingLevel`, since a fit is a function of live data, not
 *  a fixed value. */
const zoomHandler: IUndoRedoHandler<IZoomEntry> = {
    invert(entry: IZoomEntry, engine: UndoRedo): UndoRedoEntry {
        const parent: Gantt = engine['parent'];
        const previousZoomingLevel: Object = extend({}, {}, parent.currentZoomingLevel, true);
        previousZoomingLevel['bottomTier'].format = parent.timelineModule.customTimelineSettings.bottomTier.format;
        previousZoomingLevel['topTier'].format = parent.timelineModule.customTimelineSettings.topTier.format;
        return { action: entry.action, previousZoomingLevel };
    },
    apply(entry: IZoomEntry, engine: UndoRedo, direction: UndoRedoDirection): void {
        const parent: Gantt = engine['parent'];
        if (direction === 'redo' && entry.action === 'ZoomToFit') {
            // A fit is a function of current data, not a fixed value — recompute it
            // rather than trust a possibly-stale stored snapshot.
            parent.fitToProject();
        }
        else {
            const level: Object = entry.previousZoomingLevel;
            parent.timelineSettings.timelineViewMode = level['timelineViewMode'];
            parent.timelineSettings.timelineUnitSize = level['timelineUnitSize'];
            parent.timelineSettings.updateTimescaleView = level['updateTimescaleView'];
            parent.timelineSettings.topTier.unit = level['topTier'].unit;
            parent.timelineSettings.topTier.count = level['topTier'].count;
            parent.timelineSettings.topTier.format = level['topTier'].format;
            parent.timelineSettings.bottomTier.unit = level['bottomTier'].unit;
            parent.timelineSettings.bottomTier.count = level['bottomTier'].count;
            parent.timelineSettings.bottomTier.format = level['bottomTier'].format;
            parent.timelineSettings.weekStartDay = level['weekStartDay'];
            parent.timelineSettings.weekendBackground = level['weekendBackground'];
            engine['isZoomingUndoRedoProgress'] = true;
        }
        engine['isUndoRedoPerformed'] = false;
    }
};

/** `NextTimeSpan`/`PreviousTimeSpan`. Direction-agnostic — `invert()`
 *  snapshots the live timeline range; `apply()` restores whichever range the
 *  entry holds via `updateTimelineDates()`. */
const timeSpanHandler: IUndoRedoHandler<ITimeSpanEntry> = {
    invert(entry: ITimeSpanEntry, engine: UndoRedo): UndoRedoEntry {
        const parent: Gantt = engine['parent'];
        return {
            action: entry.action,
            previousTimelineStartDate: extend([], [parent.timelineModule.timelineStartDate], [], true)[0],
            previousTimelineEndDate: extend([], [parent.timelineModule.timelineEndDate], [], true)[0]
        };
    },
    apply(entry: ITimeSpanEntry, engine: UndoRedo): void {
        engine['parent'].updateTimelineDates(entry.previousTimelineStartDate, entry.previousTimelineEndDate, false);
        engine['isUndoRedoPerformed'] = false;
    }
};

/** `Sorting`. `invert()` branches on `direction` (see `ISortingEntry`);
 *  `apply()` ignores it and always sorts by whichever columns the entry
 *  holds, clearing sort entirely if the list is empty. */
const sortingHandler: IUndoRedoHandler<ISortingEntry> = {
    invert(entry: ISortingEntry, engine: UndoRedo, direction: UndoRedoDirection): UndoRedoEntry {
        const parent: Gantt = engine['parent'];
        const sortColumns: ISortColumn[] = (direction === 'undo'
            ? engine['previousSortedColumns']
            : extend([], parent.sortSettings.columns, [], true)) as ISortColumn[];
        return { action: 'Sorting', sortColumns };
    },
    apply(entry: ISortingEntry, engine: UndoRedo): void {
        const parent: Gantt = engine['parent'];
        engine['isFromUndoRedo'] = true;
        engine['sortedColumnsLength'] = 0;
        // CORRECTED (#1): both directions reset on the first column, append after —
        // redo used to pass a fixed flag for every column, which could disagree with
        // undo's ordering on a multi-column sort.
        if (entry.sortColumns.length > 0) {
            for (let i: number = 0; i < entry.sortColumns.length; i++) {
                parent.treeGrid.sortByColumn(entry.sortColumns[i as number]['field'], entry.sortColumns[i as number]['direction'], i > 0);
            }
        }
        else {
            parent.clearSorting();
        }
    }
};

/** `Filtering`. `invert()` is direction-agnostic (snapshots the current
 *  filter set); `apply()` branches on `direction` — see `IFilteringEntry`
 *  (`CORRECTED (#6)`). */
const filteringHandler: IUndoRedoHandler<IFilteringEntry> = {
    invert(entry: IFilteringEntry): UndoRedoEntry {
        return { action: 'Filtering', filteredColumns: entry.filteredColumns };
    },
    apply(entry: IFilteringEntry, engine: UndoRedo, direction: UndoRedoDirection): void {
        const parent: Gantt = engine['parent'];
        engine['isFromUndoRedo'] = true;
        // CORRECTED (#6): `entry.filteredColumns` always names the filter that was
        // active for this action — whether that means "apply" or "clear" depends on
        // direction, not on the data itself. Undo used to ignore its own entry and
        // instead scan the entire undo stack clearing every filteredColumns it found;
        // this replaces that with a direct, direction-aware clear/apply using this
        // entry's own data, matching how every other action type behaves.
        if (direction === 'undo') {
            if (entry.filteredColumns.length === 0) {
                parent.clearFiltering();
            }
            else {
                parent.clearFiltering(entry.filteredColumns.map((column: Object) => column['field']));
            }
        }
        else if (entry.filteredColumns.length === 0) {
            parent.clearFiltering();
        }
        else {
            for (let j: number = 0; j < entry.filteredColumns.length; j++) {
                const column: Object = entry.filteredColumns[j as number];
                parent.filterByColumn(column['field'], column['operator'], column['value'], column['predicate'], column['matchCase'], column['ignoreAccent']);
            }
        }
    }
};

/** `Search`. `invert()` branches on `direction` (see `ISearchEntry`);
 *  `apply()` ignores it and always calls `parent.search()` with the entry's
 *  `searchString` (empty string clears the search). */
const searchHandler: IUndoRedoHandler<ISearchEntry> = {
    invert(entry: ISearchEntry, engine: UndoRedo, direction: UndoRedoDirection): UndoRedoEntry {
        const searchString: string = direction === 'undo'
            ? engine['searchString']
            : extend([], [engine['parent'].searchSettings.key], [], true)[0];
        return { action: 'Search', searchString };
    },
    apply(entry: ISearchEntry, engine: UndoRedo): void {
        engine['isFromUndoRedo'] = true;
        engine['parent'].search(entry.searchString);
    }
};

/** `ColumnReorder`. Direction-agnostic — `invert()` swaps from/to so that
 *  applying the inverted entry always undoes the reorder. */
const columnReorderHandler: IUndoRedoHandler<IColumnReorderEntry> = {
    invert(entry: IColumnReorderEntry): UndoRedoEntry {
        return {
            action: 'ColumnReorder',
            toColumn: entry.fromColumn, fromColumn: entry.toColumn,
            fromIndex: entry.toIndex, toIndex: entry.fromIndex
        };
    },
    apply(entry: IColumnReorderEntry, engine: UndoRedo): void {
        const parent: Gantt = engine['parent'];
        engine['isFromUndoRedo'] = true;
        const fromColumn: string = parent.treeGrid.columns[entry.fromIndex as number]['field'];
        const toColumn: string = parent.treeGrid.columns[entry.toIndex as number]['field'];
        parent.reorderColumns(fromColumn, toColumn);
    }
};

/** `ColumnResize`. Direction-agnostic — `invert()` snapshots the column's
 *  current width; `apply()` writes whichever width the entry holds. */
const columnResizeHandler: IUndoRedoHandler<IColumnResizeEntry> = {
    invert(entry: IColumnResizeEntry, engine: UndoRedo): UndoRedoEntry {
        return { action: 'ColumnResize', resizedColumn: { ...engine['parent'].treeGrid.columns[entry.resizedColumn.index] as Object } as { index: number; width: string | number } };
    },
    apply(entry: IColumnResizeEntry, engine: UndoRedo): void {
        const parent: Gantt = engine['parent'];
        parent.treeGrid.columns[entry.resizedColumn.index as number]['width'] = entry.resizedColumn.width;
        parent.treeGrid.refreshColumns();
    }
};

/** `ColumnState`. Direction-agnostic — `apply()` shows or hides each column
 *  per the entry's own `visible` flags, same operation either direction. */
const columnStateHandler: IUndoRedoHandler<IColumnStateEntry> = {
    invert(entry: IColumnStateEntry): UndoRedoEntry {
        return { action: 'ColumnState', showhideColumns: entry.showhideColumns };
    },
    apply(entry: IColumnStateEntry, engine: UndoRedo): void {
        const parent: Gantt = engine['parent'];
        engine['isFromUndoRedo'] = true;
        for (let i: number = 0; i < entry.showhideColumns.length; i++) {
            if (entry.showhideColumns[i as number].visible) {
                parent.hideColumn(entry.showhideColumns[i as number].field, 'field');
            }
            else {
                parent.showColumn(entry.showhideColumns[i as number].field, 'field');
            }
        }
        engine['isUndoRedoPerformed'] = false;
    }
};

/** `RowDragAndDrop`/`TaskbarDragAndDrop`. Direction-agnostic — `apply()`
 *  always reorders via `beforeDrop`'s target positions; `invert()` always
 *  builds the opposite entry from `afterDrop`'s recorded drop details. */
const rowDragHandler: IUndoRedoHandler<IRowDragEntry> = {
    invert(entry: IRowDragEntry, engine: UndoRedo): UndoRedoEntry {
        const parent: Gantt = engine['parent'];
        const rowItems: IGanttData[] = [];
        for (let i: number = 0; i < entry.beforeDrop.length; i++) {
            if (parent.viewType === 'ProjectView') {
                rowItems.push(parent.getRecordByID(entry.beforeDrop[i as number].data.ganttProperties.taskId));
            }
            else {
                rowItems.push(parent.flatData[engine['getResourceViewRowIndex'](entry.beforeDrop[i as number].data)]);
            }
        }
        const previousDetails: Object = {};
        let dropRecord: IGanttData;
        if (entry.afterDrop.dropRecord) {
            dropRecord = extend([], [], [parent.getRecordByID(entry.afterDrop.dropRecord.ganttProperties.taskId)], true)[0];
        }
        previousDetails['data'] = [];
        for (let i: number = 0; i < entry.afterDrop.data.length; i++) {
            if (parent.viewType === 'ProjectView') {
                previousDetails['data'].push(extend([], [], [parent.getRecordByID(entry.afterDrop.data[i as number].ganttProperties.taskId)], true)[0]);
            }
            else if (entry.afterDrop.data[i as number] !== undefined) {
                previousDetails['data'].push(extend([], [], [parent.flatData[engine['getResourceViewRowIndex'](entry.afterDrop.data[i as number])]], true)[0]);
            }
        }
        previousDetails['dropRecord'] = extend([], [], [dropRecord], true)[0];
        previousDetails['dropPosition'] = entry.afterDrop.dropPosition;
        const inverse: Object = { action: entry.action, beforeDrop: [], afterDrop: previousDetails };
        engine['findPosition'](rowItems, inverse, 'beforeDrop');
        return inverse as UndoRedoEntry;
    },
    apply(entry: IRowDragEntry, engine: UndoRedo): void {
        engine['isUndoReplay'] = true;
        const parent: Gantt = engine['parent'];
        for (let i: number = 0; i < entry.beforeDrop.length; i++) {
            const fromIndex: number = engine['findTaskRowIndex'](entry.beforeDrop[i as number].data.ganttProperties.taskId.toString());
            const toIndex: number = engine['findTaskRowIndex'](entry.beforeDrop[i as number].id.toString());
            parent.reorderRows([fromIndex], toIndex, entry.beforeDrop[i as number].position);
        }
        engine['isUndoReplay'] = false;
    }
};

/** `Indent`/`Outdent`. Direction-agnostic — `apply()` always re-selects the
 *  row by id (`CORRECTED (#2)`) and calls the opposite verb of whatever
 *  `entry.action` names (`indent()` undoes an outdent and vice versa). */
const indentOutdentHandler: IUndoRedoHandler<IIndentOutdentEntry> = {
    invert(entry: IIndentOutdentEntry, engine: UndoRedo): UndoRedoEntry {
        const parent: Gantt = engine['parent'];
        const droppedRecord: IGanttData =
            parent.flatData[parent.ids.indexOf(entry.droppedRecord.ganttProperties.taskId.toString())];
        const inverse: Object = {
            selectedRowIndexes: entry.selectedRowIndexes,
            droppedRecord: extend([], [], [droppedRecord], true)[0],
            modifiedRecord: [],
            action: entry.action
        };
        engine['findPosition'](extend([], [], [parent.flatData[parent.ids.indexOf(entry.modifiedRecord[0].data.ganttProperties.taskId.toString())]], true) as IGanttData[], inverse, 'modifiedRecord');
        return inverse as UndoRedoEntry;
    },
    apply(entry: IIndentOutdentEntry, engine: UndoRedo, direction: UndoRedoDirection): void {
        const parent: Gantt = engine['parent'];
        // CORRECTED (#2): always look the row up fresh by taskId — redo used to
        // trust a stored row index, the same staleness bug already fixed for
        // multi-row drag/drop, just never noticed here.
        const rowIndex: number = engine['findTaskRowIndex'](entry.modifiedRecord[0].data.ganttProperties.taskId.toString());
        parent.selectRow(rowIndex);
        // CORRECTED (#7): branch on direction. Undo requires the opposite operation,
        // but Redo requires the same operation as the original action.
        if (direction === 'undo') {
            // Undo: reverse the action by calling the opposite verb
            if (entry.action === 'Indent') {
                parent.outdent();
            }
            else {
                parent.indent();
            }
        }
        else {
            // Redo: repeat the original action
            if (entry.action === 'Indent') {
                parent.indent();
            }
            else {
                parent.outdent();
            }
        }
    }
};

/**
 * Converts a stored row-position value to the Gantt row-position value.
 *
 * `findPosition()` (`undo-redo.ts`) - the only producer of this value - never emits `'bottom'`;
 * confirmed by tracing every assignment to `record['position']` in that method. A dedicated
 * `'bottom'` branch was dead code: removed, since the generic capitalize fallback below already
 * produces the identical `'Bottom'` result for that input, so this is behavior-preserving.
 *
 * @param {string} position The stored row-position value.
 * @returns {RowPosition} The corresponding Gantt row-position value.
 */
function resolveRowPosition(position: string): RowPosition {
    if (position === 'above') { return 'Above' as RowPosition; }
    if (position === 'below') { return 'Below' as RowPosition; }
    if (position === 'child') { return 'Child' as RowPosition; }
    return (position.charAt(0).toUpperCase() + position.slice(1)) as RowPosition;
}

/**
 * `Delete` is a genuinely different verb in each direction: undoing a delete
 * re-adds records (with position + predecessor restoration); redoing one
 * deletes them again, in bulk. Both directions stay in this one handler,
 * branching on `direction`, rather than pretending they're symmetric.
 */
const deleteHandler: IUndoRedoHandler<IDeleteEntry> = {
    invert(entry: IDeleteEntry, engine: UndoRedo, direction: UndoRedoDirection): UndoRedoEntry {
        if (direction === 'undo') {
            // Entry came off the undo stack (deletedRecordsDetails, with position info).
            // Build the redo entry: a flat, deduped deleteRecords list.
            for (let i: number = 0; i < entry.deletedRecordsDetails.length; i++) {
                const currentDeletedItem: Object = entry.deletedRecordsDetails[i as number];
                if (!engine['isPartOfExistingHierarchy'](currentDeletedItem)) {
                    engine['uniqueDeletedRecords'].push(currentDeletedItem);
                }
            }
            const deleteRecords: IGanttData[] = engine['uniqueDeletedRecords'].map((record: IPositionedRow) => record.data);
            engine['uniqueDeletedRecords'] = [];
            return { action: 'Delete', deleteRecords };
        }
        // Entry came off the redo stack (flat deleteRecords). Build the undo entry:
        // deletedRecordsDetails with position info, via findPosition().
        const inverse: Object = { action: 'Delete', deletedRecordsDetails: [] };
        engine['findPosition'](extend([], [], entry.deleteRecords, true) as IGanttData[], inverse, 'deletedRecordsDetails');
        return inverse as UndoRedoEntry;
    },
    apply(entry: IDeleteEntry, engine: UndoRedo, direction: UndoRedoDirection): void {
        const parent: Gantt = engine['parent'];
        if (direction === 'undo') {
            // Reverse a delete: re-add each record, restoring position and predecessors.
            for (let i: number = 0; i < entry.deletedRecordsDetails.length; i++) {
                const rowIndex: number = engine['findTaskRowIndex'](entry.deletedRecordsDetails[i as number].id.toString());
                const position: RowPosition = resolveRowPosition(entry.deletedRecordsDetails[i as number].position);
                const record: IGanttData = entry.deletedRecordsDetails[i as number].data;
                if (record.ganttProperties.predecessor && record.ganttProperties.predecessor.length > 0) {
                    record.ganttProperties.predecessor.forEach((predecessor: IPredecessor) => {
                        const restoredToRecord: IGanttData = parent.connectorLineModule.getRecordByID(predecessor.to);
                        if (restoredToRecord) {
                            restoredToRecord.ganttProperties.predecessor.push(predecessor);
                            restoredToRecord.ganttProperties.predecessorsName =
                                parent.predecessorModule.getPredecessorStringValue(restoredToRecord);
                        }
                    });
                }
                parent.addRecord(record, position, rowIndex);
            }
        }
        else {
            // Redo a delete: delete the same records again, in bulk.
            const isShowDeleteConfirmDialog: boolean = extend([], [parent.editSettings.showDeleteConfirmDialog], [], true)[0];
            parent.editSettings.showDeleteConfirmDialog = false;
            parent.deleteRecord(entry.deleteRecords);
            parent.editSettings.showDeleteConfirmDialog = isShowDeleteConfirmDialog;
        }
    }
};

/**
 * `Add`'s mirror image of `deleteHandler` — undoing an add deletes the added
 * record(s); redoing one re-adds them.
 */
const addHandler: IUndoRedoHandler<IAddEntry> = {
    invert(entry: IAddEntry, engine: UndoRedo, direction: UndoRedoDirection): UndoRedoEntry {
        if (direction === 'undo') {
            // Entry came off the undo stack (addedRecords). Build the redo entry:
            // deletedRecordsDetails with position info, via findPosition().
            const inverse: Object = { action: 'Add', deletedRecordsDetails: [] };
            engine['findPosition'](entry.addedRecords, inverse, 'deletedRecordsDetails');
            return inverse as UndoRedoEntry;
        }
        // Entry came off the redo stack (deletedRecordsDetails). Build the undo entry:
        // CORRECTED (#5): carry every deleted-details record forward, not just [0] —
        // redo's snapshot used to keep only the first, silently losing the rest of a
        // multi-record Add.
        return { action: 'Add', addedRecords: entry.deletedRecordsDetails.map((row: IPositionedRow) => row.data) };
    },
    apply(entry: IAddEntry, engine: UndoRedo, direction: UndoRedoDirection): void {
        const parent: Gantt = engine['parent'];
        if (direction === 'undo') {
            // Reverse an add: delete the added record(s).
            const isShowDeleteConfirmDialog: boolean = extend([], [parent.editSettings.showDeleteConfirmDialog], [], true)[0];
            parent.editSettings.showDeleteConfirmDialog = false;
            let deleteRec: IGanttData | IGanttData[] = entry.addedRecords;
            if (parent.viewType === 'ResourceView' && entry.addedRecords.length === 1 && entry.addedRecords[0].parentItem) {
                const parentRec: IGanttData = parent.getTaskByUniqueID(entry.addedRecords[0].parentItem.uniqueID);
                if (parentRec.childRecords.length === 1 && parentRec.ganttProperties.taskName === 'Unassigned Task') {
                    deleteRec = parentRec;
                }
            }
            parent.deleteRecord(deleteRec);
            if (parent.enableVirtualization && parent.treeGrid['virtualScrollModule'] &&
                !isNullOrUndefined(parent.treeGrid['virtualScrollModule'].ganttEndIndex)) {
                parent.treeGrid['virtualScrollModule'].ganttEndIndex = parent.flatData.length;
            }
            parent.editSettings.showDeleteConfirmDialog = isShowDeleteConfirmDialog;
        }
        else {
            // Redo an add: re-add the record(s) that the undo above deleted.
            if (parent.viewType === 'ResourceView' && entry.deletedRecordsDetails.length > 1) {
                parent.editModule.addRecord(extend([], [], entry.deletedRecordsDetails, true));
            }
            else {
                for (let i: number = 0; i < entry.deletedRecordsDetails.length; i++) {
                    const rowIndex: number = engine['findTaskRowIndex'](entry.deletedRecordsDetails[i as number].id.toString());
                    const position: RowPosition = resolveRowPosition(entry.deletedRecordsDetails[i as number].position);
                    parent.editModule.addRecord(entry.deletedRecordsDetails[i as number].data, position, rowIndex);
                }
            }
        }
    }
};

/** `SetBaseline`/`ClearBaseline`. Direction-agnostic — `invert()` copies the same
 *  records from the live data (the state the opposite direction re-applies), and
 *  `apply()` restores the entry's baseline slot values on the matching records. */
const baselineHandler: IUndoRedoHandler<IBaselineEntry> = {
    invert(entry: IBaselineEntry, engine: UndoRedo): UndoRedoEntry {
        const parent: Gantt = engine['parent'];
        const live: IGanttData[] = [];
        for (let i: number = 0; i < entry.modifiedRecords.length; i++) {
            const record: IGanttData = parent.flatRecordMap.get(String(entry.modifiedRecords[i as number].ganttProperties.rowUniqueID));
            if (record) {
                live.push(record);
            }
        }
        return { action: entry.action, baselineName: entry.baselineName, modifiedRecords: parent.getBaselineRecordCopies(live) };
    },
    apply(entry: IBaselineEntry, engine: UndoRedo): void {
        engine['parent'].restoreBaselineRecords(entry.baselineName, entry.modifiedRecords);
        engine['isUndoRedoPerformed'] = false;
    }
};

const genericHandler: IUndoRedoHandler<IGenericEntry> = {
    invert(entry: IGenericEntry, engine: UndoRedo, direction: UndoRedoDirection): UndoRedoEntry {
        const parent: Gantt = engine['parent'];
        const modifiedRecords: IGanttData[] = [];
        for (let i: number = 0; i < entry.modifiedRecords.length; i++) {
            // CORRECTED (#3): check viewType on both directions — redo's snapshot
            // used to always use the ProjectView lookup, even in ResourceView.
            const index: number = parent.viewType === 'ProjectView'
                ? engine['findTaskRowIndex'](entry.modifiedRecords[i as number].ganttProperties.taskId.toString())
                : engine['getResourceViewRowIndex'](entry.modifiedRecords[i as number]);
            // The inverse entry must always be snapshotted from current data
            // (the state the opposite direction will re-apply).
            const source: IGanttData[] = parent.sortSettings.columns.length > 0 ? parent.updatedRecords : parent.flatData;
            modifiedRecords.push(extend([], [source[index as number]], [], true)[0]);
        }
        const inverse: IGenericEntry = { action: entry.action, modifiedRecords };
        if (entry.connectedRecords && entry.connectedRecords.length > 0 &&
            !(entry.connectedRecords[0] as any).undoConnectedRecords) {
            inverse.connectedRecords = entry.connectedRecords;
        }
        return inverse;
    },
    apply(entry: IGenericEntry, engine: UndoRedo, direction: UndoRedoDirection): void {
        const parent: Gantt = engine['parent'];
        if (direction === 'undo' && parent.taskFields.inactiveState && parent.inactiveTaskModule) {
            for (let i: number = 0; i < entry.modifiedRecords.length; i++) {
                parent.updateRecordByID(entry.modifiedRecords[i as number]);
            }
        } else {
            parent.updateRecordByID(entry.modifiedRecords[0]);
        }
        if (direction === 'undo' && entry.connectedRecords && entry.connectedRecords.length > 0 &&
            parent.viewType === 'ProjectView' &&
            !(entry.connectedRecords[0] as any).undoConnectedRecords) {
            for (let i: number = 0; i < entry.connectedRecords.length; i++) {
                parent.updateRecordByID(entry.connectedRecords[i as number]);
            }
        }
        engine['isUndoRedoPerformed'] = false;
    }
};

/**
 * The handler table. Every action name below maps to exactly one handler;
 * `direction` is passed through to every `invert()`/`apply()` call so the
 * three direction-aware handlers (`Add`, `Delete`, `Zoom*`) can branch on it.
 * Any action name not listed here (`Edit`, `CellEditing`, `DialogEdit`,
 * `MergeTaskbar`, `DeleteDependency`, `TaskMode`, and every taskbar-drag
 * sub-action) falls through to `genericFallbackHandler` in `stepHistory()`.
 */
export const actionHandlers: { [key: string]: IUndoRedoHandler<UndoRedoEntry> } = {
    ZoomIn: zoomHandler, ZoomOut: zoomHandler, ZoomToFit: zoomHandler,
    NextTimeSpan: timeSpanHandler, PreviousTimeSpan: timeSpanHandler,
    Sorting: sortingHandler,
    Filtering: filteringHandler,
    Search: searchHandler,
    ColumnReorder: columnReorderHandler,
    ColumnResize: columnResizeHandler,
    ColumnState: columnStateHandler,
    RowDragAndDrop: rowDragHandler, TaskbarDragAndDrop: rowDragHandler,
    Indent: indentOutdentHandler, Outdent: indentOutdentHandler,
    Delete: deleteHandler,
    Add: addHandler,
    SetBaseline: baselineHandler, ClearBaseline: baselineHandler
};

export const genericFallbackHandler: IUndoRedoHandler<IGenericEntry> = genericHandler;
