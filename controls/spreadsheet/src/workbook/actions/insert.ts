import { RangeModel, Workbook, getCell, SheetModel, RowModel, CellModel, getSheetIndex, getSheetName, Cell, getRow, getColumn, ColumnModel } from '../base/index';
import { insertModel, ExtendedRange, InsertDeleteModelArgs, workbookFormulaOperation, ConditionalFormatModel, updateSheetFromDataSource, refreshChart, ExtendedSheet, ExtendedThreadedCommentModel, ExtendedNoteModel, getSortedIndex, isSheetReadOnly, getSwapRange } from '../../workbook/common/index';
import { insert, insertMerge, MergeArgs, InsertDeleteEventArgs, refreshClipboard, refreshInsertDelete } from '../../workbook/common/index';
import { ModelType, CellStyleModel, updateRowColCount, beginAction, workbookReadonlyAlert, ActionEventArgs, getRangeIndexes, getRangeAddress, isReadOnlyCells } from '../../workbook/common/index';
import { insertFormatRange } from '../../workbook/index';
import { IViewport, Spreadsheet } from '../../spreadsheet';

/**
 * The `WorkbookInsert` module is used to insert cells, rows, columns and sheets in to workbook.
 */
export class WorkbookInsert {
    private parent: Workbook;
    /**
     * Constructor for the workbook insert module.
     *
     * @param {Workbook} parent - Specifies the workbook.
     * @private
     */
    constructor(parent: Workbook) {
        this.parent = parent;
        this.addEventListener();
    }
    // tslint:disable-next-line
    private insertModel(args: InsertDeleteModelArgs): void {
        if (!args.model) {
            return;
        }
        let index: number; let model: RowModel[] = []; let mergeCollection: MergeArgs[]; let isModel: boolean;
        let maxHgtObj: object[];
        if (typeof (args.start) === 'number') {
            index = args.start; args.end = args.end || index;
            if (index > args.end) {
                index = args.end; args.end = args.start; args.start = index;
            }
            if (args.modelType === 'Row' && index < args.model.maxHgts.length) {
                maxHgtObj = [];
            }
            for (let i: number = index; i <= args.end; i++) {
                model.push({});
                if (maxHgtObj) {
                    maxHgtObj.push(null);
                }
            }
        } else {
            if (args.start) {
                index = args.start[0].index || 0;
                model = args.start;
                isModel = true;
            } else {
                index = 0;
                model.push({});
            }
            if (args.modelType === 'Row' && index < args.model.maxHgts.length) {
                maxHgtObj = [];
                model.forEach((): void => {
                    maxHgtObj.push(null);
                });
            }
        }
        const eventArgs: InsertDeleteEventArgs = { model: model, index: index, modelType: args.modelType, insertType: args.insertType,
            cancel: false, isUndoRedo: args.isUndoRedo, filterPredicates: args.filterPredicates, filterRange: args.filterRange,
            sortCollection: args.sortCollection };
        const actionArgs: ActionEventArgs = { eventArgs: eventArgs, action: 'insert' };
        const isSuspended: boolean = this.parent.paintSuspendCount > 0;
        if (args.isAction) {
            this.parent.notify(beginAction, actionArgs);
            if (eventArgs.cancel) {
                return;
            }
            if (!actionArgs.skipReadOnly) {
                let isReadOnly: boolean = args.modelType === 'Sheet' ? this.parent.isReadOnly : isSheetReadOnly(this.parent);
                if (!isReadOnly && args.modelType !== 'Sheet') {
                    const sheet: SheetModel = this.parent.getActiveSheet();
                    const range: number[] = getSwapRange(getRangeIndexes(sheet.selectedRange));
                    const row: RowModel = getRow(sheet, range[0]);
                    const column: ColumnModel = getColumn(sheet, range[1]);
                    if ((row && !row.isReadOnly) && (column && !column.isReadOnly)) {
                        isReadOnly = isReadOnlyCells(this.parent, range);
                    }
                }
                if (isReadOnly) {
                    this.parent.notify(workbookReadonlyAlert, null);
                    return;
                }
            }
            delete eventArgs.cancel;
            eventArgs.isAction = args.isAction;
        }
        const insertArgs: InsertDeleteEventArgs = { startIndex: index, endIndex: index + model.length - 1, modelType: args.modelType, sheet:
            args.model, isInsert: true, formulaChanges: args.formulaChanges };
        if (args.modelType === 'Row') {
            if (args.checkCount !== undefined && args.model.rows && args.checkCount === args.model.rows.length) {
                return;
            }
            this.parent.notify(refreshInsertDelete, insertArgs);
            args.model = <SheetModel>args.model;
            if (!args.model.rows) {
                args.model.rows = [];
            }
            if (isModel && args.model.usedRange.rowIndex > -1 && index > args.model.usedRange.rowIndex) {
                for (let i: number = args.model.usedRange.rowIndex; i < index - 1; i++) {
                    model.splice(0, 0, {});
                }
            }
            const frozenRow: number = this.parent.frozenRowCount(args.model);
            if (index < frozenRow || (index <= frozenRow && args.freezePane)) {
                const newFrozenRows: number = args.model.frozenRows + model.length - ((index === frozenRow && frozenRow > 0) ? 1 : 0);
                this.parent.setSheetPropertyOnMute(args.model, 'frozenRows', newFrozenRows);
                eventArgs.freezePane = true;
            }
            args.model.rows.splice(index, 0, ...model);
            if (maxHgtObj) {
                args.model.maxHgts.splice(index, 0, ...maxHgtObj);
            }
            //this.setInsertInfo(args.model, index, model.length, 'count');
            if (!isSuspended) {
                this.setRowColCount(insertArgs.startIndex, insertArgs.endIndex, args.model, 'row');
            } else {
                this.parent.queuePaintAction('insertRow_count', () => {
                    this.setRowColCount(insertArgs.startIndex, insertArgs.endIndex, args.model, 'row');
                });
            }
            if (index > args.model.usedRange.rowIndex) {
                this.parent.setUsedRange(index + (model.length - 1), args.model.usedRange.colIndex, args.model, true);
            } else {
                this.parent.setUsedRange(args.model.usedRange.rowIndex + model.length, args.model.usedRange.colIndex, args.model, true);
            }
            const curIdx: number = index + model.length; let style: CellStyleModel; let cell: CellModel; let newStyle: CellStyleModel;
            let parentCell: CellModel; let mergeArgs: MergeArgs;
            for (let i: number = 0; i <= args.model.usedRange.colIndex; i++) {
                if (args.model.rows[curIdx as number] && args.model.rows[curIdx as number].cells &&
                    args.model.rows[curIdx as number].cells[i as number]) {
                    cell = args.model.rows[curIdx as number].cells[i as number];
                    if (cell.rowSpan !== undefined && cell.rowSpan < 0 && cell.colSpan === undefined) {
                        mergeArgs = { range: [curIdx, i, curIdx, i], insertCount: model.length, insertModel: 'Row' };
                        this.parent.notify(insertMerge, mergeArgs);
                        if (!eventArgs.freezePane && <number>mergeArgs.range[0] < frozenRow && <number>mergeArgs.range[2] > frozenRow) {
                            eventArgs.freezePane = true;
                        }
                    }
                }
                parentCell = getCell(index - 1, i, args.model, false, true);
                style = parentCell.style;
                cell = getCell(index + model.length, i, args.model, false, true);
                if (style || parentCell.wrap || parentCell.format) {
                    if (style) {
                        newStyle = {};
                        Object.keys(style).forEach((key: string) => {
                            if (!(key === 'borderLeft' || key === 'borderRight' || key === 'borderTop' || key === 'borderBottom')) {
                                newStyle[key as string] = style[key as string];
                            }
                        });
                        if (cell.style) {
                            this.checkBorder(cell.style, args.model.rows[index - 1].cells[i as number].style, newStyle);
                        }
                    }
                    if (!args.isUndoRedo || args.isRedo) {
                        model.forEach((row: RowModel): void => {
                            if (!row.cells) { row.cells = []; }
                            if (!row.cells[i as number]) { row.cells[i as number] = {}; }
                            if (style) {
                                if (!row.cells[i as number].style) { row.cells[i as number].style = {}; }
                                Object.assign(row.cells[i as number].style, newStyle);
                            }
                            if (parentCell.wrap) {
                                row.cells[i as number].wrap = true;
                            }
                            if (parentCell.format) {
                                row.cells[i as number].format = parentCell.format;
                            }
                        });
                    }
                }
            }
            eventArgs.sheetCount = args.model.rows.length;
        } else if (args.modelType === 'Column') {
            if (args.checkCount !== undefined && args.model.columns && args.checkCount === args.model.columns.length) { return; }
            this.parent.notify(refreshInsertDelete, insertArgs);
            args.model = <SheetModel>args.model;
            if (!args.model.columns) { args.model.columns = []; }
            if (index && !args.model.columns[index - 1]) {
                args.model.columns[index - 1] = {};
            }
            args.model.columns.splice(index, 0, ...model);
            const frozenCol: number = this.parent.frozenColCount(args.model);
            if (index < frozenCol || (index <= frozenCol && args.freezePane)) {
                const newFrozenCols: number = args.model.frozenColumns + model.length - ((index === frozenCol && frozenCol > 0) ? 1 : 0);
                this.parent.setSheetPropertyOnMute(args.model, 'frozenColumns', newFrozenCols);
                eventArgs.freezePane = true;
            }
            //this.setInsertInfo(args.model, index, model.length, 'fldLen', 'Column');
            if (!isSuspended) {
                this.setRowColCount(insertArgs.startIndex, insertArgs.endIndex, args.model, 'col');
            } else {
                this.parent.queuePaintAction('insertCol_count', () => {
                    this.setRowColCount(insertArgs.startIndex, insertArgs.endIndex, args.model, 'col');
                });
            }
            if (index > args.model.usedRange.colIndex) {
                this.parent.setUsedRange(args.model.usedRange.rowIndex, index + (model.length - 1), args.model, true);
            } else {
                this.parent.setUsedRange(args.model.usedRange.rowIndex, args.model.usedRange.colIndex + model.length, args.model, true);
            }
            if (!args.model.rows) { args.model.rows = []; }
            const cellModel: CellModel[] = [];
            if (!args.columnCellsModel) { args.columnCellsModel = []; }
            for (let i: number = 0; i < model.length; i++) { cellModel.push(null); }
            mergeCollection = [];
            let cell: CellModel; let style: CellStyleModel; let newStyle: CellStyleModel;
            let parentCell: CellModel;
            for (let i: number = 0; i <= args.model.usedRange.rowIndex; i++) {
                if (!args.model.rows[i as number]) {
                    args.model.rows[i as number] = { cells: [] };
                } else if (!args.model.rows[i as number].cells) {
                    args.model.rows[i as number].cells = [];
                }
                if (index && !args.model.rows[i as number].cells[index - 1]) {
                    args.model.rows[i as number].cells[index - 1] = {};
                }
                args.model.rows[i as number].cells.splice(index, 0, ...(args.columnCellsModel[i as number] &&
                    args.columnCellsModel[i as number].cells ? args.columnCellsModel[i as number].cells : cellModel));
                const curIdx: number = index + model.length;
                cell = args.model.rows[i as number].cells[curIdx as number];
                if (cell && cell.colSpan !== undefined && cell.colSpan < 0 && cell.rowSpan === undefined) {
                    mergeCollection.push(<MergeArgs>{
                        range: [i, curIdx, i, curIdx], insertCount: cellModel.length, insertModel: 'Column'
                    });
                } else if (args.isUndoRedo && !args.isRedo) {
                    let mergeIdx: number;
                    for (let colIdx: number = index; colIdx < curIdx; colIdx++) {
                        cell = args.model.rows[i as number].cells[colIdx as number];
                        if (cell && cell.colSpan !== undefined && cell.colSpan < 0 && cell.rowSpan === undefined) {
                            mergeIdx = colIdx;
                        } else {
                            break;
                        }
                    }
                    if (mergeIdx) {
                        mergeCollection.push(<MergeArgs>{ range: [i, mergeIdx, i, mergeIdx], insertCount: 0, insertModel: 'Column' });
                    }
                }
                parentCell = getCell(i, index - 1, args.model, false, true);
                style = parentCell.style;
                cell = getCell(i, index + model.length, args.model, false, true);
                if (style || parentCell.wrap || parentCell.format) {
                    if (style) {
                        newStyle = {};
                        Object.keys(style).forEach((key: string) => {
                            if (!(key === 'borderLeft' || key === 'borderRight' || key === 'borderTop' || key === 'borderBottom')) {
                                newStyle[key as string] = style[key as string];
                            }
                        });
                        if (cell.style) {
                            this.checkBorder(cell.style, args.model.rows[i as number].cells[index - 1].style, newStyle);
                        }
                    }
                    if (!args.isUndoRedo || args.isRedo) {
                        for (let j: number = index; j < curIdx; j++) {
                            if (!args.model.rows[i as number].cells[j as number]) {
                                args.model.rows[i as number].cells[j as number] = {};
                            }
                            if (style) {
                                if (!args.model.rows[i as number].cells[j as number].style) {
                                    args.model.rows[i as number].cells[j as number].style = {};
                                }
                                Object.assign(args.model.rows[i as number].cells[j as number].style, newStyle);
                            }
                            if (parentCell.wrap) {
                                args.model.rows[i as number].cells[j as number].wrap = true;
                            }
                            if (parentCell.format) {
                                args.model.rows[i as number].cells[j as number].format = parentCell.format;
                            }
                        }
                    }
                }
            }
            mergeCollection.forEach((mergeArgs: MergeArgs): void => {
                this.parent.notify(insertMerge, mergeArgs);
                if (!eventArgs.freezePane && <number>mergeArgs.range[1] < frozenCol && <number>mergeArgs.range[3] > frozenCol) {
                    eventArgs.freezePane = true;
                }
            });
            eventArgs.sheetCount = args.model.columns.length;
        } else {
            if (args.checkCount !== undefined && args.checkCount === this.parent.sheets.length) { return; }
            const sheetModel: SheetModel[] = model as SheetModel[];
            const sheetName: string = getSheetName(this.parent);
            const isFromUpdateAction: boolean = (args as unknown as { isFromUpdateAction: boolean }).isFromUpdateAction;
            for (let i: number = 0; i < sheetModel.length; i++) {
                if (sheetModel[i as number].name) {
                    for (let j: number = 0; j < this.parent.sheets.length; j++) {
                        if (sheetModel[i as number].name === this.parent.sheets[j as number].name) {
                            sheetModel.splice(i, 1); i--; break;
                        }
                    }
                }
            }
            if (!sheetModel.length) { return; }
            delete model[0].index; this.parent.createSheet(index, model); let id: number;
            if (args.activeSheetIndex) {
                eventArgs.activeSheetIndex = args.activeSheetIndex;
                this.parent.setProperties({ activeSheetIndex: args.activeSheetIndex }, true);
            } else if (!args.isAction && args.start < this.parent.activeSheetIndex) {
                this.parent.setProperties({ activeSheetIndex: this.parent.skipHiddenSheets(this.parent.activeSheetIndex) }, true);
            }
            if (isFromUpdateAction) {
                this.parent.setProperties({ activeSheetIndex: getSheetIndex(this.parent, sheetName) }, true);
            }
            model.forEach((sheet: SheetModel): void => {
                if (isModel) { this.updateRangeModel(sheet.ranges); }
                const viewport: IViewport = (this.parent as Spreadsheet).viewport;
                const refreshRange: number[] = [viewport.topIndex, viewport.leftIndex, viewport.bottomIndex, viewport.rightIndex];
                const args: { sheet: SheetModel, indexes: number[], promise?: Promise<Cell>, resolveAfterFullDataLoaded?: boolean } = {
                    sheet: sheet, resolveAfterFullDataLoaded: true,
                    indexes: refreshRange, promise: new Promise((resolve: Function) => { resolve((() => { /** */ })()); })
                };
                this.parent.notify(updateSheetFromDataSource, args);
                id = sheet.id;
                this.parent.notify(workbookFormulaOperation, {
                    action: 'addSheet', visibleName: sheet.name, sheetName: 'Sheet' + id, sheetId: id });
            });
            eventArgs.activeSheetIndex = args.activeSheetIndex;
            eventArgs.sheetCount = this.parent.sheets.length;
        }
        const postInsertUIWork: () => void = (): void => {
            const startIndex: number = index;
            const endIndex: number = index + model.length - 1;
            this.insertConditionalFormats(args, startIndex, endIndex);
            const start: number = args.isUndoRedo ? insertArgs.startIndex : args.start as number;
            const end: number = args.isUndoRedo ? insertArgs.endIndex : args.end as number;
            this.insertComments(args, start, end, startIndex, endIndex);
            this.insertNotes(args, start, end, startIndex, endIndex);
            this.parent.notify(
                refreshClipboard,
                { start: startIndex, end: endIndex, modelType: args.modelType, model: args.model, isInsert: true });
            if (this.parent.chartColl && this.parent.chartColl.length) {
                this.parent.notify(refreshChart, { range: getRangeIndexes(args.model.selectedRange) });
            }
        };
        if (args.modelType !== 'Sheet') {
            eventArgs.activeSheetIndex = getSheetIndex(this.parent, args.model.name);
            if (!isSuspended) {
                postInsertUIWork();
            } else {
                this.parent.queuePaintAction('insertSheet', () => { postInsertUIWork(); });
            }
        }
        this.parent.notify(insert, actionArgs);
    }
    private setRowColCount(startIdx: number, endIdx: number, sheet: SheetModel, layout: string): void {
        const prop: string = layout + 'Count';
        this.parent.setSheetPropertyOnMute(sheet, prop, sheet[`${prop}`] + ((endIdx - startIdx) + 1));
        if (sheet.id === this.parent.getActiveSheet().id) {
            this.parent.notify(
                updateRowColCount, { index: sheet[`${prop}`] - 1, update: layout, isInsert: true, start: startIdx, end: endIdx });
        }
    }
    private updateRangeModel(ranges: RangeModel[]): void {
        ranges.forEach((range: RangeModel): void => {
            if (range.dataSource) {
                range.startCell = range.startCell || 'A1';
                range.showFieldAsHeader = range.showFieldAsHeader === undefined || range.showFieldAsHeader;
                range.template = range.template || '';
                range.address = range.address || 'A1';
            }
        });
    }
    private checkBorder(style: CellStyleModel, adjStyle: CellStyleModel, newStyle: CellStyleModel): void {
        if (style.borderLeft && style.borderLeft === adjStyle.borderLeft) { newStyle.borderLeft = style.borderLeft; }
        if (style.borderRight && style.borderRight === adjStyle.borderRight) { newStyle.borderRight = style.borderRight; }
        if (style.borderTop && style.borderTop === adjStyle.borderTop) { newStyle.borderTop = style.borderTop; }
        if (style.borderBottom && style.borderBottom === adjStyle.borderBottom) { newStyle.borderBottom = style.borderBottom; }
    }
    private setInsertInfo(sheet: SheetModel, startIndex: number, count: number, totalKey: string, modelType: ModelType = 'Row'): void {
        const endIndex: number = count = startIndex + (count - 1);
        sheet.ranges.forEach((range: ExtendedRange): void => {
            if (range.info && startIndex < range.info[`${totalKey}`]) {
                if (!range.info[`insert${modelType}Range`]) {
                    range.info[`insert${modelType}Range`] = [[startIndex, endIndex]];
                } else {
                    range.info[`insert${modelType}Range`].push([startIndex, endIndex]);
                }
                range.info[`${totalKey}`] += ((endIndex - startIndex) + 1);
            }
        });
    }
    private insertConditionalFormats(args: InsertDeleteModelArgs, startIndex: number, endIndex:  number): void {
        const cfCollection: ConditionalFormatModel[] = args.model.conditionalFormats;
        if (args.prevAction === 'delete') {
            this.parent.setSheetPropertyOnMute(args.model, 'conditionalFormats', args.conditionalFormats);
        } else if (cfCollection) {
            for (let i: number = 0, cfLength: number = cfCollection.length; i < cfLength; i++) {
                cfCollection[i as number].range = getRangeAddress(
                    insertFormatRange(args, getRangeIndexes(cfCollection[i as number].range), !args.isAction && !args.isUndoRedo,
                                      startIndex, endIndex));
            }
        }
    }

