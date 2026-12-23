import { Component, createElement, Complex, addClass, removeClass, Event, EmitType, formatUnit, Browser, closest, initializeTelemetry } from '@syncfusion/ej2-base';
import { Internationalization, extend, getValue, isObjectArray, isObject, setValue, isUndefined } from '@syncfusion/ej2-base';
import { Property, NotifyPropertyChanges, INotifyPropertyChanged, L10n, ModuleDeclaration, EventHandler } from '@syncfusion/ej2-base';
import { isNullOrUndefined, KeyboardEvents, KeyboardEventArgs, Collection, append, remove } from '@syncfusion/ej2-base';
import { getBaselineFieldNames, IBaselineFieldNames } from '../utils';
import { createSpinner, showSpinner, hideSpinner, Dialog } from '@syncfusion/ej2-popups';
import { RowDragEventArgs, GridColumn, DataSourceChangedEventArgs} from '@syncfusion/ej2-grids';
import { GanttModel } from './gantt-model';
import { Gantt } from './gantt';
import { HierarchyCheckboxMode, AggregateRowModel } from '@syncfusion/ej2-treegrid';
import { TaskProcessor } from '../task-processor';
import { GanttChart } from '../gantt-chart';
import { Timeline } from '../../renderer/timeline';
import { GanttTreeGrid } from '../tree-grid';
import { Toolbar } from '../../actions/toolbar';
import { CriticalPath } from '../../actions/critical-path';
import { IGanttData, IWorkingTimeRange, IQueryTaskbarInfoEventArgs, BeforeTooltipRenderEventArgs, IDependencyEventArgs, IGanttTaskInfo, ITaskSegment, IBaselineRecord, IBaselineValues, IDateSnapshot } from '../interface';
import { DataStateChangeEventArgs } from '@syncfusion/ej2-treegrid';
import { ITaskbarEditedEventArgs, IParent, ITaskData, PdfColumnHeaderQueryCellInfoEventArgs } from '../interface';
import { ICollapsingEventArgs, CellEditArgs, PdfQueryTimelineCellInfoEventArgs } from '../interface';
import { IConnectorLineObject, IValidateArgs, IValidateMode, ITaskAddedEventArgs, IKeyPressedEventArgs, IEventMarkerInfo } from '../interface';
import { PdfExportProperties, ISplitterResizedEventArgs, IcsExportProperties, BeforeIcsExportArgs, IcsExportCompleteArgs } from '../interface';
import { ZoomEventArgs, IActionBeginEventArgs, CellSelectingEventArgs, RowDeselectEventArgs, PdfQueryCellInfoEventArgs } from '../interface';
import { ITimeSpanEventArgs, ZoomTimelineSettings, QueryCellInfoEventArgs, RowDataBoundEventArgs, RowSelectEventArgs } from '../interface';
import { TaskFieldsModel, TimelineSettingsModel, SplitterSettingsModel, SortSettings, SortSettingsModel, CalendarSettingsModel, CalendarSettings, CalendarExceptionModel, DomVirtualizationSettingsModel } from '../../models/models';
import { EventMarkerModel, ProgressLineSettingsModel, AddDialogFieldSettingsModel, EditDialogFieldSettingsModel, EditSettingsModel } from '../../models/models';
import { HolidayModel, DayWorkingTimeModel, FilterSettingsModel, SelectionSettingsModel, LoadingIndicatorModel, LoadingIndicator } from '../../models/models';
import { TaskFields, TimelineSettings, Holiday, EventMarker, DayWorkingTime, EditSettings, SelectionSettings } from '../../models/models';
import { FilterSettings, SplitterSettings, TooltipSettings, LabelSettings, LabelSettingsModel } from '../../models/models';
import { SearchSettingsModel, SearchSettings, ResourceFields, ResourceFieldsModel } from '../../models/models';
import { ItemModel, ClickEventArgs } from '@syncfusion/ej2-navigations';
import { DateProcessor } from '../date-processor';
import { ChartRows } from '../../renderer/chart-rows';
import { Dependency } from '../../task-dependency/dependency';
import * as cls from '../css-constants';
import { Query, DataManager } from '@syncfusion/ej2-data';
import { Column, ColumnModel } from '../../models/column';
import { TreeGrid, FilterSettingsModel as TreeGridFilterSettingModel } from '@syncfusion/ej2-treegrid';
import { Sort } from '../../actions/sort';
import { CellSelectEventArgs, ISelectedCell, ContextMenuItemModel } from '@syncfusion/ej2-grids';
import { CellDeselectEventArgs, IIndex, FailureEventArgs } from '@syncfusion/ej2-grids';
import { HeaderCellInfoEventArgs, ColumnMenuClickEventArgs, ColumnMenuOpenEventArgs } from '@syncfusion/ej2-grids';
import { ColumnMenuItemModel, ExcelQueryCellInfoEventArgs } from '@syncfusion/ej2-grids';
import { ExcelExportProperties, ExcelExportCompleteArgs, ExcelHeaderQueryCellInfoEventArgs } from '@syncfusion/ej2-grids';
import { RowDD } from '../../actions/rowdragdrop';
import { Filter } from '../../actions/filter';
import { FilterEventArgs, SortEventArgs, ResizeArgs, ColumnDragEventArgs, getActualProperties, BeforeDataBoundArgs } from '@syncfusion/ej2-grids';
import { RenderDayCellEventArgs } from '@syncfusion/ej2-calendars';
import { ConnectorLine } from '../../task-dependency/connector-line';
import { ConnectorLineEdit } from '../../task-dependency/connector-line-edit';
import { Edit } from '../../actions/edit';
import { Splitter } from '../splitter';
import { ResizeEventArgs, ResizingEventArgs } from '@syncfusion/ej2-layouts';
import { TooltipSettingsModel } from '../../models/tooltip-settings-model';
import { Tooltip } from '../../renderer/tooltip';
import { ToolbarItem, ColumnMenuItem, RowPosition, DurationUnit, SortDirection, GanttAction, ViolationType, DependencyType } from '../enum';
import { GridLine, ContextMenuItem, ScheduleMode, ViewType } from '../enum';
import { Selection } from '../../actions/selection';
import { ExcelExport } from '../../actions/excel-export';
import { DayMarkers } from '../../actions/day-markers';
import { ProgressLine } from '../../actions/progress-line';
import { SCurve } from '../../renderer/scurve';
import { SCurveSettingsModel } from '../../models/scurve-settings-model';
import { ContextMenu } from '../../actions/context-menu';
import { RowSelectingEventArgs } from '../interface';
import { ContextMenuOpenEventArgs as CMenuOpenEventArgs, ContextMenuClickEventArgs as CMenuClickEventArgs, CalendarExceptionResult  } from '../interface';
import { ColumnMenu } from '../../actions/column-menu';
import { ITaskbarClickEventArgs, RecordDoubleClickEventArgs, IMouseMoveEventArgs } from '../interface';
import { PdfExport } from '../../actions/pdf-export';
import { IcsExport } from '../../actions/ics-export';
import { WorkUnit, TaskType } from '../enum';
import { FocusModule } from '../../actions/keyboard';
import { VirtualScroll } from '../../actions/virtual-scroll';
import { DomVirtualization } from '../../actions/dom-virtualization';
import { isCountRequired, parentsUntil, isRemoteData } from '../utils';
import { TaskbarEdit } from '../../actions/taskbar-edit';
import { UndoRedo } from '../../actions/undo-redo';
import { WeekWorkingTimeModel } from '../../models/week-working-time-model';
import { WeekWorkingTime } from '../../models/week-working-time';
import {CellSaveArgs} from '@syncfusion/ej2-grids';
import { cyclicValidator } from '../../actions/validator';
import { CalendarModule } from '../calendar-module';
import { CalendarContext } from '../calendar-context';
import { NotesEditor } from '../../actions/notes-editor';
import { InactiveTask } from '../../actions/inactive-task';
import { Aggregate } from '../../actions/aggregate-columns';
import{ Recurrence } from '../../base/recurrence';
/**
 * All field declarations for the `Gantt` chain, plus the record/task lookup helpers and
 * date-time primitives that the rest of the chain relies on.
 *
 * Every `@Property`/`@Event`/`@Complex`/`@Collection`-decorated member lives only in the
 * final `Gantt` class (see ./gantt.ts) so that decorator declaration order is preserved
 * exactly - this layer only carries `abstract` property placeholders for those members
 * (this TypeScript version has no `declare` class fields) so that methods anywhere in the
 * chain can reference them; `Gantt` supplies the real, decorated implementation.
 *
 * Depth 0 - nothing here calls a sibling method defined in a layer above it, which is why
 * it sits at the bottom of the chain and holds the field declarations for the whole class.
 *
 * One layer of the `Gantt` class, not a collaborator. `Gantt` extends the top of this
 * chain, so every member below is part of `Gantt` at runtime. See ./gantt.ts for the full
 * chain.
 */
export abstract class GanttCore extends Component<HTMLElement> {
    /** @hidden */
    public chartPane: HTMLElement;
    /** @hidden */
    public treeGridPane: HTMLElement;
    /** @hidden */
    protected contentMaskTable: Element;
    /** @hidden */
    protected headerMaskTable: Element;
    /** @hidden */
    protected isProjectDateUpdated: boolean;
    /** @hidden */
    public renderedMultiBaseline: boolean;
    /** @hidden */
    public baselineVisibility: { [key: string]: boolean } = {};
    /* eslint-disable-next-line */
    public currentSelection: any;
    public columnLoop: number;
    protected isRowSelected: boolean = false;
    public showIndicator: boolean = true;
    public singleTier: number = 0;
    protected cyclicValidator: cyclicValidator;
    protected regenerateCycles: boolean = false;
    public isVirtualScroll: boolean;
    protected isVirtualScrollAction: boolean;
    public expandedRecords: IGanttData[] = [];
    public scrollLeftValue: number;
    public isToolBarClick: boolean;
    public isLocaleChanged: boolean = false;
    protected triggeredColumnName: string = '';
    public dataMap: Map<string, IGanttData>;
    public initialLoadData: Object;
    public previousGanttColumns: ColumnModel[];
    public previousZoomingLevel: Object;
    protected totalUndoAction: number = 0;
    public previousFlatData: IGanttData[] = [];
    private recordIdCache: Map<string, IGanttData> = new Map();
    private recordIdCacheSource: string[] = null;
    private recordIdCacheLength: number = -1;

