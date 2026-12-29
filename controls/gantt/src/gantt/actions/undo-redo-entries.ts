import { IGanttData } from '../base/interface';
import { SortDirection } from '../base/enum';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { UndoRedo } from './undo-redo';

/**
 * The 18 public action names (see `GanttAction`, `base/enum.ts`), plus the
 * internal-only names the undo/redo stack has always actually carried for
 * Edit-shaped actions that never got their own branch. Widening the public
 * `GanttAction` type to match reality (rather than the 18 documented names)
 * is a deliberate choice left to whoever owns the public API surface, not
 * decided here.
 */
export type UndoRedoActionName =
    | 'Edit' | 'Add' | 'Delete' | 'TaskbarDragAndDrop' | 'RowDragAndDrop'
    | 'Indent' | 'Outdent' | 'Sorting' | 'Filtering' | 'Search'
    | 'ColumnReorder' | 'ColumnResize' | 'ColumnState'
    | 'NextTimeSpan' | 'PreviousTimeSpan' | 'ZoomIn' | 'ZoomOut' | 'ZoomToFit'
    | 'CellEditing' | 'DialogEdit' | 'MergeTaskbar' | 'DeleteDependency' | 'TaskMode'
    | 'LeftResizing' | 'RightResizing' | 'ProgressResizing' | 'ChildDrag' | 'ParentDrag'
    | 'MilestoneDrag' | 'ManualParentDrag' | 'ParentResizing'
    | 'ConnectorPointLeftDrag' | 'ConnectorPointRightDrag' | 'SetBaseline' | 'ClearBaseline';

/** A row's position relative to an anchor row, as computed by `findPosition()`. */
export interface IPositionedRow {
    data: IGanttData;
    id: string;
    position: 'above' | 'below' | 'child';
}

/** Consumed by `zoomHandler`. `previousZoomingLevel` is a full snapshot of
 *  `Gantt.currentZoomingLevel` (with the live timeline's tier formats merged
 *  in) — `invert()` ignores `direction` and always re-snapshots the current
 *  level; `apply()` branches on `direction` (redoing `ZoomToFit` recomputes
 *  the fit instead of trusting this snapshot). */
export interface IZoomEntry {
    action: 'ZoomIn' | 'ZoomOut' | 'ZoomToFit';
    previousZoomingLevel: Object;
}

/** Consumed by `timeSpanHandler`. Snapshots the timeline's visible date range
 *  before the span change; direction-agnostic — both undo and redo restore
 *  whichever range this entry holds. */
export interface ITimeSpanEntry {
    action: 'NextTimeSpan' | 'PreviousTimeSpan';
    previousTimelineStartDate: Date;
    previousTimelineEndDate: Date;
}

/** One column's sort state, as `TreeGrid.sortSettings.columns` stores it. */
export interface ISortColumn {
    field: string;
    direction: SortDirection;
}

/** Consumed by `sortingHandler`. `invert()` branches on `direction`: an undo
 *  entry's `sortColumns` comes from the engine's own cached
 *  `previousSortedColumns`, a redo entry's from the live
 *  `parent.sortSettings.columns` — the two are not interchangeable, which is
 *  why this is one of the direction-branching entry types despite `apply()`
 *  itself ignoring `direction`. */
export interface ISortingEntry {
    action: 'Sorting';
    sortColumns: ISortColumn[];
}

/** One column's filter state, as `TreeGrid.filterSettings` stores it. */
export interface IFilterColumn {
    field: string;
    operator: string;
    value: string | number | Date | boolean;
    predicate: string;
    matchCase: boolean;
    ignoreAccent: boolean;
}

/** Consumed by `filteringHandler`. `apply()` branches on `direction`
 *  (`CORRECTED (#6)`): the same `filteredColumns` list means "clear these"
 *  on undo and "re-apply these" on redo — the entry's data never changes
 *  shape, only what `apply()` does with it does. */
export interface IFilteringEntry {
    action: 'Filtering';
    filteredColumns: IFilterColumn[];
}

/** Consumed by `searchHandler`. `invert()` branches on `direction`, same
 *  reasoning as `ISortingEntry`: undo reads the engine's cached
 *  `searchString`, redo reads the live `parent.searchSettings.key`. */
export interface ISearchEntry {
    action: 'Search';
    searchString: string;
}

/** Consumed by `columnReorderHandler`. Direction-agnostic — `invert()`
 *  simply swaps from/to, so applying the inverted entry undoes the reorder
 *  regardless of which direction it's stepped from. */
export interface IColumnReorderEntry {
    action: 'ColumnReorder';
    fromColumn: string;
    toColumn: string;
    fromIndex: number;
    toIndex: number;
}

/** Consumed by `columnResizeHandler`. Direction-agnostic — `invert()`
 *  snapshots the column's current width; `apply()` writes whichever width
 *  the entry holds. */
export interface IColumnResizeEntry {
    action: 'ColumnResize';
    resizedColumn: { index: number; width: string | number };
}

/** One column's visibility state. */
export interface IShowHideColumn {
    field: string;
    visible: boolean;
}

/** Consumed by `columnStateHandler`. Direction-agnostic — `apply()` shows or
 *  hides each column per this entry's own `visible` flags. */
export interface IColumnStateEntry {
    action: 'ColumnState';
    showhideColumns: IShowHideColumn[];
}

