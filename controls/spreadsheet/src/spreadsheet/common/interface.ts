import { CellModel, BeforeSortEventArgs, SheetModel, ImageModel, ChartType, ConditionalFormatModel, AutoFillDirection, AutoFillType, ChartModel, MarkerSettingsModel, DataLabelSettingsModel, LegendSettingsModel, AxisModel, ColumnModel, ExtendedThreadedCommentModel, NumberFormatType, BorderType, MergeType, SortOptions, FilterOptions } from './../../workbook/index';
import { ValidationType, ValidationOperator, MergeArgs, InsertDeleteEventArgs, HyperlinkModel } from './../../workbook/index';
import { Spreadsheet, RefreshType, AssistAction, AIAssist } from '../index';
import { MenuEventArgs } from '@syncfusion/ej2-navigations';
import { BaseEventArgs, KeyboardEventArgs } from '@syncfusion/ej2-base';
import { ValidationModel, CellInfoEventArgs, CFColor, ChartTheme, CellStyleModel, WorkbookOpen, NoteModel, RichTextModel } from './../../workbook/index';
import { SortCollectionModel, WorkbookParseOptions, RowModel, ThreadedCommentModel, ExtendedNoteModel } from './../../workbook/index';
import { PredicateModel } from '@syncfusion/ej2-grids';


/**
 * Interface for renderer module
 *
 * @hidden
 */
export interface IRenderer {
    colGroupWidth: number;
    colHeaderHeight: number;
    contentPanel: HTMLElement;
    renderPanel(): void;
    getRowHeaderPanel(): Element;
    getColHeaderPanel(): Element;
    getContentPanel(): HTMLElement;
    getSelectAllContent(): HTMLElement;
    getScrollElement(): HTMLElement;
    getSelectAllTable(): HTMLTableElement;
    getContentTable(): HTMLTableElement;
    getColHeaderTable(): HTMLTableElement;
    getRowHeaderTable(): HTMLTableElement;
    renderTable(args: SheetRenderArgs): void;
    refreshRowContent(args: SheetRenderArgs): void;
    refreshColumnContent(args: SheetRenderArgs): void;
    updateRowContent(args: SheetRenderArgs): void;
    updateColContent(args: SheetRenderArgs): void;
    updateCol(sheet: SheetModel, idx: number, appendTo?: Node): Element;
    showHideHeaders(): void;
    getRowHeaderWidth(sheet: SheetModel, skipFreezeCheck?: boolean, addScaling?: boolean): number;
    getColHeaderHeight(sheet: SheetModel, skipHeader?: boolean): number;
    setPanelWidth(sheet: SheetModel, rowHdr: HTMLElement, isRtlChange?: boolean): void;
    getScrollSize(addOffset?: boolean): number;
    rowHeightChanged(args: { rowIdx: number, isHideShow?: boolean }): void;
    colWidthChanged(args: { colIdx: number, isHideShow?: boolean }): void;
    toggleGridlines(): void;
    destroy(): void;
}

/** @hidden */
export interface SheetRenderArgs {
    cells: Map<string, CellModel>;
    indexes: number[];
    direction?: string;
    skipUpdateOnFirst?: boolean;
    top?: number;
    left?: number;
    initLoad?: boolean;
    prevRowColCnt?: SheetModel;
    isRefreshing?: boolean;
    insertDelete?: boolean;
    isOpen?: boolean;
    openOptions?: JsonData;
}

/** @hidden */
export interface FilterInfoArgs {
    sheetIdx: number;
    hasFilter?: boolean;
    filterRange?: number[];
    col?: number[];
    criteria?: string[];
    allowHeaderFilter?: boolean;
    isFiltered?: boolean;
}

/**
 * CellRender EventArgs
 */
export interface CellRenderEventArgs extends CellInfoEventArgs {
    /** Defines the cell element. */
    element: HTMLElement;
    needHeightCheck?: boolean;
}

export interface StyleType {
    element: Element;
    attrs: { [key: string]: Object };
}

/**
 * @hidden
 */
export interface FormulaBarEdit {
    isEdit: boolean;
}

/**
 * @hidden
 */
