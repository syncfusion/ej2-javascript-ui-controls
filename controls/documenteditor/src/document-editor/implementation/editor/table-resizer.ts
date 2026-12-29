import {
    BodyWidget, Page, Point, TableCellWidget, TableRowWidget, TableWidget,
    WColumn, WRowFormat, Widget , IWidget
} from '@syncfusion/ej2-docx-renderer';
import { DocumentEditor } from '../../document-editor';
import { isNullOrUndefined } from '@syncfusion/ej2-base';

import { HelperMethods, Selection } from '../index';

import { TableAlignment } from '../../index';
import { TableHistoryInfo, RowFormatHistoryInfo, CellFormatHistoryInfo } from '../index';
import { DocumentHelper, LayoutViewer  } from '../viewer';
/**
 * @private
 */
export class TableResizer {
    public owner: DocumentEditor;
    public documentHelper: DocumentHelper;
    public resizerPosition: number = -1;
    private lastColumnDragCells: TableCellWidget[] = undefined;
    private isLastColumnDrag: boolean = false;
    private lastColumnDragWidths: { cell: TableCellWidget, width: number }[] = undefined;
    public currentResizingTable: TableWidget = undefined;
    public startingPoint: Point;
    private isResizerEnabled: boolean = false;
    public constructor(node: DocumentEditor) {
        this.owner = node;
        this.documentHelper = this.owner.documentHelper;
        this.startingPoint = new Point(0, 0);
    }
    private get viewer(): LayoutViewer {
        return this.owner.viewer;
    }

    private getModuleName(): string {
        return 'TableResizer';
    }
    public get resizeNode(): number {
        return this.owner && this.owner.docxRenderer && this.owner.docxRenderer.editorProperties ?
            this.owner.docxRenderer.editorProperties.resizeNode : 0;
    }
    public set resizeNode(value: number) {
        if (this.owner && this.owner.docxRenderer && this.owner.docxRenderer.editorProperties) {
            this.owner.docxRenderer.editorProperties.resizeNode = value;
        }
    }
    public updateResizingHistory(touchPoint: Point): void {
        if (this.owner.editorHistoryModule) {
            this.owner.editorHistoryModule.updateResizingHistory(touchPoint, this);
        }
        this.documentHelper.isRowOrCellResizing = false;
        this.owner.docxRenderer.editorProperties.resizingRowFormat = undefined;
        this.owner.isShiftingEnabled = false;
        this.resizerPosition = -1;
        this.lastColumnDragCells = undefined;
        this.lastColumnDragWidths = undefined;
        this.isLastColumnDrag = false;
    }
    public handleResize(point: Point): void {
        this.lastColumnDragCells = undefined;
        this.lastColumnDragWidths = undefined;
        this.isLastColumnDrag = false;
        this.startingPoint.x = point.x;
        this.startingPoint.y = point.y;
        if (this.resizeNode === 0) {
            //For cell resize, the resizing flag must be set before the history relayout, otherwise the columns get rescaled.
            this.owner.documentHelper.isRowOrCellResizing = true;
            this.owner.editorHistoryModule.initResizingHistory(point, this);
        } else {
            //For row resize, the flag is set afterwards, since the relayout done while initializing the history
            //must convert the row height from points to pixels like a normal layout.
            this.owner.editorHistoryModule.initResizingHistory(point, this);
            this.owner.documentHelper.isRowOrCellResizing = true;
        }
    }

    //Table Resizing implementation starts
    public isInRowResizerArea(touchPoint: Point): boolean {
        this.documentHelper.resizerBoundaryWidth = 3 / this.documentHelper.zoomFactor;
        const position: number = this.getRowReSizerPosition(undefined, touchPoint);
        this.documentHelper.resizerBoundaryWidth = 0;
        if (position === -1) {
            return false;
        } else {
            this.resizeNode = 1;
            this.resizerPosition = position;
            return true;
        }
    }
    public isInCellResizerArea(touchPoint: Point): boolean {
        this.documentHelper.resizerBoundaryWidth = 3 / this.documentHelper.zoomFactor;
        const position: number = this.getCellReSizerPosition(touchPoint);
        if (position === -1) {
            this.isResizerEnabled = false;
            return false;
        } else {
            this.resizeNode = 0;
            this.isResizerEnabled = true;
            this.resizerPosition = position;
            return true;
        }

    }

    public getCellReSizerPosition(touchPoint: Point): number {
        let position: number = -1;
        const resizerBoundaryWidth: number = 2;
        const tableWidget: TableWidget = this.getTableWidget(touchPoint);
        const cellWidget: TableCellWidget = this.getTableCellWidget(touchPoint);
        const cellSpacing: number = isNullOrUndefined(tableWidget) ? 0 : tableWidget.tableFormat.cellSpacing;
        if (tableWidget && cellSpacing > 0) {
            this.currentResizingTable = tableWidget;
            /* eslint-disable-next-line max-len */
            if (this.documentHelper.isInsideRect(tableWidget.x - HelperMethods.convertPointToPixel(tableWidget.leftBorderWidth) - 0.25, tableWidget.y, HelperMethods.convertPointToPixel(tableWidget.leftBorderWidth) + 0.5, tableWidget.height, touchPoint)) {
                return position = 0;
            }
            let startingPointX: number = tableWidget.x;
            for (let i: number = 0; i < tableWidget.tableHolder.columns.length; i++) {
                const preferredWidth: number = HelperMethods.convertPointToPixel(
                    tableWidget.tableHolder.columns[parseInt(i.toString(), 10)].preferredWidth);
                /* eslint-disable-next-line max-len */
                if ((this.documentHelper.isInsideRect(startingPointX - 1, tableWidget.y, tableWidget.leftBorderWidth + resizerBoundaryWidth, tableWidget.height, touchPoint))) {
                    return position = i > 0 ? i : 0;
                    /* eslint-disable-next-line max-len */
                } else if (i > 0 && (this.documentHelper.isInsideRect(startingPointX + preferredWidth - resizerBoundaryWidth / 2, tableWidget.y, resizerBoundaryWidth, tableWidget.height, touchPoint))) {
                    return position = (i + 1);
                }
                startingPointX = startingPointX + preferredWidth;
            }
        } else {
            const spanningCell: TableCellWidget = isNullOrUndefined(tableWidget) ? undefined :
                this.getRowSpannedCellAtBorder(tableWidget, touchPoint, resizerBoundaryWidth, false);
            if (!isNullOrUndefined(spanningCell)) {
                this.currentResizingTable = tableWidget;
                return position = tableWidget.isBidiTable ? (spanningCell.columnIndex + spanningCell.cellFormat.columnSpan) :
                    spanningCell.columnIndex;
            }
            const rightSpanningCell: TableCellWidget = isNullOrUndefined(tableWidget) ? undefined :
                this.getRowSpannedCellAtBorder(tableWidget, touchPoint, resizerBoundaryWidth, true);
            if (!isNullOrUndefined(rightSpanningCell)) {
                this.currentResizingTable = tableWidget;
                return position = tableWidget.isBidiTable ? rightSpanningCell.columnIndex :
                    (rightSpanningCell.columnIndex + rightSpanningCell.cellFormat.columnSpan);
            }
            if (!isNullOrUndefined(cellWidget)) {
                this.currentResizingTable = cellWidget.ownerTable;
                /* eslint-disable-next-line max-len */
                if (this.documentHelper.isInsideRect(cellWidget.x - cellWidget.margin.left - resizerBoundaryWidth / 2, cellWidget.y - cellWidget.margin.top, resizerBoundaryWidth, cellWidget.height + cellWidget.margin.top + cellWidget.margin.bottom, touchPoint)) {
                    return position = this.currentResizingTable.isBidiTable ? (cellWidget.columnIndex + cellWidget.cellFormat.columnSpan) :
                        cellWidget.columnIndex;
                } else if ((isNullOrUndefined(cellWidget.nextRenderedWidget) || this.currentResizingTable.isBidiTable)
                    /* eslint-disable-next-line max-len */
                    && this.documentHelper.isInsideRect(cellWidget.x + cellWidget.margin.right + cellWidget.width - resizerBoundaryWidth / 2, cellWidget.y - cellWidget.margin.top, resizerBoundaryWidth, cellWidget.height + cellWidget.margin.top + cellWidget.margin.bottom, touchPoint)) {
                    return position = this.currentResizingTable.isBidiTable ? cellWidget.columnIndex :
                        (cellWidget.columnIndex + cellWidget.cellFormat.columnSpan);
                } else if (cellWidget.childWidgets.length > 0) {
                    return this.getCellReSizerPositionInternal(cellWidget, touchPoint); // Gets the nested table resizer position.
                }
            }
        }
        return position;
    }

    /**
     * Gets the cell that spans vertically into the row under the touch point and whose left (or right) border is under the touch point.
     * Such a cell has no widget in that row (it is merged with the cell above), so the cell hit test returns nothing there.
     * @param {TableWidget} table - Specifies the table widget.
     * @param {Point} touchPoint - Specifies the touch point.
     * @param {number} boundaryWidth - Specifies the resizer boundary width.
     * @param {boolean} isRightBorder - Specifies whether the right border is checked.
     * @returns {TableCellWidget} Returns the row spanned cell.
     */
    private getRowSpannedCellAtBorder(
        table: TableWidget, touchPoint: Point, boundaryWidth: number, isRightBorder: boolean
    ): TableCellWidget {
        for (let i: number = 1; i < table.childWidgets.length; i++) {
            const row: TableRowWidget = table.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
            if (row.y > touchPoint.y || row.y + row.height < touchPoint.y) {
                continue;
            }
            for (let j: number = 0; j < i; j++) {
                const previousRow: TableRowWidget = table.childWidgets[parseInt(j.toString(), 10)] as TableRowWidget;
                for (let k: number = 0; k < previousRow.childWidgets.length; k++) {
                    const spanned: TableCellWidget = previousRow.childWidgets[parseInt(k.toString(), 10)] as TableCellWidget;
                    if (j + spanned.cellFormat.rowSpan > i
                        /* eslint-disable-next-line max-len */
                        && this.documentHelper.isInsideRect((isRightBorder ? spanned.x + spanned.width + spanned.margin.right :
                            spanned.x - spanned.margin.left) - boundaryWidth / 2, row.y, boundaryWidth, row.height, touchPoint)) {
                        return spanned;
                    }
                }
            }
            break;
        }
        return undefined;
    }

