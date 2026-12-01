/**
 * Specifies pivot external events
 *
 * @hidden
 */

/** @hidden */
export const load: string = 'load';
/** @hidden */
export const enginePopulating: string = 'enginePopulating';
/** @hidden */
export const enginePopulated: string = 'enginePopulated';
/** @hidden */
export const onFieldDropped: string = 'onFieldDropped';
/** @hidden */
export const fieldDrop: string = 'fieldDrop';
/** @hidden */
export const beforePivotTableRender: string = 'beforePivotTableRender';
/** @hidden */
export const afterPivotTableRender: string = 'afterPivotTableRender';
/** @hidden */
export const beforeExport: string = 'beforeExport';
/** @hidden */
export const exportComplete: string = 'exportComplete';
/** @hidden */
export const excelHeaderQueryCellInfo: string = 'excelHeaderQueryCellInfo';
/** @hidden */
export const pdfHeaderQueryCellInfo: string = 'pdfHeaderQueryCellInfo';
/** @hidden */
export const excelQueryCellInfo: string = 'excelQueryCellInfo';
/** @hidden */
export const pdfQueryCellInfo: string = 'pdfQueryCellInfo';
/** @hidden */
export const onPdfCellRender: string = 'onPdfCellRender';
/** @hidden */
export const dataBound: string = 'dataBound';
/** @hidden */
export const queryCellInfo: string = 'queryCellInfo';
/** @hidden */
export const headerCellInfo: string = 'headerCellInfo';
/** @hidden */
export const hyperlinkCellClick: string = 'hyperlinkCellClick';
/** @hidden */
export const resizing: string = 'resizing';
/** @hidden */
export const resizeStop: string = 'resizeStop';
/** @hidden */
export const cellClick: string = 'cellClick';
/** @hidden */
export const drillThrough: string = 'drillThrough';
/** @hidden */
export const beforeColumnsRender: string = 'beforeColumnsRender';
/** @hidden */
export const selected: string = 'selected';
/** @hidden */
export const selecting: string = 'selecting';
/** @hidden */
export const cellSelecting: string = 'cellSelecting';
/** @hidden */
export const drill: string = 'drill';
/** @hidden */
export const cellSelected: string = 'cellSelected';
/** @hidden */
export const cellDeselected: string = 'cellDeselected';
/** @hidden */
export const rowSelected: string = 'rowSelected';
/** @hidden */
export const rowDeselected: string = 'rowDeselected';
/** @hidden */
export const beginDrillThrough: string = 'beginDrillThrough';
/** @hidden */
export const editCompleted: string = 'editCompleted';
/** @hidden */
export const multiLevelLabelClick: string = 'multiLevelLabelClick';
/** @hidden */
export const saveReport: string = 'saveReport';
/** @hidden */
export const fetchReport: string = 'fetchReport';
/** @hidden */
export const loadReport: string = 'loadReport';
/** @hidden */
export const renameReport: string = 'renameReport';
/** @hidden */
export const removeReport: string = 'removeReport';
/** @hidden */
export const newReport: string = 'newReport';
/** @hidden */
export const toolbarRender: string = 'toolbarRender';
/** @hidden */
export const toolbarClick: string = 'toolbarClick';
/** @hidden */
export const chartTooltipRender: string = 'chartTooltipRender';
/** @hidden */
export const chartLegendClick: string = 'chartLegendClick';
/** @hidden */
export const chartLoaded: string = 'chartLoaded';
/** @hidden */
export const multiLevelLabelRender: string = 'multiLevelLabelRender';
/** @hidden */
export const beforePrint: string = 'beforePrint';
/** @hidden */
export const chartBeforePrint: string = 'chartBeforePrint';
/** @hidden */
export const printComplete: string = 'printComplete';
/** @hidden */
export const animationComplete: string = 'animationComplete';
/** @hidden */
export const legendRender: string = 'legendRender';
/** @hidden */
export const textRender: string = 'textRender';
/** @hidden */
export const pointRender: string = 'pointRender';
/** @hidden */
export const seriesRender: string = 'seriesRender';
/** @hidden */
export const chartMouseMove: string = 'chartMouseMove';
/** @hidden */
export const chartMouseClick: string = 'chartMouseClick';
/** @hidden */
export const pointMove: string = 'pointMove';
/** @hidden */
export const chartMouseLeave: string = 'chartMouseLeave';
/** @hidden */
export const chartMouseDown: string = 'chartMouseDown';
/** @hidden */
export const chartMouseUp: string = 'chartMouseUp';
/** @hidden */
export const dragComplete: string = 'dragComplete';
/** @hidden */
export const zoomComplete: string = 'zoomComplete';
/** @hidden */
export const scrollStart: string = 'scrollStart';
/** @hidden */
export const scrollEnd: string = 'scrollEnd';
/** @hidden */
export const scrollChanged: string = 'scrollChanged';
/** @hidden */
export const chartLoad: string = 'chartLoad';
/** @hidden */
export const chartResized: string = 'chartResized';
/** @hidden */
export const chartAxisLabelRender: string = 'chartAxisLabelRender';
/** @hidden */
export const chartSeriesCreated: string = 'chartSeriesCreated';
/** @hidden */
export const aggregateCellInfo: string = 'aggregateCellInfo';
/** @hidden */
export const onHeadersSort: string = 'onHeadersSort';
/** @hidden */
export const contextMenuClick: string = 'contextMenuClick';
/** @hidden */
export const contextMenuOpen: string = 'contextMenuOpen';
/** @hidden */
export const contextMenuClose: string = 'contextMenuClosed';
/** @hidden */
export const aggregateMenuOpen: string = 'aggregateMenuOpen';
/** @hidden */
export const aggregateMenuClosed: string = 'aggregateMenuClosed';
/** @hidden */
export const fieldListRefreshed: string = 'fieldListRefreshed';
/** @hidden */
export const conditionalFormatting: string = 'conditionalFormatting';
/** @hidden */
export const beforePdfExport: string = 'beforePdfExport';
/** @hidden */
export const beforeExcelExport: string = 'beforeExcelExport';
/** @hidden */
export const memberFiltering: string = 'memberFiltering';
/** @hidden */
export const calculatedFieldCreate: string = 'calculatedFieldCreate';
/** @hidden */
export const memberEditorOpen: string = 'memberEditorOpen';
/** @hidden */
export const fieldRemove: string = 'fieldRemove';
/** @hidden */
export const numberFormatting: string = 'numberFormatting';
/** @hidden */
export const fieldDragStart: string = 'fieldDragStart';
/** @hidden */
export const chartPointClick: string = 'chartPointClick';
/** @hidden */
export const beforeServiceInvoke: string = 'beforeServiceInvoke';
/** @hidden */
export const afterServiceInvoke: string = 'afterServiceInvoke';
/** @hidden */
export const actionBegin: string = 'actionBegin';
/** @hidden */
export const actionComplete: string = 'actionComplete';
/** @hidden */
export const actionFailure: string = 'actionFailure';
/** Name of the `actionFailure` action raised when a date-typed value field is
 * configured with an unsupported summary type (PIVOT-MINMAX-008).
 *
 * @hidden
 */