    protected isExpandPerformed: boolean = false;
    protected isCollapsePerformed: boolean = false;
    protected oldRecords: IGanttData[] = [];
    protected updateDuration: boolean = false;
    protected isConvertedMilestone: boolean = false;
    protected isDynamicDataUpdate: boolean = false;
    protected splitterUpdateType: string;
    protected skipOffsetUpdate: boolean = false;
    protected registeredTemplate: Object;
    protected initialHierarchyMode: string;
    /** @hidden */
    public topBottomHeader: number;
    /** @hidden */
    public splitterElement: HTMLElement;
    /** @hidden */
    public toolbarModule: Toolbar;
    /** @hidden */
    public focusModule: FocusModule;
    /** @hidden */
    public ganttChartModule: GanttChart;
    /** @hidden */
    public treeGridModule: GanttTreeGrid;
    /** @hidden */
    public chartRowsModule: ChartRows;
    /** @hidden */
    public connectorLineModule: ConnectorLine;
    public taskbarEditModule: TaskbarEdit;
    /** @hidden */
    public connectorLineEditModule: ConnectorLineEdit;
    /** @hidden */
    public splitterModule: Splitter;
    /** @hidden */
    public isCancelled: boolean = false;
    /** @hidden */
    public isCollapseAll : boolean = false;
    /** @hidden */
    public treeGrid: TreeGrid;
    /** @hidden */
    public controlId: string;
    /** @hidden */
    public ganttHeight: number;
    /** @hidden */
    public initialChartRowElements: NodeListOf<Element>;
    /** @hidden */
    public ganttWidth: number;
    /** @hidden */
    public predecessorModule: Dependency;
    /** @hidden */
    public localeObj: L10n;
    /** @hidden */
    public dataOperation: TaskProcessor;
    /** @hidden */
    public flatData: IGanttData[];
    /** @hidden */
    public uniqueIDMap: Map<string, IGanttData> = new Map<string, IGanttData>();
    /** @hidden */
    public currentViewData: IGanttData[];
    /** @hidden */
    public updatedRecords: IGanttData[];
    /** @hidden */
    public ids: string[];
    /** Record lookup cache keyed by the `ids` entries (rowUniqueID) for O(1) `getRecordByID` resolution. */
    /** @hidden */
    public flatRecordMap: Map<string, IGanttData> = new Map<string, IGanttData>();
    /** resource-task Ids */
    /** @hidden */
    public taskIds: string[];
    /** @hidden */
    public previousRecords: object = {};
    /** Snapshots of each task's pre-dependency-validation dates, keyed by task ID (rowUniqueID in ProjectView, taskId in ResourceView). */
    /** @hidden */
    public inactiveDateSnapshots: Map<string, IDateSnapshot> = new Map<string, IDateSnapshot>();
    /** Transient guard: true while dependency validation is writing schedule dates, so the user-edit snapshot hook does not fire. */
    /** @hidden */
    public isDependencyRescheduling: boolean = false;
    /** @hidden */
    public editedRecords: IGanttData[] = [];
    /** @hidden */
    public defaultCalendarContext: CalendarContext;
    /** @hidden */
    public modifiedRecords: IGanttData[] = [];
    /** @hidden */
    public isOnEdit: boolean = false;
    /** @hidden */
    public isOnDelete: boolean = false;
    /** @hidden */
    public isOnAdded: boolean = false;
    /** @hidden */
    public secondsPerDay: number;
    /** @hidden */
    public defaultSecondsPerDay: number;
    /** @hidden */
    public mondaySeconds: number;
    /** @hidden */
    public tuesdaySeconds: number;
    /** @hidden */
    public wednesdaySeconds: number;
    /** @hidden */
    public thursdaySeconds: number;
    /** @hidden */
    public fridaySeconds: number;
    /** @hidden */
    public saturdaySeconds: number;
    /** @hidden */
    public sundaySeconds: number;
    /** @hidden */
    public nonWorkingHours: number[];
    /** @hidden */
    public mondayNonWorkingHours: number[];
    /** @hidden */
    public tuesdayNonWorkingHours: number[];
    /** @hidden */
    public wednesdayNonWorkingHours: number[];
    /** @hidden */
    public thursdayNonWorkingHours: number[];
    /** @hidden */
    public fridayNonWorkingHours: number[];
    /** @hidden */
    public saturdayNonWorkingHours: number[];
    /** @hidden */
    public sundayNonWorkingHours: number[];
    /** @hidden */
    public workingTimeRanges: IWorkingTimeRange[];
    /** @hidden */
    public mondayWorkingTimeRanges: IWorkingTimeRange[];
    /** @hidden */
    public tuesdayWorkingTimeRanges: IWorkingTimeRange[];
    /** @hidden */
    public wednesdayWorkingTimeRanges: IWorkingTimeRange[];
    /** @hidden */
    public thursdayWorkingTimeRanges: IWorkingTimeRange[];
    /** @hidden */
    public fridayWorkingTimeRanges: IWorkingTimeRange[];
    /** @hidden */
    public saturdayWorkingTimeRanges: IWorkingTimeRange[];
    /** @hidden */
    public sundayWorkingTimeRanges: IWorkingTimeRange[];
    /** @hidden */
    public nonWorkingTimeRanges: IWorkingTimeRange[];
    /** @hidden */
    public mondayNonWorkingTimeRanges: IWorkingTimeRange[];
    /** @hidden */
    public tuesdayNonWorkingTimeRanges: IWorkingTimeRange[];
    /** @hidden */
    public wednesdayNonWorkingTimeRanges: IWorkingTimeRange[];
    /** @hidden */
    public thursdayNonWorkingTimeRanges: IWorkingTimeRange[];
    /** @hidden */
    public fridayNonWorkingTimeRanges: IWorkingTimeRange[];
    /** @hidden */
    public saturdayNonWorkingTimeRanges: IWorkingTimeRange[];
    /** @hidden */
    public sundayNonWorkingTimeRanges: IWorkingTimeRange[];
    /** @hidden */
    public defaultStartTime?: number;
    /** @hidden */
    public defaultEndTime?: number;
    /** @hidden */
    public mondayDefaultStartTime?: number;
    /** @hidden */
    public tuesdayDefaultStartTime?: number;
    /** @hidden */
    public wednesdayDefaultStartTime?: number;
    /** @hidden */
    public thursdayDefaultStartTime?: number;
    /** @hidden */
    public fridayDefaultStartTime?: number;
    /** @hidden */
    public saturdayDefaultStartTime?: number;
    /** @hidden */
    public sundayDefaultStartTime?: number;
    /** @hidden */
    public mondayDefaultEndTime?: number;
    /** @hidden */
    public tuesdayDefaultEndTime?: number;
    /** @hidden */
    public wednesdayDefaultEndTime?: number;
    /** @hidden */
    public thursdayDefaultEndTime?: number;
    /** @hidden */
    public fridayDefaultEndTime?: number;
    /** @hidden */
    public saturdayDefaultEndTime?: number;
    /** @hidden */
    public sundayDefaultEndTime?: number;
    /** @hidden */
    public nonWorkingDayIndex?: number[];
    /** @hidden */
    public durationUnitTexts?: Object;
    /** @hidden */
    public durationUnitEditText?: Object;
    /** @hidden */
    public isMileStoneEdited?: Object;
    /** @hidden */
    public chartVerticalLineContainer?: HTMLElement;
    /** @hidden */
    public updatedConnectorLineCollection?: IConnectorLineObject[];
    /** @hidden */
    public connectorLineIds?: string[];
    /** @hidden */
    public predecessorsCollection?: IGanttData[];
    /** @hidden */
    public isInPredecessorValidation?: boolean;
    /** @hidden */
    public isValidationEnabled?: boolean;
    /** @hidden */
    public isLoad?: boolean;
    /** @hidden */
    public editedPredecessorRecords?: IGanttData[];
    /** @hidden */
    public validationDialogElement?: Dialog;
    /** @hidden */
    public currentEditedArgs?: IValidateArgs;
    /** @hidden */
    public dialogValidateMode?: IValidateMode;
    /** @hidden */
    public constraintViolationType?: any;
    /** @hidden */
    public perDayWidth?: number;
    /** @hidden */
    public zoomingProjectStartDate?: Date;
    /** @hidden */
    public zoomingProjectEndDate?: Date;
    /** @hidden */
    public cloneProjectStartDate?: Date;
    /** @hidden */
    public cloneProjectEndDate?: Date;
    /** @hidden */
    public cloneTimelineStartDate?: Date;
    /** @hidden */
    public cloneTimelineEndDate?: Date;
    /** @hidden */
    public totalHolidayDates?: number[];
    /** @hidden */
    public columnMapping?: { [key: string]: string; };
    /** @hidden */
    public ganttColumns: ColumnModel[];
    /** @hidden */
    public isExpandCollapseLevelMethod: boolean = false;
    /** @hidden */
    protected isFromEventMarker: boolean = false;
    /** @hidden */
    public isDynamicData: boolean = false;
    /** @hidden */
    public contentHeight: number;
    /** @hidden */
    // eslint-disable-next-line
    public isAdaptive: Boolean;

    /**
     * The `sortModule` is used to manipulate sorting operation in Gantt.
     */
    public sortModule: Sort;
    /**
     * The `filterModule` is used to manage and apply filtering operations in the Gantt chart.
     */
    public filterModule: Filter;
    /** @hidden */
    public scrollBarLeft: number;
    /** @hidden */
    public isTimelineRoundOff: boolean;
    /** @hidden */
    public columnByField: Object;
    /** @hidden */
    public customColumns: string[];
    /**
     * The `editModule` handles the manipulation of Gantt chart records, including editing, updating, and deleting tasks.
     */
    public editModule: Edit;
    /**
     * The `selectionModule` is used to manipulate selection operation in the Gantt chart.
     */
    public selectionModule: Selection;
    /**
     * The `virtualScrollModule` is used to handle virtual scroll in Gantt.
     */
    public virtualScrollModule: VirtualScroll;
    /**
     * The `domVirtualizationModule` handles DOM row recycling and chart row rendering
     * when `enableDomVirtualization` is true.
     */
    public domVirtualizationModule: DomVirtualization;
    /**
     * The `excelExportModule` is used for exporting Gantt data to an Excel file.
     * This module provides the functionality to export task data, dependencies, and other Gantt-related information in Excel format.
     */
    public excelExportModule: ExcelExport;
    /**
     * The `rowDragAndDropModule` manages the row reordering functionality in the Gantt chart.
     * It allows users to drag and drop rows to reorder tasks within the Gantt chart view.
     */
    public rowDragAndDropModule: RowDD;
    /**
     * The `dayMarkersModule` is used to manage and manipulate event markers in the Gantt chart.
     * It allows customization of how markers are displayed on specific days, helping to highlight important dates or milestones.
     */
    public dayMarkersModule: DayMarkers;
    /**
     * The `progressLineModule` renders the progress line that relates task progress to the configured status date.
     */
    public progressLineModule: ProgressLine;
    /**
     * The `sCurveModule` renders and updates the Timeline S-Curve overlay.
     *
     * @private
     */
    public sCurveModule: SCurve;
    /** @hidden */
    public aggregateModule: Aggregate;
    /**
     * The `criticalPathModule` is used to determine the critical path in the Gantt chart.
     * It identifies the sequence of tasks that directly affect the project's duration and highlights them.
     */
    public criticalPathModule: CriticalPath;
    /**
     * The `undoRedoModule` manages the undo and redo functionality in the Gantt chart.
     */
    public undoRedoModule: UndoRedo;
    /** @hidden */
    public isConnectorLineUpdate: boolean = false;
    /** @hidden */
    public tooltipModule: Tooltip;
    /** @hidden */
    public globalize: Internationalization;
    /** @hidden */
    public keyConfig: { [key: string]: string };
    /**
     * The `keyboardModule` is responsible for managing keyboard interactions in the Gantt chart.
     * It handles events such as navigating, selecting, and performing actions using the keyboard.
     */
    public keyboardModule: KeyboardEvents;
    /**
     * The `contextMenuModule` is responsible for managing and invoking the context menu in the Gantt chart.
     * It provides the functionality to display and interact with the context menu, which can be customized using the `contextMenuItems` property.
     */
    public contextMenuModule: ContextMenu;
    /**
     * The `columnMenuModule` is used to manage and customize the column menu in the Gantt chart.
     */
    public columnMenuModule: ColumnMenu;
    /**
     * The `pdfExportModule` is used for exporting the Gantt chart data to a PDF format.
     * This module provides functionality for exporting the entire chart or specific data to a PDF document.
     */
    public pdfExportModule: PdfExport;
    /** The `icsExportModule` exports Gantt task schedules as iCalendar files. */
    public icsExportModule: IcsExport;
    /** @hidden */
    public staticSelectedRowIndex: number = -1;
    protected needsID: boolean = true;
    /** @hidden */
    public showActiveElement: boolean = true;
    /** @hidden */
    public addDeleteRecord: boolean = false;
    /** @hidden */
    public enableHeaderFocus: boolean = true;
    /** @hidden */
    public enableValidation: boolean = true;
    protected isOnAddOrDelete: boolean = false;
    /**
     * The `notesEditorModule` renders the lightweight Notes editor used by the edit dialog Notes tab.
     */
    public notesEditorModule: NotesEditor;