    /**
     * Gets the index of the last row spanned by a vertically merged cell when the touch point is on that cell's bottom border.
     * The cell has no widget in that last row, so the cell hit test cannot find it.
     * @param {TableWidget} table - Specifies the table widget.
     * @param {Point} touchPoint - Specifies the touch point.
     * @returns {number} Returns the last spanned row index.
     */
    private getRowSpannedCellBottomRowIndex(table: TableWidget, touchPoint: Point): number {
        for (let i: number = 0; i < table.childWidgets.length; i++) {
            const row: TableRowWidget = table.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
            for (let j: number = 0; j < row.childWidgets.length; j++) {
                const cell: TableCellWidget = row.childWidgets[parseInt(j.toString(), 10)] as TableCellWidget;
                const lastRowIndex: number = i + cell.cellFormat.rowSpan - 1;
                if (cell.cellFormat.rowSpan > 1 && lastRowIndex < table.childWidgets.length) {
                    const lastRow: TableRowWidget = table.childWidgets[parseInt(lastRowIndex.toString(), 10)] as TableRowWidget;
                    const isLastRow: boolean = lastRowIndex === table.childWidgets.length - 1;
                    /* eslint-disable-next-line max-len */
                    if (this.documentHelper.isInsideRect(cell.x - cell.margin.left, isLastRow ? lastRow.y + lastRow.height - this.documentHelper.resizerBoundaryWidth : lastRow.y + lastRow.height, cell.width + cell.margin.left + cell.margin.right, this.documentHelper.resizerBoundaryWidth + (isLastRow ? 0 : 1), touchPoint)) {
                        return lastRowIndex;
                    }
                }
            }
        }
        return -1;
    }

    private getResizingCellWidget(table: TableWidget, point: Point): TableCellWidget {
        let spanningCell: TableCellWidget = this.getRowSpannedCellAtBorder(table, point, 2, false);
        if (isNullOrUndefined(spanningCell)) {
            spanningCell = this.getRowSpannedCellAtBorder(table, point, 2, true);
        }
        return !isNullOrUndefined(spanningCell) ? spanningCell : this.getTableCellWidget(point);
    }

    private getCellReSizerPositionInternal(cellWidget: TableCellWidget, touchPoint: Point): number {
        let position: number = -1;
        const childTableWidget: TableWidget = this.getTableWidgetFromWidget(touchPoint, cellWidget);
        let childCellWidget: TableCellWidget = undefined;
        if (!isNullOrUndefined(childTableWidget) && childTableWidget.tableFormat.cellSpacing > 0) {
            this.currentResizingTable = childTableWidget;
            /* eslint-disable-next-line max-len */
            if (this.documentHelper.isInsideRect(childTableWidget.x - childTableWidget.leftBorderWidth - 0.25, childTableWidget.y, childTableWidget.leftBorderWidth + 0.5, childTableWidget.height, touchPoint)) {
                return position = 0;
            }
            let startingPointX: number = childTableWidget.x;
            for (let i: number = 0; i < childTableWidget.tableHolder.columns.length; i++) {
                const preferredWidth: number = HelperMethods.convertPointToPixel(
                    childTableWidget.tableHolder.columns[parseInt(i.toString(), 10)].preferredWidth);
                /* eslint-disable-next-line max-len */
                if ((this.documentHelper.isInsideRect(startingPointX - 1, childTableWidget.y, childTableWidget.leftBorderWidth + 2, childTableWidget.height, touchPoint))) {
                    return position = i > 0 ? i : 0;
                    /* eslint-disable-next-line max-len */
                } else if (i > 0 && (this.documentHelper.isInsideRect(startingPointX + preferredWidth - 1, childTableWidget.y, 2, childTableWidget.height, touchPoint))) {
                    return position = (i + 1);
                }
                startingPointX = startingPointX + preferredWidth;
            }
        } else {
            if (!isNullOrUndefined(childTableWidget)) {
                childCellWidget = childTableWidget.getTableCellWidget(touchPoint);
            }
            if (!isNullOrUndefined(childCellWidget)) {
                this.currentResizingTable = childCellWidget.ownerTable;
                /* eslint-disable-next-line max-len */
                if (this.documentHelper.isInsideRect(childCellWidget.x - childCellWidget.margin.left - 1, childCellWidget.y - childCellWidget.margin.top, 2, childCellWidget.height, touchPoint)) {
                    return position = childCellWidget.columnIndex;
                } else if (isNullOrUndefined(childCellWidget.nextRenderedWidget)
                    /* eslint-disable-next-line max-len */
                    && this.documentHelper.isInsideRect(childCellWidget.x + childCellWidget.margin.right + childCellWidget.width - 1, childCellWidget.y - childCellWidget.margin.top, 2, childCellWidget.height, touchPoint)) {
                    return position = (childCellWidget.columnIndex + childCellWidget.cellFormat.columnSpan);
                } else if (childCellWidget.childWidgets.length > 0) {
                    return this.getCellReSizerPositionInternal(childCellWidget, touchPoint);
                }
            }
            else if (this.isResizerEnabled && this.owner.selection.getSelectedCells().length === 0 && this.owner.documentHelper.isMouseDown)
            {
                position = this.resizerPosition;
            }
        }
        return position;
    }
    private getRowReSizerPosition(widget: TableCellWidget, touchPoint: Point): number {
        let tableWidget: TableWidget = undefined;
        let cellWidget: TableCellWidget = undefined;
        if (isNullOrUndefined(widget)) {
            tableWidget = this.getTableWidget(touchPoint);
            cellWidget = this.getTableCellWidget(touchPoint);
        } else {
            tableWidget = this.getTableWidgetFromWidget(touchPoint, widget);
        }
        const cellSpacing: number = isNullOrUndefined(tableWidget) ? 0 : tableWidget.tableFormat.cellSpacing;
        if (tableWidget && cellSpacing > 0) {
            this.currentResizingTable = tableWidget;
            /* eslint-disable-next-line max-len */
            if (this.owner.documentHelper.isInsideRect(tableWidget.x, tableWidget.y + tableWidget.height - cellSpacing, this.getActualWidth(tableWidget.lastChild as TableRowWidget), (isNullOrUndefined(tableWidget.nextSplitWidget) ? tableWidget.bottomBorderWidth + cellSpacing : 0), touchPoint)) {
                return (tableWidget.lastChild as TableRowWidget).rowIndex;
            }
            for (let i: number = 0; i < tableWidget.childWidgets.length; i++) {
                //Need to consider for splitted widgets
                const rowWidget: TableRowWidget = tableWidget.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
                if (tableWidget.childWidgets.indexOf(rowWidget) > -1
                    /* eslint-disable-next-line max-len */
                    && (this.owner.documentHelper.isInsideRect(rowWidget.x, rowWidget.y + rowWidget.height + cellSpacing / 2, this.getActualWidth(rowWidget), cellSpacing / 2, touchPoint))) {
                    return rowWidget.rowIndex;
                }
            }
        } else {
            if (tableWidget && cellWidget) {
                cellWidget = this.getTableCellWidget(touchPoint);
            }
            const spannedRowIndex: number = isNullOrUndefined(tableWidget) ? -1 :
                this.getRowSpannedCellBottomRowIndex(tableWidget, touchPoint);
            if (spannedRowIndex > -1) {
                this.currentResizingTable = tableWidget;
                return spannedRowIndex;
            }
            if (cellWidget && !(cellWidget.cellFormat.rowSpan > 1)) {
                const rowWidget: TableRowWidget = cellWidget.containerWidget as TableRowWidget;
                let height: number = 0;
                let rowHeight: number = 0;
                if (rowWidget.rowIndex === rowWidget.ownerTable.childWidgets.length - 1) {
                    height = rowWidget.bottomBorderWidth + this.documentHelper.resizerBoundaryWidth;
                    rowHeight = rowWidget.y + rowWidget.height - height;
                } else {
                    height = (rowWidget.nextRenderedWidget as TableRowWidget).topBorderWidth + this.documentHelper.resizerBoundaryWidth;
                    rowHeight = rowWidget.y + rowWidget.height;
                }
                if (this.owner.documentHelper.isInsideRect(rowWidget.x, rowHeight, rowWidget.width, height, touchPoint)) {
                    this.currentResizingTable = rowWidget.ownerTable;
                    return rowWidget.rowIndex;
                } else {
                    if (cellWidget.childWidgets.length > 0) {
                        return this.getRowReSizerPosition(cellWidget, touchPoint);
                    }
                }
            }
        }
        return -1;
    }
    public handleResizing(touchPoint?: Point, isTableMarkerDragging?: boolean, dragValue?: number): void {
        this.owner.isShiftingEnabled = true;
        if (!isTableMarkerDragging) {
            if (this.resizeNode === 0) {
                dragValue = HelperMethods.round(touchPoint.x - this.startingPoint.x, 2);
                this.resizeTableCellColumn(dragValue);
            } else {
                dragValue = touchPoint.y - this.startingPoint.y;
                this.resizeTableRow(dragValue, touchPoint);
            }
        }
        else {
            if (this.resizeNode === 0) {
                this.resizeTableCellColumn(dragValue);
            }
        }
    }
    public resizeTableRow(dragValue: number, touchPoint?: Point): void {
        let table: TableWidget = this.currentResizingTable;
        if (touchPoint) {
            const tableInPoint: TableWidget = this.getTableWidget(touchPoint);
            if (tableInPoint instanceof TableWidget && table !== tableInPoint && table.index === tableInPoint.index) {
                table = tableInPoint;
            }
        }
        if (isNullOrUndefined(table) || dragValue === 0 || this.resizerPosition === -1) {
            return;
        }
        const selection: Selection = this.owner.selectionModule;
        if (table.isInsideTable) {
            this.owner.isLayoutEnabled = false; //Layouting is disabled to skip the child table layouting.
        }
        let row: TableRowWidget = undefined;
        if (this.resizerPosition > -1) {
            row = table.childWidgets[this.resizerPosition] as TableRowWidget;
            if (row) {
                this.owner.docxRenderer.editorProperties.resizingRowFormat = row.rowFormat;
                this.updateRowHeight(row, dragValue);
            }
            selection.selectPosition(selection.start, selection.end);
        }
        if (table.isInsideTable) {
            const parentTable: TableWidget = this.owner.documentHelper.docxRenderer.layout.getParentTable(table);
            this.owner.isLayoutEnabled = true; //layouting is enabled to layout the parent table of the nested table.
            table = parentTable;
        }
        if (!isNullOrUndefined(row)) {
            if (row.rowFormat.heightType === 'Exactly') {
                this.startingPoint.y += HelperMethods.convertPointToPixel(dragValue);
            } else {
                this.startingPoint.y += dragValue;
            }
        }
        if (table === this.currentResizingTable) {
            this.owner.editorModule.layoutItemBlock(table, false);
        }
        this.owner.documentHelper.docxRenderer.layout.reLayoutTable(table);
        this.owner.editorModule.isSkipOperationsBuild = this.owner.enableCollaborativeEditing;
        this.owner.editorModule.reLayout(this.owner.selectionModule);
        this.owner.editorModule.isSkipOperationsBuild = false;
        // if (row) {
        //     this.getRowReSizerPosition(undefined, this.startingPoint);
        // }
        if (this.currentResizingTable && (this.currentResizingTable.childWidgets === undefined
            || this.currentResizingTable.childWidgets[this.resizerPosition] === undefined)) {
            this.resizerPosition = -1;
        }
    }