export const dateAggregateNotSupported: string = 'dateAggregateNotSupported';

/**
 * Specifies pivot internal events
 */

/** @hidden */
export const initialLoad: string = 'initial-load';
/** @hidden */
export const uiUpdate: string = 'ui-update';
/** @hidden */
export const scroll: string = 'scroll';
/** @hidden */
export const verticalScroll: string = 'vertical-scroll';
/** @hidden */
export const horizontalScroll: string = 'horizontal-scroll';
/** @hidden */
export const contentReady: string = 'content-ready';
/** @hidden */
export const dataReady: string = 'data-ready';
/** @hidden */
export const initSubComponent: string = 'init-groupingbar';
/** @hidden */
export const treeViewUpdate: string = 'tree-view-update';
/** @hidden */
export const pivotButtonUpdate: string = 'pivot-button-update';
/** @hidden */
export const initCalculatedField: string = 'init-calculatedfield';
/** @hidden */
export const click: string = 'click';
/** @hidden */
export const initToolbar: string = 'init-toolbar';
/** @hidden */
export const initPivotPager: string = 'init-pivotPager';
/** @hidden */
export const initFormatting: string = 'init-formatting';
/** @hidden */
export const initGrouping: string = 'init-grouping';

/**
 * Specifies action names of actionBegin events
 */