    private insertComments(args: InsertDeleteModelArgs, startIdx: number, endIdx: number, startIndex: number, endIndex:  number): void {
        if (args.prevAction === 'delete') {
            const insertCount: number = (endIdx + 1) - startIdx;
            const existing: ExtendedThreadedCommentModel[] = (args.model as ExtendedSheet).comments;
            for (let i: number = 0; i < existing.length; i++) {
                const comment: ExtendedThreadedCommentModel = existing[i as number];
                if (args.modelType === 'Row' && comment.address[0] >= startIdx) {
                    comment.address[0] += insertCount;
                    const commentModel: ExtendedThreadedCommentModel = getCell(comment.address[0], comment.address[1],
                                                                               args.model, null, true).comment;
                    if (commentModel) {
                        commentModel.address[0] = comment.address[0];
                    }
                } else if (args.modelType === 'Column' && comment.address[1] >= startIdx) {
                    comment.address[1] += insertCount;
                    const commentModel: ExtendedThreadedCommentModel = getCell(comment.address[0], comment.address[1],
                                                                               args.model, null, true).comment;
                    if (commentModel) {
                        commentModel.address[1] = comment.address[1];
                    }
                }
            }
            for (let j: number = 0; j < args.comments.length; j++) {
                const restored: ExtendedThreadedCommentModel = args.comments[j as number];
                const idx: number = getSortedIndex((args.model as ExtendedSheet).comments,
                                                   [restored.address[0], restored.address[1]], true);
                (args.model as ExtendedSheet).comments.splice(idx, 0, restored);
            }
            return;
        }
        const comments: ExtendedThreadedCommentModel[] = (args.model as ExtendedSheet).comments;
        if (comments) {
            for (let i: number = 0; i < comments.length; i++) {
                const address: number[] = comments[i as number].address;
                if ((args.modelType === 'Row' && address[0] >= startIdx) || (args.modelType === 'Column' && address[1] >= startIdx)) {
                    const commentAddress: number[] = [address[0], address[1], address[0], address[1]];
                    const updatedaddress: number[] = insertFormatRange(args, commentAddress, !args.isAction && !args.isUndoRedo,
                                                                       startIndex, endIndex);
                    comments[i as number].address = [updatedaddress[2], updatedaddress[3]];
                    const comment: ExtendedThreadedCommentModel = getCell(updatedaddress[2], updatedaddress[3],
                                                                          args.model, null, true).comment;
                    if (comment) {
                        comment.address = [updatedaddress[2], updatedaddress[3]];
                    }
                }
            }
        }
    }