    private getTableWidget(cursorPoint: Point): TableWidget {
        let widget: TableWidget = undefined;
        const currentPage: Page = this.owner.documentHelper.currentPage;
        if (!isNullOrUndefined(currentPage)) {
            for (let i: number = 0; i < currentPage.bodyWidgets.length; i++) {
                const bodyWidget: BodyWidget = currentPage.bodyWidgets[parseInt(i.toString(), 10)];
                widget = this.getTableWidgetFromWidget(cursorPoint, bodyWidget);
                if (!isNullOrUndefined(widget)) {
                    break;
                }
                if (this.documentHelper.owner.layoutType === 'Pages' &&
                    !(isNullOrUndefined(currentPage.headerWidget) && isNullOrUndefined(currentPage.footerWidget))) {
                    const body: BodyWidget = currentPage.headerWidget;
                    widget = this.getTableWidgetFromWidget(cursorPoint, body);
                    if (!isNullOrUndefined(widget)) {
                        break;
                    }
                    const bodywid: BodyWidget = currentPage.footerWidget;
                    widget = this.getTableWidgetFromWidget(cursorPoint, bodywid);
                    if (!isNullOrUndefined(widget)) {
                        break;
                    }
                }
            }
        }
        return widget;
    }
    private getTableWidgetFromWidget(point: Point, widget: Widget): TableWidget {
        for (let j: number = 0; j < widget.childWidgets.length; j++) {
            if (widget.childWidgets[parseInt(j.toString(), 10)] instanceof TableWidget) {
                const childWidget: TableWidget = widget.childWidgets[parseInt(j.toString(), 10)] as TableWidget;
                let tableWidth: number = 0;
                if (childWidget.wrapTextAround) {
                    tableWidth = childWidget.getTableCellWidth();
                }
                if (!(childWidget.wrapTextAround) && childWidget.y <= point.y && (childWidget.y + childWidget.height) >= point.y) {
                    return childWidget;
                }
                if ((childWidget.wrapTextAround &&
                    (childWidget.x <= point.x && (childWidget.x + tableWidth) >= point.x &&
                        childWidget.y <= point.y && (childWidget.y + childWidget.height) >= point.y))) {
                    return childWidget;
                }
            }
        }
        return undefined;
    }
    public getTableCellWidget(cursorPoint: Point): TableCellWidget {
        let widget: TableCellWidget = undefined;
        const currentPage: Page = this.owner.documentHelper.currentPage;
        if (!isNullOrUndefined(currentPage)) {
            for (let i: number = 0; i < currentPage.bodyWidgets.length; i++) {
                const bodyWidget: BodyWidget = currentPage.bodyWidgets[parseInt(i.toString(), 10)];
                widget = bodyWidget.getTableCellWidget(cursorPoint);
                if (!isNullOrUndefined(widget)) {
                    break;
                }
                if (this.documentHelper.owner.layoutType === 'Pages' && this.viewer.owner.enableHeaderAndFooter) {
                    const body: BodyWidget = currentPage.headerWidget;
                    widget = body.getTableCellWidget(cursorPoint);
                    if (!isNullOrUndefined(widget)) {
                        break;
                    }
                    const bodywid: BodyWidget = currentPage.footerWidget;
                    widget = bodywid.getTableCellWidget(cursorPoint);
                    if (!isNullOrUndefined(widget)) {
                        break;
                    }
                }
            }
        }
        if (this.documentHelper.isRowOrCellResizing) {
            if (isNullOrUndefined(widget) && !isNullOrUndefined(currentPage.nextPage)) {
                for (let i: number = 0; i < currentPage.nextPage.bodyWidgets.length; i++) {
                    widget = currentPage.nextPage.bodyWidgets[parseInt(i.toString(), 10)].getTableCellWidget(cursorPoint);
                    if (!isNullOrUndefined(widget)) { return widget; }
                }
            }
            if (isNullOrUndefined(widget) && !isNullOrUndefined(currentPage.previousPage)) {
                for (let i: number = 0; i < currentPage.previousPage.bodyWidgets.length; i++) {
                    widget = currentPage.previousPage.bodyWidgets[parseInt(i.toString(), 10)].getTableCellWidget(cursorPoint);
                    if (!isNullOrUndefined(widget)) { return widget; }
                }
            }
        }
        return widget;
    }
    public updateRowHeight(row: TableRowWidget, dragValue: number): void {
        const rowFormat: WRowFormat = row.rowFormat;
        if (rowFormat.heightType === 'Auto') {
            rowFormat.heightType = 'AtLeast';
            const row: TableRowWidget = rowFormat.ownerBase as TableRowWidget;
            const currentHeight: number = this.owner.documentHelper.docxRenderer.layout.getRowHeight(row, [row]);
            //the minimum height of the Row in MS word is 2.7 points which is equal to 3.6 pixel.
            if (currentHeight + dragValue >= 2.7 && rowFormat.height !== currentHeight + dragValue) {
                rowFormat.height = currentHeight + dragValue;
            }
        } else {
            //the minimum height of the Row in MS word is 2.7 points which is equal to 3.6 pixel.
            const currentHeight: number = this.getRowFormatHeight(row);
            if (rowFormat.height !== currentHeight + dragValue) {
                rowFormat.height = currentHeight + dragValue < 2.7 ? 2.7 : currentHeight + dragValue;
            }
        }
    }
    private getRowFormatHeight(row: TableRowWidget): number {
        let height: number = 0;
        if (row.rowFormat.heightType === 'Exactly') {
            height = row.rowFormat.height;
        } else {
            let cellHeight: number;
            for (let i: number = 0; i < row.childWidgets.length; i++) {
                const cellWidget: IWidget = row.childWidgets[i as number];
                if (cellWidget instanceof TableCellWidget) {
                    if (cellWidget.cellFormat.rowSpan > 1) {
                        continue;
                    }
                    cellHeight = cellWidget.height;
                }
                if (height < cellHeight) {
                    height = cellHeight;
                }
            }
        }
        return height;
    }
    //Resize Table cell
    public resizeTableCellColumn(dragValue: number): void {
        let table: TableWidget = this.currentResizingTable;
        if (!this.owner.isTableMarkerDragging) {
            dragValue = table.isBidiTable && this.resizerPosition !== 0 ? -dragValue : dragValue;
        }
        if (isNullOrUndefined(table) || dragValue === 0 || isNullOrUndefined(table.childWidgets) || this.resizerPosition < 0) {
            return;
        }
        let selectionFlag: boolean = true;
        const selection: Selection = this.owner.selectionModule;
        this.owner.editorModule.setOffsetValue(selection);
        table = table.combineWidget(this.owner.docxRenderer.viewer) as TableWidget;
        if (isNullOrUndefined(this.currentResizingTable.tableHolder)) {
            //When combining the table. If the table is destroyed. Need to update the currentResizing property.
            this.currentResizingTable = table;
        }
        this.owner.isLayoutEnabled = false;
        // table.PreserveGrid = true;
        this.setPreferredWidth(table);
        this.restoreLastColumnDragWidths(table);
        const containerWidth: number = table.getOwnerWidth(true);
        let newIndent: number = table.leftIndent;
        const tableAlignment: TableAlignment = table.tableFormat.tableAlignment;
        if (!selection.isEmpty) {
            selectionFlag = this.resizeColumnWithSelection(selection, table, dragValue);
        }
        if (!selectionFlag) {
            this.updateGridValue(table, true);
            return;
        }
        const cellwidget: TableCellWidget = this.getResizingCellWidget(table, this.startingPoint);
        const spannedCell: TableCellWidget[] = this.isCellSpannedFromPreviousRows(cellwidget) as TableCellWidget[];
        if (this.resizerPosition === 0 || (!isNullOrUndefined(cellwidget) && isNullOrUndefined(cellwidget.previousWidget)
            && (table.isBidiTable ? cellwidget.x <= this.startingPoint.x : cellwidget.x >= this.startingPoint.x)) &&
            (!spannedCell || spannedCell.length === 0)) {
            // Todo: need to handle the resizing of first column and table indent.
            const columnIndex: number = this.resizerPosition;
            const rightColumn: WColumn = table.tableHolder.columns[parseInt(columnIndex.toString(), 10)];
            const width: number = rightColumn.preferredWidth;
            const rightColumnCollection: TableCellWidget[] = this.getColumnCells(table, columnIndex, false);
            let leastGridBefore: number = 0;
            let newGridBefore: number = 0;
            for (let i: number = 0; i < rightColumnCollection.length; i++) {
                const cell: TableCellWidget = rightColumnCollection[parseInt(i.toString(), 10)] as TableCellWidget;
                const currentRow: TableRowWidget = cell.ownerRow as TableRowWidget;
                if (i === 0) {
                    leastGridBefore = this.getLeastGridBefore(table, currentRow);
                }
                const rowFormat: WRowFormat = currentRow.rowFormat as WRowFormat;
                const minWidth: number = HelperMethods.round(cell.getMinimumPreferredWidth(), 2);
                if (table.isBidiTable) {
                    dragValue = dragValue > 0 ? dragValue : cell.cellFormat.preferredWidth + dragValue <= minWidth ?
                        -HelperMethods.round(cell.cellFormat.preferredWidth - minWidth, 2) : dragValue;
                }
                else {
                    if (!isNullOrUndefined(cellwidget)) {
                        const minWidthOfCell: number = HelperMethods.round(cellwidget.getMinimumPreferredWidth(), 2);
                        if (cell.cellFormat.preferredWidth - dragValue <= minWidth
                            && cellwidget.cellFormat.preferredWidth - dragValue <= minWidthOfCell) {
                            dragValue = HelperMethods.round(cell.cellFormat.preferredWidth - minWidth, 2);
                        }
                    } else {
                        if (cell.cellFormat.preferredWidth - dragValue <= minWidth) {
                            dragValue = HelperMethods.round(cell.cellFormat.preferredWidth - minWidth, 2);
                        }
                    }
                }
                if (rowFormat.beforeWidth > 0) {
                    newGridBefore = rowFormat.beforeWidth + dragValue;
                    if (newGridBefore >= 0) {
                        // If the selected row contains beforeWidth value
                        this.updateGridBefore(currentRow, dragValue);
                        this.increaseOrDecreaseWidth(cell, dragValue, false);
                    } else {
                        if (newGridBefore < leastGridBefore) {
                            newIndent = table.leftIndent + newGridBefore;
                            this.updateGridBefore(currentRow, -rowFormat.beforeWidth);
                            this.increaseOrDecreaseWidth(cell, dragValue, false);
                        }
                    }
                } else {
                    const currentIndent: number = table.tableFormat.leftIndent;
                    if (leastGridBefore === 0) {
                        if (table.isBidiTable && !this.owner.isTableMarkerDragging) {
                            newIndent = currentIndent - dragValue;
                            this.increaseOrDecreaseWidth(cell, -dragValue, false);
                        }
                        else {
                            // Normal table cell resizing scenario
                            newIndent = currentIndent + dragValue;
                            this.increaseOrDecreaseWidth(cell, dragValue, false);
                        }
                    } else {
                        const difference: number = leastGridBefore - dragValue;
                        if (difference >= 0) {
                            // Resized table document table cell resizing beyond the table width scenario
                            newIndent = currentIndent + dragValue;
                            this.increaseOrDecreaseWidth(cell, dragValue, false);
                        } else {
                            // Resized table document table cell value decreasing to the table width scenario
                            newIndent = currentIndent + leastGridBefore;
                            this.increaseOrDecreaseWidth(cell, dragValue, false);
                            this.updateGridBefore(currentRow, dragValue - leastGridBefore);
                        }
                    }
                }
            }
            if (newGridBefore < 0 || leastGridBefore !== 0) {
                for (let j: number = 0; j < table.childWidgets.length; j++) {
                    const tableRow: TableRowWidget = table.childWidgets[parseInt(j.toString(), 10)] as TableRowWidget;
                    if (rightColumnCollection.indexOf(tableRow.childWidgets[0] as TableCellWidget) === -1) {
                        if (newGridBefore > 0 && leastGridBefore > 0) {
                            continue;
                        }
                        else if (newGridBefore < 0) {
                            this.updateGridBefore(tableRow, -newGridBefore);
                        }
                        else if (leastGridBefore - dragValue >= 0) {
                            this.updateGridBefore(tableRow, -dragValue);
                        }
                        else if (leastGridBefore - dragValue < 0) {
                            this.updateGridBefore(tableRow, -leastGridBefore);
                        }
                    }
                }
            }
            let dragOffset: number = dragValue;
            if (tableAlignment !== 'Left' && (table.tableHolder.getTotalWidth(0) > containerWidth) && table.tableFormat.preferredWidthType === 'Auto') {
                if (table.tableHolder.isFitColumns(containerWidth, table.tableHolder.tableWidth, table.tableFormat.preferredWidthType === 'Auto')) {
                    table.tableHolder.fitColumns(containerWidth, table.tableHolder.tableWidth, table.tableFormat.preferredWidthType === 'Auto', table.tableFormat.allowAutoFit);
                } else {
                    rightColumn.preferredWidth = width;
                }
                dragOffset = 0;
            }
            if (tableAlignment === 'Center'
                && (table.tableHolder.getTotalWidth(0) < containerWidth || table.tableFormat.preferredWidthType !== 'Auto')) {
                dragOffset = dragOffset / 2;
            }
            table.tableFormat.leftIndent = tableAlignment === 'Left' ? newIndent : 0;
            table.updateWidth(dragValue, this.isCurrentTableResizing(table));
            this.updateGridValue(table, true, dragOffset);
        } else if (table !== null && this.resizerPosition === table.tableHolder.columns.length || (!isNullOrUndefined(cellwidget)
            && isNullOrUndefined(cellwidget.nextWidget) && cellwidget.x + cellwidget.margin.left <= this.startingPoint.x
            && cellwidget.columnIndex !== this.resizerPosition) && (!spannedCell || spannedCell.length === 0)) {
            // Todo: need to handle the resizing of last column and table width.
            this.resizeColumnAtLastColumnIndex(table, dragValue);
        } else {
            if (this.resizerPosition === -1) {
                this.owner.isLayoutEnabled = true;
                return;
            }
            this.resizeCellAtMiddle(table, dragValue);
        }
        // table.PreserveGrid = false;
        this.owner.isLayoutEnabled = true;
        selection.selectPosition(selection.start, selection.end);
        if (this.owner.documentHelper.isRowOrCellResizing) {
            this.owner.editor.startParagraph = undefined;
        }
    }
    private isCurrentTableResizing(table: TableWidget): boolean {
        let isCurrentTableResizing: boolean = false;
        if (!isNullOrUndefined(this.owner) && (this.owner.isTableMarkerDragging || this.documentHelper.isRowOrCellResizing)) {
            isCurrentTableResizing = this.currentResizingTable === table;
        }
        return isCurrentTableResizing;
    }
    private resizeColumnWithSelection(selection: Selection, table: TableWidget, dragValue: number): boolean {
        //const newIndent: number = table.leftIndent;
        const cellwidget: TableCellWidget = this.getResizingCellWidget(table, this.startingPoint);
        if (cellwidget && (selection.selectedWidgets.containsKey(cellwidget) || ((cellwidget as TableCellWidget).previousWidget
            && selection.selectedWidgets.containsKey(((cellwidget as TableCellWidget).previousWidget))))
            || this.owner.isTableMarkerDragging) {
            const selectedCells: TableCellWidget[] = selection.getSelectedCells();
            if (this.resizerPosition === 0) {
                if (table.isBidiTable) {
                    dragValue = dragValue > 0 ? dragValue :
                        cellwidget.cellFormat.preferredWidth + dragValue <= HelperMethods.round(cellwidget.getMinimumPreferredWidth(), 2) ?
                            -HelperMethods.round(cellwidget.cellFormat.preferredWidth - cellwidget.getMinimumPreferredWidth(), 2) :
                            dragValue;
                }
                this.resizeColumnAtStart(table, dragValue, selectedCells);
            } else if (table !== null && (this.resizerPosition === table.tableHolder.columns.length || (!isNullOrUndefined(cellwidget)
                && isNullOrUndefined(cellwidget.nextWidget) && cellwidget.x + cellwidget.margin.left <= this.startingPoint.x
                && cellwidget.columnIndex !== this.resizerPosition))) {
                const leftColumnCollection: TableCellWidget[] = this.owner.isTableMarkerDragging ?
                    this.getLastCells(table, selectedCells) : this.getColumnCells(table, this.resizerPosition, true);
                for (let i: number = 0; i < leftColumnCollection.length; i++) {
                    const cell: TableCellWidget = leftColumnCollection[parseInt(i.toString(), 10)];
                    if (selectedCells.indexOf(cell) !== -1) {
                        if (dragValue < 0 && !(cell.cellFormat.preferredWidth + dragValue > cell.ownerColumn.minimumWidth)) {
                            dragValue = -(cell.cellFormat.preferredWidth - cell.ownerColumn.minimumWidth);
                        }
                        this.increaseOrDecreaseWidth(cell, dragValue, true);
                    }
                }
                //Updates the grid after value for all the rows.
                this.updateRowsGridAfterWidth(table);
                table.updateWidth(dragValue);
                table.tableFormat.allowAutoFit = false;
                this.updateGridValue(table, true, dragValue);
            } else {
                if (this.resizerPosition === -1) {
                    return false;
                }
                const columnIndex: number = this.resizerPosition;
                const leftColumnCollection: TableCellWidget[] = this.owner.isTableMarkerDragging ? this.getMiddleCells(table) :
                    this.getColumnCells(table, columnIndex, true);
                const rightColumnCollection: TableCellWidget[] = this.owner.isTableMarkerDragging ? []
                    : this.getColumnCells(table, columnIndex, false);
                if (leftColumnCollection.length > 0) {
                    for (let i: number = 0; i < leftColumnCollection.length; i++) {
                        if (selectedCells.indexOf(leftColumnCollection[parseInt(i.toString(), 10)]) === -1) {
                            leftColumnCollection.splice(i, 1);
                            i--;
                        }
                    }
                }
                if (rightColumnCollection.length > 0) {
                    for (let i: number = 0; i < rightColumnCollection.length; i++) {
                        if (selectedCells.indexOf(rightColumnCollection[parseInt(i.toString(), 10)]) === -1) {
                            rightColumnCollection.splice(i, 1);
                            i--;
                        }
                    }
                }
                //Getting the adjacent cell collections for left side selected cells in the right column collection.
                if (!this.owner.isTableMarkerDragging) {
                    if (leftColumnCollection.length === 0 && rightColumnCollection.length > 0) {
                        for (let i: number = 0; i < rightColumnCollection.length; i++) {
                            const cell: TableCellWidget = rightColumnCollection[parseInt(i.toString(), 10)] as TableCellWidget;
                            if (cell.previousWidget) {
                                leftColumnCollection.push(cell.previousWidget as TableCellWidget);
                            }
                        }
                    } else if (rightColumnCollection.length === 0 && leftColumnCollection.length > 0) {
                        for (let i: number = 0; i < leftColumnCollection.length; i++) {
                            const cell: TableCellWidget = leftColumnCollection[parseInt(i.toString(), 10)] as TableCellWidget;
                            if (cell.nextWidget) {
                                rightColumnCollection.push(cell.nextWidget as TableCellWidget);
                            }
                        }
                    }
                }
                dragValue = this.changeWidthOfCells(table, leftColumnCollection, rightColumnCollection, dragValue);
                if (table.tableFormat.allowAutoFit) {
                    table.updateWidth(dragValue);
                }
                table.tableFormat.allowAutoFit = false;
                this.updateGridValue(table, true, dragValue);
            }
            selection.selectPosition(selection.start, selection.end);
        }
        return false;
    }

