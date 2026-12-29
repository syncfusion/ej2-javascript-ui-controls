import { Spreadsheet } from '../base/index';
import { keyDown, cut, paste, copy, clearCopy, performUndoRedo, initiateHyperlink, editHyperlink, HideShowEventArgs, renderInsertDlg, getRightIdx, getBottomOffset, keyUp, initiateComment, selectRange } from '../common/index';
import { findDlg, gotoDlg, initiateFilterUI, getFilterRange, FilterInfoArgs, FillRangeInfo, performAutoFill, focus, addNote, editNote, isDiscontinuousRange, readonlyAlert } from '../common/index';
import { setCellFormat, textDecorationUpdate, FontWeight, getCellIndexes, FontStyle, findToolDlg, getRangeIndexes, InsertDeleteModelArgs, hideShow, applyNumberFormatting, insertModel, getSwapRange, getRangeAddress, beginAction, BeforeCellFormatArgs, isReadOnlyCells } from '../../workbook/common/index';
import { CellModel, SheetModel, getColumn, isLocked as isCellLocked, exportDialog, getFormatFromType } from '../../workbook/index';
import { completeAction } from '../../spreadsheet/common/index';
import { setCell, getCell, skipHiddenIdx, selectionComplete, refreshRibbonIcons } from '../../workbook/index';
import { RowModel } from '../../workbook/base/row-model';
import { isNullOrUndefined, closest, select, getComponent, EventHandler } from '@syncfusion/ej2-base';

/**
 * Represents keyboard shortcut support for Spreadsheet.
 */
export class KeyboardShortcut {
    private parent: Spreadsheet;

    /**
     * Constructor for the Spreadsheet Keyboard Shortcut module.
     *
     * @param {Spreadsheet} parent - Specify the spreadsheet.
     * @private
     */
    constructor(parent: Spreadsheet) {
        this.parent = parent;
        this.addEventListener();
    }

    private addEventListener(): void {
        this.parent.on(keyDown, this.keyDownHandler, this);
        this.parent.on(keyUp, this.keyUpHandler, this);
    }

    private removeEventListener(): void {
        if (!this.parent.isDestroyed) {
            this.parent.off(keyDown, this.keyDownHandler);
            this.parent.off(keyUp, this.keyUpHandler);
        }
    }

    private isTrgtNotInput(e: KeyboardEvent): boolean {
        const trgt: Element = e.target as Element;
        return (!closest(trgt, '.e-filter-popup') && !closest(trgt, '.e-find-dlg') &&
            !closest(trgt, '.e-hyperlink-dlg') && !closest(trgt, '.e-sheet-tab') && !closest(trgt, '.e-name-box') &&
            !closest(trgt, '.e-link-dialog') && !closest(trgt, '.e-comment-input') && !closest(trgt, '.e-ai-assistview-panel')
        );
    }

