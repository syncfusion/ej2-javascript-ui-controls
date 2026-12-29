/* eslint-disable */

import { WSectionFormat, WCharacterFormat, WParagraphFormat, WStyles, WStyle, WColumnFormat, WBorder } from './format/index';
import {
    Page, Rect, Widget, ListTextElementBox, FieldElementBox, ParagraphWidget, HeaderFooterWidget, EditRangeStartElementBox,
    CommentElementBox, CommentCharacterElementBox, Padding, DropDownFormField, TextFormField, CheckBoxFormField, ShapeElementBox,
    TextFrame, BlockContainer, ContentControl, Footnote, FootnoteElementBox, FootNoteWidget, IWidget, TextElementBox, ShapeBase, ImageElementBox,
    GroupShapeElementBox
} from './page';
import {
    BodyWidget, LineWidget, TableWidget, TableRowWidget, TableCellWidget,
    ElementBox, BlockWidget, HeaderFooters, BookmarkElementBox
} from './page';
import { LayoutHelperMethods } from './index';
import { TextHelper, TextHeightInfo } from './text-helper';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { DocxRenderer } from './docx-renderer';
import {
    HeaderFooterType, PageFitType, TableAlignment, ProtectionType, FormFieldType,
    FootnoteRestartIndex, FootEndNoteNumberFormat, FootnoteType, CompatibilityMode, TextWrappingStyle,
    TextAlignment
} from './base/types';

/**
 * @private
 */
export abstract class LayoutHelper {
    public visiblePages: Page[] = [];
    public documentHelper: DocxRenderer;
    constructor(owner: DocxRenderer) {
        this.documentHelper = owner;
        this.columnLayoutArea = new ColumnLayout(this);
    }
    /** 
     * @private
     */
    public padding: Padding = new Padding(10, 10, 30, 10);
    /**
     * @private
     */
    public clientActiveArea: Rect;
    /**
     * @private
     */
    public clientArea: Rect;
    /**
     * @private
     */
     public columnLayoutArea: ColumnLayout;
    /**
     * @private
     */
    public textWrap: boolean = true;
    /**
     * @private
     */
    public containerTop: number = 0;
    /**
     * @private
     */
    public containerWidth: number = 0;
    /**
     * @private
     */
    public containerLeft: number = 0;
    /**
     * @private
     */
    public isWebPrinting: boolean = false;

    public updateClientArea(bodyWidget: BodyWidget, page: Page, isReLayout?: boolean): void {
        let sectionFormat: WSectionFormat;
        if (!isNullOrUndefined(bodyWidget)) {
            sectionFormat = bodyWidget.sectionFormat;
            this.columnLayoutArea.setColumns(sectionFormat);
        }
        let width: number = 0; let height: number = 0;
        if (this instanceof WebLayoutHelper) {
            let top: number = 0;
            width = (this.documentHelper.visibleBounds.width - (this.padding.right * 4) - (this.padding.left * 2)) / this.documentHelper.zoomFactor;
            if (width < 0) {
                width = 0;
            }
            height = Number.POSITIVE_INFINITY;
            this.clientArea = new Rect(this.padding.left / this.documentHelper.zoomFactor, top, width, height);
            this.clientActiveArea = new Rect(this.clientArea.x, this.clientArea.y, this.clientArea.width, this.clientArea.height);
        } else {
            let top: number = 0;
            let headerDistance: number = 48;
            let footerDistance: number = 48;
            let pageHeight: number = LayoutHelperMethods.convertPointToPixel(sectionFormat.pageHeight);
            let bottomMargin: number = LayoutHelperMethods.convertPointToPixel(sectionFormat.bottomMargin);
            if (!isNullOrUndefined(sectionFormat)) {
                top = LayoutHelperMethods.convertPointToPixel(sectionFormat.topMargin);
                headerDistance = LayoutHelperMethods.convertPointToPixel(sectionFormat.headerDistance);
                footerDistance = LayoutHelperMethods.convertPointToPixel(sectionFormat.footerDistance);
            }
            let isEmptyWidget: boolean = false;
            if (!isNullOrUndefined(page.headerWidget)) {
                isEmptyWidget = page.headerWidget.isEmpty;
                if(top >= 0) {
                    if (!isEmptyWidget || isEmptyWidget && this.documentHelper.editorProperties.enableHeaderAndFooter) {
                        // For Word 2013, header can able to placed beyond 40% of page height.
                        if (this.documentHelper.compatibilityMode === 'Word2013') {
                            top = Math.max(headerDistance + page.headerWidget.height, top);
                        }
                        else {
                            top = Math.min(Math.max(headerDistance + page.headerWidget.height, top), pageHeight / 100 * 40);
                        }
                    }
                } else {
                    top = Math.abs(top);
                }
            }
            let bottom: number = 0.667 + bottomMargin;
            if (!isNullOrUndefined(page.footerWidget)) {
                isEmptyWidget = page.footerWidget.isEmpty;
                let footnoteHeight: number = !isNullOrUndefined(page.footnoteWidget) ? page.footnoteWidget.height : 0;
                footnoteHeight = Math.min(footnoteHeight, ((pageHeight - top - bottom) / 100 * 90));
                if (bottom >= 0) {
                    if (!isEmptyWidget || isEmptyWidget && this.documentHelper.editorProperties.enableHeaderAndFooter) {
                        bottom = 0.667 + Math.min(pageHeight / 100 * 40, Math.max(footerDistance + page.footerWidget.height, bottomMargin));
                    }
                } else {
                    bottom = Math.abs(bottom);
                }
                bottom += footnoteHeight;
            }
            if (!isNullOrUndefined(sectionFormat)) {
                width = LayoutHelperMethods.convertPointToPixel(sectionFormat.pageWidth - sectionFormat.leftMargin - sectionFormat.rightMargin);
                height = pageHeight - top - bottom;
            }
            if (width < 0) {
                width = 0;
            }
            let clientArea: Rect = new Rect(LayoutHelperMethods.convertPointToPixel(sectionFormat.leftMargin), top, width, pageHeight - top - bottom);
            if (page.footnoteWidget && isReLayout && !this.documentHelper.editorProperties.isFootNote) {
                if (page.footnoteWidget.y !== 0 && this.clientArea.y + this.clientArea.height > page.footnoteWidget.y) {
                    let sub: number = (this.clientArea.y + this.clientArea.height - page.footnoteWidget.y);
                    this.clientArea.height -= sub / 2;
                }
            }
            if (bodyWidget.page.bodyWidgets[0].columnIndex !== 0) {
                this.documentHelper.layout.updateColumnIndex(bodyWidget, false, true);
            }   
            this.setClientArea(bodyWidget, clientArea);
            this.clientActiveArea = new Rect(this.clientArea.x, this.clientArea.y, this.clientArea.width, this.clientArea.height);
        }
    }
    public setClientArea(bodyWidget: BodyWidget, clientArea: Rect) {
        this.clientArea = this.columnLayoutArea.getColumnBoundsByBodyWidget(bodyWidget, clientArea);
        bodyWidget.x = this.clientArea.x;
        bodyWidget.width = this.clientArea.width;
    }
    public updateClientAreaTopOrLeft(tableWidget: TableWidget, beforeLayout: boolean): void {
        if (beforeLayout) {
            this.clientActiveArea.y = this.clientActiveArea.y + tableWidget.topBorderWidth;
            this.clientActiveArea.x = this.clientActiveArea.x + tableWidget.leftBorderWidth;
        }
    }
    public updateClientAreaForTable(tableWidget: TableWidget): void {
        this.clientActiveArea.x = this.clientArea.x = tableWidget.x;
        this.clientActiveArea.width = this.clientArea.width = tableWidget.width;
    }
    public updateClientAreaForRow(row: TableRowWidget, beforeLayout: boolean): void {
        let tableWidget: TableWidget = row.ownerTable as TableWidget;
        if (beforeLayout) {
        } else {
            this.clientActiveArea.x = this.clientArea.x = tableWidget.x;
            this.clientActiveArea.width = this.clientArea.width = tableWidget.width;
            this.clientArea = new Rect(this.clientArea.x, this.clientArea.y, this.clientArea.width, this.clientArea.height);
            this.clientActiveArea = new Rect(this.clientActiveArea.x, this.clientActiveArea.y, this.clientActiveArea.width, this.clientActiveArea.height);
        }
    }
    public updateClientAreaForCell(cell: TableCellWidget, beforeLayout: boolean): void {

        let rowWidget: TableRowWidget = (cell as TableCellWidget).ownerRow as TableRowWidget;
        let cellWidget: TableCellWidget = cell as TableCellWidget;
        if (beforeLayout) {
            this.clientActiveArea.x = this.clientArea.x = cellWidget.x;
            this.clientActiveArea.y = cellWidget.y;
            this.clientActiveArea.width = this.clientArea.width = cellWidget.width > 0 ? cellWidget.width : 0;
            if ((this instanceof PageLayoutHelper)) {
                this.clientActiveArea.height = Number.POSITIVE_INFINITY;
            }
            this.clientArea = new Rect(this.clientArea.x, this.clientArea.y, this.clientArea.width, this.clientArea.height);
            this.clientActiveArea = new Rect(this.clientActiveArea.x, this.clientActiveArea.y, this.clientActiveArea.width, this.clientActiveArea.height);
        } else {
            this.clientActiveArea.x = this.clientArea.x = cellWidget.x + cellWidget.width + cellWidget.margin.right;
            if (rowWidget.x + rowWidget.width - this.clientArea.x < 0) {
                this.clientActiveArea.width = this.clientArea.width = 0;
            } else {
                this.clientActiveArea.width = this.clientArea.width = rowWidget.x + rowWidget.width - this.clientArea.x;
            }
            this.clientActiveArea.y = cellWidget.y - cellWidget.margin.top - LayoutHelperMethods.convertPointToPixel(cell.ownerTable.tableFormat.cellSpacing);
            if (!cell.ownerTable.isInsideTable) {
                this.clientActiveArea.height = this.clientArea.bottom - rowWidget.y > 0 ? this.clientArea.bottom - rowWidget.y : 0;
                if(!cell.ownerTable.wrapTextAround && this.documentHelper.layout.existFootnoteHeight > 0) {
                    let updateHeight: number = this.clientActiveArea.height - this.documentHelper.layout.existFootnoteHeight;
                    this.clientActiveArea.height = updateHeight < 0 ? 0 : updateHeight;
                }
            }
            this.clientArea = new Rect(this.clientArea.x, this.clientArea.y, this.clientArea.width, this.clientArea.height);
            this.clientActiveArea = new Rect(this.clientActiveArea.x, this.clientActiveArea.y, this.clientActiveArea.width, this.clientActiveArea.height);
        }
    }