export interface IViewport {
    rowCount: number;
    colCount: number;
    topIndex: number;
    bottomIndex: number;
    leftIndex: number;
    rightIndex: number;
    height: number;
    width: number;
    beforeFreezeWidth: number;
    beforeFreezeHeight: number;
    scaleX: number;
    scaleY: number;
    zoomFactor: number;
}

/**
 * @hidden
 */
export interface IOffset {
    idx: number;
    size: number;
}

/**
 * @hidden
 */
export interface IScrollArgs {
    cur: IOffset;
    prev: IOffset;
    increase: boolean;
    preventScroll: boolean;
}

/**
 * @hidden
 */
export interface IRowRenderer {
    render(index?: number, isRowHeader?: boolean, preventHiddenCls?: boolean): Element;
    refresh(index: number, pRow: Element, hRow?: Element, header?: boolean, preventHiddenCls?: boolean): Element;
    getBorderWidth(): number;
}

/**
 * @hidden
 */
export interface ICellRenderer {
    renderColHeader(index: number, row: Element, refChild?: Element): void;
    renderRowHeader(index: number, row: Element, refChild?: Element): void;
    render(args: CellRenderArgs): Element;
    refreshRange(
        range: number[], refreshing?: boolean, checkWrap?: boolean, checkHeight?: boolean, checkCF?: boolean,
        skipFormatCheck?: boolean, checkFormulaAdded?: boolean, isFromAutoFillOption?: boolean,
        isHeightCheckNeeded?: boolean, isSortAction?: boolean, isSelectAll?: boolean, cells?: PreviousCellDetails[],
        mergeBorderRows?: number[]): void;
    refresh(
        rowIdx: number, colIdx: number, lastCell?: boolean, element?: Element, checkCF?: boolean, checkWrap?: boolean,
        skipFormatCheck?: boolean, isRandomFormula?: boolean, fillType?: string, prevCell?: HTMLTableCellElement,
        viewportTopIdx?: number, checkFormulaAdded?: boolean): void;
}

/**
 * @hidden
 */
export interface RefreshArgs {
    rowIndex?: number;
    colIndex?: number;
    direction?: string;
    top?: number;
    left?: number;
    refresh: RefreshType;
    skipUpdateOnFirst?: boolean;
    frozenIndexes?: number[];
    skipTranslate?: boolean;
    insertDelete?: boolean;
}

/**
 * OpenOptions
 */
export interface OpenOptions {
    /** Defines the file. */
    file?: FileList | string | File;
    /** Defines the password. */
    password?: string;
    /** Defines the sheet password. */
    sheetPassword?: string;
    /** Defines the sheetIndex. */
    sheetIndex?: number;
}
/** @hidden */
export interface OpenArgs extends OpenOptions {
    guid?: string;
    orginalFile?: File;
    triggerEvent?: boolean;
    jsonObject?: string;
    isThresholdLimitConfirmed?: boolean;
}

/** @hidden */
export interface JsonData {
    data: string;
    eventArgs: OpenArgs;
    isOpenFromJson: boolean;
    guid?: string;
    context: WorkbookOpen;
}

/**
 * BeforeOpenEventArgs
 */
export interface BeforeOpenEventArgs {
    /** Defines the file. */
    file: FileList | string | File;
    /** Defines the cancel option. */
    cancel?: boolean;
    /** Defines the request data. */
    requestData: object;
    /** Defines the password. */
    password?: string;
    /** Defines the parsing options that control how the Excel file is loaded. */
    parseOptions?: WorkbookParseOptions;
    /**
     * Specifies the type of open request that triggered the `beforeOpen` event.
     * The possible values are:
     * - 'initial' - Default open fetch request.
     * - 'chunk' - A follow-up request to fetch a workbook chunk. Occurs only when chunking
     *   is enabled by the application, and the server returns a chunk plan from the initial request.
     * - 'thresholdLimitConfirmed' - A request sent after the user confirms a threshold warning
     *   (e.g., maximumDataLimit or maximumFileSizeLimit) and chooses to continue.
     */
    requestType?: string;
}