    /**
     * The `inactiveTaskModule` handles the Inactive Task feature; the feature is active
     * only when this module is injected.
     */
    public inactiveTaskModule: InactiveTask;

    /**
     * Specifies the current zooming level of the Gantt chart.
     */
    public currentZoomingLevel: ZoomTimelineSettings;
    /** @hidden */
    public recurrenceModule: Recurrence;

    /** @private */
    public timelineModule: Timeline;
    /** @private */
    public dateValidationModule: DateProcessor;
    /** @private */
    public calendarModule: CalendarModule;
    /** @private */
    public isTreeGridRendered: boolean = false;
    /** @private */
    public isFromOnPropertyChange: boolean = false;
    /** @private */
    public isFromRenderBaseline: boolean = false;
    /** @private */
    public isGanttChartRendered: boolean = false;
    /** @private */
    public isEdit: boolean = false;

    /** @hidden */
    public eventMarkerColloction: IEventMarkerInfo[] = [];

    /**
     * Type-only placeholders for every decorated property, event, complex and collection
     * member of `Gantt`. The decorated declarations themselves - the ones that actually carry
     * the decorator and the default value - live exclusively in the final `Gantt` class
     * (./gantt.ts) in their original relative order, to satisfy the decorator-ordering
     * requirement. These `abstract` fields exist only so that methods placed anywhere in this
     * chain can reference `this.<property>` at compile time; they generate no runtime code.
     */
    public abstract autoUpdatePredecessorOffset: boolean;
    public abstract allowKeyboard: boolean;
    public abstract allowTaskCopyPaste: boolean;
    public abstract enableImmutableMode: boolean;
    public abstract allowParentDependency: boolean;
    public abstract enableHtmlSanitizer: boolean;
    public abstract disableHtmlEncode: boolean;
    public abstract loadingIndicator: LoadingIndicatorModel;
    public abstract enableVirtualMaskRow: boolean;
    public abstract enableInfiniteTimelineScroll: boolean;
    public abstract loadChildOnDemand: boolean;
    public abstract updateOffsetOnTaskbarEdit: boolean;
    public abstract autoCalculateDateScheduling: boolean;
    public abstract autoFocusTasks: boolean;
    public abstract enableAdaptiveUI: boolean;
    public abstract enableWBS: boolean;
    public abstract enableAutoWbsUpdate: boolean;
    public abstract enableSerialNumber: boolean;
    public abstract allowSelection: boolean;
    public abstract enableHover: boolean;
    public abstract allowSorting: boolean;
    public abstract enablePredecessorValidation: boolean;
    public abstract showColumnMenu: boolean;
    public abstract columnMenuItems: (ColumnMenuItem | ColumnMenuItemModel)[];
    public abstract undoRedoActions: GanttAction[];
    public abstract timezone: string;
    public abstract collapseAllParentTasks: boolean;
    public abstract highlightWeekends: boolean;
    public abstract highlightProjectNonWorkingTime: boolean;
    public abstract highlightTaskNonWorkingTime: boolean;
    public abstract treeColumnIndex: number;
    public abstract dataSource: Object[] | DataManager | Object;
    public abstract durationUnit: DurationUnit;
    public abstract hoursPerDay: number;
    public abstract daysPerWeek: number;
    public abstract daysPerMonth: number;
    public abstract query: Query;
    public abstract dateFormat: string;
    public abstract height: number | string;
    public abstract renderBaseline: boolean;
    public abstract baselineTemplate: string | Function;
    public abstract calendarSettings: CalendarSettingsModel;
    public abstract allowTaskbarDragAndDrop: boolean;
    public abstract allowTaskbarOverlap: boolean;
    public abstract gridLines: GridLine;
    public abstract labelSettings: LabelSettingsModel;
    public abstract taskbarTemplate: string | Function;
    public abstract parentTaskbarTemplate: string | Function;
    public abstract timelineTemplate: string | Function;
    public abstract milestoneTemplate: string | Function;
    public abstract baselineColor: string;
    public abstract width: number | string;
    public abstract enableVirtualization: boolean;
    public abstract enableTimelineVirtualization: boolean;
    public abstract enableDomVirtualization: boolean;
    public abstract domVirtualizationSettings: DomVirtualizationSettingsModel;
    public abstract toolbar: (ToolbarItem | string | ItemModel)[];
    public abstract workWeek: string[];
    public abstract includeWeekend: boolean;
    public abstract allowUnscheduledTasks: boolean;
    public abstract showInlineNotes: boolean;
    public abstract rowHeight: number;
    public abstract taskbarHeight: number;
    public abstract projectStartDate: Date | string;
    public abstract projectEndDate: Date | string;
    public abstract resourceIDMapping: string;
    public abstract resourceNameMapping: string;
    public abstract resources: object[];
    public abstract segmentData: object[];
    public abstract connectorLineBackground: string;
    public abstract connectorLineWidth: number;
    public abstract columns: Column[] | string[] | ColumnModel[];
    public abstract addDialogFields: AddDialogFieldSettingsModel[];
    public abstract editDialogFields: EditDialogFieldSettingsModel[];
    public abstract selectedRowIndex: number;
    public abstract workUnit: WorkUnit;
    public abstract taskType: TaskType;
    public abstract viewType: ViewType;
    public abstract dayWorkingTime: DayWorkingTimeModel[];
    public abstract weekWorkingTime: WeekWorkingTimeModel[];
    public abstract holidays: HolidayModel[];
    public abstract eventMarkers: EventMarkerModel[];
    public abstract aggregates: AggregateRowModel[];
    public abstract progressLine: ProgressLineSettingsModel;
    public abstract taskFields: TaskFieldsModel;
    public abstract resourceFields: ResourceFieldsModel;
    public abstract timelineSettings: TimelineSettingsModel;
    public abstract zoomingLevels: ZoomTimelineSettings[];
    public abstract sortSettings: SortSettingsModel;
    public abstract editSettings: EditSettingsModel;
    public abstract tooltipSettings: TooltipSettingsModel;
    public abstract sCurveSettings: SCurveSettingsModel;
    public abstract selectionSettings: SelectionSettingsModel;
    public abstract allowFiltering: boolean;
    public abstract allowExcelExport: boolean;
    public abstract allowIcsExport: boolean;
    public abstract allowRowDragAndDrop: boolean;
    public abstract allowReordering: boolean;
    public abstract readOnly: boolean;
    public abstract allowResizing: boolean;
    public abstract enableContextMenu: boolean;
    public abstract enableCriticalPath: boolean;
    public abstract enableUndoRedo: boolean;
    public abstract undoRedoStepsCount: number;
    public abstract contextMenuItems: ContextMenuItem[] | ContextMenuItemModel[];
    public abstract allowPdfExport: boolean;
    public abstract validateManualTasksOnLinking: boolean;
    public abstract enableMultiTaskbar: boolean;
    public abstract showOverAllocation: boolean;
    public abstract taskMode: ScheduleMode;
    public abstract frozenColumns: number;
    public abstract emptyRecordTemplate: string | Function;
    public abstract filterSettings: FilterSettingsModel;
    public abstract searchSettings: SearchSettingsModel;
    public abstract splitterSettings: SplitterSettingsModel;
    public abstract allowedDependencyTypes: DependencyType[];
    public abstract hierarchyCheckboxMode: HierarchyCheckboxMode;
    public abstract queryTaskbarInfo: EmitType<IQueryTaskbarInfoEventArgs>;
    public abstract beforeExcelExport: EmitType<Object>;
    public abstract excelExportComplete: EmitType<ExcelExportCompleteArgs>;
    public abstract excelQueryCellInfo: EmitType<ExcelQueryCellInfoEventArgs>;
    public abstract excelHeaderQueryCellInfo: EmitType<ExcelHeaderQueryCellInfoEventArgs>;
    public abstract rowDrag: EmitType<RowDragEventArgs>;
    public abstract rowDragStart: EmitType<RowDragEventArgs>;
    public abstract rowDragStartHelper: EmitType<RowDragEventArgs>;
    public abstract rowDrop: EmitType<RowDragEventArgs>;
    public abstract collapsing: EmitType<ICollapsingEventArgs>;
    public abstract collapsed: EmitType<ICollapsingEventArgs>;
    public abstract expanding: EmitType<ICollapsingEventArgs>;
    public abstract expanded: EmitType<ICollapsingEventArgs>;
    // eslint-disable-next-line
    public abstract actionBegin: EmitType<Object | FilterEventArgs | SortEventArgs | ITimeSpanEventArgs | IDependencyEventArgs | ITaskAddedEventArgs | ZoomEventArgs>;
    public abstract cellSave: EmitType<CellSaveArgs>;
    public abstract actionComplete: EmitType<FilterEventArgs | SortEventArgs | ITaskAddedEventArgs | IKeyPressedEventArgs | ZoomEventArgs>;
    public abstract actionFailure: EmitType<FailureEventArgs>;
    public abstract dataStateChange: EmitType<DataStateChangeEventArgs>;
    public abstract dataSourceChanged: EmitType<DataSourceChangedEventArgs>;
    public abstract taskbarEdited: EmitType<ITaskbarEditedEventArgs>;
    public abstract endEdit: EmitType<ITaskbarEditedEventArgs>;
    public abstract cellEdit: EmitType<CellEditArgs>;
    public abstract load: EmitType<Object>;
    public abstract created: EmitType<Object>;
    public abstract destroyed: EmitType<Object>;
    public abstract taskbarEditing: EmitType<ITaskbarEditedEventArgs>;
    public abstract dataBound: EmitType<Object>;
    public abstract beforeDataBound: EmitType<BeforeDataBoundArgs>;
    public abstract resizeStart: EmitType<ResizeArgs>;
    public abstract resizing: EmitType<ResizeArgs>;
    public abstract resizeStop: EmitType<ResizeArgs>;
    public abstract splitterResizeStart: EmitType<ResizeEventArgs>;
    public abstract splitterResizing: EmitType<ResizingEventArgs>;
    public abstract splitterResized: EmitType<ISplitterResizedEventArgs>;
    public abstract columnDragStart: EmitType<ColumnDragEventArgs>;
    public abstract columnDrag: EmitType<ColumnDragEventArgs>;
    public abstract columnDrop: EmitType<ColumnDragEventArgs>;
    public abstract beforeTooltipRender: EmitType<BeforeTooltipRenderEventArgs>;
    public abstract rowSelecting: EmitType<RowSelectingEventArgs>;
    public abstract rowSelected: EmitType<RowSelectEventArgs>;
    public abstract rowDeselecting: EmitType<RowDeselectEventArgs>;
    public abstract rowDeselected: EmitType<RowDeselectEventArgs>;
    public abstract cellSelecting: EmitType<CellSelectingEventArgs>;
    public abstract cellSelected: EmitType<CellSelectEventArgs>;
    public abstract cellDeselecting: EmitType<CellDeselectEventArgs>;
    public abstract cellDeselected: EmitType<CellDeselectEventArgs>;
    public abstract queryCellInfo: EmitType<QueryCellInfoEventArgs>;
    public abstract headerCellInfo: EmitType<HeaderCellInfoEventArgs>;
    public abstract rowDataBound: EmitType<RowDataBoundEventArgs>;
    public abstract columnMenuOpen: EmitType<ColumnMenuOpenEventArgs>;
    public abstract toolbarClick: EmitType<ClickEventArgs>;
    public abstract columnMenuClick: EmitType<ColumnMenuClickEventArgs>;
    public abstract contextMenuOpen: EmitType<CMenuOpenEventArgs>;
    public abstract contextMenuClick: EmitType<CMenuClickEventArgs>;
    public abstract onTaskbarClick: EmitType<ITaskbarClickEventArgs>;
    public abstract recordDoubleClick: EmitType<RecordDoubleClickEventArgs>;
    public abstract onMouseMove: EmitType<IMouseMoveEventArgs>;
    public abstract beforePdfExport: EmitType<Object>;
    public abstract pdfExportComplete: EmitType<Object>;
    public abstract beforeIcsExport: EmitType<BeforeIcsExportArgs>;
    public abstract icsExportComplete: EmitType<IcsExportCompleteArgs>;
    public abstract pdfQueryCellInfo: EmitType<PdfQueryCellInfoEventArgs>;
    public abstract pdfQueryTaskbarInfo: EmitType<Object>;
    public abstract pdfQueryTimelineCellInfo: EmitType<PdfQueryTimelineCellInfoEventArgs>;
    public abstract pdfColumnHeaderQueryCellInfo: EmitType<PdfColumnHeaderQueryCellInfoEventArgs>;

