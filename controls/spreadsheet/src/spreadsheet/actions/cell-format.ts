import { Spreadsheet, ICellRenderer, clearViewer, getTextHeightWithBorder, getDefaultHeight } from '../../spreadsheet/index';
import { getExcludedColumnWidth, selectRange, getLineHeight, getBorderHeight, completeAction, readonlyAlert, CellRenderArgs } from '../common/index';
import { setRowEleHeight, setMaxHgt, getTextHeight, getMaxHgt, getLines, IRowRenderer, textOverflow } from '../common/index';
import { CellFormatArgs, getRowHeight, applyCellFormat, CellStyleModel, Workbook, clearFormulaDependentCells, isReadOnlyCells, addListValidationDropdown, RowModel } from '../../workbook/index';
import { SheetModel, isHiddenRow, getCell, getRangeIndexes, getSheetIndex, activeCellChanged, clearCFRule } from '../../workbook/index';
import { wrapEvent, getRangeAddress, ClearOptions, clear, activeCellMergedRange, cellValidation } from '../../workbook/index';
import { CellStyleExtendedModel, CellModel, beginAction, isHeightCheckNeeded, CFArgs } from '../../workbook/index';
import { getSwapRange, skipHiddenIdx, isHiddenCol, isImported, getFormattedCellObject, NumberFormatArgs } from '../../workbook/index';
import { removeClass, isNullOrUndefined } from '@syncfusion/ej2-base';
import { deleteChart, deleteImage } from '../common/index';
import { updateCell } from '../../workbook/common/util';
/**
 * CellFormat module allows to format the cell styles.
 */