export interface DialogBeforeOpenEventArgs {
    /**
     * Defines whether the current action can be prevented.
     */
    cancel: boolean;
    /**
     * Returns the element of the dialog.
     */
    element: Element;
    /**
     * Returns the target element of the dialog.
     */
    target: HTMLElement | string;
    /**
     * Returns the name of the dialog.
     */
    dialogName: string;
    /**
     * Defines the value that can be displayed in dialog’s content area, you can override it with your own custom message.
     */
    content?: string;
    /**
     * Defines the cell address.
     */
    cellAddress?: string;
}

/**
 * MenuSelectEventArgs
 */
export interface MenuSelectEventArgs extends MenuEventArgs {
    /** Defines the cancel option. */
    cancel: boolean;
}

/**
 * OpenFailureArgs
 */
export interface OpenFailureArgs {
    /** Defines the status. */
    status: string;
    /** Defines the status text. */
    statusText: string;
    /** Defines the stack. */
    stack?: string;
    /** Defines the message. */
    message?: string;
}

/**
 * BeforeSelectEventArgs
 */
export interface BeforeSelectEventArgs extends BaseEventArgs {
    range: string;
    cancel: boolean;
}

/**
 * SelectEventArgs
 */
export interface SelectEventArgs extends BaseEventArgs {
    range: string;
}

/** @hidden */
export interface CellRenderArgs {
    colIdx: number;
    rowIdx?: number;
    cell?: CellModel;
    address?: string;
    lastCell?: boolean;
    row?: HTMLElement;
    hRow?: HTMLElement;
    pRow?: HTMLElement;
    pHRow?: HTMLElement;
    isHeightCheckNeeded?: boolean;
    checkNextBorder?: string;
    first?: string;
    isRefresh?: boolean;
    td?: HTMLTableCellElement;
    manualUpdate?: boolean;
    isRow?: boolean;
    isFreezePane?: boolean;
    insideFreezePane?: boolean;
    isRefreshing?: boolean;
    sheetIndex?: number;
    onActionUpdate?: boolean;
    refChild?: Element;
    formulaRefresh?: boolean;
    checkCF?: boolean;
    skipFormatCheck?: boolean;
    isDependentRefresh?: boolean;
    isMerged?: boolean;
    colSpan?: number;
    rowSpan?: number;
    isRandomFormula?: boolean;
    style?: CellStyleModel;
    validation?: ValidationModel;
    isFromAutoFillOption?: boolean;
    fillType?: string;
    isSortAction?: boolean;
    action?: string;
    isSelectAll?: boolean;
    rowHeight?: number;
    col?: ColumnModel;
    mergeBorderRows?: number[];
    mergeBorderCols?: number[];
    visibleNotes?: ExtendedNoteModel[];
    prevCell?: HTMLTableCellElement;
    viewportTopIdx?: number;
}
/** @hidden */
export interface IAriaOptions<T> {
    role?: string;
    selected?: T;
    multiselectable?: T;
    busy?: T;
    colcount?: string;
}

/**
 * CellEditEventArgs
 */
export interface CellEditEventArgs {
    /** Defines the value. */
    value: string;
    /** Defines the old value. */
    oldValue: string;
    /** Defines the display text of the cell */
    displayText: string;
    /** Defines the element. */
    element: HTMLElement;
    /** Defines the address. */
    address: string;
    /** Defines the cancel option. */
    cancel: boolean;
    /** Apply the number format and display the formatted value in the editor. */
    showFormattedText?: boolean;
}

/**
 * CellSaveEventArgs
 */
export interface CellSaveEventArgs {
    /** Defines the value. */
    value: string;
    /** Defines the old value. */
    oldValue: string;
    /** Defines the element. */
    element: HTMLElement;
    /** Defines the address. */
    address: string;
    /** Defines the formula. */
    formula?: string;
    /** Defines the display text of the cell. */
    displayText?: string;
    /** Defines the rich text segments for the cell. */
    richText?: RichTextModel[];
    /** Defines the type of Event. */
    originalEvent?: MouseEvent & TouchEvent | KeyboardEventArgs;
    isSpill?: boolean;
    /** Defines the sheet index of the saved cell. */
    sheetIndex?: number;
    /**
     * Defines the old display text value.
     * > Only applicable for Manual calculation
     */
    previousFormulaValue?: string | number;
    /** @hidden */
    format?: string;
}