/** Consumed by `rowDragHandler` (also used for `TaskbarDragAndDrop`).
 *  Direction-agnostic — `apply()` always reorders via `beforeDrop`'s target
 *  positions; `invert()` builds the opposite entry from `afterDrop`'s
 *  recorded drop details regardless of which direction it's stepped from. */
export interface IRowDragEntry {
    action: 'RowDragAndDrop' | 'TaskbarDragAndDrop';
    beforeDrop: IPositionedRow[];
    afterDrop: { data: IGanttData[]; dropRecord: IGanttData; dropPosition: string };
}

/** Consumed by `indentOutdentHandler`. Direction-agnostic — `apply()` always
 *  re-selects the row by id (`CORRECTED (#2)`) and calls the opposite verb
 *  (`indent()`/`outdent()`) of whatever `entry.action` names. */
export interface IIndentOutdentEntry {
    action: 'Indent' | 'Outdent';
    selectedRowIndexes: number[];
    droppedRecord: IGanttData;
    modifiedRecord: IPositionedRow[];
}

/**
 * `deleteRecords`/`deletedRecordsDetails` are both optional because the
 * entry's shape alternates depending on which stack it sits on: an entry
 * popped off the UNDO stack carries `deletedRecordsDetails` (position info,
 * needed to re-add each record); the REDO entry built from it carries only
 * the flat `deleteRecords` (position doesn't matter for a deletion).
 */
export interface IDeleteEntry {
    action: 'Delete';
    deleteRecords?: IGanttData[];
    deletedRecordsDetails?: IPositionedRow[];
}

/** Mirrors `IDeleteEntry` — `addedRecords` (undo-stack shape) vs.
 * `deletedRecordsDetails` (redo-stack shape, position info to re-add). */
export interface IAddEntry {
    action: 'Add';
    addedRecords?: IGanttData[];
    deletedRecordsDetails?: IPositionedRow[];
}

/** Consumed by `baselineHandler` (`SetBaseline`/`ClearBaseline`). `modifiedRecords`
 *  are full record copies, like every other record-based entry; `invert()` copies the
 *  same records from the live data, `apply()` restores the slot named by `baselineName`. */
export interface IBaselineEntry {
    action: 'SetBaseline' | 'ClearBaseline';
    baselineName: string;
    modifiedRecords: IGanttData[];
}

/**
 * The generic bucket for `Edit` and every internal-only action that only
 * ever needs "which records changed" — `CellEditing`, `DialogEdit`,
 * `MergeTaskbar`, `DeleteDependency`, `TaskMode`, and every taskbar-drag
 * sub-action (`LeftResizing`, `RightResizing`, etc.).
 */
export interface IGenericEntry {
    action: UndoRedoActionName;
    modifiedRecords: IGanttData[];
    connectedRecords?: IGanttData[];
}

export type UndoRedoEntry =
    | IZoomEntry | ITimeSpanEntry | ISortingEntry | IFilteringEntry | ISearchEntry
    | IColumnReorderEntry | IColumnResizeEntry | IColumnStateEntry
    | IRowDragEntry | IIndentOutdentEntry | IDeleteEntry | IAddEntry | IBaselineEntry | IGenericEntry;

/** Which stack an entry is being stepped from — `'undo'` (source = undo
 * stack) or `'redo'` (source = redo stack). Half the handlers ignore it;
 * `Add` and `Delete` branch on it in both `invert()` and `apply()` because
 * reversing one is a genuinely different verb per direction; `Zoom*` branches
 * on it in `apply()` only (redoing `ZoomToFit` recomputes instead of
 * restoring); `Sorting` and `Search` branch on it in `invert()` only (which
 * cached value to read differs by direction, see `ISortingEntry`/
 * `ISearchEntry`); `Filtering` branches on it in `apply()` only (`CORRECTED
 * (#6)`, see `IFilteringEntry`). See `IUndoRedoHandler`. */
export type UndoRedoDirection = 'undo' | 'redo';

/**
 * One handler per distinct invert/apply behavior. Takes the `UndoRedo`
 * engine itself, not just `Gantt` — Sorting and Search need the engine's
 * own cached state (e.g. the sort columns as they stood before the action
 * began), not only the live Gantt instance. Handlers read `engine['parent']`
 * for Gantt-level access and the engine's other fields directly via
 * bracket-string access, matching this codebase's existing convention for
 * internal-only access rather than widening `UndoRedo`'s public surface.
 */
export interface IUndoRedoHandler<T extends UndoRedoEntry> {
    /** Build the entry needed to reverse `entry`, from the CURRENT live state.
     *  Called once per step — the single place each action type's
     *  "what's the opposite" logic is written, replacing the current two
     *  duplicated copies. Named `invert` rather than the more generic
     *  `snapshot` because that's precisely what it does: produce this
     *  entry's inverse. */
    invert(entry: T, engine: UndoRedo, direction: UndoRedoDirection): UndoRedoEntry;
    /** Apply `entry`'s described state to the live Gantt. `direction` is read
     *  by `Add`, `Delete`, and `Zoom*`'s `apply()` — see `UndoRedoDirection`'s
     *  doc comment for the full, per-handler breakdown of who branches on it
     *  and in which of `invert()`/`apply()`, and each handler's own comments
     *  in `undo-redo-handlers.ts` for why. */
    apply(entry: T, engine: UndoRedo, direction: UndoRedoDirection): void;
}
