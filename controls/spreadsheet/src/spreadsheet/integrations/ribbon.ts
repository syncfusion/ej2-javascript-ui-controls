import { Ribbon as RibbonComponent, RibbonItemModel, ExpandCollapseEventArgs } from '../../ribbon/index';
import { Spreadsheet } from '../base/index';
import { ribbon, MenuSelectEventArgs, beforeRibbonCreate, removeDataValidation, clearViewer, initiateFilterUI, readonlyAlert, removeElements, isLockedCells, showAggregate, initiateComment, deleteComment, showCommentsPane, navigateNextPrevComment, navigateNextPrevNote, applyNumberFormat } from '../common/index';
import { showShapePane, insertFormControl, activateShapeDrawMode } from '../common/index';
import { initiateDataValidation, invalidData, setUndoRedo, renderCFDlg, focus, freeze, toggleProtect } from '../common/index';
import { dialog, reapplyFilter, enableFileMenuItems, protectCellFormat, protectWorkbook, showAllNotes } from '../common/index';
import { DialogBeforeOpenEventArgs, insertChart, chartDesignTab, unProtectWorkbook, addNote, editNote, deleteNote } from '../common/index';
import { IRenderer, destroyComponent, performUndoRedo, completeAction, applySort, hideRibbonTabs, showHideNote } from '../common/index';
import { enableToolbarItems, ribbonClick, paste, locale, initiateCustomSort, getFilteredColumn } from '../common/index';
import { tabSwitch, getUpdateUsingRaf, updateToggleItem, initiateHyperlink, editHyperlink, clearFilter, showAIAssistPane, setZoom, zoomDlg } from '../common/index';
import { addRibbonTabs, addToolbarItems, hideFileMenuItems, addFileMenuItems, hideToolbarItems, enableRibbonTabs, editOperation } from '../common/index';
import { MenuEventArgs, BeforeOpenCloseMenuEventArgs, ClickEventArgs, Toolbar, Menu, MenuItemModel, Tab } from '@syncfusion/ej2-navigations';
import { ItemModel as TlbItemModel } from '@syncfusion/ej2-navigations';
import { SelectingEventArgs } from '@syncfusion/ej2-navigations';
import { ColorPicker, ColorPickerEventArgs, PaletteTileEventArgs } from '@syncfusion/ej2-inputs';
import { ListView, SelectEventArgs, SelectedItem } from '@syncfusion/ej2-lists';
import { extend, L10n, isNullOrUndefined, getComponent, closest, detach, selectAll, select, EventHandler, createElement, Browser } from '@syncfusion/ej2-base';
import { attributes } from '@syncfusion/ej2-base';
import { SheetModel, getCellIndexes, CellModel, getFormatFromType, getTypeFromFormat, getColumn } from '../../workbook/index';
import { DropDownButton, OpenCloseMenuEventArgs, SplitButton, ClickEventArgs as BtnClickEventArgs } from '@syncfusion/ej2-splitbuttons';
import { ItemModel } from '@syncfusion/ej2-splitbuttons';
import { calculatePosition, OffsetPosition } from '@syncfusion/ej2-popups';
import { ExtendedSheet, FormControlType, SortCollectionModel, getDataRange, getFormattedCellObject, getRangeIndexes, getSwapRange, isLocked, isReadOnlyCells, mergedRange, setMerge, unMerge, updateSortCollection, workbookFormulaOperation } from '../../workbook/common/index';
import { activeCellChanged, textDecorationUpdate, isNumber, MergeArgs, exportDialog } from '../../workbook/common/index';
import { SortOrder, NumberFormatType, SetCellFormatArgs, CFArgs, clearCFRule, NumberFormatArgs } from '../../workbook/common/index';
import { getCell, FontFamily, VerticalAlign, TextAlign, CellStyleModel, setCellFormat, selectionComplete } from '../../workbook/index';
import { Button } from '@syncfusion/ej2-buttons';
import { ColorPicker as RibbonColorPicker } from './color-picker';
import { Dialog } from '../services';
import { BeforeOpenEventArgs } from '@syncfusion/ej2-popups';
import { insertDesignChart, removeDesignChart, isMouseMove, ExtendedSpreadsheet, getBottomOffset, getRightIdx, insertShapeFormat, removeShapeFormat } from '../common/index';
import { LocalizedFormatActionArgs, refreshRibbonIcons, ChartTheme, setCFRule } from '../../workbook/common/index';
import { findToolDlg, localizedFormatAction, convertToDefaultFormat, isImported, ExtendedNoteModel, wrap as wrapText } from '../../workbook/index';
import { ChartManager, ChartRibbon, IChartRibbonActions, IChartLifecycleItem } from '@syncfusion/ej2-office-chart';
import { ExtendedThreadedCommentModel, ThreadedCommentModel } from '../../workbook/common/index';
import { ShapeGeometryEngine, ShapePathGenerator } from './shapes/index';
import { isSheetReadOnly } from '../../workbook/common/util';

type ReadOnlyItem = TlbItemModel & { prevReadOnlyState?: boolean, tabHeader?: string, isManuallyEnabled?: boolean };

const readOnlyRibbonItems: string[] = ['_undo', '_redo', '_cut', '_hyperlink', '_image', '_chart', '_form_controls', '_shapes',
    '_datavalidation', '_comment', '_notes', '_clear', '_number_format', '_font_name', '_font_size', '_bold', '_italic',
    '_line-through', '_underline', '_font_color_picker', '_fill_color_picker', '_borders', '_merge_cells', '_text_align',
    '_vertical_align', '_subscript', '_superscript', '_wrap', '_conditionalformatting', '_sorting', '_find'];

/**
 * Represents Ribbon for Spreadsheet.
 */
export class Ribbon {
    private parent: Spreadsheet;
    private ribbon: RibbonComponent;
    private numFormatDDB: DropDownButton;
    private calcTypeOptions: DropDownButton;
    private fontSizeDdb: DropDownButton;
    private fontNameDdb: DropDownButton;
    private textAlignDdb: DropDownButton;
    private verticalAlignDdb: DropDownButton;
    private sortingDdb: DropDownButton;
    private datavalidationDdb: DropDownButton;
    private notesDdb: DropDownButton;
    private bordersDdb: DropDownButton;
    private cfDdb: DropDownButton;
    private clearDdb: DropDownButton;
    private findDdb: Button;
    private aiBtn: Button;
    private border: string = '1px solid #000000';
    private fontNameIndex: number = 5;
    private numPopupWidth: number = 0;
    private pasteSplitBtn: SplitButton;
    private colorPicker: ColorPicker;
    private mergeSplitBtn: SplitButton;
    private preTabIdx: number = 1;
    private chartManager: ChartManager;
    private chartRibbon: ChartRibbon;
    private cPickerEle: HTMLElement;
    private commentDdb: DropDownButton;
    private formControlsDdb: DropDownButton;
    private boldBtnClickHandler: (e: Event) => void;
    private italicBtnClickHandler: (e: Event) => void;
    private lineThruBtnClickHandler: (e: Event) => void;
    private underlineBtnClickHandler: (e: Event) => void;
    private subscriptBtnClickHandler: (e: Event) => void;
    private superscriptBtnClickHandler: (e: Event) => void;
    private chartMenuKeydownHandler: (e: KeyboardEvent) => void;
    private cfDatabarKeydownHandler: (e: KeyboardEvent) => void;
    private cfColorscaleKeydownHandler: (e: KeyboardEvent) => void;
    private insertSeriesKeydownHandler: (e: KeyboardEvent) => void;
    private customFormatDialogHandlers: { applyBtnClickHandler?: () => void; inputChangeHandler?: () => void } = {};
    private readonly shapeStyleTileConfigs: Array<Array<{ className: string; key: string; name: string; fillColor: string;
        outlineColor: string; textColor: string; }>> = [
        [
            { key: 'NeutralOutline', name: 'Neutral Outline', className: 'e-neutral-outline-tile', fillColor: '#FFFFFF', outlineColor: '#292929', textColor: '#111111' },
            { key: 'BlueOutline', name: 'Blue Outline', className: 'e-blue-outline-tile', fillColor: '#FFFFFF', outlineColor: '#25769B', textColor: '#111111' },
            { key: 'OrangeOutline', name: 'Orange Outline', className: 'e-orange-outline-tile', fillColor: '#FFFFFF', outlineColor: '#FF7134', textColor: '#111111' },
            { key: 'GreenOutline', name: 'Green Outline', className: 'e-green-outline-tile', fillColor: '#FFFFFF', outlineColor: '#237E36', textColor: '#111111' },
            { key: 'CyanOutline', name: 'Cyan Outline', className: 'e-cyan-outline-tile', fillColor: '#FFFFFF', outlineColor: '#00A7E0', textColor: '#111111' },
            { key: 'PurpleOutline', name: 'Purple Outline', className: 'e-purple-outline-tile', fillColor: '#FFFFFF', outlineColor: '#B62BAD', textColor: '#111111' },
            { key: 'LimeOutline', name: 'Lime Outline', className: 'e-lime-outline-tile', fillColor: '#FFFFFF', outlineColor: '#58AF32', textColor: '#111111' }
        ],
        [
            { key: 'NeutralSolidWithBorder', name: 'Neutral Solid with Border', className: 'e-neutral-solid-with-border-tile', fillColor: '#292929', outlineColor: '#000000', textColor: '#FFFFFF' },
            { key: 'BlueSolidWithBorder', name: 'Blue Solid with Border', className: 'e-blue-solid-with-border-tile', fillColor: '#25769B', outlineColor: '#000000', textColor: '#FFFFFF' },
            { key: 'OrangeSolidWithBorder', name: 'Orange Solid with Border', className: 'e-orange-solid-with-border-tile', fillColor: '#FF7134', outlineColor: '#000000', textColor: '#FFFFFF' },
            { key: 'GreenSolidWithBorder', name: 'Green Solid with Border', className: 'e-green-solid-with-border-tile', fillColor: '#237E36', outlineColor: '#000000', textColor: '#FFFFFF' },
            { key: 'CyanSolidWithBorder', name: 'Cyan Solid with Border', className: 'e-cyan-solid-with-border-tile', fillColor: '#00A7E0', outlineColor: '#000000', textColor: '#FFFFFF' },
            { key: 'PurpleSolidWithBorder', name: 'Purple Solid with Border', className: 'e-purple-solid-with-border-tile', fillColor: '#B62BAD', outlineColor: '#000000', textColor: '#FFFFFF' },
            { key: 'LimeSolidWithBorder', name: 'Lime Solid with Border', className: 'e-lime-solid-with-border-tile', fillColor: '#58AF32', outlineColor: '#000000', textColor: '#FFFFFF' }
        ],
        [
            { key: 'NeutralWithoutBorder', name: 'Neutral Without Border', className: 'e-neutral-gradient-tile', fillColor: '#292929', outlineColor: 'none', textColor: '#FFFFFF' },
            { key: 'BlueWithoutBorder', name: 'Blue Without Border', className: 'e-blue-gradient-tile', fillColor: '#25769B', outlineColor: 'none', textColor: '#FFFFFF' },
            { key: 'OrangeWithoutBorder', name: 'Orange Without Border', className: 'e-orange-gradient-tile', fillColor: '#FF7134', outlineColor: 'none', textColor: '#FFFFFF' },
            { key: 'GreenWithoutBorder', name: 'Green Without Border', className: 'e-green-gradient-tile', fillColor: '#237E36', outlineColor: 'none', textColor: '#FFFFFF' },
            { key: 'CyanWithoutBorder', name: 'Cyan Without Border', className: 'e-cyan-gradient-tile', fillColor: '#00A7E0', outlineColor: 'none', textColor: '#FFFFFF' },
            { key: 'PurpleWithoutBorder', name: 'Purple Without Border', className: 'e-purple-gradient-tile', fillColor: '#B62BAD', outlineColor: 'none', textColor: '#FFFFFF' },
            { key: 'LimeWithoutBorder', name: 'Lime Without Border', className: 'e-lime-gradient-tile', fillColor: '#58AF32', outlineColor: 'none', textColor: '#FFFFFF' }
        ]
    ];
    constructor(parent: Spreadsheet) {
        this.parent = parent;
        this.addEventListener();
        new RibbonColorPicker(parent);
    }
    public getModuleName(): string {
        return 'ribbon';
    }
    private ribbonOperation(args?: { onPropertyChange: boolean, prop: string }): void {
        if (args && args.onPropertyChange) {
            this.onPropertyChanged(args.prop);
        } else {
            this.initialize();
        }
    }
    private initialize(onPropertyChange?: boolean): void {
        this.parent.notify(beforeRibbonCreate, {});
        if (this.parent.isMobileView()) {
            this.createMobileView();
        } else {
            const refEle: Element = onPropertyChange && (this.parent.element.querySelector('.e-formula-bar-panel') ||
                document.getElementById(this.parent.element.id + '_sheet_panel'));
            this.createRibbon(refEle);
        }
    }
    private getRibbonMenuItems(): MenuItemModel[] {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const id: string = this.parent.element.id;
        const menuItems: MenuItemModel[] = [{
            text: this.parent.isMobileView() ? '' : l10n.getConstant('File'),
            iconCss: this.parent.isMobileView() ? 'e-icons e-file-menu-icon' : null, id: `${id}_File`,
            items: [
                { text: l10n.getConstant('New'), id: `${id}_New`, iconCss: 'e-new e-icons' },
                { text: l10n.getConstant('Open'), id: `${id}_Open`, iconCss: 'e-open e-icons' },
                {
                    text: l10n.getConstant('SaveAs'), iconCss: 'e-save e-icons', id: `${id}_Save_As`,
                    items: [
                        { text: l10n.getConstant('ExcelXlsx'), id: `${id}_Xlsx`, iconCss: 'e-xlsx e-icons' },
                        { text: l10n.getConstant('ExcelXlsb'), id: `${id}_Xlsb`, iconCss: 'e-xlsb e-icons' },
                        { text: l10n.getConstant('ExcelXls'), id: `${id}_Xls`, iconCss: 'e-xls e-icons' },
                        { text: l10n.getConstant('CSV'), id: `${id}_Csv`, iconCss: 'e-csv e-icons' },
                        { text: l10n.getConstant('PDF'), id: `${id}_Pdf`, iconCss: 'e-pdf e-icons' }
                    ]
                },
                { text: l10n.getConstant('Print'), id: `${id}_Print`, iconCss: 'e-print e-icons' }
            ]
        }];
        return menuItems;
    }


    private getRibbonItems(): RibbonItemModel[] {
        const id: string = this.parent.element.id; const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const items: RibbonItemModel[] = [  {
            header: { text: l10n.getConstant('Home') },
            content: [
                { prefixIcon: 'e-undo-icon', tooltipText: `${l10n.getConstant('Undo')} (Ctrl+Z)`,
                    htmlAttributes: { 'aria-label': l10n.getConstant('Undo') }, id: id + '_undo', disabled: true },
                { prefixIcon: 'e-redo-icon', tooltipText: `${l10n.getConstant('Redo')} (Ctrl+Y)`,
                    htmlAttributes: { 'aria-label': l10n.getConstant('Redo') }, id: id + '_redo', disabled: true },
                { type: 'Separator', id: id + '_separator_1' },
                { prefixIcon: 'e-cut-icon', tooltipText: `${l10n.getConstant('Cut')} (Ctrl+X)`,
                    htmlAttributes: { 'aria-label': l10n.getConstant('Cut') }, id: id + '_cut'},
                { prefixIcon: 'e-copy-icon', tooltipText: `${l10n.getConstant('Copy')} (Ctrl+C)`,
                    htmlAttributes: { 'aria-label': l10n.getConstant('Copy') }, id: id + '_copy' },
                { tooltipText: `${l10n.getConstant('Paste')} (Ctrl+V)`, template: this.getPasteBtn(id, l10n), id: id + '_paste',
                    disabled: true }, { type: 'Separator', id: id + '_separator_2' },
                { template: this.getNumFormatDDB(id, l10n), tooltipText: l10n.getConstant('NumberFormat'), id: id + '_number_format' },
                { type: 'Separator', id: id + '_separator_3' },
                { template: this.getFontNameDDB(id), tooltipText: l10n.getConstant('Font'), id: id + '_font_name' },
                { type: 'Separator', id: id + '_separator_4' },
                { template: this.getFontSizeDDB(id), tooltipText: l10n.getConstant('FontSize'), id: id + '_font_size' },
                { type: 'Separator', id: id + '_separator_5' },
                { template: this.getBtn(id, 'bold', l10n.getConstant('Bold')), tooltipText: `${l10n.getConstant('Bold')} (Ctrl+B)`,
                    id: id + '_bold' },
                { template: this.getBtn(id, 'italic', l10n.getConstant('Italic')), tooltipText: `${l10n.getConstant('Italic')} (Ctrl+I)`,
                    id: id + '_italic' },
                { template: this.getBtn(id, 'line-through', l10n.getConstant('Strikethrough')),
                    tooltipText: `${l10n.getConstant('Strikethrough')} (Ctrl+5)`,
                    id: id + '_line-through' },
                { template: this.getBtn(id, 'underline', l10n.getConstant('Underline')), tooltipText: `${l10n.getConstant('Underline')} (Ctrl+U)`,
                    id: id + '_underline' },
                { template: document.getElementById(`${id}_font_color_picker`), tooltipText: l10n.getConstant('TextColor'),
                    id: id + '_font_color_picker' }, { type: 'Separator', id: id + '_separator_6' },
                { template: document.getElementById(`${id}_fill_color_picker`), tooltipText: l10n.getConstant('FillColor'),
                    id: id + '_fill_color_picker' },
                { template: this.getBordersDBB(id), tooltipText: l10n.getConstant('Borders'), id: id + '_borders' },
                { template: this.getMergeSplitBtn(id), tooltipText: l10n.getConstant('MergeCells'), id: id + '_merge_cells',
                    disabled: true },
                { type: 'Separator', id: id + '_separator_7' },
                { template: this.getTextAlignDDB(id), tooltipText: l10n.getConstant('HorizontalAlignment'), id: id + '_text_align' },
                { template: this.getVerticalAlignDDB(id), tooltipText: l10n.getConstant('VerticalAlignment'), id: id + '_vertical_align' },
                { template: this.getBtn(id, 'sub', l10n.getConstant('Subscript')), tooltipText: l10n.getConstant('Subscript'), id: id + '_subscript', disabled: true },
                { template: this.getBtn(id, 'super', l10n.getConstant('Superscript')), tooltipText: l10n.getConstant('Superscript'), id: id + '_superscript', disabled: true },
                { template: this.getBtn(id, 'wrap', l10n.getConstant('WrapText'), false), tooltipText: `${l10n.getConstant('WrapText')}`, id: id + '_wrap' }]
        },
        {
            header: { text: l10n.getConstant('Insert') }, content: [
                {
                    prefixIcon: 'e-hyperlink-icon', text: l10n.getConstant('Link'),
                    id: id + '_hyperlink', tooltipText: l10n.getConstant('Link'), click: (): void => { this.getHyperlinkDlg(); }
                },
                {
                    prefixIcon: 'e-image-icon', text: l10n.getConstant('Image'),
                    id: id + '_image', tooltipText: l10n.getConstant('Image'), click: (): void =>
                    { select('#' + id + '_imageUpload', this.parent.element).click(); }
                },
                {
                    template: this.getFormControlsDDB(id, l10n),
                    tooltipText: l10n.getConstant('FormControls'),
                    id: id + '_form_controls'
                }
            ]
        },
        {
            header: { text: l10n.getConstant('Formulas') }, content: [
                {
                    prefixIcon: 'e-insert-function', tooltipText: l10n.getConstant('InsertFunction'), text: l10n.getConstant('InsertFunction'),
                    id: id + '_insert_function'
                },
                { type: 'Separator', id: id + '_separator_14' },
                {
                    template: this.createCalcOptions(id, l10n), tooltipText: l10n.getConstant('CalcOptionsTip'), id: id + '_calc_types'
                },
                { type: 'Separator', id: id + '_separator_15' },
                {
                    prefixIcon: 'e-calculate-sheet', tooltipText: l10n.getConstant('CalcSheetTip'), text: l10n.getConstant('CalcActiveSheet'),
                    id: id + '_calc_current_sheet', click: (): void => {
                        this.parent.notify(workbookFormulaOperation, { action: 'ClearDependentCellCollection' });
                        this.parent.calculateNow('Sheet');
                    },
                    disabled: this.parent.calculationMode === 'Automatic'
                },
                {
                    prefixIcon: 'e-calculation', tooltipText: l10n.getConstant('CalcWorkbookTip'), text: l10n.getConstant('CalcWorkbook'),
                    id: id + '_calc_entire_sheets', click: (): void => {
                        this.parent.notify(workbookFormulaOperation, { action: 'ClearDependentCellCollection' });
                        this.parent.calculateNow('Workbook');
                    },
                    disabled: this.parent.calculationMode === 'Automatic'
                }
            ]
        },
        {
            header: { text: l10n.getConstant('Data') }, content: [
                {
                    prefixIcon: 'e-protect-icon', text: l10n.getConstant('ProtectSheet'), id: id + '_protect',
                    tooltipText: l10n.getConstant('ProtectSheet')
                },
                {
                    prefixIcon: 'e-password-protect-icon', text: l10n.getConstant('ProtectWorkbook'), id: id + '_protectworkbook',
                    tooltipText: l10n.getConstant('ProtectWorkbook')
                },
                { type: 'Separator', id: id + '_separator_8' },
                {
                    template: this.datavalidationDDB(id), tooltipText: l10n.getConstant('DataValidation'),
                    id: id + '_datavalidation'
                }
            ]
        },
        {
            header: { text: l10n.getConstant('Review') }, content: [
                { template: this.commentDDB(id), tooltipText: l10n.getConstant('Comment'), id: id + '_comment'},
                { type: 'Separator', id: id + '_separator_16' },
                { template: this.notesDDB(id), tooltipText: l10n.getConstant('Notes'), id: id + '_notes' }
            ]
        },
        {
            header: { text: l10n.getConstant('View') }, content: [
                {
                    prefixIcon: 'e-hide-headers', text: this.getLocaleText('Headers'), id: id + '_headers',
                    tooltipText: this.getLocaleText('Headers')
                }, { type: 'Separator', id: id + '_separator_9' },
                {
                    prefixIcon: 'e-hide-gridlines', text: this.getLocaleText('GridLines'), id: id + '_gridlines',
                    tooltipText: this.getLocaleText('GridLines')
                },
                { type: 'Separator', id: id + '_separator_13' },
                { prefixIcon: 'e-freeze-pane', text: l10n.getConstant('FreezePanes'), id: id + '_freezepanes', tooltipText:
                    l10n.getConstant('FreezePanes'), disabled: !this.parent.allowFreezePane },
                { prefixIcon: 'e-freeze-row', text: l10n.getConstant('FreezeRows'), id: id + '_freezerows', tooltipText:
                    l10n.getConstant('FreezeRows'), disabled: !this.parent.allowFreezePane },
                { prefixIcon: 'e-freeze-column', text: l10n.getConstant('FreezeColumns'), id: id + '_freezecolumns', tooltipText:
                    l10n.getConstant('FreezeColumns'), disabled: !this.parent.allowFreezePane }
            ]
        }];
        if (this.parent.allowZoom) {
            items[items.length - 1].content.push(
                { type: 'Separator', id: id + '_separator_18' },
                { prefixIcon: 'e-zoom-icon', text: l10n.getConstant('Zoom'), id: id + '_zoom', tooltipText: l10n.getConstant('Zoom') },
                { prefixIcon: 'e-zoom-100', text: l10n.getConstant('ZoomTo100'), id: id + '_zoom_to_100', tooltipText: l10n.getConstant('ZoomTo100') },
                { prefixIcon: 'e-zoom-selection', text: l10n.getConstant('ZoomToSelection'), id: id + '_zoom_to_selection', tooltipText: l10n.getConstant('ZoomToSelection') }
            );
        }

        if (this.parent.allowConditionalFormat) {
            items.find((x: RibbonItemModel) => x.header && x.header.text === l10n.getConstant('Home')).content.push(
                { type: 'Separator', id: id + '_separator_10' },
                { template: this.getCFDBB(id), tooltipText: l10n.getConstant('ConditionalFormatting'), id: id + '_conditionalformatting' });
        }
        if (this.parent.allowChart) {
            this.initChartRibbon();
            items.find((x: RibbonItemModel) => x.header && x.header.text === l10n.getConstant('Insert')).content.push(
                { type: 'Separator', id: id + '_separator_11' },
                this.chartRibbon.getChartItem(id, true, l10n as any) as RibbonItemModel);
        }
        if (this.parent.allowShape) {
            items.find((x: RibbonItemModel) => x.header && x.header.text === l10n.getConstant('Insert')).content.push(
                { type: 'Separator', id: id + '_separator_17' },
                {
                    template: this.getShapesDDB(id), text: l10n.getConstant('Shapes'),
                    tooltipText: l10n.getConstant('Shapes'), id: id + '_shapes'
                });
        }
        if (this.parent.allowCellFormatting) {
            items.find((x: RibbonItemModel) => x.header && x.header.text === l10n.getConstant('Home')).content.push(
                { type: 'Separator', id: id + '_separator_12' },
                { template: this.getClearDDB(id), tooltipText: l10n.getConstant('Clear'), id: id + '_clear' });
        }
        if (this.parent.allowSorting || this.parent.allowFiltering) {
            items.find((x: RibbonItemModel) => x.header && x.header.text === l10n.getConstant('Home')).content.push(
                { template: this.getSortFilterDDB(id), tooltipText: l10n.getConstant('SortAndFilter'), id: id + '_sorting' });
        }
        if (this.parent.allowFindAndReplace) {
            items.find((x: RibbonItemModel) => x.header && x.header.text === l10n.getConstant('Home')).content.push(
                {
                    template: this.getFindBtn(id), prefixIcon: 'e-tbar-search-icon tb-icons',
                    tooltipText: l10n.getConstant('FindReplaceTooltip'), id: id + '_find'
                });
        }
        return items;
    }

    private getFormControlsDDB(id: string, l10n: L10n): Element {
        const formControlsBtn: HTMLElement = this.parent.createElement(
            'button', { id: id + '_form_controls', attrs: { 'type': 'button' }, className: 'e-ss-ddb' });
        this.formControlsDdb = new DropDownButton({
            content: l10n.getConstant('FormControls'),
            iconCss: 'e-icons e-dev-tools',
            items: [
                {
                    text: l10n.getConstant('CheckBox'),
                    id: id + '_checkbox',
                    iconCss: 'e-icons e-check-box'
                },
                {
                    text: l10n.getConstant('RadioButton'),
                    id: id + '_radiobutton',
                    iconCss: 'e-icons e-radio-button'
                },
                {
                    text: l10n.getConstant('DropDown'),
                    id: id + '_dropdown',
                    iconCss: 'e-icons e-drop-down'
                }
            ],
            createPopupOnClick: true,
            enableRtl: this.parent.enableRtl,
            select: (args: MenuEventArgs): void => {
                this.formControlSelected(args);
            },
            beforeClose: this.ddbBeforeClose.bind(this),
            close: this.ddbClose.bind(this),
            cssClass: 'e-flat e-formcontrols-ddb'
        });
        this.formControlsDdb.createElement = this.parent.createElement;
        this.formControlsDdb.appendTo(formControlsBtn);
        return formControlsBtn;
    }

    private formControlSelected(args: MenuEventArgs): void {
        const controlId: string = args.item.id;
        let controlType: FormControlType;
        if (controlId.includes('_checkbox')) {
            controlType = 'CheckBox';
        } else if (controlId.includes('_radiobutton')) {
            controlType = 'RadioButton';
        } else if (controlId.includes('_dropdown')) {
            controlType = 'DropDown';
        }
        const activeSheet: SheetModel = this.parent.getActiveSheet();
        const selectedRange: string = activeSheet.selectedRange;
        this.parent.notify(insertFormControl, { type: controlType, range: selectedRange });
    }