/**
 * NoteSaveEventArgs
 */
export interface NoteSaveEventArgs {
    /** Defines the note text. */
    notes: string | NoteModel;
    /** Defines the address. */
    address: string;
    /** Defines the note visibility after the `showHideNote` action. */
    isVisible?: boolean;
    /** Defines the addresses of the notes whose visibility changed in the `showAllNotes` action. */
    addresses?: string[];
    /** Defines the type of Event. */
    originalEvent?: MouseEvent & TouchEvent | KeyboardEventArgs;
}

/**
 * CellSaveEventArgs
 */
export interface ConditionalFormatEventArgs {
    /** Defines the applied conditional format. */
    conditionalFormat: ConditionalFormatModel;
    /** Defines the cell element. */
    element: HTMLElement;
    /** Defines the cell model */
    cell: CellModel;
    /** Defines the address. */
    address: string;
    /** Defines whether the formatting is applied to a cell or not. */
    apply: boolean;
}

/** @hidden */
export interface CollaborativeEditArgs {
    action: string;
    eventArgs: CollaborativeEditingEventArgs;
    cancel?: boolean;
    isClearAction?: boolean;
}

/** @hidden */
export interface HideShowEventArgs {
    hide: boolean;
    startIndex: number;
    endIndex: number;
    autoFit?: boolean;
    hdrRow?: HTMLElement;
    row?: HTMLElement;
    insertIdx?: number;
    skipAppend?: boolean;
    isCol?: boolean;
    actionUpdate?: boolean;
    mergeCollection?: MergeArgs[];
    isFiltering?: true;
    cancel?: boolean;
    freezePane?: boolean;
    isUndo?: boolean;
    isRedo?: boolean;
    refreshUI?: boolean;
    isSuspended?: boolean;
    sheetIndex?: number;
    hiddenIndexes?: number[];
}

/** @hidden */
export interface UndoRedoEventArgs extends CellSaveEventArgs, BeforeSortEventArgs, BeforePasteEventArgs, WrapEventArgs,
    InsertDeleteEventArgs {
    requestType: string;
    beforeActionData: BeforeActionData;
    sheetIndex?: number;
    oldWidth?: string;
    oldHeight?: string;
    notes?: string | NoteModel;
    comment?: ThreadedCommentModel;
    isCol?: boolean;
    hide?: boolean;
    index?: number;
    width?: string;
    height?: string;
    merge?: boolean;
    mergeCollection?: MergeArgs[];
    id?: string;
    imageData?: string;
    imageHeight?: number;
    imageWidth?: number;
    imageTop?: number;
    imageLeft?: number;
    preservePos?: boolean;
    prevHeight?: number;
    prevWidth?: number;
    currentHeight?: number;
    currentWidth?: number;
    prevLeft?: number;
    prevTop?: number;
    currentLeft?: number;
    currentTop?: number;
    prevRowIdx?: number;
    prevColIdx?: number;
    currentRowIdx?: number;
    currentColIdx?: number;
    isUndoRedo?: boolean;
    pasteSheetIndex: number;
    pastedPictureElement: HTMLElement;
    fillRange?: string;
    dataRange?: string;
    direction?: AutoFillDirection;
    fillType?: AutoFillType;
    selectedRange?: string;
    cFColor?: CFColor;
    sheetIdx?: number;
    validation?: CellValidationEventArgs;
    previousSort?: SortCollectionModel;
    conditionalFormats: ConditionalFormatModel[];
    comments: ExtendedThreadedCommentModel[];
    notesCol: ExtendedNoteModel[];
    /** Specifies the previous sorted cells. */
    cellDetails?: PreviousCellDetails[];
    /** Specifies the sorted cells. */
    sortedCellDetails?: object[];
    cfClearActionArgs?: object;
    cfActionArgs?: { cfModel: ConditionalFormatModel[], sheetIdx: number };
    isColSelected?: boolean;
    style?: CellStyleModel;
}