    /**
     * Gets the horizontal inset of the text body caused by the rounded corners of the shape.
     * Follows the "dx" formula of the round2DiagRect preset shape (default adjustments: adj1 = 16667, adj2 = 0).
     * @private
     */
    public getTextBodyHorizontalInset(textBox: ShapeElementBox): number {
        if (textBox.autoShapeType !== 'RoundDiagonalCornerRectangle') {
            return 0;
        }
        const shapeSize: number = Math.min(textBox.width, textBox.height);
        const topLeftInset: number = (shapeSize * 16667 / 100000) * 29289 / 100000;
        const bottomRightInset: number = 0;
        return topLeftInset - bottomRightInset > 0 ? topLeftInset : bottomRightInset;
    }

    public updateClientAreaForTextBoxShape(textBox: ShapeElementBox, beforeLayout: boolean, shiftNextWidget?: boolean): void {
        if (textBox.textWrappingStyle === 'Inline' && !shiftNextWidget && isNullOrUndefined(textBox.containerShape)) {
            textBox.y = this.clientActiveArea.y;
            textBox.x = this.clientActiveArea.x;
        }
        if (beforeLayout) {
            const cornerInset: number = this.getTextBodyHorizontalInset(textBox);
            let marginLeft: number = textBox.textFrame.marginLeft + cornerInset;
            let marginRight: number = textBox.textFrame.marginRight + cornerInset;
            let marginTop: number = textBox.textFrame.marginTop;
            let marginBottom: number = textBox.textFrame.marginBottom;
            let width: number = textBox.width;
            let height: number = Number.POSITIVE_INFINITY;
            this.clientArea = new Rect(textBox.x + marginLeft, textBox.y + marginTop, width - marginLeft - marginRight, height - marginTop - marginBottom);
            this.clientActiveArea = new Rect(this.clientArea.x, this.clientArea.y, this.clientArea.width, this.clientArea.height);
        }
    }

    public updateClientAreaByWidgetFootNote(widget: FootNoteWidget): void {
        this.clientArea.x = widget.x;
        this.clientArea.y = widget.y;
        this.clientActiveArea.x = widget.x;
        this.clientActiveArea.y = widget.y;
    }
    /**
     * @private
     */
    public updateClientAreaForTextWrap(area: Rect): void {
        this.clientActiveArea = new Rect(area.x, area.y, area.width, area.height);
    }
    private updateBoundsBasedOnTextWrap(bottom: number) {
        let diff: number = bottom - this.clientActiveArea.y;
        this.clientActiveArea.y = bottom;
        this.clientActiveArea.height = this.clientActiveArea.height - diff;
    }
    private updateBoundsBasedOnTextWrapTable(bottom: number) {
        if (bottom > this.clientArea.bottom) {
            this.clientActiveArea = new Rect(this.clientArea.x, bottom, this.clientArea.width, this.clientArea.bottom - bottom);
            return;
        }
        let diff: number = bottom - this.clientArea.y;
        this.clientArea.y = bottom;
        this.clientArea.height = this.clientArea.height - diff;
        this.clientActiveArea = new Rect(this.clientArea.x, this.clientArea.y, this.clientArea.width, this.clientArea.height);
    }
    public updateClientAreaByWidget(widget: ParagraphWidget): void {
        this.clientArea.x = widget.x;
        this.clientArea.y = widget.y;
        this.clientActiveArea.x = widget.x;
        this.clientActiveArea.y = widget.y;
    }
    public updateClientAreaLocation(widget: Widget, area: Rect): void {
        widget.x = area.x;
        widget.y = area.y;
        widget.width = area.width;
    }
    public updateClientAreaForBlock(block: BlockWidget, beforeLayout: boolean, tableCollection?: TableWidget[], updateYPosition?: boolean, updateXPosition?: boolean): void {
        let leftIndent: number = LayoutHelperMethods.convertPointToPixel((block as BlockWidget).leftIndent);
        let rightIndent: number = LayoutHelperMethods.convertPointToPixel((block as BlockWidget).rightIndent);
        let bidi: boolean = block.bidi;
        let width: number = 0;
        if (beforeLayout) {
            if (block instanceof TableWidget && tableCollection) {
                let tableWidget: TableWidget = tableCollection[0];
                if (block.bodyWidget.sectionFormat.columns.length <= 1) {
                    this.clientActiveArea.x = this.clientArea.x = tableWidget.x;
                    this.clientActiveArea.width = this.clientArea.width = tableWidget.width;
                    if (updateXPosition && this.documentHelper.getFirstParagraphInFirstCell(block)) {
                        this.updateTableXPositionBasedOnTextWrap(block);
                    }
                }
                //Updates the location of last item.
                tableWidget = tableCollection[tableCollection.length - 1] as TableWidget;
                tableWidget.x = this.clientActiveArea.x;
                tableWidget.y = this.clientActiveArea.y;
            } else {
                if (block instanceof TableWidget && !isNullOrUndefined((block as TableWidget).tableFormat)) {
                    if (!block.isGridUpdated) {
                        block.buildTableColumns();
                        block.isGridUpdated = true;
                    }
                    let tableAlignment: TableAlignment = this.tableAlignmentForBidi(block, bidi);
                    // For Auto Fit to Window case, the left indent should not be included in the calculation.
                    if (tableAlignment !== 'Left' && (!isNullOrUndefined(this.documentHelper) && this.documentHelper.isEditorModule && !this.documentHelper.editorProperties.isAutofitToWindow)) {
                        let tableWidth: number = 0;
                        // If the grid is calculated, we can direclty get the width from the grid.
                        // Otherwise, calculate the width.
                        tableWidth = LayoutHelperMethods.convertPointToPixel(block.tableHolder.getTotalWidth(0));
                        tableWidth = tableWidth === 0 ? block.tableHolder.tableWidth === 0 ?
                            block.getTableClientWidth(block.getOwnerWidth(false)) : block.tableHolder.tableWidth : tableWidth;
                        if (tableAlignment === 'Center') {
                            if (!this.documentHelper.isRowOrCellResizing) {
                                tableWidth = block.getTableCellWidth();
                            }
                            if ((this.documentHelper.viewer instanceof PageLayoutHelper)) {
                                leftIndent = (this.clientArea.width - tableWidth) / 2;
                            }
                        } else {
                            leftIndent = this.clientArea.width - tableWidth;
                        }
                        if (bidi) {
                            leftIndent = leftIndent - LayoutHelperMethods.convertPointToPixel(block.leftIndent);
                            rightIndent = leftIndent;
                        }
                        if (!block.isInsideTable) {
                            //leftIndent = (block.tableFormat.horizontalPositionAbs === 'Left') ? block.tableFormat.horizontalPosition : leftIndent;
                        }
                        this.documentHelper.tableLefts.push(leftIndent);
                    }
                }

                width = this.clientArea.width - (leftIndent + LayoutHelperMethods.convertPointToPixel(block.rightIndent));
                let x: number = this.clientArea.x + (bidi ? rightIndent : leftIndent);
                width = (width > 0 || (block instanceof ParagraphWidget && block.paragraphFormat.firstLineIndent < 0)) ? width : 0;
                this.clientActiveArea.x = this.clientArea.x = x;
                this.clientActiveArea.width = this.clientArea.width = width;
                if(updateYPosition){
                    this.updateParagraphYPositionBasedonTextWrap(block as ParagraphWidget, new Rect(this.clientActiveArea.x, this.clientActiveArea.y, this.clientActiveArea.width, this.clientActiveArea.height));
                }
                if (updateXPosition) {
                    if (block instanceof ParagraphWidget) {
                        this.updateParagraphXPositionBasedOnTextWrap(block as ParagraphWidget);
                    } else {
                        this.updateTableXPositionBasedOnTextWrap(block as TableWidget);
                    }
                }
            }
        } else {
            // Clears table left for table with right or center alignment.
            if (block instanceof TableWidget && !isNullOrUndefined((block as TableWidget).tableFormat)) {
                let tableAlignment: TableAlignment = this.tableAlignmentForBidi(block, bidi);
                if (!block.isGridUpdated) {
                    block.buildTableColumns();
                    block.isGridUpdated = true;
                }
                if (tableAlignment !== 'Left' && this.documentHelper.tableLefts.length > 0) {
                    leftIndent = this.documentHelper.tableLefts.pop();
                    if (bidi) {
                        rightIndent = leftIndent;
                    }
                }
            }
            width = this.clientArea.width + leftIndent + LayoutHelperMethods.convertPointToPixel(block.rightIndent);
            let x: number = this.clientArea.x - (bidi ? rightIndent : leftIndent);
            width = (width > 0 || (block instanceof ParagraphWidget && block.paragraphFormat.firstLineIndent < 0)) ? width : 0;
            this.clientActiveArea.x = this.clientArea.x = x;
            this.clientActiveArea.width = this.clientArea.width = width;
        }
        this.clientArea = new Rect(this.clientArea.x, this.clientArea.y, this.clientArea.width, this.clientArea.height);
        this.clientActiveArea = new Rect(this.clientActiveArea.x, this.clientActiveArea.y, this.clientActiveArea.width, this.clientActiveArea.height);
    }