    /**
     * To get the module name
     *
     * @returns {string} .
     * @private
     */
    public getModuleName(): string {
        return 'gantt';
    }

    private isMultipleBaseline(): boolean {
        return (this.renderBaseline && (this.taskFields.baselineStartDate1 || this.taskFields.baselineStartDate2 ||
            this.taskFields.baselineStartDate3 || this.taskFields.baselineStartDate4 || this.taskFields.baselineStartDate5)) ? true : false;
    }

    protected getCurrentDayStartTime(date: Date, calendarContext: CalendarContext): number {
        let dayStartTime: number;
        if (calendarContext) {
            calendarContext.ensureRecurrenceCoverage(date);
        }
        // Effective calendar rules precede the Project/Gantt fallback.
        if (calendarContext && calendarContext.hasEffectiveWeeklySchedule()) {
            const effectiveStartTime: number = calendarContext.getDayStartTime(date);
            if (effectiveStartTime !== null && effectiveStartTime !== undefined) {
                return effectiveStartTime;
            }
        }
        if (this.weekWorkingTime.length > 0) {
            dayStartTime = this['getStartTime'](date);
        }
        else if (calendarContext && calendarContext.exceptionsRanges.length > 0 && date) {
            const overrideValue: CalendarExceptionResult = calendarContext.getExceptionForDate(date).data;
            if (overrideValue) {
                dayStartTime = overrideValue.startTime;
            } else {
                dayStartTime = this.defaultStartTime;
            }
        }
        else {
            dayStartTime = this.defaultStartTime;
        }
        return dayStartTime;
    }
    protected getCurrentDayEndTime(date: Date, calendarContext: CalendarContext): number {
        let dayEndTime: number;
        if (calendarContext) {
            calendarContext.ensureRecurrenceCoverage(date);
        }
        // Same precedence as getCurrentDayStartTime.
        if (calendarContext && calendarContext.hasEffectiveWeeklySchedule()) {
            const effectiveEndTime: number = calendarContext.getDayEndTime(date);
            if (effectiveEndTime !== null && effectiveEndTime !== undefined) {
                return effectiveEndTime;
            }
        }
        if (this.weekWorkingTime.length > 0) {
            dayEndTime = this['getEndTime'](date);
        }
        else if (calendarContext && calendarContext.exceptionsRanges.length > 0 && date) {
            const overrideValue: CalendarExceptionResult = calendarContext.getExceptionForDate(date).data;
            if (overrideValue) {
                dayEndTime = overrideValue.endTime;
            } else {
                dayEndTime = this.defaultEndTime;
            }
        }
        else {
            dayEndTime = this.defaultEndTime;
        }
        return dayEndTime;
    }
    protected getStartTime(date: Date): number {
        const day: number = date.getDay();
        let startTime: number;
        switch (day) {
        case 0:
            startTime = this.sundayDefaultStartTime;
            break;
        case 1:
            startTime = this.mondayDefaultStartTime;
            break;
        case 2:
            startTime = this.tuesdayDefaultStartTime;
            break;
        case 3:
            startTime = this.wednesdayDefaultStartTime;
            break;
        case 4:
            startTime = this.thursdayDefaultStartTime;
            break;
        case 5:
            startTime = this.fridayDefaultStartTime;
            break;
        default:
            startTime = this.saturdayDefaultStartTime;
            break;
        }
        return startTime;
    }
    protected getEndTime(date: Date): number {
        const day: number = date.getDay();
        let endTime: number;
        switch (day) {
        case 0:
            endTime = this.sundayDefaultEndTime;
            break;
        case 1:
            endTime = this.mondayDefaultEndTime;
            break;
        case 2:
            endTime = this.tuesdayDefaultEndTime;
            break;
        case 3:
            endTime = this.wednesdayDefaultEndTime;
            break;
        case 4:
            endTime = this.thursdayDefaultEndTime;
            break;
        case 5:
            endTime = this.fridayDefaultEndTime;
            break;
        default:
            endTime = this.saturdayDefaultEndTime;
            break;
        }
        return endTime;
    }
    protected getNonWorkingRange(date: Date): IWorkingTimeRange[] {
        const day: number = date.getDay();
        let nonWorkingTimeRange: IWorkingTimeRange[];
        switch (day) {
        case 0:
            nonWorkingTimeRange = this.sundayNonWorkingTimeRanges;
            break;
        case 1:
            nonWorkingTimeRange = this.mondayNonWorkingTimeRanges;
            break;
        case 2:
            nonWorkingTimeRange = this.tuesdayNonWorkingTimeRanges;
            break;
        case 3:
            nonWorkingTimeRange = this.wednesdayNonWorkingTimeRanges;
            break;
        case 4:
            nonWorkingTimeRange = this.thursdayNonWorkingTimeRanges;
            break;
        case 5:
            nonWorkingTimeRange = this.fridayNonWorkingTimeRanges;
            break;
        default:
            nonWorkingTimeRange = this.saturdayNonWorkingTimeRanges;
            break;
        }
        return nonWorkingTimeRange;
    }
    protected getWorkingRange(date: Date): IWorkingTimeRange[] {
        const day: number = date.getDay();
        let workingTimeRanges: IWorkingTimeRange[];
        switch (day) {
        case 0:
            workingTimeRanges = this.sundayWorkingTimeRanges;
            break;
        case 1:
            workingTimeRanges = this.mondayWorkingTimeRanges;
            break;
        case 2:
            workingTimeRanges = this.tuesdayWorkingTimeRanges;
            break;
        case 3:
            workingTimeRanges = this.wednesdayWorkingTimeRanges;
            break;
        case 4:
            workingTimeRanges = this.thursdayWorkingTimeRanges;
            break;
        case 5:
            workingTimeRanges = this.fridayWorkingTimeRanges;
            break;
        default:
            workingTimeRanges = this.saturdayWorkingTimeRanges;
            break;
        }
        return workingTimeRanges;
    }
    protected getSecondsPerDay(date: Date): number {
        const day: number = date.getDay();
        let totalSeconds: number;
        switch (day) {
        case 0:
            totalSeconds = this.sundaySeconds;
            break;
        case 1:
            totalSeconds = this.mondaySeconds;
            break;
        case 2:
            totalSeconds = this.tuesdaySeconds;
            break;
        case 3:
            totalSeconds = this.wednesdaySeconds;
            break;
        case 4:
            totalSeconds = this.thursdaySeconds;
            break;
        case 5:
            totalSeconds = this.fridaySeconds;
            break;
        case 6:
            totalSeconds = this.saturdaySeconds;
            break;
        default:
            totalSeconds = this.secondsPerDay;
            break;
        }
        return totalSeconds;
    }
    /**
     * Per-day working seconds applying the task calendar inheritance chain;
     * existing Gantt-level seconds when the chain defines no rule.
     *
     * @param {Date} date - The queried date.
     * @param {CalendarContext} calendarContext - The task's effective calendar context.
     * @returns {number} Working seconds for the date's weekday.
     * @private
     */
    protected getSecondsPerDayForContext(date: Date, calendarContext: CalendarContext): number {
        if (calendarContext && calendarContext.hasEffectiveWeeklySchedule()) {
            const exception: CalendarExceptionResult = this.getExceptionForContext(date, calendarContext);
            if (exception) {
                return exception.secondsPerDay;
            }
            const weekdaySeconds: number = calendarContext.getWeekdaySeconds(date);
            if (weekdaySeconds !== null && weekdaySeconds !== undefined) {
                return weekdaySeconds;
            }
        }
        return this.getSecondsPerDay(date);
    }
    /**
     * Effective working ranges applying the inheritance chain, or null when the
     * chain defines no rule (the caller keeps the existing Gantt-level ranges).
     *
     * @param {Date} date - The queried date.
     * @param {CalendarContext} calendarContext - The task's effective calendar context.
     * @returns {IWorkingTimeRange[]} Effective working ranges, or null for existing fallback.
     * @private
     */
    protected getWorkingRangeForContext(date: Date, calendarContext: CalendarContext): IWorkingTimeRange[] {
        if (calendarContext && calendarContext.hasEffectiveWeeklySchedule()) {
            const exception: CalendarExceptionResult = this.getExceptionForContext(date, calendarContext);
            if (exception) {
                return exception.workingRange;
            }
            return calendarContext.getWeekdayWorkingRanges(date);
        }
        return null;
    }
    /**
     * Effective non-working ranges applying the inheritance chain, or null when the
     * chain defines no rule (existing fallback applies).
     *
     * @param {Date} date - The queried date.
     * @param {CalendarContext} calendarContext - The task's effective calendar context.
     * @returns {IWorkingTimeRange[]} Effective non-working ranges, or null for existing fallback.
     * @private
     */
    protected getNonWorkingRangeForContext(date: Date, calendarContext: CalendarContext): IWorkingTimeRange[] {
        if (calendarContext && calendarContext.hasEffectiveWeeklySchedule()) {
            const exception: CalendarExceptionResult = this.getExceptionForContext(date, calendarContext);
            if (exception) {
                return exception.nonWorkingRange;
            }
            return calendarContext.getWeekdayNonWorkingRanges(date);
        }
        return null;
    }
    /**
     * An exception day overrides the weekly schedule, as in CalendarContext.getDayStartTime.
     *
     * @param {Date} date - The queried date.
     * @param {CalendarContext} calendarContext - The task's effective calendar context.
     * @returns {CalendarExceptionResult} The exception for the date, or null.
     */
    private getExceptionForContext(date: Date, calendarContext: CalendarContext): CalendarExceptionResult {
        if (calendarContext.exceptionsRanges.length === 0) {
            return null;
        }
        const data: CalendarExceptionResult = calendarContext.getExceptionForDate(date).data;
        return data ? data : null;
    }
    protected isCustomDayWorkingTime(dayWorkingTime: DayWorkingTimeModel[]): boolean {
        const defaultWorkingTime: DayWorkingTimeModel[] = [
            { from: 8, to: 12 },
            { from: 13, to: 17 }
        ];
        if (!dayWorkingTime || dayWorkingTime.length !== defaultWorkingTime.length) {
            return true;
        }
        for (let i: number = 0; i < defaultWorkingTime.length; i++) {
            const current: DayWorkingTimeModel = dayWorkingTime[i as number];
            const def: DayWorkingTimeModel = defaultWorkingTime[i as number];
            if (current.from !== def.from || current.to !== def.to) {
                return true;
            }
        }
        return false;
    }
    protected isUndoRedoItemPresent(action: string): boolean {
        if (this.undoRedoModule && this.undoRedoActions && this.undoRedoActions.indexOf(action as GanttAction) !== -1) {
            return true;
        }
        else {
            return false;
        }
    }
    /**
     * Inserts a record into the flatData array at the specified index and updates the flatDataMap.
     * @param {IGanttData} record - The Gantt data record to insert, containing ganttProperties with a rowUniqueID.
     * @param {number} index - The index at which to insert the record in the flatData array.
     * @returns {void}.
     * @private
     */
    public insertRecord(record: IGanttData, index: number): void {
        this.flatData.splice(index, 0, record);
        if (this.uniqueIDMap) {
            this.uniqueIDMap.set(record.uniqueID, record);
        }
        if (this.flatRecordMap && record.ganttProperties) {
            this.flatRecordMap.set(String(record.ganttProperties.rowUniqueID), record);
        }
    }
    /**
     * Removes one or more Gantt records from the flatData array starting at the specified index and deletes their entries from the flatDataMap.
     * @param {number} startIndex - The starting index from which to remove records in the flatData array.
     * @param {number} count - The number of records to remove (default is 1).
     * @returns {void}
     * @private
     */
    public removeRecords(startIndex: number, count: number = 1): void {
        for (let i: number = 0; i < count && (startIndex + i) < this.flatData.length; i++) {
            const removed: IGanttData = this.flatData[startIndex + i];
            if (removed) {
                if (this.uniqueIDMap) {
                    this.uniqueIDMap.delete(removed.uniqueID);
                }
                if (this.flatRecordMap && removed.ganttProperties) {
                    this.flatRecordMap.delete(String(removed.ganttProperties.rowUniqueID));
                }
                if (this.inactiveTaskModule) {
                    this.inactiveTaskModule.removeDateSnapshot(removed);
                }
            }
        }
        this.flatData.splice(startIndex, count);
    }