export interface CollaborativeEditingEventArgs extends UndoRedoEventArgs {
    // Format
    borderType?: BorderType;
    // Conditional formatting
    previousConditionalFormats?: ConditionalFormatModel[];
    // Merge
    mergeType?: MergeType;
    // Cell save
    richText?: RichTextModel[];
    // Grid lines and headers
    isShow?: boolean;
    // Freeze panes
    row?: number;
    column?: number;
    topLeftCell?: string;
    paneTopLeftCell?: string;
    // Hyperlink
    hyperlink?: string | HyperlinkModel;
    // ProtectSheet
    isProtected?: boolean;
    password?: string;
    isLocked?: boolean;
    // Validation
    operator?: string;
    value1?: string;
    value2?: string;
    ignoreBlank?: boolean;
    inCellDropDown?: boolean;
    // Insert, Delete, Remove Hyperlink
    preventEventTrigger?: boolean;
    // goToSheet
    previousSheetIndex?: number;
    currentSheetIndex?: number;
    // moveSheet
    position?: number;
    sheetIndexes?: number[];
    // Stable identifier of the target sheet for rename/hide/show/remove/move.
    sheetId?: number;
    // Stable identifier of the destination anchor sheet for move operations.
    targetSheetId?: number;
    // True when the moved sheet is placed after the destination anchor.
    placeAfter?: boolean;
    // Stable identifier of the optimistic duplicated sheet for ACK rollback.
    duplicatedSheetId?: number;
    // Previous/next neighbour sheet ids before a move (for rollback).
    previousSheetId?: number;
    nextSheetId?: number;
    // hideShow
    hiddenIndexes?: number[];
    // replace
    compareValue?: string;
    replaceValue?: string;
    isCSen?: boolean;
    isEMatch?: boolean;
    mode?: string;
    searchBy?: string;
    findOpt?: string;
    replaceBy?: string;
    addressCollection?: string[];
    // Clear
    isSelectAll?: boolean;
    // filter
    predicates?: PredicateModel[];
    useFilterRange?: boolean;
    allowHeaderFilter?: boolean;
    refersTo?: string;
    scope?: string;
    filterOptions?: FilterOptions;
    // Chart
    theme?: ChartTheme;
    markerSettings?: MarkerSettingsModel;
    dataLabelSettings?: DataLabelSettingsModel;
    legendSettings?: LegendSettingsModel;
    primaryXAxis?: AxisModel;
    primaryYAxis?: AxisModel;
    isSeriesInRows?: boolean;
    posRange?: string;
    top?: number;
    left?: number;
    enableCanvas?: boolean;
    skipDateInterpolation?: boolean;
    isInitCell?: boolean;
    title?: string;
    switchRowColumn?: boolean;
    chartType?: ChartType;
    chartTheme?: ChartTheme;
    addChartEle?: string;
    id?: string;
    markerVisible?: boolean;
    triggerEvent?: boolean;
    isFromUpdateAction?: boolean;
    // Autofill
    undoArgs?: CollaborativeEditArgs;
    sortOptions?: SortOptions;
    // Clipboard
    pastedCellDetails?: unknown[];
}
export interface BeforeActionData {
    cellDetails: PreviousCellDetails[];
    cutCellDetails?: PreviousCellDetails[];
    sheetId?: number;
}
export interface BeforeImageData {
    imageHeight?: number;
    imageWidth?: number;
    imageLeft?: number;
    imageTop?: number;
    imageData?: string;
    requestType: string;
    range?: string;
    cancel?: boolean;
    id?: string;
    sheetIndex?: number;
}

export interface BeforeImageRefreshData {
    prevHeight?: number;
    prevWidth?: number;
    currentHeight?: number;
    currentWidth?: number;
    prevLeft?: number;
    prevTop?: number;
    currentLeft?: number;
    currentTop?: number;
    requestType: string;
    prevRowIdx?: number;
    prevColIdx?: number;
    currentRowIdx?: number;
    currentColIdx?: number;
    id?: string;
    sheetIdx?: number;
    isUndoRedo?: boolean;
}