    private insertNotes(args: InsertDeleteModelArgs, startIdx: number, endIdx: number, startIndex: number, endIndex:  number): void {
        if (args.prevAction === 'delete') {
            const insertCount: number = (endIdx + 1) - startIdx;
            const existing: ExtendedNoteModel[] = (args.model as ExtendedSheet).notes;
            for (let i: number = 0; i < existing.length; i++) {
                const note: ExtendedNoteModel = existing[i as number];
                if (args.modelType === 'Row' && note.rowIdx >= startIdx) {
                    note.rowIdx = note.rowIdx + insertCount;
                    const noteModel: ExtendedNoteModel = getCell(note.rowIdx, note.colIdx,
                                                                 args.model, null, true).notes as ExtendedNoteModel;
                    if (noteModel) {
                        noteModel.rowIdx = note.rowIdx;
                    }
                } else if (args.modelType === 'Column' && note.colIdx >= startIdx) {
                    note.colIdx = note.colIdx + insertCount;
                    const noteModel: ExtendedNoteModel = getCell(note.rowIdx, note.colIdx,
                                                                 args.model, null, true).notes as ExtendedNoteModel;
                    if (noteModel) {
                        noteModel.colIdx = note.colIdx;
                    }
                }
            }
            for (let j: number = 0; j < args.notes.length; j++) {
                const restored: ExtendedNoteModel = args.notes[j as number];
                const idx: number = getSortedIndex((args.model as ExtendedSheet).notes,
                                                   [restored.rowIdx, restored.colIdx], false);
                (args.model as ExtendedSheet).notes.splice(idx, 0, restored);
            }
            return;
        }
        const notes: ExtendedNoteModel[] = (args.model as ExtendedSheet).notes;
        if (notes) {
            for (let i: number = 0; i < notes.length; i++) {
                const note: ExtendedNoteModel = notes[i as number];
                if ((args.modelType === 'Row' && note.rowIdx >= startIdx) || (args.modelType === 'Column' && note.colIdx >= startIdx)) {
                    const noteAddress: number[] = [note.rowIdx, note.colIdx, note.rowIdx, note.colIdx];
                    const updatedaddress: number[] = insertFormatRange(args, noteAddress, !args.isAction && !args.isUndoRedo,
                                                                       startIndex, endIndex);
                    notes[i as number].rowIdx = updatedaddress[2];
                    notes[i as number].colIdx = updatedaddress[3];
                    const noteModel: ExtendedNoteModel = getCell(updatedaddress[2], updatedaddress[3],
                                                                 args.model, null, true).notes as ExtendedNoteModel;
                    if (noteModel) {
                        noteModel.rowIdx = updatedaddress[2];
                        noteModel.colIdx = updatedaddress[3];
                    }
                }
            }
        }
    }

    private addEventListener(): void {
        this.parent.on(insertModel, this.insertModel, this);
    }
    /**
     * Destroy workbook insert module.
     *
     * @returns {void} - destroy the workbook insert module.
     */
    public destroy(): void {
        this.removeEventListener();
        this.parent = null;
    }
    private removeEventListener(): void {
        if (!this.parent.isDestroyed) {
            this.parent.off(insertModel, this.insertModel);
        }
    }
    /**
     * Get the workbook insert module name.
     *
     * @returns {string} - Return the string.
     */
    public getModuleName(): string {
        return 'workbookinsert';
    }
}