    private resizeColumnAtStart(table: TableWidget, dragValue: number, selectedCells: TableCellWidget[]): void {
        let newIndent: number = table.leftIndent;
        //const rightColumnCollection: TableCellWidget[] = this.getColumnCells(table, this.resizerPosition, false);
        const offset: number = 0;
        const selectedRow: TableRowWidget = selectedCells[0].ownerRow;
        const rowFormat: WRowFormat = selectedRow.rowFormat;
        if (rowFormat.beforeWidth > 0) {
            const newGridBefore: number = rowFormat.beforeWidth + dragValue;
            if (newGridBefore > 0) {
                for (let i: number = 0; i < table.childWidgets.length; i++) {
                    const tableRow: TableRowWidget = table.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
                    if (selectedCells.indexOf(tableRow.childWidgets[0] as TableCellWidget) !== -1) {
                        const cellWidget: TableCellWidget = tableRow.childWidgets[0] as TableCellWidget;
                        if (!isNullOrUndefined(cellWidget) &&
                            cellWidget.cellFormat.preferredWidth - dragValue <= cellWidget.ownerColumn.minimumWidth) {
                            dragValue = cellWidget.cellFormat.preferredWidth - cellWidget.ownerColumn.minimumWidth;
                        }
                        this.updateGridBefore(tableRow, dragValue);
                        this.increaseOrDecreaseWidth(cellWidget, dragValue, false);
                    }
                }
            } else {
                const leastGridBefore: number = this.getLeastGridBefore(table, selectedRow);
                if (newGridBefore < leastGridBefore && offset !== newGridBefore) {
                    newIndent = table.leftIndent + newGridBefore;
                    table.tableFormat.leftIndent = newIndent >= -1440 ? (newIndent <= 1440 ? newIndent : 1440) : -1440;
                    for (let i: number = 0; i < table.childWidgets.length; i++) {
                        const tableRow: TableRowWidget = table.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
                        if (selectedCells.indexOf(tableRow.childWidgets[0] as TableCellWidget) !== -1) {
                            this.updateGridBefore(tableRow, -tableRow.rowFormat.beforeWidth);
                            this.increaseOrDecreaseWidth(tableRow.childWidgets[0] as TableCellWidget, dragValue, false);
                        }
                        else {
                            this.updateGridBefore(tableRow, -newGridBefore);
                        }
                    }
                }
            }
        } else {
            if (dragValue < 0) {
                if (table.isBidiTable) {
                    this.updateWidthForCells(table, selectedCells, -dragValue);
                } else {
                    newIndent = table.leftIndent + dragValue;
                    table.tableFormat.leftIndent = newIndent >= -1440 ? (newIndent <= 1440 ? newIndent : 1440) : -1440;
                    this.updateWidthForCells(table, selectedCells, dragValue);
                }
            } else {
                const leastGridBefore: number = this.getLeastGridBefore(table, selectedRow);
                const currentTableIndent: number = table.tableFormat.leftIndent;
                if (currentTableIndent === 0) {
                    for (let i: number = 0; i < table.childWidgets.length; i++) {
                        const tableRow: TableRowWidget = table.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
                        if (selectedCells.indexOf(tableRow.childWidgets[0] as TableCellWidget) !== -1) {
                            /* eslint-disable-next-line max-len */
                            const nextCellWidget: TableCellWidget = (tableRow.childWidgets[0] as TableCellWidget).nextWidget as TableCellWidget;
                            if (!isNullOrUndefined(nextCellWidget) &&
                                nextCellWidget.cellFormat.preferredWidth - nextCellWidget.ownerColumn.minimumWidth <= dragValue) {
                                let isContinue: boolean = true;
                                let newRightWidth: number;
                                while (isContinue) {
                                    newRightWidth = HelperMethods.round(nextCellWidget.cellFormat.preferredWidth - dragValue, 2);
                                    if (newRightWidth >= nextCellWidget.ownerColumn.minimumWidth) {
                                        isContinue = false;
                                    } else {
                                        dragValue += newRightWidth - nextCellWidget.ownerColumn.minimumWidth;
                                    }
                                }
                            }
                            if (table.isBidiTable) {
                                this.increaseOrDecreaseWidth(tableRow.childWidgets[0] as TableCellWidget, -dragValue, false);
                            } else {
                                this.updateGridBefore(tableRow, dragValue);
                                this.increaseOrDecreaseWidth(tableRow.childWidgets[0] as TableCellWidget, dragValue, false);
                            }
                        }
                    }
                } else {
                    const difference: number = leastGridBefore - dragValue;
                    if (difference > 0) {
                        newIndent = table.leftIndent + dragValue;
                        table.tableFormat.leftIndent = newIndent >= -1440 ? (newIndent <= 1440 ? newIndent : 1440) : -1440;
                        this.updateWidthForCells(table, selectedCells, dragValue);
                    } else {
                        newIndent = table.leftIndent + leastGridBefore;
                        table.tableFormat.leftIndent = newIndent >= -1440 ? (newIndent <= 1440 ? newIndent : 1440) : -1440;
                        for (let i: number = 0; i < table.childWidgets.length; i++) {
                            const tableRow: TableRowWidget = table.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
                            if (selectedCells.indexOf(tableRow.childWidgets[0] as TableCellWidget) !== -1) {
                                this.increaseOrDecreaseWidth(tableRow.childWidgets[0] as TableCellWidget, dragValue, false);
                                this.updateGridBefore(tableRow, dragValue - leastGridBefore);
                            } else {
                                this.updateGridBefore(tableRow, -leastGridBefore);
                            }
                        }
                    }
                }
            }
        }
        table.tableFormat.allowAutoFit = false;
        this.updateGridValue(table, true, dragValue);
    }
    private updateWidthForCells(table: TableWidget, selectedCells: TableCellWidget[], dragValue: number): void {
        for (let i: number = 0; i < table.childWidgets.length; i++) {
            const tableRow: TableRowWidget = table.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
            if (selectedCells.indexOf(tableRow.childWidgets[0] as TableCellWidget) !== -1) {
                this.increaseOrDecreaseWidth(tableRow.childWidgets[0] as TableCellWidget, dragValue, false);
            } else {
                this.updateGridBefore(tableRow, -dragValue);
            }
        }
    }
    private resizeColumnAtLastColumnIndex(table: TableWidget, dragValue: number): void {
        const tableAlignment: TableAlignment = table.tableFormat.tableAlignment;
        const leftColumnCollection: TableCellWidget[] = this.owner.isTableMarkerDragging ? this.getLastCells(table) :
            this.getColumnCells(table, this.resizerPosition, true);
        if (!this.owner.isTableMarkerDragging) {
            this.addRowsEndingAtTableBorder(table, leftColumnCollection);
        }
        let isRaggedShrink: boolean = false;
        if (dragValue < 0 && !this.owner.isTableMarkerDragging) {
            // Shrink rows that end before the last grid column together with the others so merged cells are not widened.
            this.addLastCellsWithGridAfter(table, leftColumnCollection);
            // Keep the cells found at the start of the drag until the drag ends.
            if (this.isDragCellsValid(table)) {
                leftColumnCollection.splice(0, leftColumnCollection.length, ...this.lastColumnDragCells);
            } else {
                this.lastColumnDragCells = leftColumnCollection.slice();
            }
            // Rows already at their limit keep their width; the others shrink by the same amount.
            const requestedDrag: number = dragValue;
            const shrinkingCells: TableCellWidget[] = [];
            dragValue = requestedDrag;
            for (let i: number = 0; i < leftColumnCollection.length; i++) {
                const cell: TableCellWidget = leftColumnCollection[parseInt(i.toString(), 10)];
                const available: number = cell.cellFormat.preferredWidth - cell.ownerColumn.minimumWidth;
                if (available > 0) {
                    shrinkingCells.push(cell);
                    dragValue = Math.max(dragValue, -available);
                }
            }
            if (shrinkingCells.length === 0) {
                dragValue = 0;
            }
            for (let i: number = 0; i < shrinkingCells.length; i++) {
                this.increaseOrDecreaseWidth(shrinkingCells[parseInt(i.toString(), 10)], dragValue, true);
            }
            isRaggedShrink = shrinkingCells.length > 0 && shrinkingCells.length < leftColumnCollection.length;
        } else if (dragValue > 0 && this.isLastColumnDrag && this.isDragCellsValid(table)) {
            // Expanding after a shrink that left the rows ragged.
            leftColumnCollection.splice(0, leftColumnCollection.length, ...this.lastColumnDragCells);
            let leadingEdge: number = Number.MAX_VALUE;
            const rowEdges: number[] = [];
            for (let i: number = 0; i < leftColumnCollection.length; i++) {
                const edge: number = this.getRowWidth(leftColumnCollection[parseInt(i.toString(), 10)].ownerRow as TableRowWidget, true);
                rowEdges.push(edge);
                leadingEdge = Math.min(leadingEdge, edge);
            }
            const newEdge: number = leadingEdge + dragValue;
            for (let i: number = 0; i < leftColumnCollection.length; i++) {
                const growth: number = HelperMethods.round(Math.max(0, newEdge - rowEdges[parseInt(i.toString(), 10)]), 2);
                if (growth > 0) {
                    this.increaseOrDecreaseWidth(leftColumnCollection[parseInt(i.toString(), 10)], growth, true);
                }
                if (growth !== dragValue) {
                    isRaggedShrink = true;
                }
            }
        } else {
            for (let i: number = 0; i < leftColumnCollection.length; i++) {
                const cell: TableCellWidget = leftColumnCollection[parseInt(i.toString(), 10)];
                if (!isNullOrUndefined(cell)) {
                    if (dragValue < 0 && cell.cellFormat.preferredWidth <= cell.ownerColumn.minimumWidth) {
                        // A cell already at its minimum width cannot shrink further, and must not limit the other cells.
                        continue;
                    }
                    if (dragValue < 0 && !(cell.cellFormat.preferredWidth + dragValue > cell.ownerColumn.minimumWidth)) {
                        dragValue = -(cell.cellFormat.preferredWidth - cell.ownerColumn.minimumWidth);
                    }
                    this.increaseOrDecreaseWidth(cell, dragValue, true);
                }
            }
        }
        if (!isRaggedShrink) {
            // Updates the grid after value for all the rows.
            this.updateRowsGridAfterWidth(table);
        }
        const isCurrentTableResizing: boolean = this.isCurrentTableResizing(table);
        if (table.tableFormat.preferredWidth || isCurrentTableResizing) {
            table.tableFormat.allowAutoFit = false;
            table.updateWidth(dragValue, isCurrentTableResizing, true);
        }
        let dragOffset: number = dragValue;
        if (tableAlignment === 'Right') {
            dragOffset = 0;
        } else if (tableAlignment === 'Center') {
            dragOffset = dragOffset / 2;
        }
        if (isRaggedShrink || this.isLastColumnDrag) {
            // Refreshed on every move of the drag, otherwise the next move restores widths that are already out of date.
            this.saveLastColumnDragWidths(table);
        }
        this.updateGridValue(table, true, dragOffset);
        if (isRaggedShrink || this.isLastColumnDrag) {
            // Use only the rightmost border of the dragged row for the rest of the drag.
            this.isLastColumnDrag = true;
            this.resizerPosition = table.tableHolder.columns.length;
        }
    }