    private updateParagraphYPositionBasedonTextWrap(block: BlockWidget, rect: Rect): void {
        let bodyWidget: BlockContainer = block.bodyWidget;
        let clientLayoutArea: Rect = this.clientActiveArea;
        if (bodyWidget && bodyWidget.floatingElements.length > 0 && block instanceof ParagraphWidget && !(block.containerWidget instanceof TextFrame)
            && !block.isInsideTable && !(block.containerWidget instanceof FootNoteWidget)) {
            let isWord2013: boolean = this.documentHelper.compatibilityMode === 'Word2013';
            let paragraph = block as ParagraphWidget;
            let isEmptyPara: boolean = paragraph.isEmpty();
            let paragraphHeight: number = paragraph.height;
            if (paragraphHeight === 0) {
                paragraphHeight = this.documentHelper.textHelper.getParagraphMarkSize(paragraph.characterFormat).Height;
            }
            //Update Layout area based on text wrap
            if (((!paragraph.isInHeaderFooter || paragraph.isInsideTable)
                || isWord2013)) {
                let yposition = rect.y;
                // As per Microsoft Word behavior, need to update bottom position of first inline item to floating item bottom,
                // when first inline item of page intersects in-between two adjacent floating items parallel in vertical
                // for Word document lower than Microsoft Word 2013 version.
                // To do: Currently this behavior handled for bottom position update based on Y position,
                // need to handle this behavior for bottom position update based on X position in UpdateParagraphXPositionBasedOnTextWrap method.
                let isFirstItemBottomPositionUpdated: boolean = false;
                //Need to handle sorting floating items.
                // Sort based on Y position
                // bodyWidget.floatingElements.sort(function (a, b) { return a.y - b.y; });
                // Sort based on X position
                // bodyWidget.floatingElements.sort(function (a, b) { return a.x - b.x; });
                let previousItem: BlockWidget = paragraph.previousRenderedWidget as BlockWidget;
                for (let i: number = 0; i < bodyWidget.floatingElements.length; i++) {
                    let floatingItem: ShapeBase | TableWidget = bodyWidget.floatingElements[i];
                    let isInsideHeaderFooter: boolean = false;
                    if (floatingItem instanceof ShapeBase) {
                        isInsideHeaderFooter = floatingItem.paragraph.isInHeaderFooter;
                    } else {
                        isInsideHeaderFooter = floatingItem.bodyWidget instanceof HeaderFooterWidget ? true : false;
                    }
                    if (paragraph.isInsideTable) {
                        if (floatingItem instanceof TableWidget && !floatingItem.isInsideTable) {
                            continue;
                        }
                    }
                    let textWrappingBounds: Rect = this.getTextWrappingBound(floatingItem);
                    let textWrappingStyle: TextWrappingStyle = floatingItem instanceof TableWidget ? 'Square' : floatingItem.textWrappingStyle;
                    let textWrappingType: string = floatingItem instanceof TableWidget ? 'Both' : floatingItem.textWrappingType;

                    let minimumWidthRequired: number = 24;
                    if (!(clientLayoutArea.x > (textWrappingBounds.right + minimumWidthRequired) || clientLayoutArea.right < textWrappingBounds.x - minimumWidthRequired)) {
                        if ((((rect.y + (floatingItem instanceof TableWidget && !isEmptyPara && paragraph.floatingElements.length === 0 ? paragraphHeight : paragraph.height) > textWrappingBounds.y 
                            || isFirstItemBottomPositionUpdated) && rect.y < (textWrappingBounds.bottom))) && textWrappingStyle !== 'Inline'
                            && textWrappingStyle !== 'TopAndBottom' && textWrappingStyle !== 'InFrontOfText'
                            && textWrappingStyle !== 'Behind') {
                            let rightIndent: number = 0;
                            let paragarphRightIndent: number = LayoutHelperMethods.convertPointToPixel(paragraph.paragraphFormat.rightIndent);
                            let firstLineIndent: number = LayoutHelperMethods.convertPointToPixel(paragraph.paragraphFormat.firstLineIndent);
                            firstLineIndent = ((!isEmptyPara && (paragraph.childWidgets[0] as LineWidget).isFirstLine()) && firstLineIndent > 0) ? firstLineIndent : 0;
                            if (rect.x >= textWrappingBounds.x && textWrappingType !== 'Left') {
                                rightIndent = paragarphRightIndent;
                            }
                            // Gets the value from right indent when it is negative, otherwise sets the value as zero.
                            rightIndent = rightIndent < 0 ? rightIndent : 0;
                            if (floatingItem && (floatingItem instanceof TableWidget) && floatingItem.wrapTextAround
                                && !isEmptyPara && !paragraph.isContainsShapeAlone() && isWord2013 && rect.y < textWrappingBounds.bottom) {
                                rect.y = textWrappingBounds.bottom;
                            }
                            if (rect.x < textWrappingBounds.x && rect.x > textWrappingBounds.x && textWrappingType !== 'Left') {
                                if (rect.right > textWrappingBounds.x) {
                                    rect.width = rect.width - (rect.right - textWrappingBounds.right);
                                }
                                if (rect.width < minimumWidthRequired) {
                                    //Skip to wrap the immediate paragraph of floating table based on corresponding floating table. 
                                    if (isWord2013 || !((floatingItem instanceof TableWidget) && previousItem === floatingItem)) {
                                        this.updateBoundsBasedOnTextWrap(textWrappingBounds.bottom);
                                        rect = this.clientActiveArea;
                                    }
                                    if ((!isEmptyPara && (paragraph.childWidgets[0] as LineWidget).isFirstLine() || isEmptyPara) && isWord2013 ? true : !isInsideHeaderFooter) {
                                        paragraph.y = this.clientActiveArea.y;
                                    }
                                }
                                else {
                                    rect.x = textWrappingBounds.right;
                                }
                            }
                            else if (rect.x >= textWrappingBounds.x && rect.x < textWrappingBounds.right) {
                                rect.width = rect.width - (textWrappingBounds.right - rect.x) - rightIndent;
                                //checks minimum width
                                if (rect.width < minimumWidthRequired || isFirstItemBottomPositionUpdated) {
                                    rect.width = this.clientActiveArea.right - textWrappingBounds.right - rightIndent;
                                    let isPositionsUpdated: boolean = false;
                                    if (rect.width < minimumWidthRequired || isFirstItemBottomPositionUpdated) {
                                        // If left side of floating item has minimum width to layout the paragraph, then find the minimum bottom among the floating items to the left side of current floating item.
                                        // Then update the Y position to that bottom.
                                        if (this.clientActiveArea.x + minimumWidthRequired < textWrappingBounds.x) {
                                            let tempBounds: Rect = this.getIntersectingItemBounds(bodyWidget.floatingElements, floatingItem, yposition);
                                            if (!isNullOrUndefined(tempBounds) && tempBounds.bottom <= textWrappingBounds.bottom) {
                                                this.updateBoundsBasedOnTextWrap(tempBounds.bottom);
                                                rect = this.clientActiveArea;
                                                isPositionsUpdated = true;
                                                //When we update the client area to the bottom of floating item, we also need to updtae the X position. 
                                                //To-Do: Some more X position updating cases also need to handle.
                                                paragraph.x = tempBounds.x;
                                            }
                                        }
                                        // Skip to wrap the immediate paragraph of floating table based on corresponding floating table.
                                        if ((isWord2013) && !isPositionsUpdated) {
                                            if (floatingItem instanceof TableWidget && previousItem === floatingItem) {
                                                this.updateBoundsBasedOnTextWrapTable(textWrappingBounds.bottom);
                                            } else {
                                                this.updateBoundsBasedOnTextWrap(textWrappingBounds.bottom);
                                            }
                                            rect = this.clientActiveArea;
                                        }
                                        if ((!isEmptyPara && (paragraph.childWidgets[0] as LineWidget).isFirstLine() || isEmptyPara) && isWord2013 ? true : !isInsideHeaderFooter) {
                                            paragraph.y = this.clientActiveArea.y;
                                        }
                                    }
                                    else {
                                        rect.x = textWrappingBounds.right;
                                    }
                                }
                                else {
                                    rect.x = textWrappingBounds.right;
                                }
                            }
                            else if (textWrappingBounds.x > rect.x && rect.right > textWrappingBounds.x) {
                                rect.width = textWrappingBounds.x - rect.x;
                                //checks minimum width
                                if (rect.width < minimumWidthRequired) {
                                    rect.width = this.clientActiveArea.right - textWrappingBounds.right - rightIndent;
                                    if (rect.width < minimumWidthRequired) {
                                        //Skip to wrap the immediate paragraph of floating table based on corresponding floating table. 
                                        if (isWord2013 || !((floatingItem instanceof TableWidget) && previousItem === floatingItem)) {
                                            this.updateBoundsBasedOnTextWrap(textWrappingBounds.bottom);
                                            rect = this.clientActiveArea;
                                        }
                                        if ((!isEmptyPara && (paragraph.childWidgets[0] as LineWidget).isFirstLine() || isEmptyPara) && isWord2013 ? true : !isInsideHeaderFooter) {
                                            paragraph.y = this.clientActiveArea.y;
                                        }
                                    }
                                    else {
                                        rect.x = textWrappingBounds.right;
                                    }
                                }
                            }
                        }
                        else if ((bodyWidget.floatingElements.length > 0 && ((rect.y >= (textWrappingBounds.y) && rect.y < (textWrappingBounds.bottom))
                            || ((rect.y + paragraphHeight >= textWrappingBounds.y) && (rect.y + paragraphHeight < (textWrappingBounds.bottom))))
                            && textWrappingStyle === 'TopAndBottom')) {
                            //Skip to wrap the immediate paragraph of floating table based on corresponding floating table. 
                            if (isWord2013 || !((floatingItem instanceof TableWidget) && previousItem === floatingItem)) {
                                const width: number = this.documentHelper.textHelper.getParagraphMarkWidth(paragraph.characterFormat);
                                if (this.documentHelper.compatibilityMode === 'Word2007' && isEmptyPara && !paragraph.bidi &&
                                    !isNullOrUndefined(paragraph.paragraphFormat) && paragraph.paragraphFormat.textAlignment !== 'Left'
                                    && paragraph.paragraphFormat.textAlignment !== 'Center' && this.clientActiveArea.x + width < textWrappingBounds.x) {
                                    continue;
                                }
                                this.updateBoundsBasedOnTextWrap(textWrappingBounds.bottom);
                                // Sets true to update bottom position of first inline item in page
                                // when this item's bottom position already updated based on previous floating item.
                                if (!isWord2013 && (!isEmptyPara && (paragraph.childWidgets[0] as LineWidget).isFirstLine() || isEmptyPara)) {
                                    isFirstItemBottomPositionUpdated = true;
                                }
                            }
                            if ((!isEmptyPara && (paragraph.childWidgets[0] as LineWidget).isFirstLine() || isEmptyPara) && isWord2013 ? true : !isInsideHeaderFooter) {
                                paragraph.y = this.clientActiveArea.y;
                            }
                        }
                    }
                    // //Reset the floating item bounds to original position
                    // ResetXPositionForRTLLayouting(i, ref textWrappingBounds, floatingItemXPosition);
                }
                //Update the wrapping difference value.
                // if (isFirstItem && yValue < rect.Y) {
                //     (m_lcOperator as Layouter).WrappingDifference = (float)(rect.Y - (m_lcOperator as Layouter).PageTopMargin);
                // }
            }
        }
    }
    /**
     * @private
     */
    public updateParagraphXPositionBasedOnTextWrap(block: BlockWidget): void {
        // #region textwrap
        let yValue: number = 0;
        let isFirstItem: boolean = false;
        let isWord2013: boolean = this.documentHelper.compatibilityMode === 'Word2013';
        let bodyWidget: BlockContainer = block.containerWidget as BlockContainer;
        let clientLayoutArea: Rect = this.clientActiveArea;
        // if (!(m_lcOperator as Layouter).IsLayoutingHeaderFooter &&
        //     (m_lcOperator as Layouter).WrappingDifference === Number.MIN_VALUE &&
        //     Math.round(yPosition, 2) === Math.round((m_lcOperator as Layouter).PageTopMargin, 2)) {
        //     yValue = yPosition;
        //     isFirstItem = true;
        // }
        if ((this instanceof PageLayoutHelper) && !isNullOrUndefined(bodyWidget) && block instanceof ParagraphWidget && !isNullOrUndefined(bodyWidget.page) && !isNullOrUndefined(bodyWidget.page.headerWidget)) {
            let floatingItems: (ShapeBase | TableWidget)[] = bodyWidget.page.headerWidget.floatingElements;
            if (floatingItems.length > 0 &&
                (!block.isInHeaderFooter || block.isInsideTable ||
                    isWord2013) &&
                !(block.containerWidget instanceof FootNoteWidget) && !(block.bodyWidget instanceof TextFrame)) {

                // const clientLayoutArea: RectangleF = (m_lcOperator as Layouter).ClientLayoutArea;
                // clientLayoutArea.X = xPosition;
                // clientLayoutArea.Y = yPosition;
                //let cellPadings: number = 0;
                let paragraph: ParagraphWidget = block as ParagraphWidget;
                //if (paragraph.isInsideTable) {
                    //const cellLayoutInfo: CellLayoutInfo = ((paragraph.GetOwnerEntity() as WTableCell) as IWidget).LayoutInfo as CellLayoutInfo;
                    //cellPadings = cellLayoutInfo.Paddings.Left + cellLayoutInfo.Paddings.Right;
                // }

                // let defMinWidth: number = minimumWidthRequired - cellPadings;
                // const size: SizeF = (paragraph as IWidget).LayoutInfo.Size;

                for (let i: number = 0; i < floatingItems.length; i++) {
                    let floatingItem: ShapeBase | TableWidget = floatingItems[i];
                    // if (paragraph.IsInCell && floatingItems[i].allowOverlap &&
                    //     (paragraph.associatedCell.ownerRow.ownerTable.tableFormat.positioning.allowOverlap) {
                        if (paragraph.isInsideTable) {
                            if (floatingItem instanceof TableWidget && !floatingItem.isInsideTable) {
                                continue;
                            }
                        }
                    // }

                    let textWrappingBounds: Rect = ((this as LayoutHelper)).getTextWrappingBound(floatingItem);
                    let textWrappingStyle: TextWrappingStyle = floatingItem instanceof TableWidget ? 'Square' : floatingItem.textWrappingStyle;
                    let textWrappingType: string = floatingItem instanceof TableWidget ? 'Both' : floatingItem.textWrappingType;
                    //let ownerBody: BodyWidget = undefined;
                    //As per Microsoft Word behavior, when floating item and paragraph in cell means,
                    //then, wrap the bounds for the items in same cell only.                 
                    //Skip, if it is in different cell.
                    // let ownerBody: BodyWidget = undefined
                    // if (!this.isInSameTextBody(paragraph, floatingItem, ownerBody) &&
                    //     paragraph.isInsideTable && bodyWidget instanceof TableCellWidget) {
                    //     continue;
                    // }

                    // if (this.IsInFrame((m_lcOperator as Layouter).FloatingItems[i].FloatingEntity as WParagraph) &&
                    //     this.IsOwnerCellInFrame(paragraph)) {
                    //     continue;
                    // }

                    // if (paragraph.ParagraphFormat.Bidi &&
                    //     (this.IsInSameTextBody(paragraph, (m_lcOperator as Layouter).FloatingItems[i], ownerBody) &&
                    //         paragraph.IsInCell && ownerBody instanceof WTableCell)) {
                    //     this.ModifyXPositionForRTLLayouting(i, textWrappingBounds, (m_layoutArea as any).ClientArea);
                    // } else if (paragraph.ParagraphFormat.Bidi) {
                    //     this.ModifyXPositionForRTLLayouting(i, textWrappingBounds, (m_lcOperator as Layouter).ClientLayoutArea);
                    // }

                    let minimumWidthRequired: number = 24;

                    // if (textWrappingStyle === TextWrappingStyle.Tight || textWrappingStyle === TextWrappingStyle.Through) {
                    //     minimumWidthRequired = paragraph.Document.Settings.CompatibilityMode === CompatibilityMode.Word2013 ?
                    //         DEF_MIN_WIDTH_2013_TIGHTANDTHROW : DEF_MIN_WIDTH_TIGHTANDTHROW;
                    // }

                    // minimumWidthRequired -= cellPadings;
                    // defMinWidth = minimumWidthRequired;

                    // if (textWrappingStyle === TextWrappingStyle.Tight || textWrappingStyle === TextWrappingStyle.Through &&
                    //     (m_lcOperator as Layouter).FloatingItems[i].IsDoesNotDenotesRectangle) {
                    //     const temp: RectangleF = this.AdjustTightAndThroughBounds(
                    //         (m_lcOperator as Layouter).FloatingItems[i], clientLayoutArea, size.Height);

                    //     if (temp.X !== 0) {
                    //         textWrappingBounds = temp;
                    //         defMinWidth = size.Width;
                    //     }
                    // }

                    if (!paragraph.isInsideTable &&
                        (!(clientLayoutArea.x > textWrappingBounds.right + minimumWidthRequired ||
                            clientLayoutArea.right < textWrappingBounds.x - minimumWidthRequired))) {

                        if (floatingItems.length > 0 &&
                            (clientLayoutArea.y + paragraph.height > textWrappingBounds.y && clientLayoutArea.y < textWrappingBounds.bottom) &&
                            textWrappingStyle !== "Inline" &&
                            textWrappingStyle !== "TopAndBottom" &&
                            textWrappingStyle !== "InFrontOfText" &&
                            textWrappingStyle !== "Behind") {

                            const rightIndent: number = LayoutHelperMethods.convertPointToPixel(paragraph.paragraphFormat.rightIndent);
                            if (paragraph.paragraphFormat.textAlignment != "Left" && (clientLayoutArea.x < textWrappingBounds.x && clientLayoutArea.x + paragraph.width > textWrappingBounds.x)) {
                                paragraph.x = clientLayoutArea.x;
                            } else if (clientLayoutArea.x >= textWrappingBounds.x && clientLayoutArea.x < textWrappingBounds.right && !paragraph.paragraphFormat.bidi) {
                                clientLayoutArea.width = clientLayoutArea.width - (textWrappingBounds.right - clientLayoutArea.x) - rightIndent;

                                if (clientLayoutArea.width < minimumWidthRequired) {
                                    clientLayoutArea.width = this.clientActiveArea.right - textWrappingBounds.right - rightIndent;

                                    if (clientLayoutArea.width < minimumWidthRequired) {
                                        const remainingHeightOfFloatingItem: number = textWrappingBounds.bottom > clientLayoutArea.y ? textWrappingBounds.bottom - clientLayoutArea.y : 0;
                                        const updatedHeight: number = clientLayoutArea.height - remainingHeightOfFloatingItem;
                                        paragraph.x = clientLayoutArea.x;
                                        clientLayoutArea.width = this.clientArea.width;
                                        clientLayoutArea.height = updatedHeight < 0 ? 0 : updatedHeight;
                                        clientLayoutArea.y = textWrappingBounds.bottom;
                                    } else {
                                        clientLayoutArea.x = textWrappingBounds.right;
                                    }
                                } else if (this.documentHelper.compatibilityMode === "Word2007" ||
                                    clientLayoutArea.y <= textWrappingBounds.bottom) {

                                    // if (this.IsNeedToUpdateParagraphYPosition(clientLayoutArea.Y, textWrappingStyle,
                                    //     paragraph, clientLayoutArea.Y + size.Height + paragraph.ParagraphFormat.AfterSpacing, textWrappingBounds.Bottom)) {
                                    //     paragraph.x = clientLayoutArea.x;
                                    //     clientLayoutArea.width = clientLayoutArea.width;
                                    //     clientLayoutArea.y = textWrappingBounds.bottom;
                                    //     clientLayoutArea.height = clientLayoutArea.height -
                                    //         (textWrappingBounds.bottom - clientLayoutArea.y);
                                    //     this.updateBoundsBasedOnTextWrap(textWrappingBounds.bottom);
                                    // } else {
                                        //const paraInfo: ParagraphLayoutInfo = paragraph.m_layoutInfo as ParagraphLayoutInfo;
                                        const leftIndent: number = LayoutHelperMethods.convertPointToPixel(paragraph.paragraphFormat.leftIndent);
                                        const firstLineIndent: number = LayoutHelperMethods.convertPointToPixel(paragraph.paragraphFormat.firstLineIndent);

                                        if (leftIndent + firstLineIndent + clientLayoutArea.x < textWrappingBounds.right) {
                                            // paragraph.x = textWrappingBounds.right;
                                            clientLayoutArea.x = textWrappingBounds.right;

                                            if (isWord2013) {
                                                //this.documentHelper.layout.IsXpositionUpated = true;
                                            }
                                        }
                                    // }
                                }
                            } 
                            else if ((textWrappingBounds.x - minimumWidthRequired > clientLayoutArea.x && clientLayoutArea.right > textWrappingBounds.x) ||
                                (clientLayoutArea.x > textWrappingBounds.x && clientLayoutArea.x > textWrappingBounds.right)) {
                                paragraph.x = clientLayoutArea.x;
                            } 
                            // else if (clientLayoutArea.x > textWrappingBounds.x - minimumWidthRequired && clientLayoutArea.x < textWrappingBounds.right) {
                            //     const width: number = clientLayoutArea.width + (clientLayoutArea.x - textWrappingBounds.right);

                            //     if (width < minimumWidthRequired) {
                            //         clientLayoutArea.y = textWrappingBounds.bottom;
                            //     } else {
                            //         paragraph.x = textWrappingBounds.right;
                            //     }
                            // } 
                            // else if (this.IsNeedToUpdateParagraphYPosition(clientLayoutArea.Y, textWrappingStyle,
                            //     paragraph, clientLayoutArea.Y + size.Height + paragraph.ParagraphFormat.AfterSpacing, textWrappingBounds.Bottom)) {
                            //     (paragraph.m_layoutInfo as ParagraphLayoutInfo).XPosition = clientLayoutArea.X;
                            //     clientLayoutArea.Width = (m_lcOperator as Layouter).ClientLayoutArea.Width;
                            //     clientLayoutArea.Y = textWrappingBounds.Bottom;
                            //     clientLayoutArea.Height = (m_lcOperator as Layouter).ClientLayoutArea.Height -
                            //         (textWrappingBounds.Bottom - (m_lcOperator as Layouter).ClientLayoutArea.Y);
                            //     (m_layoutArea as any).UpdateBoundsBasedOnTextWrap(textWrappingBounds.Bottom);
                            // }
                        }
                    }

                    //this.ResetXPositionForRTLLayouting(i, textWrappingBounds, floatingItemXPosition);
                }
            }

            // if (m_widget instanceof WParagraph) {
            //     const sortYPosition: FloatingItem[] = (m_lcOperator as Layouter).FloatingItems.slice(0);
            //     FloatingItem.SortFloatingItems(sortYPosition, SortPosition.Y);
            //     this.UpdateXYPositionBasedOnAdjacentFloatingItems(sortYPosition, clientLayoutArea, size,
            //         m_widget as WParagraph, false);
            // }

            // if (isFirstItem && yValue < yPosition) {
            //     (m_lcOperator as Layouter).WrappingDifference = yPosition - (m_lcOperator as Layouter).PageTopMargin;
            // }
        }
    }
    /**
     * @private
     */
    public updateTableXPositionBasedOnTextWrap(block: TableWidget): void {
        // Get the first row width
        let firstRowWidth: number = LayoutHelperMethods.convertPointToPixel((block.childWidgets[0] as TableRowWidget).getFirstRowWidth());
        let bodyWidget: BlockContainer = block.bodyWidget as BlockContainer;
        if ((this instanceof PageLayoutHelper) && !isNullOrUndefined(bodyWidget) && !isNullOrUndefined(bodyWidget.page) && !isNullOrUndefined(bodyWidget.page.headerWidget)) {
            let floatingItems: (ShapeBase | TableWidget)[] = bodyWidget.page.headerWidget.floatingElements;
            // textwrap
            // Update Layout area based on text wrap and ignore the yposition update while 
            // wrapping bounds already added to the collection
            if (floatingItems.length > 0 && (!block.isInHeaderFooter || !block.isInsideTable || this.documentHelper.compatibilityMode === 'Word2013')
            && !(block.containerWidget instanceof TextFrame)) {
                let rect: Rect = this.clientActiveArea;
                //let wrapItemIndex: number = -1;
                // sort the list items based on y position,
                // Call Sort on the list. This will use the  
                // default comparer, which is the Compare method  
                // implemented on FloatingItem.
                //FloatingItem.sortFloatingItems(this.m_lcOperator.floatingItems, SortPosition.Y);
                for (let i = 0; i < floatingItems.length; i++) {
                    let floatingItem: ShapeBase | TableWidget = floatingItems[i];
                    let textWrappingBounds: Rect = ((this as LayoutHelper)).getTextWrappingBound(floatingItem);
                    let textWrappingStyle: TextWrappingStyle = floatingItem instanceof TableWidget ? 'Square' : floatingItem.textWrappingStyle;
                    let allowOverlap: boolean = floatingItem instanceof TableWidget ? floatingItem.positioning.allowOverlap : floatingItem.allowOverlap;
                    // if (this.isAdjustTightAndThroughBounds(textWrappingStyle, i)) {
                    //     let temp: RectangleF = this.adjustTightAndThroughBounds(this.m_lcOperator.floatingItems[i], rect, size.height);
                    //     textWrappingBounds = temp;
                    // }
                    // let ownerBody: WTextBody = null;
                    // // As per Microsoft Word behavior, when floating item and table in cell means,
                    // // then, wrap the bounds for the items in same cell only.                 
                    // // Skip, if it is in different cell.
                    // if (!this.isInSameTextBody(this.m_table, this.m_lcOperator.floatingItems[i], ownerBody)
                    //     && this.m_table.isInCell && ownerBody instanceof WTableCell)
                    //     continue;

                    // // Skip if the current table is in different frame
                    // if (this.isInFrame(this.m_lcOperator.floatingItems[i].floatingEntity as WParagraph) && this.m_table.isFrame)
                    //     continue;
                    // // Adjusts the text wrapping bounds based on distance from text values when floating table intersects with another floating item.
                    // textWrappingBounds = this.adjustTextWrappingBounds(this.m_lcOperator.floatingItems[i], clientLayoutArea, size,
                    //     wrapItemIndex, i, rect, textWrappingBounds, textWrappingStyle, allowOverlap);
                    let minimumWidthRequired: number = 24;
                    let paragarph: ParagraphWidget = this.documentHelper.getFirstParagraphInFirstCell(block);
                    let height: number = this.documentHelper.textHelper.getParagraphMarkSize(paragarph.characterFormat).Height;
                    let rowHeight: number = block.childWidgets[0] instanceof TableRowWidget ? (block.childWidgets[0] as TableRowWidget).height : 0;
                    if (rowHeight > height) {
                        height = rowHeight;
                    }
                    let width: number = LayoutHelperMethods.convertPointToPixel(block.getTableClientWidth(block.getContainerWidth()));
                    if (!(this.clientArea.x > textWrappingBounds.right + minimumWidthRequired || this.clientArea.right < textWrappingBounds.x - minimumWidthRequired)) {
                        if (this.isFloatingItemIntersect(block, rect, textWrappingBounds, textWrappingStyle, allowOverlap, height, width)) {
                            if (rect.x >= textWrappingBounds.x && rect.x < textWrappingBounds.right) {
                                rect.width = rect.width - (textWrappingBounds.right - rect.x);
                                //checks minimum width
                                if (rect.width < minimumWidthRequired || (rect.width < firstRowWidth && firstRowWidth > 0)) {
                                    rect.width = this.clientActiveArea.right - textWrappingBounds.right;
                                    //Check if the client active area width is lesser than table width to update the y position
                                    if (rect.width < minimumWidthRequired || ((rect.width < firstRowWidth && firstRowWidth > 0) &&
                                        this.clientArea.right <= firstRowWidth + textWrappingBounds.right)) {
                                        //When the table y position is lesser than the text wrapping bottom position then 
                                        //difference of these two should be subtracted from the table client height instead of the floating item height.
                                        let remainingHeightOfFloatingItem = (textWrappingBounds.bottom > rect.y) ? textWrappingBounds.bottom - rect.y : 0;
                                        rect.y = textWrappingBounds.bottom;
                                        rect.width = this.clientArea.width;
                                        rect.height = rect.height - remainingHeightOfFloatingItem;
                                        this.updateClientAreaForTextWrap(rect);
                                    } else {
                                        rect.x = textWrappingBounds.right;
                                        // if (textWrappingStyle == TextWrappingStyle.Through
                                        //     && this.m_lcOperator.floatingItems[i].isDoesNotDenotesRectangle) {
                                        //     textWrappingBounds = this.adjustTightAndThroughBounds(this.m_lcOperator.floatingItems[i], rect, size.height);
                                        //     if (textWrappingBounds.x != 0)
                                        //         rect.width = textWrappingBounds.x - rect.x;
                                        // }
                                        this.updateClientAreaForTextWrap(rect);
                                    }
                                } else {
                                    rect.x = textWrappingBounds.right;
                                    // if (textWrappingStyle == TextWrappingStyle.Through
                                    //     && this.m_lcOperator.floatingItems[i].isDoesNotDenotesRectangle) {
                                    //     textWrappingBounds = this.adjustTightAndThroughBounds(this.m_lcOperator.floatingItems[i], rect, size.height);
                                    //     if (textWrappingBounds.x != 0)
                                    //         rect.width = textWrappingBounds.x - rect.x;
                                    // }
                                    this.updateClientAreaForTextWrap(rect);
                                }
                            }
                            // else if ((rect.right - textWrappingBounds.right) > 0
                            //     && (rect.right - textWrappingBounds.right) < rect.width
                            //     && (rect.y >= textWrappingBounds.y
                            //         || (rect.y + size.height) >= textWrappingBounds.y)) {
                            //     //If the table is intersect with  another floating item from the top ,then we need to consider distance from text with respect to relative margin position.
                            //     if (rect.x < textWrappingBounds.x && rect.right > textWrappingBounds.x) {
                            //         if (this.m_table.tableFormat.positioning.horizPositionAbs == HorizontalPosition.Left)
                            //             rect.x += this.m_table.tableFormat.positioning.distanceFromLeft;
                            //         else if (this.m_table.tableFormat.positioning.horizPositionAbs == HorizontalPosition.Right)
                            //             rect.x -= this.m_table.tableFormat.positioning.distanceFromRight;
                            //     }
                            //     //When the table y position is lesser than the text wrapping bottom position then 
                            //     //difference of these two should be subtracted from the table client height instead of the floating item height.
                            //     let remainingHeightOfFloatingItem = (textWrappingBounds.bottom > rect.y) ? textWrappingBounds.bottom - rect.y : 0;
                            //     rect.y = textWrappingBounds.bottom;
                            //     rect.height = rect.height - remainingHeightOfFloatingItem;
                            //     this.createLayoutArea(rect);
                            // }
                            // else if (textWrappingBounds.x > rect.x && rect.right > textWrappingBounds.x) {
                            //     rect.width = textWrappingBounds.x - rect.x;
                            //     //checks minimum width
                            //     if (rect.width < DEF_MIN_WIDTH || (rect.width < firstRowWidth && firstRowWidth > 0)) {
                            //         rect.width = this.m_layoutArea.clientActiveArea.right - textWrappingBounds.right;
                            //         if (rect.width < DEF_MIN_WIDTH || (rect.width < firstRowWidth && firstRowWidth > 0)) {
                            //             //Check if the client active area width is greater than table width to update the x position
                            //             if (this.m_layoutArea.clientArea.right < this.m_lcOperator.clientLayoutArea.right
                            //                 && textWrappingBounds.right < this.m_lcOperator.clientLayoutArea.right
                            //                 && this.m_lcOperator.clientLayoutArea.right - textWrappingBounds.right > DEF_MIN_WIDTH
                            //                 && Math.round(this.m_layoutArea.clientActiveArea.width, 2) > Math.round(firstRowWidth, 2)) {
                            //                 rect.width = this.m_lcOperator.clientLayoutArea.right - textWrappingBounds.right;
                            //                 rect.x = textWrappingBounds.right;
                            //                 if (textWrappingStyle == TextWrappingStyle.Through
                            //                     && this.m_lcOperator.floatingItems[i].isDoesNotDenotesRectangle) {
                            //                     textWrappingBounds = this.adjustTightAndThroughBounds(this.m_lcOperator.floatingItems[i], rect, size.height);
                            //                     if (textWrappingBounds.x != 0)
                            //                         rect.width = textWrappingBounds.x - rect.x;
                            //                 }
                            //             }
                            //             else {
                            //                 //When the table y position is lesser than the text wrapping bottom position then 
                            //                 //difference of these two should be subtracted from the table client height instead of the floating item height.
                            //                 let remainingHeightOfFloatingItem = (textWrappingBounds.bottom > rect.y) ? textWrappingBounds.bottom - rect.y : 0;
                            //                 rect.y = textWrappingBounds.bottom;
                            //                 rect.height = rect.height - remainingHeightOfFloatingItem;
                            //             }
                            //             this.createLayoutArea(rect);
                            //         }
                            //     }
                            //     else
                            //         this.createLayoutArea(rect);
                            // }
                            // else if (rect.x > textWrappingBounds.x && rect.x > textWrappingBounds.right) {
                            //     rect.width = this.m_layoutArea.clientArea.width;
                            //     this.createLayoutArea(rect);
                            // }
                            // else if (rect.x > textWrappingBounds.x && rect.x < textWrappingBounds.right) {
                            //     rect.width = rect.width - (textWrappingBounds.right - rect.x);
                            //     rect.x = textWrappingBounds.right;
                            //     if (textWrappingStyle == TextWrappingStyle.Through
                            //         && this.m_lcOperator.floatingItems[i].isDoesNotDenotesRectangle) {
                            //         textWrappingBounds = this.adjustTightAndThroughBounds(this.m_lcOperator.floatingItems[i], rect, size.height);
                            //         if (textWrappingBounds.x != 0)
                            //             rect.width = textWrappingBounds.x - rect.x;
                            //     }
                            //     this.createLayoutArea(rect);
                            // }
                        }
                    }
                }
            }
        }
    }

