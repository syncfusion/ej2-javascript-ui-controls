import { Dictionary } from '../base/dictionary';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { BlockWidget, BodyWidget, CommentElementBox, ContentControl, ElementBox, FieldElementBox,
    FootnoteElementBox, HeaderFooterWidget, LineWidget, Page, ParagraphWidget, TableCellWidget, TableRowWidget,
    TableWidget, TextElementBox } from '../page';
import { ParagraphFormatProperties, IWidget, WRowFormat, ListTextElementBox, WParagraphFormat, ShapeBase, TextSizeInfo, LineSpacingType, Widget, BlockContainer, TextFrame, FootNoteWidget, BookmarkElementBox, ShapeElementBox, DocumentCanvasRenderingContext2D, WebLayoutHelper, PageLayoutHelper, HighlightColor, BaselineAlignment, Strikethrough, Underline, WStyle } from '../index';
import { WCharacterFormat } from '../format/character-format';
import { RevisionBase, RevisionCollectionBase } from './revision-helper-methods';
import { LayoutHelperMethods, Point, SearchWidgetInfo, SelectionWidgetInfo, SizeInfo } from './index';
import { DocxRenderer } from '../docx-renderer';


export class EditorProperties {
    /**
     * @private
     */
    public enableHeaderAndFooter: boolean = false;
    /**
     * @private
     */
    public isDocumentLoaded: boolean = false;
    /**
     * @private
     */
    public currentUser: string = '';
    /**
     * @private
     */
    public isRedoing: boolean = false;
    /**
     * @private
     */
    public isSelectionChangedOnMouseMoved: boolean = false;
    /**
     * @private
     */
    public isEndnoteElementRemoved: boolean = false;
    /**
     * @private
     */
    public isFootnoteElementRemoved: boolean = false;
    /**
     * @private
     */
    public isFootNoteInsert: boolean = false;
    /**
     * @private
     */
    public isPaste: boolean = false;
    /**
     * @private
     */
    public isRemoteAction: boolean = false;
    /**
     * @private
     */
    public remotePasteRevision: RevisionBase[] = [];
    /**
     * @private
     */
    public chartType: boolean = false;
    /**
     * @private
     */
    public pasteImageIndex: Dictionary<string, string> = undefined;
    /**
     * @private
     */
    public isLastParaMarkCopied: boolean = false;
    // MarkerInfo[] belongs to editor history
    /**
     * @private
     */
    public revisionData: object[] = undefined;
    /**
     * @private
     */
    public revision: RevisionBase;
    /**
     * @private
     */
    public revisionItem: ElementBox | WCharacterFormat | WRowFormat;
    /**
     * @private
     */
    public isFootNote: boolean = false;
    /**
     * @private
     */
    public isAutofitToWindow: boolean = false;
    /**
     * @private
     */
    public isDeleteOrBackSpace: boolean = false;
    /**
     * @private
     */
    public handledEnter: boolean = false;
    /**
     * @private
     */
    public isMeasureParaWidth: boolean = false;
    /**
     * @private
     */
    public lastElementForPasteIcon: TextElementBox = undefined;
    /**
     * @private
     */
    public isScrollToSpellCheck: boolean;
    /**
     * @private
     */
    public isTableInsert: boolean = false;
    /**
     * @private
     */
    public isInsertingTOC: boolean = false;
    /**
     * @private
     */
    public skipChangeDetection: boolean = false;
    /**
     * @private
     */
    public enableSpellCheck: boolean = false;
    /**
     * @private
     */
    public restrictLayout: boolean = false;
    /**
     * Current editor history action. Written by BaseHistoryInfo.action.
     */
    /**
     * @private
     */
    public action: string = undefined;
    /**
     * @private
     */
    public selectedBookmarks: string[] = [];
    /**
     * Selection start page, owned by the editor selection when one is present.
     */
    /**
     * @private
     */
    public selectionStartPage: number;

    // maintained in selection.ts
    /**
     * @private
     */
    public isMoveDownOrMoveUp: boolean = false;
    /**
     * @private
     */
    public editRegionHighlighters: Dictionary<LineWidget, SelectionWidgetInfo[]> = new Dictionary<LineWidget, SelectionWidgetInfo[]>();
    /**
     * @private
     */
    public contentControls: ContentControl[] = [];
    /**
     * @private
     */
    public contentControleditRegionHighlighters: Dictionary<ContentControl, Dictionary<LineWidget, SelectionWidgetInfo[]>> =
    new Dictionary<ContentControl, Dictionary<LineWidget, SelectionWidgetInfo[]>>();
    /**
     * @private
     */
    public searchHighlighters: Dictionary<LineWidget, SearchWidgetInfo[]> = new Dictionary<LineWidget, SearchWidgetInfo[]>();
    /**
     * @private
     */
    public selectedWidgets: Dictionary<IWidget, object> = new Dictionary<IWidget, object>()
    /**
     * @private
     */
    public formFieldHighlighters: Dictionary<LineWidget, SelectionWidgetInfo[]> = new Dictionary<LineWidget, SelectionWidgetInfo[]>();
    /**
     * @private
     */
    public isCommentSelected: boolean = false;

    // maintained in document editor.ts
    /**
     * @private
     */
    public paragraphFormat: ParagraphFormatProperties;
    /**
     * Editor revision collection (RevisionCollection at runtime). Kept here, not as
     * DocxRenderer.revisionsInternal, because that name is the id dictionary.
     */
    /**
     * @private
     */
    public revisionsInternal: RevisionCollectionBase;
    /**
     * @private
     */
    public enableCollaborativeEditing: boolean;
    /**
     * @private
     */
    public isupdateCurrentTrackChanges: boolean;
    /**
     * @private
     */
    public isTableMarkerDragging: boolean = false;

    //maintained in viewer.ts
    /**
     * @private
     */
    public isComposingIME: boolean = false;

    //maintained in table helper
    /**
     * @private
     */
    public resizeNode: number = 0;
    /**
     * Row format of the row that is currently being resized. Only its height is maintained in pixels while resizing.
     *
     * @private
     */
    public resizingRowFormat: WRowFormat = undefined;

    //maintained in track-changes.ts
    /**
     * @private
     */
    public hasChanges: boolean = false;

    //maintained in comment-review-pane.ts
    /**
     * @private
     */
    public isCommentEditMode: boolean = false;
    /**
     * @private
     */
    public currentSelectedComment: CommentElementBox = undefined;
    private owner: DocxRenderer;

    public constructor(owner: DocxRenderer) {
        this.owner = owner;
    }