    // Restore widths of cells not being resized on the next move to avoid drift.
    private saveLastColumnDragWidths(table: TableWidget): void {
        this.lastColumnDragWidths = [];
        for (let i: number = 0; i < table.childWidgets.length; i++) {
            const row: TableRowWidget = table.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
            for (let j: number = 0; j < row.childWidgets.length; j++) {
                const cell: TableCellWidget = row.childWidgets[parseInt(j.toString(), 10)] as TableCellWidget;
                this.lastColumnDragWidths.push({ cell: cell, width: cell.cellFormat.preferredWidth });
            }
        }
    }
    private restoreLastColumnDragWidths(table: TableWidget): void {
        if (isNullOrUndefined(this.lastColumnDragWidths)) {
            return;
        }
        for (let i: number = 0; i < this.lastColumnDragWidths.length; i++) {
            const info: { cell: TableCellWidget, width: number } = this.lastColumnDragWidths[parseInt(i.toString(), 10)];
            if (isNullOrUndefined(info.cell.ownerRow) || table.childWidgets.indexOf(info.cell.ownerRow) === -1) {
                this.lastColumnDragWidths = undefined;
                return;
            }
        }
        for (let i: number = 0; i < this.lastColumnDragWidths.length; i++) {
            const info: { cell: TableCellWidget, width: number } = this.lastColumnDragWidths[parseInt(i.toString(), 10)];
            info.cell.cellFormat.preferredWidth = info.width;
        }
    }