/** @hidden */
export const sortValue: string = 'Sort value';
/** @hidden */
export const drillUp: string = 'Drill up';
/** @hidden */
export const drillDown: string = 'Drill down';
/** @hidden */
export const addNewReport: string = 'Add new report';
/** @hidden */
export const saveCurrentReport: string = 'Save current report';
/** @hidden */
export const saveAsCurrentReport: string = 'Save as current report';
/** @hidden */
export const renameCurrentReport: string = 'Rename current report';
/** @hidden */
export const removeCurrentReport: string = 'Remove current report';
/** @hidden */
export const loadReports: string = 'Load report';
/** @hidden */
export const openConditionalFormatting: string = 'Open conditional formatting dialog';
/** @hidden */
export const openNumberFormatting: string = 'Open number formatting dialog';
/** @hidden */
export const openChartTypeDialog: string = 'Open chart type settings dialog';
/** @hidden */
export const chartTypeSettingsClosed: string = 'Chart type settings dialog closed';
/** @hidden */
export const MdxQuery: string = 'MdxQuery';
/** @hidden */
export const showFieldList: string = 'Open field list';
/** @hidden */
export const tableView: string = 'Show table view';
/** @hidden */
export const chartView: string = 'Show chart view';
/** @hidden */
export const multipleAxis: string = 'Multiple Axis';
/** @hidden */
export const showLegend: string = 'Show legend';
/** @hidden */
export const pdfExport: string = 'PDF export';
/** @hidden */
export const pngExport: string = 'PNG export';
/** @hidden */
export const excelExport: string = 'Excel export';
/** @hidden */
export const csvExport: string = 'CSV export';
/** @hidden */
export const jpegExport: string = 'JPEG export';
/** @hidden */
export const svgExport: string = 'SVG export';
/** @hidden */
export const hideSubTotals: string = 'Hide sub-totals';
/** @hidden */
export const subTotalsRow: string = 'Show row sub-totals';
/** @hidden */
export const subTotalsColumn: string = 'Show column sub-totals';
/** @hidden */
export const showSubTotals: string = 'Show sub-totals';
/** @hidden */
export const hideGrandTotals: string = 'Hide grand totals';
/** @hidden */
export const grandTotalsRow: string = 'Show row grand totals';
/** @hidden */
export const grandTotalsColumn: string = 'Show column grand totals';
/** @hidden */
export const showGrandTotals: string = 'Show grand totals';
/** @hidden */
export const numberFormattingMenu: string = 'Number Formatting menu';
/** @hidden */
export const conditionalFormattingMenu: string = 'Conditional Formatting menu';
/** @hidden */
export const reportChange: string = 'Report change';
/** @hidden */
export const folderPathError: string = 'Folder path error';
/** @hidden */
export const adjacentDifferenceError: string = 'Adjacent difference error';
/** @hidden */
export const sortFieldTree: string = 'Sort field tree';
/** @hidden */
export const editCalculatedField: string = 'Edit calculated field';
/** @hidden */
export const sortField: string = 'Sort field';
/** @hidden */
export const filterField: string = 'Filter field';
/** @hidden */
export const removeField: string = 'Remove field';
/** @hidden */
export const openCalculatedField: string = 'Open calculated field dialog';
/** @hidden */
export const openDrillThrough: string = 'Open drill through dialog';
/** @hidden */
export const editRecord: string = 'Edit record';
/** @hidden */
export const saveEditedRecords: string = 'Save edited records';
/** @hidden */
export const addNewRecord: string = 'Add new record';
/** @hidden */
export const removeRecord: string = 'Remove record';
/** @hidden */
export const aggregateField: string = 'Aggregate field';
/** @hidden */
export const groupField: string = 'Group field';
/** @hidden */
export const ungroupField: string = 'Ungroup field';
/** @hidden */
export const contextMenuCalculatedField: string = 'CalculatedField Context menu';
/** @hidden */
export const windowResize: string = 'Window resize';
/** @hidden */
export const rowPageNavigation: string = 'Navigate row page';
/** @hidden */
export const columnPageNavigation: string = 'Navigate column page';
/** @hidden */
export const changeRowPageSize: string = 'Change row page size';
/** @hidden */
export const changeColumnPageSize: string = 'Change column page size';
/** @hidden */
export const subTotalsPosition: string = 'Change sub-totals position';
/** @hidden */
export const grandTotalsPosition: string = 'Change grand totals position';
/** @hidden */
export const enableDeferLayoutUpdate: string = 'Enable defer layout update';
/** @hidden */
export const disableDeferLayoutUpdate: string = 'Disable defer layout update';
/** @hidden */
export const aggregateContextMenuOpen: string = 'Aggregate menu open';
/** @hidden */
export const openValueSettingsDialog: string = 'Open value settings dialog';
/**
 * Specifies action names of actionComplete events
 */