export class CellFormat {
    private parent: Spreadsheet;
    private checkHeight: boolean = false;
    private borders: { cell: HTMLElement, borderWidth: number, rowIdx: number }[];
    constructor(parent: Spreadsheet) {
        this.parent = parent;
        this.addEventListener();
    }
    private applyCellFormat(args: CellFormatArgs): void {
        if (args.checkHeight) {
            if (!this.checkHeight) {
                this.checkHeight = true;
            }
            this.updateRowHeight(args.rowIdx, args.colIdx, args.lastCell, args.onActionUpdate, args.outsideViewport, args.rowHeight);
            if (args.lastCell) {
                this.updateBorderLineHeight();
            }
            return;
        }
        const keys: string[] = Object.keys(args.style);
        const sheet: SheetModel = this.parent.getActiveSheet();
        if (args.lastCell && !keys.length && (getMaxHgt(sheet, args.rowIdx) <= getDefaultHeight(sheet))) {
            this.updateBorderLineHeight();
            return;
        }
        const cell: HTMLElement = args.td || this.parent.getCell(args.rowIdx, args.colIdx);
        if (cell) {
            const mergeResult: {isRowMerge: boolean, isColMerge: boolean} = this.updateMergeBorder(args, sheet);
            let cellStyleColor: string;
            if (args.formatColor && cell.style.color === args.formatColor) {
                cellStyleColor = args.style.color;
                delete args.style.color;
            }
            if (args.style.border !== undefined || args.style.borderTop !== undefined || args.style.borderLeft !== undefined) {
                const curStyle: CellStyleModel = {};
                Object.keys(args.style).forEach((key: string): void => { curStyle[`${key}`] = args.style[`${key}`]; });
                if (curStyle.border !== undefined) {
                    Object.assign(cell.style, <CellStyleModel>{ borderRight: args.style.border, borderBottom: args.style.border });
                    this.setLeftBorder(
                        args.style.border, cell, args.rowIdx, args.colIdx,
                        args.colIdx === this.parent.frozenColCount(sheet) ? args.hRow :
                            args.row, args.onActionUpdate, args.first, sheet, args.prevCell, <CellRenderArgs>args);
                    this.setTopBorder(
                        args.style.border, cell, args.rowIdx, args.colIdx, args.pRow, args.pHRow, args.onActionUpdate, args.first,
                        args.lastCell, args.manualUpdate, sheet, <CellRenderArgs>args);
                    delete curStyle.border;
                }
                if (curStyle.borderTop !== undefined) {
                    this.setTopBorder(
                        args.style.borderTop, cell, args.rowIdx, args.colIdx, args.pRow, args.pHRow, args.onActionUpdate, args.first,
                        args.lastCell, args.manualUpdate, sheet, <CellRenderArgs>args);
                    delete curStyle.borderTop;
                }
                if (curStyle.borderLeft !== undefined) {
                    this.setLeftBorder(
                        args.style.borderLeft, cell, args.rowIdx, args.colIdx,
                        args.colIdx === this.parent.frozenColCount(sheet) ? args.hRow :
                            args.row, args.onActionUpdate, args.first, sheet, args.prevCell, <CellRenderArgs>args);
                    delete curStyle.borderLeft;
                }
                if (Object.keys(curStyle).length) {
                    if (curStyle.borderBottom !== undefined) {
                        this.setThickBorderHeight(
                            curStyle.borderBottom, args.rowIdx, args.colIdx, cell, args.row, args.hRow, args.onActionUpdate, args.lastCell,
                            args.manualUpdate);
                    }
                    Object.assign(cell.style, curStyle);
                }
            } else {
                if (args.style.borderBottom !== undefined) {
                    this.setThickBorderHeight(
                        args.style.borderBottom, args.rowIdx, args.colIdx, cell, args.row, args.hRow, args.onActionUpdate, args.lastCell,
                        args.manualUpdate);
                }
                const oldStyle: CellStyleModel = {
                    fontSize: cell.style.fontSize || this.parent.cellStyle.fontSize,
                    fontFamily: (cell.style.fontFamily || this.parent.cellStyle.fontFamily) as CellStyleModel['fontFamily'],
                    fontWeight: (cell.style.fontWeight || this.parent.cellStyle.fontWeight) as CellStyleModel['fontWeight'],
                    fontStyle: (cell.style.fontStyle || this.parent.cellStyle.fontStyle) as CellStyleModel['fontStyle']
                };
                Object.assign(cell.style, args.style);
                if (cell) {
                    const dataBar: HTMLElement = cell.querySelector('.e-cf-databar') as HTMLElement;
                    if (dataBar) {
                        const dataBarValue: HTMLElement = dataBar.querySelector('.e-databar-value') as HTMLElement;
                        if (dataBarValue) {
                            dataBarValue.style.textDecoration = args.style.textDecoration;
                            if (args.style.verticalAlign) {
                                dataBarValue.style.alignItems = args.style.verticalAlign === 'top' ? 'start' :
                                    args.style.verticalAlign === 'middle' ? 'center' : 'end';
                            }
                        }
                    }
                }
                const CellElem: CellModel = getCell(args.rowIdx, args.colIdx, sheet); // Need to remove after adding span support to merge
                if (CellElem && (CellElem.rowSpan || CellElem.colSpan) && cell.offsetHeight > 0) {
                    const height: number = getTextHeight(this.parent as Workbook, CellElem.style || this.parent.cellStyle);
                    if (height > cell.offsetHeight) { setRowEleHeight(this.parent, sheet, cell.offsetHeight, args.rowIdx); }
                }
                if (args.style.fontSize && cell) {
                    const ddlCont: HTMLElement = cell.querySelector('.e-validation-list');
                    if (ddlCont) {
                        this.parent.notify(addListValidationDropdown, {
                            ddlCont: ddlCont,
                            rowIdx: args.rowIdx, colIdx: args.colIdx, updatePosition: true
                        });
                    }
                }
                if (cell && CellElem && args.manualUpdate) {
                    let oldValue: string = '';
                    if (cell.classList.contains('e-overflow-txt')) {
                        const overflowContent: HTMLElement = cell.querySelector('.e-overflow-content') as HTMLElement;
                        if (!isNullOrUndefined(CellElem.formattedText) && CellElem.formattedText !== '') {
                            oldValue = CellElem.formattedText.toString();
                        } else if (!isNullOrUndefined(CellElem.value)) {
                            oldValue = CellElem.value.toString();
                        } else if (overflowContent) {
                            oldValue = overflowContent.textContent || '';
                        }
                    }
                    this.parent.notify(textOverflow, {
                        sheet: sheet, cellArgs: {
                            rowIdx: args.rowIdx, colIdx: args.colIdx, td: cell as HTMLTableCellElement, cell: CellElem
                        }, isRefresh: true, oldValue: oldValue, oldStyle: oldStyle
                    });
                }
            }
            const cellModel: CellModel = getCell(args.rowIdx, args.colIdx, sheet, null, true);
            if (args.style.textAlign === 'justify') {
                this.parent.notify('restoreOverflowGrid', {
                    sheet: sheet, rowIdx: args.rowIdx, colIdx: args.colIdx, oldValue: cellModel.value as string, style: cellModel.style
                });
                if (!cellModel.wrap) {
                    cellModel.wrap = true;
                }
                this.parent.notify(wrapEvent, { range: [args.rowIdx, args.colIdx, args.rowIdx, args.colIdx], wrap: true, sheet: sheet });
            }
            if (!sheet.rows[args.rowIdx] || !sheet.rows[args.rowIdx].customHeight) {
                if (args.isHeightCheckNeeded) {
                    if (!args.manualUpdate) {
                        if (!cellModel.wrap && isHeightCheckNeeded(args.style)) {
                            setMaxHgt(
                                sheet, args.rowIdx, args.colIdx, getTextHeightWithBorder(
                                    this.parent, args.rowIdx, args.colIdx, sheet, args.style));
                        }
                        if (args.lastCell) {
                            const height: number = getMaxHgt(sheet, args.rowIdx);
                            const defaultHeight: number = getDefaultHeight(sheet);
                            if (height > defaultHeight && height > getRowHeight(sheet, args.rowIdx)) {
                                setRowEleHeight(this.parent, sheet, height, args.rowIdx, args.row, args.hRow);
                            }
                        }
                    } else {
                        if (!this.checkHeight) {
                            this.checkHeight = isHeightCheckNeeded(args.style, args.onActionUpdate);
                        }
                        if (cell && cell.children[0] && cell.children[0].className === 'e-cf-databar' && args.style.fontSize) {
                            (cell.children[0].querySelector('.e-databar-value') as HTMLElement).style.fontSize = args.style.fontSize;
                        }
                        if (!args.isFromAutoFillOption) {
                            this.updateRowHeight(args.rowIdx, args.colIdx, args.lastCell, args.onActionUpdate, null, args.rowHeight);
                        }
                        if (cellModel.wrap && (args.style.fontSize || args.style.fontFamily)) {
                            cell.style.lineHeight = (parseFloat(
                                (cellModel.style && cellModel.style.fontSize) || this.parent.cellStyle.fontSize) * getLineHeight(
                                cellModel.style && cellModel.style.fontFamily ? cellModel.style : this.parent.cellStyle)) + 'pt';
                        }
                    }
                }
            } else if (!cellModel.wrap && (args.style.fontSize || args.style.fontFamily)) {
                const rowIdx: number = args.viewportTopIdx === undefined ? args.rowIdx : args.viewportTopIdx;
                const size: number = getBorderHeight(rowIdx, args.colIdx, sheet);
                const hgt: number = getRowHeight(sheet, rowIdx, true) - size;
                if (hgt < getTextHeight(this.parent, cellModel.style) || (size > 1 && getRowHeight(sheet, rowIdx) < 20)) {
                    cell.style.lineHeight = `${hgt}px`;
                } else if (cell.style.lineHeight) {
                    cell.style.lineHeight = '';
                }
            }
            if (cellStyleColor !== undefined) {
                args.style.color = cellStyleColor;
            }
            if (args.onActionUpdate && cellModel.format && cellModel.format.includes('*') && (args.style.fontFamily ||
                    args.style.fontSize || (args.style.borderRight && parseInt(args.style.borderRight, 10) > 1))) {
                this.parent.notify(getFormattedCellObject, <NumberFormatArgs>{ value: cellModel.value, format: cellModel.format,
                    cell: cellModel, formattedText: cellModel.value, rowIndex: args.rowIdx, colIndex: args.colIdx, td: cell
                });
            }
            if (mergeResult.isColMerge && args.style.borderRight) {
                delete args.style.borderRight;
            }
            if (mergeResult.isRowMerge && args.style.borderBottom) {
                delete args.style.borderBottom;
            }
        } else {
            this.updateRowHeight(args.rowIdx, args.colIdx, true, args.onActionUpdate, null, args.rowHeight);
        }
        if (args.lastCell) {
            this.updateBorderLineHeight();
        }
    }
    private updateBorderLineHeight(): void {
        if (this.borders) {
            const sheet: SheetModel = this.parent.getActiveSheet();
            const rowRenderer: IRowRenderer = this.parent.serviceLocator.getService<IRowRenderer>('row');
            const borderHgt: number = rowRenderer.getBorderWidth();
            this.borders.forEach((info: { cell: HTMLElement, borderWidth: number, rowIdx: number }) => {
                const borderWidth: number = borderHgt * info.borderWidth;
                const hgt: number = getRowHeight(sheet, info.rowIdx, true);
                info.cell.style.lineHeight = hgt > borderWidth ? `${hgt - borderWidth}px` : '0px';
            });
            this.borders = null;
        }
    }
    private updateRowHeight(
        rowIdx: number, colIdx: number, isLastCell: boolean, onActionUpdate: boolean, outsideViewport?: boolean, rHeight?: number): void {
        if (this.checkHeight) {
            const sheet: SheetModel = this.parent.getActiveSheet();
            const cell: CellModel = getCell(rowIdx, colIdx, sheet, null, true);
            if (!cell.rowSpan) {
                let hgt: number = 0;
                hgt = getTextHeightWithBorder(
                    this.parent, rowIdx, colIdx, sheet, cell.style || this.parent.cellStyle,
                    cell.wrap  && !cell.colSpan ? getLines(
                        this.parent.getDisplayText(cell), getExcludedColumnWidth(sheet, rowIdx, colIdx), cell.style, this.parent.cellStyle)
                        : 1);
                const val: string = cell.value && cell.value.toString();
                if (val && val.indexOf('\n') > -1) {
                    let i: number;
                    const splitVal: string[] = val.split('\n');
                    let n: number = 0; const valLength: number = splitVal.length;
                    for (i = 0; i < valLength; i++) {
                        let lines: number = getLines(
                            splitVal[i as number],
                            getExcludedColumnWidth(sheet, rowIdx, colIdx, cell.colSpan > 1 ? colIdx + cell.colSpan - 1 : colIdx),
                            cell.style, this.parent.cellStyle);
                        if (lines === 0) {
                            lines = 1; // for empty new line
                        }
                        n = n + lines;
                    }
                    hgt = getTextHeightWithBorder(this.parent, rowIdx, colIdx, sheet, cell.style || this.parent.cellStyle, n);
                }
                const defaultHeight: number = getDefaultHeight(sheet);
                if (hgt < defaultHeight) {
                    hgt = defaultHeight; // default height
                }
                setMaxHgt(sheet, rowIdx, colIdx, hgt);
                if (!outsideViewport) {
                    const td: HTMLElement = this.parent.getCell(rowIdx, colIdx);
                    if (td && td.children[0] && td.children[0].className === 'e-cf-databar') {
                        (td.children[0] as HTMLElement).style.height = '100%';
                        (td.children[0].firstElementChild.nextElementSibling as HTMLElement).style.height = '100%';
                    }
                }
                if (isLastCell) {
                    this.checkHeight = false;
                    const maxHgt: number = rHeight ? rHeight : getMaxHgt(sheet, rowIdx);
                    const prevHgt: number = getRowHeight(sheet, rowIdx);
                    if (onActionUpdate ? maxHgt !== prevHgt : maxHgt > prevHgt) {
                        setRowEleHeight(this.parent, sheet, maxHgt, rowIdx, null, null, true, outsideViewport, maxHgt < 20);
                    }
                }
            }
        }
    }