    private isDragCellsValid(table: TableWidget): boolean {
        if (isNullOrUndefined(this.lastColumnDragCells) || this.lastColumnDragCells.length === 0) {
            return false;
        }
        for (let i: number = 0; i < this.lastColumnDragCells.length; i++) {
            const row: TableRowWidget = this.lastColumnDragCells[parseInt(i.toString(), 10)].ownerRow;
            if (isNullOrUndefined(row) || table.childWidgets.indexOf(row) === -1) {
                return false;
            }
        }
        return true;
    }

    private addLastCellsWithGridAfter(table: TableWidget, cells: TableCellWidget[]): void {
        const lastColumnIndex: number = table.tableHolder.columns.length - 1;
        for (let i: number = 0; i < table.childWidgets.length; i++) {
            const row: TableRowWidget = table.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
            const lastCell: TableCellWidget = row.lastChild as TableCellWidget;
            // Only a negligible grid after width means the row visually ends at the table border.
            if (row.rowFormat.afterWidth > 0 && row.rowFormat.afterWidth < 1 && !isNullOrUndefined(lastCell)
                && cells.indexOf(lastCell) === -1
                && lastCell.columnIndex + lastCell.cellFormat.columnSpan === lastColumnIndex
                && (this.isCellSpannedFromPreviousRows(lastCell) || []).length === 0) {
                cells.push(lastCell);
            }
        }
    }

    /**
     * When the resized border is the table's right border, adds the last cell of every row that visually ends at the
     * same border. Rows can end on different grid columns when the trailing grid columns are negligible (grid after width),
     * and such rows are otherwise left unchanged, which skews the table.
     * @param {TableWidget} table - The table being resized.
     * @param {TableCellWidget[]} cells - Collection of cells selected for the resize operation.
     * @returns {void}
     */
    private addRowsEndingAtTableBorder(table: TableWidget, cells: TableCellWidget[]): void {
        if (this.getTrailingColumnsWidth(table, this.resizerPosition) >= 1) {
            return;
        }
        for (let i: number = 0; i < table.childWidgets.length; i++) {
            const row: TableRowWidget = table.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
            const lastCell: TableCellWidget = row.lastChild as TableCellWidget;
            if (!isNullOrUndefined(lastCell) && cells.indexOf(lastCell) === -1
                && this.getTrailingColumnsWidth(table, lastCell.columnIndex + lastCell.cellFormat.columnSpan) < 1) {
                cells.push(lastCell);
            }
        }
    }
    private getTrailingColumnsWidth(table: TableWidget, columnIndex: number): number {
        let width: number = 0;
        for (let i: number = columnIndex; i < table.tableHolder.columns.length; i++) {
            width += table.tableHolder.columns[parseInt(i.toString(), 10)].preferredWidth;
        }
        return width;
    }

    private resizeCellAtMiddle(table: TableWidget, dragValue: number): void {
        const leftColumnCollection: TableCellWidget[] = this.owner.isTableMarkerDragging ? this.getMiddleCells(table) :
            this.getColumnCells(table, this.resizerPosition, true);
        const rightColumnCollection: TableCellWidget[] = this.owner.isTableMarkerDragging ? []
            : this.getColumnCells(table, this.resizerPosition, false);
        //Getting the adjacent cell collections for left side selected cells in the right column collection.
        if (!this.owner.isTableMarkerDragging) {
            if (leftColumnCollection.length === 0 && rightColumnCollection.length > 0) {
                for (let i: number = 0; i < rightColumnCollection.length; i++) {
                    const cell: TableCellWidget = rightColumnCollection[parseInt(i.toString(), 10)] as TableCellWidget;
                    if (cell.previousWidget) {
                        leftColumnCollection.push(cell.previousWidget as TableCellWidget);
                    }
                }
            } else if (rightColumnCollection.length === 0 && leftColumnCollection.length > 0) {
                for (let i: number = 0; i < leftColumnCollection.length; i++) {
                    const cell: TableCellWidget = leftColumnCollection[parseInt(i.toString(), 10)] as TableCellWidget;
                    if (cell.nextWidget) {
                        rightColumnCollection.push(cell.nextWidget as TableCellWidget);
                    }
                }
            }
        }
        //Adjust the dragvalue based on the minimum width of the cells.
        if (dragValue >= 0) {
            for (let i: number = 0; i < leftColumnCollection.length; i++) {
                const cell: TableCellWidget = leftColumnCollection[parseInt(i.toString(), 10)] as TableCellWidget;
                const nextCellWidget: TableCellWidget = cell.nextWidget as TableCellWidget;
                if (!isNullOrUndefined(nextCellWidget)
                    && nextCellWidget.cellFormat.preferredWidth - nextCellWidget.ownerColumn.minimumWidth <= dragValue) {
                    let isContinue: boolean = true;
                    let newRightWidth: number;
                    while (isContinue) {
                        newRightWidth = HelperMethods.round(nextCellWidget.cellFormat.preferredWidth - dragValue, 2);
                        if (newRightWidth >= nextCellWidget.ownerColumn.minimumWidth) {
                            isContinue = false;
                        }
                        else {
                            dragValue += newRightWidth - nextCellWidget.ownerColumn.minimumWidth;
                        }
                    }
                }
            }
        } else {
            for (let i: number = 0; i < rightColumnCollection.length; i++) {
                const cell: TableCellWidget = rightColumnCollection[parseInt(i.toString(), 10)] as TableCellWidget;
                const previousCellWidget: TableCellWidget = cell.previousWidget as TableCellWidget;
                if (!isNullOrUndefined(previousCellWidget)
                    && previousCellWidget.cellFormat.preferredWidth - previousCellWidget.ownerColumn.minimumWidth >= dragValue) {
                    let isContinue: boolean = true;
                    let newRightWidth: number;
                    while (isContinue) {
                        newRightWidth = HelperMethods.round(previousCellWidget.cellFormat.preferredWidth + dragValue, 2);
                        if (newRightWidth >= previousCellWidget.ownerColumn.minimumWidth) {
                            isContinue = false;
                        }
                        else {
                            dragValue -= newRightWidth - previousCellWidget.ownerColumn.minimumWidth;
                        }
                    }
                }
            }
        }
        this.changeWidthOfCells(table, leftColumnCollection, rightColumnCollection, dragValue);
        if (table.tableFormat.allowAutoFit) {
            table.updateWidth(dragValue);
        }
        table.tableFormat.allowAutoFit = false;
        this.updateGridValue(table, true, dragValue);
    }
    private getLastCells(table: TableWidget, selectedCells?: TableCellWidget[]): TableCellWidget[] {
        const cells: TableCellWidget[] = [];
        const cellWidget: TableCellWidget =
            this.documentHelper.selection.start.paragraph.associatedCell as TableCellWidget;
        if (!cellWidget || !cellWidget.ownerRow) {
            return cells;
        }
        const referenceRow: TableRowWidget = cellWidget.ownerRow;
        const referenceRowWidth: number = this.getRowWidth(referenceRow, true);
        for (let i: number = 0; i < table.childWidgets.length; i++) {
            const row: TableRowWidget = table.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
            const cell: TableCellWidget = row.lastChild as TableCellWidget;
            if (!this.documentHelper.selection.isEmpty) {
                if (selectedCells.indexOf(cell) !== -1) {
                    cells.push(cell);
                }
            }
            else {
                if (this.getRowWidth(row, true) >= referenceRowWidth) {
                    if (cell) {
                        cells.push(cell);
                    }
                }
            }
        }
        return cells;
    }
    private getMiddleCells(table: TableWidget): TableCellWidget[] {
        const cells: TableCellWidget[] = [];
        for (let i: number = 0; i < table.childWidgets.length; i++) {
            const row: TableRowWidget = table.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
            for (let j: number = 0; j < row.childWidgets.length; j++) {
                const cell: TableCellWidget = row.childWidgets[parseInt(j.toString(), 10)] as TableCellWidget;
                if (cell.x <= this.startingPoint.x
                    && this.startingPoint.x <= cell.x + cell.margin.left + cell.margin.right + cell.width) {
                    cells.push(cell);
                }
            }
        }
        return cells;
    }
    public updateGridValue(table: TableWidget, isUpdate: boolean, dragValue?: number): void {
        if (isUpdate) {
            table.calculateGrid();
            table.isGridUpdated = false;
        }
        table.buildTableColumns();
        table.isGridUpdated = true;
        this.viewer.owner.isLayoutEnabled = true;
        if (table.isInsideTable) {
            const parentTable: TableWidget = this.documentHelper.owner.docxRenderer.layout.getParentTable(table);
            this.documentHelper.owner.docxRenderer.layout.reLayoutTable(parentTable); // Need to optmize this.
        } else {
            this.documentHelper.owner.docxRenderer.layout.reLayoutTable(table);
        }
        this.owner.editorModule.getOffsetValue(this.documentHelper.selection);
        this.owner.editorModule.isSkipOperationsBuild = this.owner.enableCollaborativeEditing;
        this.owner.editorModule.reLayout(this.owner.selectionModule);
        this.owner.editorModule.isSkipOperationsBuild = false;
        if (dragValue) {
            if (table.isBidiTable && this.resizerPosition !== 0) {
                this.startingPoint.x -= HelperMethods.convertPointToPixel(dragValue);
            } else {
                this.startingPoint.x += HelperMethods.convertPointToPixel(dragValue);
            }
            // if (!this.documentHelper.selection.isEmpty) {
            this.resizerPosition = this.getCellReSizerPosition(this.startingPoint);
            // }
        }
    }
    private getColumnCells(table: TableWidget, columnIndex: number, isLeftSideCollection: boolean): TableCellWidget[] {
        const cells: TableCellWidget[] = [];
        for (let i: number = 0; i < table.childWidgets.length; i++) {
            const row: TableRowWidget = table.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
            for (let j: number = 0; j < row.childWidgets.length; j++) {
                const cell: TableCellWidget = row.childWidgets[parseInt(j.toString(), 10)] as TableCellWidget;
                if (isLeftSideCollection) {
                    if (cell.columnIndex + cell.cellFormat.columnSpan === columnIndex) {
                        cells.push(cell);
                    }
                } else {
                    if (cell.columnIndex === columnIndex) {
                        cells.push(cell);
                    }
                }
            }
        }
        return cells;
    }