    /**
     * @returns {string} .
     * @private
     */
    public getDateFormat(): string {
        if (!isNullOrUndefined(this.dateFormat)) {
            return this.dateFormat;
        } else {
            const ganttDateFormat: string = this.globalize.getDatePattern({ skeleton: 'yMd' });
            return ganttDateFormat;
        }
    }

    /**
     * To get timezone offset.
     *
     * @returns {number} .
     * @private
     */
    protected getDefaultTZOffset(): number {
        const janMonth: Date = new Date(new Date().getFullYear(), 0, 1);
        const julMonth: Date = new Date(new Date().getFullYear(), 6, 1); //Because there is no reagions DST inbetwwen this range
        return Math.max(janMonth.getTimezoneOffset(), julMonth.getTimezoneOffset());
    }

    /**
     * To check whether the date is in DST.
     *
     * @param {Date} date - Defines the date to check whether it is DST.
     * @returns {boolean} .
     * @private
     */
    public isInDst(date: Date): boolean {
        return date.getTimezoneOffset() < this.getDefaultTZOffset();
    }

    /**
     * To validate height and width
     *
     * @param {string | number} value .
     * @returns {string} .
     */
    protected validateDimentionValue(value: string | number): string {
        if (!isNullOrUndefined(value)) {
            if (typeof (value) === 'string' && value !== 'auto' && value.indexOf('%') === -1) {
                return value.indexOf('px') === -1 ? value + 'px' : value;
            } else if (typeof (value) === 'number') {
                return value + 'px';
            } else {
                return value.toString();
            }
        } else {
            return null;
        }
    }

    /**
     * To calculate dimensions of Gantt control
     *
     * @returns {void} .
     */
    protected calculateDimensions(): void {
        const settingsHeight: string = this.validateDimentionValue(this.height);
        let settingsWidth: string = this.validateDimentionValue(this.width);
        if (!isNullOrUndefined(this.width) && typeof (this.width) === 'string' && this.width.indexOf('%') !== -1) {
            settingsWidth = this.width;
        }
        const elementStyleHeight: string = this.element.style.height;
        const elementStyleWidth: string = this.element.style.width;
        if (settingsWidth) {
            this.element.style.width = settingsWidth;
        }
        if (settingsHeight) {
            this.element.style.height = settingsHeight;
        }
        if (!settingsHeight && !elementStyleHeight) {
            this.element.style.height = 'auto'; // old 450px
        }
        if (!settingsWidth && !elementStyleWidth) {
            this.element.style.width = 'auto';
        }
        this.ganttHeight = this.element.offsetHeight;
        this.ganttWidth = this.element.offsetWidth;
    }

    /**
     *
     * @param {Date} date .
     * @param {string} format .
     * @returns {string} .
     */
    public getFormatedDate(date: Date, format?: string): string {
        if (isNullOrUndefined(date)) {
            return null;
        }
        if (isNullOrUndefined(format)) {
            format = this.getDateFormat();
        }
        return this.globalize.formatDate(date, { format: format });
    }
    /**
     * Get duration value as string combined with duration and unit values.
     *
     * @param {number} duration - Defines the duration.
     * @param {string} durationUnit - Defines the duration unit.
     * @returns {string} .
     */
    public getDurationString(duration: number, durationUnit: string): string {
        const value: string = this.dateValidationModule.getDurationString(duration, durationUnit);
        return value;
    }
    /**
     * Get work value as string combined with work and unit values.
     *
     * @param {number} work - Defines the work value.
     * @param {string} workUnit - Defines the work unit.
     * @returns {string} .
     */
    public getWorkString(work: number, workUnit: string): string {
        const value: string = this.dateValidationModule.getWorkString(work, workUnit);
        return value;
    }
    protected displayQuarterValue(date: Date): string {
        const month: number = date.getMonth();
        if (month >= 0 && month <= 2) {
            return 'Q1';
        } else if (month >= 3 && month <= 5) {
            return 'Q2';
        } else if (month >= 6 && month <= 8) {
            return 'Q3';
        } else {
            return 'Q4';
        }
    }
    protected displayHalfValue(date: Date): string {
        const month: number = date.getMonth();
        if (month >= 0 && month <= 5) {
            return 'H1';
        } else {
            return 'H2';
        }
    }

