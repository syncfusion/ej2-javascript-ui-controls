import { Workbook, CellModel, getCell, SheetModel, setCell, getSheet } from '../base/index';
import { workbookReadonlyAlert, isReadOnlyCells, setMerge, MergeArgs, getSwapRange, getRangeIndexes, mergedRange, applyMerge, activeCellMergedRange, importModelUpdate, ExtendedSheet, MergedCellModel } from './../common/index';
import { insertMerge, activeCellChanged, checkIsFormula, applyCF, ApplyCFArgs, updateCell, CellUpdateArgs } from './../common/index';
import { refreshChart } from './../common/index';
import { extend, isNullOrUndefined, isUndefined } from '@syncfusion/ej2-base';
import { Spreadsheet } from '../../spreadsheet';

/**
 * The `WorkbookMerge` module is used to merge the range of cells.
 */
export class WorkbookMerge {
    private parent: Workbook;
    /**
     * Constructor for the workbook merge module.
     *
     * @param {Workbook} parent - Specifies the workbook.
     * @private
     */
    constructor(parent: Workbook) {
        this.parent = parent;
        this.addEventListener();
    }
    private merge(args: MergeArgs): void {
        args.sheetIndex = isUndefined(args.sheetIndex) ? this.parent.activeSheetIndex : args.sheetIndex;
        const isModelOnly: boolean = this.parent.paintSuspendCount > 0;
        if (isModelOnly) {
            (this.parent as Spreadsheet).pendingPaintRefresh = 'fullSheet';
        }
        if (args.isAction && !isModelOnly) {
            const beginArgs: { action: string, eventArgs: object, skipReadOnly?: boolean } = { eventArgs: args, action: 'merge' };
            this.parent.notify('actionBegin', beginArgs);
            if (!beginArgs.skipReadOnly && isReadOnlyCells(this.parent, typeof args.range === 'string' ? getSwapRange(getRangeIndexes(args.range)) : args.range)) {
                this.parent.notify(workbookReadonlyAlert, null);
                return;
            }
        }
        if (!args.model) {
            args.model = [];
        }
        if (typeof args.range === 'string') {
            args.range = getRangeIndexes(args.range);
        }
        const range: number[] = args.range = getSwapRange(args.range);
        if (!args.skipChecking) {
            this.mergedRange(args);
        }
        if (!args.merge || args.type === 'All') {
            this.mergeAll(args, 0, 0, isModelOnly);
            if (args.refreshRibbon) {
                if (!isModelOnly) {
                    this.parent.notify(activeCellChanged, null);
                } else {
                    this.parent.queuePaintAction('merge_activeCell', (): void => { this.parent.notify(activeCellChanged, null); });
                }
            }
        } else if (args.type === 'Horizontally') {
            for (let rowIdx: number = args.range[0], endIdx: number = args.range[2]; rowIdx <= endIdx; rowIdx++) {
                args.range = [rowIdx, range[1], rowIdx, range[3]];
                this.mergeAll(args, rowIdx - range[0], 0, isModelOnly);
            }
        } else if (args.type === 'Vertically') {
            for (let colIdx: number = args.range[1], endIdx: number = args.range[3]; colIdx <= endIdx; colIdx++) {
                args.range = [range[0], colIdx, range[2], colIdx];
                this.mergeAll(args, 0, colIdx - range[1], isModelOnly);
            }
        }
        args.range = range;
        this.parent.setUsedRange(args.range[2], args.range[3]);
        if (args.isAction && !isModelOnly) {
            this.parent.notify('actionComplete', { eventArgs: args, action: 'merge' });
        }
        if (args.sheetIndex === this.parent.activeSheetIndex) {
            const selectedRange: string = getSheet(this.parent, args.sheetIndex).selectedRange;
            const hasCharts: boolean = !!(this.parent.chartColl && this.parent.chartColl.length);
            const refreshSelection: () => void = (): void => {
                this.parent.notify('selectRange', { address: selectedRange, skipChecking: true });
                if (hasCharts) {
                    this.parent.notify(refreshChart, { range: args.range });
                }
            };
            if (!isModelOnly) {
                refreshSelection();
            } else {
                this.parent.queuePaintAction('merge_selectRange', refreshSelection);
            }
        }
    }
    private mergeAll(args: MergeArgs, startRow: number = 0, startCol: number = 0, isModelOnly: boolean = false): void {
        let rowSpan: number = 0; let cell: CellModel; args.range = args.range as number[]; let colSpan: number; let cellValue: string;
        let refreshAllCF: boolean; let format: string; let modelCell: CellModel;
        const sheet: SheetModel = isUndefined(args.sheetIndex) ? this.parent.getActiveSheet() : getSheet(this.parent, args.sheetIndex);
        const updateObj: CellUpdateArgs = { cell: new Object(), rowIdx: args.range[0], colIdx: args.range[1], valChange: !args.merge,
            preventEvt: true, uiRefresh: !args.preventRefresh, skipFormatCheck: true };
        for (let rowIdx: number = args.range[0], rIdx: number = startRow; rowIdx <= args.range[2]; rowIdx++, rIdx++) {
            colSpan = 0;
            if (args.isAction && !args.model[rIdx as number]) {
                args.model.push({ cells: [] });
            }
            for (let colIdx: number = args.range[1], cIdx: number = startCol; colIdx <= args.range[3]; colIdx++, cIdx++) {
                cell = getCell(rowIdx, colIdx, sheet);
                if (cell && (cell.value || <unknown>cell.value === 0 || cell.formula) && !cellValue) {
                    cellValue = cell.formula || cell.value;
                    format = cell.format;
                }
                if (args.isAction && args.merge) {
                    modelCell = args.model[rIdx as number].cells[cIdx as number] = {};
                    extend(modelCell, cell, null, true);
                }
                if (cell) {
                    delete cell.rowSpan;
                    delete cell.colSpan;
                    modelCell = !args.merge && !args.isAction && args.model && args.model[rIdx as number] &&
                        args.model[rIdx as number].cells[cIdx as number];
                    const isManualCalcMode: boolean = this.parent.calculationMode === 'Manual' &&
                         this.parent.getActiveSheet().isSheetCalculated &&
                        !isNullOrUndefined(cell.value) && cell.value !== '';
                    if (modelCell) {
                        if (isManualCalcMode) {
                            modelCell.value = cell.value;
                        }
                        setCell(rowIdx, colIdx, sheet, modelCell);
                    } else if (args.model && args.model[rIdx as number] && args.model[rIdx as number].cells[cIdx as number]
                        && isManualCalcMode) {
                        args.model[rIdx as number].cells[cIdx as number].value = cell.value;
                    }
                }
                if (rowIdx === args.range[0] && colIdx === args.range[1]) {
                    if (args.merge) {
                        if (args.range[3] - args.range[1] > 0) {
                            updateObj.cell.colSpan = (args.range[3] - args.range[1]) + 1;
                        }
                        if (args.range[2] - args.range[0] > 0) {
                            updateObj.cell.rowSpan = (args.range[2] - args.range[0]) + 1;
                        }
                        if (isModelOnly) {
                            setCell(updateObj.rowIdx, updateObj.colIdx, sheet, updateObj.cell, !updateObj.pvtExtend);
                        } else {
                            updateCell(this.parent, sheet, updateObj);
                        }
                        updateObj.valChange = updateObj.mergedCells = true;
                        continue;
                    }
                } else {
                    updateObj.rowIdx = rowIdx; updateObj.colIdx = colIdx;
                    updateObj.cell = {};
                    if (args.merge) {
                        if (rowIdx !== args.range[0]) {
                            updateObj.cell.rowSpan = -rowSpan;
                        }
                        if (colIdx !== args.range[1]) {
                            colSpan++;
                            updateObj.cell.colSpan = -colSpan;
                        }
                    }
                }
                if (isModelOnly) {
                    setCell(updateObj.rowIdx, updateObj.colIdx, sheet, updateObj.cell, !updateObj.pvtExtend);
                } else {
                    updateCell(this.parent, sheet, updateObj);
                }
                if (!refreshAllCF) {
                    refreshAllCF = updateObj.isFormulaDependent;
                }
            }
            rowSpan++;
        }
        if (args.merge) {
            if (cellValue || <unknown>cellValue === 0) {
                delete updateObj.mergedCells;
                updateObj.cell = {};
                const curCell: CellModel = getCell(args.range[0], args.range[1], sheet);
                if (!curCell || (!curCell.value && !curCell.formula)) {
                    if (checkIsFormula(cellValue)) {
                        updateObj.cell.formula = cellValue;
                    } else {
                        updateObj.cell.value = cellValue;
                    }
                    if (format) {
                        updateObj.cell.format = format;
                    }
                }
                updateObj.rowIdx = args.range[0]; updateObj.colIdx = args.range[1];
                if (isModelOnly) {
                    setCell(updateObj.rowIdx, updateObj.colIdx, sheet, updateObj.cell, !updateObj.pvtExtend);
                } else {
                    updateCell(this.parent, sheet, updateObj);
                }
            } else if (!args.preventRefresh && !isModelOnly) {
                this.parent.notify(applyMerge, { rowIdx: args.range[0], colIdx: args.range[1] });
            }
        }
        if (!args.preventRefresh && !isModelOnly) {
            this.refreshCF(sheet, [...args.range], refreshAllCF, args.merge);
        }
    }
    private refreshCF(sheet: SheetModel, range: number[], refreshAll: boolean, isMerge: boolean): void {
        if (sheet.conditionalFormats && sheet.conditionalFormats.length) {
            if (isMerge) {
                this.parent.notify(applyCF, <ApplyCFArgs>{ indexes: [range[0], range[1]], refreshAll: refreshAll, isAction: true });
            } else {
                this.parent.notify(applyCF, <ApplyCFArgs>{ indexes: range, refreshAll: refreshAll, isAction: true });
            }
        }
    }
    private activeCellRange(args: MergeArgs): void {
        args.range = args.range as number[];
        const sheet: SheetModel = this.parent.getActiveSheet();
        let cell: CellModel = getCell(args.range[0], args.range[1], sheet);
        if (cell) {
            if (!isNullOrUndefined(cell.rowSpan) && cell.rowSpan < 0) {
                args.range[0] += cell.rowSpan;
                if (args.insertCount) {  args.range[0] -= args.insertCount; }
            }
            if (!isNullOrUndefined(cell.colSpan) && cell.colSpan < 0) {
                args.range[1] += cell.colSpan;
                if (args.insertCount) {  args.range[1] -= args.insertCount; }
            }
            cell = getCell(args.range[0], args.range[1], sheet);
            if (cell) {
                if (cell.rowSpan > 1 && (args.range[0] + (cell.rowSpan - 1) >= args.range[2] || args.insertCount)) {
                    args.range[2] = args.range[0] + (cell.rowSpan - 1);
                }
                if (cell.colSpan > 1 && (args.range[1] + (cell.colSpan - 1) >= args.range[3] || args.insertCount)) {
                    args.range[3] = args.range[1] + (cell.colSpan - 1);
                }
            }
        }
    }
    private mergedRange(args: MergeArgs): void {
        if (typeof(args.range) === 'string') { args.range = getRangeIndexes(args.range); }
        if (args.range[0] <= args.range[2] && args.range[1] <= args.range[3]) {
            this.forward(args);
        } else if (args.range[0] >= args.range[2] && args.range[1] >= args.range[3]) {
            this.reverse(args);
        } else if (args.range[0] < args.range[2] && args.range[1] > args.range[3]) {
            this.forwardReverse(args);
        } else if (args.range[0] > args.range[2] && args.range[1] < args.range[3]) {
            this.reverseForward(args);
        }
    }
    private forward(args: MergeArgs): void {
        args.range = args.range as number[];
        const sheet: SheetModel = isUndefined(args.sheetIndex) ? this.parent.getActiveSheet() : getSheet(this.parent, args.sheetIndex);
        let cell: CellModel = getCell(args.range[0], args.range[1], sheet); let endRowIdx: number; let endColIdx: number;
        let rowIdx: number = endRowIdx = args.range[0]; let colIdx: number = endColIdx = args.range[1];
        if (cell) {
            if (!isNullOrUndefined(cell.rowSpan) && cell.rowSpan < 0) {
                rowIdx = endRowIdx = args.range[0] + cell.rowSpan;
            }
            if (!isNullOrUndefined(cell.colSpan) && cell.colSpan < 0) {
                colIdx = endColIdx = args.range[1] + cell.colSpan;
            }
            cell = getCell(rowIdx, colIdx, sheet);
            if (cell) {
                if (cell.rowSpan > 1) {
                    endRowIdx += (cell.rowSpan - 1);
                    if (rowIdx + (cell.rowSpan - 1) >= args.range[2]) {
                        args.range[2] = args.range[0]; args.range[2] = rowIdx + (cell.rowSpan - 1);
                    }
                }
                if (cell.colSpan > 1) {
                    endColIdx += (cell.colSpan - 1);
                    if (colIdx + (cell.colSpan - 1) >= args.range[3]) {
                        args.range[3] = args.range[1]; args.range[3] = colIdx + (cell.colSpan - 1);
                    }
                }
            }
        }
        args.range[0] = rowIdx; args.range[1] = colIdx;
        if (args.range[0] === rowIdx && args.range[1] === colIdx && args.range[2] === endRowIdx && args.range[3] === endColIdx) {
            args.isActiveCell = true;
        }
        if (args.skipChecking) { return; }
        for (let i: number = args.range[1]; i <= args.range[3]; i++) {
            cell = getCell(args.range[2], i, sheet);
            if (cell) {
                rowIdx = args.range[2]; colIdx = i;
                if (!isNullOrUndefined(cell.colSpan) && cell.colSpan < 0) {
                    colIdx += cell.colSpan;
                    if (colIdx < args.range[1]) { args.range[1] = colIdx; }
                }
                if (!isNullOrUndefined(cell.rowSpan) && cell.rowSpan < 0) {
                    rowIdx += cell.rowSpan;
                    if (rowIdx < args.range[0]) { args.range[0] = rowIdx; }
                }
                cell = getCell(rowIdx, colIdx, sheet);
                if (cell) {
                    if (cell.colSpan > 1 && colIdx + (cell.colSpan - 1) > args.range[3]) {
                        args.range[3] = colIdx; args.range[3] = colIdx + (cell.colSpan - 1);
                    }
                    if (cell.rowSpan > 1 && rowIdx + (cell.rowSpan - 1) > args.range[2]) {
                        args.range[2] = rowIdx; args.range[2] = rowIdx + (cell.rowSpan - 1);
                    }
                }
            }
        }
        let startRowIdx: number; let startColIdx: number;
        for (let i: number = args.range[1]; i <= args.range[3]; i++) {
            cell = getCell(args.range[0], i, sheet);
            if (cell) {
                startColIdx = i; startRowIdx = args.range[0];
                if (!isNullOrUndefined(cell.colSpan) && cell.colSpan < 0) {
                    startColIdx += cell.colSpan; if (startColIdx < args.range[1]) { args.range[1] = startColIdx; }
                }
                if (!isNullOrUndefined(cell.rowSpan) && cell.rowSpan < 0) {
                    startRowIdx += cell.rowSpan; if (startRowIdx < args.range[0]) { args.range[0] = startRowIdx; }
                }
            }
        }
        for (let i: number = args.range[0]; i <= args.range[2]; i++) {
            cell = getCell(i, args.range[3], sheet);
            if (cell) {
                rowIdx = i; colIdx = args.range[3];
                if (!isNullOrUndefined(cell.rowSpan) && cell.rowSpan < 0) {
                    rowIdx += cell.rowSpan;
                    if (rowIdx < args.range[0]) { args.range[0] = rowIdx; }
                }
                if (!isNullOrUndefined(cell.colSpan) && cell.colSpan < 0) {
                    colIdx += cell.colSpan;
                    if (colIdx < args.range[1]) { args.range[1] = colIdx; }
                }
                cell = getCell(rowIdx, colIdx, sheet);
                if (cell) {
                    if (cell.rowSpan > 1 && rowIdx + (cell.rowSpan - 1) > args.range[2]) {
                        args.range[2] = rowIdx; args.range[2] = rowIdx + (cell.rowSpan - 1);
                    }
                    if (cell.colSpan > 1 && colIdx + (cell.colSpan - 1) > args.range[3]) {
                        args.range[3] = colIdx; args.range[3] = colIdx + (cell.colSpan - 1);
                    }
                }
            }
        }
    }
    private forwardReverse(args: MergeArgs): void {
        const sheet: SheetModel = this.parent.getActiveSheet();
        args.range = args.range as number[];
        let colIndex: number = args.range[1];
        let cell: CellModel = getCell(args.range[0], args.range[1], sheet);
        let rowIndex: number = args.range[0];
        if (cell) {
            if (!isNullOrUndefined(cell.colSpan) && cell.colSpan < 0) {
                colIndex += cell.colSpan; if (args.range[3] >= colIndex) { args.range[3] = colIndex; }
            }
            if (!isNullOrUndefined(cell.rowSpan) && cell.rowSpan < 0) {
                rowIndex += cell.rowSpan; if (rowIndex < args.range[0]) { args.range[0] = rowIndex; }
            }
            cell = getCell(rowIndex, colIndex, sheet);
            if (cell) {
                if (cell.rowSpan > 1 && rowIndex + (cell.rowSpan - 1) >= args.range[2]) {
                    args.range[2] = rowIndex + (cell.rowSpan - 1);
                }
                if (cell.colSpan > 1 && colIndex + (cell.colSpan - 1) >= args.range[1]) {
                    args.range[1] = colIndex + (cell.colSpan - 1);
                }
            }
        }
        args.range[0] = rowIndex;
        if (args.skipChecking) { return; }
        let rowIdx: number; let cellIdx: number;
        for (let i: number = args.range[3]; i <= args.range[1]; i++) {
            cell = getCell(args.range[2], i, sheet);
            if (cell) {
                cellIdx = i; rowIdx = args.range[2];
                if (!isNullOrUndefined(cell.rowSpan) && cell.rowSpan < 0) {
                    rowIdx += cell.rowSpan;
                    if (rowIdx < args.range[0]) { args.range[0] = rowIdx; }
                }
                if (!isNullOrUndefined(cell.colSpan) && cell.colSpan < 0) {
                    cellIdx += cell.colSpan;
                    if (cellIdx < args.range[3]) { args.range[3] = cellIdx; }
                }
                cell = getCell(rowIdx, cellIdx, sheet);
                if (cell) {
                    if (cell.rowSpan > 1 && rowIdx + (cell.rowSpan - 1) > args.range[2]) {
                        args.range[2] = rowIdx + (cell.rowSpan - 1);
                    }
                    if (cell.colSpan > 1 && cellIdx + (cell.colSpan - 1) > args.range[1]) {
                        args.range[1] = cellIdx + (cell.colSpan - 1);
                    }
                }
            }
        }
        let startRowIndex: number;
        for (let i: number = args.range[3]; i <= args.range[1]; i++) {
            cell = getCell(args.range[0], i, sheet);
            if (cell) {
                cellIdx = i; startRowIndex = args.range[0];
                if (!isNullOrUndefined(cell.rowSpan) && cell.rowSpan < 0) {
                    startRowIndex += cell.rowSpan;
                    if (startRowIndex < args.range[0]) { args.range[0] = startRowIndex; }
                }
                if (!isNullOrUndefined(cell.colSpan) && cell.colSpan < 0) { cellIdx += cell.colSpan; }
                cell = getCell(startRowIndex, cellIdx, sheet);
                if (cell) {
                    if (cell.rowSpan > 1 && startRowIndex + (cell.rowSpan - 1) > args.range[2]) {
                        args.range[2] = startRowIndex + (cell.rowSpan - 1);
                    }
                    if (cell.colSpan > 1 && cellIdx + (cell.colSpan - 1) > args.range[1]) {
                        args.range[1] = cellIdx; args.range[1] = cellIdx + (cell.colSpan - 1);
                    }
                }
            }
        }
        let colIdx: number;
        for (let i: number = args.range[0]; i <= args.range[2]; i++) {
            cell = getCell(i, args.range[3], sheet);
            if (cell) {
                startRowIndex = i; colIdx = args.range[3];
                if (!isNullOrUndefined(cell.rowSpan) && cell.rowSpan < 0) {
                    startRowIndex += cell.rowSpan;
                    if (startRowIndex < args.range[0]) { args.range[0] = startRowIndex; }
                }
                if (!isNullOrUndefined(cell.colSpan) && cell.colSpan < 0) {
                    colIdx += cell.colSpan;
                    if (colIdx < args.range[3]) { args.range[3] = colIdx; }
                }
                cell = getCell(startRowIndex, colIdx, sheet);
                if (cell) {
                    if (cell.rowSpan > 1 && startRowIndex + (cell.rowSpan - 1) > args.range[2]) {
                        args.range[2] = startRowIndex; args.range[2] = startRowIndex + (cell.rowSpan - 1);
                    }
                    if (cell.colSpan > 1 && colIdx + (cell.colSpan - 1) > args.range[1]) {
                        args.range[1] = colIdx; args.range[1] = colIdx + (cell.colSpan - 1);
                    }
                }
            }
        }
    }
    private reverse(args: MergeArgs): void {
        args.range = args.range as number[];
        let colnIdx: number = args.range[1];
        const sheet: SheetModel = isUndefined(args.sheetIndex) ? this.parent.getActiveSheet() : getSheet(this.parent, args.sheetIndex);
        let cell: CellModel = getCell(args.range[0], args.range[1], sheet);
        let rowIdx: number = args.range[0];
        if (cell) {
            if (!isNullOrUndefined(cell.colSpan) && cell.colSpan < 0) { colnIdx += cell.colSpan; }
            if (!isNullOrUndefined(cell.rowSpan) && cell.rowSpan < 0) {
                rowIdx += cell.rowSpan;
            }
            if (args.range[2] >= rowIdx) {
                args.range[2] = rowIdx;
                args.isActiveCell = true;
            }
            if (args.range[3] >= colnIdx) {
                args.range[3] = colnIdx;
                if (args.range[2] === rowIdx) { args.isActiveCell = true; }
            } else if (args.isActiveCell) {
                args.isActiveCell = false;
            }
            cell = getCell(rowIdx, colnIdx, sheet);
            if (cell) {
                if (cell.rowSpan > 1 && rowIdx + (cell.rowSpan - 1) >= args.range[0]) {
                    args.range[0] = rowIdx; args.range[0] = rowIdx + (cell.rowSpan - 1);
                }
                if (cell.colSpan > 1 && colnIdx + (cell.colSpan - 1) >= args.range[1]) {
                    args.range[1] = colnIdx; args.range[1] = colnIdx + (cell.colSpan - 1);
                }
            }
        }
        let colIdx: number = args.range[3];
        if (args.skipChecking) { return; }
        for (let i: number = args.range[3]; i <= args.range[1]; i++) {
            cell = getCell(args.range[2], i, sheet);
            if (cell) {
                colIdx = i; rowIdx = args.range[2];
                if (!isNullOrUndefined(cell.rowSpan) && cell.rowSpan < 0) {
                    rowIdx += cell.rowSpan;
                    if (rowIdx < args.range[2]) { args.range[2] = rowIdx; }
                }
                if (!isNullOrUndefined(cell.colSpan) && cell.colSpan < 0) {
                    colIdx += cell.colSpan;
                    if (colIdx < args.range[3]) { args.range[3] = colIdx; }
                }
                cell = getCell(rowIdx, colIdx, sheet);
                if (cell) {
                    if (cell.rowSpan > 1 && rowIdx + (cell.rowSpan - 1) > args.range[0]) {
                        args.range[0] = rowIdx; args.range[0] = rowIdx + (cell.rowSpan - 1);
                    }
                    if (cell.colSpan > 1 && colIdx + (cell.colSpan - 1) > args.range[1]) {
                        args.range[1] = colIdx; args.range[1] = colIdx + (cell.colSpan - 1);
                    }
                }
            }
        }
        colIdx = args.range[3];
        for (let i: number = args.range[3]; i <= args.range[1]; i++) {
            cell = getCell(args.range[0], i, sheet);
            if (cell) {
                colIdx = i; rowIdx = args.range[0];
                if (!isNullOrUndefined(cell.colSpan) && cell.colSpan < 0) { colIdx += cell.colSpan; }
                if (!isNullOrUndefined(cell.rowSpan) && cell.rowSpan < 0) { rowIdx += cell.rowSpan; }
                cell = getCell(rowIdx, colIdx, sheet);
                if (cell) {
                    if (cell.colSpan > 1 && colIdx + (cell.colSpan - 1) > args.range[1]) {
                        args.range[1] = colIdx; args.range[1] = colIdx + (cell.colSpan - 1);
                    }
                    if (cell.rowSpan > 1 && rowIdx + (cell.rowSpan - 1) > args.range[0]) {
                        args.range[0] = rowIdx; args.range[0] = rowIdx + (cell.rowSpan - 1);
                    }
                }
            }
        }
        let cellIndex: number; let rIdx: number;
        for (let i: number = args.range[2]; i <= args.range[0]; i++) {
            cell = getCell(i, args.range[3], sheet);
            if (cell) {
                rIdx = i; cellIndex = args.range[3];
                if (!isNullOrUndefined(cell.rowSpan) && cell.rowSpan < 0) {
                    rIdx += cell.rowSpan;
                    if (rIdx < args.range[2]) { args.range[2] = rIdx; }
                }
                if (!isNullOrUndefined(cell.colSpan) && cell.colSpan < 0) {
                    cellIndex += cell.colSpan;
                    if (cellIndex < args.range[3]) { args.range[3] = cellIndex; }
                }
                cell = getCell(rIdx, cellIndex, sheet);
                if (cell) {
                    if (cell.rowSpan > 1 && rIdx + (cell.rowSpan - 1) > args.range[0]) {
                        args.range[0] = rIdx; args.range[0] = rIdx + (cell.rowSpan - 1);
                    }
                    if (cell.colSpan > 1 && cellIndex + (cell.colSpan - 1) > args.range[1]) {
                        args.range[1] = cellIndex; args.range[1] = cellIndex + (cell.colSpan - 1);
                    }
                }
            }
        }
    }
    private reverseForward(args: MergeArgs): void {
        args.range = args.range as number[];
        const sheet: SheetModel = isUndefined(args.sheetIndex) ? this.parent.getActiveSheet() : getSheet(this.parent, args.sheetIndex);
        let rIdx: number = args.range[0]; let cIdx: number = args.range[1];
        let cell: CellModel = getCell(args.range[0], args.range[1], sheet);
        if (cell) {
            if (!isNullOrUndefined(cell.rowSpan) && cell.rowSpan < 0) {
                rIdx += cell.rowSpan;
                if (args.range[2] >= rIdx) { args.range[2] = rIdx; }
            }
            if (!isNullOrUndefined(cell.colSpan) && cell.colSpan < 0) {
                cIdx += cell.colSpan;
            }
            cell = getCell(rIdx, cIdx, sheet);
            if (cell) {
                if (cell.rowSpan > 1 && rIdx + (cell.rowSpan - 1) >= args.range[0]) {
                    args.range[0] = rIdx; args.range[0] = rIdx + (cell.rowSpan - 1);
                }
                if (cell.colSpan > 1 && cIdx + (cell.colSpan - 1) >= args.range[3]) {
                    args.range[3] = args.range[1]; args.range[3] = cIdx + (cell.colSpan - 1);
                }
            }
        }
        if (args.skipChecking) { return; }
        let cIndex: number = args.range[3]; let rIndex: number;
        for (let i: number = args.range[1]; i <= args.range[3]; i++) {
            cell = getCell(args.range[2], i, sheet);
            if (cell) {
                rIndex = args.range[2]; cIndex = i;
                if (!isNullOrUndefined(cell.rowSpan) && cell.rowSpan < 0) {
                    rIndex += cell.rowSpan;
                    if (rIndex < args.range[2]) { args.range[2] = rIndex; }
                }
                if (!isNullOrUndefined(cell.colSpan) && cell.colSpan < 0) {
                    cIndex += cell.colSpan;
                    if (cIndex < args.range[1]) { args.range[1] = cIndex; }
                }
                cell = getCell(rIndex, cIndex, sheet);
                if (cell) {
                    if (cell.colSpan > 1 && cIndex + (cell.colSpan - 1) > args.range[3]) {
                        args.range[3] = cIndex + (cell.colSpan - 1);
                    }
                    if (cell.rowSpan > 1 && (cell.rowSpan - 1) + rIndex > args.range[0]) { args.range[0] = (cell.rowSpan - 1) + rIndex; }
                }
            }
        }
        let sRowIdx: number; let sColIdx: number;
        for (let i: number = args.range[1]; i <= args.range[3]; i++) {
            cell = getCell(args.range[0], i, sheet);
            if (cell) {
                sColIdx = i; sRowIdx = args.range[0];
                if (!isNullOrUndefined(cell.colSpan) && cell.colSpan < 0) {
                    sColIdx += cell.colSpan; if (sColIdx < args.range[1]) { args.range[1] = sColIdx; }
                }
                if (!isNullOrUndefined(cell.rowSpan) && cell.rowSpan < 0) { sRowIdx += cell.rowSpan; }
                cell = getCell(sRowIdx, sColIdx, sheet);
                if (cell) {
                    if (cell.rowSpan > 1 && sRowIdx + (cell.rowSpan - 1) > args.range[0]) { args.range[0] = sRowIdx + (cell.rowSpan - 1); }
                }
            }
        }
        let cellIndex: number;
        for (let i: number = args.range[2]; i <= args.range[0]; i++) {
            cell = getCell(i, args.range[3], sheet);
            if (cell) {
                rIndex = i; cellIndex = args.range[3];
                if (!isNullOrUndefined(cell.rowSpan) && cell.rowSpan < 0) {
                    rIndex += cell.rowSpan;
                    if (rIndex < args.range[2]) { args.range[2] = rIndex; }
                }
                if (!isNullOrUndefined(cell.colSpan) && cell.colSpan < 0) {
                    cellIndex += cell.colSpan; if (cellIndex < args.range[1]) { args.range[1] = cellIndex; }
                }
                cell = getCell(rIndex, cellIndex, sheet);
                if (cell) {
                    if (cell.rowSpan > 1 && (cell.rowSpan - 1) + rIndex > args.range[0]) {
                        args.range[0] = (cell.rowSpan - 1) + rIndex;
                    }
                    if (cell.colSpan > 1 && (cell.colSpan - 1) + cellIndex > args.range[3]) {
                        args.range[3] = cellIndex; args.range[3] = (cell.colSpan - 1) + cellIndex;
                    }
                }
            }
        }
    }
    private insertHandler(args: MergeArgs): void {
        this.activeCellRange(args);
        args.range = args.range as number[];
        if (args.insertModel === 'Row') {
            args.range[2] += args.insertCount;
        } else {
            args.range[3] += args.insertCount;
        }
        args.preventRefresh = true; args.merge = true;
        const isModelOnly: boolean = (this.parent.paintSuspendCount > 0);
        this.mergeAll(args, 0, 0, isModelOnly);
    }