    private updateGridBefore(row: TableRowWidget, offset: number): void {
        if (row.rowFormat.beforeWidth + offset !== row.rowFormat.beforeWidth) {
            row.rowFormat.beforeWidth = HelperMethods.round(row.rowFormat.beforeWidth + offset, 2);
            row.rowFormat.gridBeforeWidth = row.rowFormat.beforeWidth;
        }
    }
    private getLeastGridBefore(table: TableWidget, ignoreRow: TableRowWidget): number {
        let gridBefore: number = 0;
        for (let i: number = 0; i < table.childWidgets.length; i++) {
            const row: TableRowWidget = table.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
            if (row !== ignoreRow) {
                if (row.rowFormat.beforeWidth !== 0 && (gridBefore === 0 || row.rowFormat.beforeWidth < gridBefore)) {
                    gridBefore = row.rowFormat.beforeWidth;
                }
            }
        }
        return gridBefore;
    }
    private increaseOrDecreaseWidth(cell: TableCellWidget, dragValue: number, isIncrease: boolean, isRightCellResized?: boolean): boolean {
        let preferredWidth: number = cell.cellFormat.preferredWidth;
        if (cell.cellFormat.preferredWidthType === 'Auto') {
            preferredWidth = cell.cellFormat.cellWidth;
            cell.cellFormat.preferredWidthType = 'Point';
        }
        let minimumWidth: number = HelperMethods.round(cell.getMinimumPreferredWidth(), 2);
        if (cell.cellFormat.preferredWidthType === 'Percent') {
            minimumWidth = cell.convertPointToPercent(minimumWidth);
        }
        // Margins properties usedd for internal purpose.
        if (isIncrease) {
            if (dragValue > 0 || this.resizerPosition === this.currentResizingTable.tableHolder.columns.length) {
                const nextCellWidget: TableCellWidget = cell.nextWidget as TableCellWidget;
                if (!isNullOrUndefined(nextCellWidget) && !this.owner.selection.isEmpty &&
                    nextCellWidget.cellFormat.preferredWidth - nextCellWidget.ownerColumn.minimumWidth <= dragValue) {
                    let isContinue: boolean = true;
                    let newRightWidth: number;
                    while (isContinue) {
                        newRightWidth = HelperMethods.round(nextCellWidget.cellFormat.preferredWidth - dragValue, 2);
                        if (newRightWidth >= nextCellWidget.ownerColumn.minimumWidth) {
                            nextCellWidget.cellFormat.preferredWidth = newRightWidth;
                            cell.cellFormat.preferredWidth = HelperMethods.round(preferredWidth + dragValue, 2);
                            isRightCellResized = true;
                            isContinue = false;
                        } else {
                            dragValue += newRightWidth - (cell.nextWidget as TableCellWidget).ownerColumn.minimumWidth;
                        }
                    }
                }
                else {
                    cell.cellFormat.preferredWidth =
                        HelperMethods.round(preferredWidth + dragValue > minimumWidth ? preferredWidth + dragValue : minimumWidth, 2);
                }
            }
            else if (isNullOrUndefined(cell.nextWidget)) {
                cell.cellFormat.preferredWidth =
                    HelperMethods.round(preferredWidth + dragValue > minimumWidth ? preferredWidth + dragValue : minimumWidth, 2);
            }
            else if (this.owner.isTableMarkerDragging) {
                cell.cellFormat.preferredWidth =
                    HelperMethods.round(preferredWidth + dragValue > minimumWidth ? preferredWidth + dragValue : minimumWidth, 2);
            }
        } else {
            const previousCellWidget: TableCellWidget = cell.previousWidget as TableCellWidget;
            if (dragValue < 0 && !isNullOrUndefined(previousCellWidget) &&
                previousCellWidget.cellFormat.preferredWidth - previousCellWidget.ownerColumn.minimumWidth >= dragValue) {
                let isContinue: boolean = true;
                let newRightWidth: number;
                while (isContinue) {
                    newRightWidth = HelperMethods.round(previousCellWidget.cellFormat.preferredWidth + dragValue, 2);
                    if (newRightWidth >= previousCellWidget.ownerColumn.minimumWidth) {
                        previousCellWidget.cellFormat.preferredWidth = newRightWidth;
                        cell.cellFormat.preferredWidth = HelperMethods.round(preferredWidth - dragValue, 2);
                        isContinue = false;
                    } else {
                        dragValue -= newRightWidth - previousCellWidget.ownerColumn.minimumWidth;
                    }
                }
            }
            else {
                cell.cellFormat.preferredWidth =
                    HelperMethods.round(preferredWidth - dragValue > minimumWidth ? preferredWidth - dragValue : minimumWidth, 2);
            }
        }
        return isRightCellResized;
    }
    /* eslint-disable-next-line max-len */
    private changeWidthOfCells(table: TableWidget, leftColumnCollection: TableCellWidget[], rightColumnCollection: TableCellWidget[], dragValue: number): number {
        let isRightCellWidthUpdated: boolean = false;
        if (leftColumnCollection.length > 0) {
            let flag: boolean = false;
            for (let i: number = 0; i < leftColumnCollection.length; i++) {
                const cell: TableCellWidget = leftColumnCollection[parseInt(i.toString(), 10)];
                const nextCellWidget: TableCellWidget = cell.nextWidget as TableCellWidget;
                if (!isNullOrUndefined(nextCellWidget) &&
                    nextCellWidget.cellFormat.preferredWidth - nextCellWidget.ownerColumn.minimumWidth <= dragValue) {
                    let isContinue: boolean = true;
                    let newRightWidth: number;
                    while (isContinue) {
                        newRightWidth = HelperMethods.round(nextCellWidget.cellFormat.preferredWidth - dragValue, 2);
                        if (newRightWidth >= nextCellWidget.ownerColumn.minimumWidth) {
                            isContinue = false;
                        } else {
                            dragValue += newRightWidth - nextCellWidget.ownerColumn.minimumWidth;
                        }
                    }
                }
                isRightCellWidthUpdated = this.increaseOrDecreaseWidth(cell, dragValue, true, isRightCellWidthUpdated);
                if (cell.cellIndex === cell.ownerRow.childWidgets.length - 1 &&
                    (!this.isCellSpannedFromPreviousRows(cell) || this.isCellSpannedFromPreviousRows(cell).length === 0)) {
                    flag = true;
                }
            }
            if (flag) {
                this.updateRowsGridAfterWidth(table);
            }
        }
        if (rightColumnCollection.length > 0 && !isRightCellWidthUpdated) {
            let diff: number = 0;
            for (let i: number = 0; i < rightColumnCollection.length; i++) {
                const cell: TableCellWidget = rightColumnCollection[parseInt(i.toString(), 10)];
                if (cell.cellIndex === 0 && cell.ownerRow.rowFormat.beforeWidth > 0) {
                    if (cell.cellFormat.preferredWidth - dragValue <= cell.ownerColumn.minimumWidth) {
                        dragValue = cell.cellFormat.preferredWidth - cell.ownerColumn.minimumWidth;
                    }
                    const newGridBefore: number = cell.ownerRow.rowFormat.beforeWidth + dragValue;
                    if (newGridBefore >= 0) {
                        this.updateGridBefore(cell.ownerRow, dragValue);
                    } else {
                        if (diff !== newGridBefore) {
                            diff = newGridBefore;
                        }
                        cell.ownerRow.rowFormat.gridBeforeWidth = 0;
                        cell.ownerRow.rowFormat.beforeWidth = 0;
                        cell.ownerRow.rowFormat.gridBeforeWidthType = 'Auto';
                    }
                } else {
                    const previousCellWidget: TableCellWidget = cell.previousWidget as TableCellWidget;
                    if (dragValue < 0 && !isNullOrUndefined(previousCellWidget) &&
                        previousCellWidget.cellFormat.preferredWidth - previousCellWidget.ownerColumn.minimumWidth >= dragValue) {
                        let isContinue: boolean = true;
                        let newRightWidth: number;
                        while (isContinue) {
                            newRightWidth = HelperMethods.round(previousCellWidget.cellFormat.preferredWidth + dragValue, 2);
                            if (newRightWidth >= previousCellWidget.ownerColumn.minimumWidth) {
                                isContinue = false;
                            } else {
                                dragValue -= newRightWidth - previousCellWidget.ownerColumn.minimumWidth;
                            }
                        }
                    }
                }
                this.increaseOrDecreaseWidth(cell, dragValue, false);
            }
            if (diff !== 0) {
                const newIndent: number = table.leftIndent + diff;
                table.tableFormat.leftIndent = newIndent >= -1440 ? (newIndent <= 1440 ? newIndent : 1440) : -1440;
                for (let j: number = 0; j < table.childWidgets.length; j++) {
                    const row: TableRowWidget = table.childWidgets[parseInt(j.toString(), 10)] as TableRowWidget;
                    if (rightColumnCollection.indexOf(row.childWidgets[0] as TableCellWidget) === -1) {
                        this.updateGridBefore(row, diff > 0 ? diff : -diff);
                    }
                }
            }
        }
        return dragValue;
    }