    /**
     * Get parent task by clone parent item.
     *
     * @param {IParent} cloneParent - Defines the clone parent item.
     * @param {Map<string, IGanttData>} [parentRecords] - Optional map of parent records.
     * @returns {IGanttData} .
     * @hidden
     */
    public getParentTask(cloneParent: IParent, parentRecords?: Map<string, IGanttData>): IGanttData | null {
        if (isNullOrUndefined(cloneParent)) {
            return null;
        }
        if (parentRecords && parentRecords.size > 0) {
            const result: IGanttData = parentRecords.get(cloneParent.uniqueID);
            if (result) {
                return result;
            }
        }
        if (this.uniqueIDMap && this.uniqueIDMap.size > 0) {
            const mapped: IGanttData = this.uniqueIDMap.get(cloneParent.uniqueID);
            if (mapped) {
                return mapped;
            }
        }
        if (!this.autoCalculateDateScheduling && this.dataMap && this.dataMap.size > 0 &&
            !this.taskFields.hasChildMapping && this.isLoad) {
            const parent: IGanttData = this.dataMap.get(cloneParent.uniqueID);
            if (parent) {
                return parent;
            }
        }
        return this.flatData.find((val: IGanttData) => cloneParent.uniqueID === val.uniqueID) || null;
    }
    /**
     * Get parent task by clone parent item.
     *
     * @param {IGanttData} ganttRecord -Defines the Gantt record.
     * @param {number} level -Defines the selected record level.
     * @returns {IGanttData} .
     * @hidden
     */
    public getRootParent(ganttRecord: IGanttData, level: number): IGanttData {
        if (ganttRecord.level === level) {
            return ganttRecord;
        }
        return this.getRootParent(this.getParentTask(ganttRecord.parentItem), level);
    }
    /**
     * To get expand status.
     *
     * @param {IGanttData} data .
     * @returns {boolean} .
     * @private
     */
    public getExpandStatus(data: IGanttData): boolean {
        const parentRecord: IGanttData = this.getParentTask(data.parentItem);
        if (!isNullOrUndefined(parentRecord)) {
            if (parentRecord.expanded === false) {
                return false;
            } else if (parentRecord.parentItem) {
                const parentData: IGanttData = this.getParentTask(parentRecord.parentItem);
                if (parentData.expanded === false) {
                    return false;
                } else {
                    return this.getExpandStatus(this.getParentTask(parentRecord.parentItem));
                }
            } else {
                return true;
            }
        } else {
            return true;
        }
    }
    /**
     * Get expanded records from given record collection.
     *
     * @param {IGanttData[]} records - Defines record collection.
     * @returns {IGanttData[]} .
     */
    public getExpandedRecords(records: IGanttData[]): IGanttData[] {
        if (!records || records.length === 0) {
            this.expandedRecords = [];
            return [];
        }
        // Step 1: Build recordMap and parent-to-children map in a single loop
        const recordMap: Map<string, IGanttData> = new Map<string, IGanttData>();
        const parentToChildren: Map<string, string[]> = new Map<string, string[]>();
        const visibilityMap: Map<string, boolean> = new Map<string, boolean>();
        for (const record of records) {
            const uniqueID: string = record.uniqueID;
            recordMap.set(uniqueID, record);
            // Build parent-to-children map for potential child pruning
            if (record.parentItem) {
                const parentId: string = record.uniqueID;
                if (!parentToChildren.has(parentId)) {
                    parentToChildren.set(parentId, []);
                }
                parentToChildren.get(parentId)!.push(uniqueID);
            }
        }
        // Step 2: Process records in input order to preserve original order
        const visibleRecords: IGanttData[] = [];
        const processed: Set<string> = new Set<string>();
        for (const record of records) {
            const uniqueID: string = record.isSummaryRow && !record.uniqueID ?
                ('__summary_' + records.indexOf(record)) : record.uniqueID;
            // Skip if already processed (prevents duplicates)
            if (processed.has(uniqueID)) {
                if (visibilityMap.get(uniqueID)) {
                    visibleRecords.push(record);
                }
                continue;
            }
            processed.add(uniqueID);
            // Determine visibility
            let isVisible: boolean = record.expanded !== false; // Assume visible unless collapsed
            // Check ancestors' visibility using processed Set for cycle detection
            if (isVisible && record.parentItem) {
                let current: IGanttData = record;
                while (current.parentItem) {
                    const parentId: string = current.parentItem.uniqueID;
                    const parent: IGanttData | null = this.getParentTask(current.parentItem, recordMap);
                    if (processed.has(parentId)) {
                        // Check if parent was processed and cached
                        if (visibilityMap.has(parentId) && parent && parent.expanded) {
                            isVisible = visibilityMap.get(parentId)!;
                            break;
                        } else {
                            isVisible = false; // Cycle or unprocessed parent
                            break;
                        }
                    }
                    processed.add(parentId); // Mark as visited to prevent cycles
                    if (parent && records.indexOf(parent) === -1 && parent.expanded && !visibilityMap.get(parentId)) {
                        visibilityMap.set(parentId, true);
                    }
                    if (!parent) {
                        isVisible = false; // Orphaned record
                        break;
                    }
                    // Check parent's expanded state
                    if (parent.expanded === false) {
                        isVisible = false;
                        break;
                    }
                    current = parent;
                }
            }
            else if (!isVisible) {
                let parentVisible: boolean = true;
                let current: IGanttData = record;
                while (current.parentItem) {
                    const parent: IGanttData = this.getParentTask(current.parentItem, recordMap);
                    if (!parent || parent.expanded === false) {
                        parentVisible = false;
                        break;
                    }
                    current = parent;
                }
                isVisible = parentVisible;
            }
            // Cache visibility
            visibilityMap.set(uniqueID, isVisible);
            // Add to result if visible
            if (isVisible) {
                visibleRecords.push(record);
            }
        }
        this.expandedRecords = visibleRecords;
        return visibleRecords;
    }
    /**
     * Method to get task by uniqueId value.
     *
     * @param {string} id - Defines the task id.
     * @returns {IGanttData} .
     * @isGenericType true
     */
    public getTaskByUniqueID(id: string): IGanttData {
        if (this.uniqueIDMap && this.uniqueIDMap.size > 0) {
            return this.uniqueIDMap.get(id) || null;
        }
        // Fallback to linear scan when the cache is not populated (e.g. before first load).
        const value: IGanttData[] = this.flatData.filter((val: IGanttData) => {
            return val.uniqueID === id;
        });
        if (value.length > 0) {
            return value[0];
        } else {
            return null;
        }
    }
    /**
     * Method to get record by id value.
     *
     * @param {string} id - Defines the id of record.
     * @returns {IGanttData} .
     * @isGenericType true
     */
    public getRecordByID(id: string): IGanttData {
        if (isNullOrUndefined(id)) {
            return null;
        }
        const idStr: string = id.toString();
        if (this.recordIdCacheSource !== this.ids || this.recordIdCacheLength !== this.ids.length) {
            this.recordIdCache.clear();
            this.recordIdCacheSource = this.ids;
            this.recordIdCacheLength = this.ids.length;
        }
        const currentAction: string = this.undoRedoModule &&
            this.undoRedoModule['currentAction'] ? this.undoRedoModule['currentAction']['action'] : null;
        if (this.recordIdCache.has(idStr) && !currentAction) {
            return this.recordIdCache.get(idStr) || null;
        }
        const index: number = this.ids.indexOf(idStr);
        if (index >= 0 && index < this.flatData.length) {
            const record: IGanttData = this.flatData[index as number];
            if (!this.recordIdCache.has(idStr)) {
                this.recordIdCache.set(idStr, record);
            }
            return record;
        }
        return null;
    }
    /**
     * Method to get chart row value by index.
     *
     * @param {number} index - Defines the index of row.
     * @returns {HTMLElement} .
     */
    public getRowByIndex(index: number): HTMLElement {
        try {
            if (isNullOrUndefined(index)) { return null; }
            if ((this as any).enableDomVirtualization && this.chartRowsModule) {
                return (this.chartRowsModule as any).domVirtRowPool.get(index) as HTMLElement || null;
            }
            const gridRows: NodeList = this.element.querySelectorAll('.e-chart-row');
            return gridRows[index as number] as HTMLElement;
        } catch (e) {
            return null;
        }
    }
    /**
     * Method to get the row element by task id.
     *
     * @param {string | number} id - Defines the id of task.
     * @returns {HTMLElement} .
     */
    public getRowByID(id: string | number): HTMLElement {
        const record: IGanttData = this.getRecordByID(id.toString());
        let index: number;
        if (this.loadChildOnDemand && this.taskFields.hasChildMapping) {
            index = this.updatedRecords.map((item: IGanttData) => item[this.taskFields.id]).indexOf(record.ganttProperties.taskId);
        }
        else {
            index = this.enableVirtualization ? this.currentViewData.indexOf(record) : this.updatedRecords.indexOf(record);
        }
        if (index !== -1) {
            return this.getRowByIndex(index);
        } else {
            return null;
        }
    }
    /**
     * Changes the TreeGrid column positions by field names.
     *
     * @param {string | number} id .
     * @param {number} index .
     * @returns {void} .
     * @private
     */
    protected contructExpandCollapseArgs(id: string | number, index?: number): object {
        let chartRow: Element;
        let record: IGanttData;
        let rowIndex: number;
        if (isNullOrUndefined(index) && id) {
            record = this.getRecordByID(id.toString());
            chartRow = this.getRowByID(id);
            if (!isNullOrUndefined(chartRow)) {
                rowIndex = getValue('rowIndex', chartRow);
            }
        } else if (!isNullOrUndefined(index)) {
            chartRow = this.getRowByIndex(index);
            const isFromKeyboardAction : boolean = this.focusModule['isFromKeyboardAction'];
            rowIndex = isFromKeyboardAction ? getValue('rowIndex', chartRow) : index;
            record = isFromKeyboardAction ? this.currentViewData[rowIndex as number] : this.flatData[rowIndex as number];
        }
        const gridRow: Node = this.treeGrid.getRows()[rowIndex as number];
        return { data: record, gridRow: gridRow, chartRow: chartRow, cancel: false };
    }
    /**
     * Method to get class name for unscheduled tasks
     *
     * @param {ITaskData} ganttProp .
     * @returns {string} .
     * @private
     */
    public getUnscheduledTaskClass(ganttProp: ITaskData): string {
        if (isNullOrUndefined(ganttProp.startDate) && isNullOrUndefined(ganttProp.endDate) &&
            isNullOrUndefined(ganttProp.duration)) {
            return ' ' + cls.traceUnscheduledTask;
        } else if (isNullOrUndefined(ganttProp.startDate) || isNullOrUndefined(ganttProp.endDate) ||
            isNullOrUndefined(ganttProp.duration)) {
            return ' ' + cls.traceUnscheduledTask;
        } else {
            return '';
        }
    }
    /**
     * Method to get class name for unscheduled tasks
     *
     * @param {ITaskData} ganttProp -Defines the Gantt propertie.
     * @returns {boolean} .
     * @private
     */
    public isUnscheduledTask(ganttProp: ITaskData): boolean {
        if (isNullOrUndefined(ganttProp.startDate) || isNullOrUndefined(ganttProp.endDate) ||
            isNullOrUndefined(ganttProp.duration)) {
            return true;
        } else {
            return false;
        }
    }
    /**
     * Invalidate taskIds index cache. Called when taskIds array is mutated via splice.
     * The cache will rebuild on next getRecordByID() call.
     * @returns {void}
     * @private
     */
    public invalidateTaskIdsCache(): void {
        if (this.connectorLineModule && this.connectorLineModule.taskIdsIndexCache) {
            this.connectorLineModule.taskIdsIndexCache = null;
        }
    }
    /**
     * @returns {string[]} .
     * @private
     */
    public getTaskIds(): string[] {
        return this.taskIds;
    }
    /**
     * @param {IGanttData} data .
     * @returns {void} .
     * @private
     */
    public setTaskIds(data: IGanttData): void {
        if (this.viewType !== 'ProjectView') {
            let id: string = data.ganttProperties.taskId;
            id = data.level === 0 ? 'R' + id : 'T' + id;
            this.taskIds.push(id);
        }
    }
    /**
     * Method to update record by ID.
     *
     * @param  {Object} data - Defines the data to modify.
     * @returns {void} .
     * @public
     */
    public updateRecordByID(data: Object): void {
        if (this.editModule && this.editSettings.allowEditing) {
            this.updateDuration = true;
            this.editModule.updateRecordByID(data);
            this.updateDuration = false;
        }
    }
    /**
     * Retrieves the internal Gantt properties for a task using its Task ID.
     *
     * This method provides access to task data such as taskbar width, left position, segments collection etc.,.
     * @param {string} taskId - The unique identifier of the task.
     * @returns {IGanttTaskInfo} The Gantt task information.
     */
    public getTaskInfo(taskId: string): IGanttTaskInfo {
        const record: IGanttData = this.getRecordByID(taskId);
        const ganttTaskInfo: IGanttTaskInfo = {} as IGanttTaskInfo;
        if (record && record.ganttProperties) {
            const props: ITaskData = record.ganttProperties;
            const taskSettings: TaskFieldsModel = this.taskFields;
            const properties:  { baseline: boolean; isCritical: boolean; progressWidth:
            string; segments: string; isAutoSchedule: boolean, wbs: boolean}  = {
                baseline : this.renderBaseline,
                isCritical: this.enableCriticalPath,
                progressWidth: taskSettings.progress,
                segments: taskSettings.segments,
                isAutoSchedule: props.isAutoSchedule,
                wbs: this.enableWBS
            };
            for (const key in properties) {
                if (Object.prototype.hasOwnProperty.call(properties, key)) {
                    switch (key) {
                    case 'baseline':
                        if (props.baselineStartDate && props.baselineEndDate) {
                            if (!isNullOrUndefined(props.baselineLeft)) {
                                ganttTaskInfo.baselineLeft = props.baselineLeft;
                            }
                            if (!isNullOrUndefined(props.baselineWidth)) {
                                ganttTaskInfo.baselineWidth = props.baselineWidth;
                            }
                        }
                        break;
                    case 'isCritical':
                        if (props.isCritical) {
                            ganttTaskInfo.isCritical = props.isCritical;
                            ganttTaskInfo.slack = props.slack;
                        }
                        break;
                    case 'progressWidth':
                        if (props.progressWidth){
                            ganttTaskInfo.progressWidth = props.progressWidth;
                        }
                        break;
                    case 'segments':
                        if (props.segments) {
                            ganttTaskInfo.segments = props.segments;
                        }
                        break;
                    case 'wbs':
                        if (props.wbsCode) {
                            ganttTaskInfo.wbsCode = props.wbsCode;
                        }
                        if (props.wbsPredecessor) {
                            ganttTaskInfo.wbsPredecessor = props.wbsPredecessor;
                        }
                        break;
                    case 'isAutoSchedule':
                        ganttTaskInfo.isAutoSchedule = props.isAutoSchedule;
                        if (props.isAutoSchedule) {
                            ganttTaskInfo.autoTaskLeft = props.left;
                            ganttTaskInfo.autoTaskWidth = props.width;
                        }
                        else if (!props.isAutoSchedule && record.hasChildRecords) {
                            ganttTaskInfo.manualTaskAutoLeft = props.autoLeft;
                            ganttTaskInfo.manualTaskAutoWidth = props.autoWidth;
                            ganttTaskInfo.manualTaskLeft = props.left;
                            ganttTaskInfo.manualTaskWidth = props.width;
                        }
                        else {
                            ganttTaskInfo.manualTaskLeft = props.left;
                            ganttTaskInfo.manualTaskWidth = props.width;
                        }
                        break;
                    }
                }
            }
        }
        return ganttTaskInfo;
    }
    /**
     *
     * @param {string} field Method to update value in Gantt record and make clone record for this
     * @param {IGanttData | ITaskData} record .
     * @param {boolean} isTaskData .
     * @returns {void} .
     * @private
     */
    /* eslint-disable-next-line */
    public setRecordValue(field: string, value: any, record: IGanttData | ITaskData, isTaskData?: boolean): void {
        value = isUndefined(value) ? null : value;
        const resultIf: boolean = (this.isOnEdit || this.isOnDelete) ? true : false;
        const fieldName: any = field.includes('.') ? field.split('.')[1] : field;
        if (resultIf) {
            this.makeCloneData(field, record, isTaskData);
            const ganttData: ITaskData = isTaskData ? (record as ITaskData) : (record as IGanttData).ganttProperties;
            const id: string  = ganttData.rowUniqueID;
            const task: IGanttData = this.getRecordByID(id);
            let isValid: boolean = false;
            let removecalender: any = [];
            if (field === 'childRecords') {
                for (let i: number = 0; i < (record as IGanttData).childRecords.length; i++) {
                    removecalender[i as number] =
                    this.removeCalendarContext((record as IGanttData).childRecords[i as number].ganttProperties);
                }
            } else {
                removecalender = record;
            }
            isValid = ((isNullOrUndefined(value) || isNullOrUndefined(record[`${fieldName}`])) ||
                (!isNullOrUndefined(value) && !isNullOrUndefined(record[`${fieldName}`]) &&
                    ((value instanceof Date && (record[`${fieldName}`]) instanceof Date)
                        ? value.getTime() !== record[`${fieldName}`].getTime()
                        : (Array.isArray(value) || typeof value === 'object')
                            ? JSON.stringify(value) !== JSON.stringify(record[`${fieldName}`])
                            : record[`${fieldName}`] !== value))) ? true : isValid;
            if (fieldName === 'totalDuration' && task) {
                isValid = (record as ITaskData).progress !== task.ganttProperties.progress ? true : false;
            }
            if (this.treeGridModule['isDateColumnCellEdit']) {
                isValid = true;
            }
            if (task && isValid && (this.editedRecords.indexOf(task) === -1 || this.editedRecords.length === 0)) {
                if (this.editModule && this.editModule['draggedRecord'] &&
                    this.editModule['draggedRecord'].ganttProperties.taskId === ganttData.taskId) {
                    this.editedRecords.splice(0, 0, task);
                }
                else {
                    this.editedRecords.push(task);
                }
                if (this.undoRedoModule) {
                    const undoCollections: Object[] = this.undoRedoModule['getUndoCollection'];
                    const currentAction: string = undoCollections.length > 0 ? undoCollections[undoCollections.length - 1]['action'] : null;
                    if (this.editModule && this.editSettings.allowEditing && !this.undoRedoModule['isUndoRedoPerformed'] && !this.isOnDelete && !this.isOnAdded && currentAction !== 'outdent' && currentAction !== 'indent' &&
                        currentAction !== 'RowDragAndDrop' && currentAction !== 'TaskbarDragAndDrop') {
                        const oldRecord: IGanttData =
                            this.previousFlatData.filter((data: IGanttData) => {
                                return data.ganttProperties.taskId ===
                                    task.ganttProperties.taskId;
                            })[0];
                        if (oldRecord && undoCollections[undoCollections.length - 1] && undoCollections[undoCollections.length - 1]['modifiedRecords']
                            && undoCollections[undoCollections.length - 1]['modifiedRecords'].indexOf(oldRecord) === -1) {
                            (undoCollections[undoCollections.length - 1]['modifiedRecords'] as Object[]).push(oldRecord);
                        }
                    }
                }
                if (this.enableImmutableMode) {
                    this.modifiedRecords.push(task);
                }
            }
        }
        setValue(field, value, record);
        if (resultIf && (fieldName === 'startDate' || fieldName === 'endDate' || fieldName === 'duration') &&
            !this.isDependencyRescheduling) {
            if (this.inactiveTaskModule) {
                this.inactiveTaskModule.refreshDateSnapshotFromUserEdit(record);
            }
        }
    }