    private createCalcOptions(id: string, l10n: L10n): Element {
        const typeBtn: HTMLElement = createElement(
            'button', { id: id + '_calc_types', attrs: { 'type': 'button' }, className: 'e-calc-types' });
        const typeBtnText: HTMLElement = createElement('span', { className: 'e-calc-types-text' });
        typeBtnText.innerText = l10n.getConstant('CalcOptions');
        typeBtn.appendChild(typeBtnText);
        this.calcTypeOptions = new DropDownButton({
            items: [
                { id: id + '_Automatic', text: l10n.getConstant('Automatic'), iconCss: this.parent.calculationMode === 'Automatic' ? 'e-icons e-selected-icon' : '' },
                { id: id + '_Manual', text: l10n.getConstant('Manual'), iconCss: this.parent.calculationMode === 'Manual' ? 'e-icons e-selected-icon' : '' }
            ],
            createPopupOnClick: true,
            enableRtl: this.parent.enableRtl,
            iconCss: 'e-calculation e-icons',
            cssClass: 'e-flat e-calc-types',
            beforeClose: this.ddbBeforeClose.bind(this),
            close: this.ddbClose.bind(this)
        });
        this.calcTypeOptions.select = this.selectCalcOptions.bind(this);
        this.calcTypeOptions.appendTo(typeBtn);
        return typeBtn;
    }

    private selectCalcOptions(args: MenuEventArgs): void {
        if (args.item.id === this.parent.element.id + '_Automatic') {
            this.calcTypeOptions.items[0].iconCss = 'e-icons e-selected-icon';
            this.calcTypeOptions.items[1].iconCss = '';
            if (this.parent.calculationMode === 'Manual') {
                this.parent.notify(workbookFormulaOperation, { action: 'ClearDependentCellCollection' });
            }
            this.parent.setProperties({ calculationMode: 'Automatic' }, true);
            this.updateFormulaButtons();
            this.parent.calculateNow('Workbook');
        } else {
            this.calcTypeOptions.items[0].iconCss = '';
            this.calcTypeOptions.items[1].iconCss = 'e-icons e-selected-icon';
            this.parent.setProperties({ calculationMode: 'Manual' }, true);
            this.updateFormulaButtons();
        }
    }

    private updateFormulaButtons(): void {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        this.parent.notify(enableToolbarItems, [{
            tab: l10n.getConstant('Formulas'), items: [this.parent.element.id + '_calc_current_sheet']
            , enable: this.parent.calculationMode === 'Manual'
        }]);
        this.parent.notify(enableToolbarItems, [{
            tab: l10n.getConstant('Formulas'), items: [this.parent.element.id + '_calc_entire_sheets']
            , enable: this.parent.calculationMode === 'Manual'
        }]);
    }

    private getPasteBtn(id: string, l10n: L10n): Element {
        const btn: HTMLElement = this.parent.element.appendChild(
            this.parent.createElement('button', { id: id + '_paste', attrs: { 'type': 'button' } }));
        this.pasteSplitBtn = new SplitButton(
            {
                iconCss: 'e-icons e-paste-icon',
                items: [
                    { text: l10n.getConstant('All'), id: 'All' },
                    { text: l10n.getConstant('Values'), id: 'Values' },
                    { text: l10n.getConstant('Formats'), id: 'Formats' }],
                createPopupOnClick: true,
                enableRtl: this.parent.enableRtl,
                beforeClose: this.ddbBeforeClose.bind(this),
                close: this.ddbClose.bind(this),
                select: (args: MenuEventArgs) => {
                    this.pasteSplitBtn.element.setAttribute('aria-label', l10n.getConstant('Paste') + ' ' + args.item.text);
                    this.parent.notify(paste, { type: args.item.id, isAction: true, isInternal: true });
                },
                click: () => {
                    btn.setAttribute('aria-label', l10n.getConstant('Paste'));
                    this.parent.notify(paste, { isAction: true, isInternal: true });
                    this.focusSheet();
                },
                beforeOpen: (args: MenuEventArgs) => {
                    args.element.setAttribute('aria-label', l10n.getConstant('Paste'));
                }
            });
        this.pasteSplitBtn.createElement = this.parent.createElement;
        this.pasteSplitBtn.appendTo(btn);
        return btn.parentElement;
    }

    private getHyperlinkDlg(): void {
        const activeSheet: SheetModel = this.parent.getActiveSheet();
        const indexes: number[] = getRangeIndexes(activeSheet.activeCell);
        const cell: CellModel = getCell(indexes[0], indexes[1], activeSheet);
        if (cell && cell.hyperlink) {
            this.parent.notify(editHyperlink, null);
        } else {
            this.parent.notify(initiateHyperlink, null);
        }
    }

    private passwordProtectDlg(): void {
        if (this.parent.password.length > 0) {
            this.parent.notify(unProtectWorkbook, null);
        }
        else{
            if (document.getElementById(this.parent.element.id + '_protectworkbook').classList.contains('e-active')) {
                document.getElementById(this.parent.element.id + '_protectworkbook').classList.remove('e-active');
                if (this.parent.showSheetTabs) { this.parent.element.querySelector('.e-add-sheet-tab').removeAttribute('disabled'); }
            } else {
                this.parent.notify(protectWorkbook, null);
            }
        }
    }

    private getLocaleText(str: string): string {
        let text: string; const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const sheet: SheetModel = this.parent.getActiveSheet();
        if (sheet['show' + str]) {
            text = l10n.getConstant('Hide' + str);
        } else {
            text = l10n.getConstant('Show' + str);
        }
        return text;
    }

    private getLocaleProtectText(str: string, setClass?: boolean): string {
        let text: string; const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const sheet: SheetModel = this.parent.getActiveSheet();
        if (sheet.isProtected) {
            if (setClass) { this.parent.getMainContent().classList.remove('e-hide-' + str.toLowerCase()); }
            text = l10n.getConstant('Unprotect' + str);
        } else {
            if (setClass) { this.parent.getMainContent().classList.add('e-hide-' + str.toLowerCase()); }
            text = l10n.getConstant('Protect' + str);
        }
        return text;
    }

    private getLocaleProtectWorkbook(str: string, setClass?: boolean): string {
        let text: string; const l10n: L10n = this.parent.serviceLocator.getService(locale);
        if (this.parent.isProtected) {
            if (setClass) { this.parent.getMainContent().classList.remove('e-hide-' + str.toLowerCase()); }
            text = l10n.getConstant(str);
        } else {
            if (setClass) { this.parent.getMainContent().classList.add('e-hide-' + str.toLowerCase()); }
            text = l10n.getConstant(str);
        }
        return text;
    }

    private insertDesignChart(args: { refreshChartTheme?: boolean, id?: string }): void {
        this.initChartRibbon();
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const tabIdx: number = this.ribbon.items.length - 1;
        const chartTabHeader: string = l10n.getConstant('ChartDesign') || 'Chart Design';
        if (this.parent.allowChart && this.ribbon.items[tabIdx as number] && this.ribbon.items[tabIdx as number].header.text !==
            chartTabHeader) {
            this.preTabIdx = this.ribbon.selectedTab;
            const id: string = this.parent.element.id;
            const items: RibbonItemModel[] = [this.chartRibbon.getChartDesignTabItem(
                id, l10n as any, (): void => { focus(this.parent.element); }
            ) as RibbonItemModel];
            this.addRibbonTabs({ items: items });
            this.ribbon.tabObj.select(this.ribbon.items.length);
        } else if (args.refreshChartTheme && this.ribbon.items[tabIdx as number] &&
            this.ribbon.items[tabIdx as number].header.text === chartTabHeader) {
            if (this.chartRibbon) {
                const activeChartId: string = this.chartManager ? this.chartManager.getActiveChart() : null;
                const activeChart: IChartLifecycleItem = activeChartId ? this.chartManager.getChart(activeChartId) : null;
                const theme: ChartTheme = (activeChart && activeChart.model && (activeChart.model.theme as ChartTheme)) || 'Material';
                this.chartRibbon.refreshTheme(theme, l10n as any, this.parent.element);
            }
        }
    }

    private removeDesignChart(): void {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const tabIdx: number = this.ribbon.items.length - 1;
        const chartTabHeader: string = l10n.getConstant('ChartDesign') || 'Chart Design';
        if (this.ribbon.items[tabIdx as number] && this.ribbon.items[tabIdx as number].header.text ===
            chartTabHeader) {
            this.ribbon.tabObj.select(this.preTabIdx + 1);
            this.parent.hideRibbonTabs([chartTabHeader], true);
            if (this.chartRibbon) {
                this.chartRibbon.removeDesignTabElements();
            }
            delete this.ribbon.items[tabIdx as number].content[0];
            this.ribbon.items.length = this.ribbon.items.length - 1;
        }
    }

    private initChartRibbon(): void {
        if (this.chartRibbon) {
            return;
        }
        try {
            this.chartManager = this.parent.serviceLocator.getService<ChartManager>('chartManager');
        } catch (e) {
            this.chartManager = null;
        }
        const actions: IChartRibbonActions = {
            onSwitchRowColumn: (): void => {
                this.parent.notify(chartDesignTab, { switchRowColumn: true, triggerEvent: true });
                this.focusSheet();
            },
            onThemeSelect: (theme: ChartTheme): void => {
                this.parent.notify(chartDesignTab, { chartTheme: theme, triggerEvent: true });
            },
            onChartTypeSelect: (type: string, isChart: boolean, eleId?: string): void => {
                this.parent.notify(insertChart, { action: eleId, id: type, isChart: isChart });
            },
            onAddChartElement: (elementId: string, value?: string): void => {
                this.parent.notify(chartDesignTab, { addChartEle: elementId, title: value, triggerEvent: true });
            },
            onSelectionComplete: (event: MouseEvent): void => {
                this.parent.notify(selectionComplete, event);
            }
        };
        this.chartRibbon = new ChartRibbon(
            this.chartManager,
            this.parent,
            false,
            this.parent.createElement.bind(this.parent),
            this.parent.enableRtl,
            actions
        );
    }

    private insertShapeFormat(): void {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const tabIdx: number = this.ribbon.items.length - 1;
        const shapeTabHeader: string = l10n.getConstant('ShapeFormat');
        if (this.ribbon.items[tabIdx as number] && this.ribbon.items[tabIdx as number].header.text !==
            shapeTabHeader) {
            this.preTabIdx = this.ribbon.selectedTab;
            const id: string = this.parent.element.id;
            this.parent.notify('createShapeColorPickers', { id: id });
            const items: RibbonItemModel[] = [{
                header: { text: shapeTabHeader },
                content: [
                    {
                        template: this.getChangeShapeDDB(id),
                        tooltipText: l10n.getConstant('ChangeShape'),
                        id: id + 'change_shape'
                    },
                    { type: 'Separator' },
                    {
                        prefixIcon: 'e-shape-styles-icon',
                        id: id + 'shape_styles',
                        template: this.getShapeStylesDDB(id)
                    },
                    { type: 'Separator' },
                    {
                        prefixIcon: 'e-shape-fill-icon', text: l10n.getConstant('ShapeFill'),
                        tooltipText: l10n.getConstant('ShapeFill'),
                        id: id + 'shape_fill',
                        template: document.getElementById(`${id}_shape_fill_color_picker`)
                    },
                    { type: 'Separator' },
                    {
                        prefixIcon: 'e-shape-outline-icon', text: l10n.getConstant('ShapeOutline'),
                        tooltipText: l10n.getConstant('ShapeOutline'),
                        id: id + 'shape_outline',
                        template: document.getElementById(`${id}_shape_outline_color_picker`)
                    },
                    { type: 'Separator' },
                    {
                        template: this.getShapeFormatBtn(id, l10n),
                        tooltipText: l10n.getConstant('ShapeFormat'),
                        id: id + '_shape_format'
                    }
                ]
            }];
            this.addRibbonTabs({ items: items });
            this.ribbon.tabObj.select(this.ribbon.items.length);
        }
    }

    private getShapeFormatBtn(id: string, l10n: L10n): Element {
        const btnObj: Button = new Button({
            iconCss: 'e-icons e-shape-format-pane-icon',
            cssClass: 'e-flat e-shape-format-btn',
            content: l10n.getConstant('ShapeFormat'),
            enableRtl: this.parent.enableRtl
        });
        btnObj.createElement = this.parent.createElement;
        btnObj.appendTo(
            this.parent.createElement('button', {
                id: `${id}_shape_format`,
                attrs: {
                    'aria-label': l10n.getConstant('ShapeFormat'),
                    'type': 'button'
                }
            })
        );
        btnObj.element.addEventListener('click', (): void => {
            if ((this.parent as ExtendedSpreadsheet).aIAssistModule &&
                (this.parent as ExtendedSpreadsheet).aIAssistModule.isAIPaneVisible) {
                this.parent.notify(showAIAssistPane, { show: false });
            } else if (this.parent.showCommentsPane) {
                this.parent.notify(showCommentsPane, { show: false });
            }
            this.parent.notify(showShapePane, { show: true });
        });
        return btnObj.element;
    }

    private removeShapeFormat(): void {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const tabIdx: number = this.ribbon.items.length - 1;
        if (this.ribbon.items[tabIdx as number] && this.ribbon.items[tabIdx as number].header.text ===
            l10n.getConstant('ShapeFormat')) {
            this.parent.notify('destroyShapeColorPickers', null);
            this.ribbon.tabObj.select(this.preTabIdx + 1);
            this.parent.hideRibbonTabs([l10n.getConstant('ShapeFormat')], true);
            delete this.ribbon.items[tabIdx as number].content[0];
            this.ribbon.items.length = this.ribbon.items.length - 1;
        }
    }

    private createRibbon(refEle?: Element): void {
        const ribbonElement: HTMLElement = this.parent.createElement('div', {
            id: `${this.parent.element.id}_ribbon`,
            className: this.parent.enableRtl ? 'e-rtl' : ''
        });
        this.ribbon = new RibbonComponent({
            selectedTab: 0,
            enableRtl: this.parent.enableRtl,
            menuItems: this.getRibbonMenuItems(),
            items: this.getRibbonItems(),
            fileMenuItemSelect: this.fileMenuItemSelect.bind(this),
            beforeOpen: this.fileMenuBeforeOpen.bind(this),
            beforeClose: this.fileMenuBeforeClose.bind(this),
            clicked: this.toolbarClicked.bind(this),
            created: this.ribbonCreated.bind(this),
            selecting: this.tabSelecting.bind(this),
            expandCollapse: this.expandCollapseHandler.bind(this),
            beforeFileMenuItemRender: this.beforeRenderHandler.bind(this),
            spreadInstance: (this.parent && this.parent.isReact) ? this.parent : null
        });
        this.ribbon.createElement = this.parent.createElement;
        if ((this.parent as ExtendedSpreadsheet).aIAssistModule) {
            this.ribbon.aiBtn = this.getAiBtn(this.parent.element.id);
        }
        this.ribbon.enableCollaborativeEditing = this.parent.enableCollaborativeEditing;
        if (refEle) {
            this.parent.element.insertBefore(ribbonElement, refEle);
        } else {
            this.parent.element.appendChild(ribbonElement);
        }
        this.ribbon.appendTo(ribbonElement);
    }
    private getAiBtn(id: string): HTMLElement {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const aiToolBtn: HTMLElement = this.parent.createElement(
            'button', { id: id + '_aibtn', attrs: { 'type': 'button', 'aria-label': l10n.getConstant('AIAssistButton') } }) as HTMLElement;
        this.aiBtn = new Button({
            cssClass: 'e-spreadsheet-ai-btn e-outline',
            iconCss: 'e-icons e-ai-chat',
            isPrimary: true,
            content: l10n.getConstant('AIAssistButton'),
            enableRtl: this.parent.enableRtl
        });
        this.aiBtn.createElement = this.parent.createElement;
        this.aiBtn.appendTo(aiToolBtn);
        aiToolBtn.onclick = (): void => {
            if (this.parent.spreadsheetCommentModule.isReviewPaneVisible) {
                this.parent.notify(showCommentsPane, { show: false });
            }
            if (this.parent.element.querySelector(`#${this.parent.element.id}_shape-format_panel`)) {
                this.parent.notify(showShapePane, { show: false });
            }
            this.parent.notify(showAIAssistPane,
                               { show: !(this.parent as ExtendedSpreadsheet).aIAssistModule.isAIPaneVisible });
        };
        return this.aiBtn.element;
    }
    private tabSelecting(args: SelectingEventArgs): void {
        if (args.selectingIndex !== this.ribbon.selectedTab) {
            const l10n: L10n = this.parent.serviceLocator.getService(locale);
            if (this.ribbon.items[args.selectingIndex] && this.ribbon.items[args.selectingIndex].header.text ===
                l10n.getConstant('Insert')) {
                const ribbonContent: TlbItemModel[] = this.ribbon.items[args.selectingIndex].content;
                for (let i: number = ribbonContent.length - 1; i >= 0; i--) {
                    if (ribbonContent[i as number].id === this.parent.element.id + '_chart') {
                        const chartBtn: HTMLElement = ribbonContent[i as number].template as HTMLElement;
                        if (chartBtn && !chartBtn.classList.contains('e-dropdown-btn')) {
                            this.initChartRibbon();
                            this.chartRibbon.createChartDdb(document.getElementById(this.parent.element.id + '_chart-btn'), true, l10n as any);
                        }
                        break;
                    }
                }
            }
            if (this.ribbon.items[args.selectedIndex] && this.ribbon.items[args.selectedIndex].header.text ===
                l10n.getConstant('Insert')) {
                const ribbonContent: TlbItemModel[] = this.ribbon.items[args.selectedIndex].content;
                for (let i: number = ribbonContent.length - 1; i >= 0; i--) {
                    if (ribbonContent[i as number].id === this.parent.element.id + '_chart') {
                        const chartBtn: HTMLElement = ribbonContent[i as number].template as HTMLElement;
                        if (chartBtn && chartBtn.classList.contains('e-dropdown-btn')) {
                            this.destroyComponent(chartBtn, 'dropdown-btn');
                        }
                        break;
                    }
                }
            }
            this.refreshRibbonContent(args.selectingIndex);
            this.parent.notify(tabSwitch, { activeTab: args.selectingIndex });
        }
    }

    private beforeRenderHandler(args: MenuEventArgs): void {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        if (args.item.text === l10n.getConstant('Open') && (!this.parent.allowOpen)) {
            args.element.classList.add('e-disabled');
        }
        if (args.item.text === l10n.getConstant('SaveAs') && (!this.parent.allowSave)) {
            args.element.classList.add('e-disabled');
        }
        if (args.item.text === l10n.getConstant('Print') && !this.parent.allowPrint) {
            args.element.classList.add('e-disabled');
        }
    }

    private getNumFormatDDB(id: string, l10n: L10n): Element {
        const numFormatBtn: HTMLElement = this.parent.createElement(
            'button', { id: id + '_number_format', attrs: { 'type': 'button' }, className: 'e-ss-ddb' });
        const numFormatText: HTMLElement = this.parent.createElement('span', { className: 'e-tbar-btn-text' });
        numFormatText.innerText = l10n.getConstant('General');
        numFormatBtn.appendChild(numFormatText);
        const eventArgs: { action: string, defaultFormats?: string[], localizedFormats?: string[] } = { action: 'getLocalizedFormats' };
        this.parent.notify(localizedFormatAction, eventArgs);
        const defaultFormats: string[] = eventArgs.defaultFormats;
        const localizedFormats: string[] = eventArgs.localizedFormats;
        this.numFormatDDB = new DropDownButton({
            items: this.getNumFormatDdbItems(id),
            createPopupOnClick: true,
            enableRtl: this.parent.enableRtl,
            beforeClose: this.ddbBeforeClose.bind(this),
            close: this.ddbClose.bind(this),
            select: (args: MenuEventArgs): void => {
                const l10n: L10n = this.parent.serviceLocator.getService(locale);
                if (args.item.text === l10n.getConstant('Custom')) {
                    this.renderCustomFormatDialog(defaultFormats, localizedFormats);
                } else {
                    const type: NumberFormatType = args.item.id.split(this.parent.element.id + '_')[1] as NumberFormatType;
                    const format: string = getFormatFromType(type);
                    this.parent.notify(applyNumberFormat, { format: format, range: this.parent.getActiveSheet().selectedRange });
                    const sheet: SheetModel = this.parent.getActiveSheet();
                    this.refreshNumFormatSelection(getTypeFromFormat(format, true), sheet, l10n, format);
                    const cellIndex: number[] = getCellIndexes(sheet.activeCell);
                    this.refreshTextAlign(sheet, getCell(cellIndex[0], cellIndex[1], sheet, false, true), type, cellIndex);
                    this.numFormatDDB.element.setAttribute('aria-label', type);
                    if (this.parent.showAggregate) {
                        this.parent.notify(showAggregate, {});
                    }
                }
            },
            open: (args: OpenCloseMenuEventArgs): void => this.numDDBOpen(args),
            beforeItemRender: (args: MenuEventArgs): void => this.previewNumFormat(args),
            cssClass: 'e-flat e-numformat-ddb',
            beforeOpen: (args: BeforeOpenCloseMenuEventArgs): void => {
                this.tBarDdbBeforeOpen(
                    args.element, args.items, (this.parent.serviceLocator.getService(locale) as L10n).getConstant('NumberFormat'));
            }
        });
        this.numFormatDDB.createElement = this.parent.createElement;
        this.numFormatDDB.appendTo(numFormatBtn);
        return numFormatBtn;
    }

    private getFontSizeDDB(id: string): Element {
        this.fontSizeDdb = new DropDownButton({
            cssClass: 'e-font-size-ddb',
            content: '11',
            createPopupOnClick: true,
            enableRtl: this.parent.enableRtl,
            items: [{ text: '8' }, { text: '9' }, { text: '10' }, { text: '11' }, { text: '12' }, { text: '14' }, { text: '16' },
                { text: '18' }, { text: '20' }, { text: '22' }, { text: '24' }, { text: '26' }, { text: '28' }, { text: '36' },
                { text: '48' }, { text: '72' }],
            beforeOpen: (args: BeforeOpenCloseMenuEventArgs): void => {
                this.tBarDdbBeforeOpen(
                    args.element, args.items, (this.parent.serviceLocator.getService(locale) as L10n).getConstant('FontSize'));
                this.refreshSelected(this.fontSizeDdb, args.element, 'content', 'text');
            },
            select: (args: MenuEventArgs): void => {
                if (this.parent.isEdit || this.parent.isShapeTextEdit) {
                    this.parent.notify(editOperation, { action: 'richTextFormat', fontSize: `${args.item.text}pt` });
                    this.fontSizeDdb.element.setAttribute('aria-label', args.item.text as string);
                    // Update the dropdown content to reflect the selection
                    this.fontSizeDdb.content = args.item.text as string;
                    this.fontSizeDdb.dataBind();
                    return;
                }
                const eventArgs: SetCellFormatArgs = { style: { fontSize: `${args.item.text}pt` }, onActionUpdate: true };
                const selectedShape: HTMLElement = this.parent.element.querySelector('.e-ss-overlay-active.e-ss-shape');
                if (selectedShape) {
                    this.parent.notify('applyShapeTextStyle', {
                        style: { fontSize: `${args.item.text}pt` }
                    });
                } else {
                    this.parent.notify(setCellFormat, eventArgs);
                }
                if (!eventArgs.cancel) { this.fontSizeDdb.content = eventArgs.style.fontSize.split('pt')[0]; this.fontSizeDdb.dataBind(); }
                this.fontSizeDdb.element.setAttribute('aria-label', args.item.text);
            },
            beforeClose: this.ddbBeforeClose.bind(this),
            close: this.ddbClose.bind(this)
        });
        this.fontSizeDdb.createElement = this.parent.createElement;
        this.fontSizeDdb.appendTo(
            this.parent.createElement('button', { id: id + '_font_size', attrs: { 'type': 'button' }, className: 'e-ss-ddb' }));
        return this.fontSizeDdb.element;
    }

    private getShapesDDB(id: string): Element {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const shapesBtn: HTMLElement = this.parent.createElement('button', { id: id + '_shapes-btn', attrs: { 'type': 'button' } });
        const shapesBtnSpan: HTMLElement = this.parent.createElement('span', { id: id + '_shapes' });
        shapesBtnSpan.innerText = l10n.getConstant('Shapes');
        shapesBtn.appendChild(shapesBtnSpan);
        this.createShapesDdb(shapesBtn);
        return shapesBtn;
    }

    private getChangeShapeDDB(id: string): Element {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const changeShapeBtn: HTMLElement = this.parent.createElement('button', { id: id + '_change_shape-btn', attrs: { 'type': 'button' } });
        const changeShapeBtnSpan: HTMLElement = this.parent.createElement('span', { id: id + '_change_shape' });
        changeShapeBtnSpan.innerText = l10n.getConstant('ChangeShape');
        changeShapeBtn.appendChild(changeShapeBtnSpan);
        this.createChangeShapeDdb(changeShapeBtn);
        return changeShapeBtn;
    }

    private createChangeShapeDdb(changeShapeBtn: HTMLElement): void {
        const ul: HTMLElement = this.parent.createElement(
            'ul', { id: `${this.parent.element.id}_change_shape_menu` });

        const changeShapeDdb: DropDownButton = new DropDownButton({
            iconCss: 'e-icons e-change-shape-icon',
            cssClass: 'e-change-shape-ddb',
            target: ul,
            createPopupOnClick: true,
            enableRtl: this.parent.enableRtl,
            beforeOpen: (): void => {
                this.createShapesMenu(ul, true);
                EventHandler.add(ul, 'keydown', this.closeDropdownPopup, [this, changeShapeDdb]);
            },
            open: (args: OpenCloseMenuEventArgs): void => {
                this.openHandler(args.element, ul);
                const popup: HTMLElement = args.element.parentElement;
                const sheetPanel: HTMLElement = this.parent.element.querySelector(`#${this.parent.element.id}_sheet_panel`) as HTMLElement;
                if (popup && sheetPanel) {
                    const sheetRect: DOMRect | ClientRect = sheetPanel.getBoundingClientRect();
                    const popupRect: DOMRect | ClientRect = popup.getBoundingClientRect();
                    popup.style.height = '360px';
                    popup.style.minHeight = '360px';
                    const maxHeight: number = sheetRect.height - 20;
                    popup.style.maxHeight = `${Math.max(200, maxHeight)}px`;
                    popup.style.overflowY = 'auto';
                    popup.style.overflowX = 'hidden';
                    if (popupRect.bottom > sheetRect.bottom) {
                        popup.style.maxHeight = `${sheetRect.bottom - popupRect.top - 10}px`;
                    }
                }
            },
            beforeClose: (): void => {
                EventHandler.remove(ul, 'keydown', this.closeDropdownPopup);
            }
        });

        changeShapeDdb.createElement = this.parent.createElement;
        changeShapeDdb.appendTo(changeShapeBtn);
    }