/** @hidden */
export const calculatedFieldApplied: string = 'Calculated field applied';
/** @hidden */
export const editedRecordsSaved: string = 'Edited records saved';
/** @hidden */
export const newRecordAdded: string = 'New record added';
/** @hidden */
export const recordRemoved: string = 'Record removed';
/** @hidden */
export const closeFieldlist: string = 'Field list closed';
/** @hidden */
export const fieldTreeSorted: string = 'Field tree sorted';
/** @hidden */
export const reportSaved: string = 'Report saved';
/** @hidden */
export const newReportAdded: string = 'New report added';
/** @hidden */
export const reportReSaved: string = 'Report re-saved';
/** @hidden */
export const reportRenamed: string = 'Report renamed';
/** @hidden */
export const reportRemoved: string = 'Report removed';
/** @hidden */
export const excelExported: string = 'Excel exported';
/** @hidden */
export const csvExported: string = 'CSV exported';
/** @hidden */
export const pdfExported: string = 'PDF exported';
/** @hidden */
export const pngExported: string = 'PNG exported';
/** @hidden */
export const jpegExported: string = 'JPEG exported';
/** @hidden */
export const svgExported: string = 'SVG exported';
/** @hidden */
export const conditionallyFormatted: string = 'Conditional formatting applied';
/** @hidden */
export const numberFormatted: string = 'Number formatting applied';
/** @hidden */
export const tableViewed: string = 'Table view shown';
/** @hidden */
export const chartViewed: string = 'Chart view shown';
/** @hidden */
export const subTotalsHidden: string = 'Sub-totals hidden';
/** @hidden */
export const subTotalsRowShown: string = 'Row sub-totals shown';
/** @hidden */
export const subTotalsColumnShown: string = 'Column sub-totals shown';
/** @hidden */
export const subTotalsShown: string = 'Sub-totals shown';
/** @hidden */
export const grandTotalsHidden: string = 'Grand totals hidden';
/** @hidden */
export const grandTotalsRowShown: string = 'Row grand totals shown';
/** @hidden */
export const grandTotalsColumnShown: string = 'Column grand totals shown';
/** @hidden */
export const grandTotalsShown: string = 'Grand totals shown';
/** @hidden */
export const valueSorted: string = 'Value sorted';
/** @hidden */
export const calculatedFieldEdited: string = 'Calculated field edited';
/** @hidden */
export const fieldSorted: string = 'Field sorted';
/** @hidden */
export const fieldFiltered: string = 'Field filtered';
/** @hidden */
export const fieldRemoved: string = 'Field removed';
/** @hidden */
export const fieldAggregated: string = 'Field aggregated';
/** @hidden */
export const fieldGrouped: string = 'Field grouped';
/** @hidden */
export const fieldUngrouped: string = 'Field ungrouped';
/** @hidden */
export const recordEdited: string = 'Record edited';
/** @hidden */
export const reportChanged: string = 'Report changed';
/** @hidden */
export const windowResized: string = 'Window resized';
/** @hidden */
export const recordUpdated: string = 'Records updated';
/** @hidden */
export const drillThroughClosed: string = 'Drill-through closed';
/** @hidden */
export const verticalScrolled: string = 'Vertically scrolled';
/** @hidden */
export const horizontalScrolled: string = 'Horizontally scrolled';
/** @hidden */
export const rowPageNavigated: string = 'Row page navigated';
/** @hidden */
export const columnPageNavigated: string = 'Column page navigated';
/** @hidden */
export const rowPageSizeChanged: string = 'Row page size changed';
/** @hidden */
export const columnPageSizeChanged: string = 'Column page size changed';
/** @hidden */
export const subTotalsPositionChanged: string = 'Sub-totals position changed';
/** @hidden */
export const grandTotalsPositionChanged: string = 'Grand totals position changed';
/** @hidden */
export const legendShown: string = 'Legend shown';
/** @hidden */
export const legendHidden: string = 'Legend hidden';
/** @hidden */
export const multipleAxisEnabled: string = 'Multiple axis enabled';
/** @hidden */
export const multipleAxisDisabled: string = 'Multiple axis disabled';
/** @hidden */
export const actionDropped: string = 'Action dropped';
/** @hidden */
export const invalidFormula: string = 'Invalid formula';
/** @hidden */
export const fieldListRefresh: string = 'Field list refreshed';
/** @hidden */
export const valueSettingsDialogClosed: string = 'Value settings dialog closed';
/** @hidden */
export const getWebMcpTools: string = 'getWebMcpTools';
/** @hidden */
export const registerWebMcpTools: string = 'registerWebMcpTools';
/** @hidden */
export const executeWebMcpTool: string = 'executeWebMcpTool';

