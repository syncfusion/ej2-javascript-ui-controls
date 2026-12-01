import { VirtualContentLayout } from '../../common/base/interface';
import { ServerEngineResponse, PivotTemplate, CompiledPivotTemplate, PivotModuleConstructor, ServerFieldMember, ServerRequestMetadata } from '../../common/base/interface';
import { RenderedStyleUtil } from '../../base/rendered-style-util';
import { Property, Browser, Component, ModuleDeclaration, createElement, setStyleAttribute, Fetch, getInstance } from '@syncfusion/ej2-base';
import { EmitType, EventHandler, Complex, ChildProperty, Collection, isNullOrUndefined, remove, initializeTelemetry } from '@syncfusion/ej2-base';
import { Internationalization, L10n, NotifyPropertyChanges, INotifyPropertyChanged, compile, formatUnit } from '@syncfusion/ej2-base';
import { removeClass, addClass, Event, KeyboardEventArgs, setValue, getValue, closest, select, SanitizeHtmlHelper } from '@syncfusion/ej2-base';
import { MouseEventArgs, initializeCSPTemplate  } from '@syncfusion/ej2-base';
import { PivotEngine, IAxisSet, IDataOptions, IDataSet, FieldItemInfo, INumberIndex, IValueSortSettings } from '../../base/engine';
import { IGroupSettings, IFieldListOptions } from '../../base/engine';
import { IDrilledItem, ICustomProperties, ISort, IFilter, IFieldOptions, ICalculatedFields, IDrillOptions } from '../../base/engine';
import { IConditionalFormatSettings, IStringIndex, IField, IFormatSettings } from '../../base/engine';
import { PivotViewModel, GroupingBarSettingsModel, CellEditSettingsModel, DisplayOptionModel, PageSettingsModel, PagerSettingsModel, VirtualScrollSettingsModel, PivotViewWebMcpSettingsModel } from './pivotview-model';
import { HyperlinkSettingsModel, ConditionalSettingsModel } from './pivotview-model';
import { Dialog, Popup, Tooltip, TooltipEventArgs, createSpinner, showSpinner, hideSpinner, getZindexPartial } from '@syncfusion/ej2-popups';
import * as events from '../../common/base/constant';
import { registerWebMcpTools } from '../../common/base/constant';
import * as cls from '../../common/base/css-constant';
import { AxisFields } from '../../common/grouping-bar/axis-field-renderer';
import { LoadEventArgs, EnginePopulatingEventArgs, DrillThroughEventArgs, MultiLevelLabelRenderEventArgs, EditCompletedEventArgs, ExportPageSize, ExcelExportProperties, PdfExportProperties, WebMcpTool, WebMcpToolExecuteEventArgs } from '../../common/base/interface';
import { BeforeServiceInvokeEventArgs, FetchRawDataArgs, UpdateRawDataArgs, PivotActionBeginEventArgs, PivotActionCompleteEventArgs } from '../../common/base/interface';
import { MultiLevelLabelClickEventArgs, PivotActionInfo, AfterServiceInvokeEventArgs, PivotColumn, ChartLabelInfo, PivotActionFailureEventArgs } from '../../common/base/interface';
import { FetchReportArgs, LoadReportArgs, RenameReportArgs, RemoveReportArgs, ToolbarArgs } from '../../common/base/interface';
import { PdfCellRenderArgs, NewReportArgs, ChartSeriesCreatedEventArgs, AggregateEventArgs, SelectionSettings } from '../../common/base/interface';
import { ResizeInfo, ScrollInfo, ColumnRenderEventArgs, PivotCellSelectedEventArgs, SaveReportArgs, ExportCompleteEventArgs, FocusedCellInfo, HtmlExportProperties, ImageExportProperties, PivotViewPrintEventArgs } from '../../common/base/interface';
import { FullScreenState, FullScreenScrollState, FullScreenOverflowState } from '../../common/base/interface';
import { CellClickEventArgs, FieldDroppedEventArgs, HyperCellClickEventArgs, ExcelHeaderQueryCellInfoEventArgs, ExcelQueryCellInfoEventArgs } from '../../common/base/interface';
import { BeforeExportEventArgs, EnginePopulatedEventArgs, BeginDrillThroughEventArgs, DrillArgs, CSVParseResult } from '../../common/base/interface';
import { FieldListRefreshedEventArgs, MemberFilteringEventArgs, FieldDropEventArgs } from '../../common/base/interface';
import { MemberEditorOpenEventArgs, FieldRemoveEventArgs, AggregateMenuOpenEventArgs } from '../../common/base/interface';
import { CalculatedFieldCreateEventArgs, NumberFormattingEventArgs, FieldDragStartEventArgs, HeadersSortEventArgs, DocumentWithAdoptedSheets } from '../../common/base/interface';
import { Render } from '../renderer/render';
import { PivotCommon } from '../../common/base/pivot-common';
import { Common } from '../../common/actions/common';
import { GroupingBar } from '../../common/grouping-bar/grouping-bar';
import { DataSourceSettingsModel, DrillOptionsModel, FieldOptionsModel, FormatSettingsModel } from '../../model/datasourcesettings-model';
import { DataSourceSettings } from '../../model/datasourcesettings';
import { GridSettings } from '../model/gridsettings';
import { GridSettingsModel } from '../model/gridsettings-model';
import { PivotButton } from '../../common/actions/pivot-button';
import { PivotFieldList } from '../../pivotfieldlist/base/field-list';
import { Grid, QueryCellInfoEventArgs, ColumnModel, Reorder, Resize, getObject, Column } from '@syncfusion/ej2-grids';
import { SelectionType, ContextMenuItemModel, SelectionSettingsModel } from '@syncfusion/ej2-grids';
import { CellSelectEventArgs, RowSelectEventArgs, ResizeArgs, getScrollBarWidth } from '@syncfusion/ej2-grids';
import { RowDeselectEventArgs, ContextMenuClickEventArgs } from '@syncfusion/ej2-grids';
import { EditSettingsModel, HeaderCellInfoEventArgs, CellDeselectEventArgs } from '@syncfusion/ej2-grids';
import { ColumnDragEventArgs } from '@syncfusion/ej2-grids';
import { PdfQueryCellInfoEventArgs, PdfHeaderQueryCellInfoEventArgs } from '@syncfusion/ej2-grids';
import { ExcelExport } from '../actions/excel-export';
import { PDFExport } from '../actions/pdf-export';
import { HtmlExport } from '../actions/html-export';
import { CalculatedField } from '../../common/calculatedfield/calculated-field';
import { KeyboardInteraction } from '../actions/keyboard';
import { PivotContextMenu } from '../../common/popups/context-menu';
import { DataManager, ReturnOption, Query } from '@syncfusion/ej2-data';
import { FieldList } from '../../common/actions/field-list';
import { ConditionalFormatting } from '../../common/conditionalformatting/conditional-formatting';
import { VirtualScroll } from '../actions/virtualscroll';
import { DrillThrough } from '../actions/drill-through';
import { Condition, GroupType, Sorting } from '../../base/types';
import { EditMode, ToolbarItems, View, Primary, AggregateTypes, ChartSeriesType, PivotTableContextMenuItem, PagerPosition } from '../../common';
import { PivotUtil } from '../../base/util';
import { getTokenFields } from '../../base/adjacent-difference';
import { Toolbar } from '../../common/popups/toolbar';
import { PivotChart } from '../../pivotchart/index';
import { ChartSettings } from '../model/chartsettings';
import { ChartSettingsModel } from '../model/chartsettings-model';
import { Chart, ITooltipRenderEventArgs, ILoadedEventArgs, IPointEventArgs, AccumulationChart, ILegendClickEventArgs, IPrintEventArgs } from '@syncfusion/ej2-charts';
import { IAnimationCompleteEventArgs, ILegendRenderEventArgs, ITextRenderEventArgs, IPointRenderEventArgs, ISeriesRenderEventArgs } from '@syncfusion/ej2-charts';
import { IMouseEventArgs, IDragCompleteEventArgs, IZoomCompleteEventArgs, IScrollEventArgs } from '@syncfusion/ej2-charts';
import { IResizeEventArgs, IAxisLabelRenderEventArgs, ExportType } from '@syncfusion/ej2-charts';
import { PdfPageOrientation } from '@syncfusion/ej2-pdf-export';
import { ClickEventArgs, BeforeOpenCloseMenuEventArgs, ItemModel, ContextMenu } from '@syncfusion/ej2-navigations';
import { OlapEngine, IOlapCustomProperties, ITupInfo, IDrillInfo, IOlapField } from '../../base/olap/engine';
import { NumberFormatting } from '../../common/popups/formatting-dialog';
import { Grouping } from '../../common/popups/grouping';
import { Pager } from '../actions/pager';
import { ChartExport } from '../../pivotchart/actions/chart-export';
import { Save } from '@syncfusion/ej2-file-utils';
import { Workbook } from '@syncfusion/ej2-excel-export';
import { ExportType as PivotExportType, ImageExportType } from '../../common/base/enum';
import { FocusStrategy } from '@syncfusion/ej2-grids/src/grid/services/focus-strategy';
import { IFocus } from '@syncfusion/ej2-grids/src/grid/base/interface';
import { WebMcpPivotView } from '../actions/webmcp-adapter';
import { FlatLayout } from '../actions/flat-layout';
import { cloneFlat, serializeFlatSettings, restoreFlatSettings } from '../../common/base/flat-util';
import { FlatSettings } from '../model/flatsettings';
import { FlatSettingsModel } from '../model/flatsettings-model';

/**
 * Allows a set of options for customizing the grouping bar UI with a variety of settings such as UI visibility to a specific view port,
 * customizing the pivot button features such as filtering, sorting, changing aggregate types, removing any fields.
 * The options available to customize the grouping bar UI are:
 * * `showFilterIcon`: Allows to show or hide the filter icon that used to be displayed on the pivot button of the grouping bar UI.
 * This filter icon is used to filter the members of a particular field at runtime in the pivot table.
 * * `showSortIcon`: Allows to show or hide the sort icon that used to be displayed in the pivot button of the grouping bar UI.
 * This sort icon is used to order members of a particular fields either in ascending or descending at runtime.
 * * `showRemoveIcon`: Allows to show or hide the remove icon that used to be displayed in the pivot button of the grouping bar UI.
 * This remove icon is used to remove any field during runtime.
 * * `showValueTypeIcon`: Allows to show or hide the value type icon that used to be displayed in the pivot button of the grouping bar UI.
 * This value type icon helps to select the appropriate aggregation type to value fields at runtime.
 * * `displayMode`: Allow options to show the grouping bar UI to specific view port such as either pivot table or pivot chart or both table and chart.
 * For example, to show the grouping bar UI to pivot table on its own, set the property `displayMode` to **Table**.
 * * `allowDragAndDrop`: Allows to restrict the pivot buttons that were used to drag on runtime in the grouping bar UI. This will prevent modifying the current report.
 * Learn more about the [`grouping bar`](../../pivotview/grouping-bar) feature in Pivot Table.
 */
export class GroupingBarSettings extends ChildProperty<GroupingBarSettings> {
    /**
     * Allows to show or hide the filter icon that used to be displayed on the pivot button of the `Grouping Bar` UI.
     * This filter icon is used to filter the members of a particular field at runtime in the pivot table.
     * > By default, the filter icon is enabled in the `Grouping Bar`.
     *
     * @default true
     * Remarks:
     * - Effective only when `showGroupingBar` is `true`.
     * - To disable globally, set {@link GroupingBarSettings.showFilterIcon} to `false`.
     * - To disable for a specific field, set `showFilterIcon: false` in that field within {@link DataSourceSettings} (e.g., `rows`, `columns`).
     *
     * @example
     * const pivotObj = new PivotView({
     *   showGroupingBar: true,
     *   groupingBarSettings: { showFilterIcon: false }
     * });
     * pivotObj.appendTo('#PivotView');
     *
     * @see {@link GroupingBarSettings}
     * @see {@link DataSourceSettings}
     */
    @Property(true)
    public showFilterIcon: boolean;

    /**
     * Allows to show or hide the sort icon that used to be displayed in the pivot button of the `Grouping Bar` UI.
     * This sort icon is used to order members of a particular fields either in ascending or descending at runtime.
     * > By default, the sort icon is enabled in the `Grouping Bar`.
     *
     * @default true
     * Remarks:
     * - Effective only when `showGroupingBar` is `true`.
     * - Default behavior: Enabled for all fields; members are initially arranged in ascending order.
     * - To disable globally, set {@link GroupingBarSettings.showSortIcon} to `false`.
     * - To disable for a specific field, set `showSortIcon: false` in that field within {@link DataSourceSettings} (e.g., `rows`, `columns`).
     *
     * @example
     * const pivotObj = new PivotView({
     *   showGroupingBar: true,
     *   groupingBarSettings: { showSortIcon: false }
     * });
     * pivotObj.appendTo('#PivotView');
     *
     * @see {@link GroupingBarSettings}
     * @see {@link DataSourceSettings}
     */
    @Property(true)
    public showSortIcon: boolean;

    /**
     * Allows to show or hide the remove icon that used to be displayed in the pivot button of the `Grouping Bar` UI. This remove icon is used to remove any field during runtime.
     * > By default, the remove icon is enabled in the `Grouping Bar`.
     *
     * @default true
     * Remarks:
     * - Effective only when `showGroupingBar` is `true`.
     * - To disable globally, set {@link GroupingBarSettings.showRemoveIcon} to `false`.
     * - To disable for a specific field, set `showRemoveIcon: false` in that field within {@link DataSourceSettings} (e.g., `rows`, `columns`).
     *
     * @example
     * const pivot = new PivotView({
     *   showGroupingBar: true,
     *   groupingBarSettings: { showRemoveIcon: false }
     * });
     * pivot.appendTo('#PivotView');
     *
     * @see {@link GroupingBarSettings}
     * @see {@link DataSourceSettings}
     */
    @Property(true)
    public showRemoveIcon: boolean;

    /**
     * Allows to show or hide the value type icon that used to be displayed in the pivot button of the `Grouping Bar` UI.
     * This value type icon helps to select the appropriate aggregation type to value fields at runtime.
     * > By default, the icon to set aggregate types is enabled in the `Grouping Bar`.
     *
     * @default true
     * Remarks:
     * - Effective only when `showGroupingBar` is `true`.
     * - To disable globally, set {@link GroupingBarSettings.showValueTypeIcon} to `false`.
     *
     * @example
     * const pivot = new PivotView({
     *   showGroupingBar: true,
     *   groupingBarSettings: { showValueTypeIcon: false }
     * });
     * pivot.appendTo('#PivotView');
     *
     * @see {@link GroupingBarSettings}
     */
    @Property(true)
    public showValueTypeIcon: boolean;

    /**
     * Allow options to show the `Grouping Bar` UI to specific view port such as either pivot table or pivot chart or both table and chart.
     * For example, to show the `Grouping Bar` UI to pivot table on its own, set the property `displayMode` to **Table**.
     * > By default, the `Grouping Bar` UI will be shown to both pivot table as well as pivot chart.
     *
     * @default Both
     * Remarks:
     * - Effective only when `showGroupingBar` is `true`.
     * - Possible values: `'Table'`, `'Chart'`, `'Both'`.
     *
     * @example
     * const pivotObj = new PivotView({
     *   showGroupingBar: true,
     *   groupingBarSettings: { displayMode: 'Table' }
     * });
     * pivotObj.appendTo('#PivotView');
     *
     * @see {@link GroupingBarSettings}
     */
    @Property('Both')
    public displayMode: View;

    /**
     * Allows to restrict the pivot buttons that were used to drag on runtime in the `Grouping Bar` UI.
     * This will prevent modifying the current report.
     * > By default, all fields are available for drag-and-drop operation in the `Grouping Bar`.
     *
     * @default true
     * Remarks:
     * - Effective only when `showGroupingBar` is `true`.
     *
     * @example
     * const pivot = new PivotView({
     *   showGroupingBar: true,
     *   groupingBarSettings: { allowDragAndDrop: false }
     * });
     * pivot.appendTo('#PivotView');
     *
     * @see {@link GroupingBarSettings}
     */
    @Property(true)
    public allowDragAndDrop: boolean;

    /**
     * Allows to show an additional UI along with the `Grouping Bar` UI, which contains the fields that aren't bound in the current report.
     * It allows modifying the report by re-arranging the pivot buttons through drag-and-drop operation between axes (row, column, value and filter)
     * that are used to update the pivot table during runtime.
     * > This property is applicable only for relational data source.
     *
     * @default false
     * Remarks:
     * - Effective only when `showGroupingBar` is `true`.
     * - Applicable only for relational data sources.
     *
     * @example
     * const pivot = new PivotView({
     *   showGroupingBar: true,
     *   groupingBarSettings: { showFieldsPanel: true }
     * });
     * pivot.appendTo('#PivotView');
     *
     * @see {@link GroupingBarSettings}
     * @see {@link DataSourceSettings}
     */
    @Property(false)
    public showFieldsPanel: boolean;
}

/**
 * Allow options for performing CRUD operations, such as add, edit, delete, and update the raw items of any cell from the pivot table.
 * The raw items can be viewed in a data grid that used to be displayed as a dialog by double-clicking the appropriate value cell in the pivot table.
 * CRUD operations can be performed in this data grid either by double-clicking the cells or using toolbar options.
 * The options available are as follows:
 * * `allowAdding`: Allows to add a new record to the data grid used to update the appropriate cells in the pivot table.
 * * `allowEditing`: Allows to edit the existing record in the data grid that used to update the appropriate cells in the pivot table.
 * * `allowDeleting`: Allows to delete the existing record from the data grid that used to  update the appropriate cells in the pivot table.
 * * `allowCommandColumns`: Allows an additional column appended in the data grid layout holds the command buttons to perform the CRUD operations to edit,
 * delete, and update the raw items to the data grid that used to update the appropriate cells in the pivot table.
 * * `mode`: Allow options for performing CRUD operations with different modes in the data grid that used to update the appropriate cells in the pivot table.
 * The available modes are normal, batch and dialog. **Normal** mode is enabled for CRUD operations in the data grid by default.
 * * `allowEditOnDblClick`: Allows to restrict CRUD operations by double-clicking the appropriate value cell in the pivot table.
 * * `showConfirmDialog`: Allows to show the confirmation dialog to save and discard CRUD operations performed in the data grid that used to update the appropriate cells in the pivot table.
 * * `showDeleteConfirmDialog`: Allows to show the confirmation dialog to delete any records from the data grid.
 *
 * > This feature is applicable only for the relational data source.
 * See the [`editing`](../../pivotview/editing) section in the Pivot Table documentation for implementation details.
 */
export class CellEditSettings extends ChildProperty<CellEditSettings> implements EditSettingsModel {
    /**
     * Allows to add a new record to the data grid used to update the appropriate cells in the pivot table.
     *
     * @default false
     * Remarks:
     * - Effective only when `editing` is enabled and the `editing` UI is available (for example, in the `drill-through` grid).
     * - To enable this icon, set the property `allowAdding` in `editSettings` to `true`.
     *
     * @example
     * const pivot = new PivotView({
     *   editSettings: { allowAdding: true }
     * });
     * pivot.appendTo('#PivotView');
     *
     * @see {@link CellEditSettings}
     */
    @Property(false)
    public allowAdding: boolean;

    /**
     * Allows to edit the existing record in the data grid that used to update the appropriate cells in the pivot table.
     *
     * @default false
     * Remarks:
     * - Effective only when `editing` is enabled and the `editing` UI is available (for example, in the `drill-through` grid).
     * - To enable this icon, set the property `allowEditing` in `editSettings` to `true`.
     *
     * @example
     * const pivot = new PivotView({
     *   editSettings: { allowEditing: true }
     * });
     * pivot.appendTo('#PivotView');
     *
     * @see {@link CellEditSettings}
     */
    @Property(false)
    public allowEditing: boolean;

    /**
     * Allows to delete the existing record from the data grid that used to update the appropriate cells in the pivot table.
     *
     * @default false
     * Remarks:
     * - Effective only when `editing` is enabled and the `editing` UI is available (for example, in the `drill-through` grid).
     * - To enable this icon, set the property `allowDeleting` in `editSettings` to `true`.
     *
     * @example
     * const pivot = new PivotView({
     *   editSettings: { allowDeleting: true }
     * });
     * pivot.appendTo('#PivotView');
     *
     * @see {@link CellEditSettings}
     */
    @Property(false)
    public allowDeleting: boolean;

    /**
     * Allows an additional column appended in the data grid layout holds the command buttons to perform the CRUD operations to edit, delete, and update the raw items to the data grid that used to update the appropriate cells in the pivot table.
     *
     * @default false
     * Remarks:
     * - Effective only when `editing` is enabled and the `editing` UI is available (for example, in the drill-through grid).
     * - To enable this column, set the property `allowCommandColumns` in `editSettings` to `true`.
     *
     * @example
     * const pivot = new PivotView({
     *   editSettings: { allowCommandColumns: true }
     * });
     * pivot.appendTo('#PivotView');
     *
     * @see {@link CellEditSettings}
     */
    @Property(false)
    public allowCommandColumns: boolean;

    /**
     * Allows direct `editing` of a value cell without opening the edit dialog. NOTE: It is applicable only if the value cell is made by a single raw data. Otherwise editing dialog will be shown.
     * > The `allowInlineEditing` property supports all modes of editing.
     *
     * @default false
     * Remarks:
     * - Effective only when `editing` is enabled and the `editing` UI is available (for example, in the `drill-through` grid).
     *
     * @example
     * const pivot = new PivotView({
     *   editSettings: { allowInlineEditing: true }
     * });
     * pivot.appendTo('#PivotView');
     *
     * @see {@link CellEditSettings}
     */
    @Property(false)
    public allowInlineEditing: boolean;

    /**
     * Allow options for performing CRUD operations with different modes in the data grid that used to update the appropriate cells in the pivot table.
     * The available modes are as follows:
     * * `Normal`: Allows the currently selected row alone will be completely changed to edit state. It is possible to change the cell values and save it to the data source by clicking “Update” toolbar button.
     * * `Dialog`: Allows the currently selected row data will be shown in an exclusive dialog. It is possible to change the cell values and save it to the data source by clicking “Save” button in the dialog.
     * * `Batch`: Allows to perform double-click on any data specific cell in the data grid, the state of that selected cell will be changed to edit state.
     *   It is possible to perform bulk changes like add, edit and delete data of the cells and finally save to the data source by clicking “Update” toolbar button.
     *
     * @default Normal
     * Remarks:
     * - `Normal` mode is enabled for CRUD operations in the data grid by default.
     * - Effective only when `editing` is enabled and the `editing` UI is available (for example, the `drill-through` grid).
     *
     * @example
     * const pivot = new PivotView({
     *   editSettings: { mode: 'Batch' }
     * });
     * pivot.appendTo('#PivotView');
     *
     * @see {@link CellEditSettings}
     */
    @Property('Normal')
    public mode: EditMode;

    /**
     * Allows to restrict CRUD operations by double-clicking the appropriate value cell in the pivot table.
     *
     * @default true
     * Remarks:
     * - Effective only when `allowEditing` is `true` in {@link CellEditSettings}.
     * - Primarily used in `Batch` edit mode for direct cell access.
     * - To disable, set to `false` in {@link PivotView.editSettings}.
     *
     * @example
     * const pivotObj = new PivotView({
     *   editSettings: { allowEditing: true, mode: 'Batch', allowEditOnDblClick: false }
     * });
     * pivotObj.appendTo('#PivotView');
     *
     * @see {@link CellEditSettings}
     * @see {@link CellEditSettings.allowEditing}
     */
    @Property(true)
    public allowEditOnDblClick: boolean;

    /**
     * Allows to show the confirmation dialog to save and discard CRUD operations performed in the data grid that used to update the appropriate cells in the pivot table.
     * > To use this option, it requires {@link CellEditSettings.mode} is `Batch`, meaning, the `showConfirmDialog` option is only applicable for `Batch` edit mode.
     *
     * @default true
     * Remarks:
     * - Effective only when `editing` is enabled via {@link PivotView.editSettings}.
     *
     * @example
     * const pivot = new PivotView({
     *   editSettings: { allowEditing: true, mode: 'Batch', showConfirmDialog: true }
     * });
     * pivot.appendTo('#PivotView');
     *
     * @see {@link CellEditSettings}
     * @see {@link CellEditSettings.mode}
     */
    @Property(true)
    public showConfirmDialog: boolean;

    /**
     * Allows to show the confirmation dialog to delete any records from the data grid.
     * > The `showDeleteConfirmDialog` property supports all modes of editing.
     *
     * @default false
     * Remarks:
     * - Effective only when editing is enabled via {@link PivotView.editSettings}.
     * - Supported in all edit modes: `Normal`, `Dialog`, and `Batch`.
     *
     * @example
     * const pivot = new PivotView({
     *   editSettings: { allowEditing: true, showDeleteConfirmDialog: true }
     * });
     * pivot.appendTo('#PivotView');
     *
     * @see {@link CellEditSettings}
     * @see {@link CellEditSettings.mode}
     */
    @Property(false)
    public showDeleteConfirmDialog: boolean;
}

/**
 * Allow options for setting the visibility of hyperlink based on specific condition. The options available here are as follows:
 * * `measure`: Allows you to specify the value field caption to get visibility of hyperlink option for specific measure.
 * * `condition`: Allows you to choose the operator type such as equals, greater than, less than, etc.
 * * `value1`: Allows you to set the start value.
 * * `value2`: Allows you to set the end value. This option will be used by default when the operator **Between** and **NotBetween** is chosen to apply.
 * Explore the [`ConditionalSettings`](../../pivotview/hyper-link#condition-based-hyperlink) guide for advanced usage in Pivot Table.
 */
export class ConditionalSettings extends ChildProperty<ConditionalSettings> {

    /**
     * Allows to specify the value field caption to get visibility of hyperlink option for specific measure.
     *
     * Remarks:
     * - Effective only within `hyperlinkSettings.conditionalSettings`.
     * - Must exactly match the `caption` of a value item in {@link DataSourceSettings.values}.
     *
     * @example
     * const pivot = new PivotView({
     *   hyperlinkSettings: {
     *     conditionalSettings: [
     *       { measure: 'Sales Amount'},
     *     ]
     *   },
     *   dataSourceSettings: {
     *     values: [{ name: 'Amount', caption: 'Sales Amount' }]
     *   }
     * });
     * pivot.appendTo('#PivotTable');
     *
     * @see {@link HyperlinkSettings.conditionalSettings}
     * @see {@link DataSourceSettings.values}
     */
    @Property()
    public measure: string;

    /**
     * Allows to specify the row or column header to get visibility of hyperlink option for specific row or column header.
     *
     * Remarks:
     * - Effective only within `hyperlinkSettings.conditionalSettings`.
     * - Must exactly match the displayed header `caption` (for example, a member such as `Country`).
     *
     * @example
     * const pivot = new PivotView({
     *   hyperlinkSettings: {
     *     conditionalSettings: [
     *       { label: 'Country' }
     *     ]
     *   }
     * });
     * pivot.appendTo('#PivotTable');
     *
     * @see {@link HyperlinkSettings.conditionalSettings}
     * @see {@link DataSourceSettings.rows}
     * @see {@link DataSourceSettings.columns}
     */
    @Property()
    public label: string;

    /**
     * Allows to choose the operator type such as `Equals`, `GreaterThan`, `LessThan`, etc. The available operators are as follows:
     * * `LessThan`: Allows to get the cells that have a value that is less than the start value.
     * * `GreaterThan`: Allows to get the cells that have a value that is greater than the start value.
     * * `LessThanOrEqualTo`: Allows to get the cells that have a value that is lesser than or equal to the start value.
     * * `GreaterThanOrEqualTo`: Allows to get the cells that have a value that is greater than or equal to the start value.
     * * `Equals`:  Allows to get the cells that have a value that matches with the start value.
     * * `NotEquals`: Allows to get the cells that have a value that does not match with the start value.
     * * `Between`: Allows to get the cells that have a value that between the start and end value.
     * * NotBetween: Allows to get the cells that have a value that is not between the start and end value.
     *
     * @default NotEquals
     * Remarks:
     * - When `conditions` is `Between` or `NotBetween`, both `value1` (start) and `value2` (end) must be specified.
     *
     * @example
     * const pivot = new PivotView({
     *   hyperlinkSettings: {
     *     conditionalSettings: [{ measure: 'Sold', conditions: 'Between', value1: 150, value2: 200 }]
     *   }
     * });
     * pivot.appendTo('#PivotTable');
     *
     * @see {@link Condition}
     */
    @Property('NotEquals')
    public conditions: Condition;

    /**
     * Allows to set the start value to get visibility of hyperlink option based on the condition applied.
     * For example, if the start value is 500 and the condition Equals is used, the hyperlink should be enabled to the cells that hold the value of 500 alone.
     *
     * Remarks:
     * - For `Condition.Between` and `Condition.NotBetween`, this is the lower bound of the range.
     *
     * @example
     * const pivot = new PivotView({
     *   hyperlinkSettings: {
     *     conditionalSettings: [{ measure: 'Sold', conditions: 'Equals', value1: 500 }]
     *   }
     * });
     * pivot.appendTo('#PivotTable');
     */
    @Property()
    public value1: number;

    /**
     * Allows you to set the end value to get visibility of hyperlink option based on the condition applied.
     * For example, if the start value is 500, the end value is 1500 and the condition `Between` is used, the hyperlink should be enabled to the cells that holds the value between 500 to 1500.
     * > This option will be used by default when the operator **Between** and **NotBetween** is chosen to apply.
     * End value used by the comparison defined in {@link conditions}.
     *
     * Remarks:
     * - Used when `conditions` is `Condition.Between` or `Condition.NotBetween`; acts as the upper bound.
     * - Must be specified together with {@link value1} for range-based operators.
     *
     * @example
     * const pivot = new PivotView({
     *   hyperlinkSettings: {
     *     conditionalSettings: [{ measure: 'Sold', conditions: 'Between', value1: 500, value2: 1500 }]
     *   }
     * });
     * pivot.appendTo('#PivotTable');
     *
     */
    @Property()
    public value2: number;
}

/**
 * Allow a set of options to display a hyperlink to link data for individual cells that are shown in the pivot table.
 * These options allow to enable a separate hyperlink for row headers, column headers, value cells, and summary cells in the `hyperlinkSettings` class.
 * The options available are:
 * * `showHyperlink`: Allows to set the visibility of hyperlink in all cells.
 * * `showRowHeaderHyperlink`: Allows to set the visibility of hyperlink in row headers.
 * * `showColumnHeaderHyperlink`: Allows to set the visibility of hyperlink in column headers.
 * * `showValueCellHyperlink`: Allows to set the visibility of hyperlink in value cells.
 * * `showSummaryCellHyperlink`: Allows to set the visibility of hyperlink in summary cells.
 * * `headerText`: Allows to set the visibility of hyperlink based on header text.
 * * `conditionalSettings`: Allows to set the visibility of hyperlink based on specific condition.
 * * `cssClass`: Allows to add CSS class name to the hyperlink options.
 *
 * > By default, the hyperlink options are disabled for all cells in the pivot table.
 * Refer to the [`hyper link`](../../pivotview/hyper-link) documentation for complete configuration steps.
 */
export class HyperlinkSettings extends ChildProperty<HyperlinkSettings> {
    /**
     * Allows to set the visibility of hyperlink in all cells that are currently shown in the pivot table.
     *
     * Remarks:
     * - Applies to the current view only. To target specific fields or values, use `hyperlinkSettings.conditionalSettings`.
     *
     * @example
     * const pivot = new PivotView({
     *   hyperlinkSettings: { showHyperlink: true }
     * });
     * pivot.appendTo('#PivotTable');
     *
     * @default false
     * @see {@link HyperlinkSettings.conditionalSettings}
     */
    @Property(false)
    public showHyperlink: boolean;

    /**
     * Allows to set the visibility of hyperlink in row headers that are currently shown in the pivot table.
     *
     * Remarks:
     * - Applies to the current view only.
     * - To enable hyperlinks globally for all visible cells, use `hyperlinkSettings.showHyperlink`.
     * - To target specific fields or values, use `hyperlinkSettings.conditionalSettings`.
     *
     * @example
     * const pivot = new PivotView({
     *   hyperlinkSettings: { showRowHeaderHyperlink: true }
     * });
     * pivot.appendTo('#PivotTable');
     *
     * @default false
     * @see {@link HyperlinkSettings.showHyperlink}
     * @see {@link HyperlinkSettings.conditionalSettings}
     */
    @Property(false)
    public showRowHeaderHyperlink: boolean;

    /**
     * Allows to set the visibility of hyperlink in column headers that are currently shown in the pivot table.
     *
     * Remarks:
     * - Applies to the current view only.
     * - To enable hyperlinks globally for all visible cells, use `hyperlinkSettings.showHyperlink`.
     * - To target specific fields or values, use `hyperlinkSettings.conditionalSettings`.
     *
     * @example
     * const pivot = new PivotView({
     *   hyperlinkSettings: { showColumnHeaderHyperlink: true }
     * });
     * pivot.appendTo('#PivotTable');
     *
     * @default false
     * @see {@link HyperlinkSettings.showHyperlink}
     * @see {@link HyperlinkSettings.conditionalSettings}
     */
    @Property(false)
    public showColumnHeaderHyperlink: boolean;

    /**
     * Allows to set the visibility of hyperlink in value cells that are currently shown in the pivot table.
     *
     * Remarks:
     * - Applies to the current view only.
     * - To enable hyperlinks globally for all visible cells, use `hyperlinkSettings.showHyperlink`.
     * - To target specific fields or values, use `hyperlinkSettings.conditionalSettings`.
     *
     * @example
     * const pivot = new PivotView({
     *   hyperlinkSettings: { showValueCellHyperlink: true }
     * });
     * pivot.appendTo('#PivotTable');
     *
     * @default false
     * @see {@link HyperlinkSettings.showHyperlink}
     * @see {@link HyperlinkSettings.conditionalSettings}
     */
    @Property(false)
    public showValueCellHyperlink: boolean;

    /**
     * Allows to set the visibility of hyperlink in summary cells that are currently shown in the pivot table.
     *
     * Remarks:
     * - Applies to the current view only.
     * - To enable hyperlinks globally for all visible cells, use `hyperlinkSettings.showHyperlink`.
     * - To target specific fields or values, use `hyperlinkSettings.conditionalSettings`.
     *
     * @example
     * const pivot = new PivotView({
     *   hyperlinkSettings: { showSummaryCellHyperlink: true }
     * });
     * pivot.appendTo('#PivotTable');
     *
     * @default false
     * @see {@link HyperlinkSettings.showHyperlink}
     * @see {@link HyperlinkSettings.conditionalSettings}
     */
    @Property(false)
    public showSummaryCellHyperlink: boolean;

    /**
     * Allow options for setting the visibility of hyperlink based on specific condition. The options available here are as follows:
     * * `measure`: Allows to specify the value field caption to get visibility of hyperlink option for specific measure.
     * * `condition`: Allows to choose the operator type such as equals, greater than, less than, etc.
     * * `value1`: Allows to set the start value.
     * * `value2`: Allows to set the end value. This option will be used by default when the operator **Between** and **NotBetween** is chosen to apply.
     *
     * Remarks:
     * - When `conditions` is `Between` or `NotBetween`, both `value1` and `value2` must be provided.
     *
     * @example
     * const pivot = new PivotView({
     *   hyperlinkSettings: {
     *     conditionalSettings: [
     *       { measure: 'Sold', conditions: 'Between', value1: 150, value2: 200 }
     *     ]
     *   }
     * });
     * pivot.appendTo('#PivotTable');
     *
     * @default []
     */
    @Collection<ConditionalSettingsModel[]>([], ConditionalSettings)
    public conditionalSettings: ConditionalSettingsModel[];

    /**
     * Header caption (row or column) used to set the visibility of hyperlink in the cells based on specific row or column header.
     *
     * Remarks:
     * - Must exactly match the displayed header caption. For hierarchical captions, use a dot-separated path (for example, "FY 2015.Q1.Units Sold").
     *
     * @example
     * const pivot = new PivotView({
     *   hyperlinkSettings: {
     *     headerText: 'FY 2015.Q1.Units Sold',
     *   }
     * });
     * pivot.appendTo('#PivotTable');
     *
     */
    @Property()
    public headerText: string;

    /**
     * Allows to add the CSS class name to the hyperlink options. Use this class name to apply styles to a hyperlink easily.
     *
     * @example
     * const pivot = new PivotView({
     *   hyperlinkSettings: { showHyperlink: true, cssClass: 'e-custom-class' }
     * });
     * pivot.appendTo('#PivotTable');
     *
     * @default ''
     */
    @Property('')
    public cssClass: string;
}

/**
 * Allows you to configure page information such as page size and current page details for each axis in order to display the pivot table with a specific page when paging is enabled.
 * For additional guidance, check the [`paging`](../../pivotview/paging) in Pivot Table documentation.
 */
export class PageSettings extends ChildProperty<PageSettings> {
    /**
     * Allows to set the total number of records to be displayed on each page of the pivot table’s column axis.
     *
     * Remarks:
     * - Affects the column pager. Increase to show more columns per page.
     *
     * @example
     * let pivotObj: PivotView = new PivotView({
     *   pageSettings: { columnPageSize: 8 }
     * });
     * pivotObj.appendTo('#PivotTable');
     *
     * @default 5
     * @see {@link PageSettings}
     */
    @Property(5)
    public columnPageSize: number;
    /**
     * Allows to set the total number of records to be displayed on each page of the pivot table’s row axis.
     *
     * Remarks:
     * - Affects the row pager. Increase to show more rows per page.
     *
     * @example
     * let pivotObj: PivotView = new PivotView({
     *   pageSettings: { rowPageSize: 20 }
     * });
     * pivotObj.appendTo('#PivotTable');
     *
     * @default 5
     * @see {@link PageSettings}
     */
    @Property(5)
    public rowPageSize: number;
    /**
     * Allows to set the current column page number to be displayed in the pivot table.
     *
     * Remarks:
     * - Set to navigate between column pages.
     *
     * @example
     * let pivotObj: PivotView = new PivotView({
     *   pageSettings: { currentColumnPage: 2 }
     * });
     * pivotObj.appendTo('#PivotTable');
     *
     * @default 1
     * @see {@link PageSettings}
     */
    @Property(1)
    public currentColumnPage: number;
    /**
     * Allows to set the current row page number to be displayed in the pivot table.
     *
     * Remarks:
     * - Set to navigate between row pages.
     *
     * @example
     * let pivotObj: PivotView = new PivotView({
     *   pageSettings: { currentRowPage: 3 }
     * });
     * pivotObj.appendTo('#PivotTable');
     *
     * @default 1
     * @see {@link PageSettings}
     */
    @Property(1)
    public currentRowPage: number;
}

/**
 * Allows a set of options for customizing the `Paging` UI with a variety of settings such as UI position, template and visibility to a specific axis info such as page size, paging data.
 * > To use this option, it requires the property `enablePaging` to be `true`.
 * For additional guidance, check the [`paging`](../../pivotview/paging) in Pivot Table documentation.
 */
export class PagerSettings extends ChildProperty<PagerSettings> {
    /**
     * Allows to display the `Pager` UI either at top or bottom of the `Pivot Table` UI.
     *
     * Remarks:
     * - Controls where the pager renders relative to the Pivot Table.
     * - Typical values: 'Top' or 'Bottom'.
     *
     * @example
     * let pivotObj: PivotView = new PivotView({
     *   pagerSettings: { position: 'Top' }
     * });
     * pivotObj.appendTo('#PivotTable');
     *
     * @default Bottom
     * @see {@link PagerSettings}
     */
    @Property('Bottom')
    public position: PagerPosition;
    /**
     * When the property is set to “true”, it allows to display the row and column paging options as vice versa.
     * > In `Pager` UI, paging options for column axis will be shown at left-side and for row will be shown at right-side.
     *
     * Remarks:
     * - When `true`, column paging appears on the left and row paging on the right (swapped layout).
     * - When `false`, uses the default layout.
     *
     * @example
     * let pivotObj: PivotView = new PivotView({
     *   pagerSettings: { isInversed: true }
     * });
     * pivotObj.appendTo('#PivotTable');
     *
     * @default false
     * @see {@link PagerSettings}
     */
    @Property(false)
    public isInversed: boolean;
    /**
     * Allows to show or hide row paging options in the `Pager` UI.
     *
     * @example
     * let pivotObj: PivotView = new PivotView({
     *   pagerSettings: { showRowPager: false, showColumnPager: true }
     * });
     * pivotObj.appendTo('#PivotTable');
     *
     * @default true
     * @see {@link PagerSettings}
     */
    @Property(true)
    public showRowPager: boolean;
    /**
     * Allows to show or hide column paging options in the `Pager` UI.
     *
     * @example
     * let pivotObj: PivotView = new PivotView({
     *   pagerSettings: { showRowPager: true, showColumnPager: false }
     * });
     * pivotObj.appendTo('#PivotTable');
     *
     * @default true
     * @see {@link PagerSettings}
     */
    @Property(true)
    public showColumnPager: boolean;
    /**
     * Allows to show row page size information in the `Pager` UI.
     *
     * Remarks:
     * - When enabled, allows viewing or changing how many rows are shown per page.
     *
     * @example
     * let pivotObj: PivotView = new PivotView({
     *   pagerSettings: {
     *     showRowPageSize: true,
     *   }
     * });
     * pivotObj.appendTo('#PivotTable');
     *
     * @default true
     * @see {@link PagerSettings}
     */
    @Property(true)
    public showRowPageSize: boolean;
    /**
     * Allows to show column page size information in the `Pager` UI.
     *
     * Remarks:
     * - When enabled, allows viewing or changing how many columns are shown per page.
     *
     * @example
     * let pivotObj: PivotView = new PivotView({
     *   pagerSettings: {
     *     showColumnPageSize: true,
     *   }
     * });
     * pivotObj.appendTo('#PivotTable');
     *
     * @default true
     * @see {@link PagerSettings}
     */
    @Property(true)
    public showColumnPageSize: boolean;
    /**
     * Allows to choose from a variety of page sizes in the `Paging` UI that can be used to display the pivot table's rows.
     *
     * Remarks:
     * - When enabled, allows viewing or changing how many rows are shown per page.
     *
     * @example
     * let pivotObj: PivotView = new PivotView({
     *   pagerSettings: {
     *     rowPageSizes: [10, 25, 50, 100]
     *   }
     * });
     * pivotObj.appendTo('#PivotTable');
     *
     * @default [10, 50, 100, 200]
     * @see {@link PagerSettings}
     */
    @Property([10, 50, 100, 200])
    public rowPageSizes: number[];
    /**
     * Allows to choose from a variety of page sizes in the `Paging` UI that can be used to display the pivot table's columns.
     *
     * Remarks:
     * - One of these values can be selected to control how many columns are shown per page.
     *
     * @example
     * let pivotObj: PivotView = new PivotView({
     *   pagerSettings: {
     *     columnPageSizes: [5, 10, 20, 50]
     *   }
     * });
     * pivotObj.appendTo('#PivotTable');
     *
     * @default [5, 10, 20, 50, 100]
     * @see {@link PagerSettings}
     */
    @Property([5, 10, 20, 50, 100])
    public columnPageSizes: number[];
    /**
     * Allows the `Paging` UI to be displayed with the absolute minimum of information by hiding all paging data except for the navigation options.
     *
     * Remarks:
     * - When `true`, the pager shows only the essential navigation UI (previous/next, etc.).
     *
     * @example
     * let pivotObj: PivotView = new PivotView({
     *   pagerSettings: { enableCompactView: true }
     * });
     * pivotObj.appendTo('#PivotTable');
     *
     * @default false
     * @see {@link PagerSettings}
     */
    @Property(false)
    public enableCompactView: boolean;
    /**
     * Allows the `Pager` UI to be customized by using an HTML string or the element's ID to display custom elements instead of the standard ones.
     *
     * Remarks:
     * - Use this to fully customize the pager (for example, add custom labels or layout).
     * - When a string is provided, it can be raw HTML or an element selector/ID.
     *
     * @example
     * <div id="pagerTpl"><span class="my-pager">Custom pager</span></div>
     * let pivotObj: PivotView = new PivotView({
     *   pagerSettings: {
     *     template: '#pagerTpl'
     *   }
     * });
     * pivotObj.appendTo('#PivotTable');
     *
     * @default null
     * @aspType string
     * @see {@link PagerSettings}
     */
    @Property()
    public template: string | PivotTemplate;
}

/**
 * Allow options to configure the view port as either pivot table or pivot chart or both table and chart. The options available are:
 * * `view`: Allows you to choose the view port as either pivot table or pivot chart or both table and chart.
 * * `primary`: Allows you to set the primary view to be either pivot table or pivot chart. To use this option, it requires the property `view` to be **Both**.
 */
export class DisplayOption extends ChildProperty<DisplayOption> {
    /**
     * Allows you to choose the view port as either table or chart or both table and chart. The available options are:
     * * `Table`: Allows you to render the component as tabular form.
     * * `Chart`: Allows you to render the component as graphical format.
     * * `Both`: Allows you to render the component as both table and chart.
     * > By default, **Table** is used as a default view in the component.
     *
     * @example
     * let pivotObj: PivotView = new PivotView({
     *   displayOption: { view: 'Chart' },
     * });
     * pivotObj.appendTo('#PivotTable');
     *
     * @default Table
     * @see {@link DisplayOption}
     */
    @Property('Table')
    public view: View;
    /**
     * Allows you to set the primary view to be either table or chart.The available options are:
     * * `Table`: Allows you to display the pivot table as primary view.
     * * `Chart`: Allows you to display the pivot chart as primary view.
     * > To use this option, it requires the property `view` to be **Both**.default).
     *
     * @example
     * let pivotObj: PivotView = new PivotView({
     *   displayOption: { view: 'Both', primary: 'Chart' },
     * });
     * pivotObj.appendTo('#PivotTable');
     *
     * @default Table
     * @see {@link DisplayOption}
     */
    @Property('Table')
    public primary: Primary;
}

/**
 * Represents the WebMCP settings for tool registration and execution.
 */
export class PivotViewWebMcpSettings extends ChildProperty<PivotViewWebMcpSettings> {
    /**
     * Specifies the prefix name for WebMCP tool registration.
     *
     * @default null
     */
    @Property(null)
    public name: string;

    /**
     * Specifies the list of tool names or WebMcpTool objects to register.
     *
     * @default null
     */
    @Property(null)
    public tools: string[] | WebMcpTool[];

    /**
     * Specifies the list of origins to expose the tools to.
     *
     * @default null
     */
    @Property(null)
    public exposedTo: string[];
}

/**
 * Represents a class that allows defining values for options relating to the virtual scrolling experience in the pivot table.
 * - Effective only when `enableVirtualization` is `true` on the {@link PivotView}.
 * - `Virtual scrolling` renders a subset of rows/columns based on the current viewport to improve performance with large datasets.
 * - For detailed guidance and performance notes, refer to the official documentation for [`pivotview/virtual scrolling`](../../pivotview/virtual-scrolling).
 *
 * @see {@link PivotView.virtualScrollSettings}.
 */
export class VirtualScrollSettings extends ChildProperty<VirtualScrollSettings> {
    /**
     * Allows to show only the current view page while performing virtual scrolling,
     * or also show the previous and next page in the pivot table. By rendering only the rows and columns relevant to the current view port for display
     * in the pivot table, it improves the pivot table's performance.
     *
     * Remarks:
     * - `false` (default): Renders the current viewport plus the previous and next pages to provide smoother scrolling.
     * - `true`: Renders only the rows and columns in the current viewport, reducing CPU and memory usage.
     * - Improves performance for large datasets during initial render and UI actions (`drill up/down`, `sorting`, `filtering`).
     *
     * @example
     * const pivot = new PivotView({
     *   enableVirtualization: true,
     *   virtualScrollSettings: {
     *     allowSinglePage: true
     *   }
     * });
     * pivot.appendTo('#PivotTable');
     *
     * @default false
     * @see {@link PivotView.virtualScrollSettings}.
     */
    @Property(false)
    public allowSinglePage: boolean;
}

/**
 * Represents the PivotView component.
 * ```html
 * <div id="PivotView"></div>
 * <script>
 *  var pivotviewObj = new PivotView({ enableGroupingBar: true });
 *  pivotviewObj.appendTo("#pivotview");
 * </script>
 * ```
 */
@NotifyPropertyChanges
export class PivotView extends Component<HTMLElement> implements INotifyPropertyChanged {

    /** @hidden */
    public globalize: Internationalization;
    /** @hidden */
    public localeObj: L10n;
    /** @hidden */
    public dataType: string;
    /** @hidden */
    public tooltip: Tooltip;
    /** @hidden */
    public grid: Grid;
    /** @hidden */
    public chart: Chart | AccumulationChart;
    /** @hidden */
    public currentView: Primary;
    /** @hidden */
    public isChartLoaded: boolean;
    /** @hidden */
    public isDragging: boolean;
    /** @hidden */
    public isAdaptive: boolean;
    /** @hidden */
    public isTouchMode: boolean;
    /** @hidden */
    public fieldListSpinnerElement: HTMLElement;
    /** @hidden */
    public isRowCellHyperlink: boolean;
    /** @hidden */
    public isColumnCellHyperlink: boolean;
    /** @hidden */
    public isValueCellHyperlink: boolean;
    /** @hidden */
    public isSummaryCellHyperlink: boolean;
    /** @hidden */
    public clonedDataSet: IDataSet[] | string[][];
    /** @hidden */
    public clonedReport: DataSourceSettingsModel;
    /** @hidden */
    public verticalScrollScale: number = 1;
    /** @hidden */
    public resizedValue: number;
    /** @hidden */
    public horizontalScrollScale: number = 1;
    /** @hidden */
    public scrollerBrowserLimit: number = 8000000;
    /** @hidden */
    public minWidth: number;
    /** @hidden */
    public lastSortInfo: ISort = {};
    /** @hidden */
    public lastFilterInfo: IFilter = {};
    /** @hidden */
    public lastAggregationInfo: IFieldOptions = {};
    /** @hidden */
    public lastCalcFieldInfo: ICalculatedFields = {};
    /** @hidden */
    public lastCellClicked: Element;
    /** @hidden */
    public focusedCellInfo: FocusedCellInfo = null;
    /** @hidden */
    public isScrolling: boolean = false;
    /** @hidden */
    public lastColumn: object;
    /** @hidden */
    public minHeight: number;
    /** @hidden */
    public allowEngineExport: boolean = false;
    /** @hidden */
    public exportSpecifiedPages: ExportPageSize;
    /** @hidden */
    public isTabular: boolean;

    //Module Declarations
    public pivotView: PivotView;
    /** @hidden */
    public renderModule: Render;
    /** @hidden */
    public engineModule: PivotEngine;
    /** @hidden */
    public olapEngineModule: OlapEngine;
    /** @hidden */
    public pivotCommon: PivotCommon;
    /** @hidden */
    public axisFieldModule: AxisFields;
    /** @hidden */
    public groupingBarModule: GroupingBar;
    /** @hidden */
    public pivotButtonModule: PivotButton;
    /** @hidden */
    public commonModule: Common;
    /** @hidden */
    public pivotFieldListModule: PivotFieldList;
    /** @hidden */
    public fieldListModule: FieldList;
    /** @hidden */
    public excelExportModule: ExcelExport;
    /** @hidden */
    public pdfExportModule: PDFExport;
    /** @hidden */
    public virtualscrollModule: VirtualScroll;
    /** @hidden */
    public drillThroughModule: DrillThrough;
    /** @hidden */
    public calculatedFieldModule: CalculatedField;
    /** @hidden */
    public conditionalFormattingModule: ConditionalFormatting;
    /** @hidden */
    public keyboardModule: KeyboardInteraction;
    /** @hidden */
    public contextMenuModule: PivotContextMenu;
    /** @hidden */
    public toolbarModule: Toolbar;
    /** @hidden */
    public pagerModule: Pager;
    /** @hidden */
    public webMcpAdapterModule: WebMcpPivotView;
    /** @hidden */
    public pivotChartModule: PivotChart;
    /** @hidden */
    public numberFormattingModule: NumberFormatting;
    /** @hidden */
    public groupingModule: Grouping;
    /** @hidden */
    public exportType: string;
    /** @hidden */
    public notEmpty: boolean;
    /** @hidden */
    public currentAction: string;
    /** @hidden */
    public scrollDirection: string;
    /** @hidden */
    public isInitial: boolean = true;
    /** @hidden */
    public chartExportModule: ChartExport;

    /** @hidden */
    public isFullScreen: boolean = false;
    private fullScreenState: FullScreenState;
    private fullScreenExitScroll: FullScreenScrollState[];
    private fullScreenPendingScroll: FullScreenScrollState[];
    private fullScreenStatus: HTMLElement;
    private fullScreenKeyHandler: (event: KeyboardEvent) => void;
    private nativeFullScreenHandler: () => void;
    private isNativeFullScreen: boolean = false;
    private static fullScreenOverflow: Map<HTMLElement, FullScreenOverflowState> = new Map<HTMLElement, FullScreenOverflowState>();
    private defaultLocale: object;
    private timeOutObj: ReturnType<typeof setTimeout>;
    private onWindowResizeHandler: (e: UIEvent) => void;
    private savedDataSourceSettings: DataSourceSettingsModel;
    /** @hidden */
    public isEmptyGrid: boolean;
    private shiftLockedPos: string[] = [];
    private savedSelectedCellsPos: { rowIndex: string; colIndex: string }[] = [];
    private cellSelectionPos: { rowIndex: string; colIndex: string }[] = [];
    private isPopupClicked: boolean = false;
    private isMouseDown: boolean = false;
    private isMouseUp: boolean = false;
    private lastSelectedElement: HTMLElement;
    private fieldsType: IStringIndex = {};
    private remoteData: string[][] | IDataSet[] = [];
    private defaultItems: { [key: string]: ContextMenuItemModel } = {};
    private isCellBoxMultiSelection: boolean = false;
    private virtualTableDiv: HTMLElement;
    private virtualScrollDiv: HTMLElement;
    private isBlobData: boolean = false;
    /** @hidden */
    public gridCellCollection: { [key: string]: HTMLElement } = {};
    /** @hidden */
    public rowRangeSelection: { enable: boolean; startIndex: number; endIndex: number } = { enable: false, startIndex: 0, endIndex: 0 };
    /** @hidden */
    public isStaticRefresh: boolean = false;
    /** @hidden */
    public isStaticFieldList: boolean = false;
    /** @hidden */
    public virtualDiv: HTMLElement;
    /** @hidden */
    public virtualHeaderDiv: HTMLElement;
    /** @hidden */
    public resizeInfo: ResizeInfo = {};
    /** @hidden */
    public scrollPosObject: ScrollInfo =
    {
        vertical: 0, horizontal: 0, verticalSection: 0,
        horizontalSection: 0, top: 0, left: 0, scrollDirection: { direction: '', position: 0 }
    };
    /** @hidden */
    public pivotColumns: PivotColumn[] = [];
    /** @hidden */
    public firstColWidth: number | string;
    /** @hidden */
    public totColWidth: number = 0;
    /** @hidden */
    public posCount: number = 0;
    /** @hidden */
    public isModified: boolean = false;
    /** @hidden */
    private isInitialRendering: boolean = false;
    private lastDateAggregateError: string;
    /** @hidden */
    public drillThroughElement: Element;
    /** @hidden */
    public drillThroughValue: IAxisSet;
    /** @hidden */
    public lastGridSettings: GridSettingsModel;
    /** @hidden */
    public mouseEventArgs: MouseEventArgs;
    /** @hidden */
    public filterTargetID: HTMLElement;
    protected needsID: boolean = true;
    private cellTemplateFn: CompiledPivotTemplate;
    private tooltipTemplateFn: CompiledPivotTemplate;
    private pivotRefresh: () => void = Component.prototype.refresh;
    private selectedRowIndex: number;
    private formatStyleSheets: Map<number, CSSStyleSheet> = new Map();
    private request: XMLHttpRequest = typeof window !== 'undefined' ? new XMLHttpRequest() : null;
    /** @hidden */
    public guid: string;
    /** @hidden */
    public isServerWaitingPopup: boolean = false;
    /** @hidden */
    public actionObj: PivotActionCompleteEventArgs = {};
    /** @hidden */
    public defaultFieldListOrder: Sorting = 'None';
    /** @hidden */
    public pivotDeferLayoutUpdate: boolean;
    /** @hidden */
    public isWindowResized: boolean;
    /** @hidden */
    public isModalDialog: boolean = false;
    /** @hidden */
    public dataManager: DataManager;

    //Property Declarations

    /**
     * Allows values with a specific country currency format to be displayed in the pivot table.
     * Standard currency codes referred to as ISO 4217 can be used for the formatting of currency values.
     * For example, to display "US Dollar($)" currency values, set the `currencyCode` to **USD**.
     * > It is applicable only for Relational data.
     *
     * @default 'USD'
     * @hidden
     */
    @Property('USD')
    public currencyCode: string;

    /**
     * Allows built-in popup field list to be enabled in the pivot table UI.
     * The popup field list will be displayed over the pivot table UI without affecting any form of UI shrink,
     * and allows to manipulate the pivot report through different ways such as add or remove fields and
     * also rearrange them between different axes, including column, row, value, and filter along with sort and
     * filter options dynamically at runtime to update the pivot table.
     * > By default, the icon used to display the field list will be positioned at the top left corner of the pivot table UI.
     * When groupingBar is enabled, the icon will be placed at the top right corner of the pivot table.
     *
     * @default false
     */
    @Property(false)
    public showFieldList: boolean;

    /**
     * Allows the set of options to customize rows, columns, values cell and its content in the pivot table. The following options to customize the pivot table are:
     * * `height`: Allow the height of the pivot table content to be set,
     * meaning that the height given should be applied without considering the column headers in the pivot table.
     * * `width`: Allow to set width of the pivot table. **Note: The pivot table will not display less than 400px,
     * as it is the minimum width to the component.**
     * * `gridLines`: Allow the options for customizing the cell borders of each cell to be displayed in the pivot table.
     * For example, to display a pivot table without cell borders, set the property `gridLines` to **None**.
     * * `allowTextWrap`: Allow the contents of the cells to be wrapped when they exceed the width of the cells in the pivot table.
     * * `textWrapSettings`: Allows options to wrap either column and row header or value or both header and cell content.
     * For example, to allow the wrap option to value cells alone, then set the property `wrapMode` to **Content** in the `textWrapSettings` class.
     * * `allowReordering`: Allows to reorder a specific column header from one index to another index in the pivot table by drag-and-drop.
     * * `allowResizing`: Allows the columns to be resized by clicking and dragging the right edge of the column headers.
     * * `rowHeight`: Allow to set height to the pivot table rows commonly.
     * * `columnWidth`: Allow to set width to the pivot table columns commonly.
     * * `clipMode`: Allows the contents of the cell overflow to be displayed in the pivot table.
     * For example, to truncate the cell content of a cell when it overflows with respect to its cell width, set the property `clipMode` to **Clip**.
     * * `allowSelection`: Allows a row or column or cell to be highlighted by simply clicking or arrow key in the pivot table.
     * * `selectionSettings`: Allow set of options to customize the selection of a row or column or cell by simply clicking on the arrow key in the pivot table.
     * For example, to highlight both rows and columns with multiple selection, set the properties `mode` to **Both** and `type` to **Multiple** in `selectionSettings` class.
     * * `selectedRowIndex`: Allows to highlight specific row in the pivot table during initial rendering. For example, to highlight the pivot table's first row, set the property `selectedRowIndex` to **0**.
     * * `contextMenuItems`: Allows to show built-in context with pre-defined menu option or custom menu options by simply right clicking on the pivot table cell.
     */
    @Complex<GridSettingsModel>({}, GridSettings)
    public gridSettings: GridSettingsModel;

    /**
     * Configures the read-only Flat record view using independent columns and native Grid feature settings.
     * Applies when gridSettings.layout is Flat and the FlatLayout module is injected.
     * Requires a local relational data source; it does not change the saved pivot report's axes or measures.
     *
     * @public
     * @default {}
     */
    @Complex<FlatSettingsModel>({}, FlatSettings)
    public flatSettings: FlatSettingsModel;

    /** @hidden */
    public flatLayoutModule: FlatLayout;

    /**
     * Allows a set of options to customize a pivot chart with a variety of settings, such as chart series, chart area, axis labels, legends, border, crosshairs, theme, title, tooltip, zooming, etc.
     * The following options are available to customize the pivot chart.
     * * `background`: Allows you to change the background color of the chart series in the pivot chart.
     * For example, to display the chart series with background color as red, set the property `background` to either **"red"** or **"#FF0000"** or **"rgba(255,0,0,1.0)"**.
     * * `border`: Allow options to customize the border of the chart series such as color and border size in the pivot chart.
     * For example, to display the chart series border color as red, set the properties `color` to either **"red"** or **"#FF0000"** or **"rgba(255,0,0,1.0)"** and `width` to **0.5**.
     * * `chartArea`: Allow options to customize the chart area with a variety of settings such as background color, border, opacity and background image in the pivot chart.
     * For example, to change the of the pivot chart's background, set the property `opacity` to **0.5**.
     * * `chartSeries`: Allow options to customize the chart series with different settings such as fill color, animation of the series,
     * series width, border, visibility of the series, opacity, chart series types, marker, tooltip, trendlines, etc., in the pivot chart.
     * For example, to display the line type pivot chart, set the property `type` to **Line**.
     * * `crosshair`: Allow options to customize the crosshair line with different settings such as color and width of the line,
     * line types that are shown horizontally and vertically to indicate the value of the axis at the mouse hover or touch position in the pivot chart.
     * * `description`: Allows you to add a description of the pivot chart.
     * * `enableAnimation`: Allows you to enable/disable the tooltip animation while performing the mouse move from one point to another in the pivot chart.
     * * `enableCanvas`: Allows you to render the pivot chart in canvas mode.
     * * `enableExport`: Allows the pivot chart to be exported to either **PDF** or **PNG** or **JPEG** or **SVG** filter formats.
     * * `enableMultipleAxis`: Allows you to draw the pivot chart with multiple value fields as separate chart area.
     * * `enableSideBySidePlacement`: Allows you to draw points of the column type pivot chart series as side by side.
     * * `isMultiSelect`: Allows you to perform multiple selection in the pivot chart. To enable this option, it requires the property `selectionMode` to be **Point** or **Series** or **Cluster**.
     * * `isTransposed`: Allows you to render the pivot chart in a transposed manner or not.
     * * `legendSettings`: Allow options for customizing legends with different properties such as legend visibility,
     * height, width, position, legend padding, alignment, textStyle, border, margin, background, opacity, description, tabIndex in the pivot chart.
     * * `margin`: Allow options to customize the left, right, top and bottom margins of the pivot chart.
     * * `palettes`: Allows you to draw the chart series points with custom color in the pivot chart.
     * * `primaryXAxis`: Allow options to customize the horizontal(row) axis with different properties such as labelIntersectAction, labelStyle, title,
     * description, crosshairTooltip, labelFormat, titleStyle, plotOffset, edgeLabelPlacement, labelPlacement, tickPosition, opposedPosition, minor and
     * major grid lines, minor and major tick lines, border, etc. in the pivot chart.
     * * `primaryYAxis`: Allow options to customize the vertical(value) axis with different properties such as labelIntersectAction, labelStyle,
     * title, description, crosshairTooltip, labelFormat, titleStyle, plotOffset, edgeLabelPlacement, labelPlacement, tickPosition, opposedPosition, minor and
     * major grid lines, minor and major tick lines, border, etc. in the pivot chart.
     * * `selectedDataIndexes`: Allows you to highlight a specific point of the series while rendering the pivot chart.
     * For example, to highlight first point in the first series, set the properties series to 0 and points to 1. To use this option, it requires the property `selectionMode` to be **Point** or **Series**.
     * * `selectionMode`: Allow options for customizing the selection mode to be done either by a specific series or point or cluster or by dragging it to the pivot chart.
     * For example, to highlight a specific point in a specific series of the pivot chart, set the property `selectionMode` to **Point**.
     * * `showMultiLevelLabels`: Allows you to display the multi-level label feature in the pivot chart. This multi-level labels used to perform drill operation in the pivot chart.
     * * `subTitle`: Allows you to add the subtitle to the pivot chart.
     * * `subTitleStyle`: Allow options to customize the subtitle in the pivot chart with different properties such as fontStyle, font size, fontWeight, font color, testAlignment, fontFamily, opacity, textOverflow.
     * * `tabIndex`: Allows you to highlight specific legends by clicking the mouse or by interacting with the keyboard in the pivot chart.
     * * `theme`: Allows you to draw a pivot chart with either material, fabric, bootstrap, highcontrast light, material dark, fabric dark, highcontrast, bootstrap dark, bootstrap4 theme.
     * * `title`: Allows you to add title to the pivot chart.
     * * `titleStyle`: Allow options to customize the title in the pivot chart with different properties such as fontStyle, font size, fontWeight, font color, testAlignment, fontFamily, opacity, textOverflow.
     * * `tooltip`: Allow options to customize the tooltip of the pivot chart with different properties such as visibility of the tooltip, enableMarker, fill color, opacity, header for tooltip,
     * format, textStyle, template, border, enableAnimation.
     * * `useGroupingSeparator`: Allows the group separator to be shown to the values in the pivot chart.
     * * `value`: Allows you to draw a pivot chart with a specific value field during initial loading.
     * * `zoomSettings`: Allow options to customize the pivot chart zooming with different properties such as enablePinchZooming, enableSelectionZooming,
     * enableDeferredZooming, enableMouseWheelZooming, zoom modes, toolbarItems, enableScrollbar and enablePan.
     */
    @Complex<ChartSettingsModel>({}, ChartSettings)
    public chartSettings: ChartSettingsModel;

    /**
     * Allows a set of options for customizing the grouping bar UI with a variety of settings such as UI visibility to a specific view port,
     * customizing the pivot button features such as filtering, sorting, changing aggregate types, removing any fields.
     * The options available to customize the grouping bar UI are:
     * * `showFilterIcon`: Allows you to show or hide the filter icon that used to be displayed on the pivot button of the grouping bar UI.
     * This filter icon is used to filter the members of a particular field at runtime in the pivot table.
     * * `showSortIcon`: Allows you to show or hide the sort icon that used to be displayed in the pivot button of the grouping bar UI.
     * This sort icon is used to order members of a particular fields either in ascending or descending at runtime.
     * * `showRemoveIcon`: Allows you to show or hide the remove icon that used to be displayed in the pivot button of the grouping bar UI.
     * This remove icon is used to remove any field during runtime.
     * * `showValueTypeIcon`: Allows you to show or hide the value type icon that used to be displayed in the pivot button of the grouping bar UI.
     * This value type icon helps to select the appropriate aggregation type to value fields at runtime.
     * * `displayMode`: Allow options to show the grouping bar UI to specific view port such as either pivot table or pivot chart or both table and chart.
     * For example, to show the grouping bar UI to pivot table on its own, set the property `displayMode` to **Table**.
     * * `allowDragAndDrop`: Allows you to restrict the pivot buttons that were used to drag on runtime in the grouping bar UI. This will prevent you from modifying the current report.
     */
    @Complex<GroupingBarSettingsModel>({}, GroupingBarSettings)
    public groupingBarSettings: GroupingBarSettingsModel;

    /**
     * Allow a set of options to display a hyperlink to link data for individual cells that are shown in the pivot table.
     * These options allow you to enable a separate hyperlink for row headers, column headers, value cells, and summary cells in the `hyperlinkSettings` class.
     * The options available are:
     * * `showHyperlink`: Allows you to set the visibility of hyperlink in all cells.
     * * `showRowHeaderHyperlink`: Allows you to set the visibility of hyperlink in row headers.
     * * `showColumnHeaderHyperlink`: Allows you to set the visibility of hyperlink in column headers.
     * * `showValueCellHyperlink`: Allows you to set the visibility of hyperlink in value cells.
     * * `showSummaryCellHyperlink`: Allows you to set the visibility of hyperlink in summary cells.
     * * `headerText`: Allows you to set the visibility of hyperlink based on header text.
     * * `conditionalSettings`: Allows you to set the visibility of hyperlink based on specific condition.
     * * `cssClass`: Allows you to add CSS class name to the hyperlink options.
     *
     * > By default, the hyperlink options are disabled for all cells in the pivot table.
     */
    @Complex<HyperlinkSettingsModel>({}, HyperlinkSettings)
    public hyperlinkSettings: HyperlinkSettingsModel;

    /**
     * Configures paging settings to divide large datasets into smaller, manageable pages for display when `enablePaging` is set to `true`.
     *
     * This property uses the `PageSettings` class to customize page size and current page for both row and column axes:
     * - `columnPageSize`: Number of columns per page. Default is 5. Must be a positive integer.
     * - `rowPageSize`: Number of rows per page. Default is 5. Must be a positive integer.
     * - `currentColumnPage`: The currently displayed column page. Default is 1. Must be a positive integer.
     * - `currentRowPage`: The currently displayed row page. Default is 1. Must be a positive integer.
     *
     * @example
     * ```typescript
     * // Initialize PivotView with paging enabled and custom page settings
     * const pivotObj = new PivotView({
     *   enablePaging: true,
     *   pageSettings: {
     *     rowPageSize: 10,
     *     columnPageSize: 5,
     *     currentColumnPage: 1,
     *     currentRowPage: 1
     *   }
     * });
     *
     * // Append the PivotView to the DOM element with ID 'PivotView'
     * pivotObj.appendTo('#PivotView');
     * ```
     *
     * @see PageSettings
     */
    @Complex<PageSettingsModel>({}, PageSettings)
    public pageSettings: PageSettingsModel;

    /**
     * Allows a set of options for customizing the paging UI with a variety of settings such as UI position, template and visibility to a specific axis info such as page size, paging data.
     * > To use this option, it requires the property `enablePaging` to be true.
     */
    @Complex<PagerSettingsModel>({}, PagerSettings)
    public pagerSettings: PagerSettingsModel;

    /**
     * Allows the following pivot report information such as rows, columns, values, filters, etc., that are used to render the pivot table and field list.
     * * `catalog`: Allows to set the database name of SSAS cube as string type that used to retrieve the data from the specified connection string. **Note: It is applicable only for OLAP data source.**
     * * `cube`: Allows you to set the SSAS cube name as string type that used to retrieve data for pivot table rendering. **Note: It is applicable only for OLAP data source.**
     * * `providerType`: Allows to set the provider type to identify the given connection is either Relational or SSAS to render the pivot table and field list.
     * * `url`: Allows to set the URL as string type, which helps to identify the service endpoint where the data are processed and retrieved to render the pivot table and field list. **Note: It is applicable only for OLAP data source.**
     * * `localeIdentifier`: Allows you to set the specific culture code as number type to render pivot table with desired localization.
     * By default, the pivot table displays with culture code **1033**, which indicates "en-US" locale. **Note: It is applicable only for OLAP data source.**
     * * `dataSource`: Allows you to set the data source as JSON collection to the pivot report either from local or from remote server to the render the pivot that and field list.
     * You can fetch JSON data from remote server by using DataManager. **Note: It is applicable only for relational data source.**
     * * `rows`: Allows specific fields associated with field information that needs to be displayed in row axis of pivot table.
     * * `columns`: Allows specific fields associated with field information that needs to be displayed in column axis of pivot table.
     * * `values`: Allows specific fields associated with field information that needs to be displayed as aggregated numeric values in pivot table.
     * * `filters`: Allows to filter the values in other axis based on the collection of filter fields in pivot table.
     * * `excludeFields`: Allows you to restrict the specific field(s) from displaying it in the field list UI.
     * You may also be unable to render the pivot table with this field(s) by doing so. **Note: It is applicable only for relational data source.**
     * * `expandAll`: Allows you to either expand or collapse all the headers that are displayed in the pivot table.
     * By default, all the headers are collapsed in the pivot table. **Note: It is applicable only for Relational data.**
     * * `valueAxis`: Allows you to set the value fields that to be plotted either in row or column axis in the pivot table.
     * * `filterSettings`: Allows specific fields associated with either selective or conditional-based filter members that used to be displayed in the pivot table.
     * * `sortSettings`: Allows specific fields associated with sort settings to order their members either in ascending or descending that used to be displayed in the pivot table.
     * By default, the data source containing fields are display with Ascending order alone. To use this option, it requires the `enableSorting` property to be **true**.
     * * `enableSorting`: Allows to perform sort operation to order members of a specific fields either in ascending or descending that used to be displayed in the pivot table.
     * * `formatSettings`: Allows specific fields used to display the values with specific format that used to be displayed in the pivot table.
     * For example, to display a specific field with currency formatted values in the pivot table, the set the `format` property to be **C**.
     * * `drilledMembers`: Allows specific fields used to display their the headers to be either expanded or collapsed in the pivot table.
     * * `valueSortSettings`: Allows to sort individual value field and its aggregated values either in row or column axis to ascending or descending order.
     * * `calculatedFieldSettings`: Allows to create new calculated fields from the bound data source or using simple formula with basic arithmetic operators in the pivot table.
     * * `allowMemberFilter`: Allows to perform filter operation based on the selective filter members of the specific fields used to be displayed in the pivot table.
     * * `allowLabelFilter`: Allows to perform filter operation based on the selective headers used to be displayed in the pivot table.
     * * `allowValueFilter`: Allows to perform filter operation based only on value fields and its resultant aggregated values over other fields defined in row and column axes that used to be displayed in the pivot table.
     * * `showSubTotals`: Allows to show or hide sub-totals in both rows and columns axis of the pivot table.
     * * `showRowSubTotals`: Allows to show or hide sub-totals in row axis of the pivot table.
     * * `showColumnSubTotals`: Allows to show or hide sub-totals in column axis of the pivot table.
     * * `showGrandTotals`: Allows to show or hide grand totals in both rows and columns axis of the pivot table.
     * * `showRowGrandTotals`: Allows to show or hide grand totals in row axis of the pivot table.
     * * `showColumnGrandTotals`: Allows to show or hide grand totals in column axis of the pivot table.
     * * `showHeaderWhenEmpty`: Allows the undefined headers to be displayed in the pivot table, when the specific field(s) are not defined in the raw data.
     * For example, if the raw data for the field ‘Country’ is defined as “United Kingdom” and “State” is not defined means, it will be shown as “United Kingdom >> Undefined” in the header section.
     * * `alwaysShowValueHeader`: Allows to show the value field header always in pivot table, even if it holds a single field in the value field axis.
     * * `conditionalFormatSettings`: Allows a collection of values fields to change the appearance of the pivot table value cells with different style properties such as background color, font color, font family, and font size based on specific conditions.
     * * `emptyCellsTextContent`: Allows to show custom string to the empty value cells that used to display in the pivot table. You can fill empty value cells with any value like “0”, ”-”, ”*”, “(blank)”, etc.
     * * `groupSettings`: Allows specific fields to group their data on the basis of their type.
     * For example, the date type fields can be formatted and displayed based on year, quarter, month, and more. Likewise, the number type fields can be grouped range-wise, such as 1-5, 6-10, etc.
     * You can perform custom group to the string type fields that used to displayed in the pivot table.
     * * `showAggregationOnValueField`: Allows the pivot button with specific value field caption along with the aggregation type, to be displayed in the grouping bar and field list UI.
     * For example, if the value field "Sold Amount" is aggregated with Sum, it will be displayed with caption "Sum of Sold Amount" in its pivot button.
     * * `authentication`: Allows you to set the credential information to access the specified SSAS cube. **Note: It is applicable only for OLAP data source**.
     */
    @Complex<DataSourceSettingsModel>({}, DataSourceSettings)
    public dataSourceSettings: DataSourceSettingsModel;

    /**
     * Allow options for performing CRUD operations, such as add, edit, delete, and update the raw items of any cell from the pivot table.
     * The raw items can be viewed in a data grid that used to be displayed as a dialog by double-clicking the appropriate value cell in the pivot table.
     * CRUD operations can be performed in this data grid either by double-clicking the cells or using toolbar options.
     * The options available are as follows:
     * * `allowAdding`: Allows you to add a new record to the data grid used to update the appropriate cells in the pivot table.
     * * `allowEditing`: Allows you to edit the existing record in the data grid that used to update the appropriate cells in the pivot table.
     * * `allowDeleting`: Allows you to delete the existing record from the data grid that used to  update the appropriate cells in the pivot table.
     * * `allowCommandColumns`: Allows an additional column appended in the data grid layout holds the command buttons to perform the CRUD operations to edit,
     * delete, and update the raw items to the data grid that used to update the appropriate cells in the pivot table.
     * * `mode`: Allow options for performing CRUD operations with different modes in the data grid that used to update the appropriate cells in the pivot table.
     * The available modes are normal, batch and dialog. **Normal** mode is enabled for CRUD operations in the data grid by default.
     * * `allowEditOnDblClick`: Allows you to restrict CRUD operations by double-clicking the appropriate value cell in the pivot table.
     * * `showConfirmDialog`: Allows you to show the confirmation dialog to save and discard CRUD operations performed in the data grid that used to update the appropriate cells in the pivot table.
     * * `showDeleteConfirmDialog`: Allows you to show the confirmation dialog to delete any records from the data grid.
     * * `allowInlineEditing`: Allows direct editing of a value cell without opening the edit dialog. NOTE: It is applicable only if the value cell is made by a single raw data. Otherwise editing dialog will be shown.
     *
     * > This feature is applicable only for the relational data source.
     *
     * @default { allowAdding: false, allowEditing: false, allowDeleting: false, allowCommandColumns: false,
     * mode:'Normal', allowEditOnDblClick: true, showConfirmDialog: true, showDeleteConfirmDialog: false, allowInlineEditing: false }
     */
    @Complex<CellEditSettingsModel>({}, CellEditSettings)
    public editSettings: CellEditSettingsModel;

    /**
     * Allow options to configure the view port as either pivot table or pivot chart or both table and chart. The options available are:
     * * `view`: Allows you to choose the view port as either pivot table or pivot chart or both table and chart.
     * * `primary`: Allows you to set the primary view to be either pivot table or pivot chart. To use this option, it requires the property `view` to be **Both**.
     */
    @Complex<DisplayOptionModel>({}, DisplayOption)
    public displayOption: DisplayOptionModel;

    /**
     * Allow options for customizing the virtual scrolling experience in the pivot table.
     *  > This feature is applicable only for the relational data source.
     */
    @Complex<VirtualScrollSettingsModel>({}, VirtualScrollSettings)
    public virtualScrollSettings: VirtualScrollSettingsModel;

    /**
     * It holds the collection of cell information that has been populated from the engine on the basis of the given pivot report to render the component as table and chart.
     */
    @Property()
    public pivotValues: IAxisSet[][];

    /**
     * Allows you to show the grouping bar UI in the pivot table that automatically populates fields from the bound report.
     * It also allows you to modify the report with a variety of actions using the pivot buttons to update the pivot table during runtime.
     * The following are:
     * * Re-arranging fields through drag-and-drop operation between row, column, value and filter axes.
     * * Remove fields from the existing report using remove icon.
     * * Filtering members of specific fields using filter icon.
     * * Sorting members of specific fields using sort icon.
     * * Editing the calculated fields using edit icon.
     * * Selecting required aggregate types to value field using dropdown icon.
     *
     * @default false
     */
    @Property(false)
    public showGroupingBar: boolean;

    /**
     * Allows you to display the tooltip to the value cells either by mouse hovering or by touch in the pivot table.
     * The information used to be displayed in the tooltip is:
     * * Row: Holds the row header information of a specific value cell.
     * * Column: Holds the column header information of a specific value cell.
     * * Value: Holds the value field caption along with its value of a specific value cell.
     *
     * @default true
     */
    @Property(true)
    public showTooltip: boolean;

    /**
     * Allows you to show the toolbar UI that holds built-in toolbar options to accessing frequently used features like
     * switching between pivot table and pivot chart, changing chart types, conditional formatting, number formatting, exporting, etc… with ease at runtime.
     *
     * @default false
     */
    @Property(false)
    public showToolbar: boolean;

    /**
     * Allows the built-in toolbar options that used to access features like switching between pivot table and pivot chart, changing chart types, conditional formatting, number formatting, exporting, etc… with ease at runtime.
     * The available toolbar options are:
     * * `New`: Allows to create a new report.
     * * `Save`: Allows to save the current report.
     * * `Save As`: Allows to perform save as the current report.
     * * `Rename`: Allows to rename the current report.
     * * `Remove`: Allows to delete the current report.
     * * `Load`: Allows to load any report from the report list.
     * * `Grid`: Allows to show the pivot table.
     * * `Chart`: Allows to show the pivot chart with specific type from the built-in list.
     * It also has the option to show the chart with multiple axes based on the value fields bound to the report.
     * You can do this by selecting the checkbox at the bottom of the list.
     * * `Exporting`: Allow set of options to export the pivot table as PDF/Excel/CSV and the pivot chart as PDF and image format such as PNG, JPEG, SVG.
     * * `Sub-total`: Allow set of options to show or hide the sub totals in the pivot table. The subtotals will not be displayed in the pivot chart by default.
     * * `Grand Total`: Allow set of options to show or hides the grand totals in the pivot table. By default, the grand totals will not be displayed in the pivot chart.
     * * `Conditional Formatting`: Allows to show the conditional formatting pop-up to apply formatting to the values.
     * * `Number Formatting`: Allows to show the number formatting pop-up to apply number formatting to the values.
     * * `Formatting`: Allow options to show the conditional formatting and the number formatting pop-up that used to apply formatting to the values in the component.
     * * `Field List`: Allows you to show the field list pop-up. It allows you to modify the report with a variety of actions such as re-arrange the fields between axes by drag-and-drop,
     * add new fields to report, remove any fields from report, filtering and sorting a specific field members, etc., that are used to update the pivot table during runtime.
     * * `MDX`: Allows ro show the MDX query that was run to retrieve data from the OLAP data source. **Note: It is applicable only for OLAP data source.**
     * > The toolbar option can be displayed based on the order you provided in the toolbar collection.
     *
     * @default null
     */
    @Property([])
    public toolbar: ToolbarItems[] | ItemModel[];

    /**
     * Allows you to create a pivot button with "Values" as a caption used to display in the grouping bar and field list UI.
     * It helps you to plot the value fields to either column or row axis during runtime.
     * > The showValuesButton property is enabled by default for the OLAP data source.
     * And the pivot button can be displayed with "Measures" as a caption used to display in the grouping bar and field list UI.
     *
     * @default false
     */
    @Property(false)
    public showValuesButton: boolean;

    /**
     * Allows the built-in calculated field dialog to be displayed in the component.
     * You can view the calculated field dialog by clicking the "Calculated Field" button in the field list UI.
     * This dialog will helps you to create a new calculated field in the pivot table, based on available fields from the bound data source or using simple formula with basic arithmetic operators at runtime.
     *
     * @default false
     */
    @Property(false)
    public allowCalculatedField: boolean;

    /**
     * It enables the search option in the field list UI, which can be used to search specific fields at runtime.
     * > This option is only available when the pivot table's built-in popup field list is enabled using the `showFieldList` property.
     *
     * @default false
     */
    @Property(false)
    public enableFieldSearching: boolean;

    /**
     * Allows you to sort individual value field and its aggregated values either in row or column axis to ascending or descending order.
     * You can sort the values by clicking directly on the value field header positioned either in row or column axis of the pivot table.
     *
     * @default false
     */
    @Property(false)
    public enableValueSorting: boolean;

    /**
     * Allows you to change the appearance of the pivot table value cells with different style properties such as background color, font color, font family, and font size based on specific conditions.
     * You can apply the conditional formatting at runtime through the built-in dialog, invoked from the toolbar.
     * To do so, set `allowConditionalFormatting` and `showToolbar` properties to **true** to the component.
     * Also, include the toolbar option **ConditionalFormatting** in the `toolbar` property.
     * > You can also view the conditional formatting dialog by clicking an external button using the `showConditionalFormattingDialog` method.
     *
     * @default false
     */
    @Property(false)
    public allowConditionalFormatting: boolean;

    /**
     * Allows you to apply required number formatting to the pivot table values such as number, currency, percentage or other custom formats at runtime through a built-in dialog, invoked from the toolbar.
     * To do so, set allowNumberFormatting and showToolbar properties to true to the component.
     * Also, include the toolbar option NumberFormatting in the toolbar property.
     * > You can also view the number formatting dialog by clicking an external button using the `showNumberFormattingDialog` method.
     *
     * @default false
     */
    @Property(false)
    public allowNumberFormatting: boolean;

    /**
     * Allow the height of the pivot table to be set.
     *
     * @default 'auto'
     */
    @Property('auto')
    public height: string | number;

    /**
     * Allow the width of the pivot table to be set.
     * > The pivot table will not display less than 400px, as it is the minimum width to the component.
     *
     * @default 'auto'
     */
    @Property('auto')
    public width: string | number;

    /**
     * Allows the pivot table data to be exported as an Excel document. Export can be done in two different file formats such as  XLSX and CSV formats.
     * You can export pivot table using the build-in toolbar option. To do so, set `allowExcelExport` and `showToolbar` properties to true to the component.
     * Also, include the toolbar option **Exporting** in the `toolbar` property.
     * > You can also export the pivot table data by clicking an external button using the `excelExport` method. Use `csvExport` method to export the pivot table data to CSV format.
     *
     * @default false
     */
    @Property(false)
    public allowExcelExport: boolean;

    /**
     * Allows to load the large amounts of data without any performance degradation by rendering rows and columns only in the current content view port.
     * Rest of the aggregated data will be brought into view port dynamically based on vertical or horizontal scroll position.
     *
     * @default false
     */
    @Property(false)
    public enableVirtualization: boolean;

    /**
     * Allows large amounts of data to be displayed page-by-page.
     * It helps to display the rows and columns by configuring the page size and current page using `pageSettings` option in the pivot table.
     *
     * @default false
     */
    @Property(false)
    public enablePaging: boolean;

    /**
     * Allows to view the underlying raw data of a summarized cell in the pivot table.
     * By double-clicking on any value cell, you can view the detailed raw data in a data grid inside a new window.
     * In the new window, row header, column header and measure name of the clicked cell will be shown at the top.
     * You can also include or exclude fields available in the data grid using column chooser option.
     *
     * @default false
     */
    @Property(false)
    public allowDrillThrough: boolean;

    /**
     * Allows the pivot table data to be exported as an PDF document. You can export pivot table using the build-in toolbar option.
     * To do so, set `allowPdfExport` and `showToolbar` properties to true to the component.
     * Also, include the toolbar option **Exporting** in the `toolbar` property.
     * > You can also export the pivot table data by clicking an external button using the `pdfExport` method.
     *
     * @default false
     */
    @Property(false)
    public allowPdfExport: boolean;

    /**
     * Allows the rendered pivot table to be exported as a standalone HTML document using the public `exportToHTML` API.
     *
     * @default false
     */
    @Property(false)
    public allowHtmlExport: boolean;

    /**
     * Allows the current PivotView composition to be exported as an image using the public `exportToImage` API.
     *
     * @default false
     */
    @Property(false)
    public allowImageExport: boolean;

    /**
     * Injected module for rendered HTML and image exports.
     *
     * @hidden
     */
    public htmlExportModule: HtmlExport;

    /**
     * Allows the pivot table component to be updated only on demand, meaning,
     * you can perform a variety of operations such as drag-and-drop fields between row, column, value and filter axes,
     * apply sorting and filtering inside the Field List, resulting the field list UI would be updated on its own, but not the pivot table.
     * On clicking the “Apply” button in the Field List, the pivot table will updates the last modified report.
     * This helps to improve the performance of the pivot table component rendering.
     *
     * @default false
     */
    @Property(false)
    public allowDeferLayoutUpdate: boolean;

    /**
     * Allows large amounts of data to be loaded without any degradation of performance by compressing raw data on the basis of its uniqueness.
     * These unique records will be provided as input to render the pivot table.
     *
     * For example, if the pivot table is connected to a million raw data with a combination of 1,000 unique data, it will be compressed to 1,000 unique data.
     * By doing so, the time taken to render the pivot table will be drastically reduced, i.e. the pivot table will takes a maximum of 3 seconds instead of 10 seconds to complete its rendering.
     * These compressed data will also be used for further operations at all times to reduce the looping complexity and improves pivot table's performance while updating during runtime.
     *
     * To use this option, it requires the property `enableVirtualization` to be **true**.
     * > This property is applicable only for relational data source.
     *
     * @default false
     */
    @Property(false)
    public allowDataCompression: boolean;

    /**
     * Allows you to set the limit for displaying members while loading large data in the member filter dialog.
     * Based on this limit, initial loading will be completed quickly without any performance constraint.
     * A message with remaining member count, that are not currently shown in the member filter dialog UI, will be displayed in the member editor.
     * > This property is not applicable to user-defined hierarchies in the OLAP data source.
     *
     * @default 1000
     */
    @Property(1000)
    public maxNodeLimitInMemberEditor: number;

    /**
     * Allows you to set the maximum number of raw data that used to view it in a data grid inside a new window while performing drill through on summarized cells in the pivot table.
     * For example, if the value cell has a combination of more than 50,000 records, it allows only 10,000 records fetch from the cube and displayed in the data grid.
     * > This property is applicable only for the OLAP data source.
     *
     * @default 10000
     */
    @Property(10000)
    public maxRowsInDrillThrough: number;

    /**
     * Allows to load members inside the member filter dialog on-demand.
     * The first level members will be loaded from the OLAP cube to display the member editor by default.
     * As a result, the member editor will be opened quickly, without any performance constraints.
     * You can use either of the following actions to load  your next level members. The actions are:
     * * By clicking on the respective member's expander button. By doing so, only the child members of the respective member will be loaded.
     * * Choose the level from the drop-down button. By doing so, all the members up to the level chosen will be loaded from the cube.
     *
     * Also, searching members will only be considered for the level members that are loaded.
     * > This property is applicable only for OLAP data source.
     *
     * @default true
     */
    @Property(true)
    public loadOnDemandInMemberEditor: boolean;

    /**
     * Allows to restrict the cross-site scripting while using cell template, meaning it will remove the unwanted scripts,styles or HTML in your cell template.
     * > In general, the cross-site scripting known as XSS is a type of computer security vulnerability typically found in web applications.
     * It attacks enable attackers to inject client-side scripts into web pages viewed by other users.
     *
     * @default false
     */
    @Property(false)
    public enableHtmlSanitizer: boolean;

    /**
     * Allows the table cell elements to be customized with either an HTML string or the element’s ID,
     * that can be used to add additional HTML elements with custom formats to the cell elements that are displayed in the pivot table.
     *
     * @default null
     * @aspType string
     */
    @Property()
    public cellTemplate: string | PivotTemplate;

    /**
     * It allows to define the "ID" of div which is used as template in toolbar panel.
     *
     * @default null
     * @aspType string
     */
    @Property()
    public toolbarTemplate: string | PivotTemplate;

    /**
     * Allows the tooltip element to be customized with either an HTML string or the element’s ID,
     * can be used to displayed with custom formats either by mouse hovering or by touch in the pivot table.
     *
     * @default null
     * @aspType string
     */
    @Property()
    public tooltipTemplate: string | PivotTemplate;

    /**
     * Allows the appearance of the loading indicator to be customized with either an HTML string or the element’s ID,
     * that can be used to displayed with custom formats in the pivot table.
     *
     * @default null
     * @aspType string
     */
    @Property()
    public spinnerTemplate: string | PivotTemplate;

    /**
     * Allows you to show the grouping UI in the pivot table that automatically groups date, time, number and string at runtime.
     * by right clicking on the pivot table’s row or column header, select **Group**. This will shows a dialog in which you can perform grouping with appropriate options to group the data.
     * To ungroup, right click on the pivot table’s row or column header, select **Ungroup**.
     * > This property is applicable only for relational data source.
     *
     * @default false
     */
    @Property(false)
    public allowGrouping: boolean;

    /**
     * Allows you to export the pivot table data of all pages, i.e. the data that holds all the records given to render the pivot table will be exported as either an Excel or a PDF document.
     *
     * To use this option, it requires the property `enableVirtualization` to be **true**.
     *
     * @default true
     */
    @Property(true)
    public exportAllPages: boolean;

    /**
     * Enables WebMCP tool integration for the PivotView component.
     * When set to true, the component will expose WebMCP tools that can be used by AI agents.
     *
     * @default false
     */
    @Property(false)
    public enableWebMcp: boolean;

    /**
     * Configures the WebMCP settings for tool registration in the PivotView component.
     * It allows you to specify the tool name prefix (`name`), the list of tools to register (`tools`),
     * and the origins to expose the tools to (`exposedTo`).
     * > To use this option, it requires the property `enableWebMcp` to be **true**.
     *
     * @default {}
     */
    @Complex<PivotViewWebMcpSettingsModel>({}, PivotViewWebMcpSettings)
    public webMcpSettings: PivotViewWebMcpSettingsModel;

    /**
     * Allows you to show a menu with built-in aggregate options displayed in the pivot button's dropdown icon of field list and groupingBar UI.
     * These aggregate options helps to display the values in the pivot table with appropriate aggregations such as sum, product, count, average, etc… easily at runtime.
     * The available aggregate options are:
     * * `Sum`: Allows to display the pivot table values with sum.
     * * `Product`: Allows to display the pivot table values with product.
     * * `Count`: Allows to display the pivot table values with count.
     * * `DistinctCount`: Allows to display the pivot table values with distinct count.
     * * `Min`: Allows to display the pivot table with minimum value.
     * * `Max`: Allows to display the pivot table with maximum value.
     * * `Avg`: Allows to display the pivot table values with average.
     * * `Median`: Allows to display the pivot table values with median.
     * * `Index`: Allows to display the pivot table values with index.
     * * `PopulationStDev`: Allows to display the pivot table values with population standard deviation.
     * * `SampleStDev`: Allows to display the pivot table values with sample standard deviation.
     * * `PopulationVar`: Allows to display the pivot table values with population variance.
     * * `SampleVar`: Allows to display the pivot table values with sample variance.
     * * `RunningTotals`: Allows to display the pivot table values with running totals.
     * * `PercentageOfRunningTotals`: Allows to display the pivot table values with cumulative percentage of running totals.
     * * `DifferenceFrom`: Allows to display the pivot table values with difference from the value of the base item in the base field.
     * * `PercentageOfDifferenceFrom`: Allows to display the pivot table values with percentage difference from the value of the base item in the base field.
     * * `PercentageOfGrandTotal`: Allows to display the pivot table values with percentage of grand total of all values.
     * * `PercentageOfColumnTotal`: Allows to display the pivot table values in each column with percentage of total values for the column.
     * * `PercentageOfRowTotal`: Allows to display the pivot table values in each row with percentage of total values for the row.
     * * `PercentageOfParentTotal`: Allows to display the pivot table values with percentage of total of all values based on selected field.
     * * `PercentageOfParentColumnTotal`: Allows to display the pivot table values with percentage of its parent total in each column.
     * * `PercentageOfParentRowTotal`: Allows to display the pivot table values with percentage of its parent total in each row.
     *
     * > It is applicable only for Relational data.
     *
     * @default ['Sum', 'Count', 'DistinctCount', 'Product', 'Min', 'Max', 'Avg', 'Median', 'Index', 'PopulationVar', 'SampleVar',
     * 'PopulationStDev', 'SampleStDev', 'RunningTotals', 'PercentageOfRunningTotals', 'PercentageOfGrandTotal', 'PercentageOfColumnTotal', 'PercentageOfRowTotal',
     * 'PercentageOfParentColumnTotal', 'PercentageOfParentRowTotal', 'DifferenceFrom', 'PercentageOfDifferenceFrom',
     * 'PercentageOfParentTotal']
     */
    @Property(['Sum', 'Count', 'DistinctCount', 'Product', 'Min', 'Max', 'Avg', 'Median', 'Index', 'PopulationVar', 'SampleVar', 'PopulationStDev', 'SampleStDev', 'RunningTotals', 'PercentageOfRunningTotals', 'PercentageOfGrandTotal', 'PercentageOfColumnTotal', 'PercentageOfRowTotal', 'PercentageOfParentColumnTotal', 'PercentageOfParentRowTotal', 'DifferenceFrom', 'PercentageOfDifferenceFrom', 'PercentageOfParentTotal'])
    public aggregateTypes: AggregateTypes[];

    /**
     * Allows you to display the pivot chart with specific chart types from built-in chart options, invoked from the toolbar.
     * The available chart types are:
     * * `Line`: Allows to display the pivot chart with line series.
     * * `Column`: Allows to display the pivot chart with column series.
     * * `Area`: Allows to display the pivot chart with area series.
     * * `Bar`: Allows to display the pivot chart with bar series.
     * * `StackingColumn`: Allows to display the pivot chart with stacked column series.
     * * `StackingArea`: Allows to display the pivot chart with stacked area series.
     * * `StackingBar`: Allows to display the pivot chart with stacked bar series.
     * * `StackingLine`: Allows to display the pivot chart with stacked line series.
     * * `StepLine`: Allows to display the pivot chart with step line series.
     * * `StepArea`: Allows to display the pivot chart with step area series.
     * * `SplineArea`: Allows to display the pivot chart with spline area series.
     * * `Scatter`: Allows to display the pivot chart with scatter series.
     * * `Spline`: Allows to display the pivot chart with spline series.
     * * `StackingColumn100`: Allows to display the pivot chart with 100% stacked column series.
     * * `StackingBar100`: Allows to display the pivot chart with 100% stacked bar series.
     * * `StackingArea100`: Allows to display the pivot chart with 100% stacked area series.
     * * `StackingLine100`: Allows to display the pivot chart with 100% stacked line series.
     * * `Bubble`: Allows to display the pivot chart with bubble series.
     * * `Pareto`: Allows to display the pivot chart with pareto series.
     * * `Polar`: Allows to display the pivot chart with polar series.
     * * `Radar`: Allows to display the pivot chart with radar series.
     * * `Pie`: Allows to display the pivot chart with pie series.
     * * `Doughnut`: Allows to display the pivot chart with doughnut series.
     * * `Funnel`: Allows to display the pivot chart with funnel series.
     * * `Pyramid`: Allows to display the pivot chart with pyramid series.
     *
     * To use this option, the `showToolbar` property must be **true** along with toolbar option **Chart**
     * to be set to the `toolbar` property.
     *
     * @default ['Line', 'Column', 'Area', 'Bar', 'StackingColumn', 'StackingArea', 'StackingBar', 'StepLine', 'StepArea',
     * 'SplineArea','StackingLine', 'Scatter', 'Spline', 'StackingColumn100', 'StackingBar100', 'StackingArea100', 'StackingLine100', 'Bubble', 'Pareto', 'Polar',
     * 'Radar', 'Pie', 'Doughnut', 'Funnel', 'Pyramid' ]
     */
    @Property(['Column', 'Bar', 'Line', 'Area', 'Scatter', 'Polar', 'StackingColumn', 'StackingArea', 'StackingBar', 'StackingLine', 'StepLine', 'StepArea', 'SplineArea', 'Spline', 'StackingColumn100', 'StackingBar100', 'StackingArea100', 'StackingLine100', 'Bubble', 'Pareto', 'Radar', 'Pie', 'Doughnut', 'Funnel', 'Pyramid'])
    public chartTypes: ChartSeriesType[];

    /**
     * Allows you to add the CSS class name to the pivot table element.
     * Use this class name, you can customize the pivot table and its inner elements easily at your end.
     *
     * @default ''
     */
    @Property('')
    public cssClass: string;

    //Event Declarations
    /**
     * @event queryCellInfo
     * @hidden
     */
    @Event()
    protected queryCellInfo: EmitType<QueryCellInfoEventArgs>;

    /**
     * @event headerCellInfo
     * @hidden
     */
    @Event()
    protected headerCellInfo: EmitType<HeaderCellInfoEventArgs>;

    /**
     * @event resizing
     * @hidden
     */
    @Event()
    protected resizing: EmitType<ResizeArgs>;

    /**
     * @event resizeStop
     * @hidden
     */
    @Event()
    protected resizeStop: EmitType<ResizeArgs>;

    /**
     * @event pdfHeaderQueryCellInfo
     * @hidden
     */
    @Event()
    protected pdfHeaderQueryCellInfo: EmitType<PdfHeaderQueryCellInfoEventArgs>;

    /**
     * @event pdfQueryCellInfo
     * @hidden
     */
    @Event()
    protected pdfQueryCellInfo: EmitType<PdfQueryCellInfoEventArgs>;

    /**
     * @event excelHeaderQueryCellInfo
     * @hidden
     */
    @Event()
    protected excelHeaderQueryCellInfo: EmitType<ExcelHeaderQueryCellInfoEventArgs>;

    /**
     * @event excelQueryCellInfo
     * @hidden
     */
    @Event()
    protected excelQueryCellInfo: EmitType<ExcelQueryCellInfoEventArgs>;

    /**
     * @event columnDragStart
     * @hidden
     */
    @Event()
    protected columnDragStart: EmitType<ColumnDragEventArgs>;

    /**
     * @event columnDrag
     * @hidden
     */
    @Event()
    protected columnDrag: EmitType<ColumnDragEventArgs>;

    /**
     * @event columnDrop
     * @hidden
     */
    @Event()
    protected columnDrop: EmitType<ColumnDragEventArgs>;

    /**
     * @event beforePdfExport
     * @hidden
     */
    @Event()
    protected beforePdfExport: EmitType<unknown>;

    /**
     * @event beforeExcelExport
     * @hidden
     */
    @Event()
    protected beforeExcelExport: EmitType<unknown>;

    /**
     * @event beforeColumnsRender
     * @hidden
     */
    @Event()
    public beforeColumnsRender: EmitType<ColumnRenderEventArgs>;

    /**
     * @event selected
     * @hidden
     */
    @Event()
    public selected: EmitType<CellSelectEventArgs>;

    /**
     * @event selecting
     * @hidden
     */
    @Event()
    private selecting: EmitType<CellSelectEventArgs>;

    /**
     * @event cellDeselected
     * @hidden
     */
    @Event()
    public cellDeselected: EmitType<CellDeselectEventArgs>;

    /**
     * @event rowSelected
     * @hidden
     */
    @Event()
    public rowSelected: EmitType<RowSelectEventArgs>;

    /**
     * @event rowDeselected
     * @hidden
     */
    @Event()
    public rowDeselected: EmitType<RowDeselectEventArgs>;

    /**
     * @event chartTooltipRender
     * @hidden
     */
    @Event()
    protected chartTooltipRender: EmitType<ITooltipRenderEventArgs>;

    /**
     * @event chartLegendClick
     * @hidden
     */
    @Event()
    protected chartLegendClick: EmitType<ILegendClickEventArgs>;

    /**
     * Allows cancellation, htmlContent customization, or selection of rendered Table, Chart or Both.
     * Both starts the chart on a separate printed page. Omit view to preserve the default composition.
     *
     * @event beforePrint
     */
    @Event()
    public beforePrint: EmitType<PivotViewPrintEventArgs>;

    /**
     * Public event triggered after the current PivotView has finished printing.
     *
     * @event printComplete
     */
    @Event()
    public printComplete: EmitType<object>;

    /**
     * @event chartBeforePrint
     * @hidden
     */
    @Event()
    protected chartBeforePrint: EmitType<IPrintEventArgs>;

    /**
     * @event animationComplete
     * @hidden
     */
    @Event()
    protected animationComplete: EmitType<IAnimationCompleteEventArgs>;

    /**
     * @event legendRender
     * @hidden
     */
    @Event()
    protected legendRender: EmitType<ILegendRenderEventArgs>;

    /**
     * @event textRender
     * @hidden
     */
    @Event()
    protected textRender: EmitType<ITextRenderEventArgs>;

    /**
     * @event pointRender
     * @hidden
     */
    @Event()
    protected pointRender: EmitType<IPointRenderEventArgs>;

    /**
     * @event seriesRender
     * @hidden
     */
    @Event()
    protected seriesRender: EmitType<ISeriesRenderEventArgs>;

    /**
     * @event chartMouseMove
     * @hidden
     */
    @Event()
    protected chartMouseMove: EmitType<IMouseEventArgs>;

    /**
     * @event chartMouseMove
     * @hidden
     */
    @Event()
    protected chartMouseClick: EmitType<IMouseEventArgs>;

    /**
     * @event pointMove
     * @hidden
     */
    @Event()
    protected pointMove: EmitType<IPointEventArgs>;

    /**
     * @event chartMouseLeave
     * @hidden
     */
    @Event()
    protected chartMouseLeave: EmitType<IMouseEventArgs>;

    /**
     * @event chartMouseDown
     * @hidden
     */
    @Event()
    protected chartMouseDown: EmitType<IMouseEventArgs>;

    /**
     * @event chartMouseUp
     * @hidden
     */
    @Event()
    protected chartMouseUp: EmitType<IMouseEventArgs>;

    /**
     * @event dragComplete
     * @hidden
     */
    @Event()
    protected dragComplete: EmitType<IDragCompleteEventArgs>;

    /**
     * @event zoomComplete
     * @hidden
     */
    @Event()
    protected zoomComplete: EmitType<IZoomCompleteEventArgs>;

    /**
     * @event scrollStart
     * @hidden
     */
    @Event()
    protected scrollStart: EmitType<IScrollEventArgs>;

    /**
     * @event scrollEnd
     * @hidden
     */
    @Event()
    protected scrollEnd: EmitType<IScrollEventArgs>;

    /**
     * @event scrollChanged
     * @hidden
     */
    @Event()
    protected scrollChanged: EmitType<IScrollEventArgs>;

    /**
     * @event multiLevelLabelRender
     * @hidden
     */
    @Event()
    protected multiLevelLabelRender: EmitType<MultiLevelLabelRenderEventArgs>;

    /**
     * @event chartLoaded
     * @hidden
     */
    @Event()
    protected chartLoaded: EmitType<ILoadedEventArgs>;

    /**
     * @event chartLoad
     * @hidden */
    @Event()
    protected chartLoad: EmitType<ILoadedEventArgs>;

    /**
     * @event chartResized
     * @hidden
     */
    @Event()
    protected chartResized: EmitType<IResizeEventArgs>;

    /**
     * @event chartAxisLabelRender
     * @hidden
     * @deprecated
     */
    @Event()
    protected chartAxisLabelRender: EmitType<IAxisLabelRenderEventArgs>;

    /**
     * @event multiLevelLabelClick
     * @hidden
     * @deprecated
     */
    @Event()
    protected multiLevelLabelClick: EmitType<MultiLevelLabelClickEventArgs>;

    /**
     * @event chartPointClick
     * @hidden
     */
    @Event()
    protected chartPointClick: EmitType<IPointEventArgs>;

    /**
     * @event contentMenuClick
     * @hidden
     * @deprecated
     */
    @Event()
    public contextMenuClick: EmitType<ContextMenuClickEventArgs>;

    /**
     * @event contextMenuOpen
     * @hidden
     * @deprecated
     */
    @Event()
    public contextMenuOpen: EmitType<BeforeOpenCloseMenuEventArgs>;

    /**
     * It allows any customization of Pivot cell style while PDF exporting.
     *
     * @event onPdfCellRender
     */
    @Event()
    public onPdfCellRender: EmitType<PdfCellRenderArgs>;

    /**
     * It allows you to save the report to the specified storage.
     *
     * @event saveReport
     */
    @Event()
    public saveReport: EmitType<SaveReportArgs>;

    /**
     * It allows you to fetch the report names from specified storage.
     *
     * @event fetchReport
     */
    @Event()
    public fetchReport: EmitType<FetchReportArgs>;

    /**
     * It allows to load the report from specified storage.
     *
     * @event loadReport
     */
    @Event()
    public loadReport: EmitType<LoadReportArgs>;

    /**
     * It allows you to rename the current report.
     *
     * @event renameReport
     */
    @Event()
    public renameReport: EmitType<RenameReportArgs>;

    /**
     * It allows you to remove the current report from the specified storage.
     *
     * @event removeReport
     */
    @Event()
    public removeReport: EmitType<RemoveReportArgs>;

    /**
     * It allows to set the new report.
     *
     * @event newReport
     */
    @Event()
    public newReport: EmitType<NewReportArgs>;

    /**
     * It allows to change the toolbar items.
     *
     * @event toolbarRender
     */
    @Event()
    public toolbarRender: EmitType<ToolbarArgs>;

    /**
     * It allows to change the toolbar items.
     *
     * @event toolbarClick
     */
    @Event()
    public toolbarClick: EmitType<ClickEventArgs>;

    /**
     * It allows any customization on the pivot table component properties on initial rendering.
     * Based on the changes, pivot table will be rendered.
     *
     * @event load
     */
    @Event()
    public load: EmitType<LoadEventArgs>;

    /**
     * It triggers before the pivot engine starts to populate and allows to customize the pivot datasource settings.
     *
     * @event enginePopulating
     */
    @Event()
    public enginePopulating: EmitType<EnginePopulatingEventArgs>;

    /**
     * It triggers after the pivot engine populated and allows to customize the pivot datasource settings.
     *
     * @event enginePopulated
     */
    @Event()
    public enginePopulated: EmitType<EnginePopulatedEventArgs>;

    /**
     * It triggers after a field dropped into the axis.
     *
     * @event onFieldDropped
     */
    @Event()
    public onFieldDropped: EmitType<FieldDroppedEventArgs>;

    /**
     * It triggers before a field drops into any axis.
     *
     * @event fieldDrop
     */
    @Event()
    public fieldDrop: EmitType<FieldDropEventArgs>;

    /**
     * It triggers when a field drag (move) starts.
     *
     * @event fieldDragStart
     */
    @Event()
    public fieldDragStart: EmitType<FieldDragStartEventArgs>;

    /**
     * It triggers when the pivot table rendered.
     *
     * @event dataBound
     */
    @Event()
    public dataBound: EmitType<unknown>;

    /**
     * It triggers when the pivot table component is created.
     *
     * @event created
     */
    @Event()
    public created: EmitType<unknown>;

    /**
     * It triggers when pivot table component getting destroyed.
     *
     * @event destroyed
     */
    @Event()
    public destroyed: EmitType<unknown>;

    /**
     * It allows to set properties for exporting.
     *
     * @event beforeExport
     */
    @Event()
    public beforeExport: EmitType<BeforeExportEventArgs>;

    /**
     * It triggers when exporting to PDF, Excel, or CSV is complete
     *
     * @event exportComplete
     */
    @Event()
    public exportComplete: EmitType<ExportCompleteEventArgs>

    /**
     * It allows to do changes before applying the conditional formatting.
     *
     * @event conditionalFormatting
     */
    @Event()
    public conditionalFormatting: EmitType<IConditionalFormatSettings>;

    /**
     * It triggers before the filtering applied.
     *
     * @event memberFiltering
     */
    @Event()
    public memberFiltering: EmitType<MemberFilteringEventArgs>;

    /**
     * It triggers when a cell is clicked in the pivot table.
     *
     * @event cellClick
     */
    @Event()
    public cellClick: EmitType<CellClickEventArgs>;

    /**
     * It triggers when a value cell is clicked in the pivot table for Drill-Through.
     *
     * @event drillThrough
     */
    @Event()
    public drillThrough: EmitType<DrillThroughEventArgs>;

    /**
     * It triggers when editing is made in the raw data of pivot table.
     *
     * @event editCompleted
     */
    @Event()
    public editCompleted: EmitType<EditCompletedEventArgs>;

    /**
     * It triggers when a value cell is clicked in the pivot table for Editing.
     *
     * @event beginDrillThrough
     */
    @Event()
    public beginDrillThrough: EmitType<BeginDrillThroughEventArgs>;

    /**
     * It triggers when a hyperlink cell is clicked in the pivot table.
     *
     * @event hyperlinkCellClick
     */
    @Event()
    public hyperlinkCellClick: EmitType<HyperCellClickEventArgs>;

    /**
     * It triggers before a cell selected in pivot table.
     *
     * @event cellSelecting
     */
    @Event()
    public cellSelecting: EmitType<PivotCellSelectedEventArgs>;

    /**
     * It triggers before the header to be either expanded or collapsed in the pivot table.
     *
     * @event drill
     */
    @Event()
    public drill: EmitType<DrillArgs>;

    /**
     * It triggers when a cell got selected in the pivot table.
     *
     * @event cellSelected
     */
    @Event()
    public cellSelected: EmitType<PivotCellSelectedEventArgs>;

    /**
     * It triggers when the pivot chart series are created.
     *
     * @event chartSeriesCreated
     */
    @Event()
    public chartSeriesCreated: EmitType<ChartSeriesCreatedEventArgs>;

    /**
     * It allows to change the each cell value during engine populating.
     *
     * @event aggregateCellInfo
     * @deprecated
     */
    @Event()
    public aggregateCellInfo: EmitType<AggregateEventArgs>;

    /**
     * It allows to identify whether the field list updated or not.
     *
     * @event fieldListRefreshed
     */
    @Event()
    public fieldListRefreshed: EmitType<FieldListRefreshedEventArgs>;

    /**
     * It triggers before member editor dialog opens.
     *
     * @event memberEditorOpen
     */
    @Event()
    public memberEditorOpen: EmitType<MemberEditorOpenEventArgs>;

    /**
     * It triggers before a calculated field created/edited during runtime.
     *
     * @event calculatedFieldCreate
     */
    @Event()
    public calculatedFieldCreate: EmitType<CalculatedFieldCreateEventArgs>;

    /**
     * It triggers before number format is applied to specific field during runtime.
     *
     * @event numberFormatting
     */
    @Event()
    public numberFormatting: EmitType<NumberFormattingEventArgs>;

    /**
     * It triggers before aggregate type context menu opens.
     *
     * @event aggregateMenuOpen
     */
    @Event()
    public aggregateMenuOpen: EmitType<AggregateMenuOpenEventArgs>;

    /**
     * It triggers before removing the field from any axis during runtime.
     *
     * @event fieldRemove
     */
    @Event()
    public fieldRemove: EmitType<FieldRemoveEventArgs>;

    /**
     * It triggers before service get invoked from client.
     *
     * @event beforeServiceInvoke
     */
    @Event()
    public beforeServiceInvoke: EmitType<BeforeServiceInvokeEventArgs>;

    /**
     * It triggers after the response is returned from the service.
     *
     * @event afterServiceInvoke
     */
    @Event()
    public afterServiceInvoke: EmitType<AfterServiceInvokeEventArgs>;

    /**
     * Triggers when a UI action begins in the Pivot Table.
     * This event is raised at the start of user-driven operations such as drill down/up, value sorting,
     * toolbar interactions, grouping bar actions, and field list actions (sorting, filtering, editing calculated fields, and changing aggregate types).
     * It also includes CRUD operations during editing, grouping UI actions (date, number, and custom grouping),
     * context menu actions (drill, sorting, exporting, drill-through, and aggregation),
     * pager actions (page navigation and page size changes), field list TreeView sorting,
     * value field settings dialog interactions, pivot chart drilling (drill down/up from chart),
     * defer layout updates (enable/disable), and additional toolbar options
     * (subtotals, grand totals, chart type settings, multiple axes, and chart legends).
     *
     * @event actionBegin
     */
    @Event()
    public actionBegin: EmitType<PivotActionBeginEventArgs>;

    /**
     * Triggers when a UI action in the Pivot Table is successfully completed.
     * This event is raised after user-driven operations such as drill down/up, value sorting,
     * toolbar interactions, grouping bar actions, and field list actions (sorting, filtering, editing calculated fields, and changing aggregate types).
     * It also includes CRUD operations during editing, grouping UI actions (date, number, and custom grouping),
     * context menu actions (drill, sorting, exporting, drill-through, and aggregation),
     * pager actions (page navigation and page size changes), field list TreeView sorting,
     * value field settings dialog interactions, pivot chart drilling (drill down/up from chart),
     * defer layout updates (enable/disable), and additional toolbar options
     * (subtotals, grand totals, chart type settings, multiple axes, and chart legends).
     *
     * @event actionComplete
     */
    @Event()
    public actionComplete: EmitType<PivotActionCompleteEventArgs>;

    /**
     * Triggers when a UI action in the Pivot Table fails to complete successfully.
     * This event is raised if any user-driven operation such as drill down/up, value sorting,
     * toolbar interactions, grouping bar actions, and field list actions (sorting, filtering, editing calculated fields, and changing aggregate types),
     * CRUD operations during editing, grouping UI actions (date, number, and custom grouping),
     * context menu actions (drill, sorting, exporting, drill-through, and aggregation),
     * pager actions (page navigation and page size changes), field list TreeView sorting,
     * value field settings dialog interactions, pivot chart drilling (drill down/up from chart),
     * defer layout updates (enable/disable), or additional toolbar options
     * (subtotals, grand totals, chart type settings, multiple axes, and chart legends)
     * do not complete successfully.
     *
     * @event actionFailure
     */
    @Event()
    public actionFailure: EmitType<PivotActionFailureEventArgs>;

    /** @hidden */
    public destroyEngine: boolean = false;

    /**
     * It triggers before the sorting performed.
     *
     * @event onHeadersSort
     */
    @Event()
    public onHeadersSort: EmitType<HeadersSortEventArgs>;

    /**
     * Event triggered before a WebMCP tool is executed.
     * This event allows you to inspect, modify, or cancel tool execution.
     *
     * @event beforeWebMcpToolExecute
     */
    @Event()
    public beforeWebMcpToolExecute: EmitType<WebMcpToolExecuteEventArgs>;

    /**
     * Constructor for creating the widget
     *
     * @param  {PivotViewModel} options - options.
     * @param  {string|HTMLElement} element - element.
     */
    constructor(options?: PivotViewModel, element?: string | HTMLElement) {
        super(options, <HTMLElement | string>element);
        this.pivotView = this;
        setValue('mergePersistData', this.mergePersistPivotData, this);
    }

    /**
     * To provide the array of modules needed for control rendering
     *
     * @returns {ModuleDeclaration[]} - return.
     * @hidden
     */

    public requiredModules(): ModuleDeclaration[] {
        const modules: ModuleDeclaration[] = [];
        if (this.gridSettings.layout === 'Flat' || (this.flatLayoutModule && this.flatLayoutModule.active)) {
            modules.push({ args: [this], member: 'flatLayout' });
        }
        if (this.showGroupingBar) {
            modules.push({ args: [this], member: 'groupingBar' });
        }
        if (this.allowConditionalFormatting) {
            modules.push({ args: [this], member: 'conditionalFormatting' });
        }
        if (this.allowNumberFormatting) {
            modules.push({ args: [this], member: 'numberFormatting' });
        }
        if (this.allowCalculatedField) {
            modules.push({ args: [this], member: 'calculatedField' });
        }
        if (this.showToolbar && (this.toolbar.length > 0 || this.toolbarTemplate)) {
            modules.push({ args: [this], member: 'toolbar' });
        }
        if (this.showFieldList) {
            modules.push({ args: [this], member: 'fieldList' });
        }
        if (this.allowExcelExport || this.gridSettings.layout === 'Flat' && this.flatSettings.allowExcelExport) {
            modules.push({ args: [this], member: 'excelExport' });
        }
        if (this.allowPdfExport || this.gridSettings.layout === 'Flat' && this.flatSettings.allowPdfExport) {
            modules.push({ args: [this], member: 'pdfExport' });
        }
        if (this.allowHtmlExport || this.allowImageExport) {
            modules.push({ args: [this], member: 'htmlExport' });
        }
        if (this.enableVirtualization) {
            modules.push({ args: [this], member: 'virtualscroll' });
        }
        if (this.allowGrouping) {
            modules.push({ args: [this], member: 'grouping' });
        }
        if (this.allowDrillThrough || (this.editSettings && this.editSettings.allowEditing)) {
            modules.push({ args: [this], member: 'drillThrough' });
        }
        if (this.enablePaging) {
            modules.push({ args: [this], member: 'pager' });
        }
        if (this.enableWebMcp) {
            modules.push({ args: [this], member: 'WebMcpPivotView' });
        }
        return modules;
    }

    /**
     *
     * For internal use only - Initializing internal properties;
     *
     * @private
     */

    protected preRender(): void {
        if (this.dataSourceSettings && this.dataSourceSettings.providerType === 'SSAS') {
            this.dataType = 'olap';
            this.olapEngineModule = new OlapEngine();
        } else {
            this.dataType = 'pivot';
            this.engineModule = new PivotEngine();
        }
        this.isAdaptive = Browser.isDevice as boolean;
        if (Browser.isIE || Browser.info.name === 'edge') {
            this.scrollerBrowserLimit = 1500000;
        } else if (Browser.info.name === 'chrome') {
            this.scrollerBrowserLimit = 15000000;
        }
        this.isTouchMode = closest(this.element, '.e-bigger') ? true : false;
        if (this.isAngular && !isNullOrUndefined(this.element.closest('mat-dialog-container'))) {
            this.isModalDialog = true;
        }
        this.initProperties();
        this.renderToolTip();
        this.keyboardModule = new KeyboardInteraction(this);
        this.contextMenuModule = new PivotContextMenu(this);
        this.globalize = new Internationalization(this.locale);
        if (this.showFieldList || this.showGroupingBar || this.allowNumberFormatting || this.allowCalculatedField ||
            (this.toolbar && this.showToolbar) || this.allowGrouping || this.gridSettings.contextMenuItems || this.allowDrillThrough) {
            this.commonModule = new Common(this);
        }
        if (this.chartSettings.enableExport && (this.displayOption.view === 'Both' || this.displayOption.view === 'Chart')) {
            this.chartExportModule = new ChartExport(this);
        }
        if (this.maxNodeLimitInMemberEditor <= 0) {
            this.maxNodeLimitInMemberEditor = 1;
        }
        this.defaultLocale = Object.assign({}, events.defaultLocale);
        this.localeObj = new L10n(this.getModuleName(), this.defaultLocale, this.locale);
        this.renderContextMenu();
        this.isDragging = false;
        this.pivotDeferLayoutUpdate = isNullOrUndefined(this.pivotDeferLayoutUpdate) ? this.allowDeferLayoutUpdate :
            this.pivotDeferLayoutUpdate;
        this.addInternalEvents();
        //setCurrencyCode(this.currencyCode);
    }

    private onBeforeTooltipOpen(args: TooltipEventArgs): void {
        args.element.classList.add('e-pivottooltipwrap');
    }

    private renderToolTip(): void {
        if (this.showTooltip) {
            if (this.tooltipTemplate) {
                this.tooltip = new Tooltip({
                    target: 'td.e-valuescontent',
                    cssClass: 'e-pivottooltiptemplate' + (this.cssClass ? (' ' + this.cssClass) : ''),
                    showTipPointer: false,
                    position: 'BottomRight',
                    mouseTrail: true,
                    enableRtl: this.enableRtl,
                    locale: this.locale,
                    enableHtmlSanitizer: this.enableHtmlSanitizer,
                    beforeRender: this.setToolTip.bind(this),
                    beforeOpen: this.onBeforeTooltipOpen
                });
            } else {
                this.tooltip = new Tooltip({
                    target: 'td.e-valuescontent',
                    cssClass: this.cssClass,
                    showTipPointer: false,
                    position: 'BottomRight',
                    mouseTrail: true,
                    enableRtl: this.enableRtl,
                    locale: this.locale,
                    enableHtmlSanitizer: this.enableHtmlSanitizer,
                    beforeRender: this.setToolTip.bind(this),
                    beforeOpen: this.onBeforeTooltipOpen
                });
            }
            this.tooltip.isStringTemplate = true;
            this.tooltip.isAngular = this.isModalDialog;
            this.tooltip.appendTo(this.element);
        } else if (this.tooltip) {
            this.tooltip.destroy();
        }
    }

    /** @hidden */

    public renderContextMenu(): void {
        if (this.gridSettings.contextMenuItems || (this.allowGrouping && this.dataType === 'pivot')) {
            const conmenuItems: ContextMenuItemModel[] = [];
            const groupItems: ContextMenuItemModel[] = [];
            const customItems: ContextMenuItemModel[] = [];
            const exportItems: ContextMenuItemModel[] = [];
            const aggItems: ContextMenuItemModel[] = [];
            const expItems: ContextMenuItemModel[] = [];
            let aggregateItems: ContextMenuItemModel[] = [];
            if (this.gridSettings.contextMenuItems) {
                for (const item of this.gridSettings.contextMenuItems) {
                    if (typeof item === 'string' && this.getDefaultItems().indexOf(item) !== -1) {
                        if ((item as string).toString().toLowerCase().indexOf('aggregate') !== -1 && this.dataType === 'pivot') {
                            aggregateItems = [
                                { text: this.localeObj.getConstant('Sum') }
                            ];
                            const aggregateGroup: ContextMenuItemModel = this.buildDefaultItems('Aggregate');
                            aggregateGroup.items = aggregateItems;
                            aggItems.push(aggregateGroup);
                        } else if ((item as string).toString().toLowerCase().indexOf('export') !== -1) {
                            exportItems.push(this.buildDefaultItems(item));
                        } else {
                            conmenuItems.push(this.buildDefaultItems(item));
                        }
                    } else if (typeof item !== 'string') {
                        customItems.push(item);
                    }
                }
            }
            if (this.allowGrouping && this.dataType === 'pivot') {
                if (!this.getFieldByID(this.element.id + '_custom_group', this.gridSettings.contextMenuItems)) {
                    groupItems.push(this.buildDefaultItems('Group'));
                }
                if (!this.getFieldByID(this.element.id + '_custom_ungroup', this.gridSettings.contextMenuItems)) {
                    groupItems.push(this.buildDefaultItems('Ungroup'));
                }
            }
            if (exportItems.length > 0) {
                const exportGroupItems: ContextMenuItemModel = this.buildDefaultItems('export');
                exportGroupItems.items = exportItems;
                expItems.push(exportGroupItems);
            }
            const contextMenuItems: PivotTableContextMenuItem[] | ContextMenuItemModel[] = [];
            Array.prototype.push.apply(contextMenuItems, aggItems);
            Array.prototype.push.apply(contextMenuItems, conmenuItems);
            Array.prototype.push.apply(contextMenuItems, groupItems);
            Array.prototype.push.apply(contextMenuItems, expItems);
            Array.prototype.push.apply(contextMenuItems, customItems);
            this.setProperties({ gridSettings: { contextMenuItems: contextMenuItems } }, true);
        }
    }

    private getFieldByID(id: string, fields: PivotTableContextMenuItem[] | ContextMenuItemModel[])
        : PivotTableContextMenuItem | ContextMenuItemModel {
        return new DataManager({ json: fields }).executeLocal(new Query().where('id', 'equal', id))[0] as PivotTableContextMenuItem | ContextMenuItemModel;
    }

    /**
     *
     * @hidden
     *
     */

    public getAllSummaryType(): AggregateTypes[] {
        return ['Sum', 'Count', 'DistinctCount', 'Product', 'Min', 'Max', 'Avg', 'Median', 'Index',
            'PopulationVar', 'SampleVar', 'PopulationStDev', 'SampleStDev', 'RunningTotals', 'PercentageOfRunningTotals', 'PercentageOfGrandTotal',
            'PercentageOfColumnTotal', 'PercentageOfRowTotal', 'PercentageOfParentColumnTotal', 'PercentageOfParentRowTotal',
            'DifferenceFrom', 'PercentageOfDifferenceFrom', 'PercentageOfParentTotal'];
    }
    private getDefaultItems(): string[] {
        return ['Drillthrough', 'Expand',
            'Collapse', 'Pdf Export', 'Excel Export', 'Csv Export', 'Sort Ascending', 'Sort Descending',
            'Aggregate', 'CalculatedField'];
    }
    private buildDefaultItems(item: string): ContextMenuItemModel {
        let menuItem: ContextMenuItemModel;
        switch (item) {
        case 'Aggregate':
            menuItem = {
                text: this.localeObj.getConstant('aggregate'), target: 'th.e-valuesheader,td.e-valuescontent,.e-stot.e-rowsheader',
                id: this.element.id + '_aggregate'
            };
            break;
        case 'CalculatedField':
            menuItem = {
                text: this.localeObj.getConstant('CalculatedField'), target: 'td.e-valuescontent',
                id: this.element.id + '_CalculatedField'
            };
            break;
        case 'Drillthrough':
            menuItem = {
                text: this.localeObj.getConstant('drillThrough'), target: 'td.e-valuescontent',
                id: this.element.id + '_drillthrough_menu', iconCss: cls.PIVOTVIEW_GRID + ' ' + cls.ICON
            };
            break;
        case 'export':
            menuItem = {
                text: this.localeObj.getConstant('export'), target: 'td.e-valuescontent',
                id: this.element.id + '_exporting', iconCss: cls.PIVOTVIEW_EXPORT + ' ' + cls.ICON
            };
            break;
        case 'Pdf Export':
            menuItem = {
                text: this.localeObj.getConstant('pdf'), id: this.element.id + '_pdf',
                iconCss: cls.GRID_PDF_EXPORT + ' ' + cls.ICON
            };
            break;
        case 'Excel Export':
            menuItem = {
                text: this.localeObj.getConstant('excel'), id: this.element.id + '_excel',
                iconCss: cls.GRID_EXCEL_EXPORT + ' ' + cls.ICON
            };
            break;
        case 'Csv Export':
            menuItem = {
                text: this.localeObj.getConstant('csv'), id: this.element.id + '_csv',
                iconCss: cls.GRID_CSV_EXPORT + ' ' + cls.ICON
            };
            break;
        case 'Expand':
            menuItem = {
                text: this.localeObj.getConstant('expand'), target: 'td.e-rowsheader,.e-columnsheader',
                id: this.element.id + '_expand', iconCss: cls.PIVOTVIEW_EXPAND + ' ' + cls.ICON
            };
            break;
        case 'Collapse':
            menuItem = {
                text: this.localeObj.getConstant('collapse'), target: 'td.e-rowsheader,.e-columnsheader',
                id: this.element.id + '_collapse', iconCss: cls.PIVOTVIEW_COLLAPSE + ' ' + cls.ICON
            };
            break;
        case 'Sort Ascending':
            menuItem = {
                text: this.localeObj.getConstant('ascending'), target: 'th.e-valuesheader,.e-stot',
                id: this.element.id + '_sortasc', iconCss: cls.ICON_ASC + ' ' + cls.ICON
            };
            break;
        case 'Sort Descending':
            menuItem = {
                text: this.localeObj.getConstant('descending'), target: 'th.e-valuesheader,.e-stot',
                id: this.element.id + '_sortdesc', iconCss: cls.ICON_DESC + ' ' + cls.ICON
            };
            break;
        case 'Group':
            menuItem = {
                text: this.localeObj.getConstant('group'), target: 'td.e-rowsheader,.e-columnsheader',
                id: this.element.id + '_custom_group', iconCss: cls.PIVOTVIEW_GROUP + ' ' + cls.ICON
            };
            break;
        case 'Ungroup':
            menuItem = {
                text: this.localeObj.getConstant('unGroup'), target: 'td.e-rowsheader,.e-columnsheader',
                id: this.element.id + '_custom_ungroup', iconCss: cls.PIVOTVIEW_UN_GROUP + ' ' + cls.ICON
            };
            break;
        }
        this.defaultItems[item as string] = {
            text: menuItem.text, id: menuItem.id,
            target: menuItem.target, iconCss: menuItem.iconCss
        };
        return this.defaultItems[item as string];
    }

    private initProperties(): void {
        this.isTabular = this.gridSettings.layout === 'Tabular' ? true : false;
        this.pivotRefresh = Component.prototype.refresh;
        this.minHeight = isNullOrUndefined(this.minHeight) ? 300 : (this.minHeight < 10 ? 10 : this.minHeight);
        this.isScrolling = false;
        this.allowServerDataBinding = false;
        this.isStaticRefresh = false;
        this.setProperties({ pivotValues: [] }, true);
        this.allowServerDataBinding = true;
        this.scrollPosObject = {
            vertical: 0, horizontal: 0, verticalSection: 0,
            horizontalSection: 0, top: 0, left: 0, scrollDirection: { direction: '', position: 0 }
        };
        this.queryCellInfo = this.gridSettings.queryCellInfo ? this.gridSettings.queryCellInfo : undefined;
        this.headerCellInfo = this.gridSettings.headerCellInfo ? this.gridSettings.headerCellInfo : undefined;
        this.resizing = this.gridSettings.resizing ? this.gridSettings.resizing : undefined;
        this.resizeStop = this.gridSettings.resizeStop ? this.gridSettings.resizeStop : undefined;
        this.pdfHeaderQueryCellInfo = this.gridSettings.pdfHeaderQueryCellInfo ? this.gridSettings.pdfHeaderQueryCellInfo : undefined;
        this.pdfQueryCellInfo = this.gridSettings.pdfQueryCellInfo ? this.gridSettings.pdfQueryCellInfo : undefined;
        this.excelHeaderQueryCellInfo = this.gridSettings.excelHeaderQueryCellInfo ? this.gridSettings.excelHeaderQueryCellInfo : undefined;
        this.excelQueryCellInfo = this.gridSettings.excelQueryCellInfo ? this.gridSettings.excelQueryCellInfo : undefined;
        this.columnDragStart = this.gridSettings.columnDragStart ? this.gridSettings.columnDragStart : undefined;
        this.columnDrag = this.gridSettings.columnDrag ? this.gridSettings.columnDrag : undefined;
        this.columnDrop = this.gridSettings.columnDrop ? this.gridSettings.columnDrop : undefined;
        this.beforeColumnsRender = this.gridSettings.columnRender ? this.gridSettings.columnRender : undefined;
        this.selected = this.gridSettings.cellSelected ? this.gridSettings.cellSelected : undefined;
        this.selecting = this.gridSettings.cellSelecting ? this.gridSettings.cellSelecting : undefined;
        this.cellDeselected = this.gridSettings.cellDeselected ? this.gridSettings.cellDeselected : undefined;
        this.rowSelected = this.gridSettings.rowSelected ? this.gridSettings.rowSelected : undefined;
        this.rowDeselected = this.gridSettings.rowDeselected ? this.gridSettings.rowDeselected : undefined;
        this.chartTooltipRender = this.chartSettings.tooltipRender ? this.chartSettings.tooltipRender : undefined;
        this.chartLegendClick = this.chartSettings.legendClick ? this.chartSettings.legendClick : undefined;
        this.chartLoaded = this.chartSettings.loaded ? this.chartSettings.loaded : undefined;
        this.chartLoad = this.chartSettings.load ? this.chartSettings.load : undefined;
        this.chartResized = this.chartSettings.resized ? this.chartSettings.resized : undefined;
        this.chartAxisLabelRender = this.chartSettings.axisLabelRender ? this.chartSettings.axisLabelRender : undefined;
        this.multiLevelLabelClick = this.chartSettings.multiLevelLabelClick ? this.chartSettings.multiLevelLabelClick : undefined;
        this.chartPointClick = this.chartSettings.pointClick ? this.chartSettings.pointClick : undefined;
        this.contextMenuClick = this.gridSettings.contextMenuClick ? this.gridSettings.contextMenuClick : undefined;
        this.contextMenuOpen = this.gridSettings.contextMenuOpen ? this.gridSettings.contextMenuOpen : undefined;
        this.beforePdfExport = this.gridSettings.beforePdfExport ? this.gridSettings.beforePdfExport : undefined;
        this.beforeExcelExport = this.gridSettings.beforeExcelExport ? this.gridSettings.beforeExcelExport : undefined;
        this.chartBeforePrint = this.chartSettings.beforePrint ? this.chartSettings.beforePrint : undefined;
        this.animationComplete = this.chartSettings.animationComplete ? this.chartSettings.animationComplete : undefined;
        this.legendRender = this.chartSettings.legendRender ? this.chartSettings.legendRender : undefined;
        this.textRender = this.chartSettings.textRender ? this.chartSettings.textRender : undefined;
        this.pointRender = this.chartSettings.pointRender ? this.chartSettings.pointRender : undefined;
        this.seriesRender = this.chartSettings.seriesRender ? this.chartSettings.seriesRender : undefined;
        this.chartMouseMove = this.chartSettings.chartMouseMove ? this.chartSettings.chartMouseMove : undefined;
        this.chartMouseClick = this.chartSettings.chartMouseClick ? this.chartSettings.chartMouseClick : undefined;
        this.pointMove = this.chartSettings.pointMove ? this.chartSettings.pointMove : undefined;
        this.chartMouseLeave = this.chartSettings.chartMouseLeave ? this.chartSettings.chartMouseLeave : undefined;
        this.chartMouseDown = this.chartSettings.chartMouseDown ? this.chartSettings.chartMouseDown : undefined;
        this.chartMouseUp = this.chartSettings.chartMouseUp ? this.chartSettings.chartMouseUp : undefined;
        this.dragComplete = this.chartSettings.dragComplete ? this.chartSettings.dragComplete : undefined;
        this.zoomComplete = this.chartSettings.zoomComplete ? this.chartSettings.zoomComplete : undefined;
        this.scrollStart = this.chartSettings.scrollStart ? this.chartSettings.scrollStart : undefined;
        this.scrollEnd = this.chartSettings.scrollEnd ? this.chartSettings.scrollEnd : undefined;
        this.scrollChanged = this.chartSettings.scrollChanged ? this.chartSettings.scrollChanged : undefined;
        this.multiLevelLabelRender = this.chartSettings.multiLevelLabelRender ? this.chartSettings.multiLevelLabelRender : undefined;
        if (this.gridSettings.rowHeight === null) {
            if (this.isTouchMode) {
                this.setProperties({ gridSettings: { rowHeight: 36 } }, true);
            } else {
                this.setProperties({ gridSettings: { rowHeight: this.isAdaptive ? 36 : 30 } }, true);
            }

        }
        this.element.style.height = '100%';
        if (this.enableVirtualization) {
            this.updatePageSettings(true);
        }
        this.isCellBoxMultiSelection = this.gridSettings.allowSelection &&
            this.gridSettings.selectionSettings.cellSelectionMode === 'Box' &&
            this.gridSettings.selectionSettings.mode === 'Cell' && this.gridSettings.selectionSettings.type === 'Multiple';
        if (this.allowGrouping && !this.isCellBoxMultiSelection) {
            this.isCellBoxMultiSelection = true;
            this.setProperties({ gridSettings: { allowSelection: true, selectionSettings: { cellSelectionMode: 'Box', mode: 'Cell', type: 'Multiple' } } }, true);
        }
        if (this.displayOption.view !== 'Table') {
            this.pivotChartModule = new PivotChart(this);
        }
        this.currentView = this.currentView ? this.currentView : (this.displayOption.view === 'Both' ?
            this.displayOption.primary : this.displayOption.view);
        if (this.dataType === 'pivot' && this.dataSourceSettings.mode !== 'Server' &&
            !isNullOrUndefined(this.dataSourceSettings.valueSortSettings.headerText)
			&& this.dataSourceSettings.valueSortSettings.headerText !== '') {
            let valueSortSettings: IValueSortSettings;
            if (this.dataSourceSettings.valueAxis === 'column') {
                valueSortSettings = { columnHeaderText: this.dataSourceSettings.valueSortSettings.headerText,
                    columnSortOrder: this.dataSourceSettings.valueSortSettings.sortOrder };
            } else if (this.dataSourceSettings.valueAxis === 'row') {
                valueSortSettings = { rowHeaderText: this.dataSourceSettings.valueSortSettings.headerText,
                    rowSortOrder: this.dataSourceSettings.valueSortSettings.sortOrder };
            }
            this.setProperties({ dataSourceSettings: { valueSortSettings: valueSortSettings } }, true);
        }
    }

    /**
     *
     * @hidden
     *
     */

    public updatePageSettings(isInit: boolean): void {
        if (this.enableVirtualization) {
            let colValues: number = 1; let rowValues: number = 1;
            if (this.dataSourceSettings.values.length > 1 && this.dataType === 'pivot') {
                if (this.dataSourceSettings.valueAxis === 'row') {
                    rowValues = this.dataSourceSettings.values.length;
                } else {
                    colValues = this.dataSourceSettings.values.length;
                }
            }
            let heightAsNumber: number = this.getHeightAsNumber();
            if (isNaN(heightAsNumber)) {
                heightAsNumber = this.element.offsetHeight;
            }
            this.pageSettings = {
                currentColumnPage: isInit ? 1 : this.pageSettings.currentColumnPage,
                currentRowPage: isInit ? 1 : this.pageSettings.currentRowPage,
                columnPageSize: Math.ceil((Math.floor((this.getWidthAsNumber()) /
                    this.gridSettings.columnWidth) - 1) / colValues),
                rowPageSize: Math.ceil(Math.floor((heightAsNumber) / this.gridSettings.rowHeight) / rowValues)
            };
        }
    }

    /**
     * Initialize the control rendering
     *
     * @returns {void}
     * @hidden
     */
    public render(): void {
        initializeTelemetry('PivotTable');
        this.loadData();
        if (this.enableWebMcp) {
            const settings: PivotViewWebMcpSettingsModel = this.webMcpSettings || {};
            this.notify(registerWebMcpTools, { prefix: settings.name, tools: settings.tools, exposedTo: settings.exposedTo });
        }
    }

    private loadData(): void {
        if (this.dataSourceSettings.formatSettings.length > 0) {
            const formatfield: FormatSettingsModel[] = this.dataSourceSettings.formatSettings;
            for (let i: number = 0; i < formatfield.length; i++) {
                if ((!isNullOrUndefined(formatfield[i as number].maximumFractionDigits) || !isNullOrUndefined(formatfield[i as number].minimumFractionDigits)) && formatfield[i as number].format.match(/^(P|N|C|P[0-9]|C[0-9]|N[0-9])$/g) === null) {
                    formatfield[i as number].maximumFractionDigits = undefined;
                    formatfield[i as number].minimumIntegerDigits = undefined;
                }
            }
        }
        if (this.dataType === 'pivot' && this.dataSourceSettings.url && this.dataSourceSettings.url !== '') {
            if (this.dataSourceSettings.mode === 'Server') {
                this.guid = PivotUtil.generateUUID();
                this.initialLoad();
                if (this.displayOption.view !== 'Chart') {
                    this.renderEmptyGrid();
                } else {
                    this.refreshData();
                }
                this.showWaitingPopup();
            } else {
                const request: Fetch = new Fetch(this.dataSourceSettings.url, 'GET');
                request.send().then((response: Response) => typeof (response) === 'string' ? response : response.text())
                    .then(this.onReadyStateChange.bind(this))
                    .catch((error: Error | Response) => {
                        const status: number = typeof (error as Response).status === 'number' ?
                            (error as Response).status : 0;
                        const message: string = status ?
                            'Unable to load CSV URL "' + this.dataSourceSettings.url + '" (HTTP ' + status + ').' :
                            'Unable to load CSV URL "' + this.dataSourceSettings.url + '".';
                        this.actionFailureMethod(new Error(message));
                    });
            }
        } else {
            this.initialLoad();
        }
    }

    private async blobToString(blob: Promise<Response>): Promise<string> {
        const response: Response = await blob;
        return response.text();
    }

    private onSuccess(excelExportProperties: ExcelExportProperties): void {
        if (this.request.readyState === XMLHttpRequest.DONE) {
            this.isServerWaitingPopup = true;
            if (this.currentAction === 'onExcelExport' || this.currentAction === 'onCsvExport' ||
                this.currentAction === 'onPivotExcelExport' || this.currentAction === 'onPivotCsvExport') {
                if (this.request.status === 200) {
                    const buffer: Blob | Promise<{ blobData: Blob }> = this.request.response;
                    excelExportProperties = isNullOrUndefined(excelExportProperties) ? {} : excelExportProperties;
                    const fileName: string = isNullOrUndefined(excelExportProperties.fileName) ? (this.currentAction === 'onExcelExport' || this.currentAction === 'onPivotExcelExport' ? 'default.xlsx' : 'default.csv') : excelExportProperties.fileName;
                    if (!this.isBlobData) {
                        Save.save(fileName, buffer as Blob);
                    }
                    const exportCompleteEventArgs: ExportCompleteEventArgs = {
                        type: this.currentAction === 'onExcelExport' || this.currentAction === 'onPivotExcelExport' ? 'xlsx' : 'csv',
                        promise: this.isBlobData ? (buffer as Promise<{ blobData: Blob }>) : null
                    };
                    this.isBlobData = false;
                    this.trigger(events.exportComplete, exportCompleteEventArgs);
                    this.triggerAfterServiceInvoke();
                }
                else {
                    this.blobToString(this.request.response).then((result: string) => {
                        this.triggerAfterServiceInvoke(result);
                    });
                }
            } else {
                try {
                    this.triggerAfterServiceInvoke();
                    const engine: ServerEngineResponse = JSON.parse(this.request.responseText);
                    if (this.currentAction === 'fetchFieldMembers') {
                        const currentMembers: { [key: string]: ServerFieldMember } = JSON.parse(engine.members);
                        const dateMembers: IAxisSet[] = [];
                        const members: PivotEngine['fieldList'][string]['members'] = {};
                        const isDateField: boolean = PivotUtil.isDateField(engine.memberName as string, this.engineModule as PivotEngine);
                        const isNumberType: boolean = this.engineModule.fieldList[engine.memberName].type === 'number';
                        const keys: string[] = Object.keys(currentMembers);
                        for (let i: number = 0, j: number = keys.length; i < j; i++) {
                            const values: {
                                Name?: string;
                                Caption?: string;
                                Index?: number[];
                                Ordinal?: number;
                                IsDrilled?: boolean;
                            } = currentMembers[keys[i as number] as string];
                            const formattedValue: IAxisSet = isDateField ?
                                this.engineModule.getFormattedValue(values.Name as string, engine.memberName) :
                                { formattedText: values.Caption };
                            members[keys[i as number] as string] = {
                                index: values.Index, ordinal: values.Ordinal,
                                isDrilled: values.IsDrilled, caption: formattedValue.formattedText
                            };
                            dateMembers.push({
                                formattedText: formattedValue.formattedText,
                                actualText: isDateField ? formattedValue.actualText : isNumberType ?
                                    (!isNaN(Number(values.Name)) ? Number(values.Name) : values.Name) : values.Name
                            });
                        }
                        this.engineModule.fieldList[engine.memberName].members = members;
                        this.engineModule.fieldList[engine.memberName].dateMember = dateMembers;
                        if (this.showGroupingBar) {
                            this.pivotButtonModule.updateFilterEvents();
                        } else {
                            this.pivotFieldListModule.pivotButtonModule.updateFilterEvents();
                        }
                    } else if (this.currentAction === 'fetchRawData') {
                        this.applyServerRawData(engine);

                    } else {
                        this.applyServerEngineData(engine);

                    }
                } catch (error) {
                    this.engineModule.pivotValues = [];
                }
                if (this.currentAction === 'onScroll') {
                    if (this.scrollDirection === 'vertical') {
                        const rowValues: number = this.dataSourceSettings.valueAxis === 'row' ? this.dataSourceSettings.values.length : 1;
                        const exactSize: number = (this.pageSettings.rowPageSize * rowValues * this.gridSettings.rowHeight);
                        const exactPage: number = Math.ceil(this.engineModule.rowStartPos / (this.pageSettings.rowPageSize * rowValues));
                        const pos: number = exactSize * exactPage -
                            (this.engineModule.rowFirstLvl * rowValues * this.gridSettings.rowHeight);
                        this.scrollPosObject.verticalSection = pos;
                    } else if (this.scrollDirection === 'horizondal') {
                        const colValues: number = this.dataSourceSettings.valueAxis === 'column' ? this.dataSourceSettings.values.length : 1;
                        const exactSize: number = (this.pageSettings.columnPageSize * colValues * this.gridSettings.columnWidth);
                        const exactPage: number = Math.ceil(this.engineModule.colStartPos / (this.pageSettings.columnPageSize * colValues));
                        const pos: number = exactSize * exactPage -
                            (this.engineModule.colFirstLvl * colValues * this.gridSettings.columnWidth);
                        this.scrollPosObject.horizontalSection = pos;
                    }
                }
                if (this.currentAction !== 'fetchFieldMembers' && this.currentAction !== 'fetchRawData') {
                    this.initEngine();
                    if (this.calculatedFieldModule && this.calculatedFieldModule.isRequireUpdate) {
                        this.calculatedFieldModule.endDialog();
                        this.calculatedFieldModule.isRequireUpdate = false;
                    }
                    if (this.pivotFieldListModule && this.pivotFieldListModule.calculatedFieldModule &&
                        this.pivotFieldListModule.calculatedFieldModule.isRequireUpdate) {
                        this.pivotFieldListModule.calculatedFieldModule.endDialog();
                        this.pivotFieldListModule.calculatedFieldModule.isRequireUpdate = false;
                    }
                }
            }
        }
    }

    private applyServerRawData(engine: ServerEngineResponse): void {
        const valueCaption: string = this.engineModule.fieldList[this.drillThroughValue.actualText.toString()]
            ? this.engineModule.fieldList[this.drillThroughValue.actualText.toString()].caption
            : this.drillThroughValue.actualText.toString();
        const aggType: string = this.engineModule.fieldList[this.drillThroughValue.actualText] ? this.engineModule.fieldList[this.drillThroughValue.actualText].aggregateType : '';
        const rawData: IDataSet[] = JSON.parse(engine.rawData);
        const parsedObj: { [key: string]: unknown }[] = JSON.parse(engine.indexObject);
        const indexObject: { [key: string]: unknown } = {};
        for (let len: number = 0; len < parsedObj.length; len++) {
            indexObject[parsedObj[len as number].Key as string] = parsedObj[len as number].Value;
        }
        this.drillThroughValue.indexObject = indexObject as INumberIndex;
        this.drillThroughModule.triggerDialog(
            valueCaption, aggType, rawData, this.drillThroughValue, this.drillThroughElement);
        this.hideWaitingPopup();
    }

    private applyServerEngineData(engine: ServerEngineResponse): void {
        const fList: IFieldListOptions = JSON.parse(engine.fieldList);
        if (this.engineModule.fieldList) {
            const keys: string[] = Object.keys(this.engineModule.fieldList);
            for (let i: number = 0; i < keys.length; i++) {
                if (this.engineModule.fieldList[keys[i as number]] && fList[keys[i as number]]) {
                    fList[keys[i as number]].dateMember = this.engineModule.fieldList[keys[i as number]].dateMember;
                    fList[keys[i as number]].formattedMembers =
                        this.engineModule.fieldList[keys[i as number]].formattedMembers;
                    fList[keys[i as number]].members = this.engineModule.fieldList[keys[i as number]].members;
                }
            }
        }
        this.engineModule.fieldList = fList;
        this.engineModule.fields = JSON.parse(engine.fields);
        this.engineModule.rowCount = JSON.parse(engine.pivotCount).RowCount;
        this.engineModule.columnCount = JSON.parse(engine.pivotCount).ColumnCount;
        this.engineModule.rowStartPos = JSON.parse(engine.pivotCount).RowStartPosition;
        this.engineModule.colStartPos = JSON.parse(engine.pivotCount).ColumnStartPosition;
        this.engineModule.rowFirstLvl = JSON.parse(engine.pivotCount).RowFirstLevel;
        this.engineModule.colFirstLvl = JSON.parse(engine.pivotCount).ColumnFirstLevel;
        this.engineModule.columnPageCount = JSON.parse(engine.pivotCount).ColumnPageCount;
        this.engineModule.rowPageCount = JSON.parse(engine.pivotCount).RowPageCount;
        this.engineModule.rowMaxLevel = JSON.parse(engine.pivotCount).RowMaxLevel;
        let rowPos: number;
        const pivotValues: IAxisSet[][] = JSON.parse(engine.pivotValue);
        for (let rCnt: number = 0; rCnt < pivotValues.length; rCnt++) {
            if (pivotValues[rCnt as number] && pivotValues[rCnt as number][0] && pivotValues[rCnt as number][0].axis === 'row') {
                rowPos = rCnt;
                break;
            }
        }
        this.engineModule.headerContent = PivotUtil.frameContent(pivotValues, 'header', rowPos, this);
        this.engineModule.pageSettings = this.pageSettings;
        const parsedData: IDataOptions = JSON.parse(engine.dataSourceSettings);
        if (this.dataSourceSettings.groupSettings.length > 0) {
            this.setProperties({ dataSourceSettings: { rows: parsedData.rows } }, true);
            this.setProperties({ dataSourceSettings: { columns: parsedData.columns } }, true);
            this.setProperties({ dataSourceSettings: { formatSettings: parsedData.formatSettings } }, true);
        }
        const valueSort: { [key: string]: unknown } = parsedData.valueSortSettings as { [key: string]: unknown };
        this.engineModule.valueSortSettings = {
            headerText: valueSort.headerText as string,
            headerDelimiter: valueSort.headerDelimiter as string,
            sortOrder: valueSort.sortOrder as Sorting,
            columnIndex: valueSort.columnIndex as number
        };
        this.engineModule.pivotValues = pivotValues;
        this.engineModule.isEmptyData = engine.isEmptyData;
        this.engineModule.isEngineUpdated = engine.isEngineUpdated;
        for (const value of this.dataSourceSettings.values) {
            this.engineModule.valueAxisFields[value.name] = value;
        }
        this.engineModule.globalize = !isNullOrUndefined(this.globalize) ? this.globalize : new Internationalization();
        this.engineModule.formatFields = this.engineModule.setFormattedFields(this.dataSourceSettings.formatSettings);
    }

    private triggerAfterServiceInvoke(response?: string): void {
        const params: AfterServiceInvokeEventArgs = {
            action: this.currentAction,
            response: response ? response : (typeof (this.request.response) === 'string' ?
                this.request.responseText : this.request.response)
        };
        this.trigger(events.afterServiceInvoke, params);
    }

    /** @hidden */

    public getEngine(
        action: string, drillItem?: IDrilledItem, sortItem?: ISort, aggField?: IFieldOptions, cField?: ICalculatedFields,
        filterItem?: IFilter, memberName?: string, rawDataArgs?: FetchRawDataArgs, editArgs?: UpdateRawDataArgs,
        excelExportProperties?: ExcelExportProperties, isPivotTableExport?: boolean
    ): void {
        this.engineModule.isEmptyData = false;
        if (this.element.querySelector('.e-spin-hide') && !(action === 'onExcelExport' || action === 'onCsvExport' ||
            action === 'onPivotExcelExport' || action === 'onPivotCsvExport')) {
            this.showWaitingPopup();
        }
        this.currentAction = action;
        this.isServerWaitingPopup = false;
        const customProperties: { [key: string]: unknown } = {
            pageSettings: JSON.parse(this.getPageSettings()).pageSettings,
            enableValueSorting: this.enableValueSorting,
            enablePaging: this.enablePaging,
            enableVirtualization: this.enableVirtualization,
            allowDataCompression: this.allowDataCompression,
            enableDrillThrough: (this.allowDrillThrough || this.editSettings.allowEditing),
            locale: JSON.stringify(PivotUtil.getLocalizedObject(this)),
            savedFieldList: (action === 'onDrop' && this.engineModule.fieldList !== null) ?
                PivotUtil.getClonedFieldList(this.engineModule.fieldList, true) : undefined,
            enableOptimizedRendering: this.enableVirtualization && this.virtualScrollSettings &&
                this.virtualScrollSettings.allowSinglePage,
            requestType: 'string',
            headers: { 'Content-type': 'application/json' },
            isTabular: this.isTabular,
            showFieldList: this.showFieldList || this.isStaticFieldList,
            showPivotChart: this.displayOption.view === 'Both' || this.displayOption.view === 'Chart',
            chartType: this.chartSettings && this.chartSettings.chartSeries && this.chartSettings.chartSeries.type,
            showGroupingBar: this.showGroupingBar,
            showTooltip: this.showTooltip,
            chartSettings: isPivotTableExport ? JSON.parse(this.getPersistData()).chartSettings : null,
            gridSettings: isPivotTableExport ? JSON.parse(this.getPersistData()).gridSettings : null,
            enableAutoFit: this.grid && this.grid.isAutoFitColumns
        };
        if (this.request.readyState === XMLHttpRequest.UNSENT || this.request.readyState === XMLHttpRequest.OPENED) {
            this.request.withCredentials = false;
        }
        const params: BeforeServiceInvokeEventArgs = {
            request: this.request,
            dataSourceSettings: JSON.parse(this.getPersistData()).dataSourceSettings,
            action: action,
            customProperties: {},
            internalProperties: customProperties,
            drillItem: drillItem,
            sortItem: sortItem,
            aggregatedItem: aggField,
            calculatedItem: cField,
            filterItem: filterItem,
            memberName: memberName,
            fetchRawDataArgs: rawDataArgs,
            editArgs: editArgs,
            hash: this.guid,
            excelExportProperties: excelExportProperties,
            exportAllPages: this.exportAllPages,
            isGroupingUpdated: (this.currentAction === 'onRefresh' && this.dataSourceSettings.groupSettings.length > 0) ? true : (this.groupingModule ? this.groupingModule.isUpdate : false)
        };
        this.updateClonedReport();
        this.trigger(events.beforeServiceInvoke, params, (observedArgs: BeforeServiceInvokeEventArgs) => {
            this.request = observedArgs.request;
            params.internalProperties = observedArgs.internalProperties;
            params.customProperties = observedArgs.customProperties;
            params.dataSourceSettings = observedArgs.dataSourceSettings;
            params.calculatedItem = observedArgs.calculatedItem;
            params.drillItem = observedArgs.drillItem;
            params.editArgs = observedArgs.editArgs;
            params.fetchRawDataArgs = observedArgs.fetchRawDataArgs;
            params.filterItem = observedArgs.filterItem;
            params.hash = observedArgs.hash;
            params.memberName = observedArgs.memberName;
            params.sortItem = observedArgs.sortItem;
            params.excelExportProperties = observedArgs.excelExportProperties;
            params.exportAllPages = observedArgs.exportAllPages;
        });
        this.request.open('POST', this.dataSourceSettings.url, true);
        this.request.onreadystatechange = this.onSuccess.bind(this, params.excelExportProperties);
        if (params.action === 'onExcelExport' || params.action === 'onCsvExport' ||
            params.action === 'onPivotExcelExport' || params.action === 'onPivotCsvExport') {
            this.request.responseType = 'blob';
        } else {
            this.request.responseType = '';
        }
        const keys: string[] = Object.keys((params.internalProperties as ServerRequestMetadata).headers);
        for (let i: number = 0; i < keys.length; i++) {
            const headerKey: string = keys[i as number] as string;
            const headerValue: string =
            String(((params.internalProperties as ServerRequestMetadata).headers as { [key: string]: unknown })[headerKey as string]);
            this.request.setRequestHeader(headerKey, headerValue);
        }
        if ((params.internalProperties as ServerRequestMetadata).requestType === 'string') {
            this.request.send(JSON.stringify(params));
        } else if ((params.internalProperties as ServerRequestMetadata).requestType === 'base64') {
            this.request.send(btoa(JSON.stringify(params)));
        }
    }

    /**
     * It returns chart settings.
     *
     * @returns {string} - string.
     * @hidden
     */
    public getChartSettings(): string {
        const keyEntity: string[] = ['chartSettings'];
        const chartLoadEvent: EmitType<ILoadedEventArgs> = this.chartSettings['load'];
        const chartLoadedEvent: EmitType<ILoadedEventArgs> = this.chartSettings['loaded'];
        const chartTextRenderEvent: EmitType<ITextRenderEventArgs> = this.chartSettings['textRender'];
        const chartPointRenderEvent: EmitType<IPointRenderEventArgs> = this.chartSettings['pointRender'];
        const chartSeriesRenderEvent: EmitType<ISeriesRenderEventArgs> = this.chartSettings['seriesRender'];
        const chartLegendRenderEvent: EmitType<ILegendRenderEventArgs> = this.chartSettings['legendRender'];
        const chartPointClickEvent: EmitType<IPointEventArgs> = this.chartSettings['pointClick'];
        const chartTooltipRenderEvent: EmitType<ITooltipRenderEventArgs> = this.chartSettings['tooltipRender'];
        const chartLegendClickEvent: EmitType<ILegendClickEventArgs> = this.chartSettings['legendClick'];
        const chartMultiLevelLabelRenderEvent: EmitType<MultiLevelLabelRenderEventArgs> = this.chartSettings['multiLevelLabelRender'];
        const chartBeforePrintEvent: EmitType<IPrintEventArgs> = this.chartSettings['beforePrint'];
        const chartAnimationCompleteEvent: EmitType<IAnimationCompleteEventArgs> = this.chartSettings['animationComplete'];
        const chartMouseMoveEvent: EmitType<IMouseEventArgs> = this.chartSettings['chartMouseMove'];
        const chartMouseClickEvent: EmitType<IMouseEventArgs> = this.chartSettings['chartMouseClick'];
        const chartPointMoveEvent: EmitType<IPointEventArgs> = this.chartSettings['pointMove'];
        const chartMouseLeaveEvent: EmitType<IMouseEventArgs> = this.chartSettings['chartMouseLeave'];
        const chartMouseDownEvent: EmitType<IMouseEventArgs> = this.chartSettings['chartMouseDown'];
        const chartMouseUpEvent: EmitType<IMouseEventArgs> = this.chartSettings['chartMouseUp'];
        const chartDragCompleteEvent: EmitType<IDragCompleteEventArgs> = this.chartSettings['dragComplete'];
        const chartZoomCompleteEvent: EmitType<IZoomCompleteEventArgs> = this.chartSettings['zoomComplete'];
        const chartScrollStartEvent: EmitType<IScrollEventArgs> = this.chartSettings['scrollStart'];
        const chartScrollEndEvent: EmitType<IScrollEventArgs> = this.chartSettings['scrollEnd'];
        const chartScrollChangedEvent: EmitType<IScrollEventArgs> = this.chartSettings['scrollChanged'];
        this.chartSettings['load'] = undefined;
        this.chartSettings['loaded'] = undefined;
        this.chartSettings['textRender'] = undefined;
        this.chartSettings['pointRender'] = undefined;
        this.chartSettings['seriesRender'] = undefined;
        this.chartSettings['legendRender'] = undefined;
        this.chartSettings['pointClick'] = undefined;
        this.chartSettings['tooltipRender'] = undefined;
        this.chartSettings['legendClick'] = undefined;
        this.chartSettings['multiLevelLabelRender'] = undefined;
        this.chartSettings['beforePrint'] = undefined;
        this.chartSettings['animationComplete'] = undefined;
        this.chartSettings['chartMouseMove'] = undefined;
        this.chartSettings['chartMouseClick'] = undefined;
        this.chartSettings['pointMove'] = undefined;
        this.chartSettings['chartMouseLeave'] = undefined;
        this.chartSettings['chartMouseDown'] = undefined;
        this.chartSettings['chartMouseUp'] = undefined;
        this.chartSettings['dragComplete'] = undefined;
        this.chartSettings['zoomComplete'] = undefined;
        this.chartSettings['scrollStart'] = undefined;
        this.chartSettings['scrollEnd'] = undefined;
        this.chartSettings['scrollChanged'] = undefined;
        const persistData: string = this.addOnPersist(keyEntity);
        this.chartSettings['load'] = chartLoadEvent;
        this.chartSettings['loaded'] = chartLoadedEvent;
        this.chartSettings['textRender'] = chartTextRenderEvent;
        this.chartSettings['pointRender'] = chartPointRenderEvent;
        this.chartSettings['seriesRender'] = chartSeriesRenderEvent;
        this.chartSettings['legendRender'] = chartLegendRenderEvent;
        this.chartSettings['pointClick'] = chartPointClickEvent;
        this.chartSettings['tooltipRender'] = chartTooltipRenderEvent;
        this.chartSettings['legendClick'] = chartLegendClickEvent;
        this.chartSettings['multiLevelLabelRender'] = chartMultiLevelLabelRenderEvent;
        this.chartSettings['beforePrint'] = chartBeforePrintEvent;
        this.chartSettings['animationComplete'] = chartAnimationCompleteEvent;
        this.chartSettings['chartMouseMove'] = chartMouseMoveEvent;
        this.chartSettings['chartMouseClick'] = chartMouseClickEvent;
        this.chartSettings['pointMove'] = chartPointMoveEvent;
        this.chartSettings['chartMouseLeave'] = chartMouseLeaveEvent;
        this.chartSettings['chartMouseDown'] = chartMouseDownEvent;
        this.chartSettings['chartMouseUp'] = chartMouseUpEvent;
        this.chartSettings['dragComplete'] = chartDragCompleteEvent;
        this.chartSettings['zoomComplete'] = chartZoomCompleteEvent;
        this.chartSettings['scrollStart'] = chartScrollStartEvent;
        this.chartSettings['scrollEnd'] = chartScrollEndEvent;
        this.chartSettings['scrollChanged'] = chartScrollChangedEvent;
        return persistData;
    }

    /**
     * It returns page settings.
     *
     * @returns {string} - string.
     * @hidden
     */
    public getPageSettings(): string {
        const keyEntity: string[] = ['pageSettings'];
        const persistData: string = this.addOnPersist(keyEntity);
        return persistData;
    }

    private onReadyStateChange(result: string): void {
        let dataSource: string[][] | IDataSet[] = [];
        if (this.dataSourceSettings.type === 'CSV') {
            const parseResult: CSVParseResult = PivotUtil.parseCSV(
                result, this.dataSourceSettings.delimiter, this.dataSourceSettings.enableQuotedLineBreaks);
            if (parseResult.isDelimiterInvalid) {
                this.actionFailureMethod(new Error('Pivot Table: "delimiter" must be a non-empty string without double quotes or line breaks. Falling back to ",".'));
            }
            if (parseResult.hasUnterminatedQuote) {
                this.actionFailureMethod(new Error('Pivot Table: the CSV data ended inside a quoted field. The remaining text was read as one value.'));
            }
            (dataSource as string[][]) = parseResult.records;
        } else {
            try {
                dataSource = JSON.parse(result);
            } catch (error) {
                dataSource = [];
            }
        }
        if (dataSource && dataSource.length > 0) {
            this.setProperties({ dataSourceSettings: { dataSource: dataSource } }, true);
        }
        this.initialLoad();
    }

    private initialLoad(): void {
        try {
            this.cellTemplateFn = this.templateParser(this.cellTemplate);
            this.tooltipTemplateFn = this.templateParser(this.tooltipTemplate);
            if (this.spinnerTemplate) {
                createSpinner({ target: this.element, template: this.spinnerTemplate as string, cssClass: this.cssClass
                    ? this.cssClass : undefined }, this.createElement);
            } else {
                createSpinner({ target: this.element, cssClass: this.cssClass ? this.cssClass : undefined }, this.createElement);
            }
            const loadArgs: LoadEventArgs = {
                dataSourceSettings: this.dataSourceSettings as IDataOptions,
                pivotview: this,
                fieldsType: {},
                defaultFieldListOrder: this.defaultFieldListOrder
            };
            this.trigger(events.load, loadArgs, (observedArgs: LoadEventArgs) => {
                this.dataSourceSettings = observedArgs.dataSourceSettings;
                this.fieldsType = observedArgs.fieldsType;
                this.defaultFieldListOrder = loadArgs.defaultFieldListOrder;
                this.updateClass();
                if (this.gridSettings.layout === 'Flat') {
                    if (this.flatLayoutModule && this.flatLayoutModule.enter(true)) { return; }
                    this.setProperties({ gridSettings: { layout: 'Compact' } }, true);
                    if (!this.flatLayoutModule) {
                        this.actionFailureMethod(new Error('Flat layout requires the FlatLayout module.'));
                    }
                }
                this.notify(events.initSubComponent, {});
                this.notify(events.initialLoad, {});
                if (this.isAdaptive) {
                    this.contextMenuModule.render();
                }
                this.notify(events.initToolbar, {});
                this.notify(events.initPivotPager, {});
            });
        } catch (exception) {
            const error: Error = exception instanceof Error ? exception : new Error('Unknown error');
            this.actionFailureMethod(error);
        }
    }
    /**
     * Register the internal events.
     *
     * @returns {void}
     * @hidden
     */
    public addInternalEvents(): void {
        this.on(events.initialLoad, this.generateData, this);
        this.on(events.dataReady, this.renderPivotGrid, this);
        this.on(events.contentReady, this.onContentReady, this);
    }

    /**
     * De-Register the internal events.
     *
     * @returns {void}
     * @hidden
     */
    public removeInternalEvents(): void {
        this.off(events.initialLoad, this.generateData);
        this.off(events.dataReady, this.renderPivotGrid);
        this.off(events.contentReady, this.onContentReady);
    }

    /**
     * Get the Pivot widget properties to be maintained in the persisted state.
     *
     * @returns {string} - string.
     */

    public getPersistData(isRemoveDatasource?: boolean): string {
        const keyEntity: string[] = ['dataSourceSettings', 'pivotValues', 'gridSettings', 'chartSettings', 'displayOption', 'pageSettings'];
        const columnRender: EmitType<ColumnRenderEventArgs> = this.gridSettings['columnRender'];
        const excelQueryCellInfo: EmitType<ExcelQueryCellInfoEventArgs> = this.gridSettings['excelQueryCellInfo'];
        const excelHeaderQueryCellInfo: EmitType<ExcelHeaderQueryCellInfoEventArgs> = this.gridSettings['excelHeaderQueryCellInfo'];
        const pdfQueryCellInfo: EmitType<PdfQueryCellInfoEventArgs> = this.gridSettings['pdfQueryCellInfo'];
        const pdfHeaderQueryCellInfo: EmitType<PdfHeaderQueryCellInfoEventArgs> = this.gridSettings['pdfHeaderQueryCellInfo'];
        const chartLoadEvent: EmitType<ILoadedEventArgs> = this.chartSettings['load'];
        const chartLoadedEvent: EmitType<ILoadedEventArgs> = this.chartSettings['loaded'];
        const chartTextRenderEvent: EmitType<ITextRenderEventArgs> = this.chartSettings['textRender'];
        const chartPointRenderEvent: EmitType<IPointRenderEventArgs> = this.chartSettings['pointRender'];
        const chartSeriesRenderEvent: EmitType<ISeriesRenderEventArgs> = this.chartSettings['seriesRender'];
        const chartLegendRenderEvent: EmitType<ILegendRenderEventArgs> = this.chartSettings['legendRender'];
        const chartPointClickEvent: EmitType<IPointEventArgs> = this.chartSettings['pointClick'];
        const chartTooltipRenderEvent: EmitType<ITooltipRenderEventArgs> = this.chartSettings['tooltipRender'];
        const chartLegendClickEvent: EmitType<ILegendClickEventArgs> = this.chartSettings['legendClick'];
        const chartMultiLevelLabelRenderEvent: EmitType<MultiLevelLabelRenderEventArgs> = this.chartSettings['multiLevelLabelRender'];
        const chartBeforePrintEvent: EmitType<IPrintEventArgs> = this.chartSettings['beforePrint'];
        const chartAnimationCompleteEvent: EmitType<IAnimationCompleteEventArgs> = this.chartSettings['animationComplete'];
        const chartMouseMoveEvent: EmitType<IMouseEventArgs> = this.chartSettings['chartMouseMove'];
        const chartMouseClickEvent: EmitType<IMouseEventArgs> = this.chartSettings['chartMouseClick'];
        const chartPointMoveEvent: EmitType<IPointEventArgs> = this.chartSettings['pointMove'];
        const chartMouseLeaveEvent: EmitType<IMouseEventArgs> = this.chartSettings['chartMouseLeave'];
        const chartMouseDownEvent: EmitType<IMouseEventArgs> = this.chartSettings['chartMouseDown'];
        const chartMouseUpEvent: EmitType<IMouseEventArgs> = this.chartSettings['chartMouseUp'];
        const chartDragCompleteEvent: EmitType<IDragCompleteEventArgs> = this.chartSettings['dragComplete'];
        const chartZoomCompleteEvent: EmitType<IZoomCompleteEventArgs> = this.chartSettings['zoomComplete'];
        const chartScrollStartEvent: EmitType<IScrollEventArgs> = this.chartSettings['scrollStart'];
        const chartScrollEndEvent: EmitType<IScrollEventArgs> = this.chartSettings['scrollEnd'];
        const chartScrollChangedEvent: EmitType<IScrollEventArgs> = this.chartSettings['scrollChanged'];
        this.gridSettings['columnRender'] = undefined;
        this.gridSettings['excelQueryCellInfo'] = undefined;
        this.gridSettings['excelHeaderQueryCellInfo'] = undefined;
        this.gridSettings['pdfQueryCellInfo'] = undefined;
        this.gridSettings['pdfHeaderQueryCellInfo'] = undefined;
        this.chartSettings['tooltipRender'] = undefined;
        this.chartSettings['legendClick'] = undefined;
        this.chartSettings['multiLevelLabelRender'] = undefined;
        this.chartSettings['load'] = undefined;
        this.chartSettings['loaded'] = undefined;
        this.chartSettings['textRender'] = undefined;
        this.chartSettings['pointRender'] = undefined;
        this.chartSettings['seriesRender'] = undefined;
        this.chartSettings['legendRender'] = undefined;
        this.chartSettings['pointClick'] = undefined;
        this.chartSettings['beforePrint'] = undefined;
        this.chartSettings['animationComplete'] = undefined;
        this.chartSettings['chartMouseMove'] = undefined;
        this.chartSettings['chartMouseClick'] = undefined;
        this.chartSettings['pointMove'] = undefined;
        this.chartSettings['chartMouseLeave'] = undefined;
        this.chartSettings['chartMouseDown'] = undefined;
        this.chartSettings['chartMouseUp'] = undefined;
        this.chartSettings['dragComplete'] = undefined;
        this.chartSettings['zoomComplete'] = undefined;
        this.chartSettings['scrollStart'] = undefined;
        this.chartSettings['scrollEnd'] = undefined;
        this.chartSettings['scrollChanged'] = undefined;
        let dataSource: IDataSet[] = [];
        if (isRemoveDatasource) {
            dataSource = (this.dataSourceSettings.dataSource && !(this.dataSourceSettings.dataSource instanceof DataManager)) ?
                [...this.dataSourceSettings.dataSource as IDataSet[]] : this.dataSourceSettings.dataSource as IDataSet[];
            this.setProperties({ dataSourceSettings: { dataSource: [] } }, true);
        }
        const persistData: string = this.addOnPersist(keyEntity);
        this.gridSettings['columnRender'] = columnRender;
        this.gridSettings['excelQueryCellInfo'] = excelQueryCellInfo;
        this.gridSettings['excelHeaderQueryCellInfo'] = excelHeaderQueryCellInfo;
        this.gridSettings['pdfQueryCellInfo'] = pdfQueryCellInfo;
        this.gridSettings['pdfHeaderQueryCellInfo'] = pdfHeaderQueryCellInfo;
        this.chartSettings['load'] = chartLoadEvent;
        this.chartSettings['loaded'] = chartLoadedEvent;
        this.chartSettings['textRender'] = chartTextRenderEvent;
        this.chartSettings['pointRender'] = chartPointRenderEvent;
        this.chartSettings['seriesRender'] = chartSeriesRenderEvent;
        this.chartSettings['legendRender'] = chartLegendRenderEvent;
        this.chartSettings['pointClick'] = chartPointClickEvent;
        this.chartSettings['tooltipRender'] = chartTooltipRenderEvent;
        this.chartSettings['legendClick'] = chartLegendClickEvent;
        this.chartSettings['multiLevelLabelRender'] = chartMultiLevelLabelRenderEvent;
        this.chartSettings['beforePrint'] = chartBeforePrintEvent;
        this.chartSettings['animationComplete'] = chartAnimationCompleteEvent;
        this.chartSettings['chartMouseMove'] = chartMouseMoveEvent;
        this.chartSettings['chartMouseClick'] = chartMouseClickEvent;
        this.chartSettings['pointMove'] = chartPointMoveEvent;
        this.chartSettings['chartMouseLeave'] = chartMouseLeaveEvent;
        this.chartSettings['chartMouseDown'] = chartMouseDownEvent;
        this.chartSettings['chartMouseUp'] = chartMouseUpEvent;
        this.chartSettings['dragComplete'] = chartDragCompleteEvent;
        this.chartSettings['zoomComplete'] = chartZoomCompleteEvent;
        this.chartSettings['scrollStart'] = chartScrollStartEvent;
        this.chartSettings['scrollEnd'] = chartScrollEndEvent;
        this.chartSettings['scrollChanged'] = chartScrollChangedEvent;
        if (isRemoveDatasource) {
            this.setProperties({ dataSourceSettings: { dataSource: dataSource } }, true);
        }
        const state: object = JSON.parse(persistData);
        setValue('flatSettings', serializeFlatSettings(this.flatSettings), state);
        return JSON.stringify(state);
    }

    /**
     * Loads pivot Layout
     *
     * @param {string} persistData - Specifies the persist data to be loaded to pivot.
     * @returns {void}
     */
    public loadPersistData(persistData: string): void {
        const pivotData: PivotView = JSON.parse(persistData);
        try {
            pivotData.flatSettings = restoreFlatSettings(
                pivotData.flatSettings, cloneFlat(this.flatSettings),
                cloneFlat(new FlatSettings(this.flatSettings as FlatSettings, 'flatSettings', {}))) as FlatSettings;
        } catch (error) {
            this.actionFailureMethod(error instanceof Error ? error : new Error('Flat report restore failed.')); return;
        }
        this.allowServerDataBinding = false;
        this.setProperties({
            gridSettings: pivotData.gridSettings,
            pivotValues: pivotData.pivotValues,
            chartSettings: pivotData.chartSettings,
            displayOption: pivotData.displayOption,
            flatSettings: pivotData.flatSettings
        }, true);
        if (pivotData.displayOption.primary === 'Chart') {
            this.currentView = 'Chart';
        } else {
            this.currentView = 'Table';
        }
        this.allowServerDataBinding = true;
        if (this.dataSourceSettings && this.dataSourceSettings.dataSource && this.dataSourceSettings.dataSource instanceof DataManager
            && pivotData.dataSourceSettings && pivotData.dataSourceSettings.dataSource &&
            (pivotData.dataSourceSettings.dataSource as DataManager).dataSource && this.dataSourceSettings.dataSource.dataSource &&
            (pivotData.dataSourceSettings.dataSource as DataManager).dataSource.url === this.dataSourceSettings.dataSource.dataSource.url) {
            pivotData.dataSourceSettings.dataSource = this.dataSourceSettings.dataSource;
        }
        this.dataSourceSettings = pivotData.dataSourceSettings;
    }

    private mergePersistPivotData(): void {
        const data: string = window.localStorage.getItem(this.getModuleName() + this.element.id);
        if (!(isNullOrUndefined(data) || (data === ''))) {
            const dataObj: PivotView = JSON.parse(data);
            try {
                dataObj.flatSettings = restoreFlatSettings(
                    dataObj.flatSettings, cloneFlat(this.flatSettings),
                    cloneFlat(new FlatSettings(this.flatSettings as FlatSettings, 'flatSettings', {}))) as FlatSettings;
            } catch (error) {
                this.actionFailureMethod(error instanceof Error ? error : new Error('Flat report restore failed.')); return;
            }
            if (this.dataSourceSettings && this.dataSourceSettings.dataSource && this.dataSourceSettings.dataSource instanceof DataManager
                && dataObj.dataSourceSettings && dataObj.dataSourceSettings.dataSource &&
                (dataObj.dataSourceSettings.dataSource as DataManager).dataSource && this.dataSourceSettings.dataSource.dataSource &&
                (dataObj.dataSourceSettings.dataSource as DataManager).dataSource.url === this.dataSourceSettings.dataSource.dataSource.url
            ) {
                dataObj.dataSourceSettings.dataSource = this.dataSourceSettings.dataSource;
            }
            this.setProperties(dataObj, true);
        }
    }

    /**
     * Opens the `Conditional Formatting` dialog to create, edit, or remove rules applied to value cells in the Pivot Table.
     * This method shows the built-in UI for defining conditions and styles that highlight values based on thresholds and operators. When applied, the rules are stored in {@link DataSourceSettings} and reflected in the grid after refresh.
     * > Note: This method requires the `Conditional Formatting` feature to be available at runtime. Ensure that the `ConditionalFormatting` module is injected into PivotView (for example, PivotView.Inject(ConditionalFormatting)) and that the allowConditionalFormatting property is enabled in your configuration. If the module is not available, this method will have no effect.
     *
     * Explore the [`conditional formatting`](../../pivotview/conditional-formatting) guide for advanced usage in Pivot Table
     *
     * @returns {void}
     *
     * @example
     * const pivot = new PivotView({
     *   allowConditionalFormatting: true,
     *   dataSourceSettings: {
     *     conditionalFormatSettings: [
     *       {
     *         measure: 'Amount',
     *         value1: 350000,
     *         conditions: 'LessThan',
     *         style: {
     *           backgroundColor: '#80cbc4',
     *           color: 'black',
     *           fontFamily: 'Tahoma',
     *           fontSize: '12px'
     *         }
     *       }
     *     ]
     *   }
     * });
     * pivot.appendTo('#PivotView');
     * pivot.showConditionalFormattingDialog();
     *
     * @see {@link DataSourceSettings}
     * @see {@link allowConditionalFormatting}
     */
    public showConditionalFormattingDialog(): void {
        if (this.conditionalFormattingModule) {
            this.conditionalFormattingModule.showConditionalFormattingDialog();
        }
    }

    /**
     * Opens the `Calculated Field` dialog to create or edit custom measures in the Pivot Table.
     * This method programmatically displays the built-in UI for defining calculated measures using formulas based on existing fields.
     * Changes applied in the dialog are persisted to the component by updating {@link DataSourceSettings} and refreshing the view, so the
     * newly created or edited calculated fields become available under the Values area.
     *
     * > Note: This method requires the `Calculated Field` feature to be available at runtime. Ensure that the `CalculatedField` module is injected into PivotView (for example, PivotView.Inject(CalculatedField))
     * and that the `allowCalculatedField` property is enabled in your configuration. If the module is not available, this method will have no effect.
     * For additional guidance, check the [`calculated field`](../../pivotview/calculated-field) in Pivot Table documentation.
     *
     * @returns {void}
     *
     * @example
     * const pivot = new PivotView({
     *   allowCalculatedField: true,
     * });
     * pivot.appendTo('#PivotView');
     * pivot.createCalculatedFieldDialog();
     *
     * @see {@link showToolbar}
     * @see {@link toolbar}
     * @see {@link allowCalculatedField}
     * @default false
     */
    public createCalculatedFieldDialog(): void {
        if (this.calculatedFieldModule) {
            this.calculatedFieldModule.createCalculatedFieldDialog();
        }
    }

    /**
     * It returns the Module name.
     *
     * @returns {string} - string.
     * @hidden
     */
    public getModuleName(): string {
        return 'pivotview';
    }

    /**
     * Copy the selected rows or cells data into clipboard.
     *
     * @param {boolean} withHeader - Specifies whether the column header text needs to be copied along with rows or cells.
     * @returns {void}
     * @hidden
     */
    public copy(withHeader?: boolean): void {
        this.grid.copy(withHeader);
    }

    /**
     * Prints the rendered table and chart without toolbar controls.
     * Use beforePrint to cancel, customize content, or select a rendered view.
     * Both views print the chart on a separate page after the table.
     *
     * @returns {void}
     */
    public print(): void {
        const compose: (view: View) => HTMLElement = (view: View) => {
            const content: HTMLElement = createElement('div', { id: this.element.id, className: this.element.className });
            const table: HTMLElement = this.element.querySelector('.e-gridcontent');
            const chart: HTMLElement = this.element.querySelector('.e-pivotchart');
            if (view !== 'Chart' && table) {
                const rendered: HTMLElement = table.querySelector('table');
                if (rendered) {
                    const wrapper: HTMLElement = table.cloneNode(false) as HTMLElement;
                    wrapper.appendChild(RenderedStyleUtil.table(rendered));
                    content.appendChild(wrapper);
                }
            }
            if (view !== 'Table' && chart) {
                const snapshot: HTMLElement = chart.cloneNode(true) as HTMLElement;
                if (content.firstElementChild) { snapshot.classList.add('e-pivot-print-page-break'); }
                content.appendChild(snapshot);
            }
            const header: HTMLElement = this.element.querySelector('.e-gridheader table');
            const snapshot: HTMLElement = content.querySelector('table');
            if (header && snapshot) {
                const safeHeader: HTMLElement = RenderedStyleUtil.table(header);
                const heading: HTMLElement = safeHeader.querySelector('thead');
                if (heading) { snapshot.insertBefore(heading, snapshot.firstChild); }
            }
            content.querySelectorAll('tbody.e-hide, thead.e-hide, .e-toolbar, .e-spinner-pane, button, input, select')
                .forEach((node: Element) => node.remove());
            return content;
        };
        const defaultView: View = this.displayOption.view === 'Both' ? 'Both' :
            this.currentView === 'Chart' && this.element.querySelector('.e-pivotchart') ? 'Chart' : 'Table';
        const args: PivotViewPrintEventArgs = { name: 'beforePrint', cancel: false, htmlContent: compose(defaultView) };
        this.trigger(events.beforePrint, args);
        if (args.cancel) { return; }
        if (args.view === 'Table' || args.view === 'Chart' || args.view === 'Both') {
            args.htmlContent = compose(args.view);
        }
        if (!args.htmlContent || !args.htmlContent.hasChildNodes()) { return; }
        const printWindow: Window = window.open('', '_blank');
        if (!printWindow) {
            return;
        }
        const printDocument: Document = printWindow.document;
        printDocument.open();
        printDocument.write('<!doctype html><html><head></head><body></body></html>');
        printDocument.close();
        const title: HTMLTitleElement = printDocument.createElement('title');
        title.textContent = this.element.id;
        printDocument.head.appendChild(title);
        const base: HTMLBaseElement = printDocument.createElement('base');
        base.href = document.baseURI;
        printDocument.head.appendChild(base);
        const resources: Promise<void>[] = [];
        Array.from(document.querySelectorAll('style, link[rel="stylesheet"]')).forEach((resource: Element) => {
            const clone: HTMLElement = resource.cloneNode(true) as HTMLElement;
            // Runtime conditional-format rules may be inserted through CSSOM, not textContent.
            if (resource.tagName === 'STYLE' && (resource as HTMLStyleElement).sheet) {
                clone.textContent = Array.from(((resource as HTMLStyleElement).sheet as CSSStyleSheet).cssRules)
                    .map((rule: CSSRule) => rule.cssText).join('\n');
            }
            if (clone.tagName === 'LINK') {
                resources.push(new Promise<void>((resolve: () => void) => {
                    clone.onload = () => resolve();
                    clone.onerror = () => resolve();
                }));
            }
            printDocument.head.appendChild(clone);
        });
        const style: HTMLStyleElement = createElement('style') as HTMLStyleElement;
        style.textContent = 'table{border-collapse:collapse}*{print-color-adjust:exact!important;-webkit-print-color-adjust:exact!important}' +
            '.e-gridcontent,.e-pivotchart{display:block!important;height:auto!important;overflow:visible!important}' +
            '@media print{.e-pivot-print-page-break{break-before:page;page-break-before:always}}';
        printDocument.head.appendChild(style);
        printDocument.body.appendChild(printDocument.importNode(args.htmlContent, true));
        let complete: boolean = false;
        printWindow.onafterprint = () => {
            if (complete) { return; }
            complete = true;
            printWindow.close();
            window.focus();
            this.trigger(events.printComplete, {});
        };
        // A stylesheet that never settles must not block printing indefinitely.
        const stylesheetTimeout: Promise<void> = new Promise<void>((resolve: () => void) => {
            setTimeout(resolve, 2000);
        });
        Promise.race([Promise.all(resources).then(() => undefined), stylesheetTimeout]).then(() => {
            if (!printWindow.closed) {
                printWindow.focus();
                printWindow.print();
            }
        });
    }

    /**
     *
     * Called internally if any of the property value changed.
     *
     * @returns {void}
     * @hidden
     */

    public onPropertyChanged(newProp: PivotViewModel, oldProp: PivotViewModel): void {
        if (this.isDestroyed) { return; }
        if (this.gridSettings.layout === 'Flat' || (this.flatLayoutModule && this.flatLayoutModule.active)) {
            // Component.dataBind resolves optional modules before dispatching property changes.
            if (this.flatLayoutModule && this.flatLayoutModule.update(newProp, oldProp)) {
                const shared: string[] = ['displayOption', 'chartSettings', 'chartTypes', 'currencyCode'];
                const pending: PivotViewModel = {};
                Object.keys(newProp).forEach((name: string) => {
                    if (shared.indexOf(name) !== -1) { setValue(name, getValue(name, newProp), pending); }
                });
                if (!Object.keys(pending).length) { return; }
                newProp = pending;
            }
            if (this.gridSettings.layout === 'Flat' && !this.flatLayoutModule) {
                this.setProperties({ gridSettings: { layout: oldProp.gridSettings && oldProp.gridSettings.layout || 'Compact' } }, true);
                this.actionFailureMethod(new Error('Flat layout requires the FlatLayout module.'));
                return;
            }
        }
        let isRequireRefresh: boolean = false;
        for (const prop of Object.keys(newProp)) {
            if (prop === 'dataSourceSettings' && PivotUtil.isValueInstanceIdOnlyUpdate(newProp.dataSourceSettings)) {
                continue;
            }
            switch (prop) {
            case 'dataSourceSettings':
            case 'hyperlinkSettings':
            case 'allowDrillThrough':
            case 'editSettings':
            case 'allowDataCompression': this.updateAllowDataCompressionProperty(newProp, oldProp, prop);
                break;
            case 'height':
            case 'width':
                this.layoutRefresh();
                break;
            case 'maxNodeLimitInMemberEditor':
                if (this.maxNodeLimitInMemberEditor <= 0) {
                    this.maxNodeLimitInMemberEditor = 1;
                }
                break;
            case 'pivotValues':
            case 'displayOption': this.updateDisplayOptionProperty(newProp);
                break;
            case 'gridSettings':
                this.updateGridSettingsProperty(newProp);
                break;
            case 'chartSettings': this.updateChartSettingsProperty(newProp);
                break;
            case 'locale':
            case 'currencyCode':
            case 'enableRtl':
                this.updateEnableRtlProperty();
                break;
            case 'enableValueSorting':
                this.enableValueSorting = newProp.enableValueSorting;
                this.updateDataSource();
                break;
            case 'showGroupingBar':
                this.updateShowGroupingBarProperty(newProp);
                break;
            case 'showFieldList':
                this.initialLoad();
                break;
            case 'groupingBarSettings':
                this.updateGroupingBarSettingsProperty(newProp);
                break;
            case 'showValuesButton':
                this.updateShowValuesButtonProperty(newProp);
                break;
            case 'showTooltip':
                this.renderToolTip();
                break;
            case 'showToolbar':
            case 'toolbar': this.updateToolbarProperty();
                break;
            case 'chartTypes':
                if (this.toolbarModule) {
                    this.toolbarModule.createChartMenu();
                }
                break;
            case 'aggregateTypes':
                this.updateAggregateTypesProperty(newProp);
                break;
            case 'enableFieldSearching':
                if (this.pivotFieldListModule) {
                    this.pivotFieldListModule.enableFieldSearching = this.enableFieldSearching;
                }
                break;
            case 'pageSettings':
                this.updatePageSettingsProperty();
                break;
            case 'pagerSettings':
            case 'enablePaging':
                if (this.isStaticFieldList && this.isStaticRefresh) {
                    this.isStaticRefresh = false;
                }
                this.initialLoad();
                break;
            case 'cellTemplate':
                this.cellTemplateFn = this.templateParser(this.cellTemplate);
                isRequireRefresh = true;
                break;
            case 'tooltipTemplate':
                this.tooltipTemplateFn = this.templateParser(this.tooltipTemplate);
                isRequireRefresh = true;
                break;
            case 'allowCalculatedField':
                this.updateAllowCalculatedFieldProperty();
                break;
            case 'allowDeferLayoutUpdate':
                this.pivotDeferLayoutUpdate = this.allowDeferLayoutUpdate;
                if (this.pivotFieldListModule) {
                    this.pivotFieldListModule.allowDeferLayoutUpdate = this.allowDeferLayoutUpdate;
                }
                break;
            case 'allowGrouping':
            case 'enableVirtualization':
                this.refresh();
                break;
            }
        }
        if (isRequireRefresh && this.grid) {
            this.grid.refreshColumns();
        }
    }

    private updateGroupingBarSettingsProperty(newProp: PivotViewModel): void {
        if (this.showGroupingBar && this.groupingBarModule) {
            if (newProp.groupingBarSettings && Object.keys(newProp.groupingBarSettings).indexOf('showFieldsPanel') > -1) {
                this.groupingBarModule.RefreshFieldsPanel();
                this.layoutRefresh();
            } else {
                this.axisFieldModule.render();
            }
        }
    }

    private updateShowValuesButtonProperty(newProp: PivotViewModel): void {
        if (this.showGroupingBar && this.groupingBarModule && this.axisFieldModule) {
            this.axisFieldModule.render();
        }
        if (this.showFieldList && this.pivotFieldListModule && this.pivotFieldListModule.axisFieldModule) {
            this.pivotFieldListModule.setProperties({ showValuesButton: newProp.showValuesButton }, true);
            this.pivotFieldListModule.axisFieldModule.render();
        }
    }

    private updateAggregateTypesProperty(newProp: PivotViewModel): void {
        if (this.showGroupingBar && this.groupingBarModule) {
            if (this.axisFieldModule) {
                this.axisFieldModule.render();
            }
        }
        if (this.showFieldList && this.pivotFieldListModule && this.pivotFieldListModule.axisFieldModule) {
            this.pivotFieldListModule.setProperties({ aggregateTypes: newProp.aggregateTypes }, true);
            this.pivotFieldListModule.axisFieldModule.render();
        }
    }

    private updatePageSettingsProperty(): void {
        if (!this.enableVirtualization) {
            this.engineModule.pageSettings = this.pageSettings;
            if (this.engineModule.fieldList) {
                this.refreshPageData();
            } else {
                this.initialLoad();
            }
        }
    }

    private updateAllowCalculatedFieldProperty(): void {
        if (this.pivotFieldListModule) {
            this.pivotFieldListModule.allowCalculatedField = this.allowCalculatedField;
        }
        if (this.showGroupingBar && this.groupingBarModule && this.element.querySelector('.' + cls.GROUPING_BAR_CLASS)) {
            clearTimeout(this.timeOutObj);
            this.timeOutObj = setTimeout(this.groupingBarModule.alignIcon.bind(this.groupingBarModule));
        }
    }

    private updateAllowDataCompressionProperty(newProp: PivotViewModel, oldProp: PivotViewModel, prop: string): void {
        if (newProp.dataSourceSettings && ((!isNullOrUndefined(newProp.dataSourceSettings.dataSource) &&
            !isNullOrUndefined(this.clonedDataSet) && this.clonedDataSet !== newProp.dataSourceSettings.dataSource &&
            !isNullOrUndefined(newProp.dataSourceSettings.groupSettings) &&
            newProp.dataSourceSettings.groupSettings.length > 0) ||
            (Object.keys(newProp.dataSourceSettings).length === 1 && Object.keys(newProp.dataSourceSettings)[0] === 'dataSource'
                && this.dataSourceSettings.groupSettings.length > 0))) {
            this.clonedDataSet = newProp.dataSourceSettings.dataSource as IDataSet[];
            this.engineModule.groupingFields = {};
        }
        if (newProp.dataSourceSettings && Object.keys(newProp.dataSourceSettings).length === 1
            && newProp.dataSourceSettings.groupSettings && this.dataType === 'pivot') {
            this.updateGroupingReport(newProp.dataSourceSettings.groupSettings, 'Date');
        }
        const changedProps: string[] = !isNullOrUndefined(newProp.dataSourceSettings) ? Object.keys(newProp.dataSourceSettings)
            : [];
        if (changedProps.indexOf('dataSource') > -1 && newProp.dataSourceSettings.type !== 'CSV') {
            if (!isNullOrUndefined(this.savedDataSourceSettings) && (this.dataSourceSettings.dataSource as IDataSet[]).length > 0) {
                PivotUtil.updateDataSourceSettings(this, this.savedDataSourceSettings);
                this.savedDataSourceSettings = undefined;
            }
            if (newProp.dataSourceSettings.dataSource && (newProp.dataSourceSettings.dataSource as IDataSet[]).length === 0) {
                this.savedDataSourceSettings = PivotUtil.getClonedDataSourceSettings(this.dataSourceSettings);
                this.setProperties({ dataSourceSettings: { rows: [] } }, true);
                this.setProperties({ dataSourceSettings: { columns: [] } }, true);
                this.setProperties({ dataSourceSettings: { values: [] } }, true);
                this.setProperties({ dataSourceSettings: { filters: [] } }, true);
            }
            if (!this.isStaticRefresh) {
                this.pivotValues = [];
                if (this.dataType === 'pivot') {
                    this.engineModule.fieldList = null;
                    this.engineModule.isEmptyData = true;
                    this.engineModule.data = [];
                    this.engineModule.groupingFieldsInfo = {};
                    this.engineModule.rowCount = 0;
                    this.engineModule.columnCount = 0;
                } else if (this.dataType === 'olap') {
                    this.olapEngineModule.fieldList = {};
                    this.olapEngineModule.fieldListData = undefined;
                    this.olapEngineModule.isEmptyData = true;
                    this.olapEngineModule.rowCount = 0;
                    this.olapEngineModule.columnCount = 0;
                }
            }
            this.showWaitingPopup();
            this.notify(events.initialLoad, {});
        } else {
            if (PivotUtil.isButtonIconRefesh(prop, oldProp, newProp)) {
                if (this.showGroupingBar && this.groupingBarModule) {
                    this.axisFieldModule.render();
                }
                if (this.showFieldList && this.pivotFieldListModule) {
                    const rows: IFieldOptions[] = PivotUtil.cloneFieldSettings(this.dataSourceSettings.rows);
                    const columns: IFieldOptions[] = PivotUtil.cloneFieldSettings(this.dataSourceSettings.columns);
                    const values: IFieldOptions[] = PivotUtil.cloneFieldSettings(this.dataSourceSettings.values);
                    const filters: IFieldOptions[] = PivotUtil.cloneFieldSettings(this.dataSourceSettings.filters);
                    this.pivotFieldListModule.setProperties({ dataSourceSettings: { rows: rows, columns: columns,
                        values: values, filters: filters } }, true);
                    this.pivotFieldListModule.axisFieldModule.render();
                    if (this.pivotFieldListModule.treeViewModule.fieldTable && !this.isAdaptive) {
                        this.pivotFieldListModule.notify(events.treeViewUpdate, {});
                    }
                }
            } else {
                this.remoteData = [];
                if (this.dataType === 'pivot' && this.dataSourceSettings.url && this.dataSourceSettings.url !== '' &&
                    !isNullOrUndefined(newProp.dataSourceSettings) &&
                    ('type' in newProp.dataSourceSettings || 'url' in newProp.dataSourceSettings ||
                    (this.dataSourceSettings.type === 'CSV' &&
                    ('delimiter' in newProp.dataSourceSettings || 'enableQuotedLineBreaks' in newProp.dataSourceSettings)))) {
                    this.engineModule.fieldList = null;
                    this.loadData();
                } else {
                    if (newProp.dataSourceSettings && ((this.dataType === 'pivot' && 'dataSource' in newProp.dataSourceSettings) ||
                        (this.dataType === 'olap' && 'url' in newProp.dataSourceSettings))) {
                        if (!this.isStaticRefresh) {
                            if (this.dataType === 'pivot') {
                                this.engineModule.fieldList = null;
                                this.engineModule.isEmptyData = true;
                                this.engineModule.data = [];
                                this.engineModule.groupingFieldsInfo = {};
                            } else if (this.dataType === 'olap') {
                                this.olapEngineModule.fieldList = {};
                                this.olapEngineModule.fieldListData = undefined;
                                this.olapEngineModule.isEmptyData = true;
                            }
                            this.pivotValues = [];
                        }
                    }
                    this.notify(events.initialLoad, {});
                }
            }
        }
    }

    private updateDisplayOptionProperty(newProp: PivotViewModel): void {
        if (newProp.displayOption && Object.keys(newProp.displayOption).length === 1 &&
            newProp.displayOption.view) {
            this.currentView = (newProp.displayOption.view === 'Both' ?
                this.displayOption.primary : newProp.displayOption.view);
            if (this.showGroupingBar || this.showFieldList) {
                if (this.showFieldList && this.pivotFieldListModule) {
                    this.pivotFieldListModule.destroyEngine = true;
                    this.pivotFieldListModule.destroy();
                    if (select('#' + this.element.id + '_PivotFieldList', this.element) !== null) {
                        remove(select('#' + this.element.id + '_PivotFieldList', this.element));
                    }
                    this.pivotFieldListModule.destroyEngine = false;
                }
                /**
                 * Below lines are affected the grouping bar render between table and chart.
                 * In "Init subcomponent" function, grouping bar rendered properly for table and chart view.
                 * So, The below lines are commanded out.
                 */
                // if (this.showGroupingBar && this.groupingBarModule) {
                //     this.groupingBarModule.destroy();
                // }
                this.notify(events.initSubComponent, this);
            }
            switch (newProp.displayOption.view) {
            case 'Both':
                if (!this.pivotChartModule) {
                    this.pivotChartModule = new PivotChart(this);
                }
                if (!this.grid) {
                    this.renderEmptyGrid();
                }
                break;
            case 'Chart':
                if (this.grid) {
                    this.grid.destroy();
                    this.grid = undefined;
                    const gridElement: HTMLElement = select('#' + this.element.id + '_grid', this.element);
                    if (gridElement !== null) {
                        remove(gridElement);
                    }
                }
                if (!this.pivotChartModule) {
                    this.pivotChartModule = new PivotChart(this);
                }
                break;
            case 'Table':
                if (!this.grid) {
                    this.renderEmptyGrid();
                }
                if (this.pivotChartModule) {
                    this.destroyEngine = true;
                    this.pivotChartModule.destroy();
                    this.destroyEngine = false;
                    this.chart = undefined;
                    this.pivotChartModule = undefined;
                }
                break;
            }
        } else if (this.showToolbar && !isNullOrUndefined(newProp.displayOption) && newProp.displayOption.view) {
            this.currentView = (newProp.displayOption.view === 'Both' ?
                this.displayOption.primary : newProp.displayOption.view);
        }
        if (this.showToolbar && !isNullOrUndefined(newProp.displayOption) && newProp.displayOption.view) {
            if (newProp.displayOption.view === 'Chart') {
                this.toolbarModule.createChartMenu();
                this.toggleButtonState(cls.TOOLBAR_GRID, 'add');
                this.toggleButtonState(cls.TOOLBAR_CHART, 'remove');
            } else if (newProp.displayOption.view === 'Table') {
                const gridElement: HTMLElement = select('#' + this.element.id + '_grid', this.element);
                gridElement.style.display = 'block';
                this.toggleButtonState(cls.TOOLBAR_CHART, 'add');
                this.toggleButtonState(cls.TOOLBAR_GRID, 'remove');
            } else {
                this.toolbarModule.createChartMenu();
                this.toggleButtonState(cls.TOOLBAR_GRID, 'remove');
                this.toggleButtonState(cls.TOOLBAR_CHART, 'remove');
            }
        }
        const engine: PivotEngine | OlapEngine = this.dataType === 'pivot' ? this.engineModule : this.olapEngineModule;
        if (this.gridSettings.layout === 'Flat' && this.flatLayoutModule) {
            this.flatLayoutModule.render();
        } else if (!isNullOrUndefined(engine.fieldList) || !isNullOrUndefined(engine.pivotValues)) {
            this.notify(events.dataReady, {});
        }
        if (this.isScrolling && Object.prototype.hasOwnProperty.call(newProp, 'pivotValues') && newProp.pivotValues.length > 0) {
            this.showWaitingPopup();
        }
    }

    private updateGridSettingsProperty(newProp: PivotViewModel): void {
        this.isTabular = this.gridSettings.layout === 'Tabular' ? true : false;
        this.lastGridSettings = newProp.gridSettings;
        this.isCellBoxMultiSelection = this.gridSettings.allowSelection &&
            this.gridSettings.selectionSettings.cellSelectionMode === 'Box' &&
            this.gridSettings.selectionSettings.mode === 'Cell' && this.gridSettings.selectionSettings.type === 'Multiple';
        if (this.allowGrouping && this.groupingModule && !this.isCellBoxMultiSelection) {
            this.setProperties({ gridSettings: { allowSelection: true, selectionSettings: { cellSelectionMode: 'Box', mode: 'Cell', type: 'Multiple' } } }, true);
            this.isCellBoxMultiSelection = true;
        }
        if (this.renderModule && this.grid) {
            this.renderModule.updateGridSettings();
        }
        if (newProp.gridSettings.layout) {
            this.initialLoad();
        }
        if (Object.prototype.hasOwnProperty.call(newProp.gridSettings, 'allowAutoResizing') || newProp.gridSettings.columnWidth) {
            this.layoutRefresh();
            if (this.toolbarModule && this.showToolbar) {
                this.toolbarModule.refreshToolbar();
            }
        }
    }

    private updateChartSettingsProperty(newProp: PivotViewModel): void {
        if (this.showGroupingBar && this.groupingBarModule && newProp.chartSettings &&
            (Object.keys(newProp.chartSettings).indexOf('enableMultipleAxis') !== -1 ||
                (newProp.chartSettings.chartSeries && Object.keys(newProp.chartSettings.chartSeries).indexOf('type') !== -1))) {
            this.groupingBarModule.renderLayout();
            if (this.pivotChartModule) {
                this.groupingBarModule.appendToElement();
            }
        }
        if (isNullOrUndefined(this.pivotChartModule) && this.displayOption.view !== 'Table') {
            this.pivotChartModule = new PivotChart(this);
        }
        const engineModule: PivotEngine | OlapEngine = this.dataType === 'pivot' ? this.engineModule : this.olapEngineModule;
        if (!isNullOrUndefined(this.pivotChartModule) && !isNullOrUndefined(engineModule.pivotValues)) {
            this.pivotChartModule.loadChart(this, this.chartSettings);
        }
        if (!isNullOrUndefined(engineModule.pivotValues) && !isNullOrUndefined(engineModule.fieldList)) {
            this.notify(events.uiUpdate, this);
        }
        if (!isNullOrUndefined(newProp.chartSettings) &&
            Object.prototype.hasOwnProperty.call(newProp.chartSettings, 'value')) {
            this.layoutRefresh();
        }
    }

    private updateEnableRtlProperty(): void {
        if (this.tooltip) {
            this.tooltip.destroy();
        }
        if (this.dataSourceSettings.groupSettings && this.dataSourceSettings.groupSettings.length > 0 && this.clonedDataSet) {
            const dataSet: IDataSet[] | string[][] = this.dataSourceSettings.type === 'CSV' ?
                PivotUtil.getClonedCSVData(this.clonedDataSet as string[][]) as string[][] :
                PivotUtil.getClonedData(this.clonedDataSet as IDataSet[]) as IDataSet[];
            this.setProperties({ dataSourceSettings: { dataSource: dataSet } }, true);
        }
        super.refresh();
        this.updateClass();
    }

    private updateShowGroupingBarProperty(newProp: PivotViewModel): void {
        if (this.element.querySelector('.e-grouping-bar')) {
            this.element.querySelector('.e-grouping-bar').remove();
        } else {
            if (!this.groupingBarModule && this.injectedModules) {
                const groupingBarModule: PivotModuleConstructor =
                    (this.injectedModules as unknown as PivotModuleConstructor[]).filter((module: PivotModuleConstructor): boolean =>
                        module.prototype && module.prototype.getModuleName &&
                    module.prototype.getModuleName() === 'groupingBar')[0];
                if (groupingBarModule) {
                    new (groupingBarModule as unknown as { new (parent: PivotView): GroupingBar })(this);
                }
            }
            if (this.groupingBarModule) {
                this.groupingBarModule.renderLayout();
                if (!this.commonModule) {
                    this.commonModule = new Common(this);
                }
                this.notify(events.initialLoad, {});
            }
        }
        if (isNullOrUndefined(newProp.showFieldList)) {
            this.renderPivotGrid();
        }
    }

    private updateToolbarProperty(): void {
        const gridElement: HTMLElement = this.grid && this.grid.element;
        const gridGroupingElement: HTMLElement = this.groupingBarModule && this.groupingBarModule['groupingTable'];
        const chartElement: HTMLElement = this.chart && this.chart.element;
        const chartGroupingElement: HTMLElement = this.groupingBarModule && this.groupingBarModule['groupingChartTable'];
        if (this.toolbarModule && this.showToolbar) {
            this.toolbarModule.refreshToolbar();
            if (this.displayOption.view === 'Both') {
                const isTableView: boolean = this.displayOption.primary === 'Table';
                if (gridElement) { gridElement.style.display = isTableView ? '' : 'none'; }
                if (gridGroupingElement) { gridGroupingElement.style.display = isTableView ? '' : 'none'; }
                if (chartElement) { chartElement.style.display = isTableView ? 'none' : ''; }
                if (chartGroupingElement) { chartGroupingElement.style.display = isTableView ? 'none' : ''; }
            }
        } else if (this.displayOption.view === 'Both') {
            if (gridElement) { gridElement.style.display = ''; }
            if (gridGroupingElement) { gridGroupingElement.style.display = ''; }
            if (chartElement) { chartElement.style.display = ''; }
            if (chartGroupingElement) { chartGroupingElement.style.display = ''; }
        }
    }

    private toggleButtonState(buttonClass: string, action: string): void {
        const button: HTMLElement = this.element.querySelector('.' + buttonClass);
        if (button) {
            const closestDisabledElement: Element = button.closest('.e-toolbar-item');
            if (closestDisabledElement) {
                if (action === 'add') {
                    closestDisabledElement.classList.add(cls.MENU_DISABLE);
                } else if (action === 'remove') {
                    closestDisabledElement.classList.remove(cls.MENU_DISABLE);
                }
            }
        }
    }

    /**
     * Method to parse the template string.
     *
     * @private
     */

    public templateParser(template: string | object): CompiledPivotTemplate {
        if (template) {
            try {
                if (typeof template === 'string' && document.querySelectorAll(template).length) {
                    return compile(document.querySelector(template).innerHTML.trim()) as CompiledPivotTemplate;
                } else {
                    return compile(template as string | PivotTemplate) as CompiledPivotTemplate;
                }
            } catch (error) {
                return compile(template as string | PivotTemplate) as CompiledPivotTemplate;
            }
        }
        return undefined;
    }

    /**
     * Method to get the cell template.
     *
     * @private
     */

    public getCellTemplate(): CompiledPivotTemplate {
        return this.cellTemplateFn;
    }

    /**
     * @hidden
     */

    public appendHtml(node: Element, innerHtml: string | Element): Element {
        const tempElement: HTMLElement = document.createElement('div');
        tempElement.innerHTML = innerHtml as string;
        if (!isNullOrUndefined(tempElement.firstChild)) {
            node.appendChild(tempElement.firstChild);
        }
        return node;
    }

    /**
     * Render the UI section of PivotView.
     *
     * @returns {void}
     * @hidden
     */
    public renderPivotGrid(): void {
        if (this.isDestroyed) {
            return;
        }
        if (this.gridSettings.layout === 'Flat' && this.flatLayoutModule) {
            this.flatLayoutModule.render();
            return;
        }
        this.isEmptyGrid = false;
        this.notEmpty = true;
        this.clearTemplate();
        if (this.showGroupingBar && this.groupingBarModule) {
            if (this.pivotChartModule) {
                this.appendChartElement();
            }
            this.groupingBarModule.appendToElement();
        }
        if (this.pivotChartModule) {
            this.pivotChartModule.engineModule = this.engineModule;
            this.pivotChartModule.loadChart(this, this.chartSettings);
            if (this.enableRtl && this.chart && document.body.getAttribute('dir') !== 'rtl') {
                addClass([this.chart.element], cls.PIVOTCHART_LTR);
            }
        }
        if (this.enableVirtualization) {
            this.virtualscrollModule = new VirtualScroll(this);
        }
        if (this.allowDrillThrough || this.editSettings.allowEditing) {
            this.drillThroughModule = this.drillThroughModule || new DrillThrough(this);
        }
        if (this.enablePaging) {
            this.notify(events.initPivotPager, this);
        }
        if (this.displayOption.view !== 'Chart') {
            if (this.hyperlinkSettings) {
                this.isRowCellHyperlink = (this.hyperlinkSettings.showRowHeaderHyperlink ?
                    true : this.hyperlinkSettings.showHyperlink ? true : false);
                this.isColumnCellHyperlink = (this.hyperlinkSettings.showColumnHeaderHyperlink ?
                    true : this.hyperlinkSettings.showHyperlink ? true : false);
                this.isValueCellHyperlink = (this.hyperlinkSettings.showValueCellHyperlink ?
                    true : this.hyperlinkSettings.showHyperlink ? true : false);
                this.isSummaryCellHyperlink = (this.hyperlinkSettings.showSummaryCellHyperlink ?
                    true : this.hyperlinkSettings.showHyperlink ? true : false);
                this.applyHyperlinkSettings();
            }
            this.renderModule = this.renderModule ? this.renderModule : new Render(this);
            this.renderModule.render(true);
        } else if (this.grid) {
            remove(this.grid.element);
        }
        if (this.showFieldList || this.allowNumberFormatting || this.allowCalculatedField ||
            this.toolbar || this.allowGrouping || this.gridSettings.contextMenuItems) {
            this.notify(events.uiUpdate, this);
            if (this.pivotFieldListModule && this.allowDeferLayoutUpdate) {
                this.pivotFieldListModule.clonedDataSource = PivotUtil.getClonedDataSourceSettings(this.dataSourceSettings);
            }
        }
        if (this.allowConditionalFormatting) {
            this.applyFormatting(this.pivotValues);
        }
        if (this.showToolbar) {
            if (this.displayOption.view === 'Both' && this.chart && this.grid) {
                if (this.showGroupingBar && this.groupingBarModule && this.element.querySelector('.' + cls.GROUPING_BAR_CLASS)) {
                    this.groupingBarModule.refreshUI();
                }
                if (this.toolbarModule && this.toolbarModule.toolbar) {
                    this.toolbarModule.toolbar.width = this.getGridWidthAsNumber();
                }
                if (this.chartSettings.enableScrollOnMultiAxis && this.chartSettings.enableMultipleAxis) {
                    (this.element.querySelector('.' + cls.PIVOTCHART) as HTMLElement).style.width = formatUnit(this.getGridWidthAsNumber());
                }
                this.chart.width = formatUnit(this.getGridWidthAsNumber());
                if (this.currentView === 'Table') {
                    this.grid.element.style.display = '';
                    this.chart.element.style.display = 'none';
                    if (this.chartSettings.enableMultipleAxis && this.chartSettings.enableScrollOnMultiAxis) {
                        (this.element.querySelector('.e-pivotchart') as HTMLElement).style.display = 'none';
                    }
                } else {
                    this.grid.element.style.display = 'none';
                    this.chart.element.style.display = '';
                    if (this.chartSettings.enableMultipleAxis && this.chartSettings.enableScrollOnMultiAxis) {
                        (this.element.querySelector('.e-pivotchart') as HTMLElement).style.display = '';
                    }
                }
            }
        }
        if (this.toolbarModule) {
            PivotUtil.toggleFieldListIconVisibility(this);
            if (this.toolbarModule && this.toolbarModule.action !== 'New' && this.toolbarModule.action !== 'Load'
                && this.toolbarModule.action !== 'Remove' && this.actionObj.actionName !== events.fieldListRefresh &&
                this.actionObj.actionName !== events.showFieldList) {
                this.isModified = true;
            }
            if (!this.isInitialRendering) {
                this.isModified = false;
                this.isInitialRendering = !this.isInitialRendering;
            }
            this.toolbarModule.action = '';
        }
    }

    /**
     * Appends the chart element to the DOM, based on the component's display options and settings.
     *
     * @returns {void}
     * @hidden
     */

    public appendChartElement(): void {
        if (!select('#' + this.element.id + '_chart', this.element)) {
            if (this.displayOption.view === 'Both') {
                if (this.displayOption.primary === 'Chart') {
                    (this.element.insertBefore(
                        (createElement('div', {
                            className: cls.PIVOTCHART, id: this.element.id + '_chart'
                        })), this.element.querySelector('.' + cls.GRID_CLASS)));
                } else {
                    (this.element.appendChild(createElement('div', {
                        className: cls.PIVOTCHART, id: this.element.id + '_chart'
                    })));
                }
            } else {
                this.element.appendChild(createElement('div', {
                    className: cls.PIVOTCHART, id: this.element.id + '_chart'
                }));
            }
            let width: string = this.isFullScreen ? this.getWidthAsNumber().toString() : this.width.toString();
            if (this.showToolbar && this.grid) {
                width = this.getGridWidthAsNumber().toString();
            }
            const height: string | number = this.pivotChartModule.getChartHeight();
            let tmpChart: Chart | AccumulationChart;
            if (this.chartSettings && this.chartSettings.chartSeries &&
                this.pivotChartModule['accumulationType'].indexOf(this.chartSettings.chartSeries.type) > -1) {
                tmpChart = new AccumulationChart({ width: width, height: height });
            } else {
                tmpChart = new Chart({ width: width, height: height });
            }
            tmpChart.appendTo(select('#' + this.element.id + '_chart', this.element) as HTMLElement);
            if (this.showToolbar) {
                if (this.displayOption.view === 'Both' && this.currentView === 'Chart') {
                    this.grid.element.style.display = 'none';
                }
                if (this.currentView !== 'Chart') {
                    (select('#' + this.element.id + '_chart', this.element) as HTMLElement).style.display = 'none';
                }
            }
        }
    }


    /**
     * @hidden
     */

    public showWaitingPopup(): void {
        if (this.grid && this.grid.element && !this.spinnerTemplate && this.currentView === 'Table') {
            showSpinner(this.grid.element);
        } else {
            showSpinner(this.element);
        }
    }

    /**
     * @hidden
     */

    public hideWaitingPopup(): void {
        if (this.grid && this.grid.element && !this.spinnerTemplate && this.currentView === 'Table') {
            hideSpinner(this.grid.element);
        } else {
            hideSpinner(this.element);
        }
    }

    /**
     * Updates the PivotEngine using dataSource from Pivot View component.
     *
     * @function updateDataSource
     * @returns {void}
     * @hidden
     */

    public updateDataSource(): void {
        this.showWaitingPopup();
        const pivot: PivotView = this as PivotView;
        //setTimeout(() => {
        const isSorted: boolean = !isNullOrUndefined(pivot.lastSortInfo) && Object.keys(pivot.lastSortInfo).length > 0 ? true : false;
        const isFiltered: boolean = !isNullOrUndefined(pivot.lastFilterInfo) && Object.keys(pivot.lastFilterInfo).length > 0 ? true : false;
        const isAggChange: boolean = !isNullOrUndefined(pivot.lastAggregationInfo) && Object.keys(pivot.lastAggregationInfo).length > 0 ?
            true : false;
        const isCalcChange: boolean = !isNullOrUndefined(pivot.lastCalcFieldInfo) && Object.keys(pivot.lastCalcFieldInfo).length > 0 ?
            true : false;

        const args: EnginePopulatingEventArgs = {
            dataSourceSettings: PivotUtil.getClonedDataSourceSettings(pivot.dataSourceSettings)
        };
        pivot.trigger(events.enginePopulating, args, (observedArgs: EnginePopulatingEventArgs) => {
            this.populateUpdatedDataSource(observedArgs, isSorted, isFiltered, isAggChange, isCalcChange);
        });
        //});
    }

    private populateUpdatedDataSource(
        observedArgs: EnginePopulatingEventArgs, isSorted: boolean, isFiltered: boolean,
        isAggChange: boolean, isCalcChange: boolean
    ): void {

        if (!((this.enableVirtualization || this.enablePaging) && (isSorted || isFiltered || isAggChange || isCalcChange))) {
            PivotUtil.updateDataSourceSettings(this, observedArgs.dataSourceSettings);
        }
        this.updatePageSettings(false);
        if (isSorted && (this.dataSourceSettings.valueSortSettings.headerText !== '' ||
                this.dataSourceSettings.valueSortSettings.rowHeaderText !== '' ||
                    this.dataSourceSettings.valueSortSettings.columnHeaderText !== '')) {
            this.setProperties({ dataSourceSettings: { valueSortSettings: { headerText: '', rowHeaderText: '', columnHeaderText: '' } } }, true);
        }
        if (this.dataType === 'pivot' && (this.enableVirtualization || this.enablePaging) && (isSorted || isFiltered || isAggChange || isCalcChange)) {
            if (isSorted) {
                if (this.dataSourceSettings.mode === 'Server') {
                    this.getEngine('onSort', null, this.lastSortInfo, null, null, null, null);
                } else {
                    this.engineModule.onSort(this.lastSortInfo, this.dataSourceSettings);
                }
                this.lastSortInfo = {};
            }
            if (isAggChange) {
                if (this.dataSourceSettings.mode === 'Server') {
                    this.getEngine('onAggregation', null, null, this.lastAggregationInfo, null, null, null);
                } else {
                    this.engineModule.onAggregation(this.lastAggregationInfo, this.dataSourceSettings);
                }
                this.lastAggregationInfo = {};
            }
            if (isCalcChange) {
                if (this.dataSourceSettings.mode === 'Server') {
                    this.getEngine('onCalcOperation', null, null, null, this.lastCalcFieldInfo, null, null);
                } else {
                    this.engineModule.onCalcOperation(this.lastCalcFieldInfo, this.dataSourceSettings);
                }
                this.lastCalcFieldInfo = {};
            }
            if (isFiltered) {
                if (this.dataSourceSettings.mode === 'Server') {
                    this.getEngine('onFilter', null, null, null, null, this.lastFilterInfo, null);
                } else {
                    this.engineModule.onFilter(this.lastFilterInfo, this.dataSourceSettings as IDataOptions);
                }
                this.lastFilterInfo = {};
            }
            this.allowServerDataBinding = false;
            this.setProperties({ pivotValues: this.engineModule.pivotValues }, true);
            this.allowServerDataBinding = true;
            if (this.dataSourceSettings.mode !== 'Server') {
                this.enginePopulatedEventMethod('updateDataSource');
            }
        } else {
            if (this.dataType === 'olap') {
                this.populateUpdatedOlapData(isCalcChange, isSorted);

            } else {
                const customProperties: ICustomProperties = {
                    mode: '',
                    savedFieldList: this.engineModule.fieldList,
                    pageSettings: this.pageSettings,
                    enableValueSorting: this.enableValueSorting,
                    isDrillThrough: (this.allowDrillThrough || this.editSettings.allowEditing),
                    localeObj: this.localeObj,
                    fieldsType: this.fieldsType,
                    clonedReport: this.clonedReport,
                    globalize: this.globalize,
                    currenyCode: this.currencyCode,
                    enablePaging: this.enablePaging,
                    enableVirtualization: this.enableVirtualization,
                    allowDataCompression: this.allowDataCompression,
                    enableHtmlSanitizer: this.enableHtmlSanitizer,
                    enableOptimizedRendering: this.enableVirtualization && this.virtualscrollModule &&
                        this.virtualScrollSettings.allowSinglePage,
                    isTabularLayout: this.isTabular
                };
                if (this.dataSourceSettings.mode === 'Server') {
                    if (isSorted) {
                        this.getEngine('onSort', null, this.lastSortInfo, null, null, null, null);
                    }
                    else if (isAggChange) {
                        this.getEngine('onAggregation', null, null, this.lastAggregationInfo, null, null, null);
                    }
                    else if (isCalcChange) {
                        this.getEngine('onCalcOperation', null, null, null, this.lastCalcFieldInfo, null, null);
                    }
                    else if (isFiltered) {
                        this.getEngine('onFilter', null, null, null, null, this.lastFilterInfo, null);
                    }
                    else {
                        this.getEngine('onDrop', null, null, null, null, null, null);
                    }
                } else {
                    this.engineModule.renderEngine(
                        this.dataSourceSettings as IDataOptions, customProperties, this.aggregateCellInfo ?
                            this.getValueCellInfo.bind(this) : undefined, this.onHeadersSort ? this.getHeaderSortInfo.bind(this)
                            : undefined);
                    this.allowServerDataBinding = false;
                    this.setProperties({ pivotValues: this.engineModule.pivotValues }, true);
                    this.allowServerDataBinding = true;
                    this.enginePopulatedEventMethod('updateDataSource');
                }
                this.lastSortInfo = {};
                this.lastAggregationInfo = {};
                this.lastCalcFieldInfo = {};
                this.lastFilterInfo = {};
            }
        }

    }

    private populateUpdatedOlapData(isCalcChange: boolean, isSorted: boolean): void {
        const customProperties: IOlapCustomProperties = {
            mode: '',
            savedFieldList: this.olapEngineModule.fieldList,
            savedFieldListData: this.olapEngineModule.fieldListData,
            pageSettings: this.pageSettings,
            enableValueSorting: this.enableValueSorting,
            isDrillThrough: (this.allowDrillThrough || this.editSettings.allowEditing),
            localeObj: this.localeObj,
            enableVirtualization: this.enableVirtualization
        };
        if (isCalcChange || isSorted) {
            this.olapEngineModule.savedFieldList = this.olapEngineModule.fieldList;
            this.olapEngineModule.savedFieldListData = this.olapEngineModule.fieldListData;
            if (isCalcChange) {
                this.olapEngineModule.updateCalcFields(this.dataSourceSettings as IDataOptions, this.lastCalcFieldInfo);
                this.lastCalcFieldInfo = {};
            } else {
                this.olapEngineModule.onSort(this.dataSourceSettings as IDataOptions);
                this.lastSortInfo = {};
            }
        } else {
            PivotUtil.renderOlapEngine(this, customProperties);
        }
        this.allowServerDataBinding = false;
        this.setProperties({ pivotValues: this.olapEngineModule.pivotValues }, true);
        this.allowServerDataBinding = true;
        this.enginePopulatedEventMethod('updateDataSource');
    }

    private refreshPageData(): void {
        const args: EnginePopulatingEventArgs = {
            dataSourceSettings: PivotUtil.getClonedDataSourceSettings(this.dataSourceSettings)
        };
        if (this.actionObj.actionName && this.actionObj.actionName !== '') {
            this.actionBeginMethod();
        }
        this.showWaitingPopup();
        this.trigger(events.enginePopulating, args);
        if (this.dataType === 'pivot') {
            if (this.dataSourceSettings.mode === 'Server') {
                this.getEngine('onPageChange', null, null, null, null, null, null);
            } else {
                this.engineModule.generateGridData(
                    this.dataSourceSettings, true, false, this.engineModule.headerCollection, true);
            }
            this.setProperties({ pivotValues: this.engineModule.pivotValues }, true);
            this.enginePopulatedEventMethod('updateDataSource');
        }
        this.actionObj.actionName = this.getActionCompleteName();
        if (this.actionObj.actionName && this.actionObj.actionName !== '') {
            this.actionCompleteMethod();
        }
    }

    /**
     * Export the Pivot table data to an Excel file (.xlsx).
     * This method serializes the table with its current view state, including `filtering`, `sorting`, and `drill positions`, and produces an Excel file for further analysis.
     * See the [`excel export`](../../pivotview/excel-export) section in the Pivot Table documentation for implementation details
     *
     * @param {ExcelExportProperties} excelExportProperties - Defines the export properties for customizing the table, such as custom columns, data source, and theme.
     * @param {boolean} isMultipleExport - Specifies whether multiple exports are enabled.
     * @param {workbook} workbook - Defines the Workbook if multiple exports are enabled.
     * @param {boolean} isBlob - If set to true, the exported file will be returned as blob data.
     * @returns {Promise<Workbook>} A promise that resolves to the generated Excel workbook.
     *
     * @example
     * const pivot = new PivotView({
     *   allowExcelExport: true,
     * });
     * pivot.appendTo('#PivotView');
     * pivot.excelExport();
     *
     * @see {@link allowExcelExport}
     */
    public excelExport(
        excelExportProperties?: ExcelExportProperties, isMultipleExport?: boolean, workbook?: Workbook, isBlob?: boolean
    ): Promise<Workbook> {
        if (this.gridSettings.layout === 'Flat') {
            return this.exportFlat('Excel', excelExportProperties, isMultipleExport, workbook, isBlob) as Promise<Workbook>;
        }
        this.isBlobData = isBlob;
        if (this.dataSourceSettings.mode === 'Server') {
            this.getEngine('onExcelExport', null, null, null, null, null, null, null, null, excelExportProperties);
        } else {
            if (isNullOrUndefined(this.excelExportModule)) {
                return null;
            }
            const exportPivots: string[] = excelExportProperties ? excelExportProperties.pivotTableIds : undefined;
            if (exportPivots && exportPivots.length && isMultipleExport) {
                const pivotIds: string[] = exportPivots.slice();
                return this.exportMultipleExcelPivotTable(pivotIds, excelExportProperties, isMultipleExport, workbook, isBlob);
            }
            else {
                this.excelExportModule.exportToExcel('Excel', excelExportProperties, isBlob);
            }
            this.actionObj.actionName = this.getActionCompleteName();
            const actionInfo: PivotActionInfo = {
                exportInfo: { type: this.exportType, info: excelExportProperties }
            };
            this.actionObj.actionInfo = actionInfo;
            if (this.actionObj.actionName) {
                this.actionCompleteMethod();
            }
        }
        return null;
    }

    private exportMultipleExcelPivotTable(
        pivotIds: string[], excelExportProperties?: ExcelExportProperties, isMultipleExport?: boolean,
        workbook?: Workbook, isBlob?: boolean
    ): Promise<Workbook> {
        const pivot: PivotView = this as PivotView;
        if (pivotIds.length !== 0) {
            const currentPivotId: string = pivotIds.shift();
            const currentPivotInstance: PivotView = select('#' + currentPivotId, document) ?
                getInstance(select('#' + currentPivotId, document), PivotView) as PivotView : undefined;
            const exportPromise: Promise<Workbook> = currentPivotInstance && currentPivotInstance.excelExportModule ?
                this.excelExportModule.exportToExcel('Excel', excelExportProperties, isBlob, workbook, isMultipleExport, currentPivotInstance) : null;
            if (!isNullOrUndefined(exportPromise)) {
                return exportPromise.then(function (exportedGridResults: Workbook): Promise<Workbook> {
                    isMultipleExport = pivotIds.length === 1 ? false : true;
                    return pivot.exportMultipleExcelPivotTable(
                        pivotIds, excelExportProperties, isMultipleExport, exportedGridResults, isBlob
                    );
                });
            }
        }
        return null;
    }

    private exportFlat(type: 'Excel' | 'CSV' | 'PDF', properties: ExcelExportProperties | PdfExportProperties,
                       multiple?: boolean, document?: Workbook | Object, blob?: boolean): Promise<Object> {
        if (this.flatLayoutModule) { return this.flatLayoutModule.output.export(type, properties, multiple, document, blob); }
        return new Promise<Object>((resolve: (value: Object) => void, reject: (error: Error) => void) => {
            const error: Error = new Error('Flat layout requires the FlatLayout module.');
            this.actionFailureMethod(error); reject(error);
        });
    }

    /**
     * Exports the Pivot Table data to the specified format, preserving structure when exporting to Excel.
     *
     * This method exports the Pivot Table's data using the provided `ExportType` value:
     * - When using `ExportType.Excel`, the export retains the native Excel Pivot Table structure, enabling features such as filtering, field rearrangement, and drill-down.
     * - When using `ExportType.CSV`, the data is flattened into a simple tabular format without Pivot-specific functionality.
     *
     * > **Note:** This method is only supported when server-side aggregation mode is enabled (`dataSourceSettings.mode = 'Server'`)
     * and the `allowExcelExport` property is set to `true`.
     *
     * @param {ExportType} [exportType=ExportType.Excel] - Specifies the export format:
     * - `ExportType.Excel`: Exports with native Excel Pivot Table features.
     * - `ExportType.CSV`: Exports as a comma-separated values file.
     * If not specified, the default is `ExportType.Excel`.
     *
     * @returns {void}
     *
     * @example
     * const pivotObj = new PivotView({
     *     dataSourceSettings: {
     *         url: 'https://services.syncfusion.com/js/production/api/pivot/post',
     *         mode: 'Server',
     *     },
     *     allowExcelExport: true,
     * });
     * pivotObj.appendTo('#PivotView');
     *
     * document.getElementById('export-btn').onclick = () => {
     *     pivotObj.exportAsPivot(ExportType.Excel);
     * };
     */
    public exportAsPivot(exportType?: PivotExportType): void {
        if (this.dataSourceSettings.mode === 'Server') {
            if (exportType === 'CSV') {
                this.getEngine('onPivotCsvExport', null, null, null, null, null, null, null, null, null, true);
            } else {
                this.getEngine('onPivotExcelExport', null, null, null, null, null, null, null, null, null, true);
            }
        }
    }

    /**
     * Exports the current rendered PivotView table to standalone HTML.
     * This API is available only when `allowHtmlExport` is enabled and `HtmlExport` is injected.
     *
     * @param {HtmlExportProperties} properties - Specifies the HTML file name and document options.
     * @param {boolean} isBlob - Specifies whether to return the HTML as a Blob without downloading it.
     * @returns {Promise<string | Blob>} The exported HTML content or Blob.
     */
    public exportToHTML(properties?: HtmlExportProperties, isBlob?: boolean): Promise<string | Blob> {
        if (!this.allowHtmlExport || !this.htmlExportModule) {
            return Promise.reject(new Error('HTML export is not enabled.'));
        }
        return this.htmlExportModule.exportToHTML(properties, isBlob);
    }

    /**
     * Exports the current visible PivotView composition as an image.
     *
     * @param {string} format - Specifies PNG, JPEG, or SVG output.
     * @param {ImageExportProperties} properties - Specifies the image file name and rendering options.
     * @param {boolean} isBlob - Specifies whether to return a Blob without downloading it.
     * @returns {Promise<Blob | string>} The exported image data.
     */
    public exportToImage(format: ImageExportType, properties?: ImageExportProperties, isBlob?: boolean): Promise<Blob | string> {
        if (!this.allowImageExport || !this.htmlExportModule) {
            return Promise.reject(new Error('Image export is not enabled.'));
        }
        return this.htmlExportModule.exportToImage(format, properties, isBlob);
    }

    /**
     * Exports the current Pivot Table view to a CSV file in a flattened, tabular (non-pivot) format.
     * This method captures the table's visible state, including applied `filtering`, `sorting`, and `drilling`, and generates a comma-separated values file.
     * Explore the [`csvExport`](../../pivotview/excel-export#export-data-to-a-csv-file) guide for advanced usage in Pivot Table.
     *
     * @param {ExcelExportProperties} excelExportProperties - Defines the export properties for customizing the table, such as custom columns, data source, and theme.
     * @param {boolean} isMultipleExport - Specifies whether multiple exports are enabled.
     * @param {workbook} workbook - Defines the Workbook if multiple exports are enabled.
     * @param {boolean} isBlob - If set to true, the export will be returned as blob data.
     * @returns {void}
     *
     * @example
     * const pivot = new PivotView({
     *   allowExcelExport: true,
     * });
     * pivot.appendTo('#PivotView');
     * pivot.csvExport();
     *
     * @see {@link DataSourceSettings}
     */
    public csvExport(
        excelExportProperties?: ExcelExportProperties, isMultipleExport?: boolean, workbook?: Workbook, isBlob?: boolean
    ): void {
        if (this.gridSettings.layout === 'Flat') {
            this.exportFlat('CSV', excelExportProperties, isMultipleExport, workbook, isBlob).catch(() => undefined);
            return;
        }
        if (this.dataSourceSettings.mode === 'Server') {
            this.getEngine('onCsvExport', null, null, null, null, null, null, null, null, excelExportProperties);
        } else {
            if ((this.enableVirtualization || this.enablePaging || this.allowEngineExport || (this.allowConditionalFormatting
                 && this.dataSourceSettings.conditionalFormatSettings.length > 0))) {
                if (isNullOrUndefined(this.excelExportModule)) {
                    return null;
                }
                this.excelExportModule.exportToExcel('CSV', excelExportProperties, isBlob);
            } else {
                this.exportType = 'CSV';
                this.grid.csvExport(excelExportProperties, isMultipleExport, workbook, isBlob);
            }
            this.actionObj.actionName = this.getActionCompleteName();
            const actionInfo: PivotActionInfo = {
                exportInfo: { type: this.exportType, info: excelExportProperties }
            };
            this.actionObj.actionInfo = actionInfo;
            if (this.actionObj.actionName) {
                this.actionCompleteMethod();
            }
        }
    }

    /**
     *
     * Export pivot table data to PDF document.
     *
     * @param  {PdfExportProperties} pdfExportProperties - Defines the export properties of the Grid.
     * @param  {boolean} isMultipleExport - Define to enable multiple export.
     * @param  {Object} pdfDoc - Defined the PDF document if multiple export is enabled.
     * @param  {boolean} isBlob - If 'isBlob' set to true, then it will be returned as blob data.
     * @returns {Promise<object>} - Returns the pivot table data to PDF document
     */
    private gridPdfExport(
        pdfExportProperties?: PdfExportProperties, isMultipleExport?: boolean, pdfDoc?: object, isBlob?: boolean
    ): Promise<object> {
        if (isNullOrUndefined(this.pdfExportModule) && this.dataSourceSettings.mode !== 'Server') {
            return null;
        }
        const args: BeforeExportEventArgs = {
            pdfExportProperties: pdfExportProperties, isMultipleExport: isMultipleExport, isBlob: isBlob, pdfDoc: pdfDoc, currentExportView: 'Table',
            pdfMargins: {}
        };
        let pdfDocument: Promise<object> = null;
        this.trigger(events.beforeExport, args);
        if (this.pdfExportModule) {
            this.pdfExportModule.exportProperties = args;
        }
        if (this.dataSourceSettings.mode === 'Server') {
            pdfDocument = this.grid.pdfExport(args.pdfExportProperties, args.isMultipleExport, args.pdfDoc, args.isBlob);
        } else {
            const exportPivots: string[] = (args && args.pdfExportProperties) ? args.pdfExportProperties.pivotTableIds : undefined;
            if (exportPivots && exportPivots.length && args.isMultipleExport) {
                const pivotIds: string[] = exportPivots.slice();
                pdfDocument = this.exportMultiplePdfPivotTable(
                    pivotIds, args.pdfExportProperties, args.isMultipleExport, args.pdfDoc, args.isBlob
                );
            }
            else {
                pdfDocument = this.pdfExportModule.exportToPDF(args.pdfExportProperties, args.isMultipleExport, args.pdfDoc, args.isBlob);
            }
        }
        this.actionObj.actionName = this.getActionCompleteName();
        const actionInfo: PivotActionInfo = {
            exportInfo: { type: 'PDF', info: pdfExportProperties }
        };
        this.actionObj.actionInfo = actionInfo;
        if (this.actionObj.actionName) {
            this.actionCompleteMethod();
        }
        return pdfDocument;
    }

    private exportMultiplePdfPivotTable(
        pivotIds: string[], pdfExportProperties?: PdfExportProperties, isMultipleExport?: boolean,
        pdfDoc?: object, isBlob?: boolean
    ): Promise<object> {
        const pivot: PivotView = this as PivotView;
        if (pivotIds.length !== 0) {
            const currentPivotId: string = pivotIds.shift();
            const currentPivotInstance: PivotView = select('#' + currentPivotId, document) ?
                getInstance(select('#' + currentPivotId, document), PivotView) as PivotView : undefined;
            if (currentPivotInstance.pdfExportModule) {
                currentPivotInstance.pdfExportModule.exportProperties = {
                    pdfExportProperties: pdfExportProperties,
                    isMultipleExport: isMultipleExport,
                    isBlob: isBlob,
                    pdfDoc: pdfDoc,
                    currentExportView: 'Table',
                    pdfMargins: {}
                };
                const exportPromise: Promise<object> = currentPivotInstance.pdfExportModule ?
                    currentPivotInstance.pdfExportModule.exportToPDF(
                        pdfExportProperties, isMultipleExport, pdfDoc, isBlob, currentPivotInstance
                    ) as Promise<object> : Promise.resolve({} as object);
                return exportPromise.then(function (exportedPivotResults: object): Promise<object> {
                    isMultipleExport = pivotIds.length === 1 ? false : true;
                    return pivot.exportMultiplePdfPivotTable(pivotIds, pdfExportProperties, isMultipleExport, exportedPivotResults, isBlob);
                });
            }
        }
        return null;
    }

    /**
     * Exports the currently rendered `Pivot Chart` to a file (for example, PNG, JPEG, SVG, or PDF), depending on the configured options.
     * This method targets the chart visualization produced by the `PivotView` and saves it independently of the grid data. The exported content reflects the chart’s current state, including theme and runtime interactions.
     * > Note: Ensure that the chart is currently visible by configuring {@link DisplayOption} (for example, set view to 'Chart' or 'Both'). If no chart is rendered, this method performs no action.
     * Learn more about the [`chartExport`](../../pivotview/pivot-chart#export) feature in Pivot Table.
     *
     * @param {ExportType} type - Defines the export type.
     * @param {PdfExportProperties} pdfExportProperties - Allows to define the export properties for the chart.
     * @param {boolean} isMultipleExport - Allows to export multiple tables and charts into a single PDF document.
     * @param {Object} pdfDoc - Allows the export of an external PDF document along with current PDF document.
     * @param {boolean} isBlob - Allows the PDF document to be saved as blob data.
     * @returns {Promise<object>} - Method returns the pivot chart as PDF and image formats like PNG, JPEG, and SVG.
     *
     * @example
     * const pivot = new PivotView({
     *   displayOption: { view: 'Both', primary: 'Chart' },
     *   allowPdfExport: true,
     * });
     * pivot.appendTo('#PivotView');
     * pivot.chartExport();
     *
     * @see {@link DisplayOption}
     */
    public chartExport(
        type: ExportType, pdfExportProperties?: PdfExportProperties, isMultipleExport?: boolean, pdfDoc?: object, isBlob?: boolean
    ): Promise<object> {
        const args: BeforeExportEventArgs = {
            pdfExportProperties: pdfExportProperties, isMultipleExport: isMultipleExport, isBlob: isBlob, pdfDoc: pdfDoc,
            type: type, currentExportView: 'Chart', pdfMargins: {}
        };
        this.trigger(events.beforeExport, args);
        if (this.chartExportModule) {
            this.chartExportModule.exportProperties = args;
        }
        let pdfDocument: Promise<object> | void;
        const fileName: string = args.fileName ? args.fileName : (!isNullOrUndefined(pdfExportProperties) &&
        !isNullOrUndefined(pdfExportProperties.fileName)) ? pdfExportProperties.fileName : 'default';
        if (type === 'PDF') {
            pdfDocument = this.chartExportModule.pdfChartExport(args.pdfExportProperties, args.pdfDoc, args.isMultipleExport, args.isBlob);
        } else {
            const orientation: PdfPageOrientation = (args.orientation === 0 || args.orientation) ? args.orientation :
                (!isNullOrUndefined(pdfExportProperties) && !isNullOrUndefined(pdfExportProperties.pageOrientation)) ? (pdfExportProperties.pageOrientation === 'Landscape' ?
                    PdfPageOrientation.Landscape : PdfPageOrientation.Portrait) : PdfPageOrientation.Landscape;
            pdfDocument = this.chart.exportModule.export(args.type, fileName, orientation, null);
        }
        this.actionObj.actionName = this.getActionCompleteName();
        const actionInfo: PivotActionInfo = {
            exportInfo: { type: type, info: fileName }
        };
        this.actionObj.actionInfo = actionInfo;
        if (this.actionObj.actionName) {
            this.actionCompleteMethod();
        }
        return pdfDocument as Promise<object>;
    }

    /**
     * Exports the current Pivot Table view to a PDF document.
     * This method captures the table with its active state—including applied `filters`, `sorting`, and `drill-down` levels—and generates a read-only PDF suitable for sharing.
     * Learn more about the [`pdfExport`](../../pivotview/pdf-export) feature in Pivot Table.
     *
     * @param {PdfExportProperties} pdfExportProperties - Allows to define the export properties for the table and chart.
     * @param {boolean} isMultipleExport - Allows to export multiple tables and charts into a single PDF document.
     * @param {Object} pdfDoc - Allows the export of an external PDF document along with current PDF document.
     * @param {boolean} isBlob - Allows the PDF document to be saved as blob data.
     * @param {boolean} exportBothTableAndChart - When the `view` property inside the `displayOption` is set to **Both**, both table and chart data can be exported into a single PDF document.
     * @returns {Promise<object>} - Method returns the both pivot table and pivot chart in a same PDF document.
     *
     * @example
     * const pivot = new PivotView({
     *   allowPdfExport: true,
     * });
     * pivot.appendTo('#PivotView');
     * pivot.pdfExport();
     *
     * @see {@link allowPdfExport}
     */
    public pdfExport(
        pdfExportProperties?: PdfExportProperties, isMultipleExport?: boolean, pdfDoc?: object,
        isBlob?: boolean, exportBothTableAndChart?: boolean
    ): Promise<object> {
        if (this.gridSettings.layout === 'Flat') {
            if (exportBothTableAndChart && this.displayOption.view === 'Both') {
                if (this.displayOption.primary === 'Chart') {
                    return this.chartExport('PDF', pdfExportProperties, true, pdfDoc, false).then((chartDocument: object) =>
                        this.exportFlat('PDF', pdfExportProperties, isMultipleExport, chartDocument, isBlob));
                }
                return this.exportFlat('PDF', pdfExportProperties, true, pdfDoc, false).then((tableDocument: object) =>
                    this.chartExport('PDF', pdfExportProperties, isMultipleExport, tableDocument, isBlob));
            }
            return this.exportFlat('PDF', pdfExportProperties, isMultipleExport, pdfDoc, isBlob);
        }
        let pdfDocument: Promise<object> = null;
        return new Promise((resolve: (value: Promise<object>) => void) => {
            if (exportBothTableAndChart && this.displayOption.view === 'Both') {
                if (this.displayOption.primary === 'Chart') {
                    const chartAndTableExportDocument: Promise<object> = this.chartExport('PDF', pdfExportProperties, true, pdfDoc, false);
                    chartAndTableExportDocument.then((pdfData: object) => {
                        pdfDocument = this.gridPdfExport(pdfExportProperties, isMultipleExport, pdfData, isBlob);
                        resolve(pdfDocument);
                    });
                } else {
                    const tableAndChartExportDocument: Promise<object> = this.gridPdfExport(pdfExportProperties, true, pdfDoc, false);
                    tableAndChartExportDocument.then((pdfData: object) => {
                        pdfDocument = this.chartExport('PDF', pdfExportProperties, isMultipleExport, pdfData, isBlob);
                        resolve(pdfDocument);
                    });
                }
            } else {
                const tableExportDocumnt: Promise<object> = this.gridPdfExport(pdfExportProperties, isMultipleExport, pdfDoc, isBlob);
                resolve(tableExportDocumnt);
            }
        });
    }

    /**
     * Prints the rendered `Pivot Chart` using the browser’s native print dialog.
     * This method triggers the host browser’s print workflow for the current chart visualization, enabling quick hard copies or print-to-PDF based on the print settings.
     * > Note: Ensure that a chart is currently displayed via {@link DisplayOption} (for example, set view to 'Chart' or 'Both') so that there is printable chart content.
     *
     * See the [`printChart`](../../pivotview/pivot-chart#print) section in the Pivot Table documentation for implementation details
     *
     * @returns {void}
     *
     * @example
     * const pivot = new PivotView({
     *   displayOption: { view: 'Chart' },
     * });
     * pivot.appendTo('#PivotView');
     * pivot.printChart();
     *
     * @see {@link DisplayOption}
     */

    public printChart(): void {
        if (this.chart) {
            this.chart.print();
        }
    }

    /** @hidden */

    public onDrill(target: Element, chartDrillInfo?: ChartLabelInfo): void {
        let delimiter: string = (this.dataSourceSettings.drilledMembers[0] && this.dataSourceSettings.drilledMembers[0].delimiter) ?
            this.dataSourceSettings.drilledMembers[0].delimiter : '**';
        let fieldName: string = '';
        let axis: string = '';
        let action: string = '';
        if (chartDrillInfo) {
            fieldName = chartDrillInfo.fieldName;
            axis = chartDrillInfo.cell.axis;
            action = chartDrillInfo.isDrilled ? 'up' : 'down';
        } else {
            const rowHeaderCell: Element = target.closest('td.e-rowsheader');
            axis = rowHeaderCell ? 'row' : 'column';
            fieldName = axis === 'row' ? closest(target, 'td').getAttribute('fieldname') : closest(target, 'th').getAttribute('fieldname');
            action = target.classList.contains(cls.COLLAPSE) ? 'up' : 'down';
        }
        if (this.dataType === 'pivot') {
            const clonedDrillMembers: IDrillOptions[] = PivotUtil.cloneDrillMemberSettings(this.dataSourceSettings.drilledMembers);
            const colIndex: number = axis === 'row' ? parseInt(closest(target, 'td').getAttribute('aria-colindex'), 10) - 1 : parseInt(closest(target, 'th').getAttribute('aria-colindex'), 10) - 1;
            const rowIndex: number = axis === 'row' ? Number(closest(target, 'td').getAttribute('index')) : Number(closest(target, 'th').getAttribute('index'));
            const currentCell: IAxisSet = chartDrillInfo ? chartDrillInfo.cell :
                this.engineModule.pivotValues[rowIndex as number][colIndex as number] as IAxisSet;
            let memberName: string =
                (currentCell.valueSort.levelName as string).
                    split(this.engineModule.valueSortSettings.headerDelimiter).join(delimiter);
            let fieldAvail: boolean = false;
            if (this.dataSourceSettings.drilledMembers.length === 0) {
                this.setProperties({ dataSourceSettings: { drilledMembers: [{ name: fieldName, items: [memberName],
                    delimiter: delimiter }] } }, true);
            } else {
                const drillMembers: IDrillOptions[] = PivotUtil.cloneDrillMemberSettings(this.dataSourceSettings.drilledMembers);
                for (let fCnt: number = 0; fCnt < drillMembers.length; fCnt++) {
                    const field: DrillOptionsModel = drillMembers[fCnt as number];
                    memberName = memberName.split(delimiter).join(field.delimiter ? field.delimiter : delimiter);
                    delimiter = field.delimiter = field.delimiter ? field.delimiter : delimiter;
                    if (field.name === fieldName) {
                        fieldAvail = true;
                        const memIndex: number = field.items.indexOf(memberName);
                        if (memIndex > -1) {
                            field.items.splice(memIndex, 1);
                        } else {
                            field.items.push(memberName);
                        }
                    } else {
                        continue;
                    }
                }
                this.setProperties({ dataSourceSettings: { drilledMembers: drillMembers } }, true);
                if (!fieldAvail) {
                    this.dataSourceSettings.drilledMembers.push({ name: fieldName, items: [memberName], delimiter: delimiter });
                }
            }
            this.showWaitingPopup();
            const pivot: PivotView = this as PivotView;
            //setTimeout(() => {
            const drilledItem: IDrilledItem = {
                fieldName: fieldName, memberName: memberName, delimiter: delimiter,
                axis: axis,
                action: action,
                currentCell: currentCell
            };
            const drillArgs: DrillArgs = {
                drillInfo: drilledItem,
                pivotview: pivot,
                cancel: false
            };
            pivot.trigger(events.drill, drillArgs, (observedArgs: DrillArgs) => {
                if (!observedArgs.cancel) {
                    const args: EnginePopulatingEventArgs = {
                        dataSourceSettings: PivotUtil.getClonedDataSourceSettings(this.dataSourceSettings)
                    };
                    pivot.trigger(events.enginePopulating, args);
                    pivot.setProperties({ dataSourceSettings: args.dataSourceSettings }, true);
                    if (pivot.enableVirtualization || pivot.enablePaging) {
                        if (this.dataSourceSettings.mode === 'Server') {
                            this.getEngine('onDrill', drilledItem, null, null, null, null, null);
                        } else {
                            pivot.engineModule.drilledMembers = pivot.dataSourceSettings.drilledMembers;
                            pivot.engineModule.onDrill(drilledItem);
                        }
                    } else if (this.dataSourceSettings.mode === 'Server') {
                        this.getEngine('onDrill', drilledItem, null, null, null, null, null);
                    } else {
                        pivot.engineModule.generateGridData(pivot.dataSourceSettings as IDataOptions, true);
                    }
                    if (this.dataSourceSettings.mode !== 'Server')
                    {
                        pivot.allowServerDataBinding = false;
                        pivot.setProperties({ pivotValues: pivot.engineModule.pivotValues }, true);
                        pivot.allowServerDataBinding = true;
                        const eventArgs: EnginePopulatedEventArgs = {
                            dataSourceSettings: PivotUtil.getClonedDataSourceSettings(args.dataSourceSettings),
                            pivotValues: this.pivotValues
                        };
                        this.trigger(events.enginePopulated, eventArgs);
                        pivot.engineModule.pivotValues = eventArgs.pivotValues;
                        const actionInfo: PivotActionInfo = {
                            drillInfo: drilledItem
                        };
                        this.actionObj.actionInfo = actionInfo;
                        this.captureFocusInfo(target);
                        pivot.renderPivotGrid();
                        setTimeout(() => {
                            this.restoreFocusAfterRefresh();
                        }, 100);
                    }
                } else {
                    this.hideWaitingPopup();
                    this.setProperties({ dataSourceSettings: { drilledMembers: clonedDrillMembers } }, true);
                }
            });
        } else {
            this.onOlapDrill(fieldName, axis, action, delimiter, target, chartDrillInfo);
        }
    }

    private onOlapDrill(
        fieldName: string, axis: string, action: string, delimiter: string, target: Element, chartDrillInfo?: ChartLabelInfo
    ): void {
        const pivot: PivotView = this as PivotView;
        const clonedDrillMembers: IDrillOptions[] = PivotUtil.cloneDrillMemberSettings(this.dataSourceSettings.drilledMembers);
        let currentCell: IAxisSet;
        if (chartDrillInfo) {
            currentCell = chartDrillInfo.cell;
        } else {
            const colIndex: number = axis === 'row' ? parseInt(closest(target, 'td').getAttribute('aria-colindex'), 10) - 1
                : parseInt(closest(target, 'th').getAttribute('aria-colindex'), 10) - 1;
            const rowIndex: number = axis === 'row' ? Number(closest(target, 'td').getAttribute('index')) : Number(closest(target, 'th').getAttribute('index'));
            currentCell = this.olapEngineModule.pivotValues[rowIndex as number][colIndex as number] as IAxisSet;
        }
        const tupInfo: ITupInfo = axis === 'row' ? this.olapEngineModule.tupRowInfo[currentCell.ordinal] :
            this.olapEngineModule.tupColumnInfo[currentCell.ordinal];
        const drillInfo: IDrilledItem = {
            axis: axis,
            action: action,
            fieldName: fieldName,
            delimiter: '~~',
            memberName: tupInfo.uNameCollection,
            currentCell: currentCell
        };
        this.showWaitingPopup();
        const drillArgs: DrillArgs = {
            drillInfo: drillInfo,
            pivotview: pivot,
            cancel: false
        };
        const isAttributeHierarchy: boolean = this.olapEngineModule.fieldList[drillInfo.fieldName]
            && this.olapEngineModule.fieldList[drillInfo.fieldName].isHierarchy;
        const fieldPos: number = tupInfo.drillInfo.map((item: IDrillInfo) =>
        { return item.hierarchy; }).indexOf(currentCell.hierarchy.toString());
        const clonedMembers: IDrillOptions[] = PivotUtil.cloneDrillMemberSettings(this.dataSourceSettings.drilledMembers);
        if (drillInfo && drillInfo.action === 'down') {
            this.expandOlapMember(
                pivot, clonedDrillMembers, currentCell, tupInfo, drillInfo, drillArgs,
                isAttributeHierarchy, fieldPos, clonedMembers, axis);
        } else {
            this.collapseOlapMember(
                pivot, clonedDrillMembers, currentCell, tupInfo, drillInfo, drillArgs,
                isAttributeHierarchy, fieldPos, clonedMembers, axis);
        }
    }

    private expandOlapMember(
        pivot: PivotView,
        clonedDrillMembers: IDrillOptions[],
        currentCell: IAxisSet,
        tupInfo: ITupInfo,
        drillInfo: IDrilledItem,
        drillArgs: DrillArgs,
        isAttributeHierarchy: boolean,
        fieldPos: number,
        clonedMembers: IDrillOptions[],
        axis: string
    ): void {
        const fields: string[] = tupInfo.drillInfo.map((item: IDrillInfo) => { return item.uName; });
        let member: string = '';
        for (let pos: number = 0; pos <= fieldPos; pos++) {
            const field: string = fields[pos as number];
            const members: string[] = field.split('~~');
            member = member + (member !== '' ? '~~' : '') + members[members.length - 1];
        }
        const drillSets: { [key: string]: string } = this.olapEngineModule.getDrilledSets(
            drillInfo.memberName, currentCell, (this.olapEngineModule.fieldList[currentCell.hierarchy] &&
                !this.olapEngineModule.fieldList[currentCell.hierarchy].hasAllMember) ? (
                    currentCell.valueSort.levelName as string).split(
                    this.dataSourceSettings.valueSortSettings.headerDelimiter).length - 1 : fieldPos, axis
        );
        const keys: string[] = Object.keys(drillSets);
        for (const key of keys) {
            const drillSet: string = drillSets[key as string];
            for (let i: number = 0, cnt: number = clonedMembers.length; i < cnt; i++) {
                const drillMembers: IDrillOptions = clonedMembers[i as number];
                let memberItem: string = drillSet;
                if (drillMembers.delimiter) {
                    memberItem = memberItem.replace(/~~/g, drillMembers.delimiter);
                }
                const items: string[] = [];
                for (let itemPos: number = 0; itemPos < drillMembers.items.length; itemPos++) {
                    if (drillMembers.items[itemPos as number].indexOf(memberItem) !== 0) {
                        items[items.length] = drillMembers.items[itemPos as number];
                    }
                }
                drillMembers.items = items;
            }
        }
        this.olapEngineModule.drilledSets[currentCell.actualText] = tupInfo.members[fieldPos as number] as HTMLElement;
        drillInfo.memberName = member;
        const drillItem: IDrillOptions[] = [];
        for (const field of clonedMembers) {
            if (field.name === drillInfo.fieldName) {
                drillItem.push(field);
            }
        }
        if (drillItem.length > 0) {
            if (drillItem[0].delimiter) {
                member = member.replace(/~~/g, drillItem[0].delimiter);
            }
            const index: number = PivotUtil.inArray(member, drillItem[0].items);
            if (index === -1) {
                drillItem[0].items.push(member);
            }
            if (isAttributeHierarchy) {
                let i: number = 0;
                while (i < drillItem[0].items.length) {
                    if (drillItem[0].items[i as number] === member) {
                        drillItem[0].items.splice(i, 1);
                    } else {
                        ++i;
                    }
                }
            }
        } else if (!isAttributeHierarchy) {
            const drilledMember: IDrillOptions = { name: drillInfo.fieldName, items: [member], delimiter: '~~' };
            if (!clonedMembers) {
                clonedMembers = [drilledMember];
            } else {
                clonedMembers.push(drilledMember);
            }
        }
        drillArgs.drillInfo.memberName = member;
        this.setProperties({ dataSourceSettings: { drilledMembers: clonedMembers } }, true);
        pivot.trigger(events.drill, drillArgs, (observedArgs: DrillArgs) => {
            if (!observedArgs.cancel) {
                const args: EnginePopulatingEventArgs = {
                    dataSourceSettings: PivotUtil.getClonedDataSourceSettings(this.dataSourceSettings)
                };
                this.trigger(events.enginePopulating, args);
                this.setProperties({ dataSourceSettings: args.dataSourceSettings }, true);
                this.olapEngineModule.updateDrilledInfo(this.dataSourceSettings as IDataOptions);
                this.allowServerDataBinding = false;
                this.setProperties({ pivotValues: this.olapEngineModule.pivotValues }, true);
                this.allowServerDataBinding = true;
                const eventArgs: EnginePopulatedEventArgs = {
                    dataSourceSettings: PivotUtil.getClonedDataSourceSettings(args.dataSourceSettings),
                    pivotValues: pivot.olapEngineModule.pivotValues
                };
                this.trigger(events.enginePopulated, eventArgs);
                this.olapEngineModule.pivotValues = eventArgs.pivotValues;
                this.renderPivotGrid();
            } else {
                this.hideWaitingPopup();
                this.setProperties({ dataSourceSettings: { drilledMembers: clonedDrillMembers } }, true);
            }
        });
    }

    private collapseOlapMember(
        pivot: PivotView,
        clonedDrillMembers: IDrillOptions[],
        currentCell: IAxisSet,
        tupInfo: ITupInfo,
        drillInfo: IDrilledItem,
        drillArgs: DrillArgs,
        isAttributeHierarchy: boolean,
        fieldPos: number,
        clonedMembers: IDrillOptions[],
        axis: string
    ): void {
        delete this.olapEngineModule.drilledSets[currentCell.actualText];
        const drillSets: { [key: string]: string } = this.olapEngineModule.getDrilledSets(
            drillInfo.memberName, currentCell, fieldPos, axis
        );
        const keys: string[] = Object.keys(drillSets);
        const fields: string[] = tupInfo.drillInfo.map((item: IDrillInfo) => { return item.uName; });
        let member: string = '';
        for (let pos: number = 0; pos <= fieldPos; pos++) {
            const field: string = fields[pos as number];
            const members: string[] = field.split('~~');
            member = member + (member !== '' ? '~~' : '') + members[members.length - 1];
        }
        for (const key of keys) {
            const drillSet: string = drillSets[key as string];
            const drillItemCollection: IDrillOptions[] = [];
            for (let i: number = 0, cnt: number = clonedMembers.length; i < cnt; i++) {
                const drillItem: IDrillOptions = clonedMembers[i as number];
                let member: string = drillSet;
                if (drillItem.name === drillInfo.fieldName) {
                    drillItemCollection.push(drillItem);
                }
                if (drillItem.delimiter) {
                    member = drillSet.replace(/~~/g, drillItem.delimiter);
                }
                if (!isAttributeHierarchy) {
                    const items: string[] = [];
                    for (let itemPos: number = 0; itemPos < drillItem.items.length; itemPos++) {
                        if (drillItem.items[itemPos as number].indexOf(member) !== 0) {
                            items[items.length] = drillItem.items[itemPos as number];
                        }
                    }
                    drillItem.items = items;
                }
            }
            if (isAttributeHierarchy) {
                if (drillItemCollection.length > 0) {
                    if (drillItemCollection[0].delimiter) {
                        member = member.replace(/~~/g, drillItemCollection[0].delimiter);
                    }
                    const index: number = PivotUtil.inArray(member, drillItemCollection[0].items);
                    if (index === -1) {
                        drillItemCollection[0].items.push(member);
                    }
                } else {
                    const drilledMember: IDrillOptions = { name: drillInfo.fieldName, items: [member], delimiter: '~~' };
                    if (!clonedMembers) {
                        clonedMembers = [drilledMember];
                    } else {
                        clonedMembers.push(drilledMember);
                    }
                }
            }
        }
        const drilledMembers: DrillOptionsModel[] = [];
        for (const fields of clonedMembers) {
            if (fields.items.length > 0) {
                drilledMembers.push(fields);
            }
        }
        this.setProperties({ dataSourceSettings: { drilledMembers: clonedMembers } }, true);
        pivot.trigger(events.drill, drillArgs, (observedArgs: DrillArgs) => {
            if (!observedArgs.cancel) {
                const args: EnginePopulatingEventArgs = {
                    dataSourceSettings: PivotUtil.getClonedDataSourceSettings(this.dataSourceSettings)
                };
                this.trigger(events.enginePopulating, args);
                this.setProperties({ dataSourceSettings: args.dataSourceSettings }, true);
                this.setProperties({ dataSourceSettings: { drilledMembers: drilledMembers } }, true);
                this.olapEngineModule.updateDrilledInfo(this.dataSourceSettings as IDataOptions);
                this.allowServerDataBinding = false;
                this.setProperties({ pivotValues: this.olapEngineModule.pivotValues }, true);
                this.allowServerDataBinding = true;
                const eventArgs: EnginePopulatedEventArgs = {
                    dataSourceSettings: PivotUtil.getClonedDataSourceSettings(args.dataSourceSettings),
                    pivotValues: pivot.olapEngineModule.pivotValues
                };
                this.trigger(events.enginePopulated, eventArgs);
                this.olapEngineModule.pivotValues = eventArgs.pivotValues;
                this.renderPivotGrid();
            } else {
                this.hideWaitingPopup();
                this.setProperties({ dataSourceSettings: { drilledMembers: clonedDrillMembers } }, true);
            }
        });
    }

    /**
     *
     * @returns {void}
     * @hidden
     */
    public onContentReady(): void {
        const horiScrollHeight: number = getScrollBarWidth();
        this.isPopupClicked = false;
        let verOffset: string;
        let vWidth: number;
        this.updateContentLoadingState();
        const mCnt: HTMLElement = this.element.querySelector('.' + cls.CONTENT_VIRTUALTABLE_DIV) ?
            this.element.querySelector('.' + cls.CONTENT_VIRTUALTABLE_DIV) : this.element.querySelector('.' + cls.CONTENT_CLASS);
        const mHdr: HTMLElement = this.element.querySelector('.' + cls.MOVABLEHEADER_DIV) as HTMLElement;
        const enableOptimizedRendering: boolean = this.virtualScrollSettings && this.virtualScrollSettings.allowSinglePage && this.dataType === 'pivot';
        let virtualScrollTableDiv: HTMLElement;
        if (this.grid) {
            const gridContentDiv: HTMLElement = this.element.querySelector('.' + cls.GRID_CONTENT);
            const isHorizontalOverFlow: boolean = mCnt.parentElement.offsetWidth < (mCnt.querySelector('.' + cls.TABLE) as HTMLElement).offsetWidth;
            const engine: PivotEngine | OlapEngine = this.dataType === 'pivot' ? this.engineModule : this.olapEngineModule;
            if (this.enableVirtualization && engine && this.virtualscrollModule) {
                const virtualLayout: VirtualContentLayout = this.prepareVirtualContent(
                    mCnt, mHdr, gridContentDiv, engine, horiScrollHeight, enableOptimizedRendering);
                vWidth = virtualLayout.width;
                virtualScrollTableDiv = virtualLayout.table;
                verOffset = this.alignVirtualContent(
                    mCnt, mHdr, gridContentDiv, virtualScrollTableDiv, isHorizontalOverFlow,
                    vWidth, horiScrollHeight, enableOptimizedRendering);

            }
            if (this.isFullScreen && this.currentView !== 'Chart') {
                this.renderModule.calculateGridHeight(true);
                setTimeout(() => {
                    if (!this.isDestroyed && this.isFullScreen && this.grid && this.currentView !== 'Chart') {
                        this.renderModule.calculateGridHeight(true);
                    }
                });
            }
            if (this.currentView !== 'Chart') {
                this.grid.hideScroll();
            }
            if (this.showGroupingBar) {
                if (this.groupingBarModule && this.element.querySelector('.' + cls.GROUPING_BAR_CLASS)) {
                    this.groupingBarModule.appendToElement();
                    this.renderModule.setValuePanelWidth();
                }
                if (this.actionObj.fieldInfo && this.actionObj.fieldInfo.fieldName) {
                    const pivotButton: HTMLElement = this.pivotButtonModule.parentElement.querySelector(`[data-uid="${this.actionObj.fieldInfo.fieldName}"]`);
                    if (!isNullOrUndefined(pivotButton)) {
                        pivotButton.focus();
                    }
                }
                this.element.style.minWidth = this.isAdaptive ? (this.minWidth ? this.minWidth + 'px' : '310px') : this.minWidth ? this.minWidth + 'px' : '400px';
                this.grid.element.style.minWidth = this.isAdaptive ? (this.minWidth ? this.minWidth + 'px' : '310px') : this.minWidth ? this.minWidth + 'px' : '400px';
            } else {
                this.element.style.minWidth = this.minWidth ? this.minWidth + 'px' : '310px';
                this.grid.element.style.minWidth = this.minWidth ? this.minWidth + 'px' : '310px';
            }
            if (this.showToolbar && this.toolbarModule && this.toolbarModule.toolbar &&
                this.gridSettings && !this.gridSettings.allowAutoResizing) {
                this.toolbarModule.toolbar.width = this.grid ? this.getGridWidthAsNumber() : this.getWidthAsNumber();
            }
        }
        this.unwireEvents();
        this.wireEvents();
        this.isChartLoaded = false;
        if (!this.isEmptyGrid) {
            this.trigger(events.dataBound);
            const wrapper: HTMLElement = document.getElementById(this.element.id + 'containerwrapper');
            if (wrapper && this.displayOption.view === 'Both' && this.showFieldList && this.element) {
                const componentHeight: number = this.getComponentHeight(true);
                if (componentHeight > 0) {
                    wrapper.style.minHeight = `${componentHeight}px`;
                } else {
                    wrapper.style.removeProperty('min-Height');
                }
            }
        }
        this.actionObj.actionName = this.getActionCompleteName();
        if (this.actionObj.actionName) {
            if (this.actionObj.actionName === events.fieldFiltered && this.pivotCommon && this.pivotCommon.filterDialog) {
                clearTimeout(this.timeOutObj);
                this.timeOutObj = setTimeout(this.pivotCommon.filterDialog.setFocus.bind(this.pivotCommon.filterDialog));
            }
            if (this.actionObj.actionName !== events.windowResize && this.actionObj.actionName !== events.showFieldList &&
                this.actionObj.actionName !== events.fieldListRefresh) {
                this.actionCompleteMethod();
            }
        }
        if (this.groupingModule) {
            this.groupingModule.isUpdate = false;
        }
        if (this.engineModule) {
            this.engineModule.clearProperties();
        }
        if (this.virtualscrollModule && this.grid) {
            this.virtualscrollModule.onHorizondalScroll(mHdr, mCnt, virtualScrollTableDiv);
        }
        if (!this.isAdaptive && this.enableVirtualization && mCnt && this.virtualscrollModule && !enableOptimizedRendering) {
            const movableVirtualScrollBar: HTMLElement = (mCnt.parentElement.parentElement.querySelector('.e-movablescrolldiv') as HTMLElement);
            if (vWidth < (mCnt.parentElement.clientWidth * 3)) {
                mCnt.style.overflowX = 'visible';
                movableVirtualScrollBar.style.display = 'none';
                mHdr.scrollLeft = mCnt.parentElement.scrollLeft;
                setStyleAttribute(mCnt.querySelector('.' + cls.TABLE) as HTMLElement, {
                    transform: 'translate(0px,' + verOffset
                });
                setStyleAttribute(mHdr.querySelector('.' + cls.TABLE) as HTMLElement, {
                    transform: 'translate(0px, 0px)'
                });
                this.virtualscrollModule.alignFreezedCells(0, true);
            } else {
                EventHandler.remove(this.element.querySelector('.' + cls.GRID_CONTENT).querySelector('.' + cls.CONTENT_CLASS),
                                    'scroll', this.headerScrollUpdate);
                const contentLeft: number = this.element.querySelector('.' + cls.GRID_CONTENT).querySelector('.' + cls.CONTENT_CLASS).scrollLeft;
                mCnt.style.overflowX = 'auto';
                movableVirtualScrollBar.style.display = 'block';
                if (contentLeft !== 0) {
                    movableVirtualScrollBar.scrollLeft = contentLeft;
                }
                if ((movableVirtualScrollBar.scrollLeft !== mCnt.scrollLeft) && (mCnt.scrollLeft !== 0)) {
                    movableVirtualScrollBar.scrollLeft = mCnt.scrollLeft;
                }
            }
        }
        this.updateFullScreenViews();
        if (this.fullScreenPendingScroll) {
            this.restoreFullScreenScroll(this.fullScreenPendingScroll);
            this.fullScreenPendingScroll = null;
        }
        this.isStaticRefresh = false;
    }

    private updateContentLoadingState(): void {
        if (this.showFieldList && this.pivotFieldListModule && this.dataSourceSettings.mode !== 'Server') {
            this.pivotFieldListModule.element.style.display = 'block';
            hideSpinner(this.pivotFieldListModule.fieldListSpinnerElement as HTMLElement);
        } else if (this.fieldListSpinnerElement) {
            hideSpinner(this.fieldListSpinnerElement);
        }
        if (!this.isEmptyGrid) {
            if ((this.dataSourceSettings.mode === 'Server' && this.isServerWaitingPopup) || this.dataSourceSettings.mode === 'Local') {
                this.hideWaitingPopup();
            }
        } else if (this.pivotValues.length > 0) {
            this.isEmptyGrid = false;
            this.notEmpty = true;
        }
    }

    private alignVirtualContent(
        mCnt: HTMLElement, mHdr: HTMLElement, gridContentDiv: HTMLElement, virtualScrollTableDiv: HTMLElement,
        isHorizontalOverFlow: boolean, vWidth: number, horiScrollHeight: number, enableOptimizedRendering: boolean): string {
        const ele: HTMLElement = this.isAdaptive ? mCnt : (gridContentDiv.querySelector('.' + cls.VIRTUALTABLE_DIV) ?
            gridContentDiv.querySelector('.' + cls.VIRTUALTABLE_DIV) : mCnt);
        const verOffset: string = (mCnt.parentElement.scrollTop > this.scrollerBrowserLimit) ?
            (mCnt.querySelector('.' + cls.TABLE) as HTMLElement).style.transform.split(',')[1].trim() :
            (enableOptimizedRendering ? mCnt.parentElement.scrollTop :
                -(((mCnt.parentElement.scrollTop * this.verticalScrollScale) -
                    this.scrollPosObject.verticalSection - mCnt.parentElement.scrollTop))) + 'px)';
        let vertiOffset: number = Number(verOffset.split('px')[0]);
        if (vertiOffset > this.virtualDiv.clientHeight) {
            vertiOffset = this.virtualDiv.clientHeight;
        }
        const eleScrollLeft: number = Math.abs(ele.scrollLeft);
        const table: HTMLElement = mCnt.querySelector('.' + cls.TABLE) as HTMLElement;
        const tableTransform: string = table.style.transform;
        const tableTransformValues: string[] = tableTransform.slice(tableTransform.indexOf('(') + 1, tableTransform.indexOf(')')).split(',');
        const tableHorizontalOffset: number = parseFloat(tableTransformValues[0]) || 0;
        let horiOffset: number = (eleScrollLeft > this.scrollerBrowserLimit) ?
            tableHorizontalOffset :
            ((this.enableRtl ? 1 : -1) * ((eleScrollLeft * this.horizontalScrollScale)
                - this.scrollPosObject.horizontalSection - eleScrollLeft));
        this.virtualscrollModule.setTableOffset(mHdr, mCnt, horiOffset, vertiOffset);
        if ((!isHorizontalOverFlow && gridContentDiv && virtualScrollTableDiv) || this.isAdaptive) {
            virtualScrollTableDiv.style.display = 'none';
        } else {
            virtualScrollTableDiv.style.display = 'block';
        }
        let translateValue: number = -horiOffset;
        this.virtualscrollModule.alignFreezedCells(translateValue, true);
        if (isHorizontalOverFlow) {
            const frozenCell: HTMLElement = mCnt.querySelector('.' + cls.TABLE).querySelector('.' + cls.FREEZED_CELL) as HTMLElement;
            const frozenWidth: number = frozenCell ? frozenCell.offsetWidth : 0;
            const newScrollWidth: number = vWidth + frozenWidth + (gridContentDiv.offsetWidth - gridContentDiv.clientWidth);
            if (this.grid.height !== 'auto') {
                (this.grid.element.querySelector('.' + cls.VIRTUALSCROLL_DIV) as HTMLElement).style.width = newScrollWidth + horiScrollHeight + 'px';
            } else {
                (this.grid.element.querySelector('.' + cls.VIRTUALSCROLL_DIV) as HTMLElement).style.width = newScrollWidth + 'px';
            }
        }
        if (this.grid.element.querySelector('.' + cls.CONTENT_VIRTUALTABLE_DIV)) {
            if (mCnt.parentElement.scrollHeight === mCnt.scrollHeight) {
                mCnt.style.overflowY = '';
            }
        }
        const colValues: number = this.dataType === 'pivot' ? (this.dataSourceSettings.valueAxis === 'column' ? this.dataSourceSettings.values.length : 1) : 1;
        const exactSize: number = (this.pageSettings.columnPageSize * colValues * this.gridSettings.columnWidth);
        const hScrollPos: number = (ele.scrollWidth - (Math.abs(eleScrollLeft) + ele.offsetWidth));
        if (this.virtualscrollModule && exactSize > 0 && hScrollPos <= exactSize && (eleScrollLeft > 0)) {
            let mCntScrollPos: number = (mCnt.scrollWidth - (Math.abs(mCnt.scrollLeft) + mCnt.parentElement.offsetWidth));
            let vertiTop: number = undefined;
            if (mCntScrollPos < 1 && this.scrollDirection === 'horizondal') {
                if (mCnt.parentElement.scrollTop > 0) {
                    vertiTop = mCnt.parentElement.scrollTop;
                }
                this.virtualDiv.style.display = 'none';
                mCntScrollPos = (mCnt.scrollWidth - (Math.abs(mCnt.scrollLeft) + mCnt.parentElement.offsetWidth));
            }
            this.virtualDiv.style.display = '';
            if (vertiTop) {
                mCnt.parentElement.scrollTop = vertiTop;
            }
            const mCntVScrollPos: number = (mCnt.scrollWidth - (Math.abs(mCnt.scrollLeft) + mCnt.parentElement.offsetWidth));
            if (mCntScrollPos > 1) {
                this.scrollPosObject.horizontalSection -= (hScrollPos <= 0 ? (mCntScrollPos > hScrollPos ? mCntScrollPos
                    : -mCntVScrollPos) : (mCntVScrollPos === mCntScrollPos ? (mCntScrollPos - hScrollPos) :
                    (mCntScrollPos < mCntVScrollPos && (hScrollPos === mCntVScrollPos || hScrollPos > mCntScrollPos) ?
                        -(mCntVScrollPos - mCntScrollPos) : 0)));
                if (this.grid.height !== 'auto') {
                    this.scrollPosObject.horizontalSection -= horiScrollHeight;
                }
                this.scrollPosObject.horizontalSection = (this.scrollPosObject.horizontalSection >=
                    -((this.element.querySelector('.' + cls.GRID_CLASS)
                        .querySelector('.' + cls.HEADERCELL + '.' + cls.FREEZED_CELL) as HTMLElement).offsetWidth)) ?
                    this.scrollPosObject.horizontalSection :
                    -((this.element.querySelector('.' + cls.GRID_CLASS)
                        .querySelector('.' + cls.HEADERCELL + '.' + cls.FREEZED_CELL) as HTMLElement).offsetWidth);
            }
            const currentTable: HTMLElement = mCnt.querySelector('.' + cls.TABLE) as HTMLElement;
            const currentTransform: string = currentTable.style.transform;
            const currentTransformValues: string[] = currentTransform.slice(
                currentTransform.indexOf('(') + 1, currentTransform.indexOf(')')
            ).split(',');
            const currentHorizontalOffset: number = parseFloat(currentTransformValues[0]) || 0;
            horiOffset = eleScrollLeft > this.scrollerBrowserLimit ? currentHorizontalOffset :
                ((this.enableRtl ? 1 : -1) * ((eleScrollLeft * this.horizontalScrollScale) -
                    this.scrollPosObject.horizontalSection - eleScrollLeft));
            setStyleAttribute(mCnt.querySelector('.' + cls.TABLE) as HTMLElement, {
                transform: 'translate(' + horiOffset + 'px,' + verOffset
            });
            setStyleAttribute(mHdr.querySelector('.' + cls.TABLE) as HTMLElement, {
                transform: 'translate(' + horiOffset + 'px,0px)'
            });
            translateValue = -horiOffset;
            this.virtualscrollModule.alignFreezedCells(translateValue, true);
        }
        return verOffset;
    }

    private prepareVirtualContent(mCnt: HTMLElement, mHdr: HTMLElement, gridContentDiv: HTMLElement, engine: PivotEngine | OlapEngine,
                                  horiScrollHeight: number, enableOptimizedRendering: boolean): VirtualContentLayout {
        let vWidth: number;
        let virtualScrollTableDiv: HTMLElement;
        if (enableOptimizedRendering && this.element.querySelector('.' + cls.PIVOT_CONTENT_LOADER)) {
            removeClass([mHdr, mCnt], ['e-virtual-pivot-content']);
            addClass([this.element.querySelector('.' + cls.PIVOT_CONTENT_LOADER)], [cls.PIVOT_HIDE_LOADER]);
            if (this.grid && this.grid.element.querySelector('.e-spinner-inner')) {
                removeClass([this.grid.element.querySelector('.e-spinner-inner')], [cls.PIVOT_HIDE_LOADER]);
            }
        }
        if (enableOptimizedRendering) {
            let loaderElement: HTMLElement = this.element.querySelector('.' + cls.PIVOT_CONTENT_LOADER);
            if (!loaderElement) {
                loaderElement = createElement('div', {
                    className: cls.PIVOT_CONTENT_LOADER + ' ' + cls.PIVOT_HIDE_LOADER,
                    innerHTML: this.localeObj.getConstant('loading')
                });
                if (this.grid.element && !this.element.querySelector('.' + cls.PIVOT_CONTENT_LOADER)) {
                    this.grid.element.insertBefore(loaderElement, this.grid.element.firstElementChild);
                }
            }
            if (this.element.querySelector('.' + cls.HEADERCONTENT) && this.element.querySelector('.' + cls.GRID_CONTENT)) {
                const height: number = (this.element.querySelector('.' + cls.GRID_CONTENT) as HTMLElement).offsetHeight + (this.element.querySelector('.' + cls.HEADERCONTENT) as HTMLElement).offsetHeight;
                setStyleAttribute(loaderElement, { 'height': height + 'px', 'width': (this.element.querySelector('.' + cls.HEADERCONTENT) as HTMLElement).offsetWidth + 'px', 'padding': Math.floor(height / 2) + 'px' });
            }
        }
        if (this.element.querySelector('.' + cls.CONTENT_CLASS) &&
            !this.element.querySelector('.' + cls.CONTENT_CLASS).querySelector('.' + cls.VIRTUALTRACK_DIV)) {
            this.virtualDiv = createElement('div', { className: cls.VIRTUALTRACK_DIV }) as HTMLElement;
            this.element.querySelector('.' + cls.CONTENT_CLASS).appendChild(this.virtualDiv);
        }
        if (this.element.querySelector('.' + cls.MOVABLEHEADER_DIV) &&
            !this.element.querySelector('.' + cls.MOVABLEHEADER_DIV).querySelector('.' + cls.VIRTUALTRACK_DIV)) {
            this.virtualHeaderDiv = createElement('div', { className: cls.VIRTUALTRACK_DIV }) as HTMLElement;
            this.element.querySelector('.' + cls.MOVABLEHEADER_DIV).appendChild(this.virtualHeaderDiv);
        } else {
            this.virtualHeaderDiv =
                this.element.querySelector('.' + cls.MOVABLEHEADER_DIV).querySelector('.' + cls.VIRTUALTRACK_DIV) as HTMLElement;
        }
        virtualScrollTableDiv = gridContentDiv.querySelector('.' + cls.VIRTUALTABLE_DIV);
        if (gridContentDiv && !virtualScrollTableDiv) {
            this.virtualTableDiv = createElement('div', { className: cls.VIRTUALTABLE_DIV }) as HTMLElement;
            gridContentDiv.appendChild(this.virtualTableDiv);
            virtualScrollTableDiv = gridContentDiv.querySelector('.' + cls.VIRTUALTABLE_DIV);
            this.virtualScrollDiv = createElement('div', { className: cls.VIRTUALSCROLL_DIV }) as HTMLElement;
            virtualScrollTableDiv.appendChild(this.virtualScrollDiv);
            setStyleAttribute(virtualScrollTableDiv, {
                minHeight: horiScrollHeight !== 0 ? horiScrollHeight : 15 + 'px',
                maxHeight: horiScrollHeight !== 0 ? horiScrollHeight : 15 + 'px',
                overflowX: 'scroll'
            });
            setStyleAttribute(this.virtualScrollDiv, {
                height: '0.1px'
            });
            const newContentVirtualDiv: HTMLElement = createElement('div', {
                className: cls.CONTENT_VIRTUALTABLE_DIV
            }) as HTMLElement;
            (newContentVirtualDiv).append(...Array.prototype.slice.call(mCnt.childNodes));
            mCnt.appendChild(newContentVirtualDiv);
            newContentVirtualDiv.scrollLeft = 0;
        }
        const movableTable: HTMLElement =
            this.element.querySelector('.' + cls.CONTENT_CLASS).querySelector('.' + cls.TABLE) as HTMLElement;
        let vHeight: number = (this.gridSettings.rowHeight * engine.rowCount + 0.1 - movableTable.clientHeight);
        if (vHeight > this.scrollerBrowserLimit) {
            this.verticalScrollScale = vHeight / this.scrollerBrowserLimit;
            vHeight = this.scrollerBrowserLimit;
        }
        vWidth = this.gridSettings.columnWidth * engine.columnCount;
        if (vWidth > this.scrollerBrowserLimit) {
            this.horizontalScrollScale = vWidth / this.scrollerBrowserLimit;
            vWidth = this.scrollerBrowserLimit;
        }
        setStyleAttribute(this.virtualDiv, {
            height: (vHeight > 0.1 ? vHeight : 0.1) + 'px',
            width: (vWidth > 0.1 ? vWidth : 0.1) + 'px'
        });
        setStyleAttribute(this.virtualHeaderDiv, {
            height: 0, width: (vWidth > 0.1 ? vWidth : 0.1) + 'px'
        });
        if (this.isAdaptive) {
            mCnt.style.minHeight = '1px';
            mCnt.style.minHeight = '1px';
        }
        return { width: vWidth, table: virtualScrollTableDiv };
    }

    /**
     * Returns the rendered height of the pivot table component.
     *
     * @param {boolean} isBothView - Determines whether both grid and chart elements must be visible.
     * @returns {number} - Returns the calculated component height.
     * @hidden
     */
    public getComponentHeight(isBothView?: boolean): number {
        const isGridVisible: boolean = this.grid && this.grid.element &&
            this.grid.element.style.getPropertyValue('display') !== 'none';
        const isChartVisible: boolean = this.chart && this.chart.element &&
            this.chart.element.style.getPropertyValue('display') !== 'none';
        if (isBothView && (!isGridVisible || !isChartVisible)) {
            return 0;
        } else {
            const toolbarHeight: number = (this.showToolbar && this.toolbarModule && this.toolbarModule.toolbar &&
                this.toolbarModule.toolbar.element) ? this.toolbarModule.toolbar.element.offsetHeight : 0;
            const pagerHeight: number = (this.enablePaging && this.pagerModule.pager && this.pagerModule.pager.element) ?
                this.pagerModule.pager.element.offsetHeight : 0;
            const gridContentHeight: number = (this.grid && this.grid.element) ? this.grid.element.offsetHeight : 0;
            let gridGroupingBarHeight: number = 0;
            let chartGroupingBarHeight: number = 0;
            if (this.showGroupingBar && this.groupingBarModule) {
                gridGroupingBarHeight = this.groupingBarModule['groupingTable'] ?
                    this.groupingBarModule['groupingTable'].offsetHeight : 0;
                chartGroupingBarHeight = this.groupingBarModule['groupingChartTable'] ?
                    this.groupingBarModule['groupingChartTable'].offsetHeight : 0;
            }
            const tableTotalHeight: number = toolbarHeight + gridGroupingBarHeight + gridContentHeight + pagerHeight;
            const chartElementHeight: number = (this.chart && this.chart.element) ? this.chart.element.offsetHeight : 0;
            const chartTotalHeight: number = chartGroupingBarHeight + chartElementHeight;
            const totalControlHeight: number = tableTotalHeight + chartTotalHeight;
            return totalControlHeight > 0 ? totalControlHeight - 2 : 0;
        }
    }

    private getValueInstance(actualText: string, instanceId?: string): IFieldOptions | null {
        if ((!actualText && !instanceId) || !this.engineModule || !this.dataSourceSettings ||
            !this.dataSourceSettings.values) {
            return null;
        }
        const values: IFieldOptions[] = this.dataSourceSettings.values;
        if (this.engineModule.valueFieldHasDuplicates) {
            for (let i: number = 0; i < values.length; i++) {
                const value: IFieldOptions = values[i as number];
                if (instanceId && value.instanceId === instanceId) {
                    return value;
                }
                if (!instanceId && actualText && value.name === actualText) {
                    return value;
                }
            }
        }
        for (let j: number = 0; j < values.length; j++) {
            if (values[j as number].name === actualText) {
                return values[j as number];
            }
        }
        return null;
    }

    private setToolTip(args: TooltipEventArgs): void {
        const colIndex: number = parseInt(args.target.getAttribute('aria-colindex'), 10) - 1;
        const rowIndex: number = Number(args.target.getAttribute('index'));
        const cell: IAxisSet =
            (this.dataSourceSettings.values.length > 0 && this.pivotValues &&
                this.pivotValues[rowIndex as number] && this.pivotValues[rowIndex as number][colIndex as number]) ?
                (this.pivotValues[rowIndex as number][colIndex as number] as IAxisSet) : undefined;
        this.tooltip.content = '';
        let aggregateType: string;
        let caption: string;
        let hasField: boolean = false;
        if (cell && this.dataType === 'olap') {
            let measureName: string = cell.actualText as string;
            if (!isNullOrUndefined(measureName) && this.olapEngineModule.fieldList &&
            !this.olapEngineModule.fieldList[measureName as string]) {
                const tupleInfo: ITupInfo[] = this.olapEngineModule.tupRowInfo;
                measureName = cell.rowOrdinal > -1 && tupleInfo.length > 0 && tupleInfo[cell.rowOrdinal] &&
                    !isNullOrUndefined(tupleInfo[cell.rowOrdinal].measureName) ? tupleInfo[cell.rowOrdinal].measureName : measureName;
            }
            if (this.olapEngineModule.fieldList && this.olapEngineModule.fieldList[measureName as string]) {
                const field: IOlapField = this.olapEngineModule.fieldList[measureName as string];
                aggregateType = field.isCalculatedField ? field.type : field.aggregateType;
                caption = (this.olapEngineModule.dataFields[measureName as string] &&
                    this.olapEngineModule.dataFields[measureName as string].caption) ?
                    this.olapEngineModule.dataFields[measureName as string].caption : field.caption;
                hasField = true;
            }
        } else {
            // Resolve value cells through their instance metadata.
            if (cell && this.engineModule && this.engineModule.fieldList) {
                const actualText: string = cell.actualText as string;
                const instance: IFieldOptions = this.getValueInstance(actualText, cell.instanceId as string);
                const sourceFieldName: string = instance ? instance.name : actualText;
                const field: IField = this.engineModule.fieldList[sourceFieldName as string];
                if (field) {
                    // Prefer the value instance aggregation; a calculated field keeps its formula aggregation.
                    aggregateType = field.aggregateType === 'CalculatedField' ? 'CalculatedField' :
                        ((instance && instance.type) ? instance.type : field.aggregateType);
                    const isDateField: boolean = field.type === 'date' || field.type === 'datetime';
                    if ((aggregateType !== 'DistinctCount') && !isDateField && (field.type !== 'number' ||
                        field.type === 'include' as string || field.type === 'exclude' as string)) {
                        aggregateType = 'Count';
                    } else {
                        aggregateType = (aggregateType === undefined) ? 'Sum' : aggregateType;
                    }
                    // Prefer the value instance caption.
                    caption = (instance && instance.caption) ? instance.caption : field.caption;
                    hasField = true;
                }
            }
        }
        if (cell && hasField) {
            const columnIndex: number = (this.isTabular && this.engineModule.rowMaxLevel > 0) ? this.engineModule.rowMaxLevel : 0;
            let rowHeaders: string = this.getRowText(rowIndex, columnIndex);
            let columnHeaders: string = this.getColText(0, colIndex, rowIndex);
            const value: string = (cell.formattedText === '' ? this.localeObj.getConstant('noValue') :
                cell.formattedText);
            if (this.tooltipTemplate && this.getTooltipTemplate() !== undefined) {
                const rowFields: string = this.getHeaderField(rowIndex, colIndex, 'row');
                const columnFields: string = this.getHeaderField(rowIndex, colIndex, 'column');
                const templateObject: { [key: string]: string } = {
                    rowHeaders: rowHeaders,
                    columnHeaders: columnHeaders,
                    aggregateType: aggregateType,
                    valueField: caption,
                    value: value,
                    rowFields: rowFields,
                    columnFields: columnFields
                };
                if (typeof (this.tooltipTemplate) === 'function' && (<{ isReact?: boolean }>this).isReact) {
                    const tooltipContent: HTMLElement = document.createElement('div');
                    this.getTooltipTemplate()(templateObject, this, 'tooltipTemplate', this.element.id + 'tooltipTemplate', null, null, tooltipContent);
                    this.renderReactTemplates(() => {
                        if (this.enableHtmlSanitizer) {
                            this.tooltip.content = SanitizeHtmlHelper.sanitize(tooltipContent.outerHTML);
                        } else {
                            this.tooltip.content = tooltipContent.outerHTML;
                        }
                    });
                } else {
                    const element: string = this.getTooltipTemplate()(templateObject, this, 'tooltipTemplate', this.element.id + 'tooltipTemplate')[0].outerHTML;
                    if (this.enableHtmlSanitizer) {
                        this.tooltip.content = SanitizeHtmlHelper.sanitize(element);
                    } else {
                        this.tooltip.content = element;
                    }
                }
            } else {
                const col: Column = this.grid.getColumns()[colIndex as number] as Column;
                columnHeaders = col.disableHtmlEncode ? this.encodeHtml(columnHeaders) : columnHeaders;
                rowHeaders = col.disableHtmlEncode ? this.encodeHtml(rowHeaders) : rowHeaders;
                const contentTemp: string = '<div class=' + cls.PIVOTTOOLTIP + '><p class=' + cls.TOOLTIP_HEADER + '>' +
                    this.localeObj.getConstant('row') + ':</p><p class=' + cls.TOOLTIP_CONTENT + '>' +
                    rowHeaders + '</p></br><p class=' + cls.TOOLTIP_HEADER + '>' + this.localeObj.getConstant('column') +
                    ':</p><p class=' + cls.TOOLTIP_CONTENT + '>' + columnHeaders + '</p></br>' +
                    (cell.actualText !== '' ? ('<p class=' + cls.TOOLTIP_HEADER + '>' + (this.dataType === 'olap' ? '' :
                        (this.localeObj.getConstant(aggregateType) + ' ' + this.localeObj.getConstant('of') + ' ')) +
                        caption + ':</p><p class=' + cls.TOOLTIP_CONTENT + '>' + value + '</p></div>') : '');
                const contentFunc: () => string = function (): string {
                    return contentTemp;
                };
                this.tooltip.content = initializeCSPTemplate(contentFunc) as () => string;
            }
        } else {
            args.cancel = true;
        }
    }

    public encodeHtml(value: string): string {
        const div: HTMLElement = createElement('div');
        div.innerText = value;
        return div.innerHTML;
    }

    /** @hidden */

    public getTooltipTemplate(): (...args: unknown[]) => NodeListOf<HTMLElement> {
        return this.tooltipTemplateFn as (...args: unknown[]) => NodeListOf<HTMLElement>;
    }

    /** @hidden */

    public getHeaderField(rowIndex: number, colIndex: number, axis: string): string {
        let fields: string = '';
        let len: number;
        const engineModule: OlapEngine | PivotEngine = this.dataType === 'olap' ? this.olapEngineModule : this.engineModule;
        const delimiter: string = engineModule.valueSortSettings.headerDelimiter;
        if (axis === 'row') {
            len = (this.pivotValues[rowIndex as number][0] as IAxisSet).valueSort.levelName.toString().split(delimiter).length;
            for (let i: number = 0; i < len && this.dataSourceSettings.rows.length > 0 && this.dataSourceSettings.rows[i as number]; i++) {
                fields += (i ? ' - ' : '') + ((this.dataSourceSettings.rows[i as number].caption) ? this.dataSourceSettings.rows[i as number].caption : this.dataSourceSettings.rows[i as number].name);
            }
        } else {
            if (this.dataSourceSettings.columns.length > 0) {
                const pos: number = this.dataSourceSettings.values.length === 0 ? 0 :
                    Number(Object.keys(engineModule.headerContent)[Object.keys(engineModule.headerContent).length - 1]);
                len =
                (this.pivotValues[pos as number][colIndex as number] as IAxisSet).valueSort.levelName.toString().split(delimiter).length;
                len = this.dataSourceSettings.values.length > 1 ? len - 1 : len;
            }
            for (let j: number = 0; j < len && this.dataSourceSettings.columns.length > 0 &&
                this.dataSourceSettings.columns[j as number]; j++) {
                fields += (j ? ' - ' : '') + ((this.dataSourceSettings.columns[j as number].caption) ? this.dataSourceSettings.columns[j as number].caption : this.dataSourceSettings.columns[j as number].name);
            }
        }
        return fields;
    }
    private getLevel(cell: IAxisSet): number {
        const levelName: string = cell.valueSort ? cell.valueSort.levelName.toString() : '';
        const memberPos: number = cell.actualText ?
            cell.actualText.toString().split(this.dataSourceSettings.valueSortSettings.headerDelimiter).length : 0;
        const levelPosition: number = levelName.split(this.dataSourceSettings.valueSortSettings.headerDelimiter).length -
            (memberPos ? memberPos - 1 : memberPos);
        return levelPosition ? (levelPosition - 1) : 0;
    }

    /**
     * It used to get row text
     *
     * @param {number} rowIndex - Specifies row Index.
     * @param {number} colIndex - Specifies column Index.
     * @returns {string} - Returns row text.
     * @hidden
     */
    public getRowText(rowIndex: number, colIndex: number): string {
        let cell: IAxisSet = (this.pivotValues[rowIndex as number][colIndex as number] as IAxisSet);
        let rowText: string = '';
        if (cell) {
            let level: number = this.getLevel(cell);
            if (this.isTabular && (level === 0 || (this.engineModule && level !== this.engineModule.rowMaxLevel))) {
                colIndex = level;
                cell = this.pivotValues[rowIndex as number][colIndex as number];
            }
            rowText = cell.type === 'grand sum' ? this.localeObj.getConstant('grandTotal') : cell.formattedText;
            if (this.dataSourceSettings.valueAxis === 'row') {
                rowText = (this.dataSourceSettings.rows.length === 0 && this.dataSourceSettings.values.length > 1) ? (this.pivotValues[rowIndex as number][0] as IAxisSet).valueSort.levelName.toString().slice((this.localeObj.getConstant('grandTotal')
                    + this.dataSourceSettings.valueSortSettings.headerDelimiter).length).toString()
                    : this.dataSourceSettings.values.length === 1 ? !isNullOrUndefined(this.dataSourceSettings.values[0].caption)
                        ? this.dataSourceSettings.values[this.isTabular ? colIndex : 0].caption : this.dataSourceSettings.values[0].name
                        : (this.pivotValues[rowIndex as number][this.isTabular ? colIndex : 0] as IAxisSet).valueSort.levelName.toString();
                rowText = rowText.split(this.dataSourceSettings.valueSortSettings.headerDelimiter).join(' - ');
            } else {
                if (this.isTabular) {
                    while (level > 0) {
                        colIndex--;
                        cell = this.pivotValues[rowIndex as number][colIndex as number];
                        rowText = rowText + this.dataSourceSettings.valueSortSettings.headerDelimiter + cell.formattedText;
                        level = level - 1;
                    }
                } else {
                    while (level > 0 || (cell && cell.index === undefined)) {
                        rowIndex--;
                        cell = (this.pivotValues[rowIndex as number][colIndex as number] as IAxisSet);
                        if (cell) {
                            if (level > cell.level) {
                                rowText = rowText + this.dataSourceSettings.valueSortSettings.headerDelimiter + cell.formattedText;
                                level = level - 1;
                            }
                        }
                    }
                }
            }
            rowText = rowText.split(this.dataSourceSettings.valueSortSettings.headerDelimiter).reverse().join(' - ');
        }
        return rowText;
    }

    private getColText(rowIndex: number, colIndex: number, limit: number): string {
        let cell: IAxisSet = (this.pivotValues[0][colIndex as number] as IAxisSet);
        let axis: string = cell.axis;
        let colText: string = cell.type === 'grand sum' ? this.localeObj.getConstant('grandTotal') : cell.formattedText;
        while (axis !== 'value' && limit > rowIndex) {
            rowIndex++;
            if (this.pivotValues[rowIndex as number]) {
                cell = (this.pivotValues[rowIndex as number][colIndex as number] as IAxisSet);
                axis = cell.axis;
                if (cell.type !== 'sum' && cell.type !== 'grand sum' && axis !== 'value') {
                    colText = colText + ' - ' + cell.formattedText;
                }
            }
        }
        return colText;
    }

    private updateClass(): void {
        if (this.enableRtl) {
            addClass([this.element], cls.RTL);
        } else {
            removeClass([this.element], cls.RTL);
        }
        if (this.isAdaptive) {
            addClass([this.element], cls.DEVICE);
        } else {
            removeClass([this.element], cls.DEVICE);
        }
        if (this.cssClass) {
            addClass([this.element], this.cssClass.split(' '));
        }
    }

    private mouseRclickHandler(e: MouseEvent): void {
        if (e.which === 3) {
            this.lastCellClicked = (e.target as Element);
        } else if (e.which === 0) {
            this.lastCellClicked = (e.target as Element);
        }
        this.lastCellClicked = (e.target as Element);
    }

    private mouseDownHandler(e: MouseEvent): void {
        if (e.which === 3) {
            this.lastCellClicked = (e.target as Element);
        }
        if (this.isCellBoxMultiSelection) {
            this.isMouseDown = (e.target as Element).closest('.' + cls.PIVOT_BUTTON_CLASS) ? false : true;
            this.isMouseUp = false;
            this.lastSelectedElement = undefined;
        }
    }

    private mouseMoveHandler(e: MouseEvent): void {
        if (this.isCellBoxMultiSelection) {
            e.preventDefault();
            let ele: Element = e.target ? e.target as Element : undefined;
            if (this.isMouseDown && ele && (!ele.classList.contains('e-expand') && !ele.classList.contains('e-collapse'))) {
                const axis: string = (ele.parentElement.classList.contains(cls.ROWSHEADER) || ele.classList.contains(cls.ROWSHEADER)) ? 'row' : 'column';
                ele = axis === 'column' ? closest(ele, 'th') : closest(ele, 'td');
                if (ele) {
                    const colIndex: number = parseInt(ele.getAttribute('aria-colindex'), 10) - 1;
                    const rowIndex: number = Number(ele.getAttribute('index'));
                    const selectArgs: PivotCellSelectedEventArgs = {
                        cancel: false,
                        isCellClick: true,
                        currentCell: ele,
                        data: this.pivotValues[rowIndex as number][colIndex as number] as IAxisSet
                    };
                    this.trigger(events.cellSelecting, selectArgs, (observedArgs: PivotCellSelectedEventArgs) => {
                        if (!observedArgs.cancel) {
                            this.grid.clearSelection();
                            const parentElement: HTMLElement = this.parentAt(ele as HTMLElement, 'TH');
                            if (this.lastSelectedElement && this.lastSelectedElement !== parentElement &&
                                parentElement.classList.contains(cls.SELECTED_BGCOLOR)) {
                                this.lastSelectedElement.classList.remove(cls.CELL_ACTIVE_BGCOLOR);
                                this.lastSelectedElement.classList.remove(cls.SELECTED_BGCOLOR);
                                this.lastSelectedElement = parentElement;
                            } else {
                                this.lastSelectedElement = parentElement;
                                if (!(parentElement.classList.contains(cls.HEADERCELL) &&
                                    parentElement.classList.contains(cls.FREEZED_CELL))) {
                                    parentElement.classList.add(cls.CELL_ACTIVE_BGCOLOR);
                                    parentElement.classList.add(cls.SELECTED_BGCOLOR);
                                }
                            }
                            this.renderModule.selected();
                        }
                    });
                }
            }
        }
    }

    private mouseUpHandler(): void {
        if (this.isCellBoxMultiSelection) {
            this.isMouseDown = false;
            this.isMouseUp = true;
        }
    }

    private parentAt(target: HTMLElement, tagName: string): HTMLElement {
        while (target.tagName !== tagName) {
            if (target.parentElement) {
                target = target.parentElement;
            } else {
                break;
            }
        }
        return target;
    }

    private mouseClickHandler(e: MouseEvent): void {
        if (e.which === 3) {
            this.lastCellClicked = (e.target as Element);
        } else if (e.which === 0) {
            this.lastCellClicked = (e.target as Element);
        }
        const target: Element = (e.target as Element);
        if (closest(target, '.' + cls.PIVOT_BUTTON_CLASS)) {
            return;
        }
        let ele: Element = null;
        const rowHeaderCell: Element = target.closest('td.e-rowsheader');
        const valueCell: Element = target.closest('td.e-valuescontent');
        const axis: string = (rowHeaderCell || valueCell) ? 'row' : 'column';
        ele = axis === 'column' ? closest(target, 'th') : closest(target, 'td');
        if (axis === 'column' && !ele && this.gridSettings.selectionSettings.mode !== 'Row') {
            ele = closest(target, 'td');
        }
        if (!target.classList.contains(cls.COLLAPSE) && !target.classList.contains(cls.EXPAND) && this.enableValueSorting && !target.classList.contains(cls.RESIZED) && !(target.classList.contains(cls.RHANDLER) && target.classList.contains(cls.RCURSOR)) && !(this.dataType === 'olap' && this.enableVirtualization)) {
            const engine: PivotEngine | OlapEngine = this.dataType === 'pivot' ? this.engineModule : this.olapEngineModule;
            this.cellClicked(target, ele, e);
            const isColumnHeaderElement: boolean = ele && !isNullOrUndefined(ele.closest('.' + cls.HEADERCONTENT));
            const isRowHeaderElement: boolean = ele && (!isNullOrUndefined(ele.closest('.' + 'e-row'))
                || ele.classList.contains('e-rowsheader'));
            try {
                if (ele && ((isColumnHeaderElement || isRowHeaderElement) && this.dataType !== 'olap' &&
                    this.dataSourceSettings.mode !== 'Server') || ((this.dataType === 'olap' ||
                        this.dataSourceSettings.mode === 'Server') && ((isColumnHeaderElement &&
                            this.dataSourceSettings.valueAxis === 'column' && !ele.classList.contains(cls.FREEZED_CELL))
                                || (isRowHeaderElement && this.dataSourceSettings.valueAxis === 'row')))
                ) {
                    if ((!isNullOrUndefined(rowHeaderCell) || isColumnHeaderElement) && isNullOrUndefined(valueCell)) {
                        const FieldName: string = ele.getAttribute('fieldname');
                        const fieldInfo: FieldItemInfo = PivotUtil.getFieldInfo(FieldName, this);
                        this.actionObj.actionName = events.sortValue;
                        this.actionObj.fieldInfo = fieldInfo.fieldItem;
                        if (this.actionBeginMethod()) {
                            return;
                        }
                    }
                    let colIndex: number = parseInt(ele.getAttribute('aria-colindex'), 10) - 1;
                    let rowIndex: number = Number(ele.getAttribute('index'));
                    if (this.dataSourceSettings.valueAxis === 'row' && (this.dataSourceSettings.values.length > 1 || this.dataSourceSettings.alwaysShowValueHeader)
                        && (isRowHeaderElement)) {
                        const header: IAxisSet = this.pivotValues[rowIndex as number][colIndex as number] as IAxisSet;
                        if (this.dataSourceSettings.valueIndex === -1 && isRowHeaderElement && !this.isTabular &&
                            this.dataSourceSettings.subTotalsPosition !== 'Bottom') {
                            rowIndex = header.type === 'value' || header.memberType === 3 ? rowIndex : (rowIndex + 1);
                        } else {
                            const level: number = this.getLevel(header);
                            rowIndex = (level <= engine.measureIndex && header.members && header.members.length > 0) ?
                                header.members[0].rowIndex : rowIndex;
                        }
                    } else if (this.dataSourceSettings.valueAxis === 'column' && (this.dataSourceSettings.values.length > 1 || this.dataSourceSettings.alwaysShowValueHeader)
                        && isColumnHeaderElement) {
                        colIndex = ((parseInt(ele.getAttribute('aria-colindex'), 10) - 1) + Number(ele.getAttribute('aria-colspan')) - 1);
                        rowIndex = engine.headerContent.length - 1;
                    }
                    if (this.dataType === 'pivot' && this.dataSourceSettings.mode !== 'Server' &&
                        (isColumnHeaderElement || isRowHeaderElement)) {
                        const cell: IAxisSet = this.pivotValues[rowIndex as number][colIndex as number];
                        const isRowValueCell: boolean = isRowHeaderElement && this.isTabular &&
                            ((this.dataSourceSettings.valueAxis === 'row' && cell.type === 'value') ||
                                this.dataSourceSettings.valueAxis === 'column');
                        const isRowHeaderValid: boolean = isRowHeaderElement && (!this.isTabular || isRowValueCell);
                        if (isRowHeaderValid || isColumnHeaderElement) {
                            const valueSortSettings: IValueSortSettings = isColumnHeaderElement ? {
                                columnIndex: (Number(ele.getAttribute('aria-colindex')) + Number(ele.getAttribute('aria-colspan')) - 1),
                                columnHeaderText: (
                                    this.pivotValues[rowIndex as number][colIndex as number] as IAxisSet
                                ).valueSort.levelName as string,
                                columnSortOrder: this.dataSourceSettings.valueSortSettings.columnSortOrder === 'Descending' ?
                                    'Ascending' : 'Descending'
                            } : {
                                rowIndex: (Number(ele.getAttribute('index')) + Number(ele.getAttribute('aria-rowspan')) - 1),
                                rowSortOrder: this.dataSourceSettings.valueSortSettings.rowSortOrder === 'Descending' ?
                                    'Ascending' : 'Descending',
                                rowHeaderText: (
                                    this.pivotValues[rowIndex as number][colIndex as number] as IAxisSet
                                ).valueSort.levelName as string
                            };
                            valueSortSettings['headerDelimiter'] = this.dataSourceSettings.valueSortSettings.headerDelimiter ?
                                this.dataSourceSettings.valueSortSettings.headerDelimiter : '##';
                            this.setProperties({ dataSourceSettings: { valueSortSettings: valueSortSettings } }, true);
                        }
                    } else if (this.dataType === 'olap' || this.dataSourceSettings.mode === 'Server') {
                        this.setProperties({
                            dataSourceSettings: {
                                valueSortSettings: {
                                    columnIndex: (Number(ele.getAttribute('aria-colindex')) + Number(ele.getAttribute('aria-colspan')) - 1),
                                    sortOrder: this.dataSourceSettings.valueSortSettings.sortOrder === 'Descending' ?
                                        'Ascending' : 'Descending',
                                    headerText: (
                                        this.pivotValues[rowIndex as number][colIndex as number] as IAxisSet
                                    ).valueSort.levelName as string,
                                    headerDelimiter: this.dataSourceSettings.valueSortSettings.headerDelimiter ?
                                        this.dataSourceSettings.valueSortSettings.headerDelimiter : '##'
                                }
                            }
                        }, true);
                    }
                    this.applyValueSort(engine);

                }
            } catch (exception) {
                const error: Error = exception instanceof Error ? exception : new Error('Unknown error');
                this.actionFailureMethod(error);
            }
        } else if (target.classList.contains(cls.COLLAPSE) || target.classList.contains(cls.EXPAND)) {
            this.drillClickedCell(target);

        } else {
            this.cellClicked(target, ele, e);
            return;
        }
    }

    private drillClickedCell(target: Element): void {
        const drillFieldName: string = target.parentElement.getAttribute('fieldname');
        const fieldInfo: FieldItemInfo = PivotUtil.getFieldInfo(drillFieldName, this);
        const actionName: string = target.classList.contains(cls.COLLAPSE) ? this.actionObj.actionName = events.drillUp : target.classList.contains(cls.EXPAND) ? this.actionObj.actionName = events.drillDown : '';
        this.actionObj.actionName = actionName;
        this.actionObj.fieldInfo = fieldInfo.fieldItem;
        if (this.actionBeginMethod()) {
            return;
        }
        try {
            this.onDrill(target);
        } catch (exception) {
            const error: Error = exception instanceof Error ? exception : new Error('Unknown error');
            this.actionFailureMethod(error);
        }
    }

    private applyValueSort(engine: PivotEngine | OlapEngine): void {
        this.showWaitingPopup();
        engine.enableValueSorting = true;
        if (this.enableVirtualization || this.enablePaging) {
            if (this.dataSourceSettings.enableSorting) {
                for (const key of Object.keys(this.engineModule.fieldList)) {
                    this.engineModule.fieldList[key as string].sort = 'Ascending';
                }
                this.setProperties({ dataSourceSettings: { sortSettings: [] } }, true);
            }
            if (this.dataSourceSettings.mode === 'Server') {
                this.getEngine('onValueSort', null, null, null, null, null, null);
            } else {
                this.engineModule.rMembers = this.engineModule.headerCollection.rowHeaders;
                this.engineModule.cMembers = this.engineModule.headerCollection.columnHeaders;
                this.engineModule.applyValueSorting();
                this.engineModule.updateEngine();
            }
        } else if (this.dataSourceSettings.mode === 'Server') {
            this.getEngine('onValueSort', null, null, null, null, null, null);
        } else if (this.dataType === 'olap') {
            this.olapEngineModule.onSort(this.dataSourceSettings as IDataOptions, true);
        } else {
            this.engineModule.generateGridData(this.dataSourceSettings as IDataOptions, true);
        }
        this.allowServerDataBinding = false;
        this.setProperties({ pivotValues: engine.pivotValues }, true);
        this.allowServerDataBinding = true;
        const actionInfo: PivotActionInfo = {
            valueSortInfo: engine.valueSortSettings
        };
        this.actionObj.actionInfo = actionInfo;
        this.renderPivotGrid();
    }

    private captureFocusInfo(target: Element): void {
        const cellElement: Element = target.closest(`td.${cls.FOCUS_CLASS}.${cls.FOCUSED_CLASS}`) ||
            target.closest(`th.${cls.FOCUS_CLASS}`);
        if (cellElement) {
            const focusModule: FocusStrategy = this.grid.focusModule;
            const rowIndex: number = Number(cellElement.getAttribute('index'));
            const colIndex: number = Number(cellElement.getAttribute('aria-colindex'));
            const fieldName: string = cellElement.getAttribute('fieldname') || '';
            let matrix: number[] = [];
            const focusContent: IFocus = focusModule.getContent();
            if (focusContent && focusContent.matrix && focusContent.matrix.current) {
                matrix = focusContent.matrix.current;
            }
            this.focusedCellInfo = {
                rowIndex: rowIndex,
                colIndex: colIndex,
                fieldName: fieldName,
                matrix: matrix
            };
        }
    }

    private restoreFocusAfterRefresh(): void {
        if (!this.focusedCellInfo) {
            return;
        }
        const info: FocusedCellInfo = this.focusedCellInfo;
        const cell: HTMLElement = this.element.querySelector('[index="' + info.rowIndex + '"][aria-colindex="' + info.colIndex + '"]');
        if (cell) {
            const colHeaderCell: HTMLElement = this.element.querySelector(
                `th.${cls.FREEZED_CELL}.${cls.FOCUS_CLASS}.${cls.FOCUSED_CLASS}`
            );
            if (colHeaderCell) {
                removeClass([colHeaderCell], [cls.FOCUSED_CLASS, cls.FOCUS_CLASS]);
            }
            const focusModule: FocusStrategy = this.grid.focusModule;
            cell.focus();
            if (!cell.classList.contains(cls.FOCUSED_CLASS)) {
                addClass([cell], [cls.FOCUSED_CLASS, cls.FOCUS_CLASS]);
                focusModule.setActive(cell.tagName === 'TD');
                const focusContent: IFocus = focusModule.getContent();
                if (focusContent && focusContent.matrix && focusContent.matrix.current) {
                    focusContent.matrix.current = this.focusedCellInfo.matrix;
                }
            }
            focusModule.currentInfo = {
                ...focusModule.currentInfo,
                element: cell,
                elementToFocus: cell
            };
        }
        this.focusedCellInfo = null;
    }

    private updateTotColWidth(): void {
        this.totColWidth = 0;
        for (const column of this.pivotColumns) {
            this.totColWidth = this.totColWidth + (column.width as number);
        }
    }
    private framePivotColumns(gridcolumns: ColumnModel[]): void {
        for (const column of gridcolumns) {
            if (column.columns && column.columns.length > 0) {
                this.framePivotColumns(column.columns as ColumnModel[]);
            } else {
                const levelName: string = column.field === '0.formattedText' ? '' : ((column.customAttributes &&
                    column.customAttributes.cell && (column.customAttributes.cell as IAxisSet).valueSort) ?
                    (column.customAttributes.cell as IAxisSet).valueSort.levelName as string : '');
                const width: number = this.renderModule.setSavedWidth(column.field === '0.formattedText' ? column.field :
                    levelName, Number(column.width === 'auto' ? column.minWidth : column.width));
                this.pivotColumns.push({
                    allowReordering: column.allowReordering,
                    allowResizing: column.allowResizing,
                    headerText: levelName,
                    width: width,
                    autoFit: column.autoFit
                });
                this.totColWidth = this.totColWidth + Number(width);
            }
        }
    }

    /** @hidden */

    public setGridColumns(gridcolumns: ColumnModel[]): void {
        if ((!isNullOrUndefined(this.totColWidth) && this.totColWidth > 0) || this.renderModule.isAutoFitEnabled) {
            for (const column of gridcolumns) {
                if (column.columns && column.columns.length > 0) {
                    this.setGridColumns(column.columns as ColumnModel[]);
                } else if (this.renderModule.isAutoFitEnabled) {
                    column.autoFit = this.pivotColumns[this.posCount].autoFit;
                    this.posCount++;
                } else {
                    const levelName: string = column.field === '0.formattedText' ? '' :
                        (column.customAttributes ? (column.customAttributes.cell as IAxisSet).valueSort.levelName as string : '');
                    const colField: string = isNullOrUndefined(column.customAttributes) && column.headerText === '' ? column.field : levelName;
                    column.allowReordering = this.pivotColumns[this.posCount].allowReordering;
                    column.allowResizing = this.pivotColumns[this.posCount].allowResizing;
                    column.autoFit = this.pivotColumns[this.posCount].autoFit;
                    const calcWidth: number = this.renderModule.setSavedWidth(colField, Number(this.pivotColumns[this.posCount].width));
                    if (!column.autoFit) {
                        if (column.width !== 'auto') {
                            column.width = calcWidth;
                        } else {
                            column.minWidth = calcWidth;
                        }
                    } else {
                        this.renderModule.isAutoFitEnabled = true;
                    }
                    this.posCount++;
                    if (column.allowReordering) {
                        this.gridSettings.allowReordering = true;
                    }
                    if (column.allowResizing) {
                        this.gridSettings.allowResizing = true;
                    }
                }
            }
            if (this.gridSettings.allowReordering) {
                Grid.Inject(Reorder);
            }
            if (this.gridSettings.allowResizing) {
                Grid.Inject(Resize);
            }
        }
    }

    /** @hidden */

    public fillGridColumns(gridcolumns: ColumnModel[]): void {
        for (const column of gridcolumns) {
            column.allowReordering = this.gridSettings.allowReordering;
            column.allowResizing = this.gridSettings.allowResizing;
            column.clipMode = this.gridSettings.clipMode;
            this.posCount++;
            if (column.columns && column.columns.length > 0) {
                this.fillGridColumns(column.columns as ColumnModel[]);
            }
        }
    }

    /** @hidden */

    public triggerColumnRenderEvent(gridcolumns: ColumnModel[]): void {
        this.pivotColumns = [];
        this.totColWidth = 0;
        this.framePivotColumns(gridcolumns);
        const firstColWidth: number | string = this.pivotColumns[0].width;
        const eventArgs: ColumnRenderEventArgs = {
            columns: this.pivotColumns,
            dataSourceSettings: this.dataSourceSettings as IDataOptions,
            stackedColumns: this.getStackedColumns(gridcolumns, [])
        };
        this.trigger(events.beforeColumnsRender, eventArgs);
        this.updateTotColWidth();
        if (firstColWidth !== this.pivotColumns[0].width) {
            this.firstColWidth = this.pivotColumns[0].width;
            this.renderModule.resColWidth = parseInt(this.firstColWidth.toString(), 10);
        }
        this.posCount = 0;
        this.setGridColumns(gridcolumns);
    }

    /** @hidden */

    public setCommonColumnsWidth(columns: ColumnModel[], width: number): void {
        for (const column of columns) {
            if (this.isTabular) {
                if (column.index > this.engineModule.rowMaxLevel) {
                    if (column.columns) {
                        this.setCommonColumnsWidth(column.columns as ColumnModel[], width);
                    } else {
                        this.setColumnWidth(column, width);
                    }
                } else {
                    column.width = !this.firstColWidth ? column.width : this.firstColWidth;
                }
            } else {
                if (column.field !== '0.formattedText') {
                    if (column.columns) {
                        this.setCommonColumnsWidth(column.columns as ColumnModel[], width);
                    } else {
                        this.setColumnWidth(column, width);
                    }
                } else {
                    column.width = !this.firstColWidth ? column.width : this.firstColWidth;
                }
            }
        }
    }

    /** @hidden */

    public getHeightAsNumber(): number {
        if (this.isFullScreen) {
            return window.innerHeight / (this.displayOption.view === 'Both' && !this.showToolbar ? 2 : 1);
        }
        let height: number;
        let displayMode: string;
        if (isNaN(this.height as number)) {
            if (this.height.toString().indexOf('%') > -1) {
                if (this.isAngular && this.element && this.element.style) {
                    displayMode = window.getComputedStyle(this.element).display;
                    this.element.style.display = 'block';
                }
                height = (parseFloat(this.height.toString()) / 100) * this.element.offsetHeight;
                if (this.isAngular && this.element && this.element.style) {
                    this.element.style.display = displayMode;
                }
            } else if (this.height.toString().indexOf('px') > -1) {
                height = Number(this.height.toString().split('px')[0]);
            }
        } else {
            height = Number(this.height);
        }
        if ((height < this.minHeight) || (this.height === 'auto')) {
            height = this.minHeight;
        }
        return height;
    }

    /** @hidden */

    public getWidthAsNumber(): number {
        if (this.isFullScreen) {
            return window.innerWidth;
        }
        let width: number;
        if (isNaN(this.width as number)) {
            if (this.width.toString().indexOf('%') > -1) {
                width = (parseFloat(this.width.toString()) / 100) * this.element.offsetWidth;
            } else if (this.width.toString().indexOf('px') > -1) {
                width = Number(this.width.toString().split('px')[0]);
            }
            if (isNaN(width)) {
                width = this.element.offsetWidth;
            }
        } else {
            width = Number(this.width);
        }
        if (width < 400 && !this.isAdaptive) {
            width = this.minWidth ? this.minWidth : 400;
        }
        else if (this.isAdaptive && width < 310) {
            width = this.minWidth ? this.minWidth : 310;
        }
        return width;
    }

    /** @hidden */

    public getGridWidthAsNumber(): number {
        let width: number;
        const offsetWidth: number = this.element.offsetWidth ? this.element.offsetWidth :
            this.element.getBoundingClientRect().width;
        if (isNaN(this.grid.width as number)) {
            if (this.grid.width.toString().indexOf('%') > -1) {
                width = (parseFloat(this.grid.width.toString()) / 100) * offsetWidth;
            } else if (this.grid.width.toString().indexOf('px') > -1) {
                width = Number(this.grid.width.toString().split('px')[0]);
            }
            if (isNaN(width)) {
                width = offsetWidth;
            }
        } else {
            width = Number(this.grid.width);
        }
        return width;
    }

    /**
     * Expands the entire PivotView to the viewport or restores its normal layout.
     * This public API works without a toolbar. Transitions can be canceled through actionBegin.
     *
     * @param {boolean} enable - Whether to enter full screen.
     * @returns {void}
     * @example
     * pivotObj.setFullScreen(true);
     * pivotObj.setFullScreen(false);
     */
    public setFullScreen(enable: boolean): void {
        if (this.isDestroyed || !this.element || (!this.grid && !this.chart) || enable === this.isFullScreen) {
            return;
        }
        const actionName: string = enable ? events.enterFullScreen : events.exitFullScreen;
        this.actionObj.actionName = actionName;
        if (this.actionBeginMethod()) {
            this.actionObj.actionName = '';
            return;
        }
        if (this.tooltip) {
            this.tooltip.close();
        }
        const popup: HTMLElement = this.getFullScreenPopup(this.element);
        if (popup) {
            this.closeFullScreenPopup(popup);
        }
        const scroll: FullScreenScrollState[] = this.captureFullScreenScroll();
        const previousFocus: HTMLElement = this.fullScreenState && this.fullScreenState.focus;
        if (enable) {
            this.fullScreenState = { focus: document.activeElement as HTMLElement, scroll: scroll, ancestors: [], views: [] };
            let ancestor: HTMLElement = this.element.parentElement;
            while (ancestor) {
                const lock: FullScreenOverflowState = PivotView.fullScreenOverflow.get(ancestor);
                if (lock) {
                    lock.count++;
                } else {
                    PivotView.fullScreenOverflow.set(ancestor, {
                        count: 1, owned: !ancestor.classList.contains(cls.FULL_SCREEN_OVERFLOW)
                    });
                    ancestor.classList.add(cls.FULL_SCREEN_OVERFLOW);
                }
                this.fullScreenState.ancestors.push(ancestor);
                ancestor = ancestor.parentElement;
            }
            this.isFullScreen = true;
            this.element.classList.add(cls.FULL_SCREEN);
            const dialog: Dialog = this.drillThroughModule && this.drillThroughModule.drillThroughDialog.dialogPopUp;
            if (dialog && dialog.visible && this.editSettings.allowEditing) {
                this.fullScreenState.dialog = { element: dialog.element, zIndex: dialog.zIndex };
                dialog.zIndex = getZindexPartial(dialog.element);
                dialog.dataBind();
            }
            this.updateFullScreenViews();
            this.fullScreenKeyHandler = this.onFullScreenKeyDown.bind(this);
            document.addEventListener('keydown', this.fullScreenKeyHandler, true);
            this.requestNativeFullScreen();
        } else {
            this.clearFullScreen();
            if (this.pivotChartModule) {
                this.pivotChartModule.updateView();
            }
        }
        const restoreScroll: FullScreenScrollState[] = enable ? scroll : this.fullScreenExitScroll;
        this.refreshFullScreenLayout(restoreScroll);
        this.restoreFullScreenScroll(restoreScroll);
        this.fullScreenExitScroll = null;
        if (this.toolbarModule) {
            this.toolbarModule.updateFullScreen();
        }
        if (!this.fullScreenStatus) {
            this.fullScreenStatus = createElement('span', { className: cls.FULL_SCREEN_STATUS,
                attrs: { 'role': 'status', 'aria-live': 'polite', 'aria-atomic': 'true' } });
            this.element.appendChild(this.fullScreenStatus);
        }
        this.fullScreenStatus.textContent = this.localeObj.getConstant(enable ? 'fullScreen' : 'exitFullScreen');
        const button: HTMLElement = document.getElementById(this.element.id + 'fullscreen');
        const savedFocus: HTMLElement = enable ? this.fullScreenState.focus : previousFocus;
        const focus: HTMLElement = !enable && button ? button : savedFocus && this.element.contains(savedFocus) ?
            savedFocus : this.element;
        focus.focus();
        this.actionObj.actionName = actionName;
        this.actionCompleteMethod();
    }

    private captureFullScreenScroll(): FullScreenScrollState[] {
        const elements: HTMLElement[] = [this.element].concat([].slice.call(
            this.element.querySelectorAll('.' + [cls.CONTENT_CLASS, cls.MOVABLEHEADER_DIV,
                cls.VIRTUALTABLE_DIV, cls.CONTENT_VIRTUALTABLE_DIV].join(',.'))));
        return elements.map((element: HTMLElement) => ({ element: element, top: element.scrollTop, left: element.scrollLeft }));
    }

    private restoreFullScreenScroll(scroll: FullScreenScrollState[]): void {
        const current: FullScreenScrollState[] = this.captureFullScreenScroll();
        (scroll || []).forEach((item: FullScreenScrollState) => {
            const replacement: FullScreenScrollState = current.shift();
            const element: HTMLElement = this.element.contains(item.element) ? item.element :
                replacement && replacement.element;
            if (element) {
                element.scrollTop = item.top;
                element.scrollLeft = item.left;
            }
        });
    }

    private requestNativeFullScreen(): void {
        // The document element is used (not this.element) so body-level popups and dialogs stay visible.
        const root: any = document.documentElement;
        const request: () => any = root.requestFullscreen || root.webkitRequestFullscreen || root.msRequestFullscreen;
        if (!request || this.isNativeFullScreen) {
            return;
        }
        this.nativeFullScreenHandler = () => {
            const active: Element = this.getNativeFullScreenElement();
            if (active) {
                this.isNativeFullScreen = true;
            } else if (this.isNativeFullScreen) {
                // Esc or the browser's exit control left native full screen.
                this.isNativeFullScreen = false;
                this.setFullScreen(false);
            }
        };
        ['fullscreenchange', 'webkitfullscreenchange', 'MSFullscreenChange'].forEach((name: string) => {
            document.addEventListener(name, this.nativeFullScreenHandler);
        });
        try {
            const result: any = request.call(root);
            if (result && result.catch) {
                // Denied (for example without a user gesture): the in-page full screen remains active.
                result.catch(() => { this.removeNativeFullScreenListener(); });
            }
        } catch (e) {
            this.removeNativeFullScreenListener();
        }
    }

    private getNativeFullScreenElement(): Element {
        const doc: any = document;
        return doc.fullscreenElement || doc.webkitFullscreenElement || doc.msFullscreenElement || null;
    }

    private removeNativeFullScreenListener(): void {
        if (this.nativeFullScreenHandler) {
            ['fullscreenchange', 'webkitfullscreenchange', 'MSFullscreenChange'].forEach((name: string) => {
                document.removeEventListener(name, this.nativeFullScreenHandler);
            });
            this.nativeFullScreenHandler = null;
        }
    }

    private exitNativeFullScreen(): void {
        const wasNative: boolean = this.isNativeFullScreen;
        this.isNativeFullScreen = false;
        this.removeNativeFullScreenListener();
        const doc: any = document;
        if (wasNative && this.getNativeFullScreenElement()) {
            const exit: () => any = doc.exitFullscreen || doc.webkitExitFullscreen || doc.msExitFullscreen;
            try {
                const result: any = exit && exit.call(doc);
                if (result && result.catch) {
                    result.catch(() => { /* already exited */ });
                }
            } catch (e) { /* already exited */ }
        }
    }

    private clearFullScreen(): void {
        this.exitNativeFullScreen();
        if (this.fullScreenKeyHandler) {
            document.removeEventListener('keydown', this.fullScreenKeyHandler, true);
            this.fullScreenKeyHandler = null;
        }
        if (this.fullScreenState) {
            if (this.fullScreenState.dialog) {
                const dialog: Dialog = getInstance(this.fullScreenState.dialog.element, Dialog) as Dialog;
                if (dialog && !dialog.isDestroyed) {
                    dialog.zIndex = this.fullScreenState.dialog.zIndex;
                    dialog.dataBind();
                }
            }
            for (const ancestor of this.fullScreenState.ancestors) {
                const lock: FullScreenOverflowState = PivotView.fullScreenOverflow.get(ancestor);
                if (--lock.count === 0) {
                    if (lock.owned) {
                        ancestor.classList.remove(cls.FULL_SCREEN_OVERFLOW);
                    }
                    PivotView.fullScreenOverflow.delete(ancestor);
                }
            }
            for (const view of this.fullScreenState.views) {
                view.element.style.display = view.display;
            }
            this.fullScreenExitScroll = this.fullScreenState.scroll;
            this.fullScreenState = null;
        }
        this.isFullScreen = false;
        if (this.element) {
            this.element.classList.remove(cls.FULL_SCREEN);
        }
        if (this.fullScreenStatus) {
            remove(this.fullScreenStatus);
            this.fullScreenStatus = null;
        }
    }

    private updateFullScreenViews(): void {
        if (this.isFullScreen && this.displayOption.view === 'Both' && !this.showToolbar) {
            const views: HTMLElement[] = [this.grid && this.grid.element, this.chart && this.chart.element,
                this.element.querySelector('.' + cls.GRID_GROUPING_BAR_CLASS) as HTMLElement,
                this.element.querySelector('.' + cls.CHART_GROUPING_BAR_CLASS) as HTMLElement];
            for (const view of views) {
                if (view) {
                    if (!this.fullScreenState.views.some((saved: { element: HTMLElement; display: string }) => saved.element === view)) {
                        this.fullScreenState.views.push({ element: view, display: view.style.display });
                    }
                    view.style.display = '';
                }
            }
        }
    }

    private refreshFullScreenLayout(scroll?: FullScreenScrollState[]): void {
        this.layoutRefresh();
        this.updateFullScreenViews();
        if (this.chart && this.isFullScreen) {
            this.chart.width = this.getWidthAsNumber().toString();
            this.chart.height = this.pivotChartModule.getChartHeight();
            this.chart.dataBind();
        }
        if (this.enableVirtualization) {
            const rowSize: number = this.pageSettings.rowPageSize;
            const columnSize: number = this.pageSettings.columnPageSize;
            this.updatePageSettings(false);
            if (rowSize !== this.pageSettings.rowPageSize || columnSize !== this.pageSettings.columnPageSize) {
                this.fullScreenPendingScroll = scroll || this.captureFullScreenScroll();
                this.updateDataSource();
            }
        }
    }

    private onFullScreenKeyDown(event: KeyboardEvent): void {
        if (event.key !== 'Escape' && event.keyCode !== 27) {
            return;
        }
        const popup: HTMLElement = this.getFullScreenPopup(event.target as HTMLElement);
        if (!popup) {
            return;
        }
        if (this.closeFullScreenPopup(popup)) {
            event.preventDefault();
            event.stopImmediatePropagation();
        } else {
            // Observe ownership before the widget closes itself, so the same Escape cannot also exit full screen.
            event.preventDefault();
        }
    }

    private closeFullScreenPopup(popup: HTMLElement): boolean {
        if (popup.classList.contains('e-tooltip-wrap') && this.tooltip) {
            this.tooltip.close();
            return true;
        }
        const fieldList: PivotFieldList = this.pivotFieldListModule;
        const dialog: Dialog = getInstance(popup, Dialog) as Dialog;
        if (dialog instanceof Dialog) {
            if (fieldList && popup === fieldList.dialogRenderer.fieldListDialog.element) {
                fieldList.dialogRenderer.closeFieldList();
            } else if (popup.id === this.element.id + '_EditorTreeView' && this.pivotCommon.filterDialog.dialogPopUp) {
                this.pivotCommon.filterDialog.closeFilterDialog();
            } else if (fieldList && popup.id === fieldList.element.id + '_EditorTreeView') {
                fieldList.pivotCommon.filterDialog.closeFilterDialog();
            } else if (popup.id === this.element.id + 'calculateddialog' && this.calculatedFieldModule) {
                this.calculatedFieldModule.closeCalculatedField();
            } else if (fieldList && popup.id === fieldList.element.id + 'calculateddialog' && fieldList.calculatedFieldModule) {
                fieldList.calculatedFieldModule.closeCalculatedField();
            } else if (popup.id === this.element.id + '_drillthrough' && this.editSettings.allowEditing) {
                return false;
            } else {
                dialog.hide();
            }
            return true;
        }
        const menu: ContextMenu = getInstance(popup, ContextMenu) as ContextMenu;
        if (menu) {
            menu.close();
            return true;
        }
        return false;
    }

    private getFullScreenPopup(target: HTMLElement): HTMLElement {
        const fieldList: PivotFieldList = this.pivotFieldListModule;
        const roots: HTMLElement[] = [this.element];
        const ids: string[] = [this.element.id];
        if (fieldList) {
            roots.push(fieldList.element);
            ids.push(fieldList.element.id);
        }
        const suffixes: string[] = ['_Container', '_EditorTreeView', 'calculateddialog', '_FormatDialog',
            'conditionalformatting', '_drillthrough', 'report-dialog', 'mdx-dialog', '_ChartTypeDialog', '_PivotContextMenu', '_ErrorDialog'];
        for (const id of ids) {
            for (const suffix of suffixes) {
                const element: HTMLElement = document.getElementById(id + suffix);
                if (element) {
                    roots.push(element);
                }
            }
        }
        const popups: HTMLElement[] = [].slice.call(document.querySelectorAll('.e-popup-open'));
        const owned: HTMLElement[] = popups.filter((popup: HTMLElement) => {
            if (roots.some((root: HTMLElement) => root === popup || root.contains(popup))) {
                return true;
            }
            const instance: Popup = getInstance(popup, Popup) as Popup;
            const source: HTMLElement | string = instance && instance.relateTo;
            return source instanceof HTMLElement && roots.some((root: HTMLElement) => root.contains(source));
        });
        if (!roots.concat(owned).some((root: HTMLElement) => root.contains(target))) {
            return null;
        }
        const candidates: HTMLElement[] = owned.filter((popup: HTMLElement) =>
            !owned.some((other: HTMLElement) => other !== popup && popup.contains(other)));
        candidates.sort((a: HTMLElement, b: HTMLElement) => Number(getComputedStyle(b).zIndex) - Number(getComputedStyle(a).zIndex));
        return candidates[0];
    }

    /** @hidden */

    public onWindowResize(): void {
        if (this.gridSettings.layout === 'Flat' && this.flatLayoutModule) { return; }
        this.actionObj.actionName = events.windowResize;
        this.isWindowResized = true;
        if (this.actionBeginMethod()) {
            return;
        }
        clearTimeout(this.timeOutObj);
        this.timeOutObj = setTimeout(this.isFullScreen ? this.refreshFullScreenLayout.bind(this) : this.layoutRefresh.bind(this), 500);
        this.actionObj.actionName = this.getActionCompleteName();
        if (this.actionObj.actionName) {
            this.actionCompleteMethod();
        }
    }

    /**
     * Refreshes the Pivot Table component and updates its rendered content.
     *
     * @returns {void}
     */
    public refresh(): void {
        this.pivotRefresh();
    }

    /** @hidden */

    public layoutRefresh(): void {
        if (this.gridSettings.layout === 'Flat' && this.flatLayoutModule) {
            this.flatLayoutModule.render();
            return;
        }
        if (this.element && this.element.classList.contains('e-pivotview')) {
            if (this.grid) {
                const pivotValues: IAxisSet[][] = this.dataType === 'olap' ?
                    (this.olapEngineModule && (this.olapEngineModule.pivotValues || [])) :
                    (this.engineModule && (this.engineModule.pivotValues || []));
                const colLength: number = (pivotValues[0] || []).length > 1 ? pivotValues[0].length : 2;
                const isEmptyPivotTable: boolean = this.dataType === 'olap' ?
                    this.olapEngineModule && (!isNullOrUndefined(this.olapEngineModule.isEmptyData) && this.olapEngineModule.isEmptyData) :
                    this.engineModule && (!isNullOrUndefined(this.engineModule.isEmptyData) && this.engineModule.isEmptyData);
                let colWidth: number = this.renderModule.calculateColWidth(colLength);
                if (isEmptyPivotTable || pivotValues.length === 0 || (this.dataType === 'pivot' && this.dataSourceSettings.values.length === 0)) {
                    colWidth -= 3;
                }
                this.setCommonColumnsWidth(this.grid.columns as ColumnModel[], colWidth);
                this.triggerColumnRenderEvent(this.grid.columns as ColumnModel[]);
                this.grid.width = this.renderModule.calculateGridWidth();
                this.renderModule.calculateGridHeight(true);
                this.grid.refreshColumns();
                if (this.renderModule.isAutoFitEnabled) {
                    this.renderModule.addPivotAutoFitClass();
                } else {
                    this.renderModule.removePivotAutoFitClass();
                }
                if (this.showGroupingBar && this.groupingBarModule && this.element.querySelector('.' + cls.GROUPING_BAR_CLASS)) {
                    this.groupingBarModule.setGridRowWidth();
                }
                if (this.chart && this.pivotChartModule) {
                    this.chart.height = this.pivotChartModule.getResizedChartHeight();
                }
            }
            if (this.showToolbar && this.toolbarModule && this.toolbarModule.toolbar) {
                this.toolbarModule.toolbar.width = this.grid ? this.getGridWidthAsNumber() : this.getWidthAsNumber();
                this.toolbarModule.toolbar.element.style.minWidth = `${this.toolbarModule.toolbar.width - 2}px`;
            }
            if (this.enablePaging) {
                this.notify(events.initPivotPager, this);
            }
            if (this.chart && ((this.showToolbar && this.currentView === 'Chart') || !this.showToolbar)) {
                this.chart.width = (this.showToolbar && this.grid) ? this.getGridWidthAsNumber().toString() :
                    (this.displayOption.view === 'Both' && this.grid) ? this.getGridWidthAsNumber().toString() : this.getWidthAsNumber().toString();
                this.chart.height = this.pivotChartModule.getResizedChartHeight();
                if (this.displayOption.view === 'Chart' && this.showGroupingBar && this.groupingBarModule &&
                    this.element.querySelector('.' + cls.CHART_GROUPING_BAR_CLASS)) {
                    this.groupingBarModule.refreshUI();
                }
            }
        }
        this.updateFullScreenViews();
    }

    private cellClicked(target: Element, ele: Element, e: MouseEvent): void {
        if (target.classList.contains(cls.ROW_SELECT)) {
            if (target.classList.contains(cls.SPAN_CLICKED)) {
                this.isPopupClicked = false;
            } else {
                this.isPopupClicked = true;
            }
        }
        if (ele && !isNullOrUndefined(this.pivotValues) && this.pivotValues.length > 0) {
            const colIndex: number = parseInt(ele.getAttribute('aria-colindex'), 10) - 1;
            const rowIndex: number = Number(ele.getAttribute('index'));
            const colSpan: number = Number(ele.getAttribute('aria-colspan'));
            const selectArgs: PivotCellSelectedEventArgs = {
                cancel: false,
                isCellClick: true,
                currentCell: ele,
                data: this.pivotValues[rowIndex as number][colIndex as number] as IAxisSet
            };
            this.trigger(events.cellSelecting, selectArgs, (observedArgs: PivotCellSelectedEventArgs) => {
                this.handleCellSelection(ele, e, colIndex, colSpan, rowIndex, observedArgs);
                if (this.cellClick && observedArgs.isCellClick) {
                    this.trigger(events.cellClick, {
                        currentCell: ele,
                        data: this.pivotValues[rowIndex as number][colIndex as number],
                        nativeEvent: e
                    });
                }
                this.getSelectedCellsPos();
            });
        } else {
            this.clearSelection(null, e);
        }
    }

    private handleCellSelection(
        ele: Element, e: MouseEvent, colIndex: number, colSpan: number, rowIndex: number,
        observedArgs: PivotCellSelectedEventArgs
    ): void {
        const selectionSettings: SelectionSettingsModel | SelectionSettings = this.gridSettings.selectionSettings;
        if (this.gridSettings.allowSelection && !(selectionSettings && selectionSettings.enableSimpleMultiRowSelection)) {
            if (selectionSettings.mode === 'Both' ? !ele.classList.contains(cls.ROW_CELL_CLASS) : selectionSettings.mode !== 'Row') {
                if (!observedArgs.cancel) {
                    this.clearSelection(ele, e);
                    this.applyColumnSelection(e, ele, colIndex, colIndex + (colSpan > 0 ? (colSpan - 1) : 0), rowIndex);
                }
            } else {
                this.clearSelection(ele, e);
            }
            if (selectionSettings.mode !== 'Column') {
                if (selectionSettings.mode === 'Cell') {
                    // Preserve the active focus during Ctrl/Shift multi-selection; plain clicks establish the focused cell.
                    if (!observedArgs.cancel && (selectionSettings.type === 'Multiple' ?
                        (!e.ctrlKey && !e.shiftKey) : this.selectedRowIndex !== rowIndex) &&
                        !ele.classList.contains(cls.GROUP_ROW)) {
                        this.setFocusedElement(ele);
                    }
                } else {
                    if (!ele.classList.contains(cls.COLUMNSHEADER)) {
                        this.rowDeselect(ele, e, rowIndex, selectionSettings.mode, observedArgs);
                    }
                    if (!observedArgs.cancel) {
                        if (selectionSettings.type === 'Multiple' ?
                            (!e.ctrlKey && !e.shiftKey) : this.selectedRowIndex !== rowIndex) {
                            this.selectedRowIndex = rowIndex;
                            this.setProperties({ gridSettings: { selectedRowIndex: rowIndex - 1 }}, true);
                            this.grid.selectionModule.selectRow(rowIndex - this.renderModule.rowStartPos);
                            if (ele.classList.contains(cls.COLUMNSHEADER)) {
                                this.setFocusedElement(ele);
                            }
                        } else {
                            this.selectedRowIndex = undefined;
                            this.setProperties({ gridSettings: { selectedRowIndex: undefined }}, true);
                        }
                    }
                }
            } else if (ele.classList.contains(cls.COLUMNSHEADER)) {
                this.setFocusedElement(ele);
            }
        }
    }

    private setFocusedElement(ele: Element): void {
        removeClass(this.element.querySelectorAll('.' + cls.FOCUSED_CLASS), cls.FOCUSED_CLASS);
        ele.classList.add(cls.FOCUSED_CLASS);
    }

    private rowDeselect(
        ele: Element, e: MouseEvent | KeyboardEventArgs, rowIndex: number, mode: string, observedArgs: PivotCellSelectedEventArgs
    ): void {
        if (!e.shiftKey && !e.ctrlKey && this.gridSettings.selectionSettings.mode !== 'Both'
            || this.gridSettings.selectionSettings.type === 'Single') {
            if (!ele.classList.contains(cls.CELL_SELECTED_BGCOLOR) && !ele.classList.contains(cls.SELECTED_BGCOLOR)
                && !ele.classList.contains(cls.CELL_ACTIVE_BGCOLOR)) {
                if (!observedArgs.cancel) {
                    removeClass(this.element.querySelectorAll('.' + cls.CELL_SELECTED_BGCOLOR), cls.CELL_SELECTED_BGCOLOR);
                    removeClass(this.element.querySelectorAll('.' + cls.SELECTED_BGCOLOR), cls.SELECTED_BGCOLOR);
                    removeClass(this.element.querySelectorAll('.' + cls.CELL_ACTIVE_BGCOLOR), cls.CELL_ACTIVE_BGCOLOR);
                } else {
                    this.setSavedSelectedCells();
                }
            } else {
                removeClass(this.element.querySelectorAll('.' + cls.CELL_SELECTED_BGCOLOR), cls.CELL_SELECTED_BGCOLOR);
                removeClass(this.element.querySelectorAll('.' + cls.SELECTED_BGCOLOR), cls.SELECTED_BGCOLOR);
                removeClass(this.element.querySelectorAll('.' + cls.CELL_ACTIVE_BGCOLOR), cls.CELL_ACTIVE_BGCOLOR);
                if (!observedArgs.cancel) {
                    if ((mode === 'Cell')) {
                        addClass([ele], [cls.CELL_SELECTED_BGCOLOR]);
                    } else if (mode === 'Row' || this.gridSettings.selectionSettings.type === 'Single') {
                        const query: string = '[index="' + rowIndex + '"]';
                        addClass(this.element.querySelectorAll(query), [cls.SELECTED_BGCOLOR, cls.CELL_ACTIVE_BGCOLOR]);
                        if (mode !== 'Row') {
                            ele.classList.add(cls.CELL_SELECTED_BGCOLOR);
                        }
                    }
                } else { this.setSavedSelectedCells(); }
            }
        } else if (((e.shiftKey || e.ctrlKey) || this.gridSettings.selectionSettings.mode === 'Both') && (observedArgs.cancel)) {
            removeClass(this.element.querySelectorAll('.' + cls.CELL_SELECTED_BGCOLOR), cls.CELL_SELECTED_BGCOLOR);
            removeClass(this.element.querySelectorAll('.' + cls.SELECTED_BGCOLOR), cls.SELECTED_BGCOLOR);
            removeClass(this.element.querySelectorAll('.' + cls.CELL_ACTIVE_BGCOLOR), cls.CELL_ACTIVE_BGCOLOR);
            this.setSavedSelectedCells();
        }
    }

    /** @hidden */

    public clearSelection(ele: Element, e: MouseEvent | KeyboardEventArgs): void {
        if ((!e.shiftKey && !e.ctrlKey) || this.gridSettings.selectionSettings.type === 'Single') {
            if (this.gridSettings.selectionSettings.mode === 'Cell') {
                if (ele && ele.classList.contains(cls.COLUMNSHEADER)) {
                    removeClass(this.element.querySelectorAll(('.' + cls.ROW_CELL_CLASS + '.') + cls.CELL_SELECTED_BGCOLOR), cls.CELL_SELECTED_BGCOLOR);
                } else {
                    removeClass(this.element.querySelectorAll(('.' + cls.COLUMNSHEADER + '.') + cls.CELL_ACTIVE_BGCOLOR), [cls.CELL_ACTIVE_BGCOLOR, cls.SELECTED_BGCOLOR]);
                }
            } else if (this.gridSettings.selectionSettings.mode === 'Both') {
                if (ele && ele.classList.contains(cls.ROW_CELL_CLASS)) {
                    for (const ele of [].slice.call(this.element.querySelectorAll('.' + cls.SELECTED_BGCOLOR + ', .' + cls.CELL_SELECTED_BGCOLOR))) {
                        // if (Number((ele as HTMLElement).getAttribute('index')) !== rowIndex) {
                        removeClass([ele], [cls.CELL_ACTIVE_BGCOLOR, cls.SELECTED_BGCOLOR, cls.CELL_SELECTED_BGCOLOR]);
                        // }
                    }
                } else {
                    removeClass(this.element.querySelectorAll('.' + cls.CELL_SELECTED_BGCOLOR), cls.CELL_SELECTED_BGCOLOR);
                }
            }
        } else if (this.gridSettings.selectionSettings.mode === 'Both' && this.gridSettings.selectionSettings.type === 'Multiple' &&
            ele.classList.contains(cls.ROWSHEADER)) {
            for (const columns of [].slice.call(this.element.querySelectorAll(`.${cls.COLUMNSHEADER}.${cls.SELECTED_BGCOLOR}`))) {
                const index: number = Number(columns.getAttribute('aria-colindex'));
                if (index && !isNaN(index)) {
                    for (const cell of [].slice.call(this.element.querySelectorAll(`[aria-colindex='${index}']:not(.${cls.CELL_ACTIVE_BGCOLOR})`))) {
                        addClass([cell], [cls.CELL_ACTIVE_BGCOLOR, cls.SELECTED_BGCOLOR]);
                    }
                }
            }
        }
    }

    /** @hidden */

    public applyRowSelection(colIndex: number, rowIndex: number, e: MouseEvent | KeyboardEvent): void {
        let pivotValue: IAxisSet = this.engineModule.pivotValues[rowIndex as number][colIndex as number] as IAxisSet;
        if (!e.ctrlKey && !e.shiftKey && pivotValue && this.selectedRowIndex !== rowIndex) {
            this.selectedRowIndex = rowIndex;
            this.setProperties({ gridSettings: { selectedRowIndex: rowIndex - 1 }}, true);
            const parentLevel: number = pivotValue.level;
            let rCount: number = rowIndex;
            do {
                rCount++;
                pivotValue = this.engineModule.pivotValues[rCount as number][colIndex as number] as IAxisSet;
            } while (pivotValue && parentLevel < pivotValue.level);
            const _this: PivotView = this as PivotView;
            if (this.isAdaptive) {
                this.rowRangeSelection = {
                    enable: true,
                    startIndex: rowIndex - _this.renderModule.rowStartPos,
                    endIndex: rCount - (1 + _this.renderModule.rowStartPos)
                };
            } else {
                _this.grid.selectionModule.selectRowsByRange(rowIndex -
                    _this.renderModule.rowStartPos, rCount - (1 + _this.renderModule.rowStartPos));
            }
        } else {
            this.selectedRowIndex = undefined;
            this.setProperties({ gridSettings: { selectedRowIndex: undefined }}, true);
        }
    }

    /** @hidden */

    public applyColumnSelection(
        e: MouseEvent | KeyboardEventArgs, target: Element, colStart: number, colEnd: number, rowStart: number
    ): void {
        if (!target.classList.contains(cls.ROWSHEADER) &&
            (this.gridSettings.selectionSettings.mode === 'Cell' ? target.classList.contains(cls.COLUMNSHEADER) : true)) {
            let isCtrl: boolean = e.ctrlKey;
            if (this.isAdaptive && this.gridSettings.selectionSettings.type === 'Multiple') {
                this.grid.selectionModule['showPopup'](e);
                if (this.isPopupClicked) {
                    this.element.querySelector('.' + cls.ROW_SELECT).classList.add(cls.SPAN_CLICKED);
                    isCtrl = true;
                } else {
                    this.element.querySelector('.' + cls.ROW_SELECT).classList.remove(cls.SPAN_CLICKED);
                    isCtrl = false;
                }
            }
            const queryStringArray: string[] = [];
            const type: SelectionType = this.gridSettings.selectionSettings.type;
            let isToggle: boolean = target.classList.contains(cls.CELL_ACTIVE_BGCOLOR);
            let activeColumns: string[] = [];
            const actColPos: { [Key: number]: number } = {};
            for (let cCnt: number = colStart; cCnt <= colEnd; cCnt++) {
                activeColumns.push(cCnt.toString());
            }
            if (!isCtrl || type === 'Single') {
                for (const ele of [].slice.call(this.element.querySelectorAll('.' + cls.CELL_ACTIVE_BGCOLOR + ', .' + cls.SELECTED_BGCOLOR))) {
                    removeClass([ele], [cls.CELL_ACTIVE_BGCOLOR, cls.SELECTED_BGCOLOR]);
                    if (activeColumns.indexOf((parseInt(ele.getAttribute('aria-colindex'), 10) - 1).toString()) === -1) {
                        isToggle = false;
                    }
                    const colIndex: number = parseInt(ele.getAttribute('aria-colindex'), 10) - 1;
                    actColPos[colIndex as number] = colIndex;
                }
                activeColumns = Object.keys(actColPos).length > 0 ? Object.keys(actColPos).sort(function (a: string, b: string): number {
                    return parseInt(a, 10) - parseInt(b, 10);
                }) : activeColumns;
            } else {
                isToggle = false;
            }
            if (type === 'Multiple' && e.shiftKey) {
                this.shiftLockedPos = this.shiftLockedPos.length === 0 ? activeColumns : this.shiftLockedPos;
                if (Number(this.shiftLockedPos[0]) <= colStart) {
                    colStart = Number(this.shiftLockedPos[0]);
                } else {
                    colEnd = colEnd < Number(this.shiftLockedPos[this.shiftLockedPos.length - 1]) ?
                        Number(this.shiftLockedPos[this.shiftLockedPos.length - 1]) : colEnd;
                }
            } else {
                this.shiftLockedPos = [];
            }
            const rowSelectedList: string[] = [];
            if (e.ctrlKey && this.gridSettings.selectionSettings.mode === 'Both' && type === 'Multiple' && !target.classList.contains(cls.ROWSHEADER)) {
                for (const ele of [].slice.call(this.element.querySelectorAll(`.${cls.ROWSHEADER}.${cls.CELL_SELECTED_BGCOLOR},.${cls.ROWSHEADER}.${cls.SELECTED_BGCOLOR}`))) {
                    rowSelectedList.push(ele.getAttribute('index'));
                }
            }
            let count: number = colStart;
            while (count <= colEnd) {
                queryStringArray.push('[aria-colindex="' + (count + 1) + '"]' + (this.gridSettings.selectionSettings.mode === 'Cell' ?
                    '[index="' + rowStart + '"]' : '') + '');
                count++;
            }
            if (!isToggle) {
                rowStart = target.classList.contains(cls.HEADERCELL) ? rowStart : (this.renderModule.rowStartPos - 1);
                const isTargetSelected: boolean = target.classList.contains(cls.CELL_ACTIVE_BGCOLOR);
                for (const ele of [].slice.call(this.element.querySelectorAll(queryStringArray.toString()))) {
                    if (Number(ele.getAttribute('index')) >= rowStart) {
                        if (isTargetSelected && isCtrl && (rowSelectedList.indexOf(ele.getAttribute('index')) === -1)) {
                            removeClass([ele], [cls.CELL_ACTIVE_BGCOLOR, cls.SELECTED_BGCOLOR]);
                        } else {
                            addClass([ele], [cls.CELL_ACTIVE_BGCOLOR, cls.SELECTED_BGCOLOR]);
                        }
                    }
                }
            }
            this.renderModule.selected();
        }
    }

    private getSelectedCellsPos(): void {
        const control: PivotView = this as PivotView;
        control.savedSelectedCellsPos = [];
        control.cellSelectionPos = [];
        for (const ele of [].slice.call(this.element.querySelectorAll('.' + cls.SELECTED_BGCOLOR))) {
            control.savedSelectedCellsPos.push({ rowIndex: ele.getAttribute('index'), colIndex: (parseInt(ele.getAttribute('aria-colindex'), 10) - 1).toString() });
        }
        for (const ele of [].slice.call(this.element.querySelectorAll('.' + cls.CELL_SELECTED_BGCOLOR))) {
            control.cellSelectionPos.push({ rowIndex: ele.getAttribute('index'), colIndex: (parseInt(ele.getAttribute('aria-colindex'), 10) - 1).toString() });
        }
    }

    private setSavedSelectedCells(): void {
        const control: PivotView = this as PivotView;
        for (const item of [].slice.call(this.savedSelectedCellsPos)) {
            const query: string = '[aria-colindex="' + (parseInt(item.colIndex, 10) + 1) + '"][index="' + item.rowIndex + '"]';
            addClass([control.element.querySelector(query)], [cls.CELL_ACTIVE_BGCOLOR, cls.SELECTED_BGCOLOR]);
        }
        for (const item of [].slice.call(this.cellSelectionPos)) {
            const query: string = '[aria-colindex="' + (parseInt(item.colIndex, 10) + 1) + '"][index="' + item.rowIndex + '"]';
            addClass([control.element.querySelector(query)], [cls.CELL_SELECTED_BGCOLOR]);
        }
    }

    private renderEmptyGrid(): void {
        if (this.gridSettings.layout === 'Flat' && this.flatLayoutModule) {
            this.flatLayoutModule.render();
            return;
        }
        this.isEmptyGrid = true;
        this.notEmpty = false;
        this.isInitial = true;
        this.renderModule = this.renderModule ? this.renderModule : new Render(this);
        if (this.grid && this.grid.element && this.element.querySelector('.' + cls.GRID_CLASS)) {
            this.notEmpty = true;
            this.grid.setProperties({
                columns: this.renderModule.frameEmptyColumns(),
                dataSource: this.renderModule.frameEmptyData()
            }, true);
            this.grid.notify('datasource-modified', {});
            this.grid.refreshColumns();
        } else {
            if (this.element.querySelector('.' + cls.GRID_CLASS)) {
                remove(this.element.querySelector('.' + cls.GRID_CLASS));
            }
            this.renderModule.bindGrid(this, true);
            this.grid.showSpinner = () => {
                // show spinner method called
            };
            this.grid.hideSpinner = () => {
                // hide spinner method called
            };
            const element: HTMLElement = createElement('div', { id: this.element.id + '_grid' });
            this.element.appendChild(element);
            this.grid.isStringTemplate = true;
            this.grid.appendTo(element);
            this.grid.off('data-ready', this.grid.dataReady);
            this.grid.on('data-ready', () => {
                this.grid.scrollModule.setWidth();
                this.grid.scrollModule.setHeight();
            });
        }
    }
    /** @hidden */

    public initEngine(): void {
        if (this.gridSettings.layout === 'Flat' && this.flatLayoutModule && this.displayOption.view === 'Table') {
            this.flatLayoutModule.render();
            return;
        }
        if (this.element.querySelector('.e-spin-hide')) {
            this.showWaitingPopup();
        }
        if (this.dataType === 'pivot') {
            const data: IDataSet = !isNullOrUndefined(this.dataSourceSettings.dataSource) &&
                (this.dataSourceSettings.dataSource as IDataSet[]).length > 0
                ? (this.dataSourceSettings.dataSource as IDataSet[])[0] :
                !isNullOrUndefined(this.engineModule.data) ? (this.engineModule.data as IDataSet[])[0] : undefined;
            if (data && this.pivotCommon) {
                const isArray: boolean = Object.prototype.toString.call(data) === '[object Array]';
                if (isArray && this.dataSourceSettings.type === 'JSON') {
                    this.pivotCommon.errorDialog.createErrorDialog(
                        this.localeObj.getConstant('error'), this.localeObj.getConstant('invalidJSON'));
                    return;
                } else if (!isArray && this.dataSourceSettings.type === 'CSV') {
                    this.pivotCommon.errorDialog.createErrorDialog(
                        this.localeObj.getConstant('error'), this.localeObj.getConstant('invalidCSV'));
                    return;
                }
            }
        }
        const args: EnginePopulatingEventArgs = {
            dataSourceSettings: PivotUtil.getClonedDataSourceSettings(this.dataSourceSettings)
        };
        this.trigger(events.enginePopulating, args, (observedArgs: EnginePopulatingEventArgs) => {
            PivotUtil.updateDataSourceSettings(this, observedArgs.dataSourceSettings);
            this.updatePageSettings(false);
            const customProperties: ICustomProperties = {
                mode: '',
                savedFieldList: this.dataType === 'pivot' && this.dataSourceSettings.rows.length === 0 &&
                    this.dataSourceSettings.columns.length === 0 && this.dataSourceSettings.values.length === 0 &&
                    this.dataSourceSettings.filters.length === 0 ?
                    this.engineModule.fieldList : undefined,
                pageSettings: this.pageSettings,
                enableValueSorting: this.enableValueSorting,
                isDrillThrough: (this.allowDrillThrough || this.editSettings.allowEditing),
                localeObj: this.localeObj,
                fieldsType: this.fieldsType,
                clonedReport: this.clonedReport,
                globalize: this.globalize,
                currenyCode: this.currencyCode,
                enablePaging: this.enablePaging,
                enableVirtualization: this.enableVirtualization,
                allowDataCompression: this.allowDataCompression,
                enableHtmlSanitizer: this.enableHtmlSanitizer,
                enableOptimizedRendering: this.enableVirtualization && this.virtualScrollSettings &&
                    this.virtualScrollSettings.allowSinglePage,
                isTabularLayout: this.isTabular
            };
            if (this.dataType === 'pivot') {
                if (this.dataSourceSettings.mode !== 'Server') {
                    this.updateClonedReport();
                    this.engineModule.renderEngine(this.dataSourceSettings as IDataOptions, customProperties, this.aggregateCellInfo
                        ? this.getValueCellInfo.bind(this) : undefined, this.onHeadersSort ? this.getHeaderSortInfo.bind(this) : undefined);
                }
                this.allowServerDataBinding = false;
                this.setProperties({ pivotValues: this.engineModule.pivotValues }, true);
                this.allowServerDataBinding = true;
                this.enginePopulatedEventMethod('initEngine');
                this.reportAdjacentDifferenceErrors(this.engineModule.adjacentErrors);
            } else if (this.dataSourceSettings.providerType === 'SSAS' && this.dataType === 'olap') {
                customProperties.savedFieldList = this.olapEngineModule.fieldList;
                (customProperties as IOlapCustomProperties).savedFieldListData = this.olapEngineModule.fieldListData;
                PivotUtil.renderOlapEngine(this, customProperties);
                this.allowServerDataBinding = false;
                this.setProperties({ pivotValues: this.olapEngineModule.pivotValues }, true);
                this.allowServerDataBinding = true;
                this.enginePopulatedEventMethod('initEngine');
                this.reportAdjacentDifferenceErrors(getTokenFields(this.dataSourceSettings.values));
            }
        });
    }

    private enginePopulatedEventMethod(action: string, control?: PivotView): void {
        const owner: PivotView = control ? control : this;
        // Unsupported summary types configured on a date-typed value field yield
        // empty cells; raise the recorded diagnostics through actionFailure
        // (PIVOT-MINMAX-008).
        if (owner.dataType !== 'olap' && owner.engineModule) {
            const errorField: { fieldName: string; type: string } = owner.engineModule.dateAggregateErrors[0];
            const errorKey: string = errorField ? errorField.fieldName + '|' + errorField.type : undefined;
            // The engine is populated more than once per change; report each distinct failure once.
            if (errorKey && errorKey !== owner.lastDateAggregateError) {
                const savedActionName: string = owner.actionObj.actionName;
                owner.actionObj.actionName = events.dateAggregateNotSupported;
                owner.actionFailureMethod(new Error('Summary type "' + errorField.type +
                    '" is not supported for date field "' + errorField.fieldName + '"; the cell is empty.'));
                owner.actionObj.actionName = savedActionName;
            }
            owner.lastDateAggregateError = errorKey;
            owner.engineModule.dateAggregateErrors = [];
        }
        if (action === 'initEngine') {
            const this$: PivotView = control ? control : this;
            this.trigger(events.enginePopulated, { pivotValues: this.pivotValues }, (observedArgs: EnginePopulatedEventArgs) => {
                if (this$.dataType === 'olap') {
                    this$.olapEngineModule.pivotValues = observedArgs.pivotValues;
                    this$.setProperties({ pivotValues: this$.olapEngineModule.pivotValues }, true);
                } else {
                    this$.engineModule.pivotValues = observedArgs.pivotValues;
                    this$.setProperties({ pivotValues: this$.engineModule.pivotValues }, true);
                }
                this$.notify(events.dataReady, {});
                this$.notEmpty = true;
            });
        } else {
            const pivot: PivotView = control ? control : this;
            const eventArgs: EnginePopulatedEventArgs = {
                dataSourceSettings: pivot.dataSourceSettings as IDataOptions,
                pivotValues: pivot.pivotValues
            };
            pivot.trigger(events.enginePopulated, eventArgs, (observedArgs: EnginePopulatedEventArgs) => {
                pivot.dataSourceSettings = observedArgs.dataSourceSettings;
                if (pivot.dataType === 'olap') {
                    pivot.olapEngineModule.pivotValues = observedArgs.pivotValues;
                    pivot.allowServerDataBinding = false;
                    pivot.setProperties({ pivotValues: pivot.olapEngineModule.pivotValues }, true);
                    pivot.allowServerDataBinding = true;
                } else {
                    pivot.engineModule.pivotValues = observedArgs.pivotValues;
                    pivot.allowServerDataBinding = false;
                    pivot.setProperties({ pivotValues: pivot.engineModule.pivotValues }, true);
                    pivot.allowServerDataBinding = true;
                }
                if (pivot.pivotCommon) {
                    pivot.pivotCommon.engineModule = pivot.dataType === 'olap' ? pivot.olapEngineModule : pivot.engineModule;
                    pivot.pivotCommon.dataSourceSettings = pivot.dataSourceSettings as IDataOptions;
                }
                pivot.renderPivotGrid();
            });
        }
    }

    private generateData(): void {
        if (!this.isStaticRefresh) {
            if (this.displayOption.view === 'Chart' || !isNullOrUndefined(this.grid)) {
                this.showWaitingPopup();
                clearTimeout(this.timeOutObj);
                this.timeOutObj = setTimeout(this.refreshData.bind(this), 100);
            } else {
                this.renderEmptyGrid();
                this.showWaitingPopup();
            }
        }
    }

    /** @hidden */

    public refreshData(): void {
        const pivot: PivotView = this as PivotView;
        if (!pivot.isStaticRefresh) {
            if (pivot.dataSourceSettings && (pivot.dataSourceSettings.dataSource || pivot.dataSourceSettings.url)) {
                if (pivot.dataSourceSettings.dataSource instanceof DataManager) {
                    if (pivot.dataType === 'pivot' && pivot.remoteData.length > 0) {
                        if (!this.element.querySelector('.e-spinner-pane')) {
                            this.showWaitingPopup();
                        }
                        this.engineModule.data = pivot.remoteData;
                        this.initEngine();
                    } else if (!isNullOrUndefined(pivot.engineModule.data) && pivot.engineModule.data.length === 0) {
                        clearTimeout(this.timeOutObj);
                        this.timeOutObj = setTimeout(pivot.getData.bind(pivot), 100);
                    } else {
                        pivot.initEngine();
                    }
                } else if ((this.dataSourceSettings.url !== '' && this.dataType === 'olap') ||
                            (pivot.dataSourceSettings.dataSource && (pivot.dataSourceSettings.dataSource as IDataSet[]).length > 0
                            || (this.engineModule.data && this.engineModule.data.length > 0))) {
                    if (pivot.dataType === 'pivot') {
                        this.hideWaitingPopup();
                        pivot.engineModule.data = pivot.dataSourceSettings.dataSource;
                    }
                    pivot.initEngine();
                } else {
                    if (this.dataSourceSettings.mode === 'Server') {
                        this.getEngine('onRefresh');
                    } else {
                        this.notify(events.dataReady, {});
                        this.hideWaitingPopup();
                    }
                }
            } else {
                this.notify(events.dataReady, {});
                this.hideWaitingPopup();
            }
        } else {
            pivot.isStaticRefresh = false;
            pivot.hideWaitingPopup();
        }
    }

    private getValueCellInfo(aggregateObj: AggregateEventArgs): AggregateEventArgs {
        const args: AggregateEventArgs = aggregateObj;
        this.trigger(events.aggregateCellInfo, args);
        return args;
    }

    /**
     *
     * @param {HeadersSortEventArgs} sortingObj - args.
     * @returns {HeadersSortEventArgs}
     * @hidden
     */

    public getHeaderSortInfo(sortingObj: HeadersSortEventArgs): HeadersSortEventArgs {
        const args: HeadersSortEventArgs = sortingObj;
        this.trigger(events.onHeadersSort, args);
        return args;
    }
    /**
     * Triggers the `beforeServiceInvoke` event with the provided service object.
     *
     * @param {BeforeServiceInvokeEventArgs} args - Object containing details about the current service invocation,
     * such as action and data source settings.
     * @returns {BeforeServiceInvokeEventArgs} The processed event arguments after triggering the event.
     * @hidden
     */
    public getBeforeServiceInvoke(args: BeforeServiceInvokeEventArgs): BeforeServiceInvokeEventArgs {
        this.trigger(events.beforeServiceInvoke, args);
        return args;
    }

    /**
     * Triggers the `afterServiceInvoke` event after a service request completes.
     *
     * @param {AfterServiceInvokeEventArgs} response - Arguments from the service invocation, used to extract the action and response details.
     * @returns {AfterServiceInvokeEventArgs} The processed event arguments after triggering the event.
     * @hidden
     */
    public getAfterServiceInvoke(response: AfterServiceInvokeEventArgs): AfterServiceInvokeEventArgs {
        this.trigger(events.afterServiceInvoke, response);
        return response;
    }

    /**
     * De-Register the internal events.
     *
     * @param {Object} args - args.
     * @returns {void}
     * @hidden
     */

    public bindTriggerEvents(args?: object): void {
        this.trigger(getObject('name', args), args);
    }

    private getData(): void {
        if ((this.dataSourceSettings.dataSource as DataManager).defaultQuery) {
            (this.dataSourceSettings.dataSource as DataManager).executeQuery((this.dataSourceSettings.dataSource as DataManager)
                .defaultQuery).then(this.executeQuery.bind(this));
        } else {
            (this.dataSourceSettings.dataSource as DataManager).executeQuery(new Query()).then(this.executeQuery.bind(this));
        }
    }

    private executeQuery(e: ReturnOption): void {
        if (!this.element.querySelector('.e-spinner-pane')) {
            this.showWaitingPopup();
        }
        const pivot: PivotView = this as PivotView;
        this.dataManager = this.dataSourceSettings.dataSource as DataManager;
        pivot.engineModule.data = e.result && (e.result as ReturnOption).result ?
            ((e.result as ReturnOption).result as IDataSet[]) : (e.result as IDataSet[]);
        if (this.isEmptyGrid && !isNullOrUndefined(pivot.engineModule.data) && pivot.engineModule.data.length === 0) {
            this.hideWaitingPopup();
        } else if (!isNullOrUndefined(pivot.engineModule.data) && pivot.engineModule.data.length > 0) {
            this.isEmptyGrid = false;
            pivot.initEngine();
        } else {
            this.isEmptyGrid = true;
            this.hideWaitingPopup();
            this.renderEmptyGrid();
            this.engineModule.fieldList = null;
            this.engineModule.isEmptyData = true;
            this.pivotValues = [];
            this.engineModule.data = [];
            this.notify(events.dataReady, {});
        }
    }

    /** @hidden */

    public applyFormatting(pivotValues: IAxisSet[][], dataSourceSettings?: DataSourceSettingsModel): void {
        if (pivotValues) {
            const colIndex: number[] = [];
            for (let len: number = pivotValues.length, i: number = 0; i < len; i++) {
                if (!isNullOrUndefined(pivotValues[i as number]) && pivotValues[i as number][0] === undefined) {
                    colIndex.push(i);
                }
            }
            const dataSourceSetting: DataSourceSettingsModel = !isNullOrUndefined(dataSourceSettings) ? dataSourceSettings
                : this.dataSourceSettings;
            for (let i: number = 0; i < pivotValues.length; i++) {
                for (let j: number = this.isTabular ? (this.engineModule.rowMaxLevel + 1) : 1; (pivotValues[i as number] &&
                    j < pivotValues[i as number].length); j++) {
                    if ((pivotValues[i as number][j as number] as IAxisSet).axis === 'value' && (pivotValues[i as number][j as number] as IAxisSet).formattedText !== '') {
                        (pivotValues[i as number][j as number] as IAxisSet).style = undefined;
                        (pivotValues[i as number][j as number] as IAxisSet).cssClass = undefined;
                        const format: IConditionalFormatSettings[] = dataSourceSetting.conditionalFormatSettings;
                        for (let k: number = 0; k < format.length; k++) {
                            if ((format[k as number].applyGrandTotals === true || isNullOrUndefined(format[k as number].applyGrandTotals))
                                ? true : !(pivotValues[i as number][j as number] as IAxisSet).isGrandSum) {
                                if (this.checkCondition(
                                    (pivotValues[i as number][j as number] as IAxisSet).value,
                                    format[k as number].conditions, format[k as number].value1, format[k as number].value2)) {
                                    // let ilen: number =
                                    //     (this.dataSourceSettings.valueAxis === 'row' ? i : this.engineModule.headerContent.length - 1);
                                    // let jlen: number = (this.dataSourceSettings.valueAxis === 'row' ? 0 : j);
                                    const cellInstance: IAxisSet = (pivotValues[i as number][j as number] as IAxisSet);
                                    // When the same field is added multiple times to the values axis the
                                    // conditional-format measure is keyed by instance id; match that cell
                                    // instance instead of the shared field name.
                                    const measureMatch: boolean = !format[k as number].measure ||
                                        (format[k as number].measure.indexOf('val_') === 0 ?
                                            (cellInstance.instanceId === format[k as number].measure) :
                                            (cellInstance.actualText === format[k as number].measure));
                                    if (measureMatch &&
                                        (format[k as number].measure === undefined || format[k as number].measure !== '') && (format[k as number].label === undefined ||
                                            format[k as number].label !== '') && ((!format[k as number].label ||
                                                (((pivotValues[i as number][0] as IAxisSet).valueSort.levelName as string)
                                                    .indexOf(format[k as number].label)) > -1) ||
                                                    (((pivotValues[i as number][j as number] as IAxisSet).rowHeaders as string)
                                                        .indexOf(format[k as number].label) > -1) ||
                                                        (((pivotValues[i as number][j as number] as IAxisSet).columnHeaders as string)
                                                            .indexOf(format[k as number].label) > -1))) {
                                        if (!isNullOrUndefined(this.conditionalFormattingModule) && format[k as number].style &&
                                            format[k as number].style.backgroundColor) {
                                            format[k as number].style.backgroundColor = format[k as number].style.backgroundColor.charAt(0) === '#' &&
                                                this.conditionalFormattingModule.isHex(format[k as number].style.backgroundColor.substr(1))
                                                ? format[k as number].style.backgroundColor :
                                                this.conditionalFormattingModule.colourNameToHex(format[k as number].style.backgroundColor);
                                        }
                                        if (!isNullOrUndefined(this.conditionalFormattingModule) && format[k as number].style &&
                                            format[k as number].style.color) {
                                            format[k as number].style.color = format[k as number].style.color.charAt(0) === '#' &&
                                                this.conditionalFormattingModule.isHex(format[k as number].style.color.substr(1)) ?
                                                format[k as number].style.color :
                                                this.conditionalFormattingModule.colourNameToHex(format[k as number].style.color);
                                        }
                                        (pivotValues[i as number][j as number] as IAxisSet).style = format[k as number].style;
                                        (pivotValues[i as number][j as number] as IAxisSet).cssClass = 'format' + this.element.id + k;
                                    }
                                }
                            }
                        }
                    }
                }
            }

            const format: IConditionalFormatSettings[] = dataSourceSetting.conditionalFormatSettings;
            for (let k: number = 0; k < format.length; k++) {
                const sheet: StyleSheet = this.createStyleSheet(k);
                if (!sheet) {
                    continue;
                }
                const str: string = 'color: ' + format[k as number].style.color + '!important;background-color: ' + format[k as number].style.backgroundColor +
                    '!important;font-size: ' + format[k as number].style.fontSize + '!important;font-family: ' + format[k as number].style.fontFamily +
                    ' !important;';
                const formatClass: string = '.format' + this.element.id + k;
                (sheet as CSSStyleSheet).insertRule(formatClass + ', ' + formatClass + ' .e-cellvalue' + '{' + str + '}', 0);
            }
        }
    }

    private createStyleSheet(key: number): StyleSheet {
        if (typeof CSSStyleSheet === 'undefined' || !('adoptedStyleSheets' in Document.prototype)) {
            return null;
        }
        const doc: DocumentWithAdoptedSheets = document as DocumentWithAdoptedSheets;
        let sheet: CSSStyleSheet = this.formatStyleSheets.get(key);
        if (!sheet) {
            sheet = new CSSStyleSheet();
            this.formatStyleSheets.set(key, sheet);
            doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
        } else {
            while (sheet.cssRules.length > 0) {
                sheet.deleteRule(0);
            }
        }
        return sheet;
    }

    private applyHyperlinkSettings(): void {
        if (this.pivotValues) {
            const pivotValues: IAxisSet[][] = this.pivotValues;
            const colIndex: number[] = [];
            for (let len: number = pivotValues.length, i: number = 0; i < len; i++) {
                if (!isNullOrUndefined(pivotValues[i as number]) && isNullOrUndefined(pivotValues[i as number][0])) {
                    colIndex.push(i);
                }
            }
            const hyperlinkDelimiter: string = this.dataSourceSettings.valueSortSettings.headerDelimiter;
            if (this.hyperlinkSettings.conditionalSettings.length > 0) {
                for (let i: number = 0; i < pivotValues.length; i++) {
                    for (let j: number = this.isTabular ? (this.engineModule.rowMaxLevel + 1) : 1; (pivotValues[i as number] &&
                        j < pivotValues[i as number].length); j++) {
                        if ((pivotValues[i as number][j as number] as IAxisSet).axis === 'value') {
                            (pivotValues[i as number][j as number] as IAxisSet).enableHyperlink = false;
                            const collection: ConditionalSettingsModel[] = this.hyperlinkSettings.conditionalSettings;
                            for (let k: number = 0; k < collection.length; k++) {
                                if (this.checkCondition(
                                    (pivotValues[i as number][j as number] as IAxisSet).value,
                                    collection[k as number].conditions, collection[k as number].value1, collection[k as number].value2)) {
                                    const ilen: number = (this.dataSourceSettings.valueAxis === 'row' ?
                                        i : (this.dataType === 'pivot' ?
                                            this.engineModule.headerContent.length - 1 : this.olapEngineModule.headerContent.length - 1));
                                    const jlen: number = (this.dataSourceSettings.valueAxis === 'row' ? 0 : j);
                                    const measure: string = collection[k as number].measure;
                                    const measureValue: IAxisSet = pivotValues[ilen as number][jlen as number] as IAxisSet;
                                    const isMeasureMatch: boolean = !measure || this.dataSourceSettings.values.length === 1 ||
                                        !!(measureValue.valueSort && measureValue.actualText === measure);
                                    if (isMeasureMatch) {
                                        const label: string = collection[k as number].label;
                                        const labelValues: IAxisSet[] = label ?
                                            pivotValues[colIndex[label.split(hyperlinkDelimiter).length - 1]] : undefined;
                                        const labelValue: IAxisSet = labelValues && labelValues[j as number] as IAxisSet;
                                        const isLabelMatch: boolean = !label || !!(
                                            (labelValue && labelValue.valueSort && labelValue.valueSort[label as string]) ||
                                            ((pivotValues[i as number][0] as IAxisSet).valueSort.levelName as string).indexOf(label) > -1);
                                        if (isLabelMatch) {
                                            (pivotValues[i as number][j as number] as IAxisSet).enableHyperlink = true;
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            if (!isNullOrUndefined(this.hyperlinkSettings.headerText) && this.hyperlinkSettings.headerText !== '') {
                const headerDelimiter: string = this.dataSourceSettings.valueSortSettings.headerDelimiter ? this.dataSourceSettings.valueSortSettings.headerDelimiter : '##';
                for (let i: number = 0; i < pivotValues.length; i++) {
                    for (let j: number = this.isTabular ? (this.engineModule.rowMaxLevel + 1) : 1; (pivotValues[i as number] &&
                        j < pivotValues[i as number].length); j++) {
                        if ((pivotValues[i as number][j as number] as IAxisSet).axis === 'value') {
                            let label: string = this.hyperlinkSettings.headerText;
                            if (((pivotValues[i as number][0] as IAxisSet).valueSort.levelName as string).indexOf(label) > -1) {
                                (pivotValues[i as number][0] as IAxisSet).enableHyperlink = true;
                                (pivotValues[i as number][j as number] as IAxisSet).enableHyperlink = true;
                            } else {
                                let isApplyHyperLink: boolean = false;
                                for (let k: number = 0; k < colIndex.length; k++) {
                                    label = headerDelimiter + this.hyperlinkSettings.headerText;
                                    if ((headerDelimiter + (pivotValues[colIndex[k as number]][j as number]).valueSort
                                        .levelName as string).indexOf(label) > -1) {
                                        (pivotValues[colIndex[k as number]][j as number] as IAxisSet).enableHyperlink = true;
                                        isApplyHyperLink = true;
                                    }
                                }
                                (pivotValues[i as number][j as number] as IAxisSet).enableHyperlink = isApplyHyperLink;
                            }
                        }
                    }
                }
            } else {
                return;
            }
        }
    }

    private checkCondition(
        cellValue: number | Date, conditions: string,
        conditionalValue1: number | Date | string, conditionalValue2: number | Date | string): boolean {
        // Date-typed Min/Max cells are compared by their instant; operands accept
        // a Date or a parseable date string (PIVOT-MINMAX-009).
        const toCompare: (val: number | Date | string) => number = (val: number | Date | string): number => {
            if (val instanceof Date) {
                return val.valueOf();
            }
            if (typeof val === 'string' && cellValue instanceof Date && (new Date(val)).valueOf() &&
                !isNaN((new Date(val)).valueOf()) && isNaN(Number(val))) {
                return (new Date(val)).valueOf();
            }
            return val as number;
        };
        const operand1: number = toCompare(conditionalValue1) as number;
        const operand2: number = toCompare(conditionalValue2) as number;
        const value: number = (cellValue instanceof Date ? cellValue.valueOf() : cellValue) as number;
        switch (conditions) {
        case 'LessThan':
            return value < operand1;
        case 'LessThanOrEqualTo':
            return value <= operand1;
        case 'GreaterThan':
            return value > operand1;
        case 'GreaterThanOrEqualTo':
            return value >= operand1;
        case 'Equals':
            return value === operand1;
        case 'NotEquals':
            return value !== operand1;
        case 'Between':
            return (operand1 < operand2 && value >= operand1 && value <= operand2) ||
                (operand1 > operand2 && value <= operand1 && value >= operand2);
        case 'NotBetween':
            return !((operand1 < operand2 && value >= operand1 && value <= operand2) ||
                (operand1 > operand2 && value <= operand1 && value >= operand2));
        default:
            return false;
        }
    }

    /** @hidden */

    public updateGroupingReport(newGroupSettings: IGroupSettings[], updateGroupType: GroupType): void {
        this.initializeGroupingClone();
        const dateGroup: RegExp = /_date_group_years|_date_group_quarters|_date_group_quarterYear|_date_group_months|_date_group_days|_date_group_hours|_date_group_minutes|_date_group_seconds/g;
        const data: IDataSet[] | string[][] = this.dataSourceSettings.type === 'CSV' ? PivotUtil.getClonedCSVData(this.clonedDataSet as string[][]) as string[][] : PivotUtil.getClonedData(this.clonedDataSet as IDataSet[]) as IDataSet[];
        const dataSource: IDataOptions = this.dataSourceSettings;
        const clonedReport: IDataOptions = (<{ properties?: IDataOptions }>this.clonedReport).properties ?
            (<{ properties?: IDataOptions }>this.clonedReport).properties : this.clonedReport;
        const axisFields: IFieldOptions[][] = [dataSource.rows, dataSource.columns, dataSource.values, dataSource.filters];
        const fieldSettings: IFilter[][] | ISort[][] | IFormatSettings[][] | IDrillOptions[][] =
            [dataSource.filterSettings, dataSource.sortSettings, dataSource.formatSettings, dataSource.drilledMembers];
        let clonedAxisFields: IFieldOptions[] = clonedReport.rows;
        clonedAxisFields = clonedAxisFields.concat(clonedReport.columns, clonedReport.values, clonedReport.filters);
        if (newGroupSettings.length === 0 || newGroupSettings.length > 0) {
            this.resetGroupingData(data, dataSource, newGroupSettings);
            const isDateGroupUpdated: boolean = updateGroupType === 'Date';
            const fields: string[] = [];
            let newFieldName: string;
            for (let i: number = 0, cnt: number = axisFields.length; i < cnt; i++) {
                for (let j: number = 0, len: number = axisFields[i as number].length; j < len; j++) {
                    let fieldName: string = axisFields[i as number][j as number].name;
                    if (fields.indexOf(fieldName) === -1) {
                        fields.push(fieldName);
                    }
                    const index: number = fields.indexOf(fieldName);
                    if ((!isNullOrUndefined(fieldName.match(dateGroup)) &&
                        isDateGroupUpdated) || (fieldName.indexOf('_custom_group') !== -1 &&
                            !PivotUtil.getFieldByName(fieldName.replace('_custom_group', ''), dataSource.groupSettings))) {
                        axisFields[i as number].splice(j, 1);
                        fields.splice(index, 1);
                        j--;
                        len--;
                        fieldName = fieldName.split('_')[0];
                        let isSameField: boolean = false;
                        for (let i: number = 0; i < axisFields.length; i++) {
                            isSameField = axisFields[i as number].filter((x: IFieldOptions) => x && x.name === fieldName).length > 0 ?
                                true : false;
                            if (isSameField) {
                                break;
                            }
                        }
                        if (!isSameField) {
                            newFieldName = fieldName.split('_')[0];
                            const fieldObj: IFieldOptions = PivotUtil.getFieldByName(newFieldName, clonedAxisFields) as IFieldOptions;
                            clonedAxisFields = clonedAxisFields.filter((x: IFieldOptions) => x && x.name !== newFieldName);
                            fields.push(newFieldName);
                            if (fieldObj) {
                                if (!isSameField) {
                                    axisFields[i as number].splice(++j, 0, fieldObj);
                                } else {
                                    axisFields[i as number].splice(j, 1, fieldObj);
                                }
                            } else {
                                let isBoundByDefault: boolean = false;
                                axisFields[i as number].filter((x: IFieldOptions) => {
                                    if (x && x.name === newFieldName) {
                                        isBoundByDefault = true;
                                    }
                                });
                                if (!isSameField && !isBoundByDefault) {
                                    axisFields[i as number].push({ name: newFieldName });
                                }
                            }
                        }
                    } else {
                        const fieldObj: IFieldOptions = PivotUtil.getFieldByName(fieldName, clonedAxisFields) as IFieldOptions;
                        if (fieldObj) {
                            axisFields[i as number].splice(j, 1, fieldObj);
                        } else if (newFieldName === fieldName) {
                            axisFields[i as number].splice(j, 1);
                        } else if (axisFields[i as number][j as number] && axisFields[i as number][j as number]['caption'] &&
                                   axisFields[i as number][j as number]['caption'].indexOf(fieldName) !== -1) {
                            axisFields[i as number][j as number]['caption'] = undefined;
                        }
                    }
                }
            }
            for (const fieldName of fields) {
                const filterObj: IFilter = PivotUtil.getFilterItemByName(fieldName, clonedReport.filterSettings);
                const sortObj: ISort = PivotUtil.getFieldByName(fieldName, clonedReport.sortSettings) as ISort;
                const formatObj: IFormatSettings = PivotUtil.getFieldByName(fieldName, clonedReport.formatSettings) as IFormatSettings;
                const drillObj: IDrillOptions = PivotUtil.getFieldByName(fieldName, clonedReport.drilledMembers) as IDrillOptions;
                const settingsObj: IFilter[] | ISort[] | IFormatSettings[] | IDrillOptions[] = [filterObj, sortObj, formatObj, drillObj];
                for (let i: number = 0, cnt: number = fieldSettings.length; i < cnt; i++) {
                    let isExists: boolean = false;
                    for (let j: number = 0, len: number = fieldSettings[i as number].length; j < len; j++) {
                        const name: string = fieldSettings[i as number][j as number].name;
                        if ((!isNullOrUndefined(name.match(dateGroup)) && isDateGroupUpdated) || (name.indexOf('_custom_group') !== -1 &&
                            !PivotUtil.getFieldByName(name.replace('_custom_group', ''), dataSource.groupSettings))) {
                            (fieldSettings[i as number] as IFilter[]).splice(j, 1);
                            j--;
                            len--;
                        } else if (fieldName === fieldSettings[i as number][j as number].name) {
                            isExists = true;
                            if (settingsObj[i as number]) {
                                (fieldSettings[i as number] as IFilter[]).splice(j, 1, settingsObj[i as number] as IFilter);
                            } else {
                                (fieldSettings[i as number] as IFilter[]).splice(j, 1);
                                j--;
                                len--;
                            }
                            break;
                        }
                    }
                    if (!isExists && i === 0 && filterObj) {
                        (fieldSettings[i as number] as IFilter[]).push(filterObj);
                    }
                    if (!isExists && i === 1 && sortObj) {
                        (fieldSettings[i as number] as ISort[]).push(sortObj);
                    }
                    if (!isExists && i === 2 && formatObj) {
                        (fieldSettings[i as number] as IFormatSettings[]).push(formatObj);
                    }
                    if (!isExists && i === 3 && drillObj) {
                        (fieldSettings[i as number] as IDrillOptions[]).push(drillObj);
                    }
                }
            }
        }
    }

    private resetGroupingData(data: IDataSet[] | string[][], dataSource: IDataOptions, newGroupSettings: IGroupSettings[]): void {
        this.engineModule.groupingFields = {};
        this.setProperties({ dataSourceSettings: { dataSource: data, groupSettings: newGroupSettings.length > 0
            ? dataSource.groupSettings : [] } }, true);
    }

    private initializeGroupingClone(): void {
        if (!this.clonedDataSet && !this.clonedReport) {
            const dataSet: IDataSet[] | string[][] = this.engineModule.data as IDataSet[] | string[][];
            this.clonedDataSet = this.dataSourceSettings.type === 'CSV' ? PivotUtil.getClonedCSVData(dataSet as string[][]) as string[][] : PivotUtil.getClonedData(dataSet as IDataSet[]) as IDataSet[];
            const dataSourceSettings: IDataOptions = JSON.parse(this.getPersistData()).dataSourceSettings as IDataOptions;
            dataSourceSettings.dataSource = [];
            this.clonedReport = this.clonedReport ? this.clonedReport : dataSourceSettings;
        }
        if (this.dataSourceSettings.mode === 'Server' && !isNullOrUndefined(this.groupingModule)) {
            this.groupingModule.isUpdate = true;
        }
    }

    private removeButtonFocus(): void {
        if (document.querySelectorAll('.e-btn-focused')) {
            removeClass(document.querySelectorAll('.e-btn-focused'), 'e-btn-focused');
        }
    }

    private wireEvents(): void {
        const enableOptimizedRendering: boolean = this.virtualScrollSettings && this.virtualScrollSettings.allowSinglePage && this.dataType === 'pivot';
        if (this.displayOption.view !== 'Chart') {
            EventHandler.add(this.element, this.isAdaptive ? 'touchend' : 'click', this.mouseClickHandler, this);
            EventHandler.add(this.element, 'mousedown', this.mouseDownHandler, this);
            EventHandler.add(this.element.querySelector('.' + cls.GRID_HEADER), 'mousemove', this.mouseMoveHandler, this);
            EventHandler.add(this.element, 'mouseup', this.mouseUpHandler, this);
            EventHandler.add(this.element, this.isAdaptive ? 'touchend' : 'contextmenu', this.mouseRclickHandler, this);
            if (this.virtualscrollModule && this.enableVirtualization && !enableOptimizedRendering) {
                EventHandler.add(this.element.querySelector('.' + cls.GRID_CONTENT).querySelector('.' + cls.CONTENT_CLASS), 'scroll', this.headerScrollUpdate, this);
            }
        }
        EventHandler.add(document, this.isAdaptive ? 'touchend' : 'click', this.removeButtonFocus, this);
        if (!this.onWindowResizeHandler) {
            this.onWindowResizeHandler = this.onWindowResize.bind(this);
        }
        window.addEventListener('resize', this.onWindowResizeHandler, true);
    }
    private headerScrollUpdate(): void {
        if (this.element.querySelector('.' + cls.MOVABLEHEADER_DIV).scrollLeft !== this.element.querySelector('.' + cls.GRID_CONTENT).querySelector('.' + cls.CONTENT_CLASS).scrollLeft) {
            this.virtualscrollModule.direction = 'horizondal';
        }
        this.element.querySelector('.' + cls.MOVABLEHEADER_DIV).scrollLeft = this.element.querySelector('.' + cls.GRID_CONTENT).querySelector('.' + cls.CONTENT_CLASS).scrollLeft;
    }
    private unwireEvents(): void {
        if (this.displayOption.view !== 'Chart') {
            EventHandler.remove(this.element, this.isAdaptive ? 'touchend' : 'click', this.mouseClickHandler);
            EventHandler.remove(this.element, 'mousedown', this.mouseDownHandler);
            if (this.element.querySelector('.' + cls.GRID_HEADER)) {
                EventHandler.remove(this.element.querySelector('.' + cls.GRID_HEADER), 'mousemove', this.mouseMoveHandler);
            }
            EventHandler.remove(this.element, 'mouseup', this.mouseUpHandler);
            EventHandler.remove(this.element, this.isAdaptive ? 'touchend' : 'contextmenu', this.mouseRclickHandler);
            if (this.virtualscrollModule && this.enableVirtualization && this.element.querySelector('.' + cls.GRID_CONTENT)) {
                EventHandler.remove(
                    this.element.querySelector('.' + cls.GRID_CONTENT).querySelector('.' + cls.CONTENT_CLASS),
                    'scroll', this.headerScrollUpdate
                );
            }
        }
        EventHandler.remove(document, this.isAdaptive ? 'touchend' : 'click', this.removeButtonFocus);
        if (this.onWindowResizeHandler) {
            window.removeEventListener('resize', this.onWindowResizeHandler, true);
            this.onWindowResizeHandler = null;
        }
    }

    /** @hidden */

    public actionBeginMethod(): boolean {
        if (this.actionObj.actionName !== events.windowResize) {
            if (this.renderModule) {
                this.renderModule.selectedCells = [];
            }
            this.isWindowResized = false;
        }
        const eventArgs: PivotActionBeginEventArgs = {
            dataSourceSettings: PivotUtil.getClonedDataSourceSettings(this.dataSourceSettings),
            actionName: this.actionObj.actionName,
            fieldInfo: this.actionObj.fieldInfo,
            cancel: false
        };
        this.trigger(events.actionBegin, eventArgs);
        return eventArgs.cancel;
    }

    /** @hidden */

    public actionCompleteMethod(): void {
        const eventArgs: PivotActionCompleteEventArgs = {
            dataSourceSettings: PivotUtil.getClonedDataSourceSettings(this.dataSourceSettings),
            actionName: this.actionObj.actionName,
            fieldInfo: this.actionObj.fieldInfo,
            actionInfo: this.actionObj.actionInfo
        };
        this.trigger(events.actionComplete, eventArgs);
        this.actionObj.actionName = '';
        this.actionObj.actionInfo = undefined;
        this.actionObj.fieldInfo = undefined;
    }

    /**
     * Raises actionFailure for value fields whose (previous)/(next) base item cannot be applied.
     *
     * @param {string[]} fields - Names of the misconfigured value fields.
     * @returns {void}
     * @hidden
     */
    public reportAdjacentDifferenceErrors(fields: string[]): void {
        for (const field of fields) {
            this.actionObj.actionName = events.adjacentDifferenceError;
            this.actionFailureMethod(new Error('The (previous)/(next) base item of value field "' + field +
                '" needs a Difference From type and a base field on the row or column axis.'));
        }
    }

    /** @hidden */

    public actionFailureMethod(error: Error): void {
        const eventArgs: PivotActionFailureEventArgs = {
            actionName: this.actionObj.actionName,
            errorInfo: error
        };
        this.trigger(events.actionFailure, eventArgs);
    }

    /** @hidden */

    public getActionCompleteName(): string {
        switch (this.actionObj.actionName) {
        case events.layoutChange:
            return events.layoutChanged;
        case events.openConditionalFormatting:
            return events.conditionallyFormatted;
        case events.conditionalFormattingMenu:
            return events.conditionallyFormatted;
        case events.openNumberFormatting:
            return events.numberFormatted;
        case events.numberFormattingMenu:
            return events.numberFormatted;
        case events.tableView:
            return events.tableViewed;
        case events.chartView:
            return events.chartViewed;
        case events.hideSubTotals:
            return events.subTotalsHidden;
        case events.subTotalsRow:
            return events.subTotalsRowShown;
        case events.subTotalsColumn:
            return events.subTotalsColumnShown;
        case events.showSubTotals:
            return events.subTotalsShown;
        case events.hideGrandTotals:
            return events.grandTotalsHidden;
        case events.grandTotalsRow:
            return events.grandTotalsRowShown;
        case events.grandTotalsColumn:
            return events.grandTotalsColumnShown;
        case events.showGrandTotals:
            return events.grandTotalsShown;
        case events.subTotalsPosition:
            return events.subTotalsPositionChanged;
        case events.grandTotalsPosition:
            return events.grandTotalsPositionChanged;
        case events.sortValue:
            return events.valueSorted;
        case events.openCalculatedField:
            return events.calculatedFieldApplied;
        case events.editCalculatedField:
            return events.calculatedFieldEdited;
        case events.sortField:
            return events.fieldSorted;
        case events.filterField:
            return events.fieldFiltered;
        case events.removeField:
            return events.fieldRemoved;
        case events.aggregateField:
            return events.fieldAggregated;
        case events.editRecord:
            return events.recordEdited;
        case events.reportChange:
            return events.reportChanged;
        case events.saveEditedRecords:
            return events.editedRecordsSaved;
        case events.addNewRecord:
            return events.newRecordAdded;
        case events.removeRecord:
            return events.recordRemoved;
        case events.pngExport:
            return events.pngExported;
        case events.jpegExport:
            return events.jpegExported;
        case events.svgExport:
            return events.svgExported;
        case events.pdfExport:
            return events.pdfExported;
        case events.csvExport:
            return events.csvExported;
        case events.excelExport:
            return events.excelExported;
        case events.windowResize:
            return events.windowResized;
        case events.saveCurrentReport:
            return events.reportSaved;
        case events.addNewReport:
            return events.newReportAdded;
        case events.saveAsCurrentReport:
            return events.reportReSaved;
        case events.renameCurrentReport:
            return events.reportRenamed;
        case events.horizontalScroll:
            return events.horizontalScrolled;
        case events.verticalScroll:
            return events.verticalScrolled;
        case events.rowPageNavigation:
            return events.rowPageNavigated;
        case events.columnPageNavigation:
            return events.columnPageNavigated;
        default:
            return this.actionObj.actionName;
        }
    }

    /** @hidden */

    public getStackedColumns(gridcolumns: ColumnModel[], stackedColumns: ColumnModel[]): ColumnModel[] {
        for (const column of gridcolumns) {
            stackedColumns.push(column);
            if (column.columns && column.columns.length > 0) {
                this.getStackedColumns(column.columns as ColumnModel[], stackedColumns);
            }
        }
        return stackedColumns;
    }

    /**
     * To destroy the PivotView elements.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.clearFullScreen();
        this.fullScreenExitScroll = null;
        this.fullScreenPendingScroll = null;
        if (this.flatLayoutModule) { this.flatLayoutModule.destroy(); }
        if (this.timeOutObj) {
            clearTimeout(this.timeOutObj);
            this.timeOutObj = undefined;
        }
        this.removeInternalEvents();
        if (this.formatStyleSheets.size > 0) {
            const doc: DocumentWithAdoptedSheets = document as DocumentWithAdoptedSheets;
            if (doc.adoptedStyleSheets) {
                const owned: CSSStyleSheet[] = Array.from(this.formatStyleSheets.values());
                doc.adoptedStyleSheets = doc.adoptedStyleSheets
                    .filter((s: CSSStyleSheet) => owned.indexOf(s) === -1);
            }
        }
        this.formatStyleSheets.clear();
        if (this.engineModule) {
            this.engineModule.fieldList = {};
            this.engineModule.rMembers = null;
            this.engineModule.cMembers = null;
            this.engineModule.data = [];
            this.engineModule.actualData = [];
            this.engineModule.pivotValues = [];
            this.engineModule.aggregatedValueMatrix = [];
            this.engineModule.headerContent = null;
            this.engineModule.valueContent = [];
            this.engineModule.formatFields = {};
            this.engineModule.calculatedFields = {};
            this.engineModule.calculatedFormulas = {};
            this.engineModule.groupingFields = {};
            this.engineModule.saveDataHeaders = {};
            this.engineModule.groupRawIndex = {};
            this.engineModule.fieldKeys = {};
            this.engineModule = {} as PivotEngine;
        }
        if (this.olapEngineModule) {
            this.olapEngineModule.fieldList = {};
            this.olapEngineModule = {} as OlapEngine;
        }
        this.destroySubcomponents();
        this.unwireEvents();
        super.destroy();
        this.releaseModuleReferences();
        if (this.clonedDataSet) {
            if (this.clonedDataSet.length > 0 && this.dataSourceSettings && this.dataSourceSettings.dataSource) {
                this.dataSourceSettings.dataSource = this.clonedDataSet;
            }
            this.clonedDataSet = null;
        }
        if (this.clonedReport) {
            this.clonedReport = null;
        }
        if (this.pagerModule) {
            this.pagerModule = null;
        }
        if (this.chartExportModule) {
            this.chartExportModule = null;
        }
        if (this.exportSpecifiedPages) {
            this.exportSpecifiedPages = undefined;
        }
        this.element.innerHTML = '';
        removeClass([this.element], cls.ROOT);
        removeClass([this.element], cls.RTL);
        removeClass([this.element], cls.DEVICE);
        this.globalize = null;
        this.localeObj = null;
        this.currentView = null;
        this.fieldListSpinnerElement = null;
        this.lastSortInfo = null;
        this.lastFilterInfo = null;
        this.lastAggregationInfo = null;
        this.lastCalcFieldInfo = null;
        this.lastCellClicked = null;
        this.focusedCellInfo = null;
        this.lastColumn = null;
        this.pivotCommon = null;
        this.virtualDiv = null;
        this.virtualHeaderDiv = null;
        this.virtualScrollDiv = null;
        this.virtualTableDiv = null;
        this.lastSelectedElement = null;
        this.isModalDialog = false;
    }

    private destroySubcomponents(): void {
        if (this.showGroupingBar && this.groupingBarModule) {
            this.groupingBarModule.destroy();
        }
        if (this.allowGrouping && this.groupingModule) {
            this.groupingModule.destroy();
        }
        if (this.showToolbar && this.toolbarModule) {
            this.toolbarModule.destroy();
        }
        if (this.enablePaging && this.pagerModule) {
            this.pagerModule.destroy();
        }
        if (this.enableVirtualization && this.virtualscrollModule) {
            this.virtualscrollModule.destroy();
        }
        if (this.allowConditionalFormatting && this.conditionalFormattingModule) {
            this.conditionalFormattingModule.destroy();
        }
        if (this.allowNumberFormatting && this.numberFormattingModule) {
            this.numberFormattingModule.destroy();
        }
        if (this.contextMenuModule) {
            this.contextMenuModule.destroy();
        }
        if (this.keyboardModule) {
            this.keyboardModule.destroy();
        }
        if (this.tooltip && !this.tooltip.isDestroyed) {
            this.tooltip.destroy();
        }
        if (this.calculatedFieldModule) {
            this.calculatedFieldModule.destroy();
        }
        if (this.chart && !this.chart.isDestroyed) {
            this.chart.destroy();
            if (this.chart.isDestroyed && select('#' + this.element.id + '_chart', this.element)) {
                remove(select('#' + this.element.id + '_chart', this.element));
            }
        }
        if (this.grid && !this.grid.isDestroyed) {
            this.grid.destroy();
            if (this.grid.isDestroyed && select('#' + this.element.id + '_grid', this.element)) {
                remove(select('#' + this.element.id + '_grid', this.element));
            }
        }
        if (this.commonModule) {
            this.commonModule.destroy();
        }
        if (this.pivotChartModule) {
            this.pivotChartModule.destroy();
        }
        if (this.pivotButtonModule && !this.pivotButtonModule.isDestroyed) {
            this.pivotButtonModule.destroy();
        }
        if (this.pivotFieldListModule && !this.pivotFieldListModule.isDestroyed) {
            this.pivotFieldListModule.destroy();
            if (this.pivotFieldListModule.isDestroyed && select('#' + this.element.id + '_PivotFieldList', this.element) !== null) {
                remove(select('#' + this.element.id + '_PivotFieldList', this.element));
            }
            this.pivotFieldListModule.element.remove();
            this.pivotFieldListModule.element = null;
        }
        if (this.fieldListModule) {
            this.fieldListModule.element = null;
        }
        if ((this.allowDrillThrough || (this.editSettings && this.editSettings.allowEditing)) && this.drillThroughModule) {
            this.drillThroughModule.destroy();
        }
        if (this.chartExportModule) {
            this.chartExportModule.destroy();
        }
    }

    private releaseModuleReferences(): void {
        if (this.groupingBarModule) {
            this.groupingBarModule = null;
        }
        if (this.groupingModule) {
            this.groupingModule = null;
        }
        if (this.pivotFieldListModule) {
            this.pivotFieldListModule = null;
        }
        if (this.calculatedFieldModule) {
            this.calculatedFieldModule = null;
        }
        if (this.conditionalFormattingModule) {
            this.conditionalFormattingModule = null;
        }
        if (this.numberFormattingModule) {
            this.numberFormattingModule = null;
        }
        if (this.toolbarModule) {
            this.toolbarModule = null;
        }
        if (this.pagerModule) {
            this.pagerModule = null;
        }
        if (this.virtualscrollModule) {
            this.virtualscrollModule = null;
        }
        if (this.contextMenuModule) {
            this.contextMenuModule = null;
        }
        if (this.keyboardModule) {
            this.keyboardModule = null;
        }
        if (this.tooltip) {
            this.tooltip = null;
        }
        if (this.chart) {
            this.chart = null;
        }
        if (this.grid) {
            this.grid = null;
        }
        if (this.commonModule) {
            this.commonModule = null;
        }
        if (this.pivotChartModule) {
            this.pivotChartModule = null;
        }
        if (this.pivotButtonModule) {
            this.pivotButtonModule = null;
        }
        if (this.renderModule) {
            this.renderModule = null;
        }
        if (this.axisFieldModule) {
            this.axisFieldModule = null;
        }
        if (this.pdfExportModule) {
            this.pdfExportModule = null;
        }
        if (this.htmlExportModule) {
            this.htmlExportModule = null;
        }
        if (this.excelExportModule) {
            this.excelExportModule = null;
        }
        if (this.drillThroughModule) {
            this.drillThroughModule = null;
        }
    }

    /**
     * Opens the `Number Formatting` dialog to configure numeric formats such as decimals, currency, and percentage for value fields.
     * This method presents the built-in UI for applying display formats to measures. The selected formats are written to {@link DataSourceSettings} and applied to the Pivot Table after the dialog is confirmed.
     * > Note: This method requires the `Number Formatting` feature to be available at runtime. Ensure that the `NumberFormatting` module is injected into PivotView (for example, PivotView.Inject(NumberFormatting)) and that the `allowNumberFormatting` property is enabled in your configuration. If the module is not available, this method will have no effect.
     *
     * @returns {void}
     *
     * @example
     * const pivot = new PivotView({
     *   allowNumberFormatting: true,
     * });
     * pivot.appendTo('#PivotView');
     *
     * pivot.showNumberFormattingDialog();
     *
     * @see {@link DataSourceSettings}
     * @see {@link allowNumberFormatting}
     */
    public showNumberFormattingDialog(): void {
        if (this.allowNumberFormatting) {
            this.numberFormattingModule.showNumberFormattingDialog();
        }
    }

    /** @hidden */

    public getValuesHeader(pivotCell: IAxisSet, type: string): string {
        const values: FieldOptionsModel[] = this.dataSourceSettings.values;
        if (type === 'value' && !isNullOrUndefined(pivotCell.valueSort) && (this.localeObj.getConstant('grandTotal') + this.dataSourceSettings.valueSortSettings.headerDelimiter + pivotCell.formattedText)
            === pivotCell.valueSort.levelName && ((pivotCell.axis === 'column' && this.dataSourceSettings.columns.length === 0 && this.dataSourceSettings.valueAxis === 'column') || (pivotCell.axis === 'row' &&
                this.dataSourceSettings.rows.length === 0 && this.dataSourceSettings.valueAxis === 'row'))) {
            return this.localeObj.getConstant('total') + ' ' + this.localeObj.getConstant(this.engineModule.fieldList[pivotCell.actualText].aggregateType) + ' ' +
                this.localeObj.getConstant('of') + ' ' + pivotCell.formattedText;
        } else if (type === 'grandTotal' && values.length === 1 && this.dataSourceSettings.valueAxis === 'row' && pivotCell.formattedText === this.localeObj.getConstant('grandTotal')) {
            return this.localeObj.getConstant('total') + ' ' + this.localeObj.getConstant(values[values.length - 1].type) + ' ' +
                this.localeObj.getConstant('of') + ' ' + (!isNullOrUndefined(values[values.length - 1].caption) ? values[values.length - 1].caption
                : values[values.length - 1].name);
        }
        return pivotCell.formattedText;
    }

    private setColumnWidth(column: ColumnModel, width: number): void {
        if (!column.autoFit) {
            if (column.width !== 'auto') {
                column.width = (this.renderModule.lastColumn && column.field === this.renderModule.lastColumn.field) ?
                    (width - 3) : width;
            } else {
                column.minWidth = width;
            }
        }
    }

    private updateClonedReport(): void {
        if (this.dataSourceSettings.groupSettings && this.dataSourceSettings.groupSettings.length > 0) {
            if (this.dataSourceSettings.mode === 'Server' && !isNullOrUndefined(this.groupingModule)) {
                this.groupingModule.isUpdate = true;
            }
            const dataSet: IDataSet[] | string[][] = this.engineModule.data as IDataSet[] | string[][];
            this.clonedDataSet = (this.clonedDataSet
                ? this.clonedDataSet
                : this.dataSourceSettings.type === 'CSV'
                    ? PivotUtil.getClonedCSVData(dataSet as string[][]) as string[][]
                    : PivotUtil.getClonedData(dataSet as IDataSet[])) as IDataSet[];
            const dataSourceSettings: IDataOptions = JSON.parse(this.getPersistData()).dataSourceSettings as IDataOptions;
            dataSourceSettings.dataSource = [];
            this.clonedReport = this.clonedReport ? this.clonedReport : dataSourceSettings;
        }
    }

    /**
     * Returns an array of WebMCP tools available for this component.
     * Each tool includes its name, description, input schema, and output schema.
     *
     * @returns {WebMcpTool[]} An array of WebMCP tool definitions.
     */
    public getWebMcpTools(): WebMcpTool[] {
        const tools: WebMcpTool[] = [];
        this.notify('getWebMcpTools', { tools: tools });
        return tools;
    }
}