    private getEditSelectionStyle(): { bold: boolean, italic: boolean, underline: boolean, lineThrough: boolean } {
        const style: { bold: boolean, italic: boolean, underline: boolean, lineThrough: boolean } = {
            bold: true, italic: true, underline: true, lineThrough: true };
        const sel: Selection = document.getSelection();
        const editor: HTMLElement = select('#' + this.parent.element.id + '_edit', this.parent.element) as HTMLElement;
        if (!sel.rangeCount || !editor) {
            return style;
        }
        const range: Range = sel.getRangeAt(0);
        const walker: TreeWalker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT, null);
        for (let node: Node = walker.nextNode(); node; node = walker.nextNode()) {
            if (node.nodeValue && range.intersectsNode(node)) {
                const nodeStyle: CSSStyleDeclaration = node.parentElement.style;
                style.bold = style.bold && nodeStyle.fontWeight === 'bold';
                style.italic = style.italic && nodeStyle.fontStyle === 'italic';
                style.underline = style.underline && nodeStyle.textDecoration.includes('underline');
                style.lineThrough = style.lineThrough && nodeStyle.textDecoration.includes('line-through');
            }
        }
        return style;
    }

    private ribbonShortCuts(e: KeyboardEvent): void {//switch between ribbon tabs
        if (this.parent.showRibbon && e.altKey && !e.ctrlKey && !e.shiftKey) {
            const tabObj: { items: { disabled: boolean, cssClass: string }[], select: Function } = getComponent(
                this.parent.element.querySelector('.e-ribbon .e-tab') as HTMLElement,
                'tab') as { items: { disabled: boolean, cssClass: string }[], select: Function };
            let tabIdx: number;
            if (e.keyCode === 72) { /*alt + H =home*/
                tabIdx = 1;
            } else if (e.keyCode === 78) {    /*alt + N =insert */
                tabIdx = 2;
            } else if (e.keyCode === 65) { /*alt + A =data */
                tabIdx = 4;
            } else if (e.keyCode === 87) {    /*alt + W =view*/
                tabIdx = 6;
            } else if (e.keyCode === 82) {    /*alt + R =review*/
                tabIdx = 5;
            } else if (e.keyCode === 77) {    /*alt + M =formula */
                tabIdx = 3;
            } else if (e.keyCode === 70) { /*alt + F =file */
                e.preventDefault();
                select('#' + this.parent.element.id + '_File', this.parent.element).click();
            } else if (e.keyCode === 18) {     /** alt = active tab focus */
                e.preventDefault();
                const activeCell: number[] = getCellIndexes(this.parent.getActiveSheet().activeCell);
                const args: FilterInfoArgs = { sheetIdx: this.parent.activeSheetIndex };
                this.parent.notify(getFilterRange, args);
                if (!(args.hasFilter && args.filterRange && args.filterRange[0] === activeCell[0] && args.filterRange[1] <= activeCell[1] &&
                    args.filterRange[3] >= activeCell[1])) {
                    const actEle: HTMLElement = document.activeElement as HTMLElement;
                    if (!actEle.classList.contains('e-spreadsheet-edit') && !actEle.classList.contains('e-sheet-rename') &&
                        actEle.id !== `${this.parent.element.id}_name_box` && !closest(actEle, '.e-dropdown-btn') &&
                        !closest(actEle, '.e-split-btn') && !closest(actEle, '.e-popup-open') &&
                        !actEle.classList.contains('e-formula-bar')) {
                        const cell: HTMLElement = this.parent.getCell(activeCell[0], activeCell[1]);
                        if (cell && cell.querySelector('.e-validation-list')) {
                            return;
                        }
                        if (closest(actEle, '.e-ribbon')) {
                            focus(this.parent.element);
                            return;
                        }
                        for (let i: number = 0; i <= this.parent.ribbonModule.ribbon.items.length; i++) {
                            if (i === this.parent.ribbonModule.ribbon.selectedTab) {
                                const focusEle: HTMLElement = this.parent.element.querySelector('.e-toolbar-items').children[i + 2].children[0] as HTMLElement;
                                focusEle.setAttribute('tabindex', '0');
                                focus(focusEle);
                                return;
                            }
                        }
                    }
                }
            }
            if (tabIdx) {
                if (!tabObj.items[tabIdx as number].disabled && !tabObj.items[tabIdx as number].cssClass.includes('e-hide')) {
                    e.preventDefault();
                    tabObj.select(tabIdx, Object.assign(e, { isShortcut: true }));
                } else {
                    focus(this.parent.element);
                }
            }
        }
    }

    private keyUpHandler(e: KeyboardEvent): void {
        if (e.keyCode === 37 || e.keyCode === 39) {
            const activeEle: Element = document.activeElement;
            if (activeEle.classList.contains('e-colorpicker-wrapper') || activeEle.classList.contains('e-split-btn-wrapper')) {
                const colorPickerBtn: HTMLElement = activeEle.querySelector('.e-split-btn');
                if (colorPickerBtn) {
                    focus(colorPickerBtn);
                }
            }
        } else if (e.keyCode === 13) {
            const target: HTMLElement = e.target as HTMLElement;
            if (target.classList.contains('e-scroll-nav')) {
                const focusScroll: Function = (): void => {
                    if (!target.getAttribute('tabindex')) {
                        target.setAttribute('tabindex', '0');
                        focus(target);
                    }
                    EventHandler.remove(target, 'blur', focusScroll);
                };
                EventHandler.add(target, 'blur', focusScroll, this);
            }
        }
    }

    private keyDownHandler(e: KeyboardEvent): void {
        const isSelectionNone: boolean = this.parent.selectionSettings.mode === 'None';
        this.ribbonShortCuts(e);
        const sheet: SheetModel = this.parent.getActiveSheet();
        const target: Element = e.target as Element;
        const textarea: HTMLTextAreaElement = e.target as HTMLTextAreaElement;
        if (!isNullOrUndefined(textarea) && textarea.classList.contains('e-addNoteContainer')) {
            return;
        }
        if ((e.ctrlKey || e.metaKey) && this.isTrgtNotInput(e)) {
            if (!closest(target, '.e-find-dlg') && !isSelectionNone) {
                if ([79, 83].indexOf(e.keyCode) > -1) {
                    e.preventDefault();
                } else if (e.keyCode === 65 && !e.shiftKey && !this.parent.isEdit) {
                    e.preventDefault();
                    this.selectAll();
                }
            }
            const indexes: number[] = getCellIndexes(sheet.activeCell);
            if (e.keyCode === 79) { /*Ctrl + O*/
                if (this.parent.allowOpen && this.parent.openUrl) {
                    select('#' + this.parent.element.id + '_fileUpload', this.parent.element).click();
                }
            } else if (e.keyCode === 83) { /*Ctrl + S*/
                if (this.parent.saveUrl && this.parent.allowSave) {
                    this.parent.notify(exportDialog, null);
                }
            } else if (e.keyCode === 67 && !isSelectionNone) { /*Ctrl + C*/
                this.parent.notify(copy, { promise: Promise });
            } else if (e.keyCode === 75 && !isSelectionNone) {  /*Ctrl + K*/
                const row: RowModel = sheet.rows[indexes[0]];
                let cell: CellModel; e.preventDefault();
                if (!isNullOrUndefined(row)) {
                    cell = row.cells[indexes[1]];
                }
                if (isNullOrUndefined(cell)) {
                    setCell(indexes[0], indexes[1], sheet, cell, false);
                }
                if (cell && cell.hyperlink) {
                    this.parent.notify(editHyperlink, null);
                } else {
                    this.parent.notify(initiateHyperlink, null);
                }
            } else if (e.keyCode === 90 && !isSelectionNone) { /* Ctrl + Z */
                if (!this.parent.isEdit) {
                    e.preventDefault(); this.parent.notify(performUndoRedo, { isUndo: true });
                }
            } else if (e.keyCode === 89 && !isSelectionNone) { /* Ctrl + Y */
                if (!this.parent.isEdit) {
                    e.preventDefault(); this.parent.notify(performUndoRedo, { isUndo: false });
                }
            } else if ((e.keyCode === 82 || e.keyCode === 68) && !isSelectionNone) { /* Ctrl + R */ /* Ctrl + D */
                e.preventDefault();
                const selectRange: number[] = getSwapRange(getRangeIndexes(sheet.selectedRange));
                const startCell: { colIndex?: number, rowIndex?: number } = { colIndex: selectRange[1], rowIndex: selectRange[0] };
                let direction: string; let dataRange: string;
                if (e.keyCode === 68) {
                    if (selectRange[0] === selectRange[2]) {
                        startCell.rowIndex = selectRange[0] - 1;
                    } else {
                        selectRange[0] += 1;
                    }
                    dataRange = getRangeAddress([startCell.rowIndex, startCell.colIndex, startCell.rowIndex, selectRange[3]]);
                    direction = 'Down';
                } else {
                    if (selectRange[1] === selectRange[3]) {
                        startCell.colIndex = selectRange[1] - 1;
                    } else {
                        selectRange[1] += 1;
                    }
                    direction = 'Right';
                    dataRange = getRangeAddress([startCell.rowIndex, startCell.colIndex, selectRange[2], startCell.colIndex]);
                }
                if (startCell.rowIndex < 0 || startCell.colIndex < 0) {
                    return;
                }
                this.parent.notify(performAutoFill, {
                    fillType: getCell(startCell.rowIndex, startCell.colIndex, sheet, false, true).formula ? 'FillSeries' : 'CopyCells',
                    dAutoFillCell: dataRange, rangeInfo: <FillRangeInfo>{
                        direction: direction, startCell: startCell,
                        endCell: { rowIndex: selectRange[2], colIndex: selectRange[3] }, fillRange: selectRange
                    }
                });
                this.parent.notify(selectionComplete, { type: 'mousedown' });
                this.parent.notify(refreshRibbonIcons, null);
            }
            const isLocked: boolean = sheet.isProtected && isCellLocked(
                getCell(indexes[0], indexes[1], sheet), getColumn(sheet, indexes[1]));
            if (e.keyCode === 70 && !isSelectionNone && this.parent.allowFindAndReplace) { /* Ctrl + F */
                e.preventDefault();
                const findInput: HTMLInputElement = document.querySelector('.e-text-findNext-short') as HTMLInputElement;
                if (findInput) {
                    findInput.focus();
                } else {
                    this.parent.notify(findToolDlg, {});
                }
            }
            if ((!isLocked || !sheet.isProtected || e.keyCode === 86) && e.keyCode !== 70 && !isSelectionNone) {
                if (e.keyCode === 71) { /* Ctrl + G */
                    e.preventDefault(); this.parent.notify(gotoDlg, null);
                }
                else if (e.keyCode === 72) {  /* Ctrl + H */
                    e.preventDefault();
                    const findInput: HTMLInputElement = document.querySelector('.e-text-findNext') as HTMLInputElement;
                    if (findInput) {
                        findInput.focus();
                    } else {
                        this.parent.notify(findDlg, null);
                    }
                } else if (e.keyCode === 88) { /* Ctrl + X */
                    this.parent.notify(cut, { promise: Promise });
                } else if (e.keyCode === 86) {  /* Ctrl + v */
                    this.parent.notify(paste, { isAction: true });
                }
                if (e.shiftKey && e.keyCode === 76 && !this.parent.isEdit && !sheet.isProtected) { /* Ctrl + Shift + L */
                    e.preventDefault();
                    this.parent.notify(initiateFilterUI, {});
                }
            }
            if (!isSelectionNone && (!sheet.isProtected || sheet.protectSettings.formatCells)) {
                if (e.keyCode === 66) {  /* Ctrl + B */
                    e.preventDefault();
                    if (this.parent.isEdit) {
                        // In edit mode, apply rich text formatting only
                        this.parent.notify('editOperation', {
                            action: 'richTextFormat', fontWeight: this.getEditSelectionStyle().bold ? 'normal' : 'bold' });
                    } else {
                        // Outside edit mode, apply cell-level formatting
                        let value: FontWeight = this.parent.getCellStyleValue( ['fontWeight'], indexes).fontWeight;
                        value = value === 'bold' ? 'normal' : 'bold';
                        this.parent.notify(setCellFormat, { style: { fontWeight: value }, onActionUpdate: true, refreshRibbon: true });
                    }
                } else if (e.keyCode === 73) {  /* Ctrl + I */
                    e.preventDefault();
                    if (this.parent.isEdit) {
                        // In edit mode, apply rich text formatting only
                        this.parent.notify('editOperation', {
                            action: 'richTextFormat', fontStyle: this.getEditSelectionStyle().italic ? 'normal' : 'italic' });
                    } else {
                        // Outside edit mode, apply cell-level formatting
                        let value: FontStyle = this.parent.getCellStyleValue( ['fontStyle'], indexes).fontStyle;
                        value = value === 'italic' ? 'normal' : 'italic';
                        this.parent.notify(setCellFormat, { style: { fontStyle: value }, onActionUpdate: true, refreshRibbon: true });
                    }
                } else if (e.ctrlKey && e.keyCode === 85 && !e.shiftKey) { /* Ctrl + U */
                    e.preventDefault();
                    if (this.parent.isEdit) {
                        const style: { underline: boolean, lineThrough: boolean } = this.getEditSelectionStyle();
                        const textDecoration: string = ((style.underline ? '' : 'underline ') +
                            (style.lineThrough ? 'line-through' : '')).trim() || 'none';
                        this.parent.notify('editOperation', { action: 'richTextFormat', textDecoration: textDecoration });
                    } else {
                        // Outside edit mode, apply cell-level formatting
                        this.parent.notify(textDecorationUpdate, { style: { textDecoration: 'underline' }, refreshRibbon: true });
                    }
                } else if (e.ctrlKey && e.keyCode === 53 && !e.shiftKey) { /* Ctrl + 5 */
                    e.preventDefault();
                    if (this.parent.isEdit) {
                        const style: { underline: boolean, lineThrough: boolean } = this.getEditSelectionStyle();
                        const textDecoration: string = ((style.underline ? 'underline ' : '') +
                            (style.lineThrough ? '' : 'line-through')).trim() || 'none';
                        this.parent.notify('editOperation', { action: 'richTextFormat', textDecoration: textDecoration });
                    } else {
                        // Outside edit mode, apply cell-level formatting
                        this.parent.notify(textDecorationUpdate, { style: { textDecoration: 'line-through' }, refreshRibbon: true });
                    }
                }
            }
        }
        if (e.keyCode === 27) { /*ESC*/
            this.parent.notify(clearCopy, null);
        }
        if ((((e.ctrlKey || e.metaKey) && e.keyCode === 119) || (e.keyCode === 13 && target.classList.contains('e-drop-icon')))
            && this.parent.showRibbon) { /*ctrl + f8 or Enter*/
            e.preventDefault();
            const expandCollapseIcon: HTMLElement = this.parent.element.querySelector('.e-drop-icon');
            if (expandCollapseIcon) {
                expandCollapseIcon.click();
            }
        }
        //general key actions
        if ((e.ctrlKey || e.metaKey) && !isSelectionNone) {
            if (e.keyCode === 57) {   /*ctrl + 9(row-hide)*/
                if (!sheet.isProtected || sheet.protectSettings.formatRows) {
                    e.preventDefault();
                    const indexes: number[] = getRangeIndexes(sheet.selectedRange);
                    this.parent.notify(
                        hideShow, <HideShowEventArgs>{ startIndex: indexes[0], endIndex: indexes[2], hide: !e.shiftKey, isCol: false,
                            actionUpdate: true });
                }
            } else if (e.keyCode === 48) {   /*ctrl + 0(col-hide)*/
                if (!sheet.isProtected || sheet.protectSettings.formatColumns) {
                    const indexes: number[] = getRangeIndexes(sheet.selectedRange);
                    this.parent.notify(
                        hideShow, <HideShowEventArgs>{ startIndex: indexes[1], endIndex: indexes[3], hide: !e.shiftKey, isCol: true,
                            actionUpdate: true });
                }
            }
        }

        if (e.shiftKey && !isSelectionNone) {
            if (e.keyCode === 113) {
                e.preventDefault();
                const activeCell: number[] = getCellIndexes(this.parent.getActiveSheet().activeCell);
                const cell: HTMLElement = this.parent.getCell(activeCell[0], activeCell[1]);
                if (e.ctrlKey || e.metaKey) { /*ctrl + shift + F2(Add Comment)*/
                    if (cell && !cell.querySelector('.e-addNoteIndicator')) {
                        this.parent.notify(initiateComment, null);
                    }
                } else if (!sheet.isProtected && cell && !cell.querySelector('.e-comment-indicator')) { /*shift + F2(Add note)*/
                    if (cell.querySelector('.e-addNoteIndicator')) {
                        this.parent.notify(editNote, null);
                    } else {
                        this.parent.notify(addNote, null);
                    }
                }
            } else if (e.keyCode === 114) { /*shift + F3(insert-function dialog)*/
                e.preventDefault();
                this.parent.notify(renderInsertDlg, null);
            } else if (e.keyCode === 116 && this.parent.allowFindAndReplace) { /* shift + F5 */
                e.preventDefault();
                this.parent.notify(findToolDlg, {});
            } else if (e.keyCode === 121) { /* Context menu open Shift+F10 */
                const className: string = document.activeElement.className;
                if (['e-spreadsheet', 'e-cell', 'e-header-cell', 'e-clipboard', 'e-rowhdr-table', 'e-selectall-table', 'e-main-panel', 'e-tab-wrap'].some((cls: string) => className.includes(cls))) {
                    this.focusTarget(sheet);
                }
            }
        }
        if (e.altKey && !isSelectionNone) {
            if ((e.ctrlKey || e.metaKey) && e.keyCode === 78) {/*ctrl+alt+N*/
                e.preventDefault();
                this.parent.refresh(true);
            } else if (e.keyCode === 113 && this.parent.saveUrl) { /*alt + F2*/
                e.preventDefault();
                this.parent.notify(exportDialog, null);
            }
        }

        //number-formatting
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && !isSelectionNone) {
            if (!sheet.isProtected || sheet.protectSettings.formatCells) {
                const range: string = sheet.selectedRange;
                let format: string;
                if (e.keyCode === 192) { /*ctrl + shift + ~(General)*/
                    format = 'General';
                } else if (e.keyCode === 52) { /*ctrl + shift + $(currency)*/
                    format = getFormatFromType('CurrencyWithColorCode' as 'Currency');
                } else if (e.keyCode === 53) { /*ctrl + shift + %(percent)*/
                    format = '0%';
                } else if (e.keyCode === 54) { /*ctrl + shift + ^(scentific)*/
                    format = getFormatFromType('Scientific');
                } else if (e.keyCode === 51) { /*ctrl + shift + #(Date)*/
                    format = 'dd-mmm-yy';
                } else if (e.keyCode === 50) { /*ctrl + shift + @(Time)*/
                    format = 'h:mm AM/PM';
                } else if (e.keyCode === 49) { /*ctrl + shift + !(Number)*/
                    format = getFormatFromType('Number');
                } else if (e.keyCode === 55) {    /*ctrl + shift + 7*/
                    e.preventDefault();
                    const border: string = '1px solid #000000';
                    this.parent.notify(setCellFormat, { style: { border: border }, onActionUpdate: true, borderType: 'Outer' });
                }
                if (format) {
                    const eventArgs: { format: string, range: string, cancel: boolean, requestType: string } = {
                        format: format, range: range, cancel: false, requestType: 'NumberFormat'
                    };
                    const actionArgs: BeforeCellFormatArgs = {
                        range: sheet.name + '!' + eventArgs.range, format: eventArgs.format, requestType: 'NumberFormat'
                    };
                    this.parent.trigger('beforeCellFormat', eventArgs);
                    const beginArgs: { action: string, eventArgs: object, skipReadOnly?: boolean } = {
                        eventArgs: eventArgs, action: 'format' };
                    this.parent.notify(beginAction, beginArgs);
                    if (!beginArgs.skipReadOnly && !eventArgs.cancel &&
                        isReadOnlyCells(this.parent, getSwapRange(getRangeIndexes(range)))) {
                        this.parent.notify(readonlyAlert, null);
                    } else if (!eventArgs.cancel) {
                        this.parent.notify(applyNumberFormatting, eventArgs);
                        this.parent.notify(selectionComplete, { type: 'mousedown' });
                        this.parent.notify(completeAction, { eventArgs: actionArgs, action: 'format' });
                        this.parent.notify(refreshRibbonIcons, null);
                    }
                }
            }
            if (e.keyCode === 85) { /*ctrl + shift + U*/
                e.preventDefault();
                const formulaExpand: HTMLElement = this.parent.element.querySelector('.e-formula-bar-panel .e-drop-icon');
                if (formulaExpand) {
                    formulaExpand.click();
                }
            }
        }

        if (e.keyCode === 122 && e.shiftKey && !e.ctrlKey && !this.parent.isProtected) { // shift+f11
            this.parent.notify(insertModel, <InsertDeleteModelArgs>{
                model: this.parent, start: this.parent.activeSheetIndex + 1, end:
                    this.parent.activeSheetIndex + 1, modelType: 'Sheet', isAction: true, activeSheetIndex: this.parent.activeSheetIndex + 1
            });
        }
        if (e.shiftKey && e.altKey && e.keyCode === 75 && this.parent.showSheetTabs) { /* Shift + Alt + K*/
            (this.parent.element.querySelector('.e-sheets-list') as HTMLElement).click();
        }
    }
    private focusTarget(sheet: SheetModel): void {
        const indexes: number[] = getSwapRange(getRangeIndexes(sheet.selectedRange));
        const isRowSelected: boolean = (indexes[1] === 0 && indexes[3] === sheet.colCount - 1);
        const isColSelected: boolean = (indexes[0] === 0 && indexes[2] === sheet.rowCount - 1);
        let target: HTMLElement;
        if (isRowSelected && isColSelected) {
            target = this.parent.element.querySelector('.e-selectall');
        } else if (isRowSelected) {
            const frozenRow: number = this.parent.frozenRowCount(sheet);
            if (indexes[0] < frozenRow) {
                const freezeHdrRow: HTMLTableRowElement = this.parent.getRow(indexes[0], this.parent.sheetModule.getSelectAllTable());
                target = freezeHdrRow && freezeHdrRow.cells[0];
            } else {
                indexes[0] = skipHiddenIdx(sheet, indexes[0], true);
                const topIdx: number = skipHiddenIdx(sheet, getRangeIndexes(sheet.paneTopLeftCell)[0], true);
                const bottomIdx: number = getBottomOffset(this.parent, topIdx).index;
                let hdrRow: HTMLTableRowElement;
                if (indexes[0] > topIdx && indexes[0] < bottomIdx) {
                    hdrRow = this.parent.getRow(indexes[0], this.parent.getRowHeaderTable());
                } else if (indexes[0] >= bottomIdx) {
                    hdrRow = this.parent.getRow(bottomIdx - 1, this.parent.getRowHeaderTable());
                } else {
                    hdrRow = this.parent.getRow(topIdx + 1, this.parent.getRowHeaderTable());
                }
                target = hdrRow && hdrRow.cells[0];
            }
        } else if (isColSelected) {
            const frozenCol: number = this.parent.frozenColCount(sheet);
            if (indexes[1] < frozenCol) {
                const freezeHdrRow: HTMLTableRowElement = this.parent.element.querySelector('.e-selectall-container .e-header-row');
                target = freezeHdrRow && this.parent.getCell(0, indexes[1], freezeHdrRow);
            } else {
                indexes[1] = skipHiddenIdx(sheet, indexes[1], true, 'columns');
                const leftIdx: number = skipHiddenIdx(sheet, getRangeIndexes(sheet.paneTopLeftCell)[1], true, 'columns');
                const rightIdx: number = getRightIdx(this.parent, leftIdx);
                const hdrRow: HTMLTableRowElement = this.parent.element.querySelector('.e-column-header .e-header-row');
                if (indexes[1] > leftIdx && indexes[1] < rightIdx) {
                    target = hdrRow && this.parent.getCell(0, indexes[1], hdrRow);
                } else if (indexes[1] >= rightIdx) {
                    target = hdrRow && this.parent.getCell(0, rightIdx - 1, hdrRow);
                } else {
                    target = hdrRow && this.parent.getCell(0, leftIdx + 1, hdrRow);
                }
            }
        } else if (document.activeElement.className !== 'e-tab-wrap') {
            const topLeftIdx: number[] = getRangeIndexes(sheet.paneTopLeftCell);
            target = this.parent.getCell(indexes[0], indexes[1]);
            const frozenRow: number = this.parent.frozenRowCount(sheet);
            const frozenCol: number = this.parent.frozenColCount(sheet);
            if (indexes[0] < frozenRow && indexes[1] < frozenCol) {
                target = this.parent.getCell(indexes[0], indexes[1]);
            } else if (indexes[0] < frozenRow) {
                const leftIdx: number = getRangeIndexes(sheet.paneTopLeftCell)[1];
                const rightIdx: number = getRightIdx(this.parent, leftIdx);
                if (indexes[1] > leftIdx && indexes[1] < rightIdx) {
                    target = this.parent.getCell(indexes[0], indexes[1]);
                } else if (indexes[1] >= rightIdx) {
                    target = this.parent.getCell(indexes[0], rightIdx - 1);
                } else {
                    target = this.parent.getCell(indexes[0], leftIdx + 1);
                }
            } else if (indexes[1] < frozenCol) {
                const topIdx: number = getRangeIndexes(sheet.paneTopLeftCell)[0];
                const bottomIdx: number = getBottomOffset(this.parent, topIdx).index;
                if (indexes[0] > topIdx && indexes[0] < bottomIdx) {
                    target = this.parent.getCell(indexes[0], indexes[1]);
                } else if (indexes[0] >= bottomIdx) {
                    target = this.parent.getCell(bottomIdx - 1, indexes[1]);
                } else {
                    target = this.parent.getCell(topIdx + 1, indexes[1]);
                }
            } else {
                const topIdx: number = getRangeIndexes(sheet.paneTopLeftCell)[0];
                const bottomIdx: number = getBottomOffset(this.parent, topIdx).index;
                const leftIdx: number = getRangeIndexes(sheet.paneTopLeftCell)[1];
                const rightIdx: number = getRightIdx(this.parent, leftIdx);
                if (indexes[0] > topIdx && indexes[0] < bottomIdx) {
                    if (indexes[1] > leftIdx && indexes[1] < rightIdx) {
                        target = this.parent.getCell(indexes[0], indexes[1]);
                    } else if (indexes[1] >= rightIdx) {
                        target = this.parent.getCell(indexes[0], rightIdx - 1);
                    } else {
                        target = this.parent.getCell(indexes[0], leftIdx + 1);
                    }
                } else if (indexes[0] >= bottomIdx) {
                    if (indexes[1] > leftIdx && indexes[1] < rightIdx) {
                        target = this.parent.getCell(bottomIdx - 1, indexes[1]);
                    } else if (indexes[1] >= rightIdx) {
                        target = this.parent.getCell(bottomIdx - 1, rightIdx - 1);
                    } else {
                        target = this.parent.getCell(bottomIdx - 1, leftIdx + 1);
                    }
                } else {
                    if (indexes[1] > leftIdx && indexes[1] < rightIdx) {
                        target = this.parent.getCell(topIdx + 1, indexes[1]);
                    } else if (indexes[1] >= rightIdx) {
                        target = this.parent.getCell(topIdx + 1, rightIdx - 1);
                    } else {
                        target = this.parent.getCell(topIdx + 1, leftIdx + 1);
                    }
                }
            }
            if (!target) {
                target = this.parent.getCell(topLeftIdx[0] + 1, topLeftIdx[1] + 1);
            }
        }
        if (target) {
            focus(target);
        }
    }

    /**
     * Select the used range around the active cell, or the entire worksheet when the
     * used range is already selected.
     *
     * @returns {void}
     * @private
     */
    private selectAll(): void {
        const sheet: SheetModel = this.parent.getActiveSheet();
        const activeCellIndexes: number[] = getCellIndexes(sheet.activeCell);
        const fullSheetRange: string = getRangeAddress([0, 0, sheet.rowCount - 1, sheet.colCount - 1]);

        if (sheet.selectedRange === fullSheetRange) {
            return;
        }

        // A discontinuous selection spans more than one range, so the whole worksheet is selected.
        if (isDiscontinuousRange(sheet.selectedRange)) {
            this.selectFullSheet();
            return;
        }

        if (activeCellIndexes[0] > sheet.usedRange.rowIndex || activeCellIndexes[1] > sheet.usedRange.colIndex) {
            this.selectFullSheet();
            return;
        }

        const region: number[] = this.getCurrentRegion(activeCellIndexes[0], activeCellIndexes[1], sheet);
        const regionAddress: string = getRangeAddress(region);
        const isEmptyCell: boolean = region[0] === region[2] && region[1] === region[3] &&
            !this.hasData(region[0], region[1], sheet);

        if (isEmptyCell || sheet.selectedRange === regionAddress ||
            this.isSelectionCrossingRegion(sheet.selectedRange, region)) {
            this.selectFullSheet();
            return;
        }

        this.parent.notify(selectRange, { address: regionAddress });
    }

    /**
     * Select the entire worksheet
     *
     * @returns {void}
     * @private
     */
    private selectFullSheet(): void {
        const sheet: SheetModel = this.parent.getActiveSheet();
        this.parent.notify(selectRange, {
            address: getRangeAddress([0, 0, sheet.rowCount - 1, sheet.colCount - 1])
        });
    }

    /**
     * Get the current data region around the active cell
     *
     * The region grows while an adjacent cell holds data. A merged range is treated as a
     * single unit, so a merge that bridges two data blocks joins them into one region.
     *
     * @param {number} rowIdx - The active cell row index
     * @param {number} colIdx - The active cell column index
     * @param {SheetModel} sheet - The active sheet
     * @returns {number[]} - Range indexes [startRow, startCol, endRow, endCol]
     * @private
     */
    private getCurrentRegion(rowIdx: number, colIdx: number, sheet: SheetModel): number[] {
        const visited: Map<number, Set<number>> = new Map<number, Set<number>>();
        const queue: number[][] = [[rowIdx, colIdx]];
        const usedRowIdx: number = sheet.usedRange.rowIndex;
        const usedColIdx: number = sheet.usedRange.colIndex;
        let startRow: number = rowIdx;
        let startCol: number = colIdx;
        let endRow: number = rowIdx;
        let endCol: number = colIdx;

        visited.set(rowIdx, new Set<number>([colIdx]));

        for (const [currentRow, currentCol] of queue) {
            for (let rowOffset: number = -1; rowOffset <= 1; rowOffset++) {
                if (currentRow === rowIdx && currentCol === colIdx && rowOffset === -1 &&
                    !this.hasData(currentRow, currentCol, sheet)) {
                    continue;
                }
                for (let colOffset: number = -1; colOffset <= 1; colOffset++) {
                    if (rowOffset === 0 && colOffset === 0) {
                        continue;
                    }

                    const nextRow: number = currentRow + rowOffset;
                    const nextCol: number = currentCol + colOffset;
                    if (nextRow < 0 || nextRow > usedRowIdx || nextCol < 0 || nextCol > usedColIdx) {
                        continue;
                    }

                    let rowVisited: Set<number> = visited.get(nextRow);
                    if (!rowVisited) {
                        rowVisited = new Set<number>();
                        visited.set(nextRow, rowVisited);
                    }
                    if (rowVisited.has(nextCol) || !this.hasData(nextRow, nextCol, sheet)) {
                        continue;
                    }

                    rowVisited.add(nextCol);
                    queue.push([nextRow, nextCol]);
                    startRow = Math.min(startRow, nextRow);
                    startCol = Math.min(startCol, nextCol);
                    endRow = Math.max(endRow, nextRow);
                    endCol = Math.max(endCol, nextCol);
                }
            }
        }

        return [startRow, startCol, endRow, endCol];
    }

    /**
     * Check whether the cell holds data. A merged range is treated as a single unit,
     * so the content of its top-left cell decides the result.
     *
     * @param {number} rowIdx - The row index
     * @param {number} colIdx - The column index
     * @param {SheetModel} sheet - The active sheet
     * @returns {boolean} - True when the cell holds data
     * @private
     */
    private hasData(rowIdx: number, colIdx: number, sheet: SheetModel): boolean {
        const cell: CellModel = getCell(rowIdx, colIdx, sheet);
        if (!cell) {
            return false;
        }

        const isMergedCell: boolean = (!!cell.rowSpan && cell.rowSpan !== 1) || (!!cell.colSpan && cell.colSpan !== 1);

        return isMergedCell || (!isNullOrUndefined(cell.value) && cell.value !== '') || (!isNullOrUndefined(cell.formula) && cell.formula !== '');
    }

    /**
     * Check whether the selected range overlaps and extends beyond the used range
     *
     * @param {string} selectedRange - The selected range address
     * @param {number[]} dataRegion - The used range indexes [startRow, startCol, endRow, endCol]
     * @returns {boolean} - True if the selection crosses the used range boundary
     * @private
     */
    private isSelectionCrossingRegion(selectedRange: string, dataRegion: number[]): boolean {
        return selectedRange.split(' ').some((rangeAddress: string) => {
            const selectedRangeIndexes: number[] = getSwapRange(getRangeIndexes(rangeAddress));

            const overlapsDataRegion: boolean =
                selectedRangeIndexes[0] <= dataRegion[2] && selectedRangeIndexes[2] >= dataRegion[0] &&
                selectedRangeIndexes[1] <= dataRegion[3] && selectedRangeIndexes[3] >= dataRegion[1];

            const extendsBeyondDataRegion: boolean =
                selectedRangeIndexes[0] < dataRegion[0] || selectedRangeIndexes[1] < dataRegion[1] ||
                selectedRangeIndexes[2] > dataRegion[2] || selectedRangeIndexes[3] > dataRegion[3];

            return overlapsDataRegion && extendsBeyondDataRegion;
        });
    }

    private getModuleName(): string {
        return 'keyboardShortcut';
    }
    public destroy(): void {
        this.removeEventListener();
        this.parent = null;
    }
}