    private updateMergeBorder(args: CellFormatArgs, sheet: SheetModel): { isRowMerge: boolean, isColMerge: boolean } {
        let isRowMerge: boolean;
        let isColMerge: boolean;
        const cellModel: CellModel = getCell(args.rowIdx, args.colIdx, sheet, null, true);
        if (cellModel.rowSpan > 1 || cellModel.colSpan > 1) {
            const mergeArgs: { range: number[] } = { range: [args.rowIdx, args.colIdx, args.rowIdx, args.colIdx] };
            this.parent.notify(activeCellMergedRange, mergeArgs);
            if (cellModel.rowSpan > 1) {
                const bottomCell: CellModel = getCell(mergeArgs.range[2], mergeArgs.range[1], sheet, null, true);
                if (bottomCell.style && bottomCell.style.borderBottom) {
                    args.style.borderBottom = bottomCell.style.borderBottom;
                    isRowMerge = true;
                }
            }
            if (cellModel.colSpan > 1) {
                const rightCell: CellModel = getCell(mergeArgs.range[0], mergeArgs.range[3], sheet, null, true);
                if (rightCell.style && rightCell.style.borderRight) {
                    args.style.borderRight = rightCell.style.borderRight;
                    isColMerge = true;
                }
            }
        }
        return { isRowMerge, isColMerge };
    }
    private setLeftBorder(
        border: string, cell: HTMLElement, rowIdx: number, colIdx: number, row: Element, actionUpdate: boolean, first: string,
        sheet: SheetModel, prevCell: HTMLElement, args: CellRenderArgs): void {
        const applyAccountingFormats: Function = (
            cell: HTMLElement, colIdx: number, cellModel: CellModel = getCell(rowIdx, colIdx, sheet, null, true)): void => {
            if (actionUpdate && cellModel.format && cellModel.format.includes('*') && parseInt(border, 10) > 1) {
                this.parent.notify(getFormattedCellObject, <NumberFormatArgs>{ value: cellModel.value, format: cellModel.format,
                    cell: cellModel, formattedText: cellModel.value, rowIndex: rowIdx, colIndex: colIdx, td: cell
                });
            }
        };
        if (first && first.includes('Column')) { return; }
        const isRtl: boolean = this.parent.enableRtl;
        const prevColIdx: number = isRtl ? colIdx + 1 : colIdx - 1;
        if (!prevCell) {
            prevCell = this.parent.getCell(rowIdx, prevColIdx, <HTMLTableRowElement>row);
        }
        if (prevCell) {
            const prevCellModel: CellModel = getCell(rowIdx, prevColIdx, sheet, false, true);
            if ((!!prevCellModel.rowSpan && prevCellModel.rowSpan !== 1) || (!!prevCellModel.colSpan && prevCellModel.colSpan !== 1)) {
                const mergeArgs: { range: number[] } = { range: [rowIdx, prevColIdx, rowIdx, prevColIdx] };
                this.parent.notify(activeCellMergedRange, mergeArgs);
                const prevMergedCell: CellModel = getCell(mergeArgs.range[0], mergeArgs.range[1], sheet, false, true);
                if (prevMergedCell.style && prevMergedCell.style.borderRight && prevMergedCell.style.borderRight !== 'none') {
                    return;
                } else {
                    const lastMergedCell: CellModel = getCell(mergeArgs.range[0], mergeArgs.range[3], sheet, null, true);
                    if (lastMergedCell.style && lastMergedCell.style.borderRight && lastMergedCell.style.borderRight !== 'none') {
                        return;
                    }
                    cell.style.borderLeft = border;
                    if (args.mergeBorderCols !== undefined && args.mergeBorderCols.indexOf(colIdx) === -1) {
                        args.mergeBorderCols.push(colIdx);
                    }
                    applyAccountingFormats(cell, colIdx);
                }
            } else {
                if (actionUpdate && border !== '' && colIdx === this.parent.viewport.leftIndex) {
                    this.parent.getMainContent().scrollLeft -= this.getBorderSize(border);
                }
                prevCell.style.borderRight = (border === 'none') ? prevCell.style.borderRight : border;
                applyAccountingFormats(prevCell, prevColIdx, prevCellModel);
            }
        } else if (!isRtl || (this.parent.scrollSettings.isFinite && colIdx === sheet.colCount - 1)) {
            cell.style.borderLeft = border;
            applyAccountingFormats(cell, colIdx);
        }
    }
    private setTopBorder(
        border: string, cell: HTMLElement, rowIdx: number, colIdx: number, pRow: HTMLElement, pHRow: HTMLElement, actionUpdate: boolean,
        first: string, lastCell: boolean, manualUpdate: boolean, sheet: SheetModel, args: CellRenderArgs): void {
        if (first && first.includes('Row')) { return; }
        let col: number = colIdx;
        const model: CellModel = getCell(rowIdx, colIdx, sheet, false, true);
        if (model.colSpan > 1 && isHiddenCol(sheet, colIdx)) {
            col = skipHiddenIdx(sheet, colIdx, true, 'columns');
            if (col > colIdx + model.colSpan - 1)  {
                col = colIdx;
            }
        }
        const prevRowIdx: number = rowIdx - 1;
        const prevCell: HTMLElement = this.parent.getCell(prevRowIdx, col, <HTMLTableRowElement>pRow);
        if (prevCell) {
            const prevCellModel: CellModel = getCell(prevRowIdx, colIdx, sheet, false, true);
            if ((!!prevCellModel.rowSpan && prevCellModel.rowSpan !== 1) || (!!prevCellModel.colSpan && prevCellModel.colSpan !== 1)) {
                const mergeArgs: { range: number[] } = { range: [prevRowIdx, colIdx, prevRowIdx, colIdx] };
                this.parent.notify(activeCellMergedRange, mergeArgs);
                const prevMergedCell: CellModel = getCell(mergeArgs.range[0], mergeArgs.range[1], sheet, false, true);
                if (prevMergedCell.style && prevMergedCell.style.borderBottom && prevMergedCell.style.borderBottom !== 'none') {
                    return;
                } else {
                    const lastMergedCell: CellModel = getCell(mergeArgs.range[2], mergeArgs.range[1], sheet, null, true);
                    if (lastMergedCell.style && lastMergedCell.style.borderBottom && lastMergedCell.style.borderBottom !== 'none') {
                        return;
                    }
                    const updateAsTopBorder: Function = (): void => {
                        cell.style.borderTop = border;
                        if (args.mergeBorderRows !== undefined && args.mergeBorderRows.indexOf(rowIdx) === -1) {
                            args.mergeBorderRows.push(rowIdx);
                        }
                        const row: RowModel = sheet.rows[rowIdx as number];
                        if (!row || !row.customHeight || !cell || model.wrap || model.rowSpan < 0 || model.colSpan < 0) {
                            return;
                        }
                        const borderHeight: number = getBorderHeight(rowIdx, colIdx, sheet, true);
                        if (borderHeight > 1) {
                            const rowHeight: number = getRowHeight(sheet, rowIdx, true);
                            const availableHeight: number = Math.max(0, rowHeight - borderHeight);
                            if (rowHeight < 20 || availableHeight < getTextHeight(this.parent, model.style)) {
                                cell.style.lineHeight = `${availableHeight}px`;
                            }
                        }
                    };
                    const colSpan: number = !!model.colSpan && model.colSpan !== 1 && (colIdx === mergeArgs.range[1] ? model.colSpan :
                        (colIdx + model.colSpan === mergeArgs.range[1] &&
                            getCell(
                                rowIdx + (!!model.rowSpan && model.rowSpan !== 1 ? model.rowSpan : 0),
                                colIdx + model.colSpan, sheet, false, true).colSpan));
                    if (colSpan && colSpan === prevMergedCell.colSpan) {
                        if (model.colSpan > 1) {
                            if (!prevMergedCell.rowSpan || prevMergedCell.rowSpan === 1) {
                                this.setThickBorderHeight(
                                    border, prevRowIdx, colIdx, prevCell, pRow, pHRow, actionUpdate, lastCell, manualUpdate);
                                prevCell.style.borderBottom = border === 'none' ? prevCell.style.borderBottom : border;
                            } else {
                                updateAsTopBorder();
                            }
                        }
                    } else {
                        updateAsTopBorder();
                    }
                }
            } else {
                if (isHiddenRow(sheet, prevRowIdx)) {
                    const index: number[] = [Number(prevCell.parentElement.getAttribute('aria-rowindex')) - 1, colIdx];
                    if ((this.parent.getCellStyleValue(['bottomPriority'], index) as CellStyleExtendedModel).bottomPriority) { return; }
                }
                if (actionUpdate && border !== '' && sheet.topLeftCell.includes(`${rowIdx + 1}`)) {
                    this.parent.getMainContent().parentElement.scrollTop -= this.getBorderSize(border);
                }
                this.setThickBorderHeight(border, prevRowIdx, colIdx, prevCell, pRow, pHRow, actionUpdate, lastCell, manualUpdate);
                prevCell.style.borderBottom = (border === 'none') ? prevCell.style.borderBottom : border;
            }
        } else {
            cell.style.borderTop = border;
        }
    }
    private setThickBorderHeight(
        border: string, rowIdx: number, colIdx: number, cell: HTMLElement, row: HTMLElement, hRow: HTMLElement, actionUpdate: boolean,
        lastCell: boolean, manualUpdate: boolean): void {
        const size: number = border ? this.getBorderSize(border) : 1; const sheet: SheetModel = this.parent.getActiveSheet();
        if (size > 2 && (!sheet.rows[rowIdx as number] || !sheet.rows[rowIdx as number].customHeight)) {
            if (manualUpdate) {
                if (!this.checkHeight) { this.checkHeight = true; }
                this.updateRowHeight(rowIdx, colIdx, lastCell, actionUpdate);
            } else {
                const prevHeight: number = getRowHeight(sheet, rowIdx);
                const rowRenderer: IRowRenderer = this.parent.serviceLocator.getService<IRowRenderer>('row');
                const height: number = Math.ceil(this.parent.calculateHeight(
                    this.parent.getCellStyleValue(['fontFamily', 'fontSize'], [rowIdx, colIdx]), 1, 3 * rowRenderer.getBorderWidth()));
                if (height > prevHeight) {
                    setMaxHgt(sheet, rowIdx, colIdx, height);
                    setRowEleHeight(this.parent, sheet, height, rowIdx, row, hRow);
                }
            }
        }
        const cellModel: CellModel = getCell(rowIdx, colIdx, sheet, null, true);
        const chkLineHgt: Function = (): boolean => {
            if (!cellModel.wrap && (cell.style.fontSize || cell.style.fontFamily)) {
                const size: number = getBorderHeight(rowIdx, colIdx, sheet);
                const hgt: number = getRowHeight(sheet, rowIdx, true) - size;
                if (hgt < getTextHeight(this.parent, cellModel.style) || (size > 1 && getRowHeight(sheet, rowIdx) < 20)) {
                    return true;
                }
            }
            return false;
        };
        if (!sheet.rows[rowIdx as number] || !sheet.rows[rowIdx as number].customHeight) {
            if (actionUpdate && (lastCell || !this.checkHeight) && size < 3) {
                if (!this.checkHeight) { this.checkHeight = true; }
                this.updateRowHeight(rowIdx, colIdx, lastCell, actionUpdate);
            }
            if (!cellModel.wrap) {
                if (size > 1 && getRowHeight(sheet, rowIdx) < 20 && !isHiddenRow(sheet, rowIdx)) {
                    if (!this.borders) {
                        this.borders = [];
                    }
                    this.borders.push({ cell: cell, borderWidth: size, rowIdx: rowIdx });
                } else if (cell.style.lineHeight && !chkLineHgt()) {
                    cell.style.lineHeight = '';
                }
            }
        } else {
            if (!cellModel.wrap) {
                if (size > 1) {
                    const hgt: number = getRowHeight(sheet, rowIdx, true) - getBorderHeight(rowIdx, colIdx, sheet, !!cell.style.borderTop);
                    if ((hgt < getTextHeight(this.parent, cellModel.style) || getRowHeight(sheet, rowIdx) < 20) && size > 1) {
                        cell.style.lineHeight = `${hgt}px`;
                    } else if (cell.style.lineHeight && !chkLineHgt()) {
                        cell.style.lineHeight = '';
                    }
                } else if (cell.style.lineHeight && !chkLineHgt()) {
                    cell.style.lineHeight = '';
                }
            }
        }
    }
    private getBorderSize(border: string): number {
        const size: string = border.split(' ')[0];
        return size === 'thin' ? 1 : (size === 'medium' ? 2 : (size === 'thick' ? 3 : (parseInt(size, 10) || 1)));
    }