    private isFloatingItemIntersect(table: TableWidget, rect: Rect, textWrappingBounds: Rect, textWrappingStyle: TextWrappingStyle, allowOverlap: boolean, height: number, width: number): boolean {
        return ((Math.round(rect.y + height) >= Math.round(textWrappingBounds.y)
            && Math.round(rect.y) < Math.round(textWrappingBounds.bottom))
            //Checks whether the bottom of the table intersects with floating item.
            || Math.round(rect.y + height) <= Math.round(textWrappingBounds.bottom)
            && Math.round(rect.y + height) >= Math.round(textWrappingBounds.y))
            && textWrappingStyle !== "Inline"
            && textWrappingStyle !== "TopAndBottom"
            && textWrappingStyle !== "InFrontOfText"
            && textWrappingStyle !== "Behind"
            && !(allowOverlap && (table.tableFormat !== null && table.wrapTextAround && table.positioning.allowOverlap));
    }
    private getIntersectingItemBounds(floatingElements: (ShapeBase | TableWidget)[], intersectedfloatingItem: ShapeBase | TableWidget, yPosition: number): Rect {
        let floatingItem: ShapeBase | TableWidget = this.getMinBottomFloatingItem(floatingElements, this.getIntersectingFloatingItems(floatingElements, intersectedfloatingItem, yPosition));

        if (!isNullOrUndefined(floatingItem)) {
            let floatingItemBound: Rect = this.getTextWrappingBound(floatingItem);
            return floatingItemBound;
        }
        return undefined;
    }
    private getMinBottomFloatingItem(floatingElements: (ShapeBase | TableWidget)[], fItems: (ShapeBase | TableWidget)[]): ShapeBase | TableWidget {
        let minBottomItemIndex: number = -1;
        let minBottom: number = Number.MAX_VALUE;
        let skippedCount: number = 0;
        // Sort based on X position
        floatingElements.sort(function (a, b) { return a.x - b.x; });
        for (let i: number = 0; i < fItems.length; i++) {
            let floatingItem: ShapeBase | TableWidget = floatingElements[i];
            let item: Rect = this.getTextWrappingBound(floatingItem);
            if (minBottom > item.bottom) {
                // Need to ignore if floating items preserved in same frame.
                if (floatingItem && fItems.indexOf(floatingItem) + 1 < fItems.length) {
                    skippedCount++;
                }
                else {
                    minBottom = item.bottom;
                    minBottomItemIndex = fItems.indexOf(floatingItem);
                }
            }
        }
        //If floating item which has minimum bottom is first item (no items preserved left side of this item).
        //Then return current item Other cases need to handle.
        return minBottomItemIndex - skippedCount == 0 ? fItems[minBottomItemIndex] : null;
    }
    private getIntersectingFloatingItems(floatingElements: (ShapeBase | TableWidget)[], intersectedfloatingItem: ShapeBase | TableWidget, yPosition: number): (ShapeBase | TableWidget)[] {
        let fItems: (ShapeBase | TableWidget)[] = [];
        //Get all the items which preserved left side of the current floating item.
        for (let i: number = 0; i < floatingElements.length; i++) {
            {
                let floatingItem: ShapeBase | TableWidget = floatingElements[i];
                let itemTextWrapBound: Rect = this.getTextWrappingBound(floatingItem);
                let intersectItemTextWrapBound: Rect = this.getTextWrappingBound(intersectedfloatingItem);
                if (yPosition <= itemTextWrapBound.bottom
                    && intersectItemTextWrapBound.bottom >= itemTextWrapBound.bottom
                    && itemTextWrapBound.right > this.clientActiveArea.x
                    && itemTextWrapBound.x < intersectItemTextWrapBound.x)
                    fItems.push(floatingItem);
            }
        }
        return fItems;
    }
    private getTextWrappingBound(floatingItem: ShapeBase | TableWidget): Rect {
        let distanceLeft: number = 0;
        let distanceTop: number = 0;
        let distanceRight: number = 0;
        let distanceBottom: number = 0;
        let width: number = 0;
        if (floatingItem instanceof ShapeBase) {
            distanceLeft = floatingItem.distanceLeft;
            distanceTop = floatingItem.distanceTop;
            distanceRight = floatingItem.distanceRight;
            distanceBottom = floatingItem.distanceBottom;
            width = floatingItem.width;
        } else {
            width = floatingItem.getTableCellWidth();
            distanceLeft = floatingItem.positioning.distanceLeft;
            distanceTop = floatingItem.positioning.distanceTop;
            distanceRight = floatingItem.positioning.distanceRight;
            distanceBottom = floatingItem.positioning.distanceBottom;
        }
        let textWrappingBounds: Rect = new Rect(floatingItem.x - distanceLeft, floatingItem.y - distanceTop,
            width + distanceLeft + distanceRight,
            floatingItem.height + distanceTop + distanceBottom);
        return textWrappingBounds;
    }