export interface PreviousCellDetails {
    rowIndex?: number;
    colIndex?: number;
    style?: object;
    format?: string;
    value?: string;
    notes?: string | NoteModel;
    formula?: string;
    wrap?: boolean;
    rowSpan?: number;
    colSpan?: number;
    hyperlink?: string | HyperlinkModel;
    image?: ImageModel[];
    chart?: ChartModel[];
    comment?: ThreadedCommentModel;
    isLocked?: boolean;
    validation?: CellValidationEventArgs;
    isReadOnly?: boolean;
    formattedText?: string;
    richText?: RichTextModel[];
    copyCellValue?: string | number;
    autoFillText?: string | number;
    rowHeight?: number;
}

export interface BeforePasteEventArgs {
    cancel?: boolean;
    copiedInfo: { [key: string]: Object };
    copiedShapeInfo?: { [key: string]: Object };
    copiedRange: string;
    pastedRange: string;
    requestType: string;
    type: string;
    BeforeActionData?: BeforeActionData;
    repeatOnPaste?: boolean;
}

export interface BeforeWrapEventArgs {
    address: string;
    wrap: boolean;
    cancel: boolean;
    //action: string;
}

export interface WrapEventArgs {
    address: string;
    wrap: boolean;
    action: string;
}

/**
 * CellValidationEventArgs
 *
 * @hidden
 */
export interface CellValidationEventArgs {
    range?: string;
    type?: ValidationType;
    operator?: ValidationOperator;
    value1?: string;
    value2?: string;
    ignoreBlank?: boolean;
    inCellDropDown?: boolean;
    cancel?: boolean;
}

/**
 * BeforeChartEventArgs
 *
 * @hidden
 */
export interface BeforeChartEventArgs {
    type?: ChartType;
    theme?: ChartTheme;
    isSeriesInRows?: boolean;
    markerSettings?: MarkerSettingsModel;
    dataLabelSettings?: DataLabelSettingsModel;
    title?: string;
    legendSettings?: LegendSettingsModel;
    primaryXAxis?: AxisModel;
    primaryYAxis?: AxisModel;
    range?: string;
    id?: string;
    height?: number;
    width?: number;
    top?: number;
    left?: number;
    posRange?: string;
    isInitCell?: boolean;
    cancel: boolean;
    enableCanvas?: boolean;
    skipDateInterpolation?: boolean;
}

/** @hidden */
export interface ScrollEventArgs {
    scrollTop?: number;
    scrollLeft?: number;
    preventScroll?: boolean;
    skipHidden?: boolean;
    skipRowVirualScroll?: boolean;
    skipColVirualScroll?: boolean;
}

/**
 * Interface for the event arguments triggered during `actionBegin` and `actionComplete` for zoom actions.
 *
 * @hidden
 */
export interface ZoomEventArgs {
    /** Defines the action name as 'Zoom'. */
    action: string;
    /** Defines the zoom factor before the action was performed. */
    oldValue: number;
    /** Defines the new zoom factor to be applied. */
    newValue: number;
    /** Defines the ID of the sheet where the zoom action is triggered. */
    sheetId: number;
    /** Specifies whether the zoom action should be canceled. (Applicable only in `actionBegin`) */
    cancel?: boolean;
}

/**
 * Interface for AutoFillEventArgs.
 */
export interface AutoFillEventArgs {
    /** Defines the range of the data which is used to perform autofill. */
    dataRange: string;
    /** Defines the range in which autofill will be performed. */
    fillRange: string;
    /** Defines the autofill performing direction. */
    direction: AutoFillDirection;
    /** Defines the fill type options. */
    fillType: AutoFillType;
    /** Set `true` if autofill needs to be cancel in `actionBegin` event. By default, it will be `false`. */
    cancel?: boolean;
}

/** @hidden */
export interface duplicateSheetOption {
    sheetIndex: number;
    newSheetIndex: number;
}

/** @hidden */
export interface FilterCheckboxArgs {
    element: Element;
    isCheckboxFilterTemplate: boolean;
    column: { field: string };
    dataSource: { [key: string]: Object }[];
    btnObj: { element: HTMLElement };
    type: string;
}
/** @hidden */
export interface BeforeActionDataInternal extends BeforeActionData {
    /** Specifies the sorted cells. */
    sortedCellDetails?: object[];
}
/** @hidden */
export interface FillRangeInfo {
    startCell?: { colIndex: number, rowIndex: number },
    endCell?: { colIndex: number, rowIndex: number },
    fillRange?: number[],
    direction?: AutoFillDirection,
    isDoubleClick?: boolean
}