    private getClearCellModel(type: string): CellModel {
        const cell: CellModel = {};
        if (type === 'Clear Contents' || type === 'Clear All') {
            cell.value = ''; cell.formula = '';
        }
        if (type === 'Clear Formats' || type === 'Clear All') {
            cell.format = 'General'; cell.style = {}; cell.wrap = false; cell.rowSpan = 1; cell.colSpan = 1;
        }
        if (type === 'Clear Hyperlinks' || type === 'Clear All') {
            cell.hyperlink = '';
        }
        if (type === 'Clear All') {
            cell.validation = {}; cell.comment = null; cell.notes = null;
        }
        return cell;
    }

    private clearObj(args: { options: ClearOptions, isAction?: boolean, isFromUpdateAction?: boolean }): void {
        const options: ClearOptions = args.options;
        const isModelOnly: boolean = this.parent.paintSuspendCount > 0;
        const range: string = options.range ? (options.range.indexOf('!') > 0) ?
            options.range.substring(options.range.lastIndexOf('!') + 1) : options.range : this.parent.getActiveSheet().selectedRange;
        const sheetIndex: number = (options.range && options.range.indexOf('!') > 0) ?
            getSheetIndex(this.parent as Workbook, options.range.substring(0, options.range.lastIndexOf('!'))) :
            this.parent.activeSheetIndex;
        const rangeIdx: number[] = getSwapRange(getRangeIndexes(range));
        const isSuspended: boolean = this.parent.paintSuspendCount > 0;
        if (!(args.isAction && !isModelOnly) && isReadOnlyCells(this.parent, rangeIdx)) {
            return;
        }
        const sheet: SheetModel = this.parent.sheets[sheetIndex as number];
        let sRIdx: number = rangeIdx[0];
        const eRIdx: number = rangeIdx[2];
        let sCIdx: number;
        let eCIdx: number;
        const overlayElements: HTMLCollection = this.parent.element.getElementsByClassName('e-ss-overlay-active');
        const isOverlay: boolean = overlayElements.length > 0;
        let clearCFArgs: CFArgs;
        let cancelledCells: { [rowIdx: number]: { [colIdx: number]: boolean } }; let skipReadOnly: boolean;
        const isSelectAll: boolean = this.parent.element.getElementsByClassName('e-prev-highlight-bottom').length > 0;
        let eventArgs: { [key: string]: object | string | number } = { range: range, type: options.type, requestType: 'clear',
            sheetIndex: sheetIndex };
        const actionBegin: Function = (): boolean => {
            if (args.isAction && !isModelOnly) {
                const beginArgs: { action: string, eventArgs: { [key: string]: object | string | number }, skipReadOnly?: boolean } = {
                    action: 'beforeClear', eventArgs: eventArgs };
                this.parent.notify(beginAction, beginArgs);
                skipReadOnly = beginArgs.skipReadOnly;
                if (!skipReadOnly && isReadOnlyCells(this.parent, rangeIdx)) {
                    this.parent.notify(readonlyAlert, null);
                    return true;
                }
            }
            return false;
        };
        const actionComplete: Function = (): void => {
            if (args.isAction && !isModelOnly) {
                eventArgs = { range: sheet.name + '!' + range, type: options.type, sheetIndex: sheetIndex };
                if (clearCFArgs) {
                    eventArgs.cfClearActionArgs = clearCFArgs.cfClearActionArgs;
                }
                this.parent.notify(completeAction, { eventArgs: eventArgs, action: 'clear', isSelectAll: isSelectAll });
            }
        };
        const isClearAll: boolean = options.type === 'Clear All';
        if (isSuspended) {
            this.parent.pendingPaintRefresh = 'fullSheet';
        }
        if (isOverlay) {
            if (options.type === 'Clear Contents' || isClearAll) {
                if (actionBegin()) { return; }
                if (overlayElements[0].classList.contains('e-datavisualization-chart')) {
                    this.parent.notify(deleteChart, {
                        id: overlayElements[0].id, sheetIdx: this.parent.activeSheetIndex + 1, clearAction: true
                    });
                } else {
                    this.parent.notify(deleteImage, {
                        id: overlayElements[0].id, sheetIdx: this.parent.activeSheetIndex + 1, clearAction: true, isClearObj: true
                    });
                }
                actionComplete();
            }
        } else {
            if (actionBegin()) { return; }
            if (options.type === 'Clear Formats' || isClearAll) {
                clearCFArgs = { range: range, sheetIdx: sheetIndex, isClear: true };
                this.parent.notify(clearCFRule, clearCFArgs);
                (args as { cfClearActionArgs?: object }).cfClearActionArgs = clearCFArgs.cfClearActionArgs;
                if (isClearAll) {
                    if (sRIdx === 0 && rangeIdx[1] === 0 && eRIdx >= sheet.usedRange.rowIndex  && rangeIdx[3] >= sheet.usedRange.colIndex) {
                        this.parent.setUsedRange(sRIdx, rangeIdx[1], sheet, false, true);
                    }
                }
            }
            const isFormatClear: boolean = options.type === 'Clear Formats' || isClearAll;
            for (sRIdx; sRIdx <= eRIdx; sRIdx++) {
                sCIdx = rangeIdx[1];
                eCIdx = rangeIdx[3];
                for (sCIdx; sCIdx <= eCIdx; sCIdx++) {
                    const cell: CellModel = getCell(sRIdx, sCIdx, sheet);
                    if (!cell) { continue; }
                    if (args.isAction && updateCell(
                        this.parent as Workbook, sheet, { cell: this.getClearCellModel(options.type), rowIdx: sRIdx, colIdx: sCIdx,
                            eventOnly: true })) {
                        // Cell cancelled through `beforeCellUpdate`, so it is skipped in the clear operation.
                        if (!cancelledCells) { cancelledCells = {}; }
                        if (!cancelledCells[sRIdx as number]) { cancelledCells[sRIdx as number] = {}; }
                        cancelledCells[sRIdx as number][sCIdx as number] = true;
                        continue;
                    }
                    if (isFormatClear) {
                        const cellElem: HTMLElement = this.parent.getCell(sRIdx, sCIdx);
                        if (isClearAll && cell.formula) {
                            this.parent.notify(clearFormulaDependentCells, { cellRef: getRangeAddress([sRIdx, sCIdx, sRIdx, sCIdx]) });
                        }
                        if (cell.wrap) {
                            this.parent.notify(wrapEvent, { range: [sRIdx, sCIdx, sRIdx, sCIdx], wrap: false, sheet: sheet });
                        }
                        if (cell.hyperlink) {
                            if (cellElem && !isSuspended) {
                                removeClass(cellElem.querySelectorAll('.e-hyperlink'), 'e-hyperlink-style');
                            }
                            if (isClearAll) {
                                this.parent.removeHyperlink(sheet.name + '!' + getRangeAddress([sRIdx, sCIdx, sRIdx, sCIdx]));
                            }
                        }
                    }
                }
            }
            const isHyperlinkClear: boolean = options.type === 'Clear Hyperlinks';
            if (cancelledCells) {
                if (isHyperlinkClear || isClearAll) {
                    // Apply the range based removal only for the cells which are not cancelled through `beforeCellUpdate`.
                    for (let rIdx: number = rangeIdx[0]; rIdx <= rangeIdx[2]; rIdx++) {
                        for (let cIdx: number = rangeIdx[1]; cIdx <= rangeIdx[3]; cIdx++) {
                            if (!(cancelledCells[rIdx as number] && cancelledCells[rIdx as number][cIdx as number])) {
                                const cellAddress: string = sheet.name + '!' + getRangeAddress([rIdx, cIdx, rIdx, cIdx]);
                                if (isHyperlinkClear) { this.parent.removeHyperlink(cellAddress); }
                                if (isClearAll) { this.parent.notify(cellValidation, { range: cellAddress, isRemoveValidation: true }); }
                            }
                        }
                    }
                }
            } else {
                if (isHyperlinkClear) { this.parent.removeHyperlink(sheet.name + '!' + range); }
                if (isClearAll) { this.parent.notify(cellValidation, { range: sheet.name + '!' + range, isRemoveValidation: true }); }
            }
            this.parent.notify(clear, { range: sheet.name + '!' + range, type: options.type,
                isAction: args.isAction === true || args.isFromUpdateAction === false, cancelledCells: cancelledCells,
                skipReadOnly: skipReadOnly });
            if (!isSuspended) {
                this.parent.serviceLocator.getService<ICellRenderer>('cell').refreshRange(
                    getSwapRange(getRangeIndexes(range)), false, false, false, options.type === 'Clear Hyperlinks' ? true : false, isImported(this.parent), !isClearAll,
                    null, true, null, isSelectAll);
                if (!args.isFromUpdateAction) {
                    this.parent.notify(selectRange, { address: range });
                }
                this.parent.notify(activeCellChanged, null);
            } else {
                this.parent.queuePaintAction('clear_selectRange' + range, () => {
                    if (!args.isFromUpdateAction) {
                        this.parent.notify(selectRange, { address: range });
                    }
                    this.parent.notify(activeCellChanged, null);
                });
            }
            actionComplete();
        }
    }

    private addEventListener(): void {
        this.parent.on(applyCellFormat, this.applyCellFormat, this);
        this.parent.on(clearViewer, this.clearObj, this);
    }
    private removeEventListener(): void {
        if (!this.parent.isDestroyed) {
            this.parent.off(applyCellFormat, this.applyCellFormat);
            this.parent.off(clearViewer, this.clearObj);
        }
    }
    /**
     * Destroy cell format module.
     *
     * @returns {void} - Destroy cell format module.
     */
    public destroy(): void {
        this.removeEventListener();
        this.parent = null;
        this.checkHeight = null;
    }
    /**
     * Get the cell format module name.
     *
     * @returns {string} - Get the cell format module name.
     */
    public getModuleName(): string {
        return 'cellformat';
    }
}