    protected makeCloneData(field: string, record: IGanttData | ITaskData, isTaskData?: boolean): void {
        let cloneData: IGanttData;
        /* eslint-disable-next-line */
        const value: any = getValue(field, record);
        /* eslint-disable-next-line */
        let prevValue: any;
        /* eslint-disable-next-line */
        let clonedValue: any;
        if (isTaskData) {
            field = 'ganttProperties.' + field;
        }
        if (isNullOrUndefined(this.previousRecords[record.uniqueID])) {
            const tempData: IGanttData = {} as IGanttData;
            this.previousRecords[record.uniqueID] = tempData;
        }
        /* eslint-disable-next-line */
        cloneData = this.previousRecords[record.uniqueID];
        /* eslint-disable-next-line */
        prevValue = getValue(field, cloneData);
        if (isUndefined(prevValue)) {
            if (value instanceof Date) {
                clonedValue = new Date(value.getTime());
            } else if (isObjectArray(value)) {
                clonedValue = extend([], value, [], true);
            } else if (isObject(value)) {
                clonedValue = extend({}, {}, value, true);
            } else {
                clonedValue = value;
            }
            if (!isUndefined(clonedValue)) {
                setValue(field, clonedValue, cloneData);
            } else {
                setValue(field, null, cloneData);
            }
        }
    }
    protected closeGanttActions(): void {
        if (this.editModule) {
            if (this.editModule.cellEditModule && this.editModule.cellEditModule.isCellEdit) {
                this.treeGrid.closeEdit();
                this.editModule.cellEditModule.isCellEdit = false;
                if (!isNullOrUndefined(this.toolbarModule)) {
                    this.toolbarModule.refreshToolbarItems();
                }
            } else if (this.editModule.dialogModule && this.editModule.dialogModule.dialogObj &&
                this.editModule.dialogModule.dialogObj.visible) {
                this.editModule.dialogModule.dialogObj.hide();
                this.editModule.dialogModule.dialogClose();
            }
        }
    }
    /**
     * Sanitizes task properties by removing the calendarContext property.
     *
     * @param  {ITaskData} props - The task data object containing properties to be sanitized.
     * @returns {ITaskData} The sanitized properties object without calendarContext.
     * @private
     */
    public removeCalendarContext (props: ITaskData): ITaskData {
        if (!props) {
            return props;
        }
        const { calendarContext, ...rest } = props; // Exclude calendarContext
        return rest;
    }
    public updateTimelineDates(startDate: Date, endDate: Date, isTimelineRoundOff: boolean, isFrom?: string): void {
        // Timeline-specific date updates (zoom / zoom-to-fit / timespan actions)
        this.timelineModule.totalTimelineWidth = 0;
        this.cloneTimelineStartDate = new Date(startDate);
        this.cloneTimelineEndDate = new Date(endDate);
        this.isTimelineRoundOff = isTimelineRoundOff;
        this.timelineModule.refreshTimelineByTimeSpan();
        this.dataOperation.reUpdateGanttDataPosition();
        if (!this.pdfExportModule || (this.pdfExportModule && !this.pdfExportModule.isPdfExport) ||
             (this.pdfExportModule && this.pdfExportModule.isPdfExport && this.pdfExportModule.helper.exportProps &&
             this.pdfExportModule.helper.exportProps.fitToWidthSettings &&
                !this.pdfExportModule.helper.exportProps.fitToWidthSettings.isFitToWidth)) {
            this.timelineModule.updateChartByNewTimeline();
            const browserZoomLevel: number = (window.outerWidth / window.innerWidth);
            // Handled zoomtofit horizontal scrollbar hide while performing different zooming levels in browser-Task(919516)
            if (this.timelineModule.isZoomToFit && !this.enableTimelineVirtualization && browserZoomLevel < 1) {
                let clientWidthDifference: number;
                if (this.enableVirtualization) {
                    clientWidthDifference = Math.abs(this.timelineModule.totalTimelineWidth - this.element.getElementsByClassName('e-chart-scroll-container e-content')[0].clientWidth) + 1;
                }
                else {
                    clientWidthDifference = Math.abs(this.timelineModule.totalTimelineWidth -
                                                                        this.ganttChartModule.chartBodyContent.parentElement.clientWidth);
                }
                this.ganttChartModule.chartBodyContent.style.width =
                                                                formatUnit(this.timelineModule.totalTimelineWidth - clientWidthDifference);
            }
            else {
                this.ganttChartModule.chartBodyContent.style.width = formatUnit(this.timelineModule.totalTimelineWidth);
            }
            this.ganttChartModule.updateLastRowBottomWidth();

            if (this.taskFields.dependency) {
                this.ganttChartModule.reRenderConnectorLines();
            }
            if (isFrom !== 'beforeAdd') {
                this.notify('selectRowByIndex', {});
            }
        }
    }

    /**
     * Gets the columns from the TreeGrid.
     *
     * @returns {Column[]} .
     * @public
     */
    public getGridColumns(): Column[] {
        return this.treeGrid.getColumns();
    }

    /**
     * Method to column from given column collection based on field value
     *
     * @param {string} field .
     * @param {ColumnModel[]} columns .
     * @returns {ColumnModel} .
     * @private
     */
    public getColumnByField(field: string, columns: ColumnModel[]): ColumnModel {
        const column: ColumnModel[] = columns.filter((value: ColumnModel) => {
            return value.field === field;
        });
        return column.length > 0 ? column[0] : null;
    }

    /**
     * Gets the Gantt columns.
     *
     * @returns {ColumnModel[]} .
     * @public
     */
    public getGanttColumns(): ColumnModel[] {
        this.updateColumnModel(this.getGridColumns());
        return this.ganttColumns;
    }

    protected updateColumnModel(column?: Column[]): ColumnModel[] {
        let temp: string | Function;
        let field: string;
        const treeGridColumns: Column[] = isNullOrUndefined(column) ? this.getGridColumns() : column;
        if (this.treeColumnIndex !== -1 && this.ganttColumns[this.treeColumnIndex] &&
                    !isNullOrUndefined((this.ganttColumns[this.treeColumnIndex] as Column).template)) {
            temp = (this.ganttColumns[this.treeColumnIndex] as Column).template;
            field = (this.ganttColumns[this.treeColumnIndex] as Column).field;
        }
        if (this.ganttColumns.length === treeGridColumns.length) {
            for (let i: number = 0; i < treeGridColumns.length; i++) {
                for (const prop of Object.keys(this.ganttColumns[parseInt(i.toString(), 10)])) {
                    this.ganttColumns[parseInt(i.toString(), 10)][`${prop}`] = treeGridColumns[parseInt(i.toString(), 10)][`${prop}`];
                }
                if (field === this.ganttColumns[parseInt(i.toString(), 10)].field && this.ganttColumns[parseInt(i.toString(), 10)].type !== 'checkbox' && (!isNullOrUndefined(temp) && temp !== '')) {
                    this.ganttColumns[parseInt(i.toString(), 10)].template = temp;
                }
            }
        }
        return this.ganttColumns;
    }
    protected ignoreInColumn(ignoreOnColumn: string[], column: Column): void {
        for (let i: number = 0; i < ignoreOnColumn.length; i++) {
            delete column[ignoreOnColumn[i as number]];
            column.filter = {};
        }
    }
    /**
     * To get actual height of grid lines, holidays, weekend and event markers.
     *
     * @returns {number} .
     * @private
     */
    public getContentHeight(): number {
        const scrollHeight: number = this.ganttChartModule.scrollElement.offsetHeight - 16; //16 is horizontal scrollbar height
        const contentHeight: number = this.ganttChartModule.chartBodyContent.offsetHeight;
        const height: number = contentHeight < scrollHeight ? contentHeight : scrollHeight;
        return height;
    }
    /**
     * Resolves a public baseline field identifier to its numeric index.
     *
     * @param {string} field - The baseline field identifier.
     * @returns {number} - The baseline index (0-5), or -1 when unresolvable.
     */
    private resolveBaselineIndex(field: string): number {
        if (field === 'baseline0') {
            return 0;
        } else if (field === 'baseline1') {
            return 1;
        } else if (field === 'baseline2') {
            return 2;
        } else if (field === 'baseline3') {
            return 3;
        } else if (field === 'baseline4') {
            return 4;
        } else if (field === 'baseline5') {
            return 5;
        }
        return -1;
    }

    private isBaselineSlotMapped(fieldNames: { startDateField: string; endDateField: string; durationField: string; }): boolean {
        const taskFields: TaskFieldsModel = this.taskFields;
        return !isNullOrUndefined(taskFields[fieldNames.startDateField as string]) ||
            !isNullOrUndefined(taskFields[fieldNames.endDateField as string]) ||
            !isNullOrUndefined(taskFields[fieldNames.durationField as string]);
    }

    /**
     * Returns full deep copies of the given records, the same way the other undo/redo actions snapshot records.
     *
     * @param {IGanttData[]} records - The live records.
     * @returns {IGanttData[]} The copies.
     * @private
     */
    public getBaselineRecordCopies(records: IGanttData[]): IGanttData[] {
        const copies: IGanttData[] = [];
        for (let i: number = 0; i < records.length; i++) {
            copies.push(extend([], [records[i as number]], [], true)[0]);
        }
        return copies;
    }

    private isBaselineUndoEnabled(): boolean {
        return !!this.undoRedoModule && !this.undoRedoModule['isUndoRedoPerformed'] && this['isUndoRedoItemPresent']('Baseline');
    }

    private captureBaselineUndo(action: 'SetBaseline' | 'ClearBaseline', baselineName: string, recordCopies: IGanttData[]): void {
        if (recordCopies.length > 0) {
            this.undoRedoModule.captureAction({ action: action, baselineName: baselineName, modifiedRecords: recordCopies });
        }
    }