    private tableAlignmentForBidi(block: TableWidget, bidi: boolean): TableAlignment {
        let tableAlignment: TableAlignment = block.tableFormat.tableAlignment;
        if (bidi) {
            if (tableAlignment === 'Left') {
                tableAlignment = 'Right';
            } else if (tableAlignment === 'Right') {
                tableAlignment = 'Left';
            }
        }
        return tableAlignment;
    }
    public cutFromLeft(x: number): void {
        if (x < this.clientActiveArea.x) {
            x = this.clientActiveArea.x;
        }
        if (x > this.clientActiveArea.right && this.textWrap) {
            x = this.clientActiveArea.right;
        }
        this.clientActiveArea.width = this.clientActiveArea.right > x ? this.clientActiveArea.right - x : 0;
        this.clientActiveArea.x = x;
    }
    public cutFromTop(y: number): void {
        if (y < this.clientActiveArea.y) {
            y = this.clientActiveArea.y;
        }
        if (y > this.clientActiveArea.bottom) {
            y = this.clientActiveArea.bottom;
        }
        this.clientActiveArea.height = this.clientActiveArea.bottom - y;
        this.clientActiveArea.x = this.clientArea.x;
        this.clientActiveArea.width = this.clientArea.width;
        this.clientActiveArea.y = y;
    }
    public updateClientWidth(width: number): void {
        this.clientActiveArea.x -= width;
        if (this.clientActiveArea.width + width > 0) {
            this.clientActiveArea.width += width;
        } else {
            this.clientActiveArea.width = 0;
        }
    }