/**
 * Cell model and its count details on external copy/paste.
 *
 * @hidden
 */
export interface PasteModelArgs {
    model?: RowModel[];
    usedRowIndex?: number;
    usedColIndex?: number;
    colCount?: number;
    rowCount?: number;
    selection?: string;
}

/**
 * @hidden
 */
export interface ExtendedPredicateModel extends PredicateModel {
    isFilterByMenu?: boolean;
}

/**
 * @hidden
 */
export interface ExtendedSpreadsheet extends Spreadsheet {
    renderTemplates?: (callback: Function) => void;
    filterModule?: { filterRange: Map<number, { range: number[] }>; };
    aIAssistModule?: AIAssist;
}

/**
 * Defines the event arguments for Spreadsheet AI assist prompt request.
 */
export interface PromptRequestEventArgs {
    /**
     * Specifies whether the prompt request should be canceled.
     */
    cancel?: boolean;
    /**
     * Specifies the prompt details send to the AI service.
     */
    response?: string;
    /**
     * Specifies the text of the prompt request
     */
    prompt?: string;
    /**
     * Defines the request data.
     */
    requestData?: object;
}

/**
 * Defines the event arguments for Spreadsheet AI assist prompt response.
 */
export interface PromptResponseEventArgs extends PromptRequestEventArgs {
    /**
     * Specifies the response text returned by the AI service.
     */
    response?: string;
}

/**
 * Defines the structure for an AI-generated analytical report,
 * including sections, KPIs, top rows, chart suggestions, and formatting commands.
 */
export interface AnalyticalReport {
    sections: { heading: string; content: string; }[];
    kpis?: { name: string; value: string; formula?: string; }[];
    topRows?: { row: number; values: { [key: string]: string | number | boolean }; }[];
    visualSuggestions?: { chartType: string; range: string; reason?: string; }[];
    formattingCommands?: AssistCommand[];
    chartCommands?: AssistCommand[];
    summary?: string;
}

/**
 * Defines the arguments passed to individual AI assist commands,
 * covering cell/range targets, formatting, filtering, sorting, and other operation-specific options.
 */
export interface AssistCommandArgs {
    range?: string;
    address?: string;
    value?: string;
    findValue?: string;
    replaceValue?: string;
    caseSensitive?: boolean;
    exactMatch?: boolean;
    sheetName?: string;
    formatting?: { [key: string]: string };
    direction?: string;
    type?: string;
    cFColor?: string;
    color?: string;
    background?: string;
    criteria?: string;
    format?: NumberFormatType;
    wrap?: boolean;
    chartType?: string;
    theme?: string;
    title?: string;
    isSeriesInRows?: boolean;
    height?: number;
    width?: number;
    dvType?: string;
    dvOperator?: string;
    dvValue1?: string;
    dvValue2?: string;
    dvIgnoreBlank?: boolean;
    dvInCellDropDown?: boolean;
    isHighlighted?: boolean;
    filterColumn?: string;
    filterOperator?: string;
    filterValue?: string;
    clearFilter?: boolean;
    sortColumn?: string;
    sortOrder?: string;
    sortContainsHeader?: boolean;
    modelType?: string;
    startIndex?: number;
    endIndex?: number;
    count?: number;
    message?: string;
    dataRange?: string;
    fillRange?: string;
    fillType?: string;
    freezeType?: string;
    row?: number;
    column?: number;
    reportStructure?: AnalyticalReport;
    displayText?: string;
    saveType?: string;
}


/**
 * Defines a single AI assist command with an action type and its associated arguments.
 */
export interface AssistCommand {
    action: AssistAction;
    message?: string;
    args?: AssistCommandArgs;
}

/**
 * Defines the result returned after executing an AI assist command,
 * including success status, message, optional data payload, and error details.
 */
export interface CommandResult {
    action: string;
    success: boolean;
    message: string;
    data?: Record<string, unknown>;
    error?: { code: string; message: string; retryable?: boolean };
}