    private updateMergedCellsFromSheet(): void {
        this.parent.sheets.forEach((sheet: ExtendedSheet) => {
            if (sheet.mergedCells) {
                let rowSpan: number; let colSpan: number;
                let startRow: number; let startCol: number; let endRow: number; let endCol: number;
                let rowSpanDiff: number; let colSpanDiff: number;
                sheet.mergedCells.forEach((model: MergedCellModel) => {
                    startRow = model.address[0]; rowSpan = model.rowSpan;
                    if (startRow < sheet.rowCount && (rowSpan >= 1048576 || startRow + rowSpan >= 1048576)) {
                        rowSpan = sheet.rowCount - startRow;
                        endRow = sheet.rowCount - 1;
                    } else {
                        endRow = startRow + rowSpan - 1;
                    }
                    startCol = model.address[1]; colSpan = model.colSpan;
                    if (startCol < sheet.colCount && (colSpan >= 16384 || startCol + colSpan >= 16384)) {
                        colSpan = sheet.colCount - startCol;
                        endCol = sheet.colCount - 1;
                    } else {
                        endCol = startCol + colSpan - 1;
                    }
                    for (let rIdx: number = startRow; rIdx <= endRow; rIdx++) {
                        for (let cIdx: number = startCol; cIdx <= endCol; cIdx++) {
                            const cell: CellModel = getCell(rIdx, cIdx, sheet, true, true);
                            if (rIdx === startRow && cIdx === startCol) {
                                if (rowSpan > 1) {
                                    cell.rowSpan = rowSpan;
                                }
                                if (colSpan > 1) {
                                    cell.colSpan = colSpan;
                                }
                            } else {
                                rowSpanDiff = rIdx - startRow;
                                if (rowSpan > 1 && rowSpanDiff > 0) {
                                    cell.rowSpan = -rowSpanDiff;
                                }
                                colSpanDiff = cIdx - startCol;
                                if (colSpan > 1 && colSpanDiff > 0) {
                                    cell.colSpan = -colSpanDiff;
                                }
                            }
                            setCell(rIdx, cIdx, sheet, cell, true);
                        }
                    }
                });
                delete sheet.mergedCells;
            }
        });
    }

    private addEventListener(): void {
        this.parent.on(setMerge, this.merge, this);
        this.parent.on(mergedRange, this.mergedRange, this);
        this.parent.on(activeCellMergedRange, this.activeCellRange, this);
        this.parent.on(insertMerge, this.insertHandler, this);
        this.parent.on(importModelUpdate, this.updateMergedCellsFromSheet, this);
    }
    /**
     * Destroy workbook merge module.
     *
     * @returns {void} - destroy the workbook merge module.
     */
    public destroy(): void {
        this.removeEventListener();
        this.parent = null;
    }
    private removeEventListener(): void {
        if (!this.parent.isDestroyed) {
            this.parent.off(setMerge, this.merge);
            this.parent.off(mergedRange, this.mergedRange);
            this.parent.off(activeCellMergedRange, this.activeCellRange);
            this.parent.off(insertMerge, this.insertHandler);
            this.parent.off(importModelUpdate, this.updateMergedCellsFromSheet);
        }
    }
    /**
     * Get the workbook merge module name.
     *
     * @returns {string} - Return the string.
     */
    public getModuleName(): string {
        return 'workbookmerge';
    }
}