    private createShapesMenu(ul: HTMLElement, isChangeShape: boolean): void {
        ul.innerHTML = '';
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const shapeGroups: Array<{ header: string, shapes: Array<{ type: string, iconCss: string }> }> = [
            {
                header: l10n.getConstant('Rectangles'),
                shapes: [
                    { type: 'Rect', iconCss: 'e-rectangle-shape' },
                    { type: 'RoundRect', iconCss: 'e-rounded-rectangle-shape' },
                    { type: 'Snip1Rect', iconCss: 'e-snip-single-corner-rectangle-shape' },
                    { type: 'Snip2SameRect', iconCss: 'e-snip-same-side-corner-rectangle-shape' },
                    { type: 'Snip2DiagRect', iconCss: 'e-snip-diagonal-corner-rectangle-shape' },
                    { type: 'SnipRoundRect', iconCss: 'e-snip-and-round-single-corner-rectangle-shape' },
                    { type: 'Round1Rect', iconCss: 'e-round-single-corner-rectangle-shape' },
                    { type: 'Round2SameRect', iconCss: 'e-round-same-side-corner-rectangle-shape' },
                    { type: 'Round2DiagRect', iconCss: 'e-round-diagonal-corner-rectangle-shape' }
                ]
            },
            {
                header: l10n.getConstant('BasicShapes'),
                shapes: [
                    { type: 'TextBox', iconCss: 'e-textbox-shape' },
                    { type: 'Ellipse', iconCss: 'e-ellipse-shape' },
                    { type: 'Parallelogram', iconCss: 'e-parallelogram-shape' },
                    { type: 'Trapezoid', iconCss: 'e-trapezoid-shape' },
                    { type: 'Diamond', iconCss: 'e-diamond-shape' },
                    { type: 'Pentagon', iconCss: 'e-pentagon-shape' },
                    { type: 'Hexagon', iconCss: 'e-hexagon-shape' },
                    { type: 'Heptagon', iconCss: 'e-heptagon-shape' },
                    { type: 'Octagon', iconCss: 'e-octagon-shape' },
                    { type: 'Decagon', iconCss: 'e-decagon-shape' },
                    { type: 'Dodecagon', iconCss: 'e-dodecagon-shape' },
                    { type: 'Frame', iconCss: 'e-frame-shape' },
                    { type: 'HalfFrame', iconCss: 'e-half-frame-shape' },
                    { type: 'Pie', iconCss: 'e-pie-shape' },
                    { type: 'Teardrop', iconCss: 'e-teardrop-shape' },
                    { type: 'Chord', iconCss: 'e-chord-shape' },
                    { type: 'Plus', iconCss: 'e-cross-shape' },
                    { type: 'Donut', iconCss: 'e-hollow-circle-shape' },
                    { type: 'Heart', iconCss: 'e-heart-shape' }
                ]
            },
            {
                header: l10n.getConstant('BlockArrows'),
                shapes: [
                    { type: 'RightArrow', iconCss: 'e-right-arrow-shape' },
                    { type: 'LeftArrow', iconCss: 'e-left-arrow-shape' },
                    { type: 'UpArrow', iconCss: 'e-up-arrow-shape' },
                    { type: 'DownArrow', iconCss: 'e-down-arrow-shape' },
                    { type: 'LeftRightArrow', iconCss: 'e-left-right-arrow-shape' },
                    { type: 'UpDownArrow', iconCss: 'e-up-down-arrow-shape' },
                    { type: 'QuadArrow', iconCss: 'e-quad-arrow-shape' },
                    { type: 'NotchedRightArrow', iconCss: 'e-notched-right-arrow-shape' },
                    { type: 'StripedRightArrow', iconCss: 'e-striped-right-arrow-shape' },
                    { type: 'HomePlate', iconCss: 'e-home-plate-shape' },
                    { type: 'Chevron', iconCss: 'e-chevron-shape' },
                    { type: 'RightArrowCallout', iconCss: 'e-callout-right-arrow-shape' },
                    { type: 'LeftArrowCallout', iconCss: 'e-callout-left-arrow-shape' },
                    { type: 'UpArrowCallout', iconCss: 'e-callout-up-arrow-shape' },
                    { type: 'DownArrowCallout', iconCss: 'e-callout-down-arrow-shape' }
                ]
            },
            {
                header: l10n.getConstant('EquationShapes'),
                shapes: [
                    { type: 'MathPlus', iconCss: 'e-plus-shape' },
                    { type: 'MathMinus', iconCss: 'e-minus-shape' },
                    { type: 'MathMultiply', iconCss: 'e-multiply-shape' },
                    { type: 'MathDivide', iconCss: 'e-division-shape' },
                    { type: 'MathEqual', iconCss: 'e-equal-shape' }
                ]
            },
            {
                header: l10n.getConstant('Stars'),
                shapes: [
                    { type: 'Star4', iconCss: 'e-star4-shape' },
                    { type: 'Star5', iconCss: 'e-star5-shape' },
                    { type: 'Star6', iconCss: 'e-star6-shape' },
                    { type: 'Star7', iconCss: 'e-star7-shape' },
                    { type: 'Star8', iconCss: 'e-star8-shape' },
                    { type: 'Star10', iconCss: 'e-star10-shape' },
                    { type: 'Star12', iconCss: 'e-star12-shape' },
                    { type: 'Star16', iconCss: 'e-star16-shape' },
                    { type: 'Star24', iconCss: 'e-star24-shape' },
                    { type: 'Star32', iconCss: 'e-star32-shape' }
                ]
            },
            {
                header: l10n.getConstant('Callouts'),
                shapes: [
                    { type: 'WedgeRectCallout', iconCss: 'e-rectangular-callout-shape' },
                    { type: 'WedgeRoundRectCallout', iconCss: 'e-rounded-rectangular-callout-shape' }
                ]
            },
            {
                header: l10n.getConstant('Flowchart'),
                shapes: [
                    { type: 'FlowChartProcess', iconCss: 'e-flowchart-process-shape' },
                    { type: 'FlowChartAlternateProcess', iconCss: 'e-flowchart-alternate-process-shape' },
                    { type: 'FlowChartDecision', iconCss: 'e-flowchart-decision-shape' },
                    { type: 'FlowChartInputOutput', iconCss: 'e-flowchart-data-shape' },
                    { type: 'FlowChartTerminator', iconCss: 'e-flowchart-terminator-shape' },
                    { type: 'FlowChartConnector', iconCss: 'e-flowchart-connector-shape' },
                    { type: 'FlowChartOffpageConnector', iconCss: 'e-flowchart-offpageconnector-shape' },
                    { type: 'FlowChartDelay', iconCss: 'e-flowchart-delay-shape' }
                ]
            }
        ];
        shapeGroups.forEach((group: { header: string, shapes: Array<{ key: string, type: string, iconCss: string }> }): void => {
            const headerLi: HTMLElement = this.parent.createElement('li', {
                className: 'e-shape-group-header-li'
            });
            const header: HTMLElement = this.parent.createElement('div', {
                className: 'e-shape-group-header'
            });
            header.textContent = group.header;
            headerLi.appendChild(header);
            ul.appendChild(headerLi);
            let currentRowLi: HTMLElement | null = null;
            let shapesInCurrentRow: number = 0;
            group.shapes.forEach((shape: { key: string, type: string, iconCss: string }): void => {
                if (shapesInCurrentRow === 0 || shapesInCurrentRow >= 7) {
                    if (currentRowLi) {
                        ul.appendChild(currentRowLi);
                    }
                    currentRowLi = this.parent.createElement('li', {
                        className: 'e-shape-row'
                    });
                    shapesInCurrentRow = 0;
                }
                if (isChangeShape && shape.type === 'TextBox') {
                    return;
                }
                const l10n: L10n = this.parent.serviceLocator.getService(locale);
                const shapeWrapper: HTMLElement = this.parent.createElement('div', {
                    className: 'e-shape-wrapper',
                    attrs: {
                        title: l10n.getConstant(shape.type),
                        'data-shape-type': l10n.getConstant(shape.type),
                        tabindex: '0',
                        role: 'button',
                        'aria-label': l10n.getConstant(shape.type)
                    }
                });
                const shapeIcon: HTMLElement = this.createShapePreviewIcon(shape.type);
                shapeWrapper.appendChild(shapeIcon);
                const onShapeSelect: (e: Event) => void = (e: Event): void => {
                    e.preventDefault();
                    e.stopPropagation();
                    this.parent.notify(
                        isChangeShape ? 'changeSelectedShapeType' : activateShapeDrawMode,
                        { shapeType: shape.type }
                    );
                    const ddbElement: HTMLElement = document.querySelector(
                        isChangeShape ? '.e-change-shape-ddb' : '.e-shapes-ddb'
                    ) as HTMLElement;
                    if (ddbElement) {
                        const ddb: DropDownButton = getComponent(ddbElement, DropDownButton);
                        if (ddb) {
                            ddb.toggle();
                        }
                    }
                };
                shapeWrapper.addEventListener('click', onShapeSelect);
                shapeWrapper.addEventListener('keydown', (e: KeyboardEvent): void => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        onShapeSelect(e);
                    }
                });
                currentRowLi.appendChild(shapeWrapper);
                shapesInCurrentRow++;
            });
            if (currentRowLi) {
                ul.appendChild(currentRowLi);
            }
        });
        EventHandler.add(ul, 'keydown', this.menuIconKeyDown.bind(this, 'e-shape-wrapper', 7));
    }

    private getShapeStylesDDB(id: string): Element {
        const shapeStylesContainer: HTMLElement = this.parent.createElement(
            'div',
            {
                id: id + '_shape_styles_container',
                className: 'e-shape-styles-container'
            }
        );
        const firstRowContainer: HTMLElement = this.parent.createElement('span', { className: 'e-shape-styles-preview' });
        const firstRowTiles: Array<{ className: string; name: string; key: string; fillColor: string; outlineColor: string;
            textColor: string; }> = this.shapeStyleTileConfigs[0];
        const dropdownBtnElement: HTMLElement = this.parent.createElement('button', {
            attrs: { type: 'button' },
            className: 'e-shape-styles-dropdown-btn'
        });
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        firstRowTiles.forEach((style: { className: string, name: string, key: string, fillColor: string, outlineColor: string,
            textColor: string }, index: number) => {
            const tileSpan: HTMLElement = this.parent.createElement('span', {
                className: `e-shape-style-tile ${style.className}`,
                attrs: { 'data-style-index': index.toString(), title: l10n.getConstant(style.key) }
            });
            const previewIcon: HTMLElement = this.createShapeStylePreviewIcon(style.fillColor, style.outlineColor, style.textColor, 24);
            tileSpan.appendChild(previewIcon);
            tileSpan.addEventListener('click', (e: Event) => {
                e.stopPropagation();
                this.parent.notify('applyShapeStyle', { fillColor: style.fillColor, outlineColor: style.outlineColor, textColor: style.textColor });
            });
            firstRowContainer.appendChild(tileSpan);
        });
        shapeStylesContainer.appendChild(firstRowContainer);
        shapeStylesContainer.appendChild(dropdownBtnElement);
        const ul: HTMLElement = this.parent.createElement('ul', { id: id + '_shape_styles_menu', className: 'e-shape-styles-menu' });
        const shapeStylesDdb: DropDownButton = new DropDownButton({
            cssClass: 'e-shape-styles-dropdown',
            target: ul,
            createPopupOnClick: true,
            enableRtl: this.parent.enableRtl,
            close: (): void => focus(this.parent.element),
            beforeOpen: (): void => {
                this.createShapeStylesMenu(ul);
                EventHandler.add(ul, 'keydown', this.closeDropdownPopup, [this, shapeStylesDdb]);
            },
            open: (args: OpenCloseMenuEventArgs): void => {
                this.openHandler(args.element, ul);
                const popup: HTMLElement = args.element.parentElement;
                const containerRect: DOMRect | ClientRect = shapeStylesContainer.getBoundingClientRect();
                const popupRect: DOMRect | ClientRect = popup.getBoundingClientRect();
                popup.style.left = `${popupRect.left - containerRect.width + dropdownBtnElement.offsetWidth}px`;
            },
            beforeClose: (args: BeforeOpenCloseMenuEventArgs): void => {
                if (args.event && closest(args.event.target as Element, '.e-shape-styles-menu')) {
                    args.cancel = true;
                } else {
                    EventHandler.remove(ul, 'keydown', this.closeDropdownPopup);
                    ul.innerHTML = '';
                }
            }
        });
        shapeStylesDdb.createElement = this.parent.createElement;
        shapeStylesDdb.appendTo(dropdownBtnElement);
        return shapeStylesContainer;
    }

    private createShapeStylesMenu(ul: HTMLElement): void {
        ul.innerHTML = '';
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        this.shapeStyleTileConfigs.forEach((rowStyles: Array<{className: string, name: string, key: string, fillColor: string,
            outlineColor: string, textColor: string }>, rowIndex: number): void => {
            const rowLi: HTMLElement = this.parent.createElement('li', {
                id: `ss_row_${rowIndex}`,
                className: 'e-shape-styles-row'
            });
            rowStyles.forEach((style: { className: string, name: string, key: string, fillColor: string, outlineColor: string,
                textColor: string }): void => {
                const tileSpan: HTMLElement = this.parent.createElement('span', {
                    className: `e-shape-style-tile ${style.className}`, attrs: { title: l10n.getConstant(style.key) } });
                const previewIcon: HTMLElement = this.createShapeStylePreviewIcon(style.fillColor, style.outlineColor, style.textColor, 32);
                tileSpan.appendChild(previewIcon);
                tileSpan.addEventListener('click', (e: Event): void => {
                    e.stopPropagation();
                    this.parent.notify('applyShapeStyle', { fillColor: style.fillColor, outlineColor: style.outlineColor, textColor: style.textColor });
                    const dropdownBtn: HTMLElement = document.querySelector('.e-shape-styles-dropdown') as HTMLElement;
                    if (dropdownBtn) {
                        const ddbInstance: DropDownButton = getComponent(dropdownBtn, DropDownButton);
                        if (ddbInstance) { ddbInstance.toggle(); }
                    }
                });
                rowLi.appendChild(tileSpan);
            });
            ul.appendChild(rowLi);
        });
        EventHandler.add(ul, 'keydown', this.menuIconKeyDown.bind(this, 'e-shape-style-tile', 7));
    }

    private createShapesDdb(shapesBtn: HTMLElement): void {
        const ul: HTMLElement = this.parent.createElement(
            'ul', { id: `${this.parent.element.id}_shapes_menu` });
        const shapesDdb: DropDownButton = new DropDownButton({
            iconCss: 'e-icons e-shape-icon',
            cssClass: 'e-shapes-ddb',
            target: ul,
            createPopupOnClick: true,
            enableRtl: this.parent.enableRtl,
            beforeOpen: (): void => {
                this.createShapesMenu(ul, false);
                EventHandler.add(ul, 'keydown', this.closeDropdownPopup, [this, shapesDdb]);
            },
            open: (args: OpenCloseMenuEventArgs): void => {
                this.openHandler(args.element, ul);
                const popup: HTMLElement = args.element.parentElement;
                const sheetPanel: HTMLElement = this.parent.element.querySelector(`#${this.parent.element.id}_sheet_panel`) as HTMLElement;
                if (popup && sheetPanel) {
                    const sheetRect: DOMRect | ClientRect = sheetPanel.getBoundingClientRect();
                    const popupRect: DOMRect | ClientRect = popup.getBoundingClientRect();
                    popup.style.height = '360px';
                    popup.style.minHeight = '360px';
                    const maxHeight: number = sheetRect.height - 20;
                    popup.style.maxHeight = `${Math.max(200, maxHeight)}px`;
                    popup.style.overflowY = 'auto';
                    popup.style.overflowX = 'hidden';
                    if (popupRect.bottom > sheetRect.bottom) {
                        popup.style.maxHeight = `${sheetRect.bottom - popupRect.top - 10}px`;
                    }
                }
            },
            beforeClose: (args: BeforeOpenCloseMenuEventArgs): void => {
                if (args.event && closest(args.event.target as Element, '.e-shapes-menu')) {
                    args.cancel = true;
                } else {
                    EventHandler.remove(ul, 'keydown', this.closeDropdownPopup);
                    ul.innerHTML = '';
                }
            }
        });
        shapesDdb.createElement = this.parent.createElement;
        shapesDdb.appendTo(shapesBtn);
    }

    private closeDropdownPopup(e: KeyboardEvent): void {
        if ((e.altKey && e.keyCode === 38) || e.keyCode === 27) {
            const dropdownObj: DropDownButton = this[1];
            if (dropdownObj) {
                (this[0] as Ribbon).isAltUpClose = e.altKey;
                dropdownObj.toggle();
                focus(dropdownObj.element);
            }
        }
    }

    private createShapePreviewIcon(shapeType: string): HTMLElement {
        const wrapper: HTMLElement = this.parent.createElement('div', { className: 'e-shape-gallery-icon' });
        const svg: SVGSVGElement = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', '14');
        svg.setAttribute('height', '14');
        svg.setAttribute('viewBox', '0 0 14 14');
        svg.setAttribute('overflow', 'visible');
        svg.setAttribute('fill', 'none');
        if (shapeType === 'TextBox') {
            const rect: SVGRectElement = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('x', '1');
            rect.setAttribute('y', '1');
            rect.setAttribute('width', '12');
            rect.setAttribute('height', '12');
            rect.setAttribute('stroke', 'currentColor');
            rect.setAttribute('fill', 'none');
            rect.setAttribute('stroke-width', '0.75');
            svg.appendChild(rect);
            const text: SVGTextElement = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            text.setAttribute('x', '7');
            text.setAttribute('y', '9');
            text.setAttribute('text-anchor', 'middle');
            text.setAttribute('font-size', '8');
            text.setAttribute('font-weight', 'bold');
            text.setAttribute('fill', 'currentColor');
            text.textContent = 'A';
            svg.appendChild(text);
            wrapper.appendChild(svg);
            return wrapper;
        }
        const generator: ShapePathGenerator = ShapeGeometryEngine.getPathGenerator(shapeType);
        if (generator) {
            const path: SVGPathElement = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', generator.getPath(14, 14));
            path.setAttribute('stroke', 'currentColor');
            path.setAttribute('stroke-linejoin', 'round');
            path.setAttribute('stroke-width', '0.75');
            svg.appendChild(path);
        }
        wrapper.appendChild(svg);
        return wrapper;
    }

    private createShapeStylePreviewIcon( fillColor: string, outlineColor: string, textColor: string, size: number = 32 ): HTMLElement {
        const wrapper: HTMLElement = this.parent.createElement('div', { className: 'e-shape-style-preview-icon' });
        const svg: SVGSVGElement = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', size.toString());
        svg.setAttribute('height', size.toString());
        svg.setAttribute('viewBox', '0 0 32 32');
        const rect: SVGRectElement = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        rect.setAttribute('x', '0.5');
        rect.setAttribute('y', '0.5');
        rect.setAttribute('width', '31');
        rect.setAttribute('height', '31');
        rect.setAttribute('rx', '4');
        rect.setAttribute('fill', fillColor);
        rect.setAttribute('stroke', outlineColor);
        svg.appendChild(rect);
        const text: SVGTextElement = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        text.setAttribute('x', '16');
        text.setAttribute('y', '19');
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('font-size', '9');
        text.setAttribute('font-weight', '400');
        text.setAttribute('fill', textColor);
        text.textContent = 'Abc';
        svg.appendChild(text);
        wrapper.appendChild(svg);
        return wrapper;
    }

    private commentDDB(id: string): Element {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        let commentFocus: boolean = false;
        this.commentDdb = new DropDownButton({
            iconCss: 'e-icons e-comment-add',
            cssClass: 'e-comment-ddb',
            content: l10n.getConstant('Comment'),
            enableRtl: this.parent.enableRtl,
            createPopupOnClick: true,
            items: [
                { id: 'cm_add', text: l10n.getConstant('NewComment'), iconCss: 'e-icons e-comment-add' },
                { id: 'cm_show', text: l10n.getConstant('ShowComments'), iconCss: 'e-icons e-multiple-comment' },
                { id: 'cm_prev', text: l10n.getConstant('PreviousComment'), iconCss: 'e-icons e-previous-comment' },
                { id: 'cm_next', text: l10n.getConstant('NextComment'), iconCss: 'e-icons e-next-comment' },
                { id: 'cm_delete', text: l10n.getConstant('DeleteComment'), iconCss: 'e-icons e-close-comment' }
            ],
            beforeItemRender: (args: MenuEventArgs): void => {
                const state: { new: boolean, delete: boolean, prevNext: boolean, isNoteAvail?: boolean } = this.getCommentsState();
                const disable: boolean =
                    (args.item.id === 'cm_add' && (state.new || state.isNoteAvail)) ||
                    (args.item.id === 'cm_delete' && state.delete) ||
                    ((args.item.id === 'cm_prev' || args.item.id === 'cm_next') && state.prevNext);
                if (disable) {
                    args.element.classList.add('e-disabled');
                    args.element.setAttribute('aria-disabled', 'true');
                }
            },
            beforeOpen: (args: BeforeOpenCloseMenuEventArgs): void => {
                args.element.setAttribute('aria-label', l10n.getConstant('Comment'));
            },
            select: (args: MenuEventArgs): void => {
                if (args.element && args.element.classList.contains('e-disabled')) {
                    return;
                }
                switch (args.item.id) {
                case 'cm_add':
                    this.parent.notify(initiateComment, null);
                    commentFocus = true;
                    break;
                case 'cm_show':
                    if ((this.parent as ExtendedSpreadsheet).aIAssistModule &&
                        (this.parent as ExtendedSpreadsheet).aIAssistModule.isAIPaneVisible) {
                        this.parent.notify(showAIAssistPane, { show: false });
                    } else if (this.parent.element.querySelector(`#${this.parent.element.id}_shape-format_panel`)) {
                        this.parent.notify(showShapePane, { show: false });
                    }
                    this.parent.notify(showCommentsPane, { show: !this.parent.spreadsheetCommentModule.isReviewPaneVisible });
                    break;
                case 'cm_prev':
                    this.parent.notify(navigateNextPrevComment, { isNext: false });
                    break;
                case 'cm_next':
                    this.parent.notify(navigateNextPrevComment, { isNext: true });
                    break;
                case 'cm_delete':
                    this.parent.notify(deleteComment, null);
                    break;
                }
                this.commentDdb.element.setAttribute('aria-label', args.item.text);
            },
            close: (): void => {
                if (commentFocus) {
                    getUpdateUsingRaf((): void => this.focusActiveCellComment());
                    commentFocus = false;
                } else {
                    focus(this.parent.element);
                }
            }
        });
        this.commentDdb.createElement = this.parent.createElement;
        this.commentDdb.appendTo(this.parent.createElement('button', { id: id + '_comment', attrs: { 'type': 'button' } }));
        return this.commentDdb.element;
    }

    private getCommentsState(): { new: boolean, delete: boolean, prevNext: boolean, isNoteAvail?: boolean } {
        const sheet: SheetModel = this.parent.getActiveSheet();
        const indexes: number[] = getCellIndexes(sheet.activeCell);
        const cell: CellModel = getCell(indexes[0], indexes[1], sheet);
        const thread: ThreadedCommentModel = cell && cell.comment;
        let hasCellComments: boolean; let isResolved: boolean; let isNoteAvail: boolean;
        if (thread) {
            hasCellComments = true;
            isResolved = thread.isResolved;
        } else {
            isNoteAvail = !!(cell && cell.notes);
        }
        return { new: isResolved, delete: !hasCellComments, prevNext: !this.workbookHasComments(), isNoteAvail: isNoteAvail };
    }

    private workbookHasComments(): boolean {
        const sheets: SheetModel[] = this.parent.sheets;
        for (let i: number = 0; i < sheets.length; i++) {
            const sheet: ExtendedSheet = sheets[i as number] as ExtendedSheet;
            const coll: ExtendedThreadedCommentModel[] = sheet.comments;
            if (Array.isArray(coll) && coll.length > 0) {
                return true;
            }
        }
        return false;
    }

    private focusActiveCellComment(): void {
        let container: HTMLElement = this.parent.element.querySelector('.e-comment-container') as HTMLElement;
        if (!container) {
            container = this.parent.element.querySelector('.e-thread-draft') as HTMLElement;
        }
        if (container) {
            const input: HTMLTextAreaElement = container.querySelector('.e-comment-footer .e-comment-input') as HTMLTextAreaElement;
            if (input) {
                input.focus();
                input.select();
            }
        }
    }

    private getCFDBB(id: string): Element {
        const ul: HTMLElement = this.parent.createElement('ul', { id: id + '_cf_menu' });
        let cfMenu: Menu;
        this.cfDdb = new DropDownButton({
            iconCss: 'e-icons e-conditionalformatting-icon',
            cssClass: 'e-cf-ddb',
            target: ul,
            createPopupOnClick: true,
            enableRtl: this.parent.enableRtl,
            close: (): void => focus(this.parent.element),
            beforeOpen: (args: BeforeOpenCloseMenuEventArgs): void => {
                cfMenu = this.createCFMenu(ul);
                this.tBarDdbBeforeOpen(
                    args.element, cfMenu.items, (this.parent.serviceLocator.getService(locale) as L10n).getConstant('ConditionalFormatting'));
                EventHandler.add(ul, 'keydown', this.closeDropdownPopup, [this, this.cfDdb]);
            },
            open: (args: OpenCloseMenuEventArgs): void => {
                this.openHandler(args.element, ul);
            },
            beforeClose: (args: BeforeOpenCloseMenuEventArgs): void => {
                if (args.event && closest(args.event.target as Element, '.e-cf-menu')) {
                    args.cancel = true;
                } else {
                    EventHandler.remove(ul, 'keydown', this.closeDropdownPopup);
                    if (cfMenu && cfMenu.element) {
                        removeElements(this.spanElements); this.spanElements = [];
                        removeElements(this.iconWrapElements); this.iconWrapElements = [];
                        removeElements(this.iconSetElements); this.iconSetElements = [];
                        removeElements(this.iconSetGroupElement); this.iconSetGroupElement = [];
                        cfMenu.destroy();
                        cfMenu.element.remove();
                    }
                }
            }
        });
        this.cfDdb.createElement = this.parent.createElement;
        this.cfDdb.appendTo(this.parent.createElement('button', { id: id + '_conditionalformatting', attrs: { 'type': 'button' } }));
        return this.cfDdb.element;
    }

    private spanElements: HTMLElement[] = []; // To keep track of dynamically added elements in conditional formatting.
    private iconSetGroupElement: HTMLElement[] = [];
    private iconSetElements: HTMLElement[] = [];
    private iconWrapElements: HTMLElement[] = [];

    private createCFMenu(ul: HTMLElement): Menu {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const isRTL: boolean = this.parent.enableRtl;
        const addIcons: Function = (icons: string[], category: string, appendTo: Element): void => {
            let content: string;
            icons.forEach((icon: string): void => {
                content = l10n.getConstant(icon + category);
                const span: HTMLElement = this.parent.createElement('span', {
                    id: icon + category, className: `e-${icon.toLowerCase()} e-cf-icon`,
                    attrs: { 'title': content, 'aria-label': content, tabindex: '-1' }
                });
                this.spanElements.push(span);
                appendTo.appendChild(span);
            });
        };
        const cfMenu: Menu = new Menu({
            cssClass: 'e-cf-menu',
            enableRtl: isRTL,
            items: [{
                iconCss: 'e-icons e-hlcellrules', text: l10n.getConstant('HighlightCellsRules'),
                items: [{ iconCss: 'e-icons e-greaterthan', id: 'cf_greaterthan_dlg', text: l10n.getConstant('GreaterThan') + '...' },
                    { iconCss: 'e-icons e-lessthan', id: 'cf_lessthan_dlg', text: l10n.getConstant('LessThan') + '...' },
                    { iconCss: 'e-icons e-between', id: 'cf_between_dlg', text: l10n.getConstant('Between') + '...' },
                    { iconCss: 'e-icons e-equalto', id: 'cf_eqaulto_dlg', text: l10n.getConstant('CFEqualTo') + '...' },
                    { iconCss: 'e-icons e-textcontains', id: 'cf_textcontains_dlg', text: l10n.getConstant('TextThatContains') + '...' },
                    { iconCss: 'e-icons e-adateoccuring', id: 'cf_adateoccuring_dlg', text: l10n.getConstant('ADateOccuring') + '...' },
                    { iconCss: 'e-icons e-duplicate', id: 'cf_duplicatevalues_dlg', text: l10n.getConstant('DuplicateValues') + '...' }]
            },
            {
                iconCss: 'e-icons e-topbottomrules', text: l10n.getConstant('TopBottomRules'),
                items: [{ iconCss: 'e-icons e-top10items', id: 'cf_top10items_dlg', text: l10n.getConstant('Top10Items') + '...' },
                    { iconCss: 'e-icons e-top10', id: 'cf_top10_dlg', text: l10n.getConstant('Top10') + ' %...' },
                    { iconCss: 'e-icons e-bottom10items', id: 'cf_bottom10items_dlg', text: l10n.getConstant('Bottom10Items') + '...' },
                    { iconCss: 'e-icons e-bottom10', id: 'cf_bottom10_dlg', text: l10n.getConstant('Bottom10') + ' %...' },
                    { iconCss: 'e-icons e-aboveaverage', id: 'cf_aboveaverage_dlg', text: l10n.getConstant('AboveAverage') + '...' },
                    { iconCss: 'e-icons e-belowaverage', id: 'cf_belowaverage_dlg', text: l10n.getConstant('BelowAverage') + '...' }]
            },
            { iconCss: 'e-icons e-databars', text: l10n.getConstant('DataBars'), items: [{ id: 'db_icons1' }, { id: 'db_icons2' }] },
            { iconCss: 'e-icons e-colorscales', text: l10n.getConstant('ColorScales'), items: [{ id: 'cs_icons1' }, { id: 'cs_icons2' },
                { id: 'cs_icons3' }] },
            { iconCss: 'e-icons e-iconsets', text: l10n.getConstant('IconSets'), items: [{ id: 'is_icons' }] },
            {
                iconCss: 'e-icons e-clearrules', text: l10n.getConstant('ClearRules'),
                items: [{ id: 'cf_cr_cells', text: l10n.getConstant('SelectedCells') },
                    { id: 'cf_cr_sheet', text: l10n.getConstant('EntireSheet') }]
            }],
            orientation: 'Vertical',
            beforeOpen: (args: BeforeOpenCloseMenuEventArgs): void => {
                if (args.parentItem.iconCss === 'e-icons e-databars') {
                    args.element.parentElement.classList.add('e-databars');
                    addIcons(['Blue', 'Green', 'Red'], 'DataBar', args.element.firstChild);
                    addIcons(['Orange', 'LightBlue', 'Purple'], 'DataBar', args.element.lastChild);
                    this.cfDatabarKeydownHandler = this.menuIconKeyDown.bind(this, 'e-cf-icon', 3);
                    EventHandler.add(args.element, 'keydown', this.cfDatabarKeydownHandler);
                } else if (args.parentItem.iconCss === 'e-icons e-colorscales') {
                    args.element.parentElement.classList.add('e-colorscales');
                    addIcons(['GYR', 'RYG', 'GWR', 'RWG'], 'ColorScale', args.element.firstChild);
                    addIcons(['BWR', 'RWB', 'WR', 'RW'], 'ColorScale', args.element.querySelector('#cs_icons2'));
                    addIcons(['GW', 'WG', 'GY', 'YG'], 'ColorScale', args.element.lastChild);
                    this.cfColorscaleKeydownHandler = this.menuIconKeyDown.bind(this, 'e-cf-icon', 4);
                    EventHandler.add(args.element, 'keydown', this.cfColorscaleKeydownHandler);
                } else if (args.parentItem.iconCss === 'e-icons e-iconsets') {
                    args.element.parentElement.classList.add('e-iconsets');
                    const iconSetGroup: HTMLElement = this.parent.createElement('div', { id: 'is', className: 'e-is' });
                    this.iconSetGroupElement.push(iconSetGroup);
                    const iconSets: { hdr?: string, cont?: { key: string, cls: string, count: number, id?: string }[] }[] = [
                        { hdr: 'Directional' }, {
                            cont: [
                                { cls: '3arrows', key: 'ThreeArrowsColor', id: 'ThreeArrows', count: 3 },
                                { cls: '3arrowsgray', key: 'ThreeArrowsGray', count: 3 },
                                { cls: '3triangles', key: 'ThreeTriangles', count: 3 },
                                { cls: '4arrowsgray', key: 'FourArrowsGray', count: 4 },
                                { cls: '4arrows', key: 'FourArrowsColor', id: 'FourArrows', count: 4 },
                                { cls: '5arrowsgray', key: 'FiveArrowsGray', count: 5 },
                                { cls: '5arrows', key: 'FiveArrowsColor', id: 'FiveArrows', count: 5 }
                            ]
                        },
                        { hdr: 'Shapes' }, {
                            cont: [
                                { cls: '3trafficlights', key: 'ThreeTrafficLights1', count: 3 },
                                { cls: '3rafficlights2', key: 'ThreeTrafficLights2', count: 3 },
                                { cls: '3signs', key: 'ThreeSigns', count: 3 },
                                { cls: '4trafficlights', key: 'FourTrafficLights', count: 4 },
                                { cls: '4redtoblack', key: 'RedToBlack', id: 'FourRedToBlack', count: 4 }
                            ]
                        },
                        { hdr: 'Indicators' }, {
                            cont: [
                                { cls: '3symbols', key: 'ThreeSymbols1', id: 'ThreeSymbols', count: 3 },
                                { cls: '3symbols2', key: 'ThreeSymbols2', count: 3 },
                                { cls: '3flags', key: 'ThreeFlags', count: 3 }
                            ]
                        },
                        { hdr: 'Ratings' }, {
                            cont: [
                                { cls: '3stars', key: 'ThreeStars', count: 3 },
                                { cls: '4rating', key: 'FourRatings', id: 'FourRating', count: 4 },
                                { cls: '5quarters', key: 'FiveQuarters', count: 5 },
                                { cls: '5rating', key: 'FiveRatings', id: 'FiveRating', count: 5 },
                                { cls: '5boxes', key: 'FiveBoxes', count: 5 }
                            ]
                        }];
                    let iconSetEle: HTMLElement; let iconWrap: HTMLElement; let cultureText: string; let countIdx: number;
                    iconSets.forEach((iconSet:
                    { hdr?: string, cont?: { key: string, cls: string, count: number }[] }, index: number): void => {
                        iconSetEle = this.parent.createElement('div', { id: `is${index + 1}`, className: `e-is${index + 1}` });
                        this.iconSetElements.push(iconSetEle);
                        if (iconSet.hdr) {
                            iconSetEle.innerText = l10n.getConstant(iconSet.hdr);
                        } else {
                            iconSet.cont.forEach((icon: { key: string, cls: string, count: number, id?: string }): void => {
                                cultureText = l10n.getConstant(icon.key);
                                iconWrap =
                                    this.parent.createElement('div', {
                                        id: icon.id || icon.key, className: `e-${icon.cls} e-is-wrapper`,
                                        attrs: { title: cultureText, 'aria-label': cultureText, tabindex: '-1' }
                                    });
                                this.iconWrapElements.push(iconWrap);
                                for (countIdx = 0; countIdx < icon.count; countIdx++) {
                                    const span: HTMLElement = this.createElement('span', `e-${icon.cls}-${countIdx + 1} e-iconsetspan`);
                                    this.spanElements.push(span);
                                    iconWrap.appendChild(span);
                                }
                                iconSetEle.appendChild(iconWrap);
                            });
                        }
                        iconSetGroup.appendChild(iconSetEle);
                    });
                    args.element.firstChild.appendChild(iconSetGroup);
                    this.insertSeriesKeydownHandler = this.menuIconKeyDown.bind(this, 'e-is-wrapper', 0);
                    EventHandler.add(args.element, 'keydown', this.insertSeriesKeydownHandler);
                }
            },
            select: this.cfSelected.bind(this),
            beforeItemRender: (args: MenuEventArgs): void => {
                if (args.item.id.includes('db_icons') || args.item.id.includes('cs_icons') || args.item.id === 'is_icons') {
                    args.element.removeAttribute('tabindex');
                }
            },
            beforeClose: (args: BeforeOpenCloseMenuEventArgs): void => {
                const cfIcons: boolean = ['e-icons e-databars', 'e-icons e-colorscales', 'e-icons e-iconsets'].indexOf(
                    args.parentItem.iconCss) > -1;
                args.cancel = args.event && (args.event as KeyboardEvent).keyCode === 37 && cfIcons;
                if (cfIcons && !args.cancel) {
                    if (args.parentItem.iconCss === 'e-icons e-databars' && this.cfDatabarKeydownHandler) {
                        EventHandler.remove(args.element, 'keydown', this.cfDatabarKeydownHandler);
                        this.cfDatabarKeydownHandler = null;
                    } else if (args.parentItem.iconCss === 'e-icons e-colorscales' && this.cfColorscaleKeydownHandler) {
                        EventHandler.remove(args.element, 'keydown', this.cfColorscaleKeydownHandler);
                        this.cfColorscaleKeydownHandler = null;
                    } else if (args.parentItem.iconCss === 'e-icons e-iconsets' && this.insertSeriesKeydownHandler) {
                        EventHandler.remove(args.element, 'keydown', this.insertSeriesKeydownHandler);
                        this.insertSeriesKeydownHandler = null;
                    }
                }
            }
        });
        cfMenu.createElement = this.parent.createElement;
        cfMenu.appendTo(ul);
        ul.classList.add('e-ul');
        return cfMenu;
    }

    private menuIconKeyDown(iconCls: string, rowWiseCount?: number, e?: KeyboardEvent): void {
        let index: number; let icons: HTMLElement[] = [];
        if (!e) {
            index = 0;
            icons = [].slice.call(document.querySelectorAll(`.${iconCls}`));
        } else if (e.keyCode === 40 || e.keyCode === 39 || e.keyCode === 38 || e.keyCode === 37) {
            e.preventDefault();
            icons = [].slice.call(document.querySelectorAll(`.${iconCls}`));
            index = icons.indexOf(e.target as HTMLElement);
            if (index === -1) {
                index = 0;
            } else if (e.keyCode === 39) {
                index++;
                if (index === icons.length) {
                    index = 0;
                }
            } else if (e.keyCode === 37) {
                index--;
                if (index === -1) {
                    index = icons.length - 1;
                }
            } else if (!iconCls.includes('e-menu-icon')) {
                let totalIcons: number = icons.length; let firstIndexes: number[]; let secIndexes: number[];
                if (!rowWiseCount) {
                    rowWiseCount = 2;
                    if (e.keyCode === 40) {
                        firstIndexes = [6, 11, 14, 19]; secIndexes = [5, 10, 13];
                    } else {
                        firstIndexes = [7, 12, 15]; secIndexes = [8, 13, 16];
                    }
                    totalIcons--;
                }
                if (e.keyCode === 40) {
                    if (index === totalIcons - 1) {
                        index = 0;
                    } else {
                        index += firstIndexes && firstIndexes.indexOf(index) > -1 ? 1 :
                            (secIndexes && secIndexes.indexOf(index) > -1 ? 3 : rowWiseCount);
                        if (firstIndexes) {
                            totalIcons++;
                        }
                        if (index >= totalIcons) {
                            index = (index - totalIcons) + 1;
                        }
                    }
                } else {
                    if (index === 0) {
                        index = totalIcons - 1;
                    } else {
                        index -= firstIndexes && firstIndexes.indexOf(index) > -1 ? 1 :
                            (secIndexes && secIndexes.indexOf(index) > -1 ? 3 : rowWiseCount);
                        if (index < 0) {
                            index = firstIndexes ? totalIcons : (totalIcons + index) - 1;
                        }
                    }
                }
            }
        }
        if (icons[index as number]) {
            focus(icons[index as number]);
        }
    }

    private createElement(tag: string, className: string ): HTMLElement {
        return this.parent.createElement(tag, { className: className });
    }

    private getBordersDBB(id: string): Element {
        const ul: HTMLElement = this.parent.createElement('ul', { id: id + '_borders_menu' });
        this.cPickerEle = this.parent.createElement('input', { id: `${id}_cell_border_color`, attrs: { 'type': 'color' } });
        this.parent.element.appendChild(this.cPickerEle);
        this.colorPicker = new ColorPicker({
            cssClass: 'e-border-colorpicker',
            mode: 'Palette',
            inline: true,
            enableRtl: this.parent.enableRtl,
            locale: this.parent.locale,
            beforeTileRender: (args: PaletteTileEventArgs): void => {
                args.element.tabIndex = -1;
            },
            change: (args: ColorPickerEventArgs): void => {
                const border: string[] = this.border.split(' '); border[2] = args.currentValue.hex;
                this.border = border.join(' ');
            }
        });
        this.colorPicker.createElement = this.parent.createElement;
        this.colorPicker.appendTo(this.cPickerEle);
        let bordersMenu: Menu;
        this.bordersDdb = new DropDownButton({
            iconCss: 'e-icons e-bottom-borders',
            cssClass: 'e-borders-ddb',
            target: ul,
            createPopupOnClick: true,
            enableRtl: this.parent.enableRtl,
            beforeOpen: (args: BeforeOpenCloseMenuEventArgs): void => {
                bordersMenu = this.createBorderMenu(ul);
                this.tBarDdbBeforeOpen(
                    args.element, bordersMenu.items, (this.parent.serviceLocator.getService(locale) as L10n).getConstant('Borders'), 1);
                EventHandler.add(ul, 'keydown', this.closeDropdownPopup, [this, this.bordersDdb]);
            },
            open: (): void => focus(ul),
            beforeClose: (args: BeforeOpenCloseMenuEventArgs): void => {
                if (args.event && closest(args.event.target as Element, '.e-borders-menu')) {
                    args.cancel = true;
                } else {
                    EventHandler.remove(ul, 'keydown', this.closeDropdownPopup);
                    bordersMenu.destroy();
                    this.ddbBeforeClose(args);
                    if (!args.event) { this.isKeyClose = !this.isAltUpClose; }
                }
            },
            close: (): void => {
                this.isAltUpClose = false;
                if (this.isMouseClose || this.isKeyClose) {
                    this.ddbClose();
                } else {
                    focus(this.bordersDdb.element);
                }
            }
        });
        this.bordersDdb.createElement = this.parent.createElement;
        this.bordersDdb.appendTo(this.parent.createElement('button', { id: id + '_borders', attrs: { 'type': 'button' } }));
        return this.bordersDdb.element;
    }

    private createBorderMenu(ul: HTMLElement): Menu {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const id: string = this.parent.element.id;
        const keydownOnBorderColor: Function = (e: KeyboardEvent): void => {
            const target: HTMLElement = e.target as HTMLElement;
            if (e.keyCode === 27 || (e.keyCode === 13 && (target.classList.contains('e-apply') || target.classList.contains('e-cancel')))) {
                const borderColor: HTMLElement = document.getElementById(`${id}_border_bordercolor`);
                if (borderColor) {
                    borderColor.classList.remove('e-selected');
                    if (e.keyCode === 27) {
                        const cancelBtn: HTMLElement = document.querySelector('.e-border-color.e-popup-open .e-cancel');
                        if (cancelBtn) {
                            cancelBtn.click();
                        }
                    }
                }
            }
        };
        const bordersMenu: Menu = new Menu({
            cssClass: 'e-borders-menu',
            enableRtl: this.parent.enableRtl,
            items: [{ iconCss: 'e-icons e-top-borders', text: l10n.getConstant('TopBorders'), id: `${id}_border_topborders` }, {
                iconCss: 'e-icons e-left-borders',
                text: l10n.getConstant('LeftBorders'), id: `${id}_border_leftborders`
            }, { iconCss: 'e-icons e-right-borders', text: l10n.getConstant('RightBorders'), id: `${id}_border_rightborders` }, {
                iconCss: 'e-icons e-bottom-borders', text: l10n.getConstant('BottomBorders'), id: `${id}_border_bottomborders`
            }, {
                iconCss: 'e-icons e-all-borders', text:
                    l10n.getConstant('AllBorders'), id: `${id}_border_allborders`
            }, { iconCss: 'e-icons e-horizontal-borders', text: l10n.getConstant('HorizontalBorders'), id: `${id}_border_horizontalborders` }, {
                iconCss: 'e-icons e-vertical-borders', text: l10n.getConstant('VerticalBorders'), id: `${id}_border_verticalborders`
            }, {
                iconCss: 'e-icons e-outside-borders',
                text: l10n.getConstant('OutsideBorders'), id: `${id}_border_outsideborders`
            }, { iconCss: 'e-icons e-inside-borders', text: l10n.getConstant('InsideBorders'), id: `${id}_border_insideborders` },
            { iconCss: 'e-icons e-no-borders', text: l10n.getConstant('NoBorders'), id: `${id}_border_noborders` }, { separator: true }, {
                text:
                    l10n.getConstant('BorderColor'), items: [{ id: `${id}_border_colors` }], id: `${id}_border_bordercolor`
            }, {
                text: l10n.getConstant('BorderStyle'), items: [
                    { iconCss: 'e-icons e-selected-icon', id: `${id}_1px` }, { id: `${id}_2px` },
                    { id: `${id}_3px` }, { id: `${id}_dashed` },
                    { id: `${id}_dotted` }, { id: `${id}_double` }], id: `${id}_border_borderstyle`
            }],
            orientation: 'Vertical',
            beforeOpen: (args: BeforeOpenCloseMenuEventArgs): void => {
                if (args.parentItem.id === `${id}_border_bordercolor`) {
                    this.colorPicker.refresh();
                    const cPickerWrapper: HTMLElement = this.colorPicker.element.parentElement;
                    args.element.firstElementChild.appendChild(cPickerWrapper);
                    cPickerWrapper.style.display = 'inline-block';
                    args.element.parentElement.style.visibility = 'hidden';
                    args.element.parentElement.classList.add('e-border-color');
                    args.element.firstElementChild.removeAttribute('tabindex');
                    EventHandler.add(cPickerWrapper, 'keydown', keydownOnBorderColor, this);
                } else {
                    args.element.classList.add('e-border-style');
                    args.element.parentElement.style.visibility = 'hidden';
                }
            },
            beforeClose: (args: BeforeOpenCloseMenuEventArgs): void => {
                if (args.event && args.parentItem.id === `${id}_border_bordercolor`) {
                    if (!closest(args.event.target as Element, '.e-border-colorpicker') ||
                        closest(args.event.target as Element, '.e-apply') || closest(args.event.target as Element, '.e-cancel')) {
                        this.colorPicker = <ColorPicker>getComponent(this.cPickerEle, 'colorpicker');
                        if (this.colorPicker.mode === 'Picker') { this.colorPicker.mode = 'Palette'; this.colorPicker.dataBind(); }
                        const cPickerWrapper: HTMLElement = this.colorPicker.element.parentElement;
                        cPickerWrapper.style.display = '';
                        this.parent.element.appendChild(cPickerWrapper);
                        EventHandler.remove(cPickerWrapper, 'keydown', keydownOnBorderColor);
                    } else {
                        args.cancel = true;
                    }
                }
            },
            onOpen: (args: OpenCloseMenuEventArgs): void => {
                const popup: HTMLElement = args.element.parentElement as HTMLElement;
                const popupRect: ClientRect = popup.getBoundingClientRect();
                if (!this.parent.enableRtl) {
                    const parentMenu: HTMLElement = document.getElementById(id + '_borders_menu') as HTMLElement;
                    const parentRect: ClientRect = parentMenu && parentMenu.getBoundingClientRect();
                    if (parentRect && popupRect.right <= parentRect.left) {
                        const leftSideGap: number = Math.round(parentRect.left - popupRect.right);
                        if (leftSideGap > 0) {
                            popup.style.left = `${parseInt(popup.style.left || '0', 10) + leftSideGap}px`;
                        }
                    }
                }
                if (args.parentItem.id === `${id}_border_bordercolor`) {
                    popup.style.overflow = 'visible';
                    if (Browser.isDevice) {
                        const spreadsheetRect: ClientRect = this.parent.element.getBoundingClientRect();
                        const overflowBottom: number = (popupRect.top + popupRect.height)
                            - (spreadsheetRect.top + spreadsheetRect.height);
                        if (overflowBottom > 0) {
                            const docTop: number = popupRect.top + window.scrollY;
                            const spreadsheetTop: number = spreadsheetRect.top + window.scrollY;
                            let newTop: number = docTop - overflowBottom;
                            newTop = Math.max(spreadsheetTop, newTop);
                            getUpdateUsingRaf((): void => {
                                const newTopPx: string = `${newTop}px`;
                                if (popup.style.top !== newTopPx) {
                                    popup.style.top = newTopPx;
                                }
                                popup.style.visibility = 'visible';
                            });
                        }
                        else {
                            popup.style.visibility = 'visible';
                        }
                    } else {
                        popup.style.visibility = 'visible';
                    }
                    const colorPalatte: HTMLElement = args.element.querySelector('.e-color-palette .e-palette');
                    if (colorPalatte) {
                        focus(colorPalatte);
                    }
                } else {
                    popup.style.visibility = 'visible';
                }
            },
            onClose: (): void => focus(bordersMenu.element),
            select: (args: MenuEventArgs): void => {
                this.borderSelected(args, bordersMenu);
            }
        });
        bordersMenu.createElement = this.parent.createElement;
        bordersMenu.appendTo(ul);
        ul.classList.add('e-ul');
        return bordersMenu;
    }

    private cfSelected(args: MenuEventArgs): void {
        const sheet: SheetModel = this.parent.getActiveSheet();
        if (args.item.id.includes('_dlg')) {
            this.parent.notify(renderCFDlg, { action: args.item.text });
        } else {
            const isCFIcons: boolean = args.item.id.includes('icons');
            if (isCFIcons || args.item.id === 'cf_cr_cells' || args.item.id === 'cf_cr_sheet') {
                if (isCFIcons) {
                    const trgt: Element = args.event.target as Element;
                    const cfArgs: CFArgs = <CFArgs>{
                        cfModel: { type: trgt.id || trgt.parentElement.id, range: sheet.selectedRange },
                        isAction: true
                    };
                    this.parent.notify(setCFRule, cfArgs);
                    if (cfArgs.isReadOnlyBlocked) {
                        this.parent.notify(readonlyAlert, null);
                    }
                } else if (args.item.id === 'cf_cr_cells') {
                    if (isReadOnlyCells(this.parent, getSwapRange(getRangeIndexes(sheet.selectedRange)))) {
                        this.parent.notify(readonlyAlert, null);
                        return;
                    }
                    this.parent.notify(clearCFRule, <CFArgs>{ range: sheet.selectedRange, isAction: true });
                } else if (args.item.id === 'cf_cr_sheet') {
                    if (isReadOnlyCells(this.parent, getSwapRange(getRangeIndexes(sheet.selectedRange)))) {
                        this.parent.notify(readonlyAlert, null);
                        return;
                    }
                    this.parent.conditionalFormat = null;
                    this.parent.notify(clearCFRule, <CFArgs>{ isAction: true });
                }
            }
        }
        if (args.item && (!args.item.items || !args.item.items.length)) {
            this.cfDdb.toggle();
        }
    }

    private borderSelected(args: MenuEventArgs, bordersMenu: Menu): void {
        this.bordersDdb.element.setAttribute('aria-label', args.item.text);
        const id: string = this.parent.element.id;
        if (args.item.items.length || args.item.id === `${id}_border_colors`) { return; }
        if (!args.item.text) {
            const border: string[] = this.border.split(' ');
            const prevStyleId: string = border[1] === 'solid' ? `${id}_${border[0]}` : `${id}_${border[1]}`;
            if (prevStyleId === args.item.id) { return; }
            if (args.item.id === `${id}_1px` || args.item.id === `${id}_2px` || args.item.id === `${id}_3px`) {
                border[0] = args.item.id.split(`${id}_`)[1]; border[1] = 'solid';
            } else {
                border[1] = args.item.id.split(`${id}_`)[1];
                border[0] = border[1] === 'double' ? '3px' : '1px';
            }
            this.border = border.join(' ');
            (bordersMenu.items[12].items as MenuItemModel[]).forEach((item: MenuItemModel): void => {
                if (item.id === prevStyleId) { item.iconCss = null; }
                if (item.id === args.item.id) { item.iconCss = 'e-icons e-selected-icon'; }
            });
            bordersMenu.setProperties({ 'items': bordersMenu.items }, true);
            return;
        }
        this.isMouseClose = !!args.event && (args.event as Event).type !== 'keyup';
        this.bordersDdb.toggle();
        this.parent.showSpinner();
        switch (args.item.id) {
        case `${id}_border_topborders`:
            this.parent.notify(setCellFormat, { style: { borderTop: this.border }, onActionUpdate: true });
            break;
        case `${id}_border_leftborders`:
            this.parent.notify(setCellFormat, { style: { borderLeft: this.border }, onActionUpdate: true });
            break;
        case `${id}_border_rightborders`:
            this.parent.notify(setCellFormat, { style: { borderRight: this.border }, onActionUpdate: true });
            break;
        case `${id}_border_bottomborders`:
            this.parent.notify(setCellFormat, { style: { borderBottom: this.border }, onActionUpdate: true });
            break;
        case `${id}_border_allborders`:
            this.parent.notify(setCellFormat, { style: { border: this.border }, onActionUpdate: true });
            break;
        case `${id}_border_horizontalborders`:
            this.parent.notify(setCellFormat, { style: { border: this.border }, onActionUpdate: true, borderType: 'Horizontal' });
            break;
        case `${id}_border_verticalborders`:
            this.parent.notify(setCellFormat, { style: { border: this.border }, onActionUpdate: true, borderType: 'Vertical' });
            break;
        case `${id}_border_outsideborders`:
            this.parent.notify(setCellFormat, { style: { border: this.border }, onActionUpdate: true, borderType: 'Outer' });
            break;
        case `${id}_border_insideborders`:
            this.parent.notify(setCellFormat, { style: { border: this.border }, onActionUpdate: true, borderType: 'Inner' });
            break;
        case `${id}_border_noborders`:
            this.parent.notify(setCellFormat, { style: { border: '' }, onActionUpdate: true });
            break;
        }
        this.parent.hideSpinner();
    }

    private getFontNameDDB(id: string): Element {
        const fontNameBtn: HTMLElement = this.parent.createElement(
            'button', { id: id + '_font_name', attrs: { 'type': 'button' }, className: 'e-ss-ddb' });
        const fontBtnText: HTMLElement = this.parent.createElement('span', { className: 'e-tbar-btn-text' });
        fontBtnText.innerText = 'Calibri';
        fontNameBtn.appendChild(fontBtnText);
        this.fontNameDdb = new DropDownButton({
            cssClass: 'e-font-family',
            items: this.getFontFamilyItems(),
            createPopupOnClick: true,
            enableRtl: this.parent.enableRtl,
            select: (args: MenuEventArgs): void => {
                if (this.parent.isEdit || this.parent.isShapeTextEdit) {
                    this.parent.notify(editOperation, { action: 'richTextFormat', fontFamily: args.item.text as FontFamily });
                    fontNameBtn.setAttribute('aria-label', args.item.text);
                    // Update the dropdown content to reflect the selection
                    this.refreshFontNameSelection(args.item.text as string);
                    return;
                }
                const eventArgs: SetCellFormatArgs = { style: { fontFamily: args.item.text as FontFamily }, onActionUpdate: true };
                const selectedShape: HTMLElement = this.parent.element.querySelector('.e-ss-overlay-active.e-ss-shape');
                if (selectedShape) {
                    this.parent.notify('applyShapeTextStyle', {
                        style: { fontFamily: args.item.text as FontFamily }
                    });
                } else {
                    this.parent.notify(setCellFormat, eventArgs);
                }
                fontNameBtn.setAttribute('aria-label', args.item.text);
                if (!eventArgs.cancel) { this.refreshFontNameSelection(eventArgs.style.fontFamily); }
            },
            beforeOpen: (args: BeforeOpenCloseMenuEventArgs): void => {
                this.tBarDdbBeforeOpen(
                    args.element, args.items, (this.parent.serviceLocator.getService(locale) as L10n).getConstant(('Font')));
            },
            beforeClose: this.ddbBeforeClose.bind(this),
            close: this.ddbClose.bind(this)
        });
        this.fontNameDdb.createElement = this.parent.createElement;
        this.fontNameDdb.appendTo(fontNameBtn);
        return fontNameBtn;
    }

    private getBtn(id: string, name: string, text: string, bindEvent: boolean = true): Element {
        const btnObj: Button = new Button({
            iconCss: `e-icons e-${name}-icon`, cssClass: 'e-flat',
            isToggle: true, enableRtl: this.parent.enableRtl
        });
        btnObj.createElement = this.parent.createElement;
        btnObj.appendTo(this.parent.createElement('button', { id: `${id}_${name}`, attrs: { 'aria-label': text, 'type': 'button' } }));
        if (bindEvent) {
            const handler: (e: Event) => void = this.toggleBtnClicked.bind(this) as (e: Event) => void;
            switch (name) {
            case 'bold':
                this.boldBtnClickHandler = handler;
                btnObj.element.addEventListener('click', this.boldBtnClickHandler);
                break;
            case 'italic':
                this.italicBtnClickHandler = handler;
                btnObj.element.addEventListener('click', this.italicBtnClickHandler);
                break;
            case 'line-through':
                this.lineThruBtnClickHandler = handler;
                btnObj.element.addEventListener('click', this.lineThruBtnClickHandler);
                break;
            case 'underline':
                this.underlineBtnClickHandler = handler;
                btnObj.element.addEventListener('click', this.underlineBtnClickHandler);
                break;
            case 'sub':
                this.subscriptBtnClickHandler = handler;
                btnObj.element.addEventListener('click', this.subscriptBtnClickHandler);
                break;
            case 'super':
                this.superscriptBtnClickHandler = handler;
                btnObj.element.addEventListener('click', this.superscriptBtnClickHandler);
                break;
            }
        }
        return btnObj.element;
    }
    private pendingNoteFocus: boolean = false;
    private isMouseClose: boolean = false;
    private isKeyClose: boolean = false;
    private isAltUpClose: boolean = false;
    private ddbBeforeClose(args: { event?: Event }): void {
        if (args.event) {
            this.isMouseClose = (args.event as MouseEvent).type !== 'keydown';
            const keyEvt: KeyboardEvent = args.event as KeyboardEvent;
            this.isKeyClose = !this.isMouseClose && keyEvt.keyCode !== 9 &&
            !(keyEvt.altKey && keyEvt.keyCode === 38);
        }
    }
    private ddbClose(): void {
        if (this.isMouseClose || this.isKeyClose) { this.focusSheet(); }
        this.isMouseClose = false;
        this.isKeyClose = false;
    }
    private focusSheet(): void {
        getUpdateUsingRaf((): void => {
            if (this.parent && !this.parent.isEdit && !this.parent.element.querySelector('.e-dialog.e-popup-open')) {
                focus(this.parent.element);
            }
        });
    }
    private notesDDB(id: string): Element {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        this.notesDdb = new DropDownButton({
            iconCss: 'e-icons e-notes',
            cssClass: 'e-notes-ddb',
            content: l10n.getConstant('Notes'),
            enableRtl: this.parent.enableRtl,
            items: [],
            createPopupOnClick: true,
            beforeOpen: (args: BeforeOpenCloseMenuEventArgs): void => {
                this.refreshSelected(this.notesDdb, args.element, 'iconCss');
                args.element.setAttribute('aria-label', l10n.getConstant('Notes'));
                const sheet: SheetModel = this.parent.getActiveSheet();
                const cellIndexes: number[] = getCellIndexes(sheet.activeCell);
                const cell: CellModel = getCell(cellIndexes[0], cellIndexes[1], sheet);
                if (cell && cell.notes) {
                    this.notesDdb.items = [
                        { id: 'nt_edit', text: l10n.getConstant('EditNote'), iconCss: 'e-icons e-edit-notes' },
                        { id: 'nt_delete', text: l10n.getConstant('DeleteNote'), iconCss: 'e-icons e-delete-notes' },
                        { id: 'nt_show', text: l10n.getConstant('ShowHideNote'), iconCss: 'e-icons e-notes' },
                        { id: 'nt_prev', text: l10n.getConstant('PreviousNote'), iconCss: 'e-icons e-previous-note' },
                        { id: 'nt_next', text: l10n.getConstant('NextNote'), iconCss: 'e-icons e-next-note' },
                        { id: 'nt_showall', text: l10n.getConstant('ShowAllNotes'), iconCss: 'e-icons e-all-notes' }
                    ];
                } else if (cell && cell.comment) {
                    this.notesDdb.items = [
                        { id: 'nt_prev', text: l10n.getConstant('PreviousNote'), iconCss: 'e-icons e-previous-note' },
                        { id: 'nt_next', text: l10n.getConstant('NextNote'), iconCss: 'e-icons e-next-note' },
                        { id: 'nt_showall', text: l10n.getConstant('ShowAllNotes'), iconCss: 'e-icons e-all-notes' }
                    ];
                } else {
                    this.notesDdb.items = [
                        { id: 'nt_add', text: l10n.getConstant('AddNote'), iconCss: 'e-icons e-add-notes' },
                        { id: 'nt_prev', text: l10n.getConstant('PreviousNote'), iconCss: 'e-icons e-previous-note' },
                        { id: 'nt_next', text: l10n.getConstant('NextNote'), iconCss: 'e-icons e-next-note' },
                        { id: 'nt_showall', text: l10n.getConstant('ShowAllNotes'), iconCss: 'e-icons e-all-notes' }
                    ];
                }
                this.notesDdb.dataBind();
            },
            beforeItemRender: (args: MenuEventArgs): void => {
                if (this.parent.getActiveSheet().isProtected && (args.item.id === 'nt_add' || args.item.id === 'nt_edit'
                    || args.item.id === 'nt_delete')) {
                    args.element.classList.add('e-disabled');
                }
            },
            select: (args: MenuEventArgs): void => {
                this.pendingNoteFocus = false;
                switch (args.item.text) {
                case l10n.getConstant('AddNote'):
                    this.parent.notify(addNote, null);
                    this.pendingNoteFocus = true;
                    break;
                case l10n.getConstant('EditNote'):
                    this.parent.notify(editNote, null);
                    this.pendingNoteFocus = true;
                    break;
                case l10n.getConstant('DeleteNote'):
                    this.parent.notify(deleteNote, { rowIndex: null, columnIndex: null, isDeleteFromMenu: true });
                    break;
                case l10n.getConstant('ShowHideNote'):
                    this.parent.notify(showHideNote, null);
                    break;
                case l10n.getConstant('NextNote'):
                    this.parent.notify(navigateNextPrevNote, { isNext: true });
                    break;
                case l10n.getConstant('PreviousNote'):
                    this.parent.notify(navigateNextPrevNote, { isNext: false });
                    break;
                case l10n.getConstant('ShowAllNotes'):
                    this.parent.notify(showAllNotes, null);
                    break;
                }
                this.notesDdb.element.setAttribute('aria-label', args.item.text);
            },
            beforeClose: this.ddbBeforeClose.bind(this),
            close: (): void => {
                if (this.pendingNoteFocus) {
                    getUpdateUsingRaf(() => {
                        this.focusActiveCellNote();
                        this.pendingNoteFocus = false;
                    });
                    this.isMouseClose = false;
                } else {
                    this.ddbClose();
                }
            }
        });
        this.notesDdb.createElement = this.parent.createElement;
        this.notesDdb.appendTo(
            this.parent.createElement('button', { id: id + '_notes', attrs: { 'type': 'button' }, className: 'e-ss-ddb' }));
        return this.notesDdb.element;
    }
    private focusActiveCellNote(): void {
        const sheet: ExtendedSheet = this.parent.getActiveSheet() as ExtendedSheet;
        const indexes: number[] = getCellIndexes(sheet.activeCell);
        const notes: ExtendedNoteModel[] = (sheet.notes || []);
        const note: ExtendedNoteModel = notes.find((n: ExtendedNoteModel) => n.rowIdx === indexes[0] && n.colIdx === indexes[1]);
        if (!note) { return; }
        const noteContainerId: string = `e-note-container-${note.id}`;
        const noteEl: HTMLElement = document.getElementById(noteContainerId) as HTMLElement;
        if (noteEl) {
            noteEl.focus();
        }
    }
    private datavalidationDDB(id: string): Element {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        let direction: SortOrder;
        this.datavalidationDdb = new DropDownButton({
            cssClass: 'e-datavalidation-ddb',
            iconCss: 'e-datavalidation-icon e-icons',
            content: l10n.getConstant('DataValidation'),
            enableRtl: this.parent.enableRtl,
            items: [
                { text: l10n.getConstant('DataValidation') },
                { text: l10n.getConstant('HighlightInvalidData') },
                { text: l10n.getConstant('ClearHighlight') },
                { text: l10n.getConstant('ClearValidation') }],
            createPopupOnClick: true,
            beforeOpen: (args: BeforeOpenCloseMenuEventArgs): void => {
                this.refreshSelected(this.datavalidationDdb, args.element, 'iconCss');
                args.element.setAttribute('aria-label', l10n.getConstant('DataValidation'));
            },
            select: (args: MenuEventArgs): void => {
                switch (args.item.text) {
                case l10n.getConstant('DataValidation'):
                    this.parent.notify(initiateDataValidation, null);
                    break;
                case l10n.getConstant('HighlightInvalidData'):
                    this.parent.notify(invalidData, {});
                    break;
                case l10n.getConstant('ClearHighlight'):
                    this.parent.notify(invalidData, { isRemoveHighlight: true });
                    break;
                case l10n.getConstant('ClearValidation'):
                    this.parent.notify(removeDataValidation, { isAction: true });
                    break;
                default:
                    direction = args.item.text === l10n.getConstant('SortAscending') ? 'Ascending' : 'Descending';
                    this.parent.notify(applySort, { sortOptions: { sortDescriptors: { order: direction } } });
                    break;
                }
                this.datavalidationDdb.element.setAttribute('aria-label', args.item.text);
            },
            beforeClose: this.ddbBeforeClose.bind(this),
            close: this.ddbClose.bind(this)
        });
        this.datavalidationDdb.createElement = this.parent.createElement;
        this.datavalidationDdb.appendTo(
            this.parent.createElement('button', { id: id + '_datavalidation', attrs: { 'type': 'button' }, className: 'e-ss-ddb' }));
        return this.datavalidationDdb.element;
    }

    private getTextAlignDDB(id: string): Element {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        this.textAlignDdb = new DropDownButton({
            cssClass: 'e-align-ddb',
            iconCss: 'e-icons e-left-icon',
            items: [{ iconCss: 'e-icons e-left-icon' }, { iconCss: 'e-icons e-center-icon' }, { iconCss: 'e-icons e-right-icon' },
                { iconCss: 'e-icons e-justify-icon' }
            ],
            beforeItemRender: this.alignItemRender.bind(this),
            createPopupOnClick: true,
            enableRtl: this.parent.enableRtl,
            beforeOpen: (args: BeforeOpenCloseMenuEventArgs): void => {
                this.refreshSelected(this.textAlignDdb, args.element, 'iconCss');
                args.element.setAttribute('aria-label', l10n.getConstant('HorizontalAlignment'));
            },
            select: (args: MenuEventArgs): void => {
                const eventArgs: SetCellFormatArgs = {
                    style: { textAlign: args.item.iconCss.split(' e-')[1].split('-icon')[0] as TextAlign }, onActionUpdate: true
                };
                this.parent.notify(setCellFormat, eventArgs);
                if (!eventArgs.cancel) {
                    this.textAlignDdb.iconCss = `e-icons e-${eventArgs.style.textAlign}-icon`; this.textAlignDdb.dataBind();
                }
                this.textAlignDdb.element.setAttribute(
                    'aria-label', (l10n.getConstant('HorizontalAlignment') + ' ' + l10n.getConstant('Align' + this.getAlignText(args))));
            },
            beforeClose: this.ddbBeforeClose.bind(this),
            close: this.ddbClose.bind(this)
        });
        this.textAlignDdb.createElement = this.parent.createElement;
        this.textAlignDdb.appendTo(
            this.parent.createElement('button', { id: id + '_text_align', attrs: { 'type': 'button' }, className: 'e-ss-ddb' }));
        return this.textAlignDdb.element;
    }

    private getVerticalAlignDDB(id: string): Element {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        this.verticalAlignDdb = new DropDownButton({
            cssClass: 'e-align-ddb',
            iconCss: 'e-icons e-bottom-icon',
            items: [{ iconCss: 'e-icons e-top-icon' }, { iconCss: 'e-icons e-middle-icon' }, { iconCss: 'e-icons e-bottom-icon' }],
            beforeItemRender: this.alignItemRender.bind(this),
            createPopupOnClick: true,
            enableRtl: this.parent.enableRtl,
            beforeOpen: (args: BeforeOpenCloseMenuEventArgs): void => {
                this.refreshSelected(this.verticalAlignDdb, args.element, 'iconCss');
                args.element.setAttribute('aria-label', l10n.getConstant('VerticalAlignment'));
            },
            select: (args: MenuEventArgs): void => {
                const eventArgs: SetCellFormatArgs = {
                    style: { verticalAlign: args.item.iconCss.split(' e-')[1].split('-icon')[0] as VerticalAlign }, onActionUpdate: true
                };
                this.parent.notify(setCellFormat, eventArgs);
                if (!eventArgs.cancel) {
                    this.verticalAlignDdb.iconCss = `e-icons e-${eventArgs.style.verticalAlign}-icon`; this.verticalAlignDdb.dataBind();
                }
                this.verticalAlignDdb.element.setAttribute(
                    'aria-label', (l10n.getConstant('VerticalAlignment') + ' ' + l10n.getConstant('Align' + this.getAlignText(args))));
            },
            beforeClose: this.ddbBeforeClose.bind(this),
            close: this.ddbClose.bind(this)
        });
        this.verticalAlignDdb.createElement = this.parent.createElement;
        this.verticalAlignDdb.appendTo(
            this.parent.createElement('button', { id: id + '_vertical_align', attrs: { 'type': 'button' }, className: 'e-ss-ddb' }));
        return this.verticalAlignDdb.element;
    }

    private getMergeSplitBtn(id: string): Element {
        this.parent.element.appendChild(this.parent.createElement('button', { id: id + '_merge', attrs: { 'type': 'button' } }));
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        this.mergeSplitBtn = new SplitButton({
            cssClass: 'e-merge-ddb',
            iconCss: 'e-icons e-merge-icon',
            createPopupOnClick: true,
            enableRtl: this.parent.enableRtl,
            items: [{ text: l10n.getConstant('MergeAll'), id: `${id}_merge_all` }, { text: l10n.getConstant('MergeHorizontally'), id:
                `${id}_merge_horizontally` }, { text: l10n.getConstant('MergeVertically'), id: `${id}_merge_vertically` },
            { separator: true, id: `${id}_merge_separator` }, { text: l10n.getConstant('Unmerge'), id: `${id}_unmerge` }],
            select: this.mergeSelectHandler.bind(this),
            click: (args: BtnClickEventArgs): void => {
                args.element.setAttribute('aria-label', l10n.getConstant('MergeCells'));
                if (args.element.classList.contains('e-active')) {
                    this.unMerge();
                } else {
                    this.merge(`${this.parent.element.id}_merge_all`);
                }
                this.focusSheet();
            },
            created: (): void => {
                const mergeCellTitle: string = l10n.getConstant('MergeCells');
                this.mergeSplitBtn.element.title = mergeCellTitle;
                this.mergeSplitBtn.element.setAttribute('aria-label', mergeCellTitle);
                (this.mergeSplitBtn.element.nextElementSibling as HTMLButtonElement).title = l10n.getConstant('SelectMergeType');
            },
            beforeOpen: (args: MenuEventArgs) => args.element.setAttribute('aria-label', l10n.getConstant('MergeCells')),
            beforeClose: (args: MenuEventArgs): void => { this.ddbBeforeClose(args); },
            close: (): void => { this.ddbClose(); }
        });
        this.mergeSplitBtn.createElement = this.parent.createElement;
        this.mergeSplitBtn.appendTo('#' + id + '_merge');
        return this.mergeSplitBtn.element.parentElement;
    }

    private mergeSelectHandler(args: MenuEventArgs): void {
        if (args.item.id === `${this.parent.element.id}_unmerge`) {
            this.unMerge();
        } else {
            this.merge(args.item.id);
        }
        this.mergeSplitBtn.element.setAttribute('aria-label', args.item.text);
    }

    private unMerge(args?: { range: string }): void {
        const sheet: SheetModel = this.parent.getActiveSheet();
        const indexes: number[] = getSwapRange(getRangeIndexes(sheet.selectedRange));
        this.parent.showSpinner();
        const selectedRange: string = sheet.selectedRange;
        const mergeCollection: number[][] = [];
        for (let i: number = indexes[0]; i <= indexes[2]; i++) {
            for (let j: number = indexes[1]; j <= indexes[3]; j++) {
                const cell: CellModel = getCell(i, j, sheet);
                if (cell && (cell.rowSpan > 1 || cell.colSpan > 1)) {
                    const mergeArgs: MergeArgs = { range: [i, j, i, j] };
                    this.parent.notify(mergedRange, mergeArgs);
                    mergeCollection.push(mergeArgs.range as number[]);
                }
            }
        }
        const mergeObj: MergeArgs = {
            merge: false, range: args ? (args.range || selectedRange) : selectedRange,
            isAction: true, refreshRibbon: true, type: 'All'
        };
        if (mergeCollection.length > 0) {
            mergeObj.mergeCollection = mergeCollection;
        }
        this.parent.notify(setMerge, mergeObj);
        this.toggleActiveState(false);
        this.parent.hideSpinner();
    }

    private merge(itemId: string): void {
        const sheet: SheetModel = this.parent.getActiveSheet();
        const indexes: number[] = getSwapRange(getRangeIndexes(sheet.selectedRange));
        let cell: CellModel;
        let isDataPresent: boolean;
        const isMergeAll: boolean = itemId.includes('merge_all');
        for (let i: number = indexes[0]; i <= indexes[2]; i++) {
            for (let j: number = indexes[1]; j <= indexes[3]; j++) {
                if (i === indexes[0] && j === indexes[1] && isMergeAll) { continue; }
                if (i === indexes[0] && itemId.includes('merge_vertically')) { continue; }
                if (j === indexes[1] && itemId.includes('_merge_horizontally')) { continue; }
                cell = getCell(i, j, sheet) || {};
                if (cell.value || cell.formula) { isDataPresent = true; }
            }
        }
        if (!isDataPresent) {
            this.performMerge(itemId);
            if (isMergeAll) {
                this.toggleActiveState(true);
            }
            return;
        }
        const dialogInst: Dialog = this.parent.serviceLocator.getService(dialog) as Dialog;
        dialogInst.show({
            width: 450, isModal: true, showCloseIcon: true,
            cssClass: 'e-merge-alert-dlg', enableRtl: this.parent.enableRtl,
            content: (this.parent.serviceLocator.getService(locale) as L10n).getConstant('MergeCellsAlert'),
            beforeOpen: (args: BeforeOpenEventArgs): void => {
                const dlgArgs: DialogBeforeOpenEventArgs = {
                    dialogName: 'MergeAlertDialog',
                    element: args.element, target: args.target, cancel: args.cancel
                };
                this.parent.trigger('dialogBeforeOpen', dlgArgs);
                if (dlgArgs.cancel) {
                    args.cancel = true;
                } else {
                    focus(this.parent.element);
                }
            },
            buttons: [{
                buttonModel: { content: (this.parent.serviceLocator.getService(locale) as L10n).getConstant('Ok'), isPrimary: true },
                click: (): void => {
                    dialogInst.hide();
                    this.performMerge(itemId);
                    if (isMergeAll) {
                        this.toggleActiveState(true);
                    }
                }
            }]
        });
    }

    private performMerge(itemId: string): void {
        const id: string = this.parent.element.id;
        this.parent.showSpinner();
        switch (itemId) {
        case `${id}_merge_all`:
            this.parent.notify(setMerge, <MergeArgs>{ merge: true, range: this.parent.getActiveSheet().selectedRange,
                type: 'All', isAction: true, refreshRibbon: true });
            break;
        case `${id}_merge_horizontally`:
            this.parent.notify(setMerge, <MergeArgs>{ merge: true, range: this.parent.getActiveSheet().selectedRange,
                type: 'Horizontally', isAction: true });
            break;
        case `${id}_merge_vertically`:
            this.parent.notify(setMerge, <MergeArgs>{ merge: true, range: this.parent.getActiveSheet().selectedRange,
                type: 'Vertically', isAction: true });
            break;
        }
        this.parent.hideSpinner();
    }

    private getSortFilterDDB(id: string): Element {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const isRTL: boolean = this.parent.enableRtl;
        let direction: SortOrder;
        this.sortingDdb = new DropDownButton({
            cssClass: 'e-sort-filter-ddb',
            iconCss: 'e-icons e-sort-filter-icon',
            items: [
                { text: l10n.getConstant('SortAscending'), iconCss: 'e-icons e-sort-asc' },
                { text: l10n.getConstant('SortDescending'), iconCss: 'e-icons e-sort-desc' },
                { text: l10n.getConstant('CustomSort') + '...', iconCss: 'e-icons e-sort-custom' },
                { separator: true },
                { text: l10n.getConstant('Filter'), iconCss: 'e-icons e-filter-apply', id: id + '_applyfilter' },
                { text: l10n.getConstant('ClearAllFilter'), iconCss: 'e-icons e-filter-clear', id: id + '_clearfilter' },
                { text: l10n.getConstant('ReapplyFilter'), iconCss: 'e-icons e-filter-reapply', id: id + '_reapplyfilter' }],
            createPopupOnClick: true,
            enableRtl: isRTL,
            beforeItemRender: (args: MenuEventArgs): void => {
                const eventArgs: { [key: string]: boolean } = { isFiltered: false, isClearAll: true };
                this.parent.notify(getFilteredColumn, eventArgs);
                if (!this.parent.allowSorting && (args.item.text === l10n.getConstant('SortAscending') ||
                    args.item.text === l10n.getConstant('SortDescending') || args.item.text === (l10n.getConstant('CustomSort') + '...'))) {
                    args.element.classList.add('e-disabled');
                }
                if (!this.parent.allowFiltering && args.item.text === (l10n.getConstant('Filter'))) {
                    args.element.classList.add('e-disabled');
                }
                if (args.item.id === id + '_clearfilter' || args.item.id === id + '_reapplyfilter') {
                    if (!eventArgs.isFiltered) {
                        args.element.classList.add('e-disabled');
                    } else {
                        args.element.classList.remove('e-disabled');
                    }
                }
            },
            beforeOpen: (args: BeforeOpenCloseMenuEventArgs): void => {
                this.refreshSelected(this.sortingDdb, args.element, 'iconCss');
                args.element.setAttribute(
                    'aria-label', (this.parent.serviceLocator.getService(locale) as L10n).getConstant('SortAndFilter'));
            },
            select: (args: MenuEventArgs): void => {
                const prevSort: SortCollectionModel[] = [];
                switch (args.item.text) {
                case l10n.getConstant('Filter'):
                    this.parent.notify(initiateFilterUI, {});
                    break;
                case l10n.getConstant('ClearAllFilter'):
                    this.parent.notify(clearFilter, { isAction: true });
                    break;
                case l10n.getConstant('ReapplyFilter'):
                    this.parent.notify(reapplyFilter, null);
                    break;
                case l10n.getConstant('CustomSort') + '...':
                    this.parent.notify(initiateCustomSort, null);
                    break;
                default:
                    direction = args.item.text === l10n.getConstant('SortAscending') ? 'Ascending' : 'Descending';
                    if (this.parent.sortCollection) {
                        for (let i: number = this.parent.sortCollection.length - 1; i >= 0; i--) {
                            if (this.parent.sortCollection[i as number] &&
                                this.parent.sortCollection[i as number].sheetIndex === this.parent.activeSheetIndex) {
                                prevSort.push(this.parent.sortCollection[i as number]);
                                this.parent.sortCollection.splice(i, 1);
                            }
                        }
                    }
                    this.parent.notify(updateSortCollection, { sortOptions: { sortDescriptors: { order: direction } } });
                    this.parent.notify(applySort, { sortOptions: { sortDescriptors: { order: direction } }, previousSort: prevSort });
                    break;
                }
                this.sortingDdb.element.setAttribute('aria-label', args.item.text);
            },
            beforeClose: this.ddbBeforeClose.bind(this),
            close: this.ddbClose.bind(this)
        });
        this.sortingDdb.createElement = this.parent.createElement;
        this.sortingDdb.appendTo(
            this.parent.createElement('button', { id: id + '_sorting', attrs: { 'type': 'button' }, className: 'e-ss-ddb' }));
        return this.sortingDdb.element;
    }

    private getFindBtn(id: string): HTMLElement {
        const findToolbtn: HTMLElement = this.parent.createElement(
            'button', { id: id + '_findbtn', attrs:
            { 'type': 'button', 'aria-label':
            (this.parent.serviceLocator.getService(locale) as L10n).getConstant('FindReplaceTooltip') } }) as HTMLElement;
        this.findDdb = new Button({
            cssClass: 'e-spreadsheet-find-ddb e-flat', iconCss: 'e-icons e-search-icon',
            enableRtl: this.parent.enableRtl
        });
        this.findDdb.createElement = this.parent.createElement;
        this.findDdb.appendTo(findToolbtn);
        findToolbtn.onclick = (e: MouseEvent): void => {
            this.parent.notify(findToolDlg, { event: e });
        };
        return this.findDdb.element;
    }
    private getClearDDB(id: string): Element {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        this.clearDdb = new DropDownButton({
            cssClass: 'e-clear-ddb',
            iconCss: 'e-icons e-clear-icon',
            items: [
                { text: l10n.getConstant('ClearAll'), id: id + '_Clear All' },
                { text: l10n.getConstant('ClearFormats'), id: id + '_Clear Formats' },
                { text: l10n.getConstant('ClearContents'), id: id + '_Clear Contents' },
                { text: l10n.getConstant('ClearHyperlinks'), id: id + '_Clear Hyperlinks' }],
            createPopupOnClick: true,
            enableRtl: this.parent.enableRtl,
            beforeOpen: (args: MenuEventArgs): void => {
                args.element.setAttribute('aria-label', (this.parent.serviceLocator.getService(locale) as L10n).getConstant('Clear'));
            },
            beforeItemRender: (args: MenuEventArgs): void => {
                const sheet: SheetModel = this.parent.getActiveSheet();
                const indexes: number[] = getSwapRange(getRangeIndexes(sheet.selectedRange));
                if (sheet.isProtected && sheet.protectSettings.formatCells && args.item.id !== id + '_Clear Formats' && (args.item.id === id + '_Clear Hyperlinks' || isLockedCells(this.parent, indexes))) {
                    args.element.classList.add('e-disabled');
                    args.element.setAttribute('aria-disabled', 'true');
                }
            },
            select: (args: MenuEventArgs): void => {
                this.parent.notify(clearViewer, { options: { type: args.item.id.replace(id + '_', '') }, isAction: true });
                this.clearDdb.element.setAttribute('aria-label', args.item.text);
            },
            beforeClose: this.ddbBeforeClose.bind(this),
            close: this.ddbClose.bind(this)
        });
        this.clearDdb.createElement = this.parent.createElement;
        this.clearDdb.appendTo(
            this.parent.createElement('button', { id: id + '_clear', attrs: { 'type': 'button' }, className: 'e-ss-ddb' }));
        return this.clearDdb.element;
    }

    private ribbonCreated(): void {
        const text: string = this.parent.serviceLocator.getService<L10n>(locale).getConstant('CollapseToolbar');
        attributes(
            this.ribbon.element.querySelector('.e-drop-icon'), { 'role': 'button', 'tabindex': '-1', 'title': text, 'aria-label': text });
        if (this.ribbon.toolbarObj) {
            this.ribbon.toolbarObj.allowKeyboard = this.parent.enableKeyboardNavigation;
            this.ribbon.toolbarObj.dataBind();
        }
    }

    private alignItemRender(args: MenuEventArgs): void {
        args.element.title = (this.parent.serviceLocator.getService(locale) as L10n).getConstant('Align' + this.getAlignText(args));
    }
    private getAlignText(args: MenuEventArgs): string {
        const text: string = args.item.iconCss.split(' e-')[1].split('-icon')[0];
        return text[0].toUpperCase() + text.slice(1, text.length);
    }
    private toggleBtnClicked(e: MouseEvent | KeyboardEvent): void {
        const target: Element = closest(e.target as Element, '.e-btn');
        const parentId: string = this.parent.element.id; const id: string = target.id;
        let property: string = setCellFormat; let value: string;
        let defaultModel: CellStyleModel; let activeModel: CellStyleModel; let eventArgs: SetCellFormatArgs; let key: string;
        switch (id) {
        case `${parentId}_bold`:
            if (this.parent.isEdit || this.parent.isShapeTextEdit) {
                this.parent.notify(editOperation, { action: 'richTextFormat', fontWeight: target.classList.contains('e-active') ? 'bold' : 'normal' });
                return;
            }
            defaultModel = { fontWeight: 'normal' }; activeModel = { fontWeight: 'bold' }; key = 'fontWeight';
            break;
        case `${parentId}_italic`:
            if (this.parent.isEdit || this.parent.isShapeTextEdit) {
                this.parent.notify(editOperation, { action: 'richTextFormat', fontStyle: target.classList.contains('e-active') ? 'italic' : 'normal' });
                return;
            }
            defaultModel = { fontStyle: 'normal' }; activeModel = { fontStyle: 'italic' }; key = 'fontStyle';
            break;
        case `${parentId}_line-through`:
            if (this.parent.isEdit || this.parent.isShapeTextEdit) {
                let textDecoration: string = 'none';
                if (target.classList.contains('e-active')) {
                    textDecoration = 'line-through';
                    const underlineBtn: Element | null = document.getElementById(`${parentId}_underline`);
                    if (underlineBtn && underlineBtn.classList.contains('e-active')) {
                        textDecoration = 'underline line-through';
                    }
                }
                this.parent.notify(editOperation, { action: 'richTextFormat', textDecoration: textDecoration });
                return;
            }
            property = textDecorationUpdate; defaultModel = { textDecoration: 'line-through' }; activeModel = defaultModel;
            break;
        case `${parentId}_underline`:
            if (this.parent.isEdit || this.parent.isShapeTextEdit) {
                let textDecoration: string = 'none';
                if (target.classList.contains('e-active')) {
                    textDecoration = 'underline';
                    const lineThroughBtn: Element | null = document.getElementById(`${parentId}_line-through`);
                    if (lineThroughBtn && lineThroughBtn.classList.contains('e-active')) {
                        textDecoration = 'underline line-through';
                    }
                }
                this.parent.notify(editOperation, { action: 'richTextFormat', textDecoration: textDecoration });
                return;
            }
            property = textDecorationUpdate; defaultModel = { textDecoration: 'underline' }; activeModel = defaultModel;
            break;
        case `${parentId}_sub`:
            if (this.parent.isEdit || this.parent.isShapeTextEdit) {
                this.parent.notify(editOperation, { action: 'richTextFormat', verticalAlign: 'sub' });
                return;
            }
            key = 'sub';
            break;
        case `${parentId}_super`:
            if (this.parent.isEdit || this.parent.isShapeTextEdit) {
                this.parent.notify(editOperation, { action: 'richTextFormat', verticalAlign: 'super' });
                return;
            }
            key = 'super';
            break;
        }
        // Check if a shape is selected before applying cell formatting
        const selectedShape: HTMLElement = this.parent.element.querySelector('.e-ss-overlay-active.e-ss-shape');
        if (selectedShape) {
            property = 'applyShapeTextStyle';
        }
        if (target.classList.contains('e-active')) {
            value = activeModel[`${key}`];
            eventArgs = { style: activeModel, onActionUpdate: true };
            this.parent.notify(property, eventArgs);
            if (eventArgs.cancel) { target.classList.remove('e-active'); }
        } else {
            value = defaultModel[`${key}`];
            eventArgs = { style: defaultModel, onActionUpdate: true };
            this.parent.notify(property, eventArgs);
            if (eventArgs.cancel) { target.classList.add('e-active'); }
        }
        if (!eventArgs.cancel && value !== eventArgs.style[`${key}`]) {
            this.refreshToggleBtn(getCellIndexes(this.parent.getActiveSheet().activeCell));
        }
        this.focusSheet();
    }

    private getCellStyleValue(cssProp: string, indexes: number[]): string {
        const cell: CellModel = getCell(indexes[0], indexes[1], this.parent.getActiveSheet());
        let value: string = this.parent.cellStyle[`${cssProp}`];
        if (cell && cell.style && cell.style[`${cssProp}`]) {
            value = cell.style[`${cssProp}`];
        }
        return value;
    }
    private refreshSelected(inst: DropDownButton, element: HTMLElement, key: string, itemKey: string = key): void {
        for (let i: number = 0; i < inst.items.length; i++) {
            if (inst.items[i as number][`${itemKey}`] === inst[`${key}`]) {
                element.children[i as number].classList.add('e-selected'); break;
            }
        }
    }
    private expandCollapseHandler(args: ExpandCollapseEventArgs): void {
        const target: HTMLElement = this.ribbon.element.querySelector('.e-drop-icon') as HTMLElement;
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        if (args.expanded) {
            target.title = l10n.getConstant('CollapseToolbar');
            target.setAttribute('aria-label', l10n.getConstant('ExpandToolbar'));
        } else {
            target.title = l10n.getConstant('ExpandToolbar');
            target.setAttribute('aria-label', l10n.getConstant('CollapseToolbar'));
        }
        this.parent.setPanelSize();
    }

    private getNumFormatDdbItems(id: string): ItemModel[] {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        return [
            { id: id + '_General', text: l10n.getConstant('General') },
            { id: id + '_Number', text: l10n.getConstant('Number') },
            { id: id + '_Currency', text: l10n.getConstant('Currency') },
            { id: id + '_Accounting', text: l10n.getConstant('Accounting') },
            { id: id + '_ShortDate', text: l10n.getConstant('ShortDate') },
            { id: id + '_LongDate', text: l10n.getConstant('LongDate') },
            { id: id + '_Time', text: l10n.getConstant('Time') },
            { id: id + '_Percentage', text: l10n.getConstant('Percentage') },
            { id: id + '_Fraction', text: l10n.getConstant('Fraction') },
            { id: id + '_Scientific', text: l10n.getConstant('Scientific') },
            { id: id + '_Text', text: l10n.getConstant('Text') },
            { id: id + '_Custom', text: l10n.getConstant('Custom')}
        ];
    }
    private getFontFamilyItems(): ItemModel[] {
        return [{ text: 'Arial' }, { text: 'Arial Black' }, { text: 'Axettac Demo' }, { text: 'Batang' }, { text: 'Book Antiqua' },
            { text: 'Calibri', iconCss: 'e-icons e-selected-icon' }, { text: 'Comic Sans MS' }, { text: 'Courier' }, { text: 'Courier New' },
            { text: 'Din Condensed' }, { text: 'Georgia' }, { text: 'Helvetica' }, { text: 'Helvetica New' }, { text: 'Roboto' },
            { text: 'Tahoma' }, { text: 'Times New Roman' }, { text: 'Verdana' }];
    }

    private renderCustomFormatDialog(defaultFormats: string[], localizedFormats: string[]): void {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const dummyDiv: HTMLElement = this.parent.createElement('div');
        const dialogCont: HTMLElement = this.parent.createElement('div', { className: 'e-custom-dialog' });
        const dialogBtn: HTMLElement = this.parent.createElement('button', { className: 'e-btn', attrs: { 'type': 'button' } });
        dialogBtn.innerText = l10n.getConstant('Apply');
        const sampleDiv: HTMLElement = this.parent.createElement('div', { className: 'e-custom-sample' });
        sampleDiv.innerText = l10n.getConstant('CustomFormatTypeList') + ':';
        const inputButtondiv: HTMLElement = this.parent.createElement('div', { className: 'e-input-button' });
        const inputElem: HTMLInputElement = this.parent.createElement(
            'input', {className: 'e-input e-dialog-input', attrs: { 'type': 'text', 'name': 'input', 'spellcheck': 'false',
                'placeholder': l10n.getConstant('CustomFormatPlaceholder') }});
        const listviewCont: HTMLElement = this.parent.createElement('div', {className: 'e-custom-listview'});
        const customFormatDialog: Dialog = this.parent.serviceLocator.getService(dialog) as Dialog;
        const listview: ListView = new ListView({
            dataSource: localizedFormats,
            enableRtl: this.parent.enableRtl,
            select: (args: SelectEventArgs) => {
                // Listview trim the front and end spaces, so we are taking the textContent from selected element instead of using text.
                inputElem.value = args.item.textContent;
                if (args.event && args.event.type === 'keydown' && args.item) {
                    (args.item as HTMLElement).focus();
                }
            }
        });
        inputButtondiv.appendChild(inputElem);
        inputButtondiv.appendChild(dialogBtn);
        dialogCont.appendChild(inputButtondiv);
        dialogCont.appendChild(sampleDiv);
        dialogCont.appendChild(listviewCont);
        listview.appendTo(listviewCont);
        if (localizedFormats[4] !== defaultFormats[4]) {
            const listItems: HTMLCollectionOf<Element> = listview.element.getElementsByClassName('e-list-text');
            for (let idx: number = 0, len: number = listItems.length; idx < len; idx++) {
                if (listItems[idx as number].textContent !== localizedFormats[idx as number]) {
                    listItems[idx as number].textContent = localizedFormats[idx as number];
                }
            }
        }
        const applyBtnClickHandler: () => void = () => {
            const format: string = inputElem.value;
            const formatIdx: number = localizedFormats.indexOf(format);
            let defaultFormat: string;
            if (formatIdx > -1) {
                defaultFormat = defaultFormats[formatIdx as number];
            } else {
                defaultFormat = convertToDefaultFormat(this.parent, format);
            }
            const applyArgs: { format: string; range: string; cancel?: boolean } = {
                format: defaultFormat,
                range: this.parent.getActiveSheet().selectedRange
            };
            this.parent.notify(applyNumberFormat, applyArgs);
            if (!applyArgs.cancel) {
                this.refreshNumFormatSelection(
                    getTypeFromFormat(defaultFormat, true), this.parent.getActiveSheet(), l10n, defaultFormat);
                this.parent.notify(
                    localizedFormatAction, <LocalizedFormatActionArgs>{ action: 'addToCustomFormats', format, defaultFormat });
            }
            customFormatDialog.hide();
            if (this.parent.showAggregate) {
                this.parent.notify(showAggregate, {});
            }
            if (this.customFormatDialogHandlers.applyBtnClickHandler) {
                dialogBtn.removeEventListener('click', this.customFormatDialogHandlers.applyBtnClickHandler);
                this.customFormatDialogHandlers.applyBtnClickHandler = null;
            }
            if (this.customFormatDialogHandlers.inputChangeHandler) {
                inputElem.removeEventListener('input', this.customFormatDialogHandlers.inputChangeHandler);
                this.customFormatDialogHandlers.inputChangeHandler = null;
            }
        };
        this.customFormatDialogHandlers.applyBtnClickHandler = applyBtnClickHandler;
        dialogBtn.addEventListener('click', applyBtnClickHandler);
        const inputChangeHandler: () => void = () => {
            const selectedList: SelectedItem = <SelectedItem>listview.getSelectedItems();
            if (selectedList) {
                listview.unselectItem();
            }
        };
        this.customFormatDialogHandlers.inputChangeHandler = inputChangeHandler;
        inputElem.addEventListener('input', inputChangeHandler);
        customFormatDialog.show({
            header: l10n.getConstant('CustomFormat'),
            cssClass: 'e-custom-format-dlg',
            height: this.parent.cssClass.indexOf('e-bigger') > -1 ? 502 : 480,
            width: 440,
            isModal: true,
            showCloseIcon: true,
            content: dialogCont,
            footerTemplate: dummyDiv,
            enableRtl: this.parent.enableRtl,
            beforeOpen: (beforeOpenArgs: BeforeOpenEventArgs): void => {
                const dlgArgs: DialogBeforeOpenEventArgs = {
                    dialogName: 'CustomNumberFormatDlg',
                    element: beforeOpenArgs.element, target: beforeOpenArgs.target, cancel: beforeOpenArgs.cancel
                };
                this.parent.trigger('dialogBeforeOpen', dlgArgs);
                if (dlgArgs.cancel) {
                    beforeOpenArgs.cancel = true;
                } else {
                    const sheet: SheetModel = this.parent.getActiveSheet();
                    const actCell: number[] = getCellIndexes(sheet.activeCell);
                    const cell: CellModel = getCell(actCell[0], actCell[1], sheet);
                    if (cell && cell.format) {
                        const formatIdx: number = defaultFormats.indexOf(cell.format);
                        listview.selectItem(listview.element.getElementsByClassName('e-list-item')[formatIdx as number]);
                    }
                    focus(this.parent.element);
                }
            }
        });
    }

    private tBarDdbBeforeOpen(element: HTMLElement, items: MenuItemModel[], targetLabel?: string, separatorCount: number = 0): void {
        const viewportHeight: number = this.parent.viewport.height;
        let actualHeight: number = (parseInt(getComputedStyle(element.firstElementChild).height, 10) * (items.length - separatorCount)) +
            (parseInt(getComputedStyle(element).paddingTop, 10) * 2);
        if (separatorCount) {
            const separatorStyle: CSSStyleDeclaration = getComputedStyle(element.querySelector('.e-separator'));
            actualHeight += (separatorCount * (parseInt(separatorStyle.borderBottomWidth, 10) + (parseInt(
                separatorStyle.marginTop, 10) * 2)));
        }
        if (actualHeight > viewportHeight) {
            element.style.height = `${viewportHeight}px`; element.style.overflowY = 'auto';
        } else {
            if (element.style.height) { element.style.height = ''; element.style.overflowY = ''; }
        }
        element.setAttribute('aria-label', targetLabel);
    }

    private numDDBOpen(args: OpenCloseMenuEventArgs): void {
        this.numPopupWidth = 0;
        const elemList: NodeListOf<Element> = args.element.querySelectorAll('span.e-numformat-preview-text');
        for (let i: number = 0, len: number = elemList.length; i < len; i++) {
            const eleTextContent: string = elemList[i as number].textContent;
            if (eleTextContent.endsWith(' ')) {
                elemList[i as number].textContent = eleTextContent.trim();
            }
            if (this.numPopupWidth < (elemList[i as number] as HTMLElement).offsetWidth) {
                this.numPopupWidth = (elemList[i as number] as HTMLElement).offsetWidth;
            }
        }
        const popWidth: number = this.numPopupWidth + 160;
        (document.querySelector('.e-numformat-ddb.e-dropdown-popup') as HTMLElement).style.width = `${popWidth}px`;
    }

    private previewNumFormat(args: MenuEventArgs): void {
        if (args.item.id.includes('_Custom')) {
            return;
        }
        const numElem: HTMLElement = this.parent.createElement(
            'div', { className: 'e-numformat-text', styles: 'width:100%', innerHTML: args.element.innerHTML });
        args.element.innerHTML = '';
        const sheet: SheetModel = this.parent.getActiveSheet();
        const cellIndex: number[] = getCellIndexes(sheet.activeCell);
        const cell: CellModel = getCell(cellIndex[0], cellIndex[1], sheet, false, true);
        if (!isNullOrUndefined(cell.value) || cell.value !== '') {
            const format: string = getFormatFromType(args.item.id.split(this.parent.element.id + '_')[1] as NumberFormatType);
            const eventArgs: NumberFormatArgs = { type: args.item.text, formattedText: '', value: cell.value, format: format,
                cell: { value: cell.value, format: format, formula: cell.formula }, skipFormatCheck: isImported(this.parent) };
            this.parent.notify(getFormattedCellObject, eventArgs);
            const previewElem: HTMLElement = this.parent.createElement(
                'span', { className: 'e-numformat-preview-text', styles: `float:${this.parent.enableRtl ? 'left' : 'right'};` });
            previewElem.innerText = eventArgs.formattedText;
            numElem.appendChild(previewElem);
        }
        args.element.appendChild(numElem);
    }

    private refreshRibbonContent(activeTab: number): void {
        if (!this.ribbon) { return; }
        if (isNullOrUndefined(activeTab)) { activeTab = this.ribbon.selectedTab; }
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const sheet: SheetModel = this.parent.getActiveSheet();
        const cellIndexes: number[] = getCellIndexes(sheet.activeCell);
        switch (this.ribbon.items[activeTab as number].header.text) {
        case l10n.getConstant('Home'):
            if (this.parent.isEdit) {
                this.refreshHomeTabContentInEdit();
            } else {
                this.refreshHomeTabContent(cellIndexes);
            }
            break;
        case l10n.getConstant('Insert'): {
            if (sheet.isProtected) {
                if (sheet.protectSettings.insertLink &&
                    !isLocked(getCell(cellIndexes[0], cellIndexes[1], sheet), getColumn(sheet, cellIndexes[1]))) {
                    this.enableToolbarItems([{
                        tab: l10n.getConstant('Insert'),
                        items: [`${this.parent.element.id}_hyperlink`], enable: true
                    }]);
                } else {
                    this.enableToolbarItems([{
                        tab: l10n.getConstant('Insert'),
                        items: [`${this.parent.element.id}_hyperlink`], enable: false
                    }]);
                }
            }
            break;
        }
        case l10n.getConstant('Formulas'):
            if (sheet.isProtected) {
                if (!isLocked(getCell(cellIndexes[0], cellIndexes[1], sheet), getColumn(sheet, cellIndexes[1]))) {
                    this.enableToolbarItems([{
                        tab: l10n.getConstant('Formulas'),
                        items: [`${this.parent.element.id}_insert_function`], enable: true
                    }]);
                } else {
                    this.enableToolbarItems([{
                        tab: l10n.getConstant('Formulas'),
                        items: [`${this.parent.element.id}_insert_function`], enable: false
                    }]);
                }
            }
            break;
        case l10n.getConstant('Data'):
            this.refreshDataTabContent(activeTab);
            break;
        case l10n.getConstant('View'):
            this.refreshViewTabContent(activeTab);
            break;
        }
    }

    private refreshHomeTabContent(indexes: number[]): void {
        if (!isNullOrUndefined(document.getElementById(this.parent.element.id + '_number_format'))) {
            this.numFormatDDB = getComponent(document.getElementById(this.parent.element.id + '_number_format'), DropDownButton);
        }
        const sheet: SheetModel = this.parent.getActiveSheet();
        const actCell: number[] = getCellIndexes(sheet.activeCell);
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const cell: CellModel = getCell(actCell[0], actCell[1], sheet, false, true);
        const type: string = getTypeFromFormat(cell.format || 'General', true);
        this.refreshNumFormatSelection(type, sheet, l10n, cell.format);
        if (sheet.isProtected && this.parent.enableClipboard &&
            ((this.parent as unknown as { clipboardModule?: Object }).clipboardModule as unknown as { copiedInfo?: Object }).copiedInfo) {
            this.parent.notify(enableToolbarItems, [{
                tab: l10n.getConstant('Home'),
                items: [this.parent.element.id + '_paste'],
                enable: !isLocked(cell, getColumn(sheet, actCell[1]))
            }]);
        }
        if (this.fontNameDdb) {
            if (sheet.isProtected && !sheet.protectSettings.formatCells) {
                this.refreshFontNameSelection('Calibri');
            } else {
                this.refreshFontNameSelection(this.getCellStyleValue('fontFamily', indexes));
            }
        }
        if (this.fontSizeDdb) {
            let value: string = this.getCellStyleValue('fontSize', indexes);
            if (sheet.isProtected && !sheet.protectSettings.formatCells) {
                this.fontSizeDdb.content = '11';
            } else {
                value = value.includes('pt') ? value.split('pt')[0] : '11';
                if (value !== this.fontSizeDdb.content) {
                    this.fontSizeDdb.content = value; this.fontSizeDdb.dataBind();
                }
            }
        }
        this.refreshTextAlign(sheet, cell, type, indexes);
        if (this.verticalAlignDdb) {
            const value: string = `e-icons e-${this.getCellStyleValue('verticalAlign', indexes).toLowerCase()}-icon`;
            if (sheet.isProtected && !sheet.protectSettings.formatCells) {
                this.verticalAlignDdb.iconCss = 'e-icons e-bottom-icon';
            } else {
                if (value !== this.verticalAlignDdb.iconCss) {
                    this.verticalAlignDdb.iconCss = value; this.verticalAlignDdb.dataBind();
                }
            }
        }
        this.refreshToggleBtn(indexes);
        if (this.parent.allowMerge) {
            this.updateMergeBtnState(sheet, l10n, cell);
        }
    }

    private refreshHomeTabContentInEdit(): void {
        const editArgs: { action: string, element?: HTMLElement } = { action: 'getElement' };
        this.parent.notify(editOperation, editArgs);
        const editorElem: HTMLElement = editArgs.element as HTMLElement;
        const superBtn: HTMLElement = document.getElementById(this.parent.element.id + '_super');
        const subBtn: HTMLElement = document.getElementById(this.parent.element.id + '_sub');
        const boldBtn: HTMLElement = document.getElementById(this.parent.element.id + '_bold');
        const italicBtn: HTMLElement = document.getElementById(this.parent.element.id + '_italic');
        const underlineBtn: HTMLElement = document.getElementById(this.parent.element.id + '_underline');
        const strikethroughBtn: HTMLElement = document.getElementById(this.parent.element.id + '_line-through');
        const removeActive: (el: HTMLElement) => void = (el: HTMLElement): void => { if (el && el.classList.contains('e-active')) { el.classList.remove('e-active'); } };
        const addActive: (el: HTMLElement) => void = (el: HTMLElement): void => { if (el && !el.classList.contains('e-active')) { el.classList.add('e-active'); } };
        if (editorElem) {
            const sel: Selection = window.getSelection();
            let isSuper: boolean = false; let isSub: boolean = false;
            let isBold: boolean = false; let isItalic: boolean = false; let isUnderline: boolean = false;
            let isStrikethrough: boolean = false;
            const getClosestVertSpan: (node: Node) => HTMLElement = (node: Node): HTMLElement => {
                let cur: Node = node;
                while (cur) {
                    const el: HTMLElement | null = cur.nodeType === 3 ? (cur as Node).parentElement : cur as HTMLElement;
                    if (!el) { break; }
                    if (el.tagName === 'SPAN' && el.className && (el.className.indexOf('e-vert-') > -1)) { return el as HTMLElement; }
                    cur = el.parentNode;
                }
                return null;
            };
            const getClosestFontSpan: (node: Node) => HTMLElement = (node: Node): HTMLElement => {
                let cur: Node = node;
                while (cur) {
                    const el: HTMLElement | null = cur.nodeType === 3 ? (cur as Node).parentElement : cur as HTMLElement;
                    if (!el) { break; }
                    // Check for rich text spans with inline styles
                    if (el.tagName === 'SPAN' && el.style) { return el as HTMLElement; }
                    cur = el.parentNode;
                }
                return null;
            };
            if (sel && sel.rangeCount) {
                const range: Range = sel.getRangeAt(0);
                const startNode: Node = range.startContainer.nodeType === 3 ? range.startContainer.parentNode : range.startContainer;
                const endNode: Node = range.endContainer.nodeType === 3 ? range.endContainer.parentNode : range.endContainer;
                const startSpan: HTMLElement = getClosestVertSpan(startNode);
                const endSpan: HTMLElement = getClosestVertSpan(endNode);
                if (startSpan && endSpan && startSpan === endSpan) {
                    isSuper = startSpan.classList.contains('e-vert-super');
                    isSub = startSpan.classList.contains('e-vert-sub');
                } else {
                    const frag: DocumentFragment = range.cloneContents();
                    const selSpanNodes: boolean = startNode !== endNode || (frag && frag.childNodes && frag.childNodes.length > 1);
                    if (!selSpanNodes) {
                        if (frag && frag.querySelector && frag.querySelector('span.e-vert-super')) { isSuper = true; }
                        if (frag && frag.querySelector && frag.querySelector('span.e-vert-sub')) { isSub = true; }
                    }
                }
                // Check for font styling in the selected text
                const startFontSpan: HTMLElement = getClosestFontSpan(startNode);
                const endFontSpan: HTMLElement = getClosestFontSpan(endNode);
                if (startFontSpan && endFontSpan) {
                    // If both start and end are in the same span, or we can determine the styling
                    const fontWeight: string = startFontSpan.style.fontWeight;
                    const fontStyle: string = startFontSpan.style.fontStyle;
                    const textDecoration: string = startFontSpan.style.textDecoration;
                    isBold = fontWeight === 'bold' || (fontWeight && parseInt(fontWeight, 10) >= 700);
                    isItalic = fontStyle === 'italic';
                    isUnderline = textDecoration && textDecoration.indexOf('underline') !== -1;
                    isStrikethrough = textDecoration && textDecoration.indexOf('line-through') !== -1;
                } else if (startFontSpan) {
                    // Only start is in a font span
                    const fontWeight: string = startFontSpan.style.fontWeight;
                    const fontStyle: string = startFontSpan.style.fontStyle;
                    const textDecoration: string = startFontSpan.style.textDecoration;
                    isBold = fontWeight === 'bold' || (fontWeight && parseInt(fontWeight, 10) >= 700);
                    isItalic = fontStyle === 'italic';
                    isUnderline = textDecoration && textDecoration.indexOf('underline') !== -1;
                    isStrikethrough = textDecoration && textDecoration.indexOf('line-through') !== -1;
                }
            } else {
                const anchorNode: Node = (window.getSelection() && window.getSelection().anchorNode) || null;
                const checkNode: Node = anchorNode ? (anchorNode.nodeType === 3 ? anchorNode.parentNode : anchorNode) : null;
                const caretSpan: HTMLElement = checkNode ? getClosestVertSpan(checkNode) : null;
                if (caretSpan) { isSuper = caretSpan.classList.contains('e-vert-super'); isSub = caretSpan.classList.contains('e-vert-sub'); }
                // Check for font styling at caret position
                const caretFontSpan: HTMLElement = checkNode ? getClosestFontSpan(checkNode) : null;
                if (caretFontSpan) {
                    const fontWeight: string = caretFontSpan.style.fontWeight;
                    const fontStyle: string = caretFontSpan.style.fontStyle;
                    const textDecoration: string = caretFontSpan.style.textDecoration;
                    isBold = fontWeight === 'bold' || (fontWeight && parseInt(fontWeight, 10) >= 700);
                    isItalic = fontStyle === 'italic';
                    isUnderline = textDecoration && textDecoration.indexOf('underline') !== -1;
                    isStrikethrough = textDecoration && textDecoration.indexOf('line-through') !== -1;
                }
            }
            if (isSuper) { addActive(superBtn); removeActive(subBtn); }
            else if (isSub) { addActive(subBtn); removeActive(superBtn); }
            else { removeActive(superBtn); removeActive(subBtn); }
            // Update font property buttons
            if (boldBtn) {
                if (isBold) { addActive(boldBtn); } else { removeActive(boldBtn); }
            }
            if (italicBtn) {
                if (isItalic) { addActive(italicBtn); } else { removeActive(italicBtn); }
            }
            if (underlineBtn) {
                if (isUnderline) { addActive(underlineBtn); } else { removeActive(underlineBtn); }
            }
            if (strikethroughBtn) {
                if (isStrikethrough) { addActive(strikethroughBtn); } else { removeActive(strikethroughBtn); }
            }
        } else {
            removeActive(superBtn); removeActive(subBtn);
            if (boldBtn) { removeActive(boldBtn); }
            if (italicBtn) { removeActive(italicBtn); }
            if (underlineBtn) { removeActive(underlineBtn); }
            if (strikethroughBtn) { removeActive(strikethroughBtn); }
        }
    }

    private updateMergeBtnState(sheet: SheetModel, l10n: L10n, cell: CellModel): void {
        if (cell.rowSpan > 1 || cell.colSpan > 1) {
            this.enableToolbarItems([{ tab: l10n.getConstant('Home'), items: [`${this.parent.element.id}_merge_cells`],
                enable: !sheet.isProtected }]);
            this.toggleActiveState(true);
        } else {
            const indexes: number[] = getRangeIndexes(sheet.selectedRange);
            this.enableToolbarItems([{ tab: l10n.getConstant('Home'), items: [`${this.parent.element.id}_merge_cells`],
                enable: (indexes[0] !== indexes[2] || indexes[1] !== indexes[3]) && !sheet.isProtected
            }]);
            this.toggleActiveState(false);
        }
    }

    private refreshTextAlign(sheet: SheetModel, cell: CellModel, type: string, indexes: number[]): void {
        if (this.textAlignDdb) {
            let style: string = this.getCellStyleValue('textAlign', indexes);
            if (sheet.isProtected && !sheet.protectSettings.formatCells) {

                this.textAlignDdb.iconCss = 'e-icons e-left-icon';
            } else {
                if (cell.value !== undefined && style === 'left' && (type === 'Accounting' || (isNumber(cell.value) && type !== 'Text'))) {
                    style = 'right';
                }
                const value: string = `e-icons e-${style.toLowerCase()}-icon`;
                if (value !== this.textAlignDdb.iconCss) {
                    this.textAlignDdb.iconCss = value; this.textAlignDdb.dataBind();
                }
            }
        }
    }

    private toggleActiveState(active: boolean): void {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        if (active) {
            if (!this.mergeSplitBtn.element.classList.contains('e-active')) {
                this.mergeSplitBtn.element.classList.add('e-active');
                (this.mergeSplitBtn.element as HTMLButtonElement).title = l10n.getConstant('UnmergeCells');
            }
        } else {
            if (this.mergeSplitBtn.element.classList.contains('e-active')) {
                this.mergeSplitBtn.element.classList.remove('e-active');
                (this.mergeSplitBtn.element as HTMLButtonElement).title = l10n.getConstant('MergeCells');
            }
        }
    }

    private refreshToggleBtn(indexes: number[]): void {
        const sheet: SheetModel = this.parent.getActiveSheet();
        let btn: HTMLElement; const id: string = this.parent.element.id; let value: string;
        let isActive: boolean;
        const cell: CellModel = getCell(indexes[0], indexes[1], sheet);
        const fontProps: string[] = ['fontWeight', 'fontStyle', 'textDecoration', 'textDecoration'];
        ['bold', 'italic', 'line-through', 'underline', 'wrap'].forEach((name: string, index: number): void => {
            btn = document.getElementById(`${id}_${name}`);
            if (btn) {
                isActive = false;
                if (!sheet.isProtected || sheet.protectSettings.formatCells) {
                    if (name === 'wrap') {
                        isActive = this.parent.allowWrap && cell && cell.wrap;
                    } else if (this.parent.allowCellFormatting) {
                        value = this.getCellStyleValue(fontProps[index as number], indexes).toLowerCase();
                        isActive = value.indexOf(name) > -1;
                    }
                }
                if (isActive) {
                    btn.classList.add('e-active');
                } else {
                    if (btn.classList.contains('e-active')) { btn.classList.remove('e-active'); }
                }
            }
        });
    }

    private refreshFontNameSelection(fontFamily: string): void {
        fontFamily = fontFamily.split('"').join('');
        this.fontNameDdb.element.firstElementChild.textContent = fontFamily;
        for (let i: number = 0; i < this.fontNameDdb.items.length; i++) {
            if (this.fontNameDdb.items[i as number].text === fontFamily) {
                this.fontNameDdb.items[i as number].iconCss = 'e-icons e-selected-icon';
                if (i !== this.fontNameIndex) {
                    this.fontNameDdb.items[this.fontNameIndex].iconCss = '';
                }
                this.fontNameDdb.setProperties({ 'items': this.fontNameDdb.items }, true);
                this.fontNameIndex = i;
                break;
            }
        }
        if (['Arial', 'Arial Black', 'Axettac Demo', 'Batang', 'Book Antiqua', 'Calibri', 'Comic Sans MS', 'Courier',
            'Courier New', 'Din Condensed', 'Georgia', 'Helvetica', 'Helvetica New', 'Roboto',
            'Tahoma', 'Times New Roman', 'Verdana'].indexOf(fontFamily) < 0) {
            this.fontNameDdb.items[this.fontNameIndex].iconCss = '';
        }
        this.fontNameDdb.element.setAttribute('aria-label', fontFamily);
    }

    private refreshNumFormatSelection(type: string, sheet: SheetModel, l10n: L10n, format: string): void {
        if (this.numFormatDDB) {
            if (sheet.isProtected && !sheet.protectSettings.formatCells) {
                type = 'General';
            } else {
                if (format && type === 'General' && format !== 'General') {
                    type = 'Custom';
                }
                type = l10n.getConstant(type);
            }
            for (let i: number = 0; i < this.numFormatDDB.items.length; i++) {
                if (this.numFormatDDB.items[i as number].iconCss !== '') {
                    this.numFormatDDB.items[i as number].iconCss = '';
                }
                if (this.numFormatDDB.items[i as number].text === type) {
                    this.numFormatDDB.items[i as number].iconCss = 'e-icons e-selected-icon';
                }
            }
            this.numFormatDDB.element.firstElementChild.textContent = type;
            this.numFormatDDB.setProperties({ 'items': this.numFormatDDB.items }, true);
            this.numFormatDDB.element.setAttribute('aria-label', type);
        }
    }

    private fileMenuItemSelect(args: MenuEventArgs): void {
        const selectArgs: MenuSelectEventArgs = <MenuSelectEventArgs>extend({ cancel: false }, args);
        this.parent.trigger('fileMenuItemSelect', selectArgs); const id: string = this.parent.element.id;
        let dialogInst: Dialog;
        if (!selectArgs.cancel) {
            switch (args.item.id) {
            case `${id}_Print`:
                this.parent.print();
                break;
            case `${id}_Open`:
                select('#' + id + '_fileUpload', this.parent.element).click();
                focus(this.parent.element);
                break;
            case `${id}_Xlsx`:
            case `${id}_Xls`:
            case `${id}_Xlsb`:
            case `${id}_Csv`:
            case `${id}_Pdf`:
                this.parent.notify(exportDialog, args);
                break;
            case `${id}_New`:
                dialogInst = (this.parent.serviceLocator.getService(dialog) as Dialog);
                dialogInst.show({
                    height: 200, width: 400, isModal: true, showCloseIcon: true,
                    enableRtl: this.parent.enableRtl,
                    content: (this.parent.serviceLocator.getService(locale) as L10n).getConstant('DestroyAlert'),
                    beforeOpen: (args: BeforeOpenEventArgs): void => {
                        const dlgArgs: DialogBeforeOpenEventArgs = {
                            dialogName: 'DestroySheetDialog',
                            element: args.element, target: args.target, cancel: args.cancel
                        };
                        this.parent.trigger('dialogBeforeOpen', dlgArgs);
                        if (dlgArgs.cancel) {
                            args.cancel = true;
                        } else {
                            focus(this.parent.element);
                        }
                    },
                    buttons: [{
                        buttonModel: {
                            content: (this.parent.serviceLocator.getService(locale) as L10n).getConstant('Ok'), isPrimary: true
                        },
                        click: (): void => {
                            dialogInst.hide();
                            this.parent.refresh(true);
                        }
                    }]
                });
                break;
            }
        }
    }

    private toolbarClicked(args: ClickEventArgs): void {
        if (args.item && !(args.item.id === 'spreadsheet_find')) {
            const parentId: string = this.parent.element.id;
            const sheet: SheetModel = this.parent.getActiveSheet();
            let evtHArgs: { isShow: boolean, sheetIdx: number, cancel: boolean };
            let evtglArgs: { isShow: boolean, sheetIdx: number, cancel: boolean };
            let indexes: number[];
            let selectCell: number[];
            switch (args.item.id) {
            case parentId + '_headers':
                evtHArgs = {
                    isShow: !sheet.showHeaders,
                    sheetIdx: this.parent.activeSheetIndex,
                    cancel: false
                };
                this.parent.notify(completeAction, { eventArgs: evtHArgs, action: 'headers' });
                this.focusSheet();
                if (evtHArgs.cancel) { return; }
                this.parent.setSheetPropertyOnMute(sheet, 'showHeaders', !sheet.showHeaders);
                (this.parent.serviceLocator.getService('sheet') as IRenderer).showHideHeaders();
                this.toggleRibbonItems({ props: 'Headers', activeTab: this.ribbon.selectedTab });
                break;
            case parentId + '_gridlines':
                evtglArgs = {
                    isShow: !sheet.showGridLines,
                    sheetIdx: this.parent.activeSheetIndex,
                    cancel: false
                };
                this.parent.notify(completeAction, { eventArgs: evtglArgs, action: 'gridLines' });
                this.focusSheet();
                if (evtglArgs.cancel) { return; }
                this.parent.setSheetPropertyOnMute(sheet, 'showGridLines', !sheet.showGridLines);
                this.toggleRibbonItems({ props: 'GridLines', activeTab: this.ribbon.selectedTab });
                break;
            case parentId + '_zoom':
                this.parent.notify(zoomDlg, null);
                break;
            case parentId + '_zoom_to_100':
                this.parent.notify(setZoom, { zoomFactor: 1, isAction: true });
                break;
            case parentId + '_zoom_to_selection':
                this.parent.notify(setZoom, { fitToSelection: true, isAction: true });
                break;
            case parentId + '_protect':
                this.parent.notify(toggleProtect, {});
                break;
            case parentId + '_undo':
                this.parent.notify(performUndoRedo, { isUndo: true });
                this.focusSheet();
                break;
            case parentId + '_redo':
                this.parent.notify(performUndoRedo, { isUndo: false });
                this.focusSheet();
                break;
            case parentId + '_freezepanes':
                indexes = getCellIndexes(sheet.topLeftCell);
                selectCell = sheet.frozenRows || sheet.frozenColumns ? indexes : getCellIndexes(sheet.activeCell);
                this.applyFreezePane(sheet, selectCell[0] - indexes[0], selectCell[1] - indexes[1]);
                break;
            case parentId + '_freezerows':
                this.applyFreezePane(sheet, sheet.frozenRows ? 0 : getCellIndexes(sheet.activeCell)[0] -
                    getCellIndexes(sheet.topLeftCell)[0], sheet.frozenColumns);
                break;
            case parentId + '_freezecolumns':
                this.applyFreezePane(sheet, sheet.frozenRows, sheet.frozenColumns ? 0 :
                    getCellIndexes(sheet.activeCell)[1] - getCellIndexes(sheet.topLeftCell)[1]);
                break;
            case parentId + '_protectworkbook':
                if (this.parent.password.length > 0 || this.parent.hashValue) {
                    this.parent.notify(unProtectWorkbook, null);
                } else {
                    if (this.parent.isProtected) {
                        this.parent.isProtected = false;
                        if (this.parent.showSheetTabs) {
                            this.parent.element.querySelector('.e-add-sheet-tab').removeAttribute('disabled');
                            this.parent.element.querySelector('.e-add-sheet-tab').classList.remove('e-disabled');
                        }
                        this.toggleRibbonItems({ props: 'Protectworkbook', activeTab: this.ribbon.selectedTab });
                        this.parent.notify(completeAction, { action: 'protectWorkbook', eventArgs: { isProtected: false } });
                        this.focusSheet();
                    }
                    else if (this.parent.element.querySelector('.e-add-sheet-tab').classList.contains('e-disabled')) {
                        this.toggleRibbonItems({ props: 'Protectworkbook', activeTab: this.ribbon.selectedTab });
                    }
                    else {
                        this.parent.notify(protectWorkbook, null);
                    }
                }
                break;
            }
            this.parent.notify(ribbonClick, args);
            if (args.item.id === `${parentId}_wrap`) {
                this.focusSheet();
            }
        }
    }
    private applyFreezePane(sheet: SheetModel, row: number, column: number): void {
        if (!sheet || (sheet.frozenRows === row && sheet.frozenColumns === column) || (row < 0 || column < 0)) {
            this.focusSheet();
        } else {
            const topLeftIdx: number[] = getCellIndexes(sheet.topLeftCell);
            const bottomIdx: number = getBottomOffset(this.parent, topLeftIdx[0]).index;
            const rightIdx: number = getRightIdx(this.parent, topLeftIdx[1]);
            if ((row > 0 && row !== sheet.frozenRows && row > bottomIdx - topLeftIdx[0]) ||
                (column > 0 && column !== sheet.frozenColumns && column > rightIdx - topLeftIdx[1])) {
                this.showFreezePaneAlert();
                return;
            }
            this.parent.notify(freeze, { row: row, column: column, triggerEvent: true });
        }
    }

    private showFreezePaneAlert(): void {
        const dialogInst: Dialog = this.parent.serviceLocator.getService(dialog) as Dialog;
        dialogInst.show({
            width: 400, isModal: true, showCloseIcon: true,
            cssClass: 'e-freeze-pane-alert-dlg', enableRtl: this.parent.enableRtl,
            content: (this.parent.serviceLocator.getService(locale) as L10n).getConstant('FreezePaneAlert'),
            beforeOpen: (args: BeforeOpenEventArgs): void => {
                const dlgArgs: DialogBeforeOpenEventArgs = {
                    dialogName: 'FreezePaneAlertDialog',
                    element: args.element, target: args.target, cancel: args.cancel
                };
                this.parent.trigger('dialogBeforeOpen', dlgArgs);
                if (dlgArgs.cancel) {
                    args.cancel = true;
                } else {
                    focus(this.parent.element);
                }
            },
            buttons: [{
                buttonModel: { content: (this.parent.serviceLocator.getService(locale) as L10n).getConstant('Ok'), isPrimary: true },
                click: (): void => {
                    dialogInst.hide();
                    this.focusSheet();
                }
            }]
        }, false);
    }

    private toggleRibbonItems(args: { props: 'Headers' | 'GridLines' | 'Protect' | 'Protectworkbook', activeTab?: number }): void {
        let text: string = '';
        const viewtabHeader: string = (this.parent.serviceLocator.getService(locale) as L10n).getConstant('View');
        const datatabHeader: string = (this.parent.serviceLocator.getService(locale) as L10n).getConstant('Data');
        if (this.ribbon.items[this.ribbon.selectedTab].header.text === viewtabHeader) {
            if (isNullOrUndefined(args.activeTab)) {
                for (let i: number = 0, len: number = this.ribbon.items.length; i < len; i++) {
                    if (this.ribbon.items[i as number].header.text === viewtabHeader) { args.activeTab = i; break; }
                }
            }
            const text: string = this.getLocaleText(args.props);
            if (args.props === 'GridLines') {
                (this.parent.serviceLocator.getService('sheet') as IRenderer).toggleGridlines();
            }
            const id: string = `${this.parent.element.id}_${args.props.toLowerCase()}`;
            const len: number = this.ribbon.items[args.activeTab].content.length;
            for (let i: number; i < len; i++) {
                if (this.ribbon.items[args.activeTab].content[i as number].type === 'Separator') {
                    continue;
                }
                if (this.ribbon.items[args.activeTab].content[i as number].id === id) {
                    this.ribbon.items[args.activeTab].content[i as number].text = text;
                    this.ribbon.setProperties({ 'items': this.ribbon.items }, true);
                }
            }
            if (this.ribbon.items[this.ribbon.selectedTab].header.text === viewtabHeader && args.props !== 'Protect' && args.props !== 'Protectworkbook') {
                this.updateToggleText(args.props.toLowerCase(), text);
            }
        }
        if (this.ribbon.items[this.ribbon.selectedTab].header.text === datatabHeader) {
            if (isNullOrUndefined(args.activeTab)) {
                for (let i: number = 0, len: number = this.ribbon.items.length; i < len; i++) {
                    if (this.ribbon.items[i as number].header.text === datatabHeader) { args.activeTab = i; break; }
                }
            }
            const id: string = `${this.parent.element.id}_${args.props.toLowerCase()}`;
            if (id === this.parent.element.id + '_protect') {
                const len: number = this.ribbon.items[this.ribbon.selectedTab].content.length; let j: number;
                for (j = 0; j < len; j++) {
                    if (this.ribbon.items[this.ribbon.selectedTab].content[j as number].id === this.parent.element.id + '_protect') {
                        break;
                    }
                }
                text = this.getLocaleProtectText('Sheet', true);
            }
            else if (id === this.parent.element.id + '_protectworkbook') {
                const len: number = this.ribbon.items[this.ribbon.selectedTab].content.length; let j: number;
                for (j = 0; j < len; j++) {
                    if (this.ribbon.items[this.ribbon.selectedTab].content[j as number].id === this.parent.element.id + '_protectworkbook') {
                        break;
                    }
                }
                if (this.parent.isProtected || this.parent.password.length > 0) {
                    text = this.getLocaleProtectWorkbook('UnprotectWorkbook');
                }
                else if (!this.parent.isProtected) {
                    text = this.getLocaleProtectWorkbook('ProtectWorkbook');
                }
            }
            const len: number = this.ribbon.items[args.activeTab].content.length;
            for (let i: number; i < len; i++) {
                if (this.ribbon.items[args.activeTab].content[i as number].type === 'Separator') { continue; }
                if (this.ribbon.items[args.activeTab].content[i as number].id === id) {
                    this.ribbon.items[args.activeTab].content[i as number].text = text;
                    this.ribbon.setProperties({ 'items': this.ribbon.items }, true);
                }
            }
            if (this.ribbon.items[this.ribbon.selectedTab].header.text === datatabHeader) {
                this.updateToggleText(args.props.toLowerCase(), text);
            }
        }
    }

    private enableFileMenuItems(args: { items: string[], enable: boolean, isUniqueId: boolean }): void {
        this.ribbon.enableMenuItems(args.items, args.enable, args.isUniqueId);
    }

    private hideRibbonTabs(args: { tabs: string[], hide: boolean }): void {
        this.ribbon.hideTabs(args.tabs, args.hide);
    }

    private addRibbonTabs(args: { items: RibbonItemModel[], insertBefore?: string }): void {
        this.ribbon.addTabs(args.items, args.insertBefore);
        const nextTab: HTMLElement = <HTMLElement>select(
            '.e-ribbon .e-tab-header .e-toolbar-item:not(.e-menu-tab).e-hide', this.parent.element);
        if (nextTab) {
            this.parent.updateActiveBorder(selectAll(
                '.e-ribbon .e-tab-header .e-toolbar-item:not(.e-menu-tab)', this.parent.element)[this.ribbon.selectedTab]);
        }
    }

    private updateToggleText(item: string, text: string): void {
        const ele: HTMLElement = select(`#${this.parent.element.id}_${item} .e-tbar-btn-text`, this.ribbon.element);
        if (item === 'protect' || item === 'protectworkbook') {
            ele.parentElement.setAttribute('aria-label', text);
        } else {
            ele.parentElement.setAttribute('aria-label', ele.textContent);
        }
        getUpdateUsingRaf((): void => {
            if (ele) {
                ele.textContent = text;
            }
        });
        if (item === 'headers') {
            const findDlgEle: HTMLElement = this.parent.element.getElementsByClassName('e-findtool-dlg')[0] as HTMLElement;
            if (findDlgEle && findDlgEle.classList.contains('e-popup-open')) {
                this.parent.notify(findToolDlg, { refreshPosition: true, dialogEle: findDlgEle });
            }
        }
    }

    private refreshViewTabContent(activeTab: number): void {
        const id: string = this.parent.element.id; const sheet: SheetModel = this.parent.getActiveSheet();
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        let tabItem: TlbItemModel;
        for (let i: number = 0; i < this.ribbon.items[activeTab as number].content.length; i++) {
            tabItem = this.ribbon.items[activeTab as number].content[i as number];
            if (tabItem.type === 'Separator') { continue; }
            if (tabItem.id === `${id}_headers`) {
                this.updateViewTabContent(activeTab, 'Headers', i);
            }
            if (tabItem.id === `${id}_gridlines`) {
                this.updateViewTabContent(activeTab, 'GridLines', i);
            }
            if (tabItem.id === (`${id}_freezepanes`)) {
                if (sheet.frozenRows || sheet.frozenColumns) {
                    if (tabItem.text === l10n.getConstant('FreezePanes')) {
                        this.updateToggleText('freezepanes', this.updateRibbonItemText('Unfreeze', 'Panes', i, activeTab));
                    }
                } else {
                    if (tabItem.text === l10n.getConstant('UnfreezePanes')) {
                        this.updateToggleText('freezepanes', this.updateRibbonItemText('Freeze', 'Panes', i, activeTab));
                    }
                }
            }
            if (tabItem.id === (`${id}_freezerows`)) {
                if (sheet.frozenRows) {
                    if (tabItem.text === l10n.getConstant('FreezeRows')) {
                        this.updateToggleText('freezerows', this.updateRibbonItemText('Unfreeze', 'Rows', i, activeTab));
                    }
                } else {
                    if (tabItem.text === l10n.getConstant('UnfreezeRows')) {
                        this.updateToggleText('freezerows', this.updateRibbonItemText('Freeze', 'Rows', i, activeTab));
                    }
                }
            }
            if (tabItem.id === (`${id}_freezecolumns`)) {
                if (sheet.frozenColumns) {
                    if (tabItem.text === l10n.getConstant('FreezeColumns')) {
                        this.updateToggleText('freezecolumns', this.updateRibbonItemText('Unfreeze', 'Columns', i, activeTab));
                    }
                } else {
                    if (tabItem.text === l10n.getConstant('UnfreezeColumns')) {
                        this.updateToggleText('freezecolumns', this.updateRibbonItemText('Freeze', 'Columns', i, activeTab));
                    }
                }
            }
        }
    }

    private updateViewTabContent(activeTab: number, item: string, idx: number): void {
        const sheet: SheetModel = this.parent.getActiveSheet(); const l10n: L10n = this.parent.serviceLocator.getService(locale);
        if (sheet['show' + item]) {
            if (this.ribbon.items[activeTab as number].content[idx as number].text === l10n.getConstant('Show' + item)) {
                this.updateToggleText(item.toLowerCase(), this.updateRibbonItemText('Hide', item, idx, activeTab));
            }
        } else {
            if (this.ribbon.items[activeTab as number].content[idx as number].text === l10n.getConstant('Hide' + item)) {
                this.updateToggleText(item.toLowerCase(), this.updateRibbonItemText('Show', item, idx, activeTab));
            }
        }
    }
    private updateRibbonItemText(showHideText: string, item: string, idx: number, activeTab: number): string {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const text: string = l10n.getConstant(showHideText + item);
        this.ribbon.items[activeTab as number].content[idx as number].text = text;
        this.ribbon.setProperties({ 'items': this.ribbon.items }, true);
        return text;
    }

    private refreshDataTabContent(activeTab: number): void {
        const id: string = this.parent.element.id; let updated: boolean;
        for (let j: number = 0; j < this.ribbon.items[activeTab as number].content.length; j++) {
            if (this.ribbon.items[activeTab as number].content[j as number].type === 'Separator') { continue; }
            if (this.ribbon.items[activeTab as number].content[j as number].id === `${id}_protect`) {
                this.updateDataTabContent(activeTab, 'Sheet', j);
                if (updated) { break; } updated = true;
            }
            if (this.ribbon.items[activeTab as number].content[j as number].id === `${id}_protectworkbook`) {
                this.updateDataTabContent(activeTab, 'Workbook', j);
            }
        }
    }

    private updateDataTabContent(activeTab: number, item: string, idx: number): void {
        const sheet: SheetModel = this.parent.getActiveSheet();
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        if (item === 'Sheet') {
            if (sheet.isProtected) {
                if (this.ribbon.items[activeTab as number].content[idx as number].text === l10n.getConstant('Protect' + item)) {
                    this.ribbon.items[activeTab as number].content[idx as number].cssClass = 'e-active';
                    this.updateProtectBtn('Unprotect', item, idx, activeTab);
                }
            } else {
                this.updateProtectBtn('Protect', item, idx, activeTab);
            }
        }
        else if (item === 'Workbook') {
            const l10n: L10n = this.parent.serviceLocator.getService(locale);
            if (this.parent.isProtected) {
                if (this.ribbon.items[activeTab as number].content[idx as number].text === l10n.getConstant('Protect' + item)) {
                    this.updateToggleText('protectworkbook', this.updateRibbonItemText('Unprotect', item, idx, activeTab));
                }
            } else {
                if (this.ribbon.items[activeTab as number].content[idx as number].text === l10n.getConstant('Unprotect' + item)) {
                    this.updateToggleText('protectworkbook', this.updateRibbonItemText('Protect', item, idx, activeTab));
                }
            }
        }
    }
    private updateProtectBtn(protectText: string, item: string, idx: number, activeTab: number): void {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const text: string = l10n.getConstant(protectText + item);
        this.ribbon.items[activeTab as number].content[idx as number].text = text;
        this.ribbon.setProperties({ 'items': this.ribbon.items }, true);
        this.updateToggleText('protect', text);
    }

    private updateProtectWorkbookBtn(protectText: string, item: string, idx: number, activeTab: number): void {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const text: string = l10n.getConstant(protectText);
        this.ribbon.items[activeTab as number].content[idx as number].text = text;
        this.ribbon.setProperties({ 'items': this.ribbon.items }, true);
        this.updateToggleText('protectworkbook', text);
    }

    private addToolbarItems(args: { tab: string, items: ItemModel[], index: number }): void {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        this.ribbon.addToolbarItems(l10n.getConstant(args.tab), args.items, args.index);
        if (this.parent && this.parent.isReact && this.parent.portals &&
            this.ribbon.toolbarObj && this.ribbon.toolbarObj.portals) {
            this.parent.portals = this.parent.portals.concat(this.ribbon.toolbarObj.portals);
            this.parent['renderReactTemplates']();
        }
    }

    private enableToolbarItems(args: { tab?: string, items?: number[] | string[], enable?: boolean, isPublic?: boolean }[]): void {
        args.forEach((arg: { tab?: string, items?: number[] | string[], enable: boolean, isPublic?: boolean }): void => {
            this.ribbon.enableItems(arg.tab, arg.items, arg.enable, arg.isPublic);
        });
    }

    private getReadOnlyItem(id: string): ReadOnlyItem {
        const prefix: string = this.parent.element.id;
        if (!this.ribbon || readOnlyRibbonItems.every((name: string): boolean => prefix + name !== id)) { return null; }
        for (let i: number = 0; i < this.ribbon.items.length; i++) {
            const content: ReadOnlyItem[] = this.ribbon.items[i as number].content as unknown as ReadOnlyItem[];
            for (let j: number = 0; j < content.length; j++) {
                if (content[j as number].id === id) {
                    content[j as number].tabHeader = this.ribbon.items[i as number].header.text as string;
                    return content[j as number];
                }
            }
        }
        return null;
    }

    private updateReadOnlyState(): void {
        if (!this.ribbon) { return; }
        const isReadOnly: boolean = isSheetReadOnly(this.parent);
        readOnlyRibbonItems.forEach((name: string): void => {
            const content: ReadOnlyItem = this.getReadOnlyItem(this.parent.element.id + name);
            if (!content) { return; }
            if (isReadOnly) {
                if (content.isManuallyEnabled) { return; }
                if (content.prevReadOnlyState === undefined) { content.prevReadOnlyState = !content.disabled; }
                this.ribbon.enableItems(content.tabHeader, [content.id], false);
            } else if (content.prevReadOnlyState !== undefined) {
                const enable: boolean = content.prevReadOnlyState;
                content.prevReadOnlyState = undefined;
                this.ribbon.enableItems(content.tabHeader, [content.id], enable);
            }
        });
        if (!isReadOnly) { this.parent.notify(setUndoRedo, null); }
    }

    private createMobileView(): void {
        const parentId: string = this.parent.element.id;
        const toobar: HTMLElement = this.parent.createElement('div', { className: 'e-header-toolbar' });
        const menu: HTMLUListElement = this.parent.createElement('ul') as HTMLUListElement;
        toobar.appendChild(menu);
        const toolbarObj: Toolbar = new Toolbar({
            items: [
                { prefixIcon: 'e-tick-icon', align: 'Left', id: parentId + 'focused_tick', cssClass: 'e-focused-tick' },
                { template: menu, align: 'Right', id: parentId + 'file_menu' }
            ],
            enableRtl: this.parent.enableRtl,
            clicked: (args: ClickEventArgs): void => {
                switch (args.item.id) {
                case parentId + 'focused_tick':
                    this.parent.element.classList.remove('e-mobile-focused');
                    this.parent.renderModule.setSheetPanelSize();
                    break;
                }
            },
            created: (): void => {
                const menuObj: Menu = new Menu(
                    {
                        cssClass: 'e-mobile e-file-menu',
                        enableRtl: this.parent.enableRtl,
                        showItemOnClick: true,
                        items: this.getRibbonMenuItems(),
                        select: this.fileMenuItemSelect.bind(this),
                        beforeOpen: (args: BeforeOpenCloseMenuEventArgs): void => {
                            args.element.parentElement.classList.remove('e-rtl');
                            this.fileMenuBeforeOpen(args);
                        },
                        beforeClose: this.fileMenuBeforeClose.bind(this)
                    });
                menuObj.createElement = this.parent.createElement;
                menuObj.appendTo(menu);
            }
        });
        toolbarObj.createElement = this.parent.createElement;
        toolbarObj.appendTo(toobar);
        this.parent.element.insertBefore(toobar, this.parent.element.firstElementChild);
        this.renderMobileToolbar();
    }
    private renderMobileToolbar(): void {
        const toolbarPanel: HTMLElement = this.parent.createElement('div', { className: 'e-toolbar-panel e-ribbon' });
        const toolbar: HTMLElement = this.parent.createElement('div');
        const ddb: HTMLButtonElement = this.parent.createElement('button', { attrs: { 'type': 'button' } }) as HTMLButtonElement;
        toolbarPanel.appendChild(toolbar); toolbarPanel.appendChild(ddb);
        toolbarPanel.style.display = 'block';
        this.parent.element.appendChild(toolbarPanel);
        const ddbObj: DropDownButton = new DropDownButton({
            cssClass: 'e-caret-hide',
            content: this.ribbon.items[0].header.text as string,
            items: [
                { text: this.ribbon.items[0].header.text as string },
                { text: this.ribbon.items[1].header.text as string },
                { text: this.ribbon.items[2].header.text as string },
                { text: this.ribbon.items[3].header.text as string }
            ],
            createPopupOnClick: true,
            enableRtl: this.parent.enableRtl,
            select: (args: MenuEventArgs): void => {
                if (args.item.text !== ddbObj.content) {
                    toolbarObj.element.style.display = 'none';
                    ddbObj.content = args.item.text;
                    ddbObj.dataBind();
                    toolbarObj.items = this.ribbon.items[(ddbObj.items as MenuItemModel[]).indexOf(args.item) + 1].content;
                    toolbarObj.width = `calc(100% - ${ddb.getBoundingClientRect().width}px)`;
                    toolbarObj.element.style.display = '';
                    toolbarObj.dataBind();
                    toolbarObj.items[0].text = args.item.text;
                    toolbarObj.dataBind();
                }
            },
            open: (args: OpenCloseMenuEventArgs): void => {
                const element: HTMLElement = args.element.parentElement;
                const clientRect: ClientRect = element.getBoundingClientRect();
                const offset: OffsetPosition = calculatePosition(ddbObj.element, 'right', 'bottom');
                element.style.left = `${offset.left - clientRect.width}px`;
                element.style.top = `${offset.top - clientRect.height}px`;
                for (let i: number = 0; i < ddbObj.items.length; i++) {
                    if (ddbObj.content === ddbObj.items[i as number].text) {
                        args.element.children[i as number].classList.add('e-selected');
                        break;
                    }
                }
            },
            close: (): void => focus(this.parent.element)
        });
        ddbObj.createElement = this.parent.createElement;
        ddbObj.appendTo(ddb);
        const toolbarObj: Toolbar = new Toolbar({
            width: `calc(100% - ${ddb.getBoundingClientRect().width}px)`,
            items: this.ribbon.items[0].content,
            clicked: this.toolbarClicked.bind(this)
        });
        toolbarObj.createElement = this.parent.createElement;
        toolbarObj.appendTo(toolbar);
        toolbarPanel.style.display = '';
    }
    private fileMenuBeforeOpen(args: BeforeOpenCloseMenuEventArgs): void {
        const l10n: L10n = this.parent.serviceLocator.getService(locale); let wrapper: HTMLElement;
        const contents: string[] = ['.xlsx', '.xlsb', '.xls', '.csv', '.pdf'];
        if (args.parentItem.text === l10n.getConstant('SaveAs')) {
            if (!this.parent.saveUrl) {
                this.ribbon.hideMenuItems([l10n.getConstant('ExcelXls'), l10n.getConstant('ExcelXlsb')], true);
            }
            [].slice.call(args.element.children).forEach((li: HTMLElement, index: number): void => {
                wrapper = this.parent.createElement('div', { innerHTML: li.innerHTML });
                li.innerHTML = '';
                const extension: HTMLElement = this.parent.createElement('span', { className: 'e-extension' });
                extension.innerText = contents[index as number];
                wrapper.appendChild(extension);
                li.appendChild(wrapper);
            });
        }
        this.parent.trigger('fileMenuBeforeOpen', args);
        args.element.setAttribute('aria-label', l10n.getConstant('File'));
    }
    private enableRibbonTabs(args: { tabs: string[], enable: boolean }): void {
        this.ribbon.enableTabs(args.tabs, args.enable);
    }
    private fileMenuBeforeClose(args: BeforeOpenCloseMenuEventArgs): void {
        this.parent.trigger('fileMenuBeforeClose', args);
        if (args.parentItem && args.event && (args.event as KeyboardEvent).keyCode === 37 &&
            args.parentItem.id === `${this.parent.element.id}_File`) {
            getUpdateUsingRaf((): void => {
                const tabItem: HTMLElement = this.ribbon.element.querySelector('.e-tab-header .e-toolbar-item .e-tab-wrap');
                if (tabItem) {
                    focus(tabItem);
                    const menuItem: HTMLElement = tabItem.querySelector('.e-menu-item.e-focused');
                    if (menuItem) {
                        menuItem.classList.remove('e-focused');
                    }
                }
            });
        }
    }
    private hideFileMenuItems(args: { items: string[], hide: boolean, isUniqueId: boolean }): void {
        this.ribbon.hideMenuItems(args.items, args.hide, args.isUniqueId);
    }
    private addFileMenuItems(args: { items: MenuItemModel[], text: string, insertAfter: boolean, isUniqueId: boolean }): void {
        this.ribbon.addMenuItems(args.items, args.text, args.insertAfter, args.isUniqueId);
    }
    private hideToolbarItems(args: { tab: string, indexes: number[], hide: boolean }): void {
        this.ribbon.hideToolbarItems(args.tab, args.indexes, args.hide);
    }
    private protectSheetHandler(args?: {
        disableHomeBtnId: string[], enableHomeBtnId: string[], enableFrmlaBtnId: string[],
        enableInsertBtnId: string[], findBtnId: string[], dataValidationBtnId: string[],
        imageBtnId: string[], chartBtnId: string[], shapesBtnId: string[], formControlsBtnId: string[]
    }): void {
        const sheet: SheetModel = this.parent.getActiveSheet();
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        if ((sheet.isProtected && sheet.protectSettings.formatCells) || !sheet.isProtected) {
            if (this.parent.allowCellFormatting) {
                this.enableToolbarItems([{ tab: l10n.getConstant('Home'), items: args.enableHomeBtnId, enable: true }]);
                if (sheet.isProtected && sheet.protectSettings.formatCells) {
                    this.enableToolbarItems([{ tab: l10n.getConstant('Home'), items: args.enableHomeBtnId.slice(15, 16), enable: false }]);
                    this.enableToolbarItems(
                        [{ tab: l10n.getConstant('Home'), items: [this.parent.element.id + '_merge_cells'], enable: false }]);
                }
            } else {
                this.enableToolbarItems([{ tab: l10n.getConstant('Home'), items: args.enableHomeBtnId.slice(3, 14), enable: false }]);
            }
            if (!this.parent.allowWrap) {
                this.enableToolbarItems([{ tab: l10n.getConstant('Home'), items: args.enableHomeBtnId.slice(14, 15), enable: false }]);
            }
            if (!this.parent.allowNumberFormatting) {
                this.enableToolbarItems([{ tab: l10n.getConstant('Home'), items: args.enableHomeBtnId.slice(2, 3), enable: false }]);
            }
            this.parent.notify(setUndoRedo, null);
        } else {
            this.enableToolbarItems([{ tab: l10n.getConstant('Home'), items: args.disableHomeBtnId, enable: false }]);
        }
        if ((sheet.isProtected && sheet.protectSettings.insertLink) || !sheet.isProtected) {
            if (!this.parent.allowHyperlink || (sheet.isProtected && sheet.protectSettings.insertLink)) {
                this.enableToolbarItems([{ tab: l10n.getConstant('Insert'), items: args.enableInsertBtnId.slice(0, 1), enable: false }]);
            } else {
                this.enableToolbarItems([{ tab: l10n.getConstant('Insert'), items: args.enableInsertBtnId, enable: true }]);
            }
        } else {
            this.enableToolbarItems([{ tab: l10n.getConstant('Insert'), items: args.enableInsertBtnId, enable: false }]);
        }
        this.enableToolbarItems(
            [{ tab: l10n.getConstant('Home'), items: args.findBtnId, enable: !sheet.isProtected || sheet.protectSettings.selectCells ||
            sheet.protectSettings.selectUnLockedCells }]);
        const len: number = this.ribbon.items[this.ribbon.selectedTab].content.length; let i: number;
        for (i = 0; i < len; i++) {
            if (this.ribbon.items[this.ribbon.selectedTab].content[i as number].id === this.parent.element.id + '_protectworkbook') {
                break;
            }
        }
        if (sheet.isProtected) {
            if (this.parent.isProtected && this.parent.element.querySelector('#' + this.parent.element.id + '_protectworkbook') &&
                this.parent.element.querySelector('#' + this.parent.element.id + '_protectworkbook')
                    .querySelector('.e-tbar-btn-text').textContent === l10n.getConstant('UnprotectWorkbook')) {
                if (this.ribbon.items[this.ribbon.selectedTab].header.text === l10n.getConstant('Data')) {
                    this.ribbon.items[this.ribbon.selectedTab].content[i as number].text = l10n.getConstant('UnprotectWorkbook');
                }
            } else {
                if (this.ribbon.items[this.ribbon.selectedTab].header.text === l10n.getConstant('Data')) {
                    this.ribbon.items[this.ribbon.selectedTab].content[i as number].text = l10n.getConstant('ProtectWorkbook');
                }
            }
            this.enableToolbarItems([{ tab: l10n.getConstant('Insert'), items: args.imageBtnId, enable: false }]);
            this.enableToolbarItems([{ tab: l10n.getConstant('Data'), items: args.dataValidationBtnId, enable: false }]);
            this.enableToolbarItems([{ tab: l10n.getConstant('Formulas'), items: args.enableFrmlaBtnId, enable: false }]);
            this.enableToolbarItems([{ tab: l10n.getConstant('Insert'), items: args.chartBtnId, enable: false }]);
            this.enableToolbarItems([{ tab: l10n.getConstant('Insert'), items: args.shapesBtnId, enable: false }]);
            this.enableToolbarItems([{ tab: l10n.getConstant('Insert'), items: args.formControlsBtnId, enable: false }]);
        } else {
            if (this.parent.isProtected && this.parent.element.querySelector('#' + this.parent.element.id + '_protectworkbook') &&
                this.parent.element.querySelector('#' + this.parent.element.id + '_protectworkbook')
                    .querySelector('.e-tbar-btn-text').textContent === l10n.getConstant('UnprotectWorkbook')) {
                if (this.ribbon.items[this.ribbon.selectedTab].header.text === l10n.getConstant('Data')) {
                    this.ribbon.items[this.ribbon.selectedTab].content[i as number].text = l10n.getConstant('UnprotectWorkbook');
                }
            } else {
                if (this.ribbon.items[this.ribbon.selectedTab].header.text === l10n.getConstant('Data')) {
                    this.ribbon.items[this.ribbon.selectedTab].content[i as number].text = l10n.getConstant('ProtectWorkbook');
                }
            }
            this.enableToolbarItems([{ tab: l10n.getConstant('Insert'), items: args.imageBtnId, enable: this.parent.allowImage }]);
            this.enableToolbarItems([{ tab: l10n.getConstant('Data'), items: args.dataValidationBtnId,
                enable: this.parent.allowDataValidation }]);
            this.enableToolbarItems([{ tab: l10n.getConstant('Formulas'), items: args.enableFrmlaBtnId, enable: true }]);
            this.enableToolbarItems([{ tab: l10n.getConstant('Insert'), items: args.chartBtnId, enable: this.parent.allowChart }]);
            this.enableToolbarItems([{ tab: l10n.getConstant('Insert'), items: args.shapesBtnId, enable: this.parent.allowShape }]);
            this.enableToolbarItems([{ tab: l10n.getConstant('Insert'), items: args.formControlsBtnId, enable: this.parent.allowFormControl }]);
        }
    }
    private updateMergeItem(e: MouseEvent & TouchEvent): void {
        if (this.parent.allowMerge && (isMouseMove(e) || e.type === 'touchmove' ||
            (e.shiftKey && (e.type === 'mousedown' || e.type === 'touchend')))) {
            const sheet: SheetModel = this.parent.getActiveSheet();
            if (!sheet.isProtected) {
                let indexes: number[] = getRangeIndexes(sheet.selectedRange);
                if (indexes[1] === indexes[3] && indexes[0] === indexes[2]) {
                    this.enableToolbarItems([{ tab: (this.parent.serviceLocator.getService(locale) as L10n).getConstant('Home'),
                        items: [`${this.parent.element.id}_merge_cells`], enable: false }]);
                    this.toggleActiveState(false);
                } else {
                    this.enableToolbarItems([{ tab: (this.parent.serviceLocator.getService(locale) as L10n).getConstant('Home'),
                        items: [`${this.parent.element.id}_merge_cells`], enable: this.parent.allowMerge }]);
                    indexes = getSwapRange(indexes);
                    const cell: CellModel = getCell(indexes[0], indexes[1], sheet, false, true);
                    if (cell.rowSpan > 1 || cell.colSpan > 1) {
                        this.toggleActiveState(
                            (!(cell.rowSpan > 1) || indexes[0] + cell.rowSpan - 1 === indexes[2]) && (!(cell.colSpan > 1) ||
                            indexes[1] + cell.colSpan - 1 === indexes[3]));
                    } else {
                        this.toggleActiveState(false);
                    }
                }
            }
        }
    }
    private onPropertyChanged(prop: string): void {
        const l10: L10n = this.parent.serviceLocator.getService(locale);
        const id: string = this.parent.element.id;
        const sheet: SheetModel = this.parent.getActiveSheet();
        switch (prop) {
        case 'allowFreezePane':
            this.ribbon.enableItems(
                l10.getConstant('View'), [`${id}_freezepanes`, `${id}_freezerows`, `${id}_freezecolumns`], this.parent.allowFreezePane);
            break;
        case 'allowZoom':
            this.ribbon.enableItems(
                l10.getConstant('View'), [`${id}_zoom`, `${id}_zoom_to_100`, `${id}_zoom_to_selection`], this.parent.allowZoom);
            break;
        case 'showRibbon':
            if (this.parent.showRibbon) {
                this.initialize(true);
            } else if (this.ribbon) {
                this.destroy();
            }
            break;
        case 'allowImage':
            this.ribbon.enableItems(
                l10.getConstant('Insert'), [`${id}_image`], this.parent.allowImage);
            break;
        case 'allowChart':
            this.ribbon.enableItems(
                l10.getConstant('Insert'), [`${id}_chart`], this.parent.allowChart);
            if (!this.parent.allowChart) {
                this.removeDesignChart();
            }
            break;
        case 'allowShape':
            this.ribbon.enableItems(
                l10.getConstant('Insert'), [`${id}_shapes`], this.parent.allowShape);
            break;
        case 'allowWrap':
        case 'allowCellFormatting':
        case 'allowMerge':
            this.refreshToggleBtn(getCellIndexes(sheet.activeCell));
            if (!sheet.isProtected || sheet.protectSettings.formatCells) {
                if (prop === 'allowWrap') {
                    this.ribbon.enableItems(l10.getConstant('Home'), [`${id}_wrap`], this.parent.allowWrap);
                } else if (prop === 'allowCellFormatting') {
                    const formatIds: string[] = [`${id}_font_name`, `${id}_font_size`, `${id}_bold`, `${id}_italic`, `${id}_line-through`,
                        `${id}_underline`, `${id}_font_color_picker`, `${id}_fill_color_picker`, `${id}_borders`,
                        `${id}_text_align`, `${id}_vertical_align`];
                    this.enableToolbarItems([{ tab: l10.getConstant('Home'), items: formatIds, enable: this.parent.allowCellFormatting }]);
                } else {
                    if (this.parent.allowMerge) {
                        const actCell: number[] = getCellIndexes(sheet.activeCell);
                        const cell: CellModel = getCell(actCell[0], actCell[1], sheet, false, true);
                        this.updateMergeBtnState(sheet, l10, cell);
                    } else {
                        this.enableToolbarItems([{ tab: l10.getConstant('Home'), items: [`${this.parent.element.id}_merge_cells`],
                            enable: false }]);
                    }
                }
            }
            break;
        case 'allowNumberFormatting':
            if (!sheet.isProtected || sheet.protectSettings.formatCells) {
                this.ribbon.enableItems(l10.getConstant('Home'), [`${id}_number_format`], this.parent.allowNumberFormatting);
            }
            break;
        case 'calculationMode':
            this.parent.notify(enableToolbarItems, [{
                tab: l10.getConstant('Formulas'), items: [this.parent.element.id + '_calc_current_sheet',
                    this.parent.element.id + '_calc_entire_sheets'], enable: this.parent.calculationMode === 'Manual'
            }]);
            if ( this.calcTypeOptions) {
                this.calcTypeOptions.items[0].iconCss = this.parent.calculationMode === 'Automatic' ? 'e-icons e-selected-icon' : '';
                this.calcTypeOptions.items[1].iconCss = this.parent.calculationMode === 'Manual' ? 'e-icons e-selected-icon' : '';
            }
            if (this.parent.calculationMode === 'Automatic') {
                this.parent.calculateNow('Workbook');
            }
            break;
        }
    }

    private openHandler(element: HTMLElement, ul: HTMLElement): void {
        if (Browser.isDevice && ul) {
            const wrapper: HTMLElement = element.parentElement as HTMLElement;
            const wrapperRect: ClientRect = wrapper.getBoundingClientRect();
            const wrapperBottom: number = wrapperRect.bottom;
            const viewportHeight: number = window.innerHeight;
            if (wrapperBottom > viewportHeight) {
                const visibleDropdownHeight: number = wrapperRect.height - (wrapperBottom - viewportHeight);
                if (visibleDropdownHeight > 70) {
                    ul.style.height = `${visibleDropdownHeight}px`;
                    ul.style.overflowY = 'auto';
                }
            }
        }
        focus(ul);
    }

    private addEventListener(): void {
        this.parent.on(ribbon, this.ribbonOperation, this);
        this.parent.on(enableToolbarItems, this.enableToolbarItems, this);
        this.parent.on(activeCellChanged, this.refreshRibbonContent, this);
        this.parent.on(updateToggleItem, this.toggleRibbonItems, this);
        this.parent.on(enableFileMenuItems, this.enableFileMenuItems, this);
        this.parent.on(hideRibbonTabs, this.hideRibbonTabs, this);
        this.parent.on(addRibbonTabs, this.addRibbonTabs, this);
        this.parent.on(addToolbarItems, this.addToolbarItems, this);
        this.parent.on(hideFileMenuItems, this.hideFileMenuItems, this);
        this.parent.on(addFileMenuItems, this.addFileMenuItems, this);
        this.parent.on(hideToolbarItems, this.hideToolbarItems, this);
        this.parent.on(enableRibbonTabs, this.enableRibbonTabs, this);
        this.parent.on(protectCellFormat, this.protectSheetHandler, this);
        this.parent.on(selectionComplete, this.updateMergeItem, this);
        this.parent.on(refreshRibbonIcons, this.refreshRibbonContent, this);
        this.parent.on(refreshRibbonIcons, this.updateReadOnlyState, this);
        this.parent.on(activeCellChanged, this.updateReadOnlyState, this);
        this.parent.on(insertDesignChart, this.insertDesignChart, this);
        this.parent.on(removeDesignChart, this.removeDesignChart, this);
        this.parent.on(insertShapeFormat, this.insertShapeFormat, this);
        this.parent.on(removeShapeFormat, this.removeShapeFormat, this);
        this.parent.on(unMerge, this.unMerge, this);
    }
    public destroy(): void {
        const parentElem: HTMLElement = this.parent.element;
        const ribbonEle: HTMLElement = this.ribbon ? this.ribbon.element : null;
        const cPickerEle: HTMLElement = this.cPickerEle;
        const id: string = parentElem.id;
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        const ribbonTabObj: Tab = getComponent(parentElem.querySelector('.e-tab') as HTMLElement, 'tab') as Tab;
        let curTabIndex: number;
        if (ribbonTabObj) { curTabIndex = ribbonTabObj.selectedItem; }
        this.switchRibbonTab(l10n.getConstant('Home'));
        ['bold', 'italic', 'line-through', 'underline', 'cut', 'copy', 'undo', 'redo', 'wrap'].forEach((name: string): void => {
            destroyComponent(select('#' + `${id}_${name}`, parentElem), Button);
        });
        if (this.pasteSplitBtn) { this.pasteSplitBtn.destroy(); } this.pasteSplitBtn = null;
        if (this.mergeSplitBtn) { this.mergeSplitBtn.destroy(); } this.mergeSplitBtn = null;
        if (this.numFormatDDB) { this.numFormatDDB.destroy(); } this.numFormatDDB = null;
        if (this.fontSizeDdb) { this.fontSizeDdb.destroy(); } this.fontSizeDdb = null;
        if (this.fontNameDdb) { this.fontNameDdb.destroy(); } this.fontNameDdb = null;
        if (this.textAlignDdb) { this.textAlignDdb.destroy(); } this.textAlignDdb = null;
        if (this.verticalAlignDdb) { this.verticalAlignDdb.destroy(); } this.verticalAlignDdb = null;
        if (this.sortingDdb) { this.sortingDdb.destroy(); } this.sortingDdb = null;
        if (this.clearDdb) { this.clearDdb.destroy(); } this.clearDdb = null;
        if (this.colorPicker) { this.colorPicker.destroy(); } this.colorPicker = null;
        if (this.calcTypeOptions) {
            this.calcTypeOptions.destroy();
            if (this.calcTypeOptions.element) {
                detach(this.calcTypeOptions.element);
            }
        }
        this.calcTypeOptions = null;
        this.destroyComponent(`${id}_borders_menu`, 'menu');
        if (this.bordersDdb) { this.bordersDdb.destroy(); } this.bordersDdb = null;
        if (this.findDdb) { this.findDdb.destroy(); } this.findDdb = null;
        if (this.aiBtn) { this.aiBtn.destroy(); } this.aiBtn = null;
        if (this.chartRibbon) {
            this.chartRibbon.destroy(id);
            this.chartRibbon = null;
        }
        this.chartManager = null;
        this.destroyComponent(`${id}_cf_menu`, 'menu');
        if (this.cfDdb) { this.cfDdb.destroy(); if (this.cfDdb.element) { this.cfDdb.element.remove(); } } this.cfDdb = null;
        this.detachPopupElement(id);
        this.parent.notify('destroyRibbonComponents', null);
        if (curTabIndex) { ribbonTabObj.selectedItem = curTabIndex; ribbonTabObj.dataBind(); }
        if (this.datavalidationDdb) { this.datavalidationDdb.destroy(); } this.datavalidationDdb = null;
        if (this.commentDdb) { this.commentDdb.destroy(); } this.commentDdb = null;
        if (this.notesDdb) { this.notesDdb.destroy(); } this.notesDdb = null;
        if (this.formControlsDdb) { this.formControlsDdb.destroy(); } this.formControlsDdb = null;
        if (cPickerEle) {
            detach(cPickerEle);
        }
        const customFormatDlg: Dialog = this.parent.serviceLocator.getService(dialog) as Dialog;
        if (customFormatDlg.dialogInstance && customFormatDlg.dialogInstance.element.classList.contains('e-custom-format-dlg')) {
            customFormatDlg.hide(true);
        }
        this.cPickerEle = null;
        if (this.border) { this.border = ''; }
        if (this.fontNameIndex) { this.fontNameIndex = null; }
        if (this.preTabIdx) { this.preTabIdx = null; }
        if (this.numPopupWidth) { this.numPopupWidth = null; }
        if (this.ribbon) { this.ribbon.destroy(); }
        if (ribbonEle) {
            detach(ribbonEle);
        }
        this.ribbon = null;
        this.cleanupButtonHandlers(id);
        this.removeEventListener();
        this.parent = null;
    }
    private cleanupButtonHandlers(id: string): void {
        const buttonMap: { [key: string]: (e: Event) => void } = {
            'bold': this.boldBtnClickHandler,
            'italic': this.italicBtnClickHandler,
            'line-through': this.lineThruBtnClickHandler,
            'underline': this.underlineBtnClickHandler,
            'sub': this.subscriptBtnClickHandler,
            'super': this.superscriptBtnClickHandler
        };
        Object.keys(buttonMap).forEach((btnName: string) => {
            const handler: (e: Event) => void = buttonMap[btnName as string];
            if (handler) {
                const btnElem: HTMLElement = this.parent.element.querySelector(`#${id}_${btnName}`) as HTMLElement;
                if (btnElem) {
                    btnElem.removeEventListener('click', handler);
                }
            }
        });
        this.boldBtnClickHandler = null;
        this.italicBtnClickHandler = null;
        this.lineThruBtnClickHandler = null;
        this.underlineBtnClickHandler = null;
        this.subscriptBtnClickHandler = null;
        this.superscriptBtnClickHandler = null;
        const menuSelectors: string[] = [
            `#${id}_chart_menu`,
            `#${id}_add_chart_menu`,
            `#${id}_cf_menu`,
            `#${id}_borders_menu`
        ];
        menuSelectors.forEach((selector: string) => {
            const menuElement: HTMLElement = this.parent.element.querySelector(selector) as HTMLElement;
            if (menuElement) {
                if (this.chartMenuKeydownHandler) {
                    EventHandler.remove(menuElement, 'keydown', this.chartMenuKeydownHandler);
                }
                if (this.cfDatabarKeydownHandler) {
                    EventHandler.remove(menuElement, 'keydown', this.cfDatabarKeydownHandler);
                }
                if (this.cfColorscaleKeydownHandler) {
                    EventHandler.remove(menuElement, 'keydown', this.cfColorscaleKeydownHandler);
                }
                if (this.insertSeriesKeydownHandler) {
                    EventHandler.remove(menuElement, 'keydown', this.insertSeriesKeydownHandler);
                }
            }
        });
        if (this.chartMenuKeydownHandler) {
            this.chartMenuKeydownHandler = null;
        }
        if (this.cfDatabarKeydownHandler) {
            this.cfDatabarKeydownHandler = null;
        }
        if (this.cfColorscaleKeydownHandler) {
            this.cfColorscaleKeydownHandler = null;
        }
        if (this.insertSeriesKeydownHandler) {
            this.insertSeriesKeydownHandler = null;
        }
        // Clean up dialog handlers
        if (this.customFormatDialogHandlers.applyBtnClickHandler) {
            this.customFormatDialogHandlers.applyBtnClickHandler = null;
        }
        if (this.customFormatDialogHandlers.inputChangeHandler) {
            this.customFormatDialogHandlers.inputChangeHandler = null;
        }
        this.customFormatDialogHandlers = null;
    }
    private destroyComponent(id: string | HTMLElement, moduleName: string): void {
        let ele: HTMLElement;
        if (typeof id === 'string') {
            ele = this.parent.element.querySelector(`#${id}`) as HTMLElement;
            if (!ele) {
                ele = document.getElementById(id);
            }
        } else {
            ele = id;
        }
        if (ele) {
            if (moduleName !== 'menu' || ele.childElementCount) {
                const compObj: Menu = getComponent(ele, moduleName) as Menu;
                if (compObj) {
                    compObj.destroy();
                    if (moduleName === 'dropdown-btn') {
                        let popup: HTMLElement = this.parent.element.querySelector(`#${ele.id}-popup`) as HTMLElement;
                        if (!popup) {
                            popup = document.getElementById(`${ele.id}-popup`);
                        }
                        if (popup) { detach(popup); }
                    }
                }
            }
            if (moduleName === 'menu') { detach(ele); }
        }
    }
    private detachPopupElement(id: string): void {
        ['_conditionalformatting', '_borders'].forEach((selector: string): void => {
            const popupId: string = `${id}${selector}-popup`;
            let ddbPopup: HTMLElement = this.parent.element.querySelector(`#${popupId}`) as HTMLElement;
            if (!ddbPopup) {
                ddbPopup = document.getElementById(popupId);
            }
            if (ddbPopup) { detach(ddbPopup); }
        });
    }
    private switchRibbonTab(tabInnerText: string): void {
        let tabId: string;
        const tabTextElements: NodeListOf<Element> = this.parent.element.querySelectorAll('.e-tab-text');
        for (let i: number = 0; i < tabTextElements.length; i++) {
            const element: Element = tabTextElements[i as number];
            if (element.textContent.toLowerCase() === tabInnerText.toLowerCase()) {
                const parentElement: Element = element.closest('.e-toolbar-item');
                if (parentElement) {
                    tabId = parentElement.getAttribute('data-id');
                    break;
                }
            }
        }
        const tabObj: Tab = getComponent(this.parent.element.querySelector('.e-tab') as HTMLElement, 'tab') as Tab;
        if (tabObj && !isNullOrUndefined(tabId)) {
            tabObj.selectedItem = tabObj.getItemIndex(tabId);
            tabObj.dataBind();
        }
    }
    private removeEventListener(): void {
        if (!this.parent.isDestroyed) {
            this.parent.off(ribbon, this.ribbonOperation);
            this.parent.off(enableToolbarItems, this.enableToolbarItems);
            this.parent.off(activeCellChanged, this.refreshRibbonContent);
            this.parent.off(updateToggleItem, this.toggleRibbonItems);
            this.parent.off(enableFileMenuItems, this.enableFileMenuItems);
            this.parent.off(hideRibbonTabs, this.hideRibbonTabs);
            this.parent.off(addRibbonTabs, this.addRibbonTabs);
            this.parent.off(addToolbarItems, this.addToolbarItems);
            this.parent.off(hideFileMenuItems, this.hideFileMenuItems);
            this.parent.off(addFileMenuItems, this.addFileMenuItems);
            this.parent.off(hideToolbarItems, this.hideToolbarItems);
            this.parent.off(enableRibbonTabs, this.enableRibbonTabs);
            this.parent.off(protectCellFormat, this.protectSheetHandler);
            this.parent.off(selectionComplete, this.updateMergeItem);
            this.parent.off(refreshRibbonIcons, this.refreshRibbonContent);
            this.parent.off(refreshRibbonIcons, this.updateReadOnlyState);
            this.parent.off(activeCellChanged, this.updateReadOnlyState);
            this.parent.off(insertDesignChart, this.insertDesignChart);
            this.parent.off(removeDesignChart, this.removeDesignChart);
            this.parent.off(insertShapeFormat, this.insertShapeFormat);
            this.parent.off(removeShapeFormat, this.removeShapeFormat);
            this.parent.off(unMerge, this.unMerge);
        }
    }
}