/** @hidden */
export const enterFullScreen: string = 'Enter full screen';
/** @hidden */
export const exitFullScreen: string = 'Exit full screen';

/** Default PivotView locale strings.
 *
 * @hidden
 */
export const defaultLocale: { [key: string]: string } = {
    fullScreen: 'Full screen',
    exitFullScreen: 'Exit full screen',
    flatNoFields: 'Select fields to display records.',
    flatLoaded: 'Flat layout. {count} records.',
    flatFields: 'Flat fields',
    flatFieldList: 'Field List',
    flatLayoutMenu: 'Layout',
    flatLayoutCompact: 'Compact',
    flatLayoutTabular: 'Tabular',
    flatLayoutFlat: 'Flat',
    flatFindFields: 'Search fields',
    flatSortFields: 'Sort fields',
    flatSourceOrder: 'Source order',
    flatSortAscending: 'A–Z',
    flatSortDescending: 'Z–A',
    flatSelectAll: 'Select all',
    flatFieldActions: 'Field actions',
    flatTotalsPosition: 'Totals position',
    flatTop: 'Top',
    flatBottom: 'Bottom',
    flatMoveUp: 'Move up',
    flatMoveDown: 'Move down',
    flatAggregation: 'Aggregation',
    flatAggregateNone: 'None',
    flatAggregateSum: 'Sum',
    flatAggregateAverage: 'Average',
    flatAggregateMin: 'Minimum',
    flatAggregateMax: 'Maximum',
    flatAggregateCount: 'Count',
    flatAggregateTrueCount: 'True count',
    flatAggregateFalseCount: 'False count',
    flatAggregateCustom: 'Custom',
    flatFreezeLeft: 'Freeze left',
    flatFilter: 'Filter',
    flatAutoFit: 'Autofit this column',
    flatAutoFitAll: 'Autofit all columns',
    flatPinningUnavailable: 'Pinned columns do not fit the available viewport.',
    flatPinningSuspended: 'Pinning is temporarily suspended. Scroll horizontally to reach all fields.',
    flatFieldsSourceChanged: 'Flat fields were closed because the record source changed. Reopen to choose available fields.',
    flatChartCaption: 'Chart shows the pivot report',
    flatFilteringDisabled: 'Filtering is disabled for this field. Existing rules are read-only; clear the stage to remove them.',
    flatFreezeRight: 'Freeze right',
    flatFreezeFixed: 'Freeze in place',
    flatUnfreeze: 'Unfreeze',
    applyToGrandTotal: 'Apply to Grand Total',
    grandTotal: 'Grand Total',
    total: 'Total',
    value: 'Value',
    noValue: 'No value',
    row: 'Row',
    column: 'Column',
    collapse: 'Collapse',
    expand: 'Expand',
    rowAxisPrompt: 'Drop row here',
    columnAxisPrompt: 'Drop column here',
    valueAxisPrompt: 'Drop value here',
    filterAxisPrompt: 'Drop filter here',
    filter: 'Filter',
    filtered: 'Filtered',
    sort: 'Sort',
    filters: 'Filters',
    rows: 'Rows',
    columns: 'Columns',
    values: 'Values',
    close: 'Close',
    cancel: 'Cancel',
    delete: 'Delete',
    CalculatedField: 'Calculated Field',
    createCalculatedField: 'Create Calculated Field',
    fieldName: 'Enter the field name',
    error: 'Error',
    invalidFormula: 'Invalid formula.',
    dropText: 'Example: ("Sum(Order_Count)" + "Sum(In_Stock)") * 250',
    dropTextMobile: 'Add fields and edit formula here.',
    dropAction: 'Calculated field cannot be place in any other region except value axis.',
    alert: 'Alert',
    warning: 'Warning',
    ok: 'OK',
    search: 'Search',
    drag: 'Drag',
    remove: 'Remove',
    allFields: 'All Fields',
    formula: 'Formula',
    addToRow: 'Add to Row',
    addToColumn: 'Add to Column',
    addToValue: 'Add to Value',
    addToFilter: 'Add to Filter',
    emptyData: 'No records to display',
    fieldExist: 'A field already exists in this name. Please enter a different name.',
    confirmText: 'A calculation field already exists in this name. Do you want to replace it?',
    noMatches: 'No matches',
    format: 'Summaries values by',
    edit: 'Edit',
    clear: 'Clear',
    sortAscending: 'Sort ascending order',
    sortDescending: 'Sort descending order',
    sortNone: 'Sort data order',
    clearCalculatedField: 'Clear edited field info',
    editCalculatedField: 'Edit calculated field',
    formulaField: 'Drag and drop fields to formula',
    dragField: 'Drag field to formula',
    clearFilter: 'Clear',
    by: 'by',
    all: 'All',
    multipleItems: 'Multiple items',
    member: 'Member',
    label: 'Label',
    date: 'Date',
    enterValue: 'Enter value',
    chooseDate: 'Enter date',
    Before: 'Before',
    BeforeOrEqualTo: 'Before Or Equal To',
    After: 'After',
    AfterOrEqualTo: 'After Or Equal To',
    labelTextContent: 'Show the items for which the label',
    dateTextContent: 'Show the items for which the date',
    valueTextContent: 'Show the items for which',
    Equals: 'Equals',
    DoesNotEquals: 'Does Not Equal',
    BeginWith: 'Begins With',
    DoesNotBeginWith: 'Does Not Begin With',
    EndsWith: 'Ends With',
    DoesNotEndsWith: 'Does Not End With',
    Contains: 'Contains',
    DoesNotContains: 'Does Not Contain',
    GreaterThan: 'Greater Than',
    GreaterThanOrEqualTo: 'Greater Than Or Equal To',
    LessThan: 'Less Than',
    LessThanOrEqualTo: 'Less Than Or Equal To',
    Between: 'Between',
    NotBetween: 'Not Between',
    Top: 'Top',
    Bottom: 'Bottom',
    Items: 'Items',
    topBottomMode: 'Mode',
    invalidPercentage: 'You must enter a number between 0 and 100.',
    And: 'and',
    Sum: 'Sum',
    Count: 'Count',
    DistinctCount: 'Distinct Count',
    Product: 'Product',
    Avg: 'Avg',
    Median: 'Median',
    Min: 'Min',
    SampleVar: 'Sample Var',
    PopulationVar: 'Population Var',
    RunningTotals: 'Running Totals',
    PercentageOfRunningTotals: '% of Running Totals',
    Max: 'Max',
    Index: 'Index',
    SampleStDev: 'Sample StDev',
    PopulationStDev: 'Population StDev',
    PercentageOfRowTotal: '% of Row Total',
    PercentageOfParentTotal: '% of Parent Total',
    PercentageOfParentColumnTotal: '% of Parent Column Total',
    PercentageOfParentRowTotal: '% of Parent Row Total',
    DifferenceFrom: 'Difference From',
    PercentageOfDifferenceFrom: '% of Difference From',
    PercentageOfGrandTotal: '% of Grand Total',
    PercentageOfColumnTotal: '% of Column Total',
    MoreOption: 'More...',
    NotEquals: 'Not Equals',
    AllValues: 'All Values',
    conditionalFormatting: 'Conditional Formatting',
    apply: 'Apply',
    condition: 'Add Condition',
    formatLabel: 'Format',
    valueFieldSettings: 'Value field settings',
    baseField: 'Base field',
    baseItem: 'Base item',
    previousItem: '(previous)',
    nextItem: '(next)',
    crossGroupComparison: 'Compare across groups',
    runningTotalDirection: 'Running total direction',
    runningTotalRow: 'Rows',
    runningTotalColumn: 'Columns',
    runningTotalRowCaption: 'Running Totals of Row of {0}',
    runningTotalColumnCaption: 'Running Totals of Column of {0}',
    runningTotalRowPercentCaption: '% of Running Totals of Row of {0}',
    runningTotalColumnPercentCaption: '% of Running Totals of Column of {0}',
    adjacentNotApplicable: 'N/A',
    adjacentPreviousCaption: 'Difference from previous {0} of {1}',
    adjacentNextCaption: 'Difference from next {0} of {1}',
    adjacentPreviousPercentCaption: '% Difference from previous {0} of {1}',
    adjacentNextPercentCaption: '% Difference from next {0} of {1}',
    summarizeValuesBy: 'Summarize values by',
    sourceName: 'Field name :',
    sourceCaption: 'Field caption',
    example: 'e.g:',
    editorDataLimitMsg: ' more items. Search to refine further.',
    details: 'Details',
    manageRecords: 'Manage Records',
    Years: 'Years',
    Quarters: 'Quarters',
    Months: 'Months',
    Days: 'Days',
    Hours: 'Hours',
    Minutes: 'Minutes',
    Seconds: 'Seconds',
    save: 'Save a report',
    new: 'Create a new report',
    load: 'Load',
    saveAs: 'Save as current report',
    rename: 'Rename a current report',
    deleteReport: 'Delete a current report',
    export: 'Export',
    subTotals: 'Sub totals',
    grandTotals: 'Grand totals',
    reportName: 'Report Name :',
    pdf: 'PDF',
    html: 'HTML',
    excel: 'Excel',
    csv: 'CSV',
    png: 'PNG',
    jpeg: 'JPEG',
    svg: 'SVG',
    mdxQuery: 'MDX Query',
    showSubTotals: 'Show subtotals',
    doNotShowSubTotals: 'Do not show subtotals',
    showSubTotalsRowsOnly: 'Show subtotals rows only',
    showSubTotalsColumnsOnly: 'Show subtotals columns only',
    showGrandTotals: 'Show grand totals',
    doNotShowGrandTotals: 'Do not show grand totals',
    showGrandTotalsRowsOnly: 'Show grand totals rows only',
    showGrandTotalsColumnsOnly: 'Show grand totals columns only',
    fieldList: 'Show fieldlist',
    grid: 'Show table',
    toolbarFormatting: 'Conditional formatting',
    chart: 'Chart',
    reportMsg: 'Please enter valid report name!!!',
    reportList: 'Report list',
    removeConfirm: 'Are you sure you want to delete this report?',
    emptyReport: 'No reports found!!',
    columnChart: 'Column',
    bar: 'Bar',
    pie: 'Pie',
    funnel: 'Funnel',
    doughnut: 'Doughnut',
    pyramid: 'Pyramid',
    stackingcolumn: 'Stacked Column',
    stackingarea: 'Stacked Area',
    stackingbar: 'Stacked Bar',
    stackingline: 'Stacked Line',
    stepline: 'Step Line',
    steparea: 'Step Area',
    splinearea: 'Spline Area',
    spline: 'Spline',
    stackingcolumn100: '100% Stacked Column',
    stackingbar100: '100% Stacked Bar',
    stackingarea100: '100% Stacked Area',
    stackingline100: '100% Stacked Line',
    bubble: 'Bubble',
    pareto: 'Pareto',
    radar: 'Radar',
    line: 'Line',
    area: 'Area',
    scatter: 'Scatter',
    polar: 'Polar',
    of: 'of',
    emptyFormat: 'No format found!!!',
    emptyInput: 'Enter a value',
    newReportConfirm: 'Do you want to save the changes to this report?',
    emptyReportName: 'Enter a report name',
    qtr: 'Qtr',
    null: 'null',
    undefined: 'undefined',
    groupOutOfRange: 'Out of Range',
    fieldDropErrorAction: 'The field you are moving cannot be placed in that area of the report',
    aggregate: 'Aggregate',
    drillThrough: 'Drill Through',
    ascending: 'Ascending',
    descending: 'Descending',
    number: 'Number',
    currency: 'Currency',
    percentage: 'Percentage',
    formatType: 'Format Type',
    customText: 'Currency Symbol',
    symbolPosition: 'Symbol Position',
    left: 'Left',
    right: 'Right',
    grouping: 'Grouping',
    true: 'True',
    false: 'False',
    decimalPlaces: 'Decimal Places',
    numberFormat: 'Number Formatting',
    memberType: 'Field Type',
    formatString: 'Format',
    expressionField: 'Expression',
    customFormat: 'Enter custom format string',
    numberFormatString: 'Example: C, P, 0000 %, ###0.##0#, etc.',
    selectedHierarchy: 'Parent Hierarchy',
    olapDropText: 'Example: [Measures].[Order Quantity] + ([Measures].[Order Quantity] * 0.10)',
    Percent: 'Percent',
    Currency: 'Currency',
    Custom: 'Custom',
    Measure: 'Measure',
    Dimension: 'Dimension',
    Standard: 'Standard',
    blank: '(Blank)',
    fieldTooltip: 'Drag and drop fields to create an expression. ' +
                'And, if you want to edit the existing calculated fields! ' +
                'You can achieve it by simply selecting the field under "Calculated Members".',
    fieldTitle: 'Field Name',
    QuarterYear: 'Quarter Year',
    drillError: 'Cannot show the raw items of calculated fields.',
    caption: 'Field Caption',
    copy: 'Copy',
    defaultReport: 'Sample Report',
    customFormatString: 'Custom Format',
    invalidFormat: 'Invalid Format.',
    group: 'Group',
    unGroup: 'Ungroup',
    invalidSelection: 'Cannot group that selection.',
    groupName: 'Enter the caption to display in header',
    captionName: 'Enter the caption for group field',
    selectedItems: 'Selected items',
    groupFieldCaption: 'Field caption',
    groupTitle: 'Group name',
    startAt: 'Starting at',
    endAt: 'Ending at',
    groupBy: 'Interval by',
    selectGroup: 'Select groups',
    multipleAxes: 'Multiple Axis',
    showLegend: 'Show Legend',
    exit: 'Exit',
    chartTypeSettings: 'Chart Type Settings',
    ChartType: 'Chart Type',
    yes: 'Yes',
    no: 'No',
    numberFormatMenu: 'Number Formatting...',
    conditionalFormattingMenu: 'Conditional Formatting...',
    removeCalculatedField: 'Are you sure you want to delete this calculated field?',
    replaceConfirmBefore: 'A report named ',
    replaceConfirmAfter: ' already exists. Do you want to replace it?',
    invalidJSON: 'Invalid JSON data',
    invalidCSV: 'Invalid CSV data',
    stacked: 'Stacked',
    single: 'Single',
    combined: 'Combined',
    multipleAxisMode: 'Multiple Axis Mode',
    grandTotalPosition: 'Grand totals position',
    top: 'Top',
    bottom: 'Bottom',
    None: 'None',
    rowPage: 'Row pager',
    rowPerPage: 'Rows per page',
    columnPage: 'Column pager',
    columnPerPage: 'Columns per page',
    goToFirstPage: 'Go to first page',
    goToPreviousPage: 'Go to previous page',
    goToNextPage: 'Go to next page',
    goToLastPage: 'Go to last page',
    subTotalPosition: 'Subtotals position',
    auto: 'Auto',
    loading: 'Loading...',
    add: 'Add',
    addCurrentSelection: 'Add current selection to filter'
};

/** Raw-layout action lifecycle names. @hidden */
export const layoutChange: string = 'Layout change';
/** @hidden */
export const layoutChanged: string = 'Layout changed';
/** @hidden */
export const flatFieldsChange: string = 'Flat fields change';
/** @hidden */
export const flatFieldsChanged: string = 'Flat fields changed';
/** @hidden */
export const flatFiltering: string = 'Flat filtering';
/** @hidden */
export const flatFiltered: string = 'Flat filtered';
/** @hidden */
export const flatSorting: string = 'Flat sorting';
/** @hidden */
export const flatSorted: string = 'Flat sorted';
/** @hidden */
export const flatTotalsChange: string = 'Flat totals change';
/** @hidden */
export const flatTotalsChanged: string = 'Flat totals changed';