    /**
     * Restores one baseline slot from the given record copies. Used by undo/redo.
     *
     * @param {string} baselineName - The baseline identifier, `baseline0` through `baseline5`.
     * @param {IGanttData[]} records - The record copies holding the values to restore.
     * @returns {void} .
     * @private
     */
    public restoreBaselineRecords(baselineName: string, records: IGanttData[]): void {
        const names: IBaselineFieldNames = getBaselineFieldNames(this.resolveBaselineIndex(baselineName));
        for (let i: number = 0; i < records.length; i++) {
            const source: ITaskData = records[i as number].ganttProperties;
            const ganttData: IGanttData = this.flatRecordMap.get(String(source.rowUniqueID));
            if (isNullOrUndefined(ganttData)) {
                continue;
            }
            const properties: ITaskData = ganttData.ganttProperties;
            const fieldList: string[] = [names.startDateField, names.endDateField, names.durationField,
                names.leftField, names.widthField];
            for (let j: number = 0; j < fieldList.length; j++) {
                this.setRecordValue(fieldList[j as number], source[fieldList[j as number]], properties, true);
            }
            this.dataOperation.updateMappingData(ganttData, names.startDateField);
            this.dataOperation.updateMappingData(ganttData, names.endDateField);
            this.dataOperation.updateMappingData(ganttData, names.durationField);
            this.dataOperation.updateTaskData(ganttData);
        }
        this.refreshBaselineRows(true);
    }

    /**
     * Captures the baseline fields for a task in the public API shape.
     *
     * @param {IGanttData} record - The task record.
     * @returns {IBaselineRecord} - Baseline values for the task, including the primary baseline and baseline 1 through baseline 5.
     */
    private getBaselineRecord(record: IGanttData): IBaselineRecord {
        const properties: ITaskData = record.ganttProperties;
        const baselineValues: IBaselineValues = {
            baselineStartDate: properties.baselineStartDate,
            baselineEndDate: properties.baselineEndDate,
            baselineDuration: properties.baselineDuration
        };
        for (let baselineIndex: number = 1; baselineIndex <= 5; baselineIndex++) {
            const suffix: string = baselineIndex.toString();
            baselineValues['baselineStartDate' + suffix] = properties['baselineStartDate' + suffix];
            baselineValues['baselineEndDate' + suffix] = properties['baselineEndDate' + suffix];
            baselineValues['baselineDuration' + suffix] = properties['baselineDuration' + suffix];
        }
        return { taskId: properties.taskId, baselineCollection: [baselineValues] };
    }

    /**
     * Refreshes rendered baseline elements after a baseline API operation.
     *
     * @param {boolean} refreshGrid - Whether to refresh the grid data.
     * @returns {void} .
     */
    private refreshBaselineRows(refreshGrid: boolean): void {
        this['isFromRenderBaseline'] = true;
        try {
            this.chartRowsModule.initiateTemplates();
            this.chartRowsModule.refreshGanttRows();
            if (refreshGrid) {
                this.treeGrid.refresh();
            }
        } finally {
            this['isFromRenderBaseline'] = false;
        }
    }

    /**
     * Shows or hides the specified baseline in the Gantt chart.
     *
     * @param {string} field - The baseline field identifier (`baseline0` through `baseline5`).
     * @param {boolean} enabled - Whether the baseline should render.
     * @returns {void} .
     */
    public showBaseline(field: string, enabled: boolean): void {
        if (!this.renderBaseline) {
            return;
        }
        if (typeof field !== 'string' || typeof enabled !== 'boolean') {
            return;
        }
        const index: number = this.resolveBaselineIndex(field);
        // eslint-disable-next-line security/detect-object-injection
        if (index < 0 || this.baselineVisibility[field] === enabled) {
            return;
        }
        // eslint-disable-next-line security/detect-object-injection
        this.baselineVisibility[field] = enabled;
        this.refreshBaselineRows(false);
    }

    /**
     * Synchronizes the start and end dates of the specified baseline with each task's start and end date.
     *
     * @param {number} baselineIndex - The baseline index, from 0 to 5. Index 0 updates the primary baseline.
     * @returns {void} .
     */
    public setBaseline(baselineIndex: number): void {
        if (!this.renderBaseline) {
            return;
        }
        if (typeof baselineIndex !== 'number' || baselineIndex < 0 || baselineIndex > 5 ||
            Math.floor(baselineIndex) !== baselineIndex) {
            return;
        }
        const baselineName: string = 'baseline' + baselineIndex;
        const fieldNames: { startDateField: string; endDateField: string; durationField: string; leftField: string; widthField: string; } =
            getBaselineFieldNames(baselineIndex);
        const { startDateField, endDateField, durationField, leftField, widthField } = fieldNames;
        if (!this.isBaselineSlotMapped(fieldNames)) {
            return;
        }
        const actionBeginArgs: IActionBeginEventArgs = {
            requestType: 'setBaseline',
            baselineName: baselineName,
            cancel: false
        };
        this.trigger('actionBegin', actionBeginArgs, (eventArgs: IActionBeginEventArgs) => {
            if (eventArgs.cancel) {
                return;
            }
            const previousRecords: IBaselineRecord[] = [];
            const modifiedRecords: IBaselineRecord[] = [];
            const undoCopies: IGanttData[] = [];
            const trackUndo: boolean = this.isBaselineUndoEnabled();
            for (let i: number = 0; i < this.flatData.length; i++) {
                const ganttData: IGanttData = this.flatData[i as number];
                const ganttProperties: ITaskData = ganttData.ganttProperties;
                if (isNullOrUndefined(ganttProperties) || isNullOrUndefined(ganttProperties.startDate) ||
                    isNullOrUndefined(ganttProperties.endDate)) {
                    continue;
                }
                previousRecords.push(this.getBaselineRecord(ganttData));
                if (trackUndo) {
                    undoCopies.push(this.getBaselineRecordCopies([ganttData])[0]);
                }
                const validatedStartDate: Date = this.dateValidationModule.checkStartDate(
                    new Date(ganttProperties.startDate.getTime()), ganttProperties,
                    ganttProperties.isMilestone, undefined, true);
                const validatedEndDate: Date = this.dateValidationModule.checkEndDate(
                    new Date(ganttProperties.endDate.getTime()), ganttProperties,
                    ganttProperties.isMilestone, undefined, true);
                this.setRecordValue(startDateField, validatedStartDate, ganttProperties, true);
                this.setRecordValue(endDateField, validatedEndDate, ganttProperties, true);
                this.dateValidationModule.calculateDuration(ganttData, true, baselineIndex);
                const baselineLeft: number = this.dataOperation.calculateBaselineLeft(ganttProperties, baselineIndex);
                const baselineWidth: number = this.dataOperation.calculateBaselineWidth(ganttProperties, baselineIndex);
                this.setRecordValue(leftField, baselineLeft, ganttProperties, true);
                this.setRecordValue(widthField, baselineWidth, ganttProperties, true);
                this.dataOperation.updateMappingData(ganttData, startDateField);
                this.dataOperation.updateMappingData(ganttData, endDateField);
                this.dataOperation.updateMappingData(ganttData, durationField);
                this.dataOperation.updateTaskData(ganttData);
                modifiedRecords.push(this.getBaselineRecord(ganttData));
            }
            this.captureBaselineUndo('SetBaseline', baselineName, undoCopies);
            this.refreshBaselineRows(true);
            const actionCompleteArgs: Object = {
                requestType: 'setBaseline',
                baselineName: baselineName,
                modifiedRecords: modifiedRecords,
                previousRecords: previousRecords
            };
            this.trigger('actionComplete', actionCompleteArgs);
        });
    }

    /**
     * Clears a baseline's mapped start date, end date, and duration from all task records.
     *
     * @param {string} field - The baseline field identifier (`baseline0` through `baseline5`).
     * @returns {void} .
     */
    public clearBaseline(field: string): void {
        if (!this.renderBaseline) {
            return;
        }
        if (typeof field !== 'string') {
            return;
        }
        const baselineIndex: number = this.resolveBaselineIndex(field);
        if (baselineIndex < 0) {
            return;
        }
        const fieldNames: { startDateField: string; endDateField: string; durationField: string; leftField: string; widthField: string; } =
            getBaselineFieldNames(baselineIndex);
        const { startDateField, endDateField, durationField, leftField, widthField } = fieldNames;
        const baselineName: string = field;
        const actionBeginArgs: IActionBeginEventArgs = {
            requestType: 'clearBaseline',
            baselineName: baselineName,
            cancel: false
        };
        this.trigger('actionBegin', actionBeginArgs, (eventArgs: IActionBeginEventArgs) => {
            if (eventArgs.cancel) {
                return;
            }
            const previousRecords: IBaselineRecord[] = [];
            const modifiedRecords: IBaselineRecord[] = [];
            const undoCopies: IGanttData[] = [];
            const trackUndo: boolean = this.isBaselineUndoEnabled();
            for (let i: number = 0; i < this.flatData.length; i++) {
                const ganttData: IGanttData = this.flatData[i as number];
                const ganttProperties: ITaskData = ganttData.ganttProperties;
                if (isNullOrUndefined(ganttProperties)) {
                    continue;
                }
                previousRecords.push(this.getBaselineRecord(ganttData));
                if (trackUndo) {
                    undoCopies.push(this.getBaselineRecordCopies([ganttData])[0]);
                }
                this.setRecordValue(startDateField, null, ganttProperties, true);
                this.setRecordValue(endDateField, null, ganttProperties, true);
                this.setRecordValue(durationField, null, ganttProperties, true);
                this.setRecordValue(leftField, 0, ganttProperties, true);
                this.setRecordValue(widthField, 0, ganttProperties, true);
                this.dataOperation.updateMappingData(ganttData, startDateField);
                this.dataOperation.updateMappingData(ganttData, endDateField);
                this.dataOperation.updateMappingData(ganttData, durationField);
                this.dataOperation.updateTaskData(ganttData);
                modifiedRecords.push(this.getBaselineRecord(ganttData));
            }
            this.captureBaselineUndo('ClearBaseline', baselineName, undoCopies);
            this.refreshBaselineRows(true);
            const actionCompleteArgs: Object = {
                requestType: 'clearBaseline',
                baselineName: baselineName,
                modifiedRecords: modifiedRecords,
                previousRecords: previousRecords
            };
            this.trigger('actionComplete', actionCompleteArgs);
        });
    }

    /**
     * Returns the baseline values for the task with the specified ID.
     *
     * @param {string | number} taskId - The task identifier.
     * @returns {IBaselineRecord[]} - The task's baseline values, or an empty array when it is not found.
     */
    public getBaseline(taskId: string | number): IBaselineRecord[] {
        if (isNullOrUndefined(taskId)) {
            return [];
        }
        const record: IGanttData = this.getRecordByID(taskId.toString());
        return isNullOrUndefined(record) || isNullOrUndefined(record.ganttProperties) ? [] :
            [this.getBaselineRecord(record)];
    }
    /**
     * Gets the number of frozen column in Gantt
     *
     * @returns {number} - Returns frozen column count
     */
    protected getFrozenColumnsCount(): number {
        return this.getFrozenCount(!isNullOrUndefined(this.columns) && this.columns as Column[], 0) + this.frozenColumns;
    }
    protected getFrozenCount(cols: Column[], cnt: number): number { // TreeGrid method to get frozen columns count
        for (let j: number = 0, len: number = cols.length; j < len; j++) {
            if (cols[parseInt(j.toString(), 10)].isFrozen) {
                cnt++;
            }
        }
        return cnt;
    }
    protected normalizeTranslate(transform: string): string {
        if (!transform.includes(',') && navigator.userAgent.includes('Firefox')) {
            const xvalue: string = transform.substring(transform.lastIndexOf('(') + 1, transform.lastIndexOf(')'));
            transform = `translate(${xvalue}, 0px)`;
        }
        return transform;
    }
    protected getTranslateY(parts: string[]): string {
        const yValue: string = parts.length > 1 ? parts[1].trim() : parts[0].trim();
        return yValue;
    }
}