    /**
     * @private
     */
    abstract get pageGap(): number;
    /**
     * @private
     */
    public abstract createNewPage(section: BodyWidget, index?: number): Page;

    public destroy(): void {
        this.clientArea = undefined;
        this.clientActiveArea = undefined;
    }
    /**
     * Disposes the internal objects which are maintained.
     * @private
     */
    public componentDestroy(): void {
        this.clientArea = undefined;
        this.clientActiveArea = undefined;
    }
}
/** 
 * @private
 */
export class PageLayoutHelper extends LayoutHelper {
    
    private pageLeft: number = 30;
    private owner:DocxRenderer;
    /**
     * @private
     */
    get pageGap(): number {
        return 20;
    }
    /**
     * Initialize the constructor of PageLayoutHelper
     */
    constructor(owner: DocxRenderer) {
        super(owner);
        this.owner = owner;
    }
    public createNewPage(section: BodyWidget, index?: number): Page {
        let pagelayout: PageLayoutHelper = this;
        let yPos: number = this.pageGap;
        if (this.documentHelper.pages.length > 0) {
            yPos = this.documentHelper.pages[this.documentHelper.pages.length - 1].boundingRectangle.bottom + this.pageGap;
        }
        let page: Page = new Page(this.documentHelper);
        this.updatePageBoundingRectangle(section, page, yPos);
        if (isNullOrUndefined(index)) {
            this.documentHelper.pages.push(page);
        } else {
            this.documentHelper.pages.splice(index, 0, page);
        }
        page.bodyWidgets.push(section);
        page.bodyWidgets[page.bodyWidgets.length - 1].page = page;
        this.updateClientArea(section, page);
        this.documentHelper.layout.layoutHeaderFooter(section, pagelayout, page);
        this.updateClientArea(section, page);
        this.documentHelper.layout.footnoteHeight = 0;
        return page;
    }
    public updatePageBoundingRectangle(section: BodyWidget, page: Page, yPosition: number): void {
        //page.viewer = this;
        let pageWidth: number = !isNullOrUndefined(section.sectionFormat) ? LayoutHelperMethods.convertPointToPixel(section.sectionFormat.pageWidth) : 816;
        let pageHeight: number = !isNullOrUndefined(section.sectionFormat) ? LayoutHelperMethods.convertPointToPixel(section.sectionFormat.pageHeight) : 1056;
        let xPos: number = (this.documentHelper.visibleBounds.width - pageWidth * this.documentHelper.zoomFactor) / 2;
        if (xPos < this.pageLeft) {
            xPos = this.pageLeft;
        }
        page.boundingRectangle = new Rect(xPos, yPosition, pageWidth, pageHeight);
    }
    public getCurrentPageHeaderFooter(section: BodyWidget, isHeader: boolean): HeaderFooterWidget {
        return this.getCurrentHeaderFooter(this.getHeaderFooterType(section, isHeader), section.index);
    }
    /**
     * A page that follows the page where the section already started (continuous section) is not its first page.
     */
    private isFirstPageOfSection(page: Page, isHeader: boolean): boolean {
        const previous: Page = page.previousPage;
        const sectionIndex: number = page.bodyWidgets[0].sectionIndex;
        if (previous.bodyWidgets[previous.bodyWidgets.length - 1].sectionIndex !== sectionIndex) {
            return true;
        }
        if (!isHeader) {
            // Only the header of such a section is switched; the footer keeps the regular footer of the continuing page.
            return false;
        }
        const headersFooters: HeaderFooters = this.documentHelper.headersFooters[sectionIndex];
        const hasOwnFirstPage: boolean = !isNullOrUndefined(headersFooters)
            && (!isNullOrUndefined(headersFooters[this.getHeaderFooter('FirstPageHeader')])
                || !isNullOrUndefined(headersFooters[this.getHeaderFooter('FirstPageFooter')]));
        return hasOwnFirstPage && !isNullOrUndefined(previous.headerWidget)
            && previous.headerWidget.headerFooterType === 'FirstPageHeader'
            && previous.bodyWidgets[0].sectionIndex !== sectionIndex;
    }
    public getHeaderFooterType(section: BodyWidget, isHeader: boolean): HeaderFooterType {
        let type: HeaderFooterType;
        type = isHeader ? 'OddHeader' : 'OddFooter';
        let page: Page = section.page;
        if (section.sectionFormat.differentFirstPage && (isNullOrUndefined(page.previousPage) || (!isNullOrUndefined(page.previousPage) && page.sectionIndex !== page.previousPage.sectionIndex && this.isFirstPageOfSection(page, isHeader)))) {
            type = isHeader ? 'FirstPageHeader' : 'FirstPageFooter';
        } else if (section.sectionFormat.differentOddAndEvenPages && (page.index + 1) % 2 === 0) {
            type = isHeader ? 'EvenHeader' : 'EvenFooter';
        }
        return type;
    }
    public getCurrentHeaderFooter(type: HeaderFooterType, sectionIndex: number): HeaderFooterWidget {
        if (this.documentHelper.headersFooters[sectionIndex]) {
            let index: number = this.getHeaderFooter(type);
            let headerFooter: HeaderFooterWidget = this.documentHelper.headersFooters[sectionIndex][index];
            if (!headerFooter) {
                let currentSecIndex: number = sectionIndex > 0 ? sectionIndex - 1 : sectionIndex;
                while (!headerFooter && currentSecIndex !== -1) {
                    headerFooter = this.documentHelper.headersFooters[currentSecIndex][index];
                    currentSecIndex--;
                }
                if (!headerFooter) {
                    headerFooter = this.createHeaderFooterWidget(type);
                    headerFooter.isEmpty = true;
                }
                if (sectionIndex == 0) {
                    this.documentHelper.headersFooters[sectionIndex][index] = headerFooter;
                }
            }
            return headerFooter;
        } else if (sectionIndex > 0) {
            return this.getCurrentHeaderFooter(type, sectionIndex - 1);
        }
        return undefined;
    }
    private createHeaderFooterWidget(type: HeaderFooterType): HeaderFooterWidget {
        const headerFooter: HeaderFooterWidget = new HeaderFooterWidget(type);
        const paragraph: ParagraphWidget = new ParagraphWidget();
        paragraph.childWidgets.push(new LineWidget(paragraph));
        let style;
        if(type.indexOf('Header') !== -1) {
            style = this.documentHelper.styles.findByName('Header') as WStyle;
        }
        else {
            style = this.documentHelper.styles.findByName('Footer') as WStyle;
        }
        paragraph.paragraphFormat.baseStyle = style;
        paragraph.paragraphFormat.listFormat.baseStyle = style;
        headerFooter.childWidgets.push(paragraph);
        paragraph.containerWidget = headerFooter;
        return headerFooter;
    }
    public getHeaderFooter(type: HeaderFooterType): number {
        switch (type) {
            case 'OddHeader':
                return 0;
            case 'OddFooter':
                return 1;
            case 'EvenHeader':
                return 2;
            case 'EvenFooter':
                return 3;
            case 'FirstPageHeader':
                return 4;
            case 'FirstPageFooter':
                return 5;
        }
    }
    public updateHFClientArea(sectionFormat: WSectionFormat, isHeader: boolean): void {
        let width: number = LayoutHelperMethods.convertPointToPixel(sectionFormat.pageWidth - sectionFormat.leftMargin - sectionFormat.rightMargin);
        if (width < 0) {
            width = 0;
        }
        if (isHeader) {
            this.clientArea = new Rect(LayoutHelperMethods.convertPointToPixel(sectionFormat.leftMargin), LayoutHelperMethods.convertPointToPixel(sectionFormat.headerDistance), width, Number.POSITIVE_INFINITY);
        } else {
            this.clientArea = new Rect(LayoutHelperMethods.convertPointToPixel(sectionFormat.leftMargin), LayoutHelperMethods.convertPointToPixel(sectionFormat.pageHeight - sectionFormat.footerDistance), width, Number.POSITIVE_INFINITY);
        }
        this.clientActiveArea = new Rect(this.clientArea.x, this.clientArea.y, this.clientArea.width, this.clientArea.height);
    }
    public updateHeaderFooterClientAreaWithTop(sectionFormat: WSectionFormat, isHeader: boolean, page: Page): void {
        this.updateHFClientArea(sectionFormat, isHeader);
        if (!isHeader) {
            if (page.footerWidget.y < this.clientActiveArea.y) {
                this.clientActiveArea.y = page.footerWidget.y;
                this.clientActiveArea.height = Number.POSITIVE_INFINITY;
            }
        }
    }
    public updateFootnoteClientArea(sectionFormat: WSectionFormat, footnote: FootNoteWidget, footNoteType?: FootnoteType, para?: ParagraphWidget): void {
        let width = LayoutHelperMethods.convertPointToPixel(sectionFormat.pageWidth - sectionFormat.leftMargin - sectionFormat.rightMargin);
        let left: number = LayoutHelperMethods.convertPointToPixel(sectionFormat.leftMargin);
        let bottomMargin: number = LayoutHelperMethods.convertPointToPixel(sectionFormat.bottomMargin);
        let footerDistance: number = LayoutHelperMethods.convertPointToPixel(sectionFormat.footerDistance);
        let top: number = LayoutHelperMethods.convertPointToPixel(sectionFormat.pageHeight) - Math.max(footerDistance + footnote.page.footerWidget.height, bottomMargin);
        this.clientArea = new Rect(left, top, width, Number.POSITIVE_INFINITY);
        this.clientActiveArea = new Rect(this.clientArea.x, this.clientArea.y, this.clientArea.width, Number.POSITIVE_INFINITY);
    }
 
}