    // Moved from selection.ts
    /**
     * Get Next paragraph in block
     *
     * @private
     * @param {BlockWidget} block - block
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getNextParagraphBlock(block: BlockWidget): ParagraphWidget {
        if (block.nextRenderedWidget instanceof ParagraphWidget) {
            return block.nextRenderedWidget as ParagraphWidget;
        } else if (block.nextRenderedWidget instanceof TableWidget) {
            return this.owner.getFirstParagraphInFirstCell((block.nextRenderedWidget as TableWidget));
        }
        if ((block as BlockWidget).containerWidget instanceof TableCellWidget) {
            return this.getNextParagraphCell(((block as BlockWidget).containerWidget as TableCellWidget));
        } else if ((block as BlockWidget).containerWidget instanceof BodyWidget) {
            return this.getNextParagraph((block as BlockWidget).containerWidget as BodyWidget);
        } else if (block.containerWidget instanceof HeaderFooterWidget && this.isMoveDownOrMoveUp) {
            return this.getFirstBlockInNextHeaderFooter(block);
        }
        return undefined;
    }
    /**
     * Get Next paragraph from cell
     *
     * @private
     * @param {TableCellWidget} cell - cell
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getNextParagraphCell(cell: TableCellWidget): ParagraphWidget {
        if ((cell as TableCellWidget).nextRenderedWidget && cell.nextRenderedWidget instanceof TableCellWidget) {
            if (cell.rowIndex === cell.nextRenderedWidget.rowIndex) {
                cell = cell.nextRenderedWidget as TableCellWidget;
                if (cell.getSplitWidgets()[0] instanceof TableCellWidget) {
                    for (const widget of cell.getSplitWidgets()) {
                        cell = widget as TableCellWidget;
                        if (cell.firstChild) {
                            break;
                        }
                    }
                }
                const block: BlockWidget = cell.firstChild as BlockWidget;
                if (block) {
                    return this.owner.getFirstParagraphBlock(block);
                } else {
                    return this.getNextParagraphCell(cell);
                }
            } else {
                cell = cell.nextRenderedWidget;
                return this.getNextParagraphCell(cell);
            }
        } else if (cell.nextSplitWidget && cell.nextSplitWidget.childWidgets.length === 0) {
            cell = cell.getSplitWidgets().pop() as TableCellWidget;
        }
        return this.getNextParagraphRow((cell as TableCellWidget).containerWidget as BlockWidget);
    }
    /**
     * Get next paragraph in bodyWidget
     *
     * @private
     * @param {BodyWidget} section - section
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getNextParagraph(section: BodyWidget): ParagraphWidget {
        if (section.nextRenderedWidget instanceof BodyWidget) {
            const block: BlockWidget = (section.nextRenderedWidget as BodyWidget).childWidgets[0] as BlockWidget;
            return this.owner.getFirstParagraphBlock(block);
        }
        return undefined;
    }
    /**
     * @private
     * @param {BlockWidget} block - block
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getFirstBlockInNextHeaderFooter(block: BlockWidget): ParagraphWidget {
        const headerFooter: HeaderFooterWidget = block.containerWidget as HeaderFooterWidget;
        let nextBlock: BlockWidget;
        if (headerFooter.headerFooterType.indexOf('Header') !== -1) {
            nextBlock = headerFooter.page.footerWidget.firstChild as BlockWidget;
        } else if (headerFooter.page.nextPage) {
            const nextPage: Page = headerFooter.page.nextPage;
            const headerWidget: HeaderFooterWidget = nextPage.headerWidget;
            headerWidget.page = nextPage;
            if (nextPage.footerWidget) {
                nextPage.footerWidget.page = nextPage;
            }
            nextBlock = headerWidget.firstChild as BlockWidget;
        } else {
            return undefined;
        }
        if (nextBlock instanceof ParagraphWidget) {
            return nextBlock;
        } else {
            return this.getFirstBlockInFirstCell(nextBlock as TableWidget) as ParagraphWidget;
        }
    }
    /**
     * Get next paragraph for row
     *
     * @private
     * @param {BlockWidget} row - row
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getNextParagraphRow(row: BlockWidget): ParagraphWidget {
        if (!isNullOrUndefined(row.nextRenderedWidget)) {
            let cell: TableCellWidget = (row.nextRenderedWidget as TableRowWidget).childWidgets[0] as TableCellWidget;
            while (cell.childWidgets.length === 0 && !isNullOrUndefined(cell.previousSplitWidget) &&
            !isNullOrUndefined(cell.nextRenderedWidget) && cell.nextRenderedWidget instanceof TableCellWidget) {
                cell = cell.nextRenderedWidget as TableCellWidget;
            }
            const block: BlockWidget = cell.childWidgets[0] as BlockWidget;
            if (isNullOrUndefined(block)) {
                return this.getNextParagraphCell(cell);
            }
            return this.owner.getFirstParagraphBlock(block);
        }
        return this.getNextParagraphBlock((row as TableRowWidget).ownerTable) as ParagraphWidget;
    }
    /**
     * @private
     * @param {TableWidget} table - table
     * @returns {BlockWidget} BlockWidget
     */
    public getFirstBlockInFirstCell(table: TableWidget): BlockWidget {
        if (table.childWidgets.length > 0) {
            const firstrow: TableRowWidget = table.childWidgets[0] as TableRowWidget;
            for (let i: number = 0; i < firstrow.childWidgets.length; i++) {
                const firstcell: TableCellWidget = firstrow.childWidgets[i as number] as TableCellWidget;
                if (firstcell.childWidgets.length > 0) {
                    return firstcell.childWidgets[0] as BlockWidget;
                }
            }
        }
        return undefined;
    }
    /**
     * Get last paragraph in cell
     *
     * @private
     * @param {TableCellWidget} cell - cell
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getLastParagraph(cell: TableCellWidget): ParagraphWidget {
        while (cell.nextSplitWidget) {
            if (cell.nextSplitWidget.childWidgets.length > 0) {
                cell = cell.nextSplitWidget as TableCellWidget;
            } else {
                break;
            }
        }
        let lastBlock: BlockWidget = undefined;
        if (cell.childWidgets.length > 0) {
            lastBlock = (cell as TableCellWidget).lastChild as BlockWidget;
        } else if (!isNullOrUndefined(cell.previousSplitWidget)) {
            lastBlock = cell.previousSplitWidget.lastChild as BlockWidget;
        }
        return this.owner.getLastParagraphBlock(lastBlock);
    }
    /**
     * Returns field code.
     *
     * @private
     * @param {FieldElementBox} fieldBegin - fieldBegin
     * @param {boolean} isSkipTrim - isSkipTrim
     * @returns {string} string
     */
    public getFieldCode(fieldBegin: FieldElementBox, isSkipTrim?: boolean): string {
        let fieldCode: string = '';
        if (!isNullOrUndefined(fieldBegin) && !(fieldBegin.fieldEnd instanceof FieldElementBox)) {
            return fieldCode;
        }
        let paragraph: ParagraphWidget = fieldBegin.paragraph;
        let endParagraph: ParagraphWidget = fieldBegin.fieldEnd.paragraph;
        if (fieldBegin.fieldSeparator instanceof FieldElementBox) {
            endParagraph = fieldBegin.fieldSeparator.paragraph;
        }
        let startLineIndex: number = fieldBegin.line.indexInOwner;
        let startIndex: number = fieldBegin.indexInOwner;
        do {
            fieldCode += this.getFieldCodeInternal(paragraph, startLineIndex, startIndex);
            if (paragraph === endParagraph) {
                break;
            }
            paragraph = this.getNextParagraphBlock(paragraph);
            startLineIndex = 0;
            startIndex = 0;
        } while (paragraph instanceof ParagraphWidget);

        return isSkipTrim ? fieldCode : fieldCode.trim();
    }
    private getFieldCodeInternal(paragraph: ParagraphWidget, startLineIndex: number, inlineIndex: number): string {
        let fieldCode: string = '';
        for (let i: number = startLineIndex; i < paragraph.childWidgets.length; i++) {
            const line: LineWidget = paragraph.childWidgets[i as number] as LineWidget;
            for (let j: number = inlineIndex; j < line.children.length; j++) {
                const element: ElementBox = line.children[j as number];
                if (element instanceof TextElementBox) {
                    fieldCode += element.text;
                }
                if (element instanceof FieldElementBox
                    && ((element as FieldElementBox).fieldType === 2 || (element as FieldElementBox).fieldType === 1)) {
                    return fieldCode;
                }
            }
            inlineIndex = 0;
        }
        return fieldCode;
    }
    /**
     * Get paragraph end position
     *
     * @private
     * @param {ParagraphWidget} widget - widget
     * @returns {Point} Point
     */
    public getEndPosition(widget: ParagraphWidget): Point {
        let left: number = widget.x;
        let top: number = widget.y;
        let lineWidget: LineWidget = undefined;
        if (widget.childWidgets.length > 0) {
            lineWidget = widget.childWidgets[widget.childWidgets.length - 1] as LineWidget;
            if (widget.paragraphFormat.bidi) {
                left = this.getLeft(lineWidget);
            } else {
                left += this.getWidth(lineWidget, false);
            }
        }
        if (!isNullOrUndefined(lineWidget)) {
            top = this.getTop(lineWidget);
        }
        const topMargin: number = 0;
        const bottomMargin: number = 0;
        const size: SizeInfo = this.getParagraphMarkSize(widget, topMargin, bottomMargin);
        return new Point(left, top + size.topMargin);
    }
    /**
     * Get Line widget left
     *
     * @private
     * @param {LineWidget} widget - widget
     * @returns {number} number
     */
    public getLeft(widget: LineWidget): number {
        let left: number = widget.paragraph.x;
        const paragraphFormat: WParagraphFormat = widget.paragraph.paragraphFormat;
        if (this.isParagraphFirstLine(widget) && !paragraphFormat.bidi && !(paragraphFormat.textAlignment === 'Right')) {
            left += LayoutHelperMethods.convertPointToPixel(paragraphFormat.firstLineIndent);
        }
        const renderedElements: ElementBox[] = widget.renderedElements;
        for (let i: number = 0; i < renderedElements.length; i++) {
            const element: ElementBox = renderedElements[i as number];
            if (element instanceof ListTextElementBox && !paragraphFormat.bidi) {     //after list implementation
                if (i === 0) {
                    left += element.margin.left + element.width;
                    if (element.padding) {
                        left += element.padding.left;
                    }
                } else {
                    left += element.width;
                }
            } else {
                left += element.margin.left;
                break;
            }
        }
        return left;
    }
    /**
     * Return line widget width
     * @private
     * @param {LineWidget} widget - widget
     * @param {boolean} includeParagraphMark - includeParagraphMark
     * @returns {number} number
     */
    public getWidth(widget: LineWidget, includeParagraphMark: boolean): number {
        let width: number = 0;
        const paraFormat: WParagraphFormat = widget.paragraph.paragraphFormat;
        if (this.isParagraphFirstLine(widget) && !paraFormat.bidi) {
            width += LayoutHelperMethods.convertPointToPixel(paraFormat.firstLineIndent);
        }
        for (let i: number = 0; i < widget.children.length; i++) {
            const elementBox: ElementBox = widget.children[i as number];
            if (elementBox instanceof ShapeBase && elementBox.textWrappingStyle !== 'Inline') {
                continue;
            }
            width += (elementBox.margin.left + elementBox.width + elementBox.padding.left);
        }
        if (includeParagraphMark && widget.paragraph.childWidgets.indexOf(widget) === widget.paragraph.childWidgets.length - 1
            && isNullOrUndefined(widget.paragraph.nextSplitWidget)) {
            width += this.owner.textHelper.getParagraphMarkWidth(widget.paragraph.characterFormat);
        }
        return width;
    }
    /**
     * Get line widget top
     * @private
     * @param {LineWidget} widget - widget
     * @returns {number} number
     */
    public getTop(widget: LineWidget): number {
        if (isNullOrUndefined(widget) || isNullOrUndefined(widget.paragraph)) {
            return 0;
        }
        let top: number = widget.paragraph.y;
        const count: number = widget.paragraph.childWidgets.indexOf(widget);
        for (let i: number = 0; i < count; i++) {
            const line: LineWidget = widget.paragraph.childWidgets[i as number] as LineWidget;
            top = (top + line.height + line.marginTop);
        }
        top += widget.marginTop;
        return top;
    }
    /**
     * Get paragraph mark size info
     *
     * @private
     * @param {ParagraphWidget} paragraph - paragraph
     * @param {number} topMargin - topMargin
     * @param {number} bottomMargin - bottomMargin
     * @returns {SizeInfo} SizeInfo
     */
    public getParagraphMarkSize(paragraph: ParagraphWidget, topMargin: number, bottomMargin: number): SizeInfo {
        const size: TextSizeInfo = this.owner.textHelper.getParagraphMarkSize(paragraph.characterFormat);
        const baselineOffset: number = size.BaselineOffset;
        const maxHeight: number = size.Height;
        const maxBaselineOffset: number = baselineOffset;
        if (paragraph instanceof ParagraphWidget) {
            // let paragraphWidget: ParagraphWidget[] = paragraph.renderedElement() as ParagraphWidget[];
            if (paragraph.childWidgets.length > 0) {
                paragraph.childWidgets[0] as LineWidget;
            }

            //Gets line spacing.
            const lineSpacing: number = this.owner.layout.getLineSpacing(paragraph, maxHeight);
            const beforeSpacing: number = this.owner.layout.getBeforeSpacing(paragraph);
            topMargin = maxBaselineOffset - baselineOffset;
            bottomMargin = maxHeight - maxBaselineOffset - (size.Height - baselineOffset);
            //Updates line spacing, paragraph after/ before spacing and aligns the text to base line offset.
            const lineSpacingType: LineSpacingType = paragraph.paragraphFormat.lineSpacingType;
            if (lineSpacingType === 'Multiple') {
                if (lineSpacing > maxHeight) {
                    bottomMargin += lineSpacing - maxHeight;
                } else {
                    topMargin += lineSpacing - maxHeight;
                }
            } else if (lineSpacingType === 'Exactly') {
                topMargin += lineSpacing - (topMargin + size.Height + bottomMargin);
            } else if (lineSpacing > topMargin + size.Height + bottomMargin) {
                topMargin += lineSpacing - (topMargin + size.Height + bottomMargin);
            }
            topMargin += beforeSpacing;
            bottomMargin += this.owner.layout.getAfterSpacing(paragraph);
        }
        return { 'width': size.Width, 'height': size.Height, 'topMargin': topMargin, 'bottomMargin': bottomMargin };
    }
    /**
     * @private
     * @param {LineWidget} widget - widget
     * @returns {boolean} boolean
     */
    public isParagraphFirstLine(widget: LineWidget): boolean {
        if (isNullOrUndefined(widget.paragraph.previousSplitWidget) &&
            widget === widget.paragraph.firstChild) {
            return true;
        }
        return false;
    }
    /**
     * @private
     * @param {TableCellWidget} tableCell - tableCell
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getFirstParagraph(tableCell: TableCellWidget): ParagraphWidget {
        while (tableCell.previousSplitWidget && tableCell.previousSplitWidget.childWidgets.length > 0) {
            tableCell = tableCell.previousSplitWidget as TableCellWidget;
        }
        const firstBlock: BlockWidget = tableCell.firstChild as BlockWidget;
        return this.owner.getFirstParagraphBlock(firstBlock);
    }
    /**
     * @private
     * @param {BlockWidget} block - block
     * @returns {BlockContainer} BlockContainer
     */
    public getContainerWidget(block: BlockWidget): BlockContainer {
        let bodyWidget: Widget;
        if (block.containerWidget instanceof TextFrame) {
            bodyWidget = block.containerWidget.containerShape.line.paragraph.bodyWidget;
        } else if (block.containerWidget instanceof BlockContainer) {
            if (!isNullOrUndefined(block.containerWidget.containerWidget) &&
                block.containerWidget.containerWidget instanceof FootNoteWidget) {
                bodyWidget = block.containerWidget.containerWidget;
            } else {
                bodyWidget = block.containerWidget;
            }
        } else {
            bodyWidget = block.containerWidget;
            while (!(bodyWidget instanceof BlockContainer)) {
                if (bodyWidget instanceof TextFrame) {
                    bodyWidget = bodyWidget.containerShape.line.paragraph;
                }
                if (isNullOrUndefined(bodyWidget) || isNullOrUndefined(bodyWidget.containerWidget)) {
                    break;
                }
                bodyWidget = bodyWidget.containerWidget;
            }
        }
        return bodyWidget as BlockContainer;
    }
    /**
     * Get next rendered block
     *
     * @private
     * @param {BlockWidget} block - block
     * @returns {BlockWidget} BlockWidget
     */
    public getNextRenderedBlock(block: BlockWidget): BlockWidget {
        if (isNullOrUndefined(block.nextWidget)) {
            return block.nextRenderedWidget as BlockWidget;
        }
        return block.nextWidget as BlockWidget;
    }
    /**
     * @private
     * @param {BookmarkElementBox} bookmark - bookmark
     * @returns {boolean} boolean
     */
    public isRenderBookmarkAtEnd(bookmark: BookmarkElementBox): boolean {
        let bookmarkElement: BookmarkElementBox;
        if (bookmark.bookmarkType === 1) {
            bookmarkElement = bookmark.reference;
        } else {
            bookmarkElement = bookmark;
        }
        if (bookmarkElement && isNullOrUndefined(bookmarkElement.properties)) {
            const endCell: TableCellWidget = bookmarkElement.reference ? bookmarkElement.reference.paragraph.associatedCell : undefined;
            if (isNullOrUndefined(endCell)) {
                return false;
            }
            const lastRow: TableRowWidget = bookmarkElement.reference ?
                bookmarkElement.reference.paragraph.associatedCell.ownerRow as TableRowWidget : undefined;
            const lastCell: TableCellWidget = lastRow ?
                lastRow.childWidgets[lastRow.childWidgets.length - 1] as TableCellWidget : undefined;
            if (isNullOrUndefined(lastCell)) {
                return false;
            }
            if (endCell === lastCell && !(bookmark.bookmarkType === 1 &&
                    !isNullOrUndefined(bookmark.line) && bookmark.line.children.indexOf(bookmark) !==
                    bookmark.line.children.length - 1)) {
                return true;
            } else {
                return false;
            }
        }
        return false;
    }
    /**
     * Add selection highlight
     * @private
     * @param {CanvasRenderingContext2D | DocumentCanvasRenderingContext2D} canvasContext - canvasContext
     * @param {LineWidget} widget - widget
     * @param {number} top - top
     * @param {Page} page - page
     * @returns {void}
     */
    public addSelectionHighlight(canvasContext: CanvasRenderingContext2D | DocumentCanvasRenderingContext2D,
                                 widget: LineWidget, top: number, page?: Page): void {
        if (this.selectedWidgets.containsKey(widget)) {
            const height: number = this.owner.render.getScaledValue(widget.height);
            const widgetInfo: object = this.selectedWidgets.get(widget);
            let widgetInfoCollection: SelectionWidgetInfo[] = undefined;
            if (widgetInfo instanceof SelectionWidgetInfo) {
                widgetInfoCollection = [];
                widgetInfoCollection.push(widgetInfo as SelectionWidgetInfo);
            } else {
                widgetInfoCollection = widgetInfo as SelectionWidgetInfo[];
            }
            if (!isNullOrUndefined(widgetInfoCollection)) {
                for (let i: number = 0; i < widgetInfoCollection.length; i++) {
                    const selectedWidgetInfo: SelectionWidgetInfo = widgetInfoCollection[i as number];
                    let width: number = this.owner.render.getScaledValue(widgetInfoCollection[i as number].width);
                    let left: number = this.owner.render.getScaledValue(widgetInfoCollection[i as number].left, 1);
                    if (isNullOrUndefined(page)) {
                        page = this.getPage(widget.paragraph);
                    }
                    this.clipSelection(page, this.getPageTop(page));
                    if (this.isComposingIME) {
                        this.renderDashLine(canvasContext, page, widget, left, top, width, height);
                    } else {
                        canvasContext.clearRect(left, this.owner.render.getScaledValue(top, 2), width, height);
                        canvasContext.globalAlpha = 0.4;
                        let fillStyle: string = 'gray';

                        if (this.owner.documentEditorSettings.commentSettings &&
                                this.owner.documentEditorSettings.commentSettings.highlightCommentsByAuthor) {
                            const highlightColor: string = this.getSelectedCommentHighlightColor();
                            if (!isNullOrUndefined(highlightColor)) {
                                fillStyle = highlightColor;
                            }
                        }
                        canvasContext.fillStyle = fillStyle;
                        canvasContext.fillRect(left, this.owner.render.getScaledValue(top, 2), width, height);
                        if (selectedWidgetInfo.floatingItems && selectedWidgetInfo.floatingItems.length > 0) {
                            for (let j: number = 0; j < selectedWidgetInfo.floatingItems.length; j++) {
                                const shape: ShapeBase = selectedWidgetInfo.floatingItems[j as number];
                                width = this.owner.render.getScaledValue(shape.width);
                                left = this.owner.render.getScaledValue(shape.x, 1);
                                const shapeTop: number = this.owner.render.getScaledValue(shape.y, 2);
                                canvasContext.fillRect(left, shapeTop, width, this.owner.render.getScaledValue(shape.height));
                            }
                        }
                    }
                    canvasContext.restore();
                }
            }
        }
    }
    /**
     * Add Selection highlight inside table
     *
     * @private
     * @param {CanvasRenderingContext2D | DocumentCanvasRenderingContext2D} canvasContext - canvasContext
     * @param {TableCellWidget} tableCellWidget - tableCellWidget
     * @param {Page} page - page
     * @returns {void}
     */
    public addSelectionHighlightTable(canvasContext: CanvasRenderingContext2D | DocumentCanvasRenderingContext2D,
                                      tableCellWidget: TableCellWidget, page?: Page): void {
        if (this.selectedWidgets.containsKey(tableCellWidget)) {
            const selectedWidgetInfo: object = this.selectedWidgets.get(tableCellWidget);
            let selectedWidgetInfoCollection: SelectionWidgetInfo[] = undefined;
            if (selectedWidgetInfo instanceof SelectionWidgetInfo) {
                selectedWidgetInfoCollection = [];
                selectedWidgetInfoCollection.push(selectedWidgetInfo as SelectionWidgetInfo);
            } else {
                selectedWidgetInfoCollection = selectedWidgetInfo as SelectionWidgetInfo[];
            }
            if (!isNullOrUndefined(selectedWidgetInfoCollection)) {
                for (let i: number = 0; i < selectedWidgetInfoCollection.length; i++) {
                    const left: number = this.owner.render.getScaledValue(selectedWidgetInfoCollection[i as number].left, 1);
                    const top: number = this.owner.render.getScaledValue(tableCellWidget.y, 2);
                    const width: number = this.owner.render.getScaledValue(selectedWidgetInfoCollection[i as number].width);
                    const height: number = this.owner.render.getScaledValue(tableCellWidget.height);
                    canvasContext.clearRect(left, top, width, height);
                    canvasContext.fillStyle = 'gray';
                    if (isNullOrUndefined(page)) {
                        page = this.getPage(tableCellWidget);
                    }
                    this.clipSelection(page, this.getPageTop(page));
                    canvasContext.fillRect(left, top, width, height);
                    canvasContext.restore();
                }
            }
        }
    }
    /**
     * Get page
     * @private
     * @param {Widget} widget - widget
     * @returns {Page} Page
     */
    public getPage(widget: Widget): Page {
        let page: Page = undefined;
        if (widget.containerWidget instanceof TextFrame) {
            const shape: ShapeElementBox = widget.containerWidget.containerShape as ShapeElementBox;
            if (shape.line) {
                page = this.getPage(shape.line.paragraph);
            }
        } else if (widget.containerWidget instanceof BlockContainer) {
            const bodyWidget: BodyWidget = widget.containerWidget as BodyWidget;
            page = (widget.containerWidget as BodyWidget).page;
        } else if (!isNullOrUndefined(widget.containerWidget)) {
            page = this.getPage(widget.containerWidget);
        }
        return page;
    }
    private clipSelection(page: Page, pageTop: number): void {
        let width: number;
        let height: number;
        if (this.owner.viewer instanceof WebLayoutHelper && this.owner.zoomFactor < 1) {
            width = page.boundingRectangle.width / this.owner.zoomFactor;
            height = page.boundingRectangle.height / this.owner.zoomFactor;
        } else {
            width = page.boundingRectangle.width * this.owner.zoomFactor;
            height = page.boundingRectangle.height * this.owner.zoomFactor;
        }
        const left: number = page.boundingRectangle.x;
        this.owner.selectionContext.beginPath();
        this.owner.selectionContext.save();

        this.owner.selectionContext.rect(left - this.owner.viewer.containerLeft, pageTop - this.owner.viewer.containerTop, width, height);
        this.owner.selectionContext.clip();
    }
    private getSelectedCommentHighlightColor(): string {
        if (!this.isCommentSelected) {
            return null;
        }
        const currentSelectedComment: CommentElementBox = this.currentSelectedComment;
        if (currentSelectedComment && currentSelectedComment.author) {
            const authorColor: string = this.owner.getAuthorColor(currentSelectedComment.author);
            return this.owner.convertColorToRGBA(authorColor, 0.6);
        }
        return null;
    }
    /**
     * Get Page top
     *
     * @private
     * @param {Page} page - page
     * @returns {number} number
     */
    public getPageTop(page: Page): number {
        if (isNullOrUndefined(page.boundingRectangle)) {
            return 0;
        }
        return (page.boundingRectangle.y - (this.owner.viewer as PageLayoutHelper).pageGap *
        (this.owner.pages.indexOf(page) + 1)) * this.owner.zoomFactor +
        (this.owner.viewer as PageLayoutHelper).pageGap * (this.owner.pages.indexOf(page) + 1);
    }
    private renderDashLine(ctx: CanvasRenderingContext2D | DocumentCanvasRenderingContext2D,
                           page: Page, widget: LineWidget, left: number, top: number, width: number, height: number): void {
        const fontColor: string = this.owner.characterFormat.fontColor;
        const fillColor: string = fontColor ? LayoutHelperMethods.getColor(fontColor) : '#000000';
        ctx.globalAlpha = 1;
        // Get character format copied from selection format
        const format: WCharacterFormat = this.copyInsertFormat(new WCharacterFormat(undefined, this.owner), false);
        const heightInfo: TextSizeInfo = this.owner.textHelper.getHeight(format);
        const pageTop: number = this.getPageTop(page);
        const descent: number = heightInfo.Height - heightInfo.BaselineOffset;
        top = this.owner.render.getUnderlineYPosition(widget) + top + 4 - descent;

        this.owner.render.renderDashLine(ctx, left, (pageTop - this.owner.viewer.containerTop) +
        (top * this.owner.zoomFactor), width, fillColor, true);
    }
    /**
     * Get next text inline
     * @private
     * @param {ElementBox} inline - inline
     * @returns {ElementBox} ElementBox
     */
    public getNextTextElement(inline: ElementBox): ElementBox {
        if (inline.nextNode instanceof TextElementBox) {
            return inline.nextNode as ElementBox;
        }
        if (!isNullOrUndefined(inline.nextNode)) {
            return this.getNextTextElement((inline.nextNode as ElementBox));
        }
        return undefined;
    }
    /**
     * @private
     * @param {ElementBox} inline - inline
     * @returns {ElementBox} ElementBox
     */
    public getPreviousTextElement(inline: ElementBox): ElementBox {
        if (inline.previousNode instanceof TextElementBox) {
            return inline.previousNode as ElementBox;
        }
        if (!isNullOrUndefined(inline.previousNode)) {
            return this.getPreviousTextElement((inline.previousNode as ElementBox));
        }
        return undefined;
    }
    /**
     * @private
     * @param {BlockWidget} block - block
     * @param {boolean} isAutoList - isAutoList
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getPreviousParagraphBlock(block: BlockWidget, isAutoList?: boolean): ParagraphWidget {
        if (block.previousRenderedWidget instanceof ParagraphWidget) {
            return block.previousRenderedWidget as ParagraphWidget;
        } else if (block.previousRenderedWidget instanceof TableWidget) {
            return this.owner.getLastParagraphInLastCell((block.previousRenderedWidget));
        }
        if (block.containerWidget instanceof TableCellWidget) {
            return this.getPreviousParagraphCell((block.containerWidget)) as ParagraphWidget;
        } else if (block.containerWidget instanceof BodyWidget) {
            return this.getPreviousParagraph(block.containerWidget);
        } else if (block.containerWidget instanceof HeaderFooterWidget && this.isMoveDownOrMoveUp && !isAutoList) {
            return this.getLastBlockInPreviousHeaderFooter(block);
        }
        return undefined;
    }
    /**
     * Get previous paragraph from cell
     * @private
     * @param {TableCellWidget} cell - cell
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getPreviousParagraphCell(cell: TableCellWidget): ParagraphWidget {
        if (!isNullOrUndefined(cell.previousRenderedWidget) && cell.previousRenderedWidget instanceof TableCellWidget) {
            cell = cell.previousRenderedWidget as TableCellWidget;
            const block: BlockWidget = cell.lastChild as BlockWidget;
            return this.owner.getLastParagraphBlock(block);
        }
        return this.getPreviousParagraphRow(cell.ownerRow as TableRowWidget);
    }
    /**
     * Get previous paragraph from row
     * @private
     * @param {TableRowWidget} row - row
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getPreviousParagraphRow(row: TableRowWidget): ParagraphWidget {
        if (!isNullOrUndefined(row.previousRenderedWidget)) {

            const cell: TableCellWidget = (row.previousRenderedWidget as TableRowWidget).lastChild as TableCellWidget;
            const block: BlockWidget = (cell.lastChild as BlockWidget) ? cell.lastChild as BlockWidget :
                (cell.previousSplitWidget).lastChild as BlockWidget;
            return this.owner.getLastParagraphBlock(block);
        }
        return this.getPreviousParagraphBlock(row.ownerTable as BlockWidget) as ParagraphWidget;
    }
    /**
     * @private
     * @param {BodyWidget} section - section
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getPreviousParagraph(section: BodyWidget): ParagraphWidget {
        if (section.previousRenderedWidget instanceof BodyWidget) {
            const bodyWidget: BodyWidget = section.previousRenderedWidget as BodyWidget;
            const block: BlockWidget = bodyWidget.childWidgets[bodyWidget.childWidgets.length - 1] as BlockWidget;
            return this.owner.getLastParagraphBlock(block);
        }
        return undefined;
    }
    /**
     * @private
     * @param {BlockWidget} block - block
     * @returns {ParagraphWidget} ParagraphWidget
     */
    public getLastBlockInPreviousHeaderFooter(block: BlockWidget): ParagraphWidget {
        const headerFooter: HeaderFooterWidget = block.containerWidget as HeaderFooterWidget;
        let previousBlock: BlockWidget;
        if (headerFooter.headerFooterType.indexOf('Footer') !== -1) {
            previousBlock = headerFooter.page.headerWidget.lastChild as BlockWidget;
        } else if (headerFooter.page.previousPage) {
            const previousPage: Page = headerFooter.page.previousPage;
            const footerWidget: HeaderFooterWidget = previousPage.footerWidget;
            footerWidget.page = previousPage;
            if (previousPage.headerWidget) {
                previousPage.headerWidget.page = previousPage;
            }
            previousBlock = footerWidget.lastChild as BlockWidget;
        } else {
            return undefined;
        }
        if (previousBlock instanceof ParagraphWidget) {
            return previousBlock;
        } else {
            return this.getFirstBlockInFirstCell(previousBlock as TableWidget) as ParagraphWidget;
        }
    }
    /**
     * Returns true if the paragraph has toc style.
     * @private
     * @param {ParagraphWidget} paragraph - paragraph
     * @returns {boolean} boolean
     */
    public isTocStyle(paragraph: ParagraphWidget): boolean {
        const style: WStyle = (paragraph.paragraphFormat.baseStyle as WStyle);
        return (style !== undefined && (style.name.toLowerCase().indexOf('toc') !== -1));
    }
    // Moved from editor.ts
    /**
     * Rebinds cloned table revisions to the revision id dictionary.
     * The track-changes pane is updated by the editor after this returns.
     *
     * @private
     * @param {TableWidget} table - table
     * @param {boolean} canConstructRevision - canConstructRevision
     * @returns {void}
     */
    public constructRevisionsForTable(table: TableWidget, canConstructRevision: boolean): void {
        for (let i: number = 0; i < table.childWidgets.length; i++) {
            const rowWidget: TableRowWidget = table.childWidgets[i as number] as TableRowWidget;
            if (canConstructRevision) {
                if (this.canConstructRevision(rowWidget.rowFormat)) {
                    this.constructRevisionFromID(rowWidget.rowFormat);
                }
                for (let rowIndex: number = 0; rowIndex < rowWidget.childWidgets.length; rowIndex++) {
                    const cellWidget: TableCellWidget = rowWidget.childWidgets[rowIndex as number] as TableCellWidget;
                    for (let paraIndex: number = 0; paraIndex < cellWidget.childWidgets.length; paraIndex++) {
                        if (cellWidget.childWidgets[paraIndex as number] instanceof ParagraphWidget) {
                            this.constructRevisionsForBlock(
                                cellWidget.childWidgets[paraIndex as number] as ParagraphWidget, canConstructRevision);
                        } else if (cellWidget.childWidgets[paraIndex as number] instanceof TableWidget) {
                            this.constructRevisionsForTable(cellWidget.childWidgets[paraIndex as number] as TableWidget, true);
                        }
                    }
                }
            }
        }
    }
    private canConstructRevision(item: WCharacterFormat | ElementBox | WRowFormat): boolean {
        if ((item.revisionLength > 0 && (isNullOrUndefined(item.getRevision(0).ownerNode) ||
            item.getRevision(0).getRange().length === 0)) || item.removedIds.length > 0) {
            return true;
        }
        return false;
    }
    private constructRevisionsForBlock(paragraph: ParagraphWidget, canConstructRevision: boolean): void {
        for (let lineIndex: number = 0; lineIndex < paragraph.childWidgets.length; lineIndex++) {
            const lineWidget: LineWidget = paragraph.childWidgets[lineIndex as number] as LineWidget;
            for (let elementIndex: number = 0; elementIndex < lineWidget.children.length; elementIndex++) {
                if (canConstructRevision) {
                    if (lineWidget.children[elementIndex as number] instanceof ElementBox && this.canConstructRevision(
                        lineWidget.children[elementIndex as number])) {
                        this.constructRevisionFromID(lineWidget.children[elementIndex as number]);
                    }
                    if (lineWidget.children[elementIndex as number] instanceof FootnoteElementBox) {
                        this.constructRevisionForFootnote(lineWidget.children[elementIndex as number] as
                            FootnoteElementBox, canConstructRevision);
                    }
                }
            }
        }
        if (this.canConstructRevision(paragraph.characterFormat)) {
            this.constructRevisionFromID(paragraph.characterFormat);
        }
    }
    private constructRevisionForFootnote(footnote: FootnoteElementBox, canConstructRevision: boolean): void {
        for (let i: number = 0; i < footnote.bodyWidget.childWidgets.length; i++) {
            if (footnote.bodyWidget.childWidgets[i as number] instanceof ParagraphWidget) {
                this.constructRevisionsForBlock(
                    footnote.bodyWidget.childWidgets[i as number] as ParagraphWidget, canConstructRevision);
            }
        }
    }
    /**
     * @private
     * @param {ElementBox | WCharacterFormat | WRowFormat} insertElement - insertElement
     * @returns {void}
     */
    public constructRevisionFromID(insertElement: ElementBox | WCharacterFormat | WRowFormat): void {
        if (insertElement.removedIds.length > 0) {
            for (let i: number = 0; i < insertElement.removedIds.length; i++) {
                if (this.owner.revisionsInternal.containsKey(insertElement.removedIds[i as number])) {
                    const revisionToInclude: RevisionBase = this.owner.revisionsInternal.get(insertElement.removedIds[i as number]);
                    revisionToInclude.ownerNode = insertElement instanceof ElementBox ? insertElement.paragraph : insertElement;
                    insertElement.addRevision(revisionToInclude);
                    if (!isNullOrUndefined(this.owner.hooks.onRevisionConstructed)) {
                        this.owner.hooks.onRevisionConstructed(revisionToInclude, insertElement);
                    }
                }
            }
            insertElement.removedIds = [];
        } else {
            for (let i: number = 0; i < insertElement.revisionLength; i++) {
                let currentRevision: RevisionBase = insertElement.getRevision(i);
                if (this.owner.revisionsInternal.containsKey(currentRevision.revisionID)) {
                    currentRevision = this.owner.revisionsInternal.get(currentRevision.revisionID);
                    currentRevision.ownerNode = insertElement instanceof ElementBox ? insertElement.paragraph : insertElement;
                    insertElement.removeRevision(i);
                    insertElement.insertRevisionAt(i, currentRevision);
                    if (!isNullOrUndefined(this.owner.hooks.onRevisionConstructed)) {
                        this.owner.hooks.onRevisionConstructed(currentRevision, insertElement);
                    }
                }
            }
        }
    }
    /**
     * Copies to format.
     * @private
     * @param {WCharacterFormat} format - format
     * @param {boolean} copy - copy
     * @param {ParagraphWidget} widget - widget
     * @returns {WCharacterFormat} WCharacterFormat
     */
    public copyInsertFormat(format: WCharacterFormat, copy: boolean, widget?: ParagraphWidget): WCharacterFormat {
        const insertFormat: WCharacterFormat = widget ? new WCharacterFormat(widget, this.owner) :
            new WCharacterFormat(undefined, this.owner);
        const sFormat: {
            bidi: boolean;
            bold: boolean;
            italic: boolean;
            fontSize: number;
            fontFamily: string;
            highlightColor: HighlightColor;
            baselineAlignment: BaselineAlignment;
            fontColor: string;
            underline: Underline;
            strikethrough: Strikethrough;
            boldBidi: boolean;
            italicBidi: boolean;
            fontSizeBidi: number;
        } = this.owner.selectionCharacterFormat;
        if (isNullOrUndefined(sFormat)) {
            return copy ? insertFormat : format;
        }
        if (copy) {
            insertFormat.copyFormat(format);
        }
        if (!isNullOrUndefined(sFormat.bidi) && format.bidi !== sFormat.bidi) {
            insertFormat.bidi = sFormat.bidi;
        }
        if (!isNullOrUndefined(sFormat.bold) && format.bold !== sFormat.bold) {
            insertFormat.bold = sFormat.bold;
        }
        if (!isNullOrUndefined(sFormat.italic) && format.italic !== sFormat.italic) {
            insertFormat.italic = sFormat.italic;
        }
        if (sFormat.fontSize > 0 && format.fontSize !== sFormat.fontSize) {
            insertFormat.fontSize = sFormat.fontSize;
        }
        if (!isNullOrUndefined(sFormat.fontFamily) && format.fontFamily !== sFormat.fontFamily) {
            insertFormat.fontFamily = sFormat.fontFamily;
        }
        if (!isNullOrUndefined(sFormat.highlightColor) && format.highlightColor !== sFormat.highlightColor) {
            insertFormat.highlightColor = sFormat.highlightColor;
        }
        if (!isNullOrUndefined(sFormat.baselineAlignment) && format.baselineAlignment !== sFormat.baselineAlignment) {
            insertFormat.baselineAlignment = sFormat.baselineAlignment;
        }
        if (!isNullOrUndefined(sFormat.fontColor) && format.fontColor !== sFormat.fontColor) {
            insertFormat.fontColor = sFormat.fontColor;
        }
        if (!isNullOrUndefined(sFormat.underline) && format.underline !== sFormat.underline) {
            insertFormat.underline = sFormat.underline;
        }
        if (!isNullOrUndefined(sFormat.strikethrough) && format.strikethrough !== sFormat.strikethrough) {
            insertFormat.strikethrough = sFormat.strikethrough;
        }
        if (!isNullOrUndefined(sFormat.boldBidi) && format.boldBidi !== sFormat.boldBidi) {
            insertFormat.boldBidi = sFormat.boldBidi;
        }
        if (!isNullOrUndefined(sFormat.italicBidi) && format.italicBidi !== sFormat.italicBidi) {
            insertFormat.italicBidi = sFormat.italicBidi;
        }
        if (sFormat.fontSizeBidi > 0 && format.fontSizeBidi !== sFormat.fontSizeBidi) {
            insertFormat.fontSizeBidi = sFormat.fontSizeBidi;
        }
        return insertFormat;
    }
    /**
     * @private
     * @param {Widget} widget - widget
     * @param {boolean} isBookmark - isBookmark
     * @param {boolean} isContentControl - isContentControl
     * @param {boolean} isEditRange - isEditRange
     * @returns {void}
     */
    public removeFieldInWidget(widget: Widget, isBookmark?: boolean, isContentControl?: boolean, isEditRange?: boolean): void {
        if (isNullOrUndefined(isBookmark)) {
            isBookmark = false;
        }
        for (let i: number = 0; i < widget.childWidgets.length; i++) {
            this.removeFieldInBlock(widget.childWidgets[i as number] as BlockWidget, isBookmark, isContentControl, isEditRange);
        }
    }
    /**
     * @private
     * @param {BlockWidget} block - block
     * @param {boolean} isBookmark - isBookmark
     * @param {boolean} isContentControl - isContentControl
     * @param {boolean} isEditRange - isEditRange
     * @returns {void}
     */
    public removeFieldInBlock(block: BlockWidget, isBookmark?: boolean, isContentControl?: boolean, isEditRange?: boolean): void {
        if (block instanceof TableWidget) {
            if (block.wrapTextAround && !isNullOrUndefined(block.bodyWidget)) {
                const index: number = block.bodyWidget.floatingElements.indexOf(block);
                if (index !== -1) {
                    block.bodyWidget.floatingElements.splice(index, 1);
                }
            }
            this.removeFieldTable(block, isBookmark, isContentControl, isEditRange);
        } else if (block instanceof TableRowWidget) {
            for (let i: number = 0; i < block.childWidgets.length; i++) {
                this.removeFieldInWidget(block.childWidgets[i as number] as Widget, isBookmark, isContentControl, isEditRange);
            }
        } else {
            this.removeField(block as ParagraphWidget, isBookmark, isContentControl, isEditRange);
        }
    }
    private removeFieldTable(table: TableWidget, isBookmark?: boolean, isContentControl?: boolean, isEditRange?: boolean): void {
        for (let i: number = 0; i < table.childWidgets.length; i++) {
            const row: TableRowWidget = table.childWidgets[i as number] as TableRowWidget;
            for (let j: number = 0; j < row.childWidgets.length; j++) {
                this.removeFieldInWidget(row.childWidgets[j as number] as Widget, isBookmark, isContentControl, isEditRange);
            }
        }
    }
    /**
     * @private
     * @param {BlockWidget} block - block
     * @param {boolean} isBookmark - isBookmark
     * @param {boolean} isContentControl - isContentControl
     * @param {boolean} isEditRange - isEditRange
     * @returns {void}
     */
    public removeField(block: BlockWidget, isBookmark?: boolean, isContentControl?: boolean, isEditRange?: boolean): void {
        let collection: FieldElementBox[] | string[] | ContentControl[] = this.owner.fields;
        if (isBookmark) {
            collection = this.owner.bookmarks.keys;
        } else if (isContentControl) {
            collection = this.owner.contentControlCollection;
        }
        if ((block as ParagraphWidget).floatingElements.length > 0) {
            for (let z: number = 0; z < (block as ParagraphWidget).floatingElements.length; z++) {
                const inline: ShapeBase = (block as ParagraphWidget).floatingElements[z as number];
                if (inline instanceof ShapeElementBox && inline.textFrame && inline.textFrame.childWidgets.length > 0) {
                    for (let i: number = 0; i < inline.textFrame.childWidgets.length; i++) {
                        const block: BlockWidget = inline.textFrame.childWidgets[i as number] as BlockWidget;
                        this.removeFieldInBlock(block, isBookmark, isContentControl);
                    }
                }
                this.removeAutoShape(inline);
                z--;
            }
        }
        for (let i: number = 0; i < collection.length; i++) {
            const element: FieldElementBox | BookmarkElementBox = isBookmark ?
                this.owner.bookmarks.get(collection[i as number] as string) : collection[i as number] as FieldElementBox;
            if (element.line.paragraph === block || (element instanceof BookmarkElementBox &&
                !isNullOrUndefined(element.reference) && element.reference.line.paragraph === block)) {
                // Bookmark condition removed check in document editor component
                if (isContentControl) {
                    this.owner.contentControlCollection.splice(i, 1);
                } else {
                    this.owner.fields.splice(i, 1);
                    if (this.owner.formFields.indexOf(element as FieldElementBox) !== -1) {
                        this.owner.formFields.splice(this.owner.formFields.indexOf(element as FieldElementBox), 1);
                    }
                }
                i--;
            }
        }

        if (this.owner.footnoteCollection.length > 0) {
            for (let i: number = 0; i < this.owner.footnoteCollection.length; i++) {
                const element: FootnoteElementBox = this.owner.footnoteCollection[i as number] as FootnoteElementBox;
                if (element.line.paragraph === block) {
                    if (element.paragraph.bodyWidget.page.footnoteWidget) {
                        const footnote: FootNoteWidget = element.paragraph.bodyWidget.page.footnoteWidget;
                        for (let j: number = 0; j < footnote.bodyWidgets.length; j++) {
                            if (element === (footnote.bodyWidgets[j as number]).footNoteReference) {
                                footnote.height -= (footnote.bodyWidgets[j as number]).height;
                                footnote.bodyWidgets.splice(j, 1);
                                j--;
                            }
                        }
                        if (footnote.bodyWidgets.length === 0) {
                            element.paragraph.bodyWidget.page.footnoteWidget = undefined;
                        }
                    }
                    this.owner.footnoteCollection.splice(i, 1);

                    i--;
                }
            }
        }
        if (this.owner.endnoteCollection.length > 0) {
            for (let i: number = 0; i < this.owner.endnoteCollection.length; i++) {
                const element: FootnoteElementBox = this.owner.endnoteCollection[i as number] as FootnoteElementBox;
                if (element.line.paragraph === block) {
                    if (element.paragraph.bodyWidget.page.endnoteWidget) {
                        const endnote: FootNoteWidget = element.paragraph.bodyWidget.page.endnoteWidget;
                        for (let j: number = 0; j < endnote.bodyWidgets.length; j++) {
                            if (element === (endnote.bodyWidgets[j as number]).footNoteReference) {
                                endnote.height -= (endnote.bodyWidgets[j as number]).height;
                                endnote.bodyWidgets.splice(j, 1);
                                j--;
                            }
                        }
                        if (endnote.bodyWidgets.length === 0) {
                            element.paragraph.bodyWidget.page.endnoteWidget = undefined;
                        }
                    }
                    this.owner.endnoteCollection.splice(i, 1);
                    i--;
                }
            }
        }
    }
    private removeAutoShape(inline: ShapeBase): void {
        const shapeIndex: number = inline.line.paragraph.floatingElements.indexOf(inline);
        const floatingElementIndex: number = inline.line.paragraph.bodyWidget.floatingElements.indexOf(inline);
        if (floatingElementIndex > -1) {
            inline.line.paragraph.bodyWidget.floatingElements.splice(floatingElementIndex, 1);
        }
        inline.line.paragraph.floatingElements.splice(shapeIndex, 1);
    }

    /**
     * @private
     * @returns {void}
     */
    public destroy(): void {
        this.owner = undefined;
    }
}