    private isCellSpannedFromPreviousRows(cell: TableCellWidget): TableCellWidget[] {
        const spanedCell: TableCellWidget[] = [];
        if (isNullOrUndefined(cell) || isNullOrUndefined(cell.ownerRow) || isNullOrUndefined(cell.ownerRow.ownerTable)) {
            return undefined;
        }
        const table: TableWidget = cell.ownerRow.ownerTable as TableWidget;
        const currentRowIndex: number = cell.ownerRow.rowIndex;
        for (let i: number = 1; i <= currentRowIndex; i++) {
            const prevRow: TableRowWidget = table.childWidgets[currentRowIndex - i] as TableRowWidget;
            if (isNullOrUndefined(prevRow) || prevRow.childWidgets.length === 0) {
                return undefined;
            }
            for (let j: number = 0; j < prevRow.childWidgets.length; j++) {
                const prevCell: TableCellWidget = prevRow.childWidgets[parseInt(j.toString(), 10)] as TableCellWidget;
                const rowSpan: number = prevCell.cellFormat.rowSpan;
                if (rowSpan > 1) {
                    if ((prevCell.rowIndex + rowSpan - 1) >= currentRowIndex) {
                        spanedCell.push(prevCell);
                    }
                }
            }
        }
        return spanedCell;
    }

    private updateRowsGridAfterWidth(table: TableWidget): void {
        const maxRowWidth: number = HelperMethods.round(this.getMaxRowWidth(table, true), 2);
        for (let i: number = 0; i < table.childWidgets.length; i++) {
            const row: TableRowWidget = table.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
            const currentRowWidth: number = HelperMethods.round(this.getRowWidth(row, true), 2);
            if (maxRowWidth >= currentRowWidth && row.rowFormat.afterWidth !== maxRowWidth - currentRowWidth) {
                const value: number = maxRowWidth - currentRowWidth;
                row.rowFormat.gridAfterWidth = value;
                row.rowFormat.afterWidth = value;
            }
        }
    }

    private getRowWidth(row: TableRowWidget, toUpdateGridAfter: boolean): number {
        let rowWidth: number = 0;
        if (toUpdateGridAfter) {
            rowWidth = rowWidth + row.rowFormat.beforeWidth;
        }
        for (let i: number = 0; i < row.childWidgets.length; i++) {
            const cell: TableCellWidget = row.childWidgets[parseInt(i.toString(), 10)] as TableCellWidget;
            rowWidth += cell.cellFormat.preferredWidth;
            if (cell.cellIndex === row.childWidgets.length - 1) {
                const spannedCell: TableCellWidget[] = this.isCellSpannedFromPreviousRows(cell) as TableCellWidget[];
                if (!isNullOrUndefined(spannedCell) && spannedCell.length !== 0) {
                    for (const cell of spannedCell) {
                        rowWidth += cell.cellFormat.preferredWidth;
                    }
                }
            }
        }
        return rowWidth;
    }
    private getMaxRowWidth(table: TableWidget, toUpdateGridAfter: boolean): number {
        let width: number = 0;
        for (let i: number = 0; i < table.childWidgets.length; i++) {
            const row: TableRowWidget = table.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
            let rowWidth: number = 0;
            if (toUpdateGridAfter) {
                rowWidth = rowWidth + row.rowFormat.beforeWidth;
            }
            for (let i: number = 0; i < row.childWidgets.length; i++) {
                const cell: TableCellWidget = row.childWidgets[parseInt(i.toString(), 10)] as TableCellWidget;
                rowWidth += cell.cellFormat.preferredWidth;
            }
            if (width < rowWidth) {
                width = rowWidth;
            }
        }
        return width;
    }

    public applyProperties(table: TableWidget, tableHistoryInfo: TableHistoryInfo): void {
        if (isNullOrUndefined(tableHistoryInfo)) {
            return;
        }
        // PreserveGrid = true;
        if (tableHistoryInfo.tableHolder) {
            table.tableHolder = tableHistoryInfo.tableHolder.clone();
        }
        if (tableHistoryInfo.tableFormat !== null) {
            table.tableFormat.leftIndent = tableHistoryInfo.tableFormat.leftIndent;
            table.tableFormat.preferredWidth = tableHistoryInfo.tableFormat.preferredWidth;
            table.tableFormat.preferredWidthType = tableHistoryInfo.tableFormat.preferredWidthType;
            table.tableFormat.allowAutoFit = tableHistoryInfo.tableFormat.allowAutoFit;
        }
        for (let i: number = 0; i < table.childWidgets.length; i++) {
            const row: TableRowWidget = table.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
            const rowFormat: RowFormatHistoryInfo = tableHistoryInfo.rows[parseInt(i.toString(), 10)];
            row.rowFormat.gridBefore = rowFormat.gridBefore;
            row.rowFormat.gridBeforeWidth = rowFormat.gridBeforeWidth;
            row.rowFormat.gridBeforeWidthType = rowFormat.gridBeforeWidthType;
            row.rowFormat.gridAfter = rowFormat.gridAfter;
            row.rowFormat.gridAfterWidth = rowFormat.gridAfterWidth;
            row.rowFormat.gridAfterWidthType = rowFormat.gridAfterWidthType;
            for (let j: number = 0; j < row.childWidgets.length; j++) {
                const cell: TableCellWidget = row.childWidgets[parseInt(j.toString(), 10)] as TableCellWidget;
                const cellFormat: CellFormatHistoryInfo = rowFormat.cells[parseInt(j.toString(), 10)];
                cell.columnIndex = cellFormat.columnIndex;
                cell.cellFormat.columnSpan = cellFormat.columnSpan;
                cell.cellFormat.preferredWidth = cellFormat.preferredWidth;
                cell.cellFormat.preferredWidthType = cellFormat.preferredWidthType;
            }
        }

        const containerWidth: number = table.getOwnerWidth(true);
        const tableWidth: number = table.getTableClientWidth(containerWidth);
        //Sets the width to cells
        table.setWidthToCells(tableWidth, table.tableFormat.preferredWidthType === 'Auto');
        // PreserveGrid = false;
    }
    private getActualWidth(row: TableRowWidget): number {
        let width: number = 0;
        if (row.childWidgets.length > 0) {
            for (let i: number = 0; i < row.childWidgets.length; i++) {
                width += (row.childWidgets[parseInt(i.toString(), 10)] as TableCellWidget).cellFormat.cellWidth;
            }
        }
        return width;
    }

    public setPreferredWidth(table: TableWidget): void {
        for (let i: number = 0; i < table.childWidgets.length; i++) {
            const rw: TableRowWidget = table.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
            const rowFormat: WRowFormat = rw.rowFormat;
            if (rowFormat.gridBefore > 0) {
                rowFormat.gridBeforeWidth = rowFormat.beforeWidth;
                rowFormat.gridBeforeWidthType = 'Point';
            }
            for (let j: number = 0; j < rw.childWidgets.length; j++) {
                const cell: TableCellWidget = rw.childWidgets[parseInt(j.toString(), 10)] as TableCellWidget;
                cell.cellFormat.preferredWidth = cell.cellFormat.cellWidth;
                cell.cellFormat.preferredWidthType = 'Point';
            }
            if (rowFormat.gridAfter > 0) {
                rowFormat.gridAfterWidth = rowFormat.afterWidth;
                rowFormat.gridAfterWidthType = 'Point';
            }
        }
    }
    private updateCellPreferredWidths(table: TableWidget): void {
        const tableWidth: number = table.tableHolder.tableWidth;
        for (let i: number = 0; i < table.childWidgets.length; i++) {
            const row: TableRowWidget = table.childWidgets[parseInt(i.toString(), 10)] as TableRowWidget;
            if (row.rowFormat.gridBefore > 0) {
                const width: number = table.tableHolder.getCellWidth(0, row.rowFormat.gridBefore, tableWidth);
                this.updateGridBeforeWidth(width, row);
            }
            for (let j: number = 0; j < row.childWidgets.length; j++) {
                const cell: TableCellWidget = row.childWidgets[parseInt(j.toString(), 10)] as TableCellWidget;
                cell.updateWidth(table.tableHolder.getCellWidth(cell.columnIndex, cell.cellFormat.columnSpan, tableWidth));
            }
            if (row.rowFormat.gridAfter > 0) {
                /* eslint-disable-next-line max-len */
                this.updateGridAfterWidth(table.tableHolder.getCellWidth(row.childWidgets.length, row.rowFormat.gridAfter, tableWidth), row);
            }
        }
    }
    private updateGridBeforeWidth(width: number, row: TableRowWidget): void {
        const rowFormat: WRowFormat = row.rowFormat;
        if (width !== rowFormat.beforeWidth) {
            rowFormat.beforeWidth = width;
            if (rowFormat.gridBeforeWidthType === 'Auto') {
                rowFormat.gridBeforeWidthType = 'Point';
            }
            if (rowFormat.gridBeforeWidthType === 'Point') {
                rowFormat.gridBeforeWidth = rowFormat.beforeWidth;
            } else {
                // The value is calculated from the pixel values hence, its converted to percent using method.
                const ownerWidth: number = row.ownerTable.getTableClientWidth(row.ownerTable.getOwnerWidth(true));
                const value: number = row.ownerTable.convertPointToPercent(rowFormat.beforeWidth, ownerWidth);
                rowFormat.gridBeforeWidth = value;
            }
        }
    }
    public updateGridAfterWidth(width: number, row: TableRowWidget): void {
        const rowFormat: WRowFormat = row.rowFormat;
        if (width !== rowFormat.afterWidth) {
            rowFormat.afterWidth = width;
        }
        if (rowFormat.gridAfterWidthType === 'Auto') {
            rowFormat.gridAfterWidthType = 'Point';
        }
        if (rowFormat.gridAfterWidthType === 'Point') {
            rowFormat.gridAfterWidth = rowFormat.afterWidth;
        } else {
            // The value is calculated from the pixel values hence, its converted to percent using method.
            const ownerWidth: number = row.ownerTable.getTableClientWidth(row.ownerTable.getOwnerWidth(true));
            const value: number = row.ownerTable.convertPointToPercent(rowFormat.afterWidth, ownerWidth);
            rowFormat.gridAfterWidth = value;
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public destroy(): void {
        this.documentHelper = undefined;
        this.owner = undefined;
    }

}