export class WebLayoutHelper extends LayoutHelper {
    

    constructor(owner: DocxRenderer) {
        super(owner);
        /* if (isNullOrUndefined(owner) || isNullOrUndefined(owner.element)) {
             return;
         }*/
    }
    /**
     * @private
     */
    get pageGap(): number {
        return 0;
    }
    /**
     * Creates new page.
     * @private
     */
    public createNewPage(section: BodyWidget, index?: number): Page {
        let page: Page;
        let yPos: number = 0;
        let x: number = 10;
        if (this.documentHelper.pages.length > 0) {
            yPos = this.documentHelper.pages[this.documentHelper.pages.length - 1].boundingRectangle.bottom;
        }
        page = new Page(this.documentHelper);
        if (this.documentHelper.pages.length === 0) {
            page.boundingRectangle = new Rect(x, yPos, this.documentHelper.visibleBounds.width, this.documentHelper.visibleBounds.height);
        } else {
            page.boundingRectangle = new Rect(x, yPos - 20, this.documentHelper.visibleBounds.width, this.documentHelper.visibleBounds.height);
        }
        this.documentHelper.pages.push(page);
        this.updateClientArea(undefined, page);
        page.bodyWidgets.push(section);
        page.bodyWidgets[page.bodyWidgets.length - 1].page = page;
        return page;
    }

}
/**
 * @private
 */
 export class ColumnLayout {
    private currentIndexIn: number;
    private numberOfColumnsIn: number;
    private columnIn: WColumnFormat[];
    private layoutHelperIn: LayoutHelper;
    private defaultSpaceIn: number;
    private pageWidth: number;
    get currentIndex(): number {
        return this.currentIndexIn;
    }
    set currentIndex(value: number) {
        if (value >= 0) {
            this.currentIndexIn = value;
        }
    }
    /**
     * Initialize the constructor of Column Layout Settings
     */
    constructor(layoutHelper: LayoutHelper) {
        this.layoutHelperIn = layoutHelper;
        this.clear();
    }
    private get columnCount(): number {
        let colCount: number;
        if (!isNullOrUndefined(this.columnIn)) {
            colCount = this.numberOfColumnsIn;
        }
        colCount = colCount > 0 ? colCount : 1;
        return colCount;
    }
    /**
     * @private
     * @param sectionFormat 
     */
    public setColumns(sectionFormat: WSectionFormat) {
        this.pageWidth = LayoutHelperMethods.convertPointToPixel(sectionFormat.pageWidth - sectionFormat.leftMargin - sectionFormat.rightMargin);
        this.numberOfColumnsIn = sectionFormat.numberOfColumns;
        if (!isNullOrUndefined(sectionFormat.columns)) {
            let columns: WColumnFormat[] = sectionFormat.columns;
            let columnList: WColumnFormat[] = [];
            for (let i: number = 0; i < sectionFormat.numberOfColumns; i++) {
                let space: number = this.defaultSpaceIn;
                let width: number = 0;
                if (!isNullOrUndefined(columns) && columns.length > 0) {
                    space = columns[i].space;
                    width = columns[i].width;
                }
                let col: WColumnFormat = this.getColumnObj(width, space, sectionFormat.numberOfColumns, sectionFormat.equalWidth);
                col.index = i;
                columnList.push(col);
            }
            this.columnIn = columnList;
        }
    }
    /**
     * @private
     */
    public clear() {
        this.currentIndexIn = 0;
        this.defaultSpaceIn = 36;
        this.columnIn = null;
        this.pageWidth = 0;
    }
    reset() {
        this.currentIndex = 0;
    }
    /**
     * @private
     * @param bodyWidget 
     * @param clientArea 
     * @returns 
     */
    public getColumnBounds(bodyWidget: BodyWidget, clientArea: Rect): Rect {
        let colIndex: number = this.currentIndexIn;
        return this.getColumnBoundsByIndex(colIndex, clientArea);
    }
    /**
     * @private
     * @param bodyWidget 
     * @param clientArea 
     * @returns 
     */
    public getColumnBoundsByBodyWidget(bodyWidget: BodyWidget, clientArea: Rect) {
        let colIndex: number = bodyWidget.columnIndex;
        return this.getColumnBoundsByIndex(colIndex, clientArea);
    }
    /**
     * @private
     * @param bodyWidget 
     * @param clientArea 
     * @returns 
     */
    public getNextColumnByBodyWidget(bodyWidget: BodyWidget): WColumnFormat {
        let colIndex: number = bodyWidget.columnIndex;
        let nextColumn: WColumnFormat = this.getColumnByIndex(colIndex + 1);
        return nextColumn;
    }
    private getColumnByIndex(index: number): WColumnFormat {
        if (index >= 0 && index < this.columnCount && !isNullOrUndefined(this.columnIn) && this.columnIn.length > 0) {
            return this.columnIn[index];
        }
        return undefined;
    }
    private getColumnObj(colWidth: number, colSpace: number, noOfCols: number, isEqualWidth: boolean): WColumnFormat {
        let totalSpace = (noOfCols-1) * colSpace;
        let colObj: WColumnFormat = new WColumnFormat();
        if ((isEqualWidth || colWidth === 0) && !isNullOrUndefined(this.pageWidth)) {
            colWidth = (this.pageWidth - totalSpace) / noOfCols;
        }
        colObj.width = colWidth;
        colObj.space = colSpace;
        return colObj;
    }

    private getColumnBoundsByIndex(colIndex: number, clientArea: Rect): Rect {
        let colRect: Rect = new Rect(clientArea.x, clientArea.y, clientArea.width, clientArea.height);
        if (colIndex >= 0 && this.columnIn.length > 0) {
            let curColumn: WColumnFormat;
            let prevColumn: WColumnFormat;
            if (!isNullOrUndefined(this.columnIn[colIndex])) {
                curColumn = this.getColumnByIndex(colIndex);
                colRect.width = curColumn.width;
                for (let i: number = 0; i < colIndex; i++) {
                    prevColumn = this.columnIn[i];
                    colRect.x += prevColumn.width;
                    colRect.x += prevColumn.space;
                }
            }
        }
        return colRect;
    }
}
