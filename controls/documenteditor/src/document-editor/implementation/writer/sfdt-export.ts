/* eslint-disable */
import {
    BlockContainer, BlockWidget, BodyWidget, BookmarkElementBox, BreakElementBox, ChartArea, ChartCategoryAxis,
    ChartDataFormat, ChartDataTable, ChartElementBox, ChartLayout, ChartLegend, ChartTitleArea, CheckBoxFormField,
    CommentCharacterElementBox, CommentElementBox, ContentControl, ContentControlProperties, DocxRenderer, DropDownFormField, EditRangeEndElementBox,
    EditRangeStartElementBox, ElementBox, ElementInfo, FieldElementBox, FontSchemeStruct, FootNoteWidget, FootnoteElementBox,
    FootnoteEndnoteMarkerElementBox, GroupShapeElementBox, HeaderFooterWidget, HeaderFooters, IWidget, ImageElementBox,
    LineWidget, ListTextElementBox, MajorMinorFontScheme, Page, ParagraphWidget, ShapeBase, ShapeElementBox, TableCellWidget,
    TableRowWidget, TableWidget, TextElementBox, TextFormField, Themes, WAbstractList, WBorder, WBorders, WCellFormat,
    WCharacterFormat, WColumnFormat, WLevelOverride, WList, WListFormat, WListLevel, WParagraphFormat, WRowFormat, WSectionFormat,
    WShading, WStyle, WTabStop, WTableFormat, abstractListIdProperty, abstractListsProperty, afterSpacingProperty,
    afterWidthProperty, alignTablesRowByRowProperty, allCapsProperty, allowAutoFitProperty, allowBreakAcrossPagesProperty,
    allowHyphensInBookmarkNamesProperty, allowOverlapProperty, allowSpaceOfSameStyleInTableProperty, alternativeTextProperty, appearanceProperty,
    authorNameProperty, authorProperty, autoShapeTypeProperty, backgroundColorProperty, backgroundProperty, backwardProperty,
    basedOnProperty, baselineAlignmentProperty, bdoProperty, beforeSpacingProperty, beforeWidthProperty, belowTextProperty,
    bidiProperty, blocksProperty, boldBidiProperty, boldProperty, bookmarkTypeProperty, bordersProperty, bottomMarginProperty,
    bottomProperty, breakClearTypeProperty, breakCodeProperty, categoryTypeProperty, categoryXNameProperty, cellContentControlProperty,
    cellFormatProperty, cellSpacingProperty, cellWidthProperty, cellsProperty, characterFormatProperty, chartAreaProperty,
    chartCategoryProperty, chartDataProperty, chartDataTableProperty, chartLegendProperty, chartPrimaryCategoryAxisProperty,
    chartPrimaryValueAxisProperty, chartSeriesProperty, chartTitleAreaProperty, chartTitleProperty, chartTypeProperty, checkBoxProperty,
    checkedProperty, checkedStateProperty, childShapeProperty, colorProperty, columnCountProperty, columnFirstProperty,
    columnIndexProperty, columnLastProperty, columnSpanProperty, columnsProperty, commentCharacterTypeProperty, commentIdProperty,
    commentsProperty, compatibilityModeProperty, complexScriptProperty, contentControlListItemsProperty,
    contentControlPropertiesProperty, contextualSpacingProperty, continuationNoticeProperty, continuationSeparatorProperty, coordinateSize,
    coordinateXOrigin, coordinateYOrigin, crossesAtProperty, cryptAlgorithmClassProperty, cryptAlgorithmSidProperty, cryptAlgorithmTypeProperty,
    cryptProviderTypeProperty, cryptSpinCountProperty, customDataProperty, customMarkerProperty, customXmlPartProperty, customXmlProperty,
    dataFormatProperty, dataLabelProperty, dataPointsProperty, dateCalendarTypeProperty, dateDisplayFormatProperty,
    dateDisplayLocaleProperty, dateProperty, dateStorageFormatProperty, defaultTabWidthProperty, defaultValueProperty, deletePositionProperty,
    descriptionProperty, diagonalDownProperty, diagonalUpProperty, differentFirstPageProperty, differentOddAndEvenPagesProperty,
    directionProperty, displayTextProperty, distanceBottomProperty, distanceLeftProperty, distanceRightProperty, distanceTopProperty,
    doNotUseHTMLParagraphAutoSpacingProperty, doneProperty, dropDownItemsProperty, dropDownListProperty, editRangeIdProperty, editableRangeStartProperty,
    enabledProperty, endStyleProperty, endnoteNumberFormatProperty, endnotesProperty, enforcementProperty, equalWidthProperty,
    errorBarProperty, evenFooterProperty, evenHeaderProperty, extentXValue, extentYValue, fieldTypeProperty, fillFormatProperty,
    fillProperty, fillTypeProperty, firstLineIndentProperty, firstPageFooterProperty, firstPageHeaderProperty,
    firstSliceAngleProperty, followCharacterProperty, fontColorProperty, fontFamilyAsciiProperty, fontFamilyBidiProperty,
    fontFamilyFarEastProperty, fontFamilyNonFarEastProperty, fontFamilyProperty, fontNameProperty, fontProperty, fontSchemeListProperty,
    fontSchemeNameProperty, fontSchemeProperty, fontSizeBidiProperty, fontSizeProperty, fontSubstitutionTableProperty, fontTypefaceProperty,
    footNoteNumberFormatProperty, footerDistanceProperty, footerProperty, footnoteTypeProperty, footnotesProperty, foreColorProperty,
    foregroundColorProperty, formFieldDataProperty, formFieldShadingProperty, formatProperty, formattingProperty, forwardProperty,
    gapWidthProperty, getImageHeightProperty, getImageWidthProperty, gridAfterProperty, gridAfterWidthProperty,
    gridAfterWidthTypeProperty, gridBeforeProperty, gridBeforeWidthProperty, gridBeforeWidthTypeProperty, gridProperty, groupProperty,
    hasBordersProperty, hasFieldEndProperty, hasHorizontalBorderProperty, hasImageReferenceProperty, hasMajorGridLinesProperty,
    hasMinorGridLinesProperty, hasNoneStyleProperty, hasPlaceHolderTextProperty, hasVerticalBorderProperty, hashValueProperty,
    headerDistanceProperty, headerProperty, headersFootersProperty, heightProperty, heightRelativePercentProperty, heightScaleProperty,
    heightTypeProperty, helpTextProperty, highlightColorProperty, holeSizeProperty, horizontalAlignmentProperty, horizontalOriginProperty,
    horizontalPositionAbsProperty, horizontalPositionProperty, horizontalProperty, horizontalRelativePercentProperty, horizontalRuleProperty,
    idProperty, imageStringProperty, imagesProperty, initialEndNoteNumberProperty, initialFootNoteNumberProperty, initialProperty,
    inlineFormatProperty, inlinesProperty, interceptProperty, is2007Shape, isAfterCellMarkProperty, isAfterParagraphMarkProperty,
    isAfterRowMarkProperty, isAfterTableMarkProperty, isAutoCrossProperty, isAutoMajorProperty, isBubbleSizeProperty, isCategoryNameProperty, isCheckedProperty,
    isCompressedProperty, isCreatedUsingHtmlSpanTagProperty, isDefaultFillProperty, isDeleteRevisionProperty, isDisplayEquationProperty,
    isDisplayRSquaredProperty, isHeaderProperty, isInlineImageProperty, isInsertRevisionProperty, isLeaderLinesProperty,
    isLegalStyleNumberingProperty, isLegendKeyProperty, isMappedProperty, isMaxCrossProperty, isMetaFileProperty, isPercentageProperty, isSeriesNameProperty,
    isTemporaryProperty, isValueProperty, isWordMlProperty, italicBidiProperty, italicProperty, itemIDProperty, keepLinesTogetherProperty,
    keepWithNextProperty, lastParagraphMarkCopiedProperty, layoutInCellProperty, layoutProperty, layoutXProperty, layoutYProperty,
    leaderProperty, leftIndentProperty, leftMarginProperty, leftProperty, lengthProperty, levelNumberProperty, levelOverridesProperty,
    levelsProperty, lineBetweenColumnsProperty, lineFormatProperty, lineFormatTypeProperty, lineFromXPosition, lineFromYPosition,
    lineProperty, lineSpacingProperty, lineSpacingTypeProperty, lineStyleProperty, lineToXPosition, lineToYPosition,
    lineWidthProperty, linkProperty, listFormatProperty, listIdProperty, listLevelNumberProperty, listLevelPatternProperty, listsProperty,
    localeIdBidiProperty, localeIdFarEastProperty, localeIdProperty, lockAnchorProperty, lockContentControlProperty, lockContentsProperty,
    majorFontSchemeProperty, majorTickMarkProperty, majorUnitProperty, markerColorProperty, markerSizeProperty, markerStyleProperty,
    maxLengthProperty, maximumValueProperty, metaFileImageStringProperty, minimumValueProperty, minorFontSchemeProperty,
    minorTickMarkProperty, multiLineProperty, nameProperty, nextProperty, nsidProperty, numberFormatProperty, numberOfColumnsProperty,
    numberValueProperty, offsetXValue, offsetYValue, outlineLevelProperty, overlapProperty, overrideListLevelProperty, pageHeightProperty,
    pageNumberStyleProperty, pageStartingNumberProperty, pageWidthProperty, panoseProperty, paraStyleNameProperty, paragraphFormatProperty,
    patternProperty, plotAreaProperty, positionProperty, positioningProperty, preferredWidthProperty, preferredWidthTypeProperty,
    prefixMappingProperty, propertiesProperty, protectionTypeProperty, replyCommentsProperty, restartIndexForEndnotesProperty,
    restartIndexForFootnotesProperty, restartLevelProperty, restartPageNumberingProperty, revDateTimeProperty, revisionIdProperty, revisionIdsProperty,
    revisionTypeProperty, revisionsProperty, rgbProperty, rightIndentProperty, rightMarginProperty, rightProperty, rowFormatProperty,
    rowSpanProperty, rowsProperty, saltValueProperty, sectionFormatProperty, sectionsProperty, selectedIndexProperty, separatorProperty,
    seriesFormatProperty, seriesNameProperty, shadingProperty, shadowProperty, shapeIdProperty, showSeriesKeysProperty, sizeProperty,
    sizeTypeProperty, spaceAfterAutoProperty, spaceBeforeAutoProperty, spaceProperty, startAtProperty, statusTextProperty,
    storeItemIdProperty, strikethroughProperty, styleNameProperty, stylesProperty, symbolCodeProperty, symbolFontNameProperty,
    tabJustificationProperty, tabLeaderProperty, tableAlignmentProperty, tableFormatProperty, tabsProperty, tagProperty, textAlignmentProperty,
    textFrameProperty, textInputProperty, textProperty, textVerticalAlignmentProperty, textWrappingStyleProperty,
    textWrappingTypeProperty, textureProperty, themeFontLanguagesProperty, themesProperty, tickLabelPositionProperty, titleProperty,
    topMarginProperty, topProperty, trackChangesProperty, trendLinesProperty, typeProperty, typefaceProperty, uncheckedStateProperty,
    underlineProperty, userProperty, valueProperty, verticalAlignmentProperty, verticalOriginProperty, verticalPositionProperty,
    verticalProperty, verticalRelativePercentProperty, verticallyMergedCellsKeepWithNext, visibleProperty, weightProperty,
    widowControlProperty, widthProperty, widthRelativePercentProperty, widthScaleProperty, wrapTextAroundProperty, xPathProperty,
    xmlMappingProperty, xmlProperty, yValueProperty, zOrderPositionProperty, RevisionBase,
    isTextBoxProperty, linkIdProperty, linkSequenceProperty
} from '@syncfusion/ej2-docx-renderer';

import { isNullOrUndefined } from '@syncfusion/ej2-base';

import { StreamWriter } from '@syncfusion/ej2-file-utils';
import { TextPosition } from '../selection';
import { DocumentHelper } from '../viewer';

import { DocumentEditor } from '../../document-editor';
import { Revision } from '../track-changes/track-changes';

import { ZipArchive, ZipArchiveItem } from '@syncfusion/ej2-compression';
import { AutoShapeType, CellVerticalAlignment, CheckBoxSizeType, CompatibilityMode, ContentControlType, FillType, FollowCharacterType, ListNumberAlignment, FootEndNoteNumberFormat, FootnoteRestartIndex, FootnoteType, HeightType, HelperMethods, HorizontalAlignment, HorizontalOrigin, LineDashing, LineFormatType, LineSpacingType, LineStyle, ListLevelPattern, OutlineLevel, ProtectionType, RevisionType, StyleType, TabJustification, TabLeader, TableAlignment, TextAlignment, TextFormFieldType, TextureStyle, TextWrappingStyle, TextWrappingType, VerticalAlignment, VerticalOrigin, WidthType } from '../../index';
import {  numberAlignmentProperty, verticallyMergedCellsLeftMarginProperty, verticallyMergedCellsRightMarginProperty, verticallyMergedCellsTopMarginProperty, verticallyMergedCellsBottomMarginProperty } from '../../index';
import { FieldSettingsModel } from '@syncfusion/ej2-navigations';
/**
 * Exports the document to Sfdt format.
 */
export class SfdtExport {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    private startLine: LineWidget = undefined;
    private endLine: LineWidget = undefined;
    private endOffset: number = undefined;
    private endCell: TableCellWidget = undefined;
    private startColumnIndex: number = undefined;
    private endColumnIndex: number = undefined;
    private lists: number[] = undefined;
    private images: ImageElementBox[] = undefined;
    private document: any = undefined;
    private writeInlineStyles: boolean = undefined;
    private nextBlock: any;
    private blockContent: boolean = false;
    private editRangeId: number = -1;
    private selectedCommentsId: string[] = [];
    private selectedRevisionId: string[] = [];
    private startBlock: BlockWidget;
    private endBlock: BlockWidget;
    private nestedBlockContent: boolean = false;
    private nestedBlockEnabled: boolean = false;
    private isInsertRevision: boolean = false;
    private isDeleteRevision: boolean = false;
    private authorName: string = '';
    private revDateTime: string = '';
    /**
     * @private
     */
    public blocks: any = [];

    private isContentControl: boolean = false;
    private isBlockClosed: boolean = true;
    private isWriteInlinesFootNote = false;
    private isWriteEndFootNote = false;
    public bookmarkCollection: BookmarkElementBox[] = [];
    /**
     * @private
     */
    public editRangeCollection: EditRangeStartElementBox[] = [];
    private inlineContentControls: { inlines: any[]; props: ContentControlProperties }[] = [];
    /**
     * @private
     */
    // For spell check when serailize the page no to need to wirte the formatting. So we do this property as true it will skip the formatting.
    private skipExporting: boolean = false;
    /**
     * @private
     */
    public iscontentInsert = true;
    /**
     * @private
     */
    public keywordIndex: number = undefined;
    /**
     * @private
     */
    private isExport: boolean = true;
    /**
     * @private
     */
    public isPartialExport: boolean = false;
    private documentHelper: DocumentHelper;
    private checkboxOrDropdown: boolean = false;
    /**
     * @private
     */
    public get copyWithTrackChange(): boolean {
        return this.docxRenderer ? this.docxRenderer.copyWithTrackChange : false;
    }
    public set copyWithTrackChange(value: boolean) {
        if (this.docxRenderer) {
            this.docxRenderer.copyWithTrackChange = value;
        }
    }

    public constructor(documentHelper: DocumentHelper) {
        this.documentHelper = documentHelper;
    }
    private get docxRenderer(): DocxRenderer {
        return this.owner && this.owner.docxRenderer;
    }
    private get owner(): DocumentEditor {
        return this.documentHelper.owner;
    }
    private getModuleName(): string {
        return 'SfdtExport';
    }
    private clear(): void {
        this.writeInlineStyles = undefined;
        this.startLine = undefined;
        this.endLine = undefined;
        this.lists = undefined;
        this.images = undefined;
        this.document = undefined;
        this.endCell = undefined;
        this.startColumnIndex = undefined;
        this.endColumnIndex = undefined;
        this.selectedCommentsId = [];
        this.selectedRevisionId = [];
        this.startBlock = undefined;
        this.endBlock = undefined;
        this.isPartialExport = false;
        this.keywordIndex = undefined;
    }
    /**
     * Serialize the data as Syncfusion document text.
     *
     * @private
     */
    public serialize(): string {
        return this.seralizeInternal(this.owner.documentEditorSettings.optimizeSfdt ? 1 : 0);
    }
    /**
     * Serialize the data as Syncfusion document text.
     *
     * @private
     */
    public seralizeInternal(index: number): string {
        return JSON.stringify(this.write(index));
    }
    /**
     * @private
     * @param documentHelper - Specifies document helper instance.
     * @returns {Promise<Blob>}
     */
    public saveAsBlobNonOptimized(documentHelper: DocumentHelper): Promise<Blob> {
        let sfdt: Blob = new Blob([this.serialize()], { type: 'text/plain' });
        return new Promise((resolve: Function, reject: Function) => {
            resolve(sfdt);
        });
    }
    /**
     * @private
     * @param documentHelper - Specifies document helper instance.
     * @returns {Promise<Blob>}
     */
    public saveAsBlob(documentHelper: DocumentHelper): Promise<Blob> {
        const jsonString: string = this.serialize();
            const blob: Blob = new Blob([jsonString], {
                type: 'application/json'
            });
            const archiveItem: ZipArchiveItem = new ZipArchiveItem(blob, "sfdt");
            const mArchive: ZipArchive = new ZipArchive();
            mArchive.addItem(archiveItem);
            return mArchive.saveAsBlob();
    }
    private updateEditRangeId(): void {
        let index: number = -1;
        for (let i: number = 0; i < this.docxRenderer.editRanges.keys.length; i++) {
            const keys: string[] = this.docxRenderer.editRanges.keys;
            for (let j: number = 0; j < keys[i].length; j++) {
                const editRangeStart: EditRangeStartElementBox[] = this.docxRenderer.editRanges.get(keys[i]);
                for (let z: number = 0; z < editRangeStart.length; z++) {
                    index++;
                    editRangeStart[z].editRangeId = index;
                    if (!isNullOrUndefined(editRangeStart[z].editRangeEnd)) {
                        editRangeStart[z].editRangeEnd.editRangeId = index;
                    }
                }
            }
        }
    }
    /**
     * @private
     */
    /* eslint-disable  */
    public write(index?: number, line?: LineWidget, startOffset?: number, endLine?: LineWidget, endOffset?: number, writeInlineStyles?: boolean, isExport?: boolean): any {
        if (writeInlineStyles) {
            this.writeInlineStyles = true;
        }
        if (!isNullOrUndefined(index)) {
            this.keywordIndex = index;
        }
        else {
            this.keywordIndex = this.owner.documentEditorSettings.optimizeSfdt ? 1 : 0;
        } 
        this.Initialize();
        this.updateEditRangeId();
        if (line instanceof LineWidget && endLine instanceof LineWidget) {
            this.isExport = false;
            if (!isNullOrUndefined(isExport)) {
                this.isExport = isExport;
            }
            // For selection
            let startPara: ParagraphWidget = line.paragraph;
            let endPara: ParagraphWidget = endLine.paragraph;

            if (this.isPartialExport) {
                this.startBlock = this.getParentBlock(startPara);
                this.endBlock = this.getParentBlock(endPara);
            }
            let startCell: TableCellWidget = startPara.associatedCell;
            let endCell: TableCellWidget = endPara.associatedCell;
            // Creates section
            let bodyWidget: BlockContainer = startPara.bodyWidget as BlockContainer;
            let section: any = this.createSection(!isNullOrUndefined(line.paragraph) ? line.paragraph.bodyWidget as BlockContainer : bodyWidget);
            this.document[sectionsProperty[this.keywordIndex]].push(section);
            let selectionStartCell: TableCellWidget = startCell;
            let selectionEndCell: TableCellWidget = endCell;
            if (startCell instanceof TableCellWidget) {
                selectionStartCell = this.getParentCell(selectionStartCell);
            }
            if (endCell instanceof TableCellWidget) {
                selectionEndCell = this.getParentCell(selectionEndCell);
            }
            let isSameCell: boolean = selectionStartCell instanceof TableCellWidget && selectionEndCell instanceof TableCellWidget
                && selectionStartCell.equals(selectionEndCell);
            if (isSameCell || isNullOrUndefined(endCell)) {
                this.startLine  = line;
                this.endLine = endLine;
                this.endOffset = endOffset;
            } else {
                // Todo: Handle nested table cases
                if (startCell instanceof TableCellWidget) {
                    let startTable: TableWidget = startCell.getContainerTable();
                    let endTable: TableWidget = endCell.getContainerTable();
                    if (startTable.tableFormat === endTable.tableFormat) {
                        this.endCell = endCell;
                        if (this.endCell.ownerTable !== startCell.ownerTable && startCell.ownerTable.associatedCell
                            && startCell.ownerTable.associatedCell.ownerTable === this.endCell.ownerTable &&
                            (startCell.ownerTable.associatedCell.childWidgets.indexOf(startCell.ownerTable) === 0)) {
                            startCell = startCell.ownerTable.associatedCell;
                        }
                        else if (!startCell.equals(endCell) && startCell.ownerTable != endCell.ownerTable && startCell.ownerRow != endCell.ownerRow && !isNullOrUndefined(endCell.ownerTable.associatedCell) && startCell.ownerTable.associatedCell.ownerTable.tableFormat === endCell.ownerTable.associatedCell.ownerTable.tableFormat) {
                            // check if the parent start and end cells are selected
                            let start: TextPosition = this.owner.selection.start;
                            let end:TextPosition = this.owner.selection.end;
                            if (this.owner.selection.isCellSelected(selectionStartCell, start, end) && this.owner.selection.isCellSelected(selectionEndCell, start, end)) {
                                startCell = startCell.ownerTable.associatedCell;
                                this.endCell = endCell.ownerTable.associatedCell;
                            }
                        }
                        this.endColumnIndex = this.endCell.columnIndex + this.endCell.cellFormat.columnSpan;
                        this.startColumnIndex = startCell.columnIndex;
                    }
                } else {
                    this.endCell = endCell;
                }
            }
            let nextBlock: BlockWidget;
            if ((isSameCell && !this.isPartialExport) || isNullOrUndefined(startCell)) {
                let lastBlock: BlockWidget = line.paragraph;
                const paraEndOffset: number = this.owner.selection.getLineLength(endPara.lastChild as LineWidget);
                const isBlockContentControl = startPara === endPara && this.endOffset === paraEndOffset + 1;
                if (this.owner.documentHelper.isCopying && !isNullOrUndefined(startPara.contentControlProperties) && (startOffset === 0 || startOffset === 1) && (startPara !== endPara || (isBlockContentControl))&& this.isContentControlInSelection(line.paragraph)) {
                    this.isContentControl = true;
                    nextBlock = this.writeBlock(lastBlock, 0, section[blocksProperty[this.keywordIndex]]);
                    if (isBlockContentControl) {
                        let paragraph: any = this.createParagraph(line.paragraph);
                        section[blocksProperty[this.keywordIndex]].push(paragraph);
                    }
                    this.isContentControl = false;
                } else {
                    let paragraph: any = this.createParagraph(line.paragraph);
                    section[blocksProperty[this.keywordIndex]].push(paragraph);
                    nextBlock = this.writeParagraph(line.paragraph, paragraph, section[blocksProperty[this.keywordIndex]], line.indexInOwner, startOffset);
                }
                if (this.isPartialExport) {
                    nextBlock = this.getNextBlock(nextBlock, lastBlock);
                    section = this.document[sectionsProperty[this.keywordIndex]][this.document[sectionsProperty[this.keywordIndex]].length - 1];
                }
                while (nextBlock) {
                    const isDifferentSection = nextBlock.containerWidget instanceof BodyWidget && lastBlock.containerWidget instanceof BodyWidget && nextBlock.containerWidget.sectionIndex !== lastBlock.containerWidget.sectionIndex;
                    if (isDifferentSection) {
                        section = this.createSection(nextBlock.containerWidget as BlockContainer);
                        this.document[sectionsProperty[this.keywordIndex]].push(section);
                        let paragraph: any = this.createParagraph(nextBlock as ParagraphWidget);
                        section[blocksProperty[this.keywordIndex]].push(paragraph);
                        lastBlock = nextBlock;
                        nextBlock = this.writeParagraph(lastBlock as ParagraphWidget, paragraph, section[blocksProperty[this.keywordIndex]], line.indexInOwner, startOffset);
                        continue;
                    }
                    lastBlock = nextBlock;
                    if (this.owner.documentHelper.isCopying && nextBlock instanceof ParagraphWidget && !isNullOrUndefined(nextBlock.contentControlProperties) && nextBlock === endPara && this.endOffset !== paraEndOffset + 1) {
                        this.isContentControl = true;
                        let paragraph: any = this.createParagraph(nextBlock);
                        section[blocksProperty[this.keywordIndex]].push(paragraph);
                        const offset: number = !nextBlock.isEmpty() ? this.owner.selection.getNextValidOffset(nextBlock.firstChild as LineWidget, 0) : 0;
                        nextBlock = this.writeParagraph(nextBlock, paragraph, section[blocksProperty[this.keywordIndex]], 0, offset);
                        this.isContentControl = false;
                    } else {
                        nextBlock = this.writeBlock(nextBlock, 0, section[blocksProperty[this.keywordIndex]]);
                    }
                    if (this.isPartialExport && isNullOrUndefined(nextBlock)) {
                        nextBlock = this.getNextBlock(nextBlock, lastBlock);
                        section = this.document[sectionsProperty[this.keywordIndex]][this.document[sectionsProperty[this.keywordIndex]].length - 1];
                    }
                }
                // Todo:continue in next section
            } else {
                // Specially handled for nested table cases
                // selection start inside table and end in paragraph outside table
                if (isNullOrUndefined(endCell) && startCell.ownerTable.associatedCell) {
                    let startTable: TableWidget = startCell.getContainerTable();
                    let lastRow: TableRowWidget = startTable.childWidgets[startTable.childWidgets.length - 1] as TableRowWidget;
                    let endCell: TableCellWidget = lastRow.childWidgets[lastRow.childWidgets.length - 1] as TableCellWidget;
                    if (endCell.ownerTable !== startCell.ownerTable && startCell.ownerTable.associatedCell
                        && (startCell.ownerTable.associatedCell.childWidgets.indexOf(startCell.ownerTable) === 0)) {
                        while (startCell.ownerTable !== endCell.ownerTable) {
                            startCell = startCell.ownerTable.associatedCell;
                        }
                    }
                    this.endColumnIndex = endCell.columnIndex + endCell.cellFormat.columnSpan;
                    this.startColumnIndex = startCell.columnIndex;
                }
                let table: any = this.createTable(startCell.ownerTable);
                section[blocksProperty[this.keywordIndex]].push(table);
                let lastBlock: BlockWidget = startCell.ownerTable;
                nextBlock = this.writeTable(startCell.ownerTable, table, startCell.ownerRow.indexInOwner, section[blocksProperty[this.keywordIndex]]);
                if (this.isPartialExport) {
                    nextBlock = this.getNextBlock(nextBlock, lastBlock);
                    section = this.document[sectionsProperty[this.keywordIndex]][this.document[sectionsProperty[this.keywordIndex]].length - 1];
                }
                while (nextBlock) {
                    const isDifferentSection = nextBlock.containerWidget instanceof BodyWidget && lastBlock.containerWidget instanceof BodyWidget && nextBlock.containerWidget.sectionIndex !== lastBlock.containerWidget.sectionIndex;
                    if (isDifferentSection) {
                        section = this.createSection(nextBlock.containerWidget as BlockContainer);
                        this.document[sectionsProperty[this.keywordIndex]].push(section);
                        let paragraph: any = this.createParagraph(nextBlock as ParagraphWidget);
                        section[blocksProperty[this.keywordIndex]].push(paragraph);
                        lastBlock = nextBlock;
                        nextBlock = this.writeParagraph(lastBlock as ParagraphWidget, paragraph, section[blocksProperty[this.keywordIndex]], line.indexInOwner, startOffset);
                        continue;
                    }
                    lastBlock = nextBlock;
                    nextBlock = this.writeBlock(nextBlock, 0, section[blocksProperty[this.keywordIndex]]);
                    if (this.isPartialExport) {
                        nextBlock = this.getNextBlock(nextBlock, lastBlock);
                        section = this.document[sectionsProperty[this.keywordIndex]][this.document[sectionsProperty[this.keywordIndex]].length - 1];
                    }
                }
            }
        } else {
            this.isExport = true;
            if (this.docxRenderer.pages.length > 0) {
                let page: Page = this.docxRenderer.pages[0];
                this.writePage(page, false);
            } else {
                this.serializeMinimal();
            }
        }
        this.document[backgroundProperty[this.keywordIndex]]={[colorProperty[this.keywordIndex]]:this.docxRenderer.backgroundColor};
        this.writeStyles(this.documentHelper);
        this.writeLists(this.documentHelper);
        this.writeComments(this.documentHelper);
        this.writeRevisions(this.documentHelper);
        this.writeCustomXml(this.documentHelper);
        this.writeImages(this.documentHelper);
        this.footnotes(this.documentHelper);
        this.endnotes(this.documentHelper);
        let doc: Document = this.document;
        this.clear();
        return doc;
    }
    private isContentControlInSelection(paragraph: ParagraphWidget): boolean {
        const contentControls: ContentControl[] = this.owner.documentHelper.owner.docxRenderer.contentControlCollection;
        if (isNullOrUndefined(contentControls) || contentControls.length === 0) {
            return false;
        }
        const child: LineWidget = paragraph.childWidgets[0] as LineWidget;
        if (!child.children || child.children.length === 0) {
            return false;
        }
        for (let i: number = 0; i < child.children.length; i++) {
            const element: ElementBox = child.children[i];
            if (element instanceof ContentControl) {
                const contentControlStart: ContentControl = element;
                const contentControlEnd: ContentControl = contentControlStart.reference as ContentControl;
                if (!isNullOrUndefined(contentControlStart) && !isNullOrUndefined(contentControlEnd)) {
                    if (this.owner.selection.isElementInSelection(contentControlStart, false)
                        && this.owner.selection.isElementInSelection(contentControlEnd, true)) {
                        return true;
                    }
                }
            }
        }
        return false;
    }
    private serializeMinimal(): void {
        let section: any = {};
        section[sectionFormatProperty[this.keywordIndex]] = {};
        section[blocksProperty[this.keywordIndex]] = [];
        let paragraph: any = {};
        paragraph[inlinesProperty[this.keywordIndex]] = [];
        section[blocksProperty[this.keywordIndex]].push(paragraph);
        section[headersFootersProperty[this.keywordIndex]] = {};
        this.document[sectionsProperty[this.keywordIndex]].push(section);
    }

    private getNextBlock(nextBlock: BlockWidget, lastBlock: BlockWidget): BlockWidget {
        if (isNullOrUndefined(nextBlock) && this.isPartialExport && this.endBlock
            && !this.endBlock.equals(lastBlock)) {
            nextBlock = lastBlock.getSplitWidgets().pop().nextRenderedWidget as BlockWidget;
            if (nextBlock && lastBlock.bodyWidget.index !== nextBlock.bodyWidget.index) {
                let section: any = this.createSection(nextBlock.bodyWidget as BlockContainer);
                this.document[sectionsProperty[this.keywordIndex]].push(section);
            } else {
                nextBlock = undefined;
            }
        }
        return nextBlock;
    }
    /**
     * @private
     */
    public Initialize(): void {
        this.lists = [];
        this.images = [];
        this.document = {};
        this.document.optimizeSfdt = this.owner.documentEditorSettings.optimizeSfdt;
        this.document[allowHyphensInBookmarkNamesProperty[this.keywordIndex]] = this.owner.documentEditorSettings.allowHyphensInBookmarkNames;
        this.document[sectionsProperty[this.keywordIndex]] = [];
        this.document[characterFormatProperty[this.keywordIndex]] = this.writeCharacterFormat(this.docxRenderer.characterFormat, this.keywordIndex);
        this.document[paragraphFormatProperty[this.keywordIndex]] = this.writeParagraphFormat(this.docxRenderer.paragraphFormat, this.keywordIndex);
        if (!isNullOrUndefined(this.docxRenderer.fontSubstitutionTable)) {
            this.document[fontSubstitutionTableProperty[this.keywordIndex]] = this.writeFontSubsitutionTable(this.documentHelper);
        }
        this.document[themeFontLanguagesProperty[this.keywordIndex]] = this.writeCharacterFormat(this.docxRenderer.themeFontLanguage, this.keywordIndex);
        this.document[defaultTabWidthProperty[this.keywordIndex]] = this.docxRenderer.defaultTabWidth;
        this.document[trackChangesProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(this.owner.enableTrackChanges, this.keywordIndex);
        this.document[enforcementProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(this.docxRenderer.isDocumentProtected, this.keywordIndex);
        this.document[hashValueProperty[this.keywordIndex]] = this.docxRenderer.hashValue;
        this.document[saltValueProperty[this.keywordIndex]] = this.docxRenderer.saltValue;
        this.document[cryptAlgorithmSidProperty[this.keywordIndex]] = this.docxRenderer.cryptAlgorithmSid;
        this.document[cryptAlgorithmTypeProperty[this.keywordIndex]] = this.docxRenderer.cryptAlgorithmType;
        this.document[cryptAlgorithmClassProperty[this.keywordIndex]] = this.docxRenderer.cryptAlgorithmClass;
        this.document[formattingProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(this.docxRenderer.restrictFormatting, this.keywordIndex);
        this.document[protectionTypeProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getProtectionTypeEnumValue(this.docxRenderer.protectionType) : this.docxRenderer.protectionType;
        this.document[doNotUseHTMLParagraphAutoSpacingProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(this.docxRenderer.dontUseHtmlParagraphAutoSpacing, this.keywordIndex);
        this.document[formFieldShadingProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(this.owner.documentEditorSettings.formFieldSettings.applyShading, this.keywordIndex);
        this.document[compatibilityModeProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getCompatibilityModeEnumValue(this.docxRenderer.compatibilityMode) : this.docxRenderer.compatibilityMode;
        this.document[allowSpaceOfSameStyleInTableProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(this.docxRenderer.allowSpaceOfSameStyleInTable, this.keywordIndex);
        if (this.docxRenderer.hasThemes) {
            this.document[themesProperty[this.keywordIndex]] = this.writeThemes(this.docxRenderer.themes);
        }
    }
    private writeFontSubsitutionTable(documentHelper: DocumentHelper): any {
        let fontSubstitutionTable: any = {};
        for (let i: number = 0; i < this.docxRenderer.fontSubstitutionTable.length; i++) {    
            let key: string = this.docxRenderer.fontSubstitutionTable.keys[i];
            fontSubstitutionTable[key] = this.docxRenderer.fontSubstitutionTable.get(key);
        }
        return fontSubstitutionTable;
    }
    /**
     * @private
     */
    public writePage(page: Page, spellChecker: boolean): any {
        this.skipExporting = spellChecker;
        if (page.bodyWidgets.length > 0) {
            let nextBlock: BodyWidget = page.bodyWidgets[0];
            do {
                nextBlock = this.writeBodyWidget(nextBlock, 0);
            } while (!isNullOrUndefined(nextBlock));
        }
        this.skipExporting = false;
        return this.document;
    }
    private writeBodyWidget(bodyWidget: BodyWidget, index: number): BodyWidget {
        if (!(bodyWidget instanceof BodyWidget)) {
            return undefined;
        }
        let section: any = this.createSection(bodyWidget);
        this.document[sectionsProperty[this.keywordIndex]].push(section);
        this.writeHeaderFooters(this.docxRenderer.headersFooters[bodyWidget.index], section);
        let firstBlock: BlockWidget = bodyWidget.childWidgets[index] as BlockWidget;
        if (isNullOrUndefined(firstBlock) && bodyWidget.nextRenderedWidget) {
            firstBlock = bodyWidget.nextRenderedWidget.childWidgets[index] as BlockWidget;
        }
        do {
            firstBlock = this.writeBlock(firstBlock as BlockWidget, 0, section[blocksProperty[this.keywordIndex]]);
        } while (firstBlock);
        let next: BodyWidget = bodyWidget;
        do {
            bodyWidget = next;
            next = next.nextRenderedWidget as BodyWidget;
            if (isNullOrUndefined(next) && !isNullOrUndefined(bodyWidget.page.nextPage) && !isNullOrUndefined(bodyWidget.page.nextPage)) {
                next = bodyWidget.page.nextPage.bodyWidgets[0];
            }
        } while (next instanceof BodyWidget && next.index === bodyWidget.index);
        // While importing, If the last paragraph is empty and the section break is present, then the empty paragraph is removed. So, added the empty paragraph at the end of the section while exporting.
        // let islastEmptyParagraph: boolean;
        // if (!isNullOrUndefined(bodyWidget.lastChild) && bodyWidget.lastChild instanceof ParagraphWidget) {
        //     islastEmptyParagraph = (bodyWidget.lastChild as ParagraphWidget).isEmpty();
        //     if (bodyWidget.lastChild.isSectionBreak && !isNullOrUndefined(bodyWidget.lastChild.previousRenderedWidget) && bodyWidget.lastChild.previousRenderedWidget instanceof TableWidget) {
        //         islastEmptyParagraph = false;
        //     }
        // } 
        // if (!isNullOrUndefined(next) && next instanceof BodyWidget && bodyWidget.sectionIndex !== next.sectionIndex && islastEmptyParagraph) {
        //     var paragraph = {};
        //     paragraph[inlinesProperty[this.keywordIndex]] = [];
        //     section[blocksProperty[this.keywordIndex]].push(paragraph);
        // }
        if (!isNullOrUndefined(bodyWidget.lastChild) && bodyWidget.lastChild instanceof ParagraphWidget
            && isNullOrUndefined(bodyWidget.page.nextPage)
            && this.isExport && bodyWidget.lastChild.paragraphFormat.listFormat.listId === -1
            && !this.isContentControl) {
            this.document[lastParagraphMarkCopiedProperty[this.keywordIndex]] = true;
        }
        return next;
    }
    private writeHeaderFooters(hfs: HeaderFooters, section: any): void {
        if (isNullOrUndefined(hfs)) {
            return;
        }
        let headersFooters: any = section[headersFootersProperty[this.keywordIndex]];
        if (!(isNullOrUndefined(hfs[0]) || hfs[0].isEmpty)) {
            headersFooters[headerProperty[this.keywordIndex]] = this.writeHeaderFooter(hfs[0]);
            if (JSON.stringify(headersFooters[headerProperty[this.keywordIndex]]) == "{}") {
                delete headersFooters[headerProperty[this.keywordIndex]];
            }
        }
        if (!(isNullOrUndefined(hfs[1]) || hfs[1].isEmpty)) {
            headersFooters[footerProperty[this.keywordIndex]] = this.writeHeaderFooter(hfs[1]);
            if (JSON.stringify(headersFooters[footerProperty[this.keywordIndex]]) == "{}") {
                delete headersFooters[footerProperty[this.keywordIndex]];
            }
        }
        if (!(isNullOrUndefined(hfs[2]) || hfs[2].isEmpty)) {
            headersFooters[evenHeaderProperty[this.keywordIndex]] = this.writeHeaderFooter(hfs[2]);
            if (JSON.stringify(headersFooters[evenHeaderProperty[this.keywordIndex]]) == "{}") {
                delete headersFooters[evenHeaderProperty[this.keywordIndex]];
            }
        }
        if (!(isNullOrUndefined(hfs[3]) || hfs[3].isEmpty)) {
            headersFooters[evenFooterProperty[this.keywordIndex]] = this.writeHeaderFooter(hfs[3]);
            if (JSON.stringify(headersFooters[evenFooterProperty[this.keywordIndex]]) == "{}") {
                delete headersFooters[evenFooterProperty[this.keywordIndex]];
            }
        }
        if (!(isNullOrUndefined(hfs[4]) || hfs[4].isEmpty)) {
            headersFooters[firstPageHeaderProperty[this.keywordIndex]] = this.writeHeaderFooter(hfs[4]);
            if (JSON.stringify(headersFooters[firstPageHeaderProperty[this.keywordIndex]]) == "{}") {
                delete headersFooters[firstPageHeaderProperty[this.keywordIndex]];
            }
        }
        if (!(isNullOrUndefined(hfs[5]) || hfs[5].isEmpty)) {
            headersFooters[firstPageFooterProperty[this.keywordIndex]] = this.writeHeaderFooter(hfs[5]);
            if (JSON.stringify(headersFooters[firstPageFooterProperty[this.keywordIndex]]) == "{}") {
                delete headersFooters[firstPageFooterProperty[this.keywordIndex]];
            }
        }
    }
    private writeHeaderFooter(widget: HeaderFooterWidget): any {
        if (isNullOrUndefined(widget) || widget.isEmpty) {
            return undefined;
        }
        let headerFooter: any = {};
        if (widget && widget.childWidgets && widget.childWidgets.length > 0) {
            headerFooter[blocksProperty[this.keywordIndex]] = [];
            let firstBlock: BlockWidget = widget.firstChild as BlockWidget;
            do {
                firstBlock = this.writeBlock(firstBlock, 0, headerFooter[blocksProperty[this.keywordIndex]]);
            } while (firstBlock);
        }
        return headerFooter;
    }
    private createSection(bodyWidget: BlockContainer): any {
        let section: any = {};
        section[sectionFormatProperty[this.keywordIndex]] = {};
        section[sectionFormatProperty[this.keywordIndex]] = this.writeSectionFormat(bodyWidget.sectionFormat, section[sectionFormatProperty[this.keywordIndex]], this.keywordIndex);
        section[blocksProperty[this.keywordIndex]] = [];
        section[headersFootersProperty[this.keywordIndex]] = {};
        return section;
    }

    /**
     * @private
     */
    public writeSectionFormat(sectionFormat: WSectionFormat, section: any, keywordIndex: number): any {
        if (this.skipExporting) {
            return section;
        }
        section[pageWidthProperty[keywordIndex]] = sectionFormat.pageWidth;
        section[pageHeightProperty[keywordIndex]] = sectionFormat.pageHeight;
        section[leftMarginProperty[keywordIndex]] = sectionFormat.leftMargin;
        section[rightMarginProperty[keywordIndex]] = sectionFormat.rightMargin;
        section[topMarginProperty[keywordIndex]] = sectionFormat.topMargin;
        section[bottomMarginProperty[keywordIndex]] = sectionFormat.bottomMargin;
        section[headerDistanceProperty[keywordIndex]] = sectionFormat.headerDistance;
        section[footerDistanceProperty[keywordIndex]] = sectionFormat.footerDistance;
        section[differentFirstPageProperty[keywordIndex]] = HelperMethods.getBoolInfo(sectionFormat.differentFirstPage, keywordIndex);
        section[differentOddAndEvenPagesProperty[keywordIndex]] = HelperMethods.getBoolInfo(sectionFormat.differentOddAndEvenPages, keywordIndex);
        section[bidiProperty[keywordIndex]] = HelperMethods.getBoolInfo(sectionFormat.bidi, keywordIndex);
        if (!isNullOrUndefined(sectionFormat.breakCode)) {
            section[breakCodeProperty[keywordIndex]] = sectionFormat.breakCode;
        }
        if (sectionFormat.restartPageNumbering) {
            section[restartPageNumberingProperty[keywordIndex]] = HelperMethods.getBoolInfo(sectionFormat.restartPageNumbering, keywordIndex);
            section[pageStartingNumberProperty[keywordIndex]] = sectionFormat.pageStartingNumber;
        }

        section[endnoteNumberFormatProperty[keywordIndex]] = keywordIndex == 1 ? this.getFootEndNoteNumberFormatEnumValue(sectionFormat.endnoteNumberFormat) : sectionFormat.endnoteNumberFormat;
        section[footNoteNumberFormatProperty[keywordIndex]] = keywordIndex == 1 ? this.getFootEndNoteNumberFormatEnumValue(sectionFormat.footNoteNumberFormat) : sectionFormat.footNoteNumberFormat;
        section[restartIndexForFootnotesProperty[keywordIndex]] = keywordIndex == 1 ? this.getFootnoteRestartIndexEnumValue(sectionFormat.restartIndexForFootnotes) : sectionFormat.restartIndexForFootnotes;
        section[restartIndexForEndnotesProperty[keywordIndex]] = keywordIndex == 1 ? this.getFootnoteRestartIndexEnumValue(sectionFormat.restartIndexForEndnotes) : sectionFormat.restartIndexForEndnotes;
        section[initialFootNoteNumberProperty[keywordIndex]] = sectionFormat.initialFootNoteNumber;
        section[initialEndNoteNumberProperty[keywordIndex]] = sectionFormat.initialEndNoteNumber;

        if(!isNullOrUndefined(sectionFormat.pageNumberStyle)) {
            section[pageNumberStyleProperty[keywordIndex]] = sectionFormat.pageNumberStyle;
        }
        if(!isNullOrUndefined(sectionFormat.columns) && !isNullOrUndefined(sectionFormat.numberOfColumns && sectionFormat.numberOfColumns > 1 )) {
            let cols: WColumnFormat[] = sectionFormat.columns;
            section[numberOfColumnsProperty[keywordIndex]] = sectionFormat.numberOfColumns;
            section[equalWidthProperty[keywordIndex]] = HelperMethods.getBoolInfo(sectionFormat.equalWidth, keywordIndex);
            section[lineBetweenColumnsProperty[keywordIndex]] = HelperMethods.getBoolInfo(sectionFormat.lineBetweenColumns, keywordIndex);
            section[columnsProperty[keywordIndex]] = [];
            for (let i: number = 0; i < cols.length; i++) {
                let newCol: any = {};
                newCol[widthProperty[keywordIndex]] = HelperMethods.convertPixelToPoint(cols[i].width as number);
                newCol[spaceProperty[keywordIndex]] = HelperMethods.convertPixelToPoint(cols[i].space as number);
                section[columnsProperty[keywordIndex]].push(newCol);
            }
        }
        return section;
    }

    private writeBlock(widget: BlockWidget, index: number, blocks: any): BlockWidget {
        if (!(widget instanceof BlockWidget)) {
            return undefined;
        }

        //Export block content control       
        if (widget.hasOwnProperty('contentControlProperties') && widget.contentControlProperties && widget.contentControlProperties.type !== 'BuildingBlockGallery' && (!this.owner.documentHelper.isCopying || this.isContentControlInSelection(widget as ParagraphWidget))) {
            let block: any = this.blockContentControl(widget);
            this.blockContent = false;
            if (!isNullOrUndefined(block) && (this.isBlockClosed || !this.nestedBlockContent)) {
                this.nestedBlockEnabled = false;
                blocks.push(block);
                this.blocks = [];
            }
            return this.nextBlock;
        } else if (widget instanceof ParagraphWidget) {
            let paragraph: any = this.createParagraph(widget);
            blocks.push(paragraph);
            return this.writeParagraph(widget, paragraph, blocks);
        } else {
            let tableWidget: TableWidget = widget as TableWidget;
            if (tableWidget.hasOwnProperty('contentControlProperties') && tableWidget.contentControlProperties && tableWidget.contentControlProperties.type !== 'BuildingBlockGallery') {
                let block: any = this.tableContentControl(tableWidget);
                if (!isNullOrUndefined(block) && this.isBlockClosed) {
                    blocks.push(block);
                }
                return this.nextBlock;
            }
            let table: any = this.createTable(tableWidget);
            blocks.push(table);
            return this.writeTable(tableWidget, table, 0, blocks);
        }
    }
    // private writeParagraphs(widget: ParagraphWidget): any {
    //     let blocks: any = this.blocks;
    //     let child: LineWidget = widget.childWidgets[0] as LineWidget;
    //     let firstElement: ElementBox = child.children[0];
    //     let secondElement: ElementBox = child.children[1];
    //     if (firstElement instanceof ListTextElementBox || secondElement instanceof ListTextElementBox) {
    //         firstElement = child.children[2];
    //         secondElement = child.children[3];
    //     }
    //     if (this.nestedBlockEnabled) {
    //         blocks = [];
    //     }
    //     if ((firstElement instanceof ContentControl && secondElement instanceof ContentControl && !this.nestedBlockContent) || (this.blockContent && firstElement instanceof ContentControl && !this.nestedBlockContent)) {
    //         let nestedBlocks: boolean = false;
    //         if (secondElement instanceof ContentControl) {
    //             if ((secondElement as ContentControl).contentControlWidgetType === 'Block') {
    //                 nestedBlocks = true;
    //             }
    //         }
    //         if ((nestedBlocks || (this.blockContent && firstElement instanceof ContentControl && !this.nestedBlockContent && (firstElement as ContentControl).type === 0 && secondElement instanceof ContentControl && (firstElement as ContentControl).contentControlWidgetType === 'Block'))) {
    //             this.nestedBlockContent = true;
    //             this.nestedBlockEnabled = true;
    //             let block: any = this.blockContentControl(widget);
    //             if (!isNullOrUndefined(block)) {
    //                 this.blocks.push(block);
    //             }
    //         } else if(this.blocks.length > 0 &&  (firstElement instanceof ContentControl)&& (firstElement as ContentControl).contentControlWidgetType === 'Block') {
    //               this.nestedBlockContent = true;
    //             this.nestedBlockEnabled = true;
    //             let block: any = this.blockContentControl(widget);
    //             if (!isNullOrUndefined(block)) {
    //                 this.blocks.push(block);
    //             }

    //         }else {
    //             let paragraph: any = this.createParagraph(widget);
    //             blocks.push(paragraph);
    //             this.nextBlock = this.writeParagraph(widget, paragraph, blocks);
    //         }
    //     } else {
    //         let paragraph: any = this.createParagraph(widget);
    //         blocks.push(paragraph);
    //         this.nextBlock = this.writeParagraph(widget, paragraph, blocks);
    //     }
    //     if (!this.nestedBlockContent && this.nestedBlockEnabled) {
    //         this.nestedBlockEnabled = false;
    //     }
    //     return blocks;
    // }
    /**
     * @private
     */
    public contentControlProperty(contentControlPropertie: ContentControlProperties, keywordIndex?: number): any {
        if (isNullOrUndefined(contentControlPropertie)) {
            return {};
        }
        if (isNullOrUndefined(keywordIndex)) {
            keywordIndex = this.keywordIndex;
        }
        let contentControlProperties: any = {};
        let contentControlListItems: any = [];
        contentControlProperties[lockContentControlProperty[keywordIndex]] = HelperMethods.getBoolInfo(contentControlPropertie.lockContentControl, keywordIndex);
        contentControlProperties[lockContentsProperty[keywordIndex]] = HelperMethods.getBoolInfo(contentControlPropertie.lockContents, keywordIndex);
        contentControlProperties[tagProperty[keywordIndex]] = contentControlPropertie.tag;
        contentControlProperties[colorProperty[keywordIndex]] = contentControlPropertie.color;
        contentControlProperties[titleProperty[keywordIndex]] = contentControlPropertie.title;
        if (!isNullOrUndefined(contentControlPropertie.appearance)) {
            contentControlProperties[appearanceProperty[keywordIndex]] = keywordIndex == 1 ? this.getContentControlAppearanceEnumValue(contentControlPropertie.appearance) : contentControlPropertie.appearance;
        }
        contentControlProperties[typeProperty[keywordIndex]] = keywordIndex == 1 ? this.getContentControlTypeEnumValue(contentControlPropertie.type) : contentControlPropertie.type;
        contentControlProperties[hasPlaceHolderTextProperty[keywordIndex]] = HelperMethods.getBoolInfo(contentControlPropertie.hasPlaceHolderText, keywordIndex);
        contentControlProperties[multiLineProperty[keywordIndex]] = HelperMethods.getBoolInfo(contentControlPropertie.multiline, keywordIndex);
        contentControlProperties[isTemporaryProperty[keywordIndex]] = HelperMethods.getBoolInfo(contentControlPropertie.isTemporary, keywordIndex);
        if (!isNullOrUndefined(contentControlPropertie.isChecked)) {
            contentControlProperties[isCheckedProperty[keywordIndex]] = HelperMethods.getBoolInfo(contentControlPropertie.isChecked, keywordIndex);
        }
        if (!isNullOrUndefined(contentControlPropertie.uncheckedState)) {
            contentControlProperties[uncheckedStateProperty[keywordIndex]] = this.tounCheckedState(contentControlPropertie.uncheckedState);
        }
        if (!isNullOrUndefined(contentControlPropertie.checkedState)) {
            contentControlProperties[checkedStateProperty[keywordIndex]] = this.toCheckedState(contentControlPropertie.checkedState);
        }
        if (!isNullOrUndefined(contentControlPropertie.dateCalendarType)) {
            contentControlProperties[dateCalendarTypeProperty[keywordIndex]] = keywordIndex == 1 ? this.getDateCalendarTypeEnumValue(contentControlPropertie.dateCalendarType) : contentControlPropertie.dateCalendarType;
        }
        if (!isNullOrUndefined(contentControlPropertie.dateStorageFormat)) {
            contentControlProperties[dateStorageFormatProperty[keywordIndex]] = keywordIndex == 1 ? this.getDateStorageFormatEnumValue(contentControlPropertie.dateStorageFormat) : contentControlPropertie.dateStorageFormat;
        }
        if (!isNullOrUndefined(contentControlPropertie.dateDisplayLocale)) {
            contentControlProperties[dateDisplayLocaleProperty[keywordIndex]] = contentControlPropertie.dateDisplayLocale;
        }
        if (!isNullOrUndefined(contentControlPropertie.dateDisplayFormat)) {
            contentControlProperties[dateDisplayFormatProperty[keywordIndex]] = contentControlPropertie.dateDisplayFormat;
        }
        if (!isNullOrUndefined(contentControlPropertie.xmlMapping)) {
            let xmlMapping: any = {};
            let customXmlPart: any = {};
            xmlMapping[isMappedProperty[keywordIndex]] = HelperMethods.getBoolInfo(contentControlPropertie.xmlMapping.isMapped, keywordIndex);
            xmlMapping[isWordMlProperty[keywordIndex]] = HelperMethods.getBoolInfo(contentControlPropertie.xmlMapping.isWordMl, keywordIndex);
            if (!isNullOrUndefined(contentControlPropertie.xmlMapping.prefixMapping)) {
                xmlMapping[prefixMappingProperty[keywordIndex]] = contentControlPropertie.xmlMapping.prefixMapping;
            }
            xmlMapping[xPathProperty[keywordIndex]] = contentControlPropertie.xmlMapping.xPath;
            xmlMapping[storeItemIdProperty[keywordIndex]] = contentControlPropertie.xmlMapping.storeItemId;
            if (!isNullOrUndefined(contentControlPropertie.xmlMapping.customXmlPart)) {
                customXmlPart[idProperty[keywordIndex]] = contentControlPropertie.xmlMapping.customXmlPart.id;
                customXmlPart[xmlProperty[keywordIndex]] = contentControlPropertie.xmlMapping.customXmlPart.xml;
                xmlMapping[customXmlPartProperty[keywordIndex]] = customXmlPart;
            }
            contentControlProperties[xmlMappingProperty[keywordIndex]] = xmlMapping;
        }
        if (!isNullOrUndefined(contentControlPropertie.characterFormat)) {
            contentControlProperties[characterFormatProperty[keywordIndex]] = this.writeCharacterFormat(contentControlPropertie.characterFormat, keywordIndex);
        }
        if (!isNullOrUndefined(contentControlPropertie.contentControlListItems)) {
            for (let i: number = 0; i < contentControlPropertie.contentControlListItems.length; i++) {
                let listItems: any = {};
                listItems[displayTextProperty[keywordIndex]] = contentControlPropertie.contentControlListItems[i].displayText;
                listItems[valueProperty[keywordIndex]] = contentControlPropertie.contentControlListItems[i].value;
                contentControlListItems.push(listItems);
            }
        }
        contentControlProperties[contentControlListItemsProperty[keywordIndex]] = contentControlListItems;
        return contentControlProperties;
    }
    private tounCheckedState(state: any): any {
        let unCheckedState: any = {};
        unCheckedState[fontProperty[this.keywordIndex]] = state.font;
        unCheckedState[valueProperty[this.keywordIndex]] = state.value;
        return unCheckedState;
    }
    private toCheckedState(state: any): any {
        let checkedState: any = {};
        checkedState[fontProperty[this.keywordIndex]] = state.font;
        checkedState[valueProperty[this.keywordIndex]] = state.value;
        return checkedState;
    }
    private blockContentControl(widget: BlockWidget): any {
        let block: any = {};
        if (widget.childWidgets.length === 0) {
            this.nextBlock = widget.nextWidget;
            return undefined;
        }

        let contentControlBlocks: any[] = [];
        let currentWidget: BlockWidget = widget;
        let mainContentControlProps: ContentControlProperties = widget.contentControlProperties;

        // Process all consecutive paragraphs with the same main content control
        while (currentWidget && this.hasSameContentControlProperties(mainContentControlProps, currentWidget.contentControlProperties)) {

            // Check if this paragraph has a nested block content control
            let nestedContentControlProps: ContentControlProperties = this.getNestedContentControlProperties(currentWidget);

            if (nestedContentControlProps &&
                !this.hasSameContentControlProperties(mainContentControlProps, nestedContentControlProps)) {

                // Start collecting nested blocks
                let nestedContentControlBlocks: any[] = [];
                let nestedWidget = currentWidget;

                while (nestedWidget &&
                    this.hasSameContentControlProperties(nestedContentControlProps, this.getNestedContentControlProperties(nestedWidget))) {

                    if (nestedWidget instanceof ParagraphWidget) {
                        let para = this.createParagraph(nestedWidget);
                        nestedContentControlBlocks.push(para);
                        this.nextBlock = this.writeParagraph(nestedWidget, para, []);
                    } else {
                        let table = this.createTable(nestedWidget as TableWidget);                        
                        nestedContentControlBlocks.push(table);
                        this.nextBlock = this.writeTable(nestedWidget as TableWidget, table, 0, nestedContentControlBlocks);
                    }

                    nestedWidget = this.nextBlock;
                }

                // Wrap nested blocks into nested content control object
                let nestedBlock: any = {};
                nestedBlock[blocksProperty[this.keywordIndex]] = nestedContentControlBlocks;
                nestedBlock[contentControlPropertiesProperty[this.keywordIndex]] = this.contentControlProperty(nestedContentControlProps);
                contentControlBlocks.push(nestedBlock);

                // Move currentWidget forward to continue processing remaining blocks
                currentWidget = nestedWidget;
                continue; // continue outer loop
            } else {
                if (currentWidget instanceof ParagraphWidget) {
                    // Regular paragraph within the main content control
                    let paragraph: any = this.createParagraph(currentWidget);
                    contentControlBlocks.push(paragraph);
                    this.nextBlock = this.writeParagraph(currentWidget, paragraph, []);
                } else {
                    let table: any = this.createTable(currentWidget as TableWidget);
                    contentControlBlocks.push(table);
                    this.nextBlock = this.writeTable(currentWidget as TableWidget, table, 0, contentControlBlocks);
                }
            }

            currentWidget = this.nextBlock;
        }

        // Create the main content control block
        block[blocksProperty[this.keywordIndex]] = contentControlBlocks;
        block[contentControlPropertiesProperty[this.keywordIndex]] = this.contentControlProperty(widget.contentControlProperties);
        block[isInsertRevisionProperty[this.keywordIndex]] = this.isInsertRevision;
        block[isDeleteRevisionProperty[this.keywordIndex]] = this.isDeleteRevision;
        block[authorNameProperty[this.keywordIndex]] = this.authorName;
        block[revDateTimeProperty[this.keywordIndex]] = this.revDateTime;
        this.isBlockClosed = true;
        this.nestedBlockContent = false;
        this.nestedBlockEnabled = false;
        this.isInsertRevision = false;
        this.isDeleteRevision = false;
        this.authorName = '';
        this.revDateTime ='';

        return block;
    }

    // Enhanced method to detect nested content controls
    private getNestedContentControlProperties(widget: BlockWidget): any {
        if (!widget.childWidgets || widget.childWidgets.length === 0) {
            return null;
        }
        if (widget instanceof ParagraphWidget) {
            let child: LineWidget = widget.childWidgets[0] as LineWidget;
            if (!child.children || child.children.length === 0) {
                return null;
            }

            // Look for ContentControl elements that are block-level
            for (let i = 0; i < child.children.length; i++) {
                let element = child.children[i];
                if (element instanceof ContentControl &&
                    element.contentControlWidgetType === 'Block' &&
                    element.type === 0) { // Start of content control
                    return element.contentControlProperties;
                }
            }
        }

        // Also check if the paragraph itself has different content control properties
        // that indicate it's a nested content control
        if (widget.contentControlProperties) {
            // Check if this is a different content control from the main one
            let parentWidget: BlockWidget = this.findParentContentControlWidget(widget);
            if (parentWidget && parentWidget.contentControlProperties &&
                !this.hasSameContentControlProperties(widget.contentControlProperties, parentWidget.contentControlProperties)) {
                return widget.contentControlProperties;
            }
        }

        return null;
    }

    // Helper method to find parent content control widget
    private findParentContentControlWidget(widget: BlockWidget): BlockWidget {
        let currentWidget: BlockWidget = widget.previousWidget as BlockWidget;
        while (currentWidget) {
            if (currentWidget.contentControlProperties) {
                return currentWidget;
            }
            currentWidget = currentWidget.previousRenderedWidget as BlockWidget;
        }
        return null;
    }

    // Modified writeParagraphs to work with the enhanced logic
    private writeParagraphs(widget: ParagraphWidget): any {
        let blocks: any = this.blocks;
        let child: LineWidget = widget.childWidgets[0] as LineWidget;
        let firstElement: ElementBox = child.children[0];
        let secondElement: ElementBox = child.children[1];

        if (firstElement instanceof ListTextElementBox || secondElement instanceof ListTextElementBox) {
            firstElement = child.children[2];
            secondElement = child.children[3];
        }

        if (this.nestedBlockEnabled) {
            blocks = [];
        }

        // Check for block content controls
        if ((firstElement instanceof ContentControl && firstElement.contentControlWidgetType === 'Block') ||
            (secondElement instanceof ContentControl && secondElement.contentControlWidgetType === 'Block')) {

            this.nestedBlockContent = true;
            this.nestedBlockEnabled = true;

            let block: any = this.blockContentControl(widget);
            if (!isNullOrUndefined(block)) {
                this.blocks.push(block);
            }
            // } else if (widget.contentControlProperties && !this.isAlreadyProcessingContentControl(widget)) {
            //     // This is the start of a new content control group
            //     this.nestedBlockContent = true;
            //     this.nestedBlockEnabled = true;

            //     let block: any = this.blockContentControl(widget);
            //     if (!isNullOrUndefined(block)) {
            //         this.blocks.push(block);
            //     }
        } else {
            // Regular paragraph processing
            let paragraph: any = this.createParagraph(widget);
            blocks.push(paragraph);
            this.nextBlock = this.writeParagraph(widget, paragraph, blocks);
        }

        if (!this.nestedBlockContent && this.nestedBlockEnabled) {
            this.nestedBlockEnabled = false;
        }

        return blocks;
    }

// private isAlreadyProcessingContentControl(widget: ParagraphWidget): boolean {
//     let prevWidget = widget.previousWidget as ParagraphWidget;
//     if (prevWidget && prevWidget.contentControlProperties && widget.contentControlProperties) {
//         return this.hasSameContentControlProperties(widget.contentControlProperties, prevWidget.contentControlProperties);
//     }
//     return false;
// }

private hasSameContentControlProperties(props1: any, props2: any): boolean {
    if (!props1 || !props2) {
        return false;
    }
    return props1 === props2;
}
    private tableContentControl(tableWidget: TableWidget): any {
        let block: any = {};
        block[blocksProperty[this.keywordIndex]] = this.tableContentControls(tableWidget);
        if (!isNullOrUndefined(this.nextBlock)) {
            if (tableWidget.contentControlProperties === this.nextBlock.contentControlProperties) {
                this.isBlockClosed = false;
                return this.blocks = block[blocksProperty[this.keywordIndex]];
            } else {
                this.isBlockClosed = true;
            }
        }
        block[contentControlPropertiesProperty[this.keywordIndex]] = this.contentControlProperty(tableWidget.contentControlProperties);        
        return block;
    }
    private tableContentControls(tableWidget: TableWidget): any {
        let blocks: any = [];
        if (!this.isBlockClosed) {
            blocks = this.blocks;
        }
        let table: any = this.createTable(tableWidget);
        blocks.push(table);
        this.nextBlock = this.writeTable(tableWidget, table, 0, blocks);
        return blocks;
    }
    private writeParagraph(paragraphWidget: ParagraphWidget, paragraph: any, blocks: any, lineIndex?: number, start?: number): BlockWidget {
        if (isNullOrUndefined(lineIndex)) {
            lineIndex = 0;
        }
        if (isNullOrUndefined(start)) {
            start = 0;
        }
        let next: BlockWidget = paragraphWidget;
        while (next instanceof ParagraphWidget) {
            if (this.writeLines(next, lineIndex, start, paragraph[inlinesProperty[this.keywordIndex]])) {
                if (this.endLine === next.lastChild && this.endOffset === this.owner.selection.getLineLength(next.lastChild as LineWidget) + 1 && next.paragraphFormat.listFormat.listId === -1 && !this.isContentControl) {
                    this.document[lastParagraphMarkCopiedProperty[this.keywordIndex]] = true;
                }
                return undefined;
            }
            lineIndex = 0;
            start = 0;
            paragraphWidget = next;
            next = paragraphWidget.nextSplitWidget as ParagraphWidget;
        }
        next = paragraphWidget.nextRenderedWidget as BlockWidget;
        if (this.documentHelper.owner.layoutType !== 'Continuous' && isNullOrUndefined(next) && paragraphWidget.containerWidget instanceof BodyWidget &&
            !isNullOrUndefined((paragraphWidget.containerWidget as BodyWidget).page) && !isNullOrUndefined((paragraphWidget.containerWidget as BodyWidget).page.nextPage) &&
            !isNullOrUndefined((paragraphWidget.containerWidget as BodyWidget).page.nextPage.bodyWidgets)) {
            next = (paragraphWidget.containerWidget as BodyWidget).page.nextPage.bodyWidgets[0].childWidgets[0] as BlockWidget;
        }
        if (this.isExport) {
            const isSameContainer = next instanceof BlockWidget && paragraphWidget.containerWidget.index === next.containerWidget.index;
            const isTableCell = next instanceof BlockWidget && next.containerWidget instanceof TableCellWidget;
            return (isSameContainer || isTableCell) ? next : undefined;
        } else {
            return next;
        }
    }

    private writeInlines(paragraph: ParagraphWidget, line: LineWidget, inlines: any): void {
        let lineWidget: LineWidget = line;
        let isformField: boolean = false;

        for (let i: number = 0; i < lineWidget.children.length; i++) {
            let element: ElementBox = lineWidget.children[i];

            if (this.isExport && this.checkboxOrDropdown) {
                if (isformField && element instanceof TextElementBox) {
                    continue;
                }
                if (element instanceof FieldElementBox && element.fieldType === 2) {
                    isformField = true;
                }
            }
            if (element instanceof EditRangeStartElementBox && !isNullOrUndefined(this.editRangeCollection) &&
                this.editRangeCollection.indexOf(element) === -1 && !this.isExport) {
                continue;
            }
            if (element instanceof EditRangeEndElementBox && !isNullOrUndefined(this.editRangeCollection) &&
                this.editRangeCollection.indexOf(element.editRangeStart) === -1 && !this.isExport) {
                continue;
            }
            if (element instanceof ListTextElementBox) {
                continue;
            }

            // Footnote: keep as-is, just route push via stack-aware helper
            if (element instanceof FootnoteElementBox) {
                this.AddInlineToBlock(inlines, this.writeInlinesFootNote(element));
                continue;
            }

            // ContentControl handling
            if (element instanceof ContentControl) {
                // Keep existing behavior for Block content controls
                if (element.contentControlWidgetType === 'Block') {
                    this.isInsertRevision = element.isInsertRevision;
                    this.isDeleteRevision = element.isDeleteRevision;
                    this.authorName = element.authorName;
                    this.revDateTime = element.revDateTime;
                    this.writeBlockContentControl(element, line, inlines, i);
                    continue;
                }
                // Inline Content Control: use stack (open/close only; do not change anything else)
                if (element.contentControlWidgetType === 'Inline') {
                    if (element.type === 0) {
                        // start
                        this.inlineContentControls.push({ inlines: [], props: element.contentControlProperties });
                    } else if (element.type === 1) {
                        // end
                        const inlineContentControl: any = this.inlineContentControls.pop();
                        if (inlineContentControl) {
                            const contentControlNode: any = {};
                            contentControlNode[inlinesProperty[this.keywordIndex]] = inlineContentControl.inlines;
                            contentControlNode[contentControlPropertiesProperty[this.keywordIndex]] =
                                this.contentControlProperty(inlineContentControl.props);
                            contentControlNode[isInsertRevisionProperty[this.keywordIndex]] = element.isInsertRevision;
                            contentControlNode[isDeleteRevisionProperty[this.keywordIndex]] = element.isDeleteRevision;
                            contentControlNode[authorNameProperty[this.keywordIndex]] = element.authorName;
                            contentControlNode[revDateTimeProperty[this.keywordIndex]] = element.revDateTime;
                            this.AddInlineToBlock(inlines, contentControlNode);
                        }
                    }
                    continue;
                }
            }

            // Everything else remains the same (text merge or normal inline write)
            if (!this.skipExporting
                && element instanceof TextElementBox
                && !isNullOrUndefined(element.previousNode) && element.previousNode instanceof TextElementBox
                && !(element.previousNode instanceof FootnoteEndnoteMarkerElementBox)
                && !this.isSpecialCharacter(element.text) && !this.isSpecialCharacter(element.previousNode.text)
                && element.previousNode.characterFormat.isEqualFormat(element.characterFormat)
                && element.previousNode.scriptType === element.scriptType
                && element.revisionLength === 0 && element.previousNode.revisionLength === 0) {
                const currentInlines: any = this.getCurrentInlines(inlines); // the only change: write into CC if open
                if (currentInlines.length > 0 && !isNullOrUndefined(currentInlines[currentInlines.length - 1][textProperty[this.keywordIndex]])
                    && (element.previousNode.text.length > 0 && element.previousNode.text[element.previousNode.text.length - 1] !== '-'
                        && element.previousNode.text[element.previousNode.text.length - 1] !== '/')) {
                    let elementText: string = element.text;
                    if (!this.isWriteEndFootNote && (isNullOrUndefined(this.owner.editorModule) || !this.owner.editorModule.isPaste)) {
                        elementText = HelperMethods.removeInvalidXmlChars(elementText);
                    }
                    if (this.isWriteInlinesFootNote && element.indexInOwner === 0 && element.line.indexInOwner === 0
                        && element.paragraph.indexInOwner == 0 && HelperMethods.checkTextFormat(elementText)) {
                        elementText = "\u0002";
                    }
                    if (elementText.indexOf(String.fromCharCode(30)) !== -1) {
                        elementText = elementText.replace(/\u001e/g, '-');
                    } else if (elementText.indexOf(String.fromCharCode(31)) !== -1) {
                        elementText = elementText.replace(/\u001f/g, '');
                    }
                    currentInlines[currentInlines.length - 1][textProperty[this.keywordIndex]] += elementText;
                    // merged, continue
                    continue;
                }
            } else {
                // no-merge or non-text: serialize normally
            }

            let inline: any = this.writeInline(element);
            if (!isNullOrUndefined(inline)) {
                this.AddInlineToBlock(inlines, inline); // route through inline CC if open
            }

            if (this.isExport && element instanceof FieldElementBox && element.fieldType === 1) {
                isformField = false;
                this.checkboxOrDropdown = false;
            }
        }
    }
    private isSpecialCharacter(text: string): boolean {
        const specialChars: string[] = ['\t', '\v', '\f', '\r', String.fromCharCode(14), String.fromCharCode(31), String.fromCharCode(8194)];
        return specialChars.indexOf(text) !== -1;
    }
    /* eslint-disable  */
    private writeInline(element: ElementBox): any {
        let inline: any = {};
        if (element.removedIds.length > 0) {
            for (let i: number = 0; i < element.removedIds.length; i++) {
                element.setRevision(i, this.documentHelper.revisionsInternal.get(element.removedIds[i]));
            }
        }
        inline[characterFormatProperty[this.keywordIndex]] = this.writeCharacterFormat(element.characterFormat, this.keywordIndex);
        if (element instanceof FieldElementBox) {
            inline[fieldTypeProperty[this.keywordIndex]] = element.fieldType;
            if (element.fieldType === 0) {
                inline[hasFieldEndProperty[this.keywordIndex]] = element.hasFieldEnd;
                if (element.formFieldData) {
                    inline[formFieldDataProperty[this.keywordIndex]] = {};
                    inline[formFieldDataProperty[this.keywordIndex]][nameProperty[this.keywordIndex]] = element.formFieldData.name;
                    inline[formFieldDataProperty[this.keywordIndex]][enabledProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.formFieldData.enabled, this.keywordIndex);
                    inline[formFieldDataProperty[this.keywordIndex]][helpTextProperty[this.keywordIndex]] = element.formFieldData.helpText;
                    inline[formFieldDataProperty[this.keywordIndex]][statusTextProperty[this.keywordIndex]] = element.formFieldData.statusText;
                    if (element.formFieldData instanceof TextFormField) {
                        inline[formFieldDataProperty[this.keywordIndex]][textInputProperty[this.keywordIndex]] = {};
                        inline[formFieldDataProperty[this.keywordIndex]][textInputProperty[this.keywordIndex]][typeProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getTextFormFieldTypeEnumValue((element.formFieldData as TextFormField).type) : (element.formFieldData as TextFormField).type;
                        inline[formFieldDataProperty[this.keywordIndex]][textInputProperty[this.keywordIndex]][maxLengthProperty[this.keywordIndex]] = (element.formFieldData as TextFormField).maxLength;
                        inline[formFieldDataProperty[this.keywordIndex]][textInputProperty[this.keywordIndex]][defaultValueProperty[this.keywordIndex]] = (element.formFieldData as TextFormField).defaultValue;
                        inline[formFieldDataProperty[this.keywordIndex]][textInputProperty[this.keywordIndex]][formatProperty[this.keywordIndex]] = this.keywordIndex == 1 && (element.formFieldData as TextFormField).type === 'Text' ? this.getTextFormFieldFormatEnumValue((element.formFieldData as TextFormField).format) : (element.formFieldData as TextFormField).format;
                    } else if (element.formFieldData instanceof CheckBoxFormField) {
                        inline[formFieldDataProperty[this.keywordIndex]][checkBoxProperty[this.keywordIndex]] = {};
                        this.checkboxOrDropdown = true;
                        inline[formFieldDataProperty[this.keywordIndex]][checkBoxProperty[this.keywordIndex]][sizeTypeProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getCheckBoxSizeTypeEnumValue((element.formFieldData as CheckBoxFormField).sizeType) : (element.formFieldData as CheckBoxFormField).sizeType;
                        inline[formFieldDataProperty[this.keywordIndex]][checkBoxProperty[this.keywordIndex]][sizeProperty[this.keywordIndex]] = (element.formFieldData as CheckBoxFormField).size;
                        inline[formFieldDataProperty[this.keywordIndex]][checkBoxProperty[this.keywordIndex]][defaultValueProperty[this.keywordIndex]] = HelperMethods.getBoolInfo((element.formFieldData as CheckBoxFormField).defaultValue, this.keywordIndex);
                        inline[formFieldDataProperty[this.keywordIndex]][checkBoxProperty[this.keywordIndex]][checkedProperty[this.keywordIndex]] = HelperMethods.getBoolInfo((element.formFieldData as CheckBoxFormField).checked, this.keywordIndex);
                    } else {
                        inline[formFieldDataProperty[this.keywordIndex]][dropDownListProperty[this.keywordIndex]] = {};
                        this.checkboxOrDropdown = true;
                        inline[formFieldDataProperty[this.keywordIndex]][dropDownListProperty[this.keywordIndex]][dropDownItemsProperty[this.keywordIndex]] = (element.formFieldData as DropDownFormField).dropdownItems;
                        inline[formFieldDataProperty[this.keywordIndex]][dropDownListProperty[this.keywordIndex]][selectedIndexProperty[this.keywordIndex]] = (element.formFieldData as DropDownFormField).selectedIndex;
                    }
                }
            }
            if (element.fieldCodeType && element.fieldCodeType !== '') {
                inline.fieldCodeType = element.fieldCodeType;
            }
        } else if (element instanceof ChartElementBox) {
            this.writeChart(element, inline);
        } else if (element instanceof ImageElementBox) {
            inline = this.writeImage(element);
        } else if (element instanceof BookmarkElementBox) {
            inline[bookmarkTypeProperty[this.keywordIndex]] = element.bookmarkType;
            if (!isNullOrUndefined(this.documentHelper.owner) && !this.documentHelper.owner.documentEditorSettings.allowHyphensInBookmarkNames) {
                let bookmarkName: string = element.name.replace('-', '_');
                element.name = bookmarkName;
            }
            inline[nameProperty[this.keywordIndex]] = element.name.replace(/ /g, '_');
            if (!isNullOrUndefined(element.properties)) {
                let properties: any = {};
                if (!isNullOrUndefined(element.properties['isAfterParagraphMark']) && isNullOrUndefined(element.nextElement)) {
                    properties[isAfterParagraphMarkProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.properties['isAfterParagraphMark'], this.keywordIndex);
                }
                if (!isNullOrUndefined(element.properties['isAfterTableMark'])) {
                    properties[isAfterTableMarkProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.properties['isAfterTableMark'], this.keywordIndex);
                }
                if (!isNullOrUndefined(element.properties['isAfterRowMark']) && isNullOrUndefined(element.nextElement)) {
                    properties[isAfterRowMarkProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.properties['isAfterRowMark'], this.keywordIndex);
                }
                if (!isNullOrUndefined(element.properties['isAfterCellMark'])) {
                    properties[isAfterCellMarkProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.properties['isAfterCellMark'], this.keywordIndex);
                }
                if (!isNullOrUndefined(element.properties['columnFirst'])) {
                    properties[columnFirstProperty[this.keywordIndex]] = element.properties['columnFirst'];
                }
                if (!isNullOrUndefined(element.properties['columnLast'])) {
                    properties[columnLastProperty[this.keywordIndex]] = element.properties['columnLast'];
                }
                inline[propertiesProperty[this.keywordIndex]] = properties;
            }
        } else if (element instanceof BreakElementBox) {
            inline[breakClearTypeProperty[this.keywordIndex]] = this.keywordIndex == 1? HelperMethods.getBreakClearType(element.breakClearType): element.breakClearType;
        } else if (element instanceof FootnoteElementBox) {
            inline = this.writeInlinesFootNote(element)
        } else if (element instanceof TextElementBox) {
            let elementText: string = element.text;
            if (!this.isWriteEndFootNote && (isNullOrUndefined(this.owner.editorModule) || !this.owner.editorModule.isPaste)) {
                elementText = HelperMethods.removeInvalidXmlChars(elementText);
            }
            if (this.isWriteInlinesFootNote
                && element.indexInOwner === 0
                && element.line.indexInOwner === 0
                && element.paragraph.indexInOwner == 0
                && !element.paragraph.isInsideTable
                && HelperMethods.checkTextFormat(elementText)) {
                elementText = "\u0002";
            }
            // replacing the no break hyphen character by '-'
            if (elementText.indexOf(String.fromCharCode(30)) !== -1) {
                inline[textProperty[this.keywordIndex]] = elementText.replace(/\u001e/g, '-');
            } else if (elementText.indexOf(String.fromCharCode(31)) !== -1) {
                inline[textProperty[this.keywordIndex]] = elementText.replace(/\u001f/g, '');
            } else if (element instanceof FootnoteEndnoteMarkerElementBox) {
                inline[textProperty[this.keywordIndex]] = '\u0002';
            }else if (element.revisionLength !== 0) {
                if (!this.isExport && this.owner.enableTrackChanges && !this.isPartialExport) {
                    this.copyWithTrackChange = true;
                    for (let x: number = 0; x < element.revisionLength; x++) {
                        let revision: Revision = element.getRevision(x) as Revision;
                        if (this.selectedRevisionId.indexOf(revision.revisionID) === -1) {
                            this.selectedRevisionId.push(revision.revisionID);
                        }
                        if (element.getRevision(x).revisionType !== 'Deletion') {
                            inline[textProperty[this.keywordIndex]] = elementText;
                        }
                    }
                } else {
                    inline[textProperty[this.keywordIndex]] = elementText;
                }
            } else {
                inline[textProperty[this.keywordIndex]] = elementText;
            }
        } else if (element instanceof EditRangeStartElementBox) {
            if(element.user !== ''){
                inline[userProperty[this.keywordIndex]] = element.user;
            }
            inline[groupProperty[this.keywordIndex]] = element.group;
            inline[columnFirstProperty[this.keywordIndex]] = element.columnFirst;
            inline[columnLastProperty[this.keywordIndex]] = element.columnLast;
            inline[editRangeIdProperty[this.keywordIndex]] = element.editRangeId.toString();
        } else if (element instanceof EditRangeEndElementBox) {
            inline[editableRangeStartProperty[this.keywordIndex]] = {};
            inline[editableRangeStartProperty[this.keywordIndex]][userProperty[this.keywordIndex]] = element.editRangeStart.user;
            inline[editableRangeStartProperty[this.keywordIndex]][groupProperty[this.keywordIndex]] = element.editRangeStart.group;
            inline[editableRangeStartProperty[this.keywordIndex]][columnFirstProperty[this.keywordIndex]] = element.editRangeStart.columnFirst;
            inline[editableRangeStartProperty[this.keywordIndex]][columnLastProperty[this.keywordIndex]] = element.editRangeStart.columnLast;
            inline[editRangeIdProperty[this.keywordIndex]] = element.editRangeId.toString();
        } else if (element instanceof CommentCharacterElementBox) {
            if (!isNullOrUndefined(element.commentInternal) && !element.commentInternal.isPosted && !element.commentInternal.isReply) {
                return undefined;
            }
            if(this.iscontentInsert) {
                if (!this.isExport && element.commentType === 0) {
                    this.selectedCommentsId.push(element.commentId);
                }
                inline[commentCharacterTypeProperty[this.keywordIndex]] = element.commentType;
                inline[commentIdProperty[this.keywordIndex]] = element.commentId;
            } else {
                return undefined;
            }
        } else if (element instanceof ShapeElementBox || element instanceof GroupShapeElementBox) {
            inline = this.writeShape(element);
        }
        else if (element instanceof GroupShapeElementBox) {
            //this.writeGroupShape(element, inline);
        }
        else {
            inline = undefined;
        }
        this.writeInlineRevisions(inline, element);
        /*if(element.removedIds.length > 0){
            inline.revisionIds = [];
            for(let x:number = 0;x < element.removedIds.length; x++){
            inline.revisionIds.push(element.removedIds);
            }
        }*/
        return inline;
    }
    private writeInlineRevisions(inline: any, element: ElementBox): void {
        if ((element.revisionLength > 0) && (this.isExport || !this.isExport && !this.owner.enableTrackChanges)) {
            inline[revisionIdsProperty[this.keywordIndex]] = [];
            for (let x: number = 0; x < element.revisionLength; x++) {
                //revisionIdes[x] = element.revisions[x];
                if (this.selectedRevisionId.indexOf(element.getRevision(x).revisionID) === -1) {
                    this.selectedRevisionId.push(element.getRevision(x).revisionID);
                }
                inline[revisionIdsProperty[this.keywordIndex]].push(element.getRevision(x).revisionID);
                //this.document.revisionIdes.push(inline.revisionIds)
            }
        }
    }
    private writeImage(element: ImageElementBox): any {
        let inline: any = {};
        inline[characterFormatProperty[this.keywordIndex]] = this.writeCharacterFormat(element.characterFormat, this.keywordIndex);
        if (!isNullOrUndefined(element.shapeX)) {
            inline['x'] = HelperMethods.convertPixelToPoint(element.shapeX);
        }
        if (!isNullOrUndefined(element.shapeY)) {
            inline['y'] = HelperMethods.convertPixelToPoint(element.shapeY);
        }
        inline[imageStringProperty[this.keywordIndex]] = element.imageString;
        this.images.push(element);
        inline[metaFileImageStringProperty[this.keywordIndex]] = element.metaFileImageString;
        inline[isMetaFileProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.isMetaFile, this.keywordIndex);
        inline[isCompressedProperty[this.keywordIndex]] = element.isCompressed;
        if (!isNullOrUndefined(element.containerShape)) {
            inline[widthProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.shapeWidth);
            inline[heightProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.shapeHeight);
        } else {
            inline[widthProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.width);
            inline[heightProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.height);
        }
        //inline.iscrop = element.isCrop;
        if (element.isCrop) {
            inline[bottomProperty[this.keywordIndex]] = element.bottom;
            inline[rightProperty[this.keywordIndex]] = element.right;
            inline[leftProperty[this.keywordIndex]] = element.left;
            inline[topProperty[this.keywordIndex]] = element.top;
            inline[getImageWidthProperty[this.keywordIndex]] = element.cropWidthScale;
            inline[getImageHeightProperty[this.keywordIndex]] = element.cropHeightScale;
        }
        inline[nameProperty[this.keywordIndex]] = element.name;
        inline[alternativeTextProperty[this.keywordIndex]] = element.alternateText;
        inline[titleProperty[this.keywordIndex]] = element.title;
        inline[visibleProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.visible, this.keywordIndex);
        inline[widthScaleProperty[this.keywordIndex]] = element.widthScale;
        inline[heightScaleProperty[this.keywordIndex]] = element.heightScale;
        inline[is2007Shape[this.keywordIndex]] = HelperMethods.getBoolInfo(element.is2007Shape, this.keywordIndex);
        inline[coordinateSize[this.keywordIndex]] = element.coordinateSize;
        inline[coordinateXOrigin[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.coordinateXOrigin);
        inline[coordinateYOrigin[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.coordinateYOrigin);
        inline[leftMarginProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.leftMargin);
        inline[topMarginProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.topMargin);
        inline[lineFromXPosition[this.keywordIndex]] = element.lineFromXPosition;
        inline[lineFromYPosition[this.keywordIndex]] = element.lineFromYPosition;
        inline[lineToXPosition[this.keywordIndex]] = element.lineToXPosition;
        inline[lineToYPosition[this.keywordIndex]] = element.lineToYPosition;
        inline[verticalPositionProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.verticalPosition);
        inline[verticalOriginProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getVerticalOriginEnumValue(element.verticalOrigin) : element.verticalOrigin;
        inline[verticalAlignmentProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getShapeVerticalAlignmentEnumValue(element.verticalAlignment) : element.verticalAlignment;
        inline[horizontalPositionProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.horizontalPosition);
        inline[horizontalOriginProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getHorizontalOriginEnumValue(element.horizontalOrigin) : element.horizontalOrigin;
        inline[horizontalAlignmentProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getShapeHorizontalAlignmentEnumValue(element.horizontalAlignment) : element.horizontalAlignment;
        inline[allowOverlapProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.allowOverlap, this.keywordIndex);
        inline[textWrappingStyleProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getTextWrappingStyleEnumValue(element.textWrappingStyle) : element.textWrappingStyle;
        inline[textWrappingTypeProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getTextWrappingTypeEnumValue(element.textWrappingType) : element.textWrappingType;
        inline[belowTextProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.isBelowText, this.keywordIndex);
        if (!isNullOrUndefined(element.hasImageReference)) {
            inline[hasImageReferenceProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.hasImageReference, this.keywordIndex);
        }
        if (!isNullOrUndefined(element.distanceBottom)) {
            inline[distanceBottomProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.distanceBottom);
        }
        if (!isNullOrUndefined(element.distanceLeft)) {
            inline[distanceLeftProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.distanceLeft);
        }
        if (!isNullOrUndefined(element.distanceRight)) {
            inline[distanceRightProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.distanceRight);
        }
        if (!isNullOrUndefined(element.distanceTop)) {
            inline[distanceTopProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.distanceTop);
        }
        inline[layoutInCellProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.layoutInCell, this.keywordIndex);
        inline[zOrderPositionProperty[this.keywordIndex]] = element.zOrderPosition;
        return inline;
    }
    private writeShape(element: ShapeElementBox | GroupShapeElementBox): any {
        let inline: any = {};
        inline[characterFormatProperty[this.keywordIndex]] = this.writeCharacterFormat(element.characterFormat, this.keywordIndex);
        if (element instanceof GroupShapeElementBox) {
            if (element.childWidgets.length === 0) {
                inline[childShapeProperty[this.keywordIndex]] = [];
            }
            for (let index = 0; index < element.childWidgets.length; index++) {
                if (isNullOrUndefined(inline[childShapeProperty[this.keywordIndex]])) {
                    inline[childShapeProperty[this.keywordIndex]] = [];
                }
                if (element.childWidgets[index] instanceof ShapeElementBox) {
                    inline[childShapeProperty[this.keywordIndex]].push(this.writeShape(element.childWidgets[index]));
                }
                else if (element.childWidgets[index] instanceof ChartElementBox) {
                    let chart: any = {};
                    chart[characterFormatProperty[this.keywordIndex]] = this.writeCharacterFormat(element.characterFormat, this.keywordIndex);
                    this.writeChart(element.childWidgets[index], chart);
                    inline[childShapeProperty[this.keywordIndex]].push(chart);
                }
                else if (element.childWidgets[index] instanceof ImageElementBox) {
                    inline[childShapeProperty[this.keywordIndex]].push(this.writeImage(element.childWidgets[index]));
                }
                else if (element.childWidgets[index] instanceof GroupShapeElementBox) {
                    inline[childShapeProperty[this.keywordIndex]].push(this.writeShape(element.childWidgets[index]));
                }
            }
            inline[offsetXValue[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.offsetXValue);
            inline[offsetYValue[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.offsetYValue);
            inline[extentXValue[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.extentXValue);
            inline[extentYValue[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.extentYValue);
        }
        if(!isNullOrUndefined(element.shapeX)) {
            inline['x'] =  HelperMethods.convertPixelToPoint(element.shapeX);
        }
        if(!isNullOrUndefined(element.shapeY)) {
            inline['y'] =  HelperMethods.convertPixelToPoint(element.shapeY);
        }
        inline[shapeIdProperty[this.keywordIndex]] = element.shapeId;
        inline[nameProperty[this.keywordIndex]] = element.name;
        inline[alternativeTextProperty[this.keywordIndex]] = element.alternateText;
        inline[titleProperty[this.keywordIndex]] = element.title;
        inline[visibleProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.visible, this.keywordIndex);
        if (!isNullOrUndefined(element.containerShape)) {
            inline[widthProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.shapeWidth);
            inline[heightProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.shapeHeight);
        } else {
            inline[widthProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.width);
            inline[heightProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.height);
        }
        if (element.isZeroHeight) {
            inline[heightProperty[this.keywordIndex]] = 0;
        }
        inline[is2007Shape[this.keywordIndex]] = HelperMethods.getBoolInfo(element.is2007Shape, this.keywordIndex);
        inline[coordinateSize[this.keywordIndex]] = element.coordinateSize;
        inline[coordinateXOrigin[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.coordinateXOrigin);
        inline[coordinateYOrigin[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.coordinateYOrigin);
        inline[leftMarginProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.leftMargin);
        inline[topMarginProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.topMargin);
        inline[lineFromXPosition[this.keywordIndex]] = element.lineFromXPosition;
        inline[lineFromYPosition[this.keywordIndex]] = element.lineFromYPosition;
        inline[lineToXPosition[this.keywordIndex]] = element.lineToXPosition;
        inline[lineToYPosition[this.keywordIndex]] = element.lineToYPosition;
        inline[widthScaleProperty[this.keywordIndex]] = element.widthScale;
        inline[heightScaleProperty[this.keywordIndex]] = element.heightScale;
        inline[is2007Shape[this.keywordIndex]] = HelperMethods.getBoolInfo(element.is2007Shape, this.keywordIndex);
        inline[coordinateSize[this.keywordIndex]] = element.coordinateSize;
        inline[coordinateXOrigin[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.coordinateXOrigin);
        inline[coordinateYOrigin[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.coordinateYOrigin);
        inline[leftMarginProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.leftMargin);
        inline[topMarginProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.topMargin);
        inline[lineFromXPosition[this.keywordIndex]] = element.lineFromXPosition;
        inline[lineFromYPosition[this.keywordIndex]] = element.lineFromYPosition;
        inline[lineToXPosition[this.keywordIndex]] = element.lineToXPosition;
        inline[lineToYPosition[this.keywordIndex]] = element.lineToYPosition;
        inline[verticalPositionProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.verticalPosition);
        inline[verticalOriginProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getVerticalOriginEnumValue(element.verticalOrigin) : element.verticalOrigin;
        inline[verticalAlignmentProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getShapeVerticalAlignmentEnumValue(element.verticalAlignment) : element.verticalAlignment;
        inline[verticalRelativePercentProperty[this.keywordIndex]] = element.verticalRelativePercent;
        inline[horizontalPositionProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.horizontalPosition);
        inline[horizontalOriginProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getHorizontalOriginEnumValue(element.horizontalOrigin) : element.horizontalOrigin;
        inline[horizontalAlignmentProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getShapeHorizontalAlignmentEnumValue(element.horizontalAlignment) : element.horizontalAlignment;
        inline[horizontalRelativePercentProperty[this.keywordIndex]] = element.horizontalRelativePercent;
        inline[heightRelativePercentProperty[this.keywordIndex]] = element.heightRelativePercent;
        inline[widthRelativePercentProperty[this.keywordIndex]] = element.widthRelativePercent;
        inline[zOrderPositionProperty[this.keywordIndex]] = element.zOrderPosition;
        inline[allowOverlapProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.allowOverlap, this.keywordIndex);
        inline[textWrappingStyleProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getTextWrappingStyleEnumValue(element.textWrappingStyle) : element.textWrappingStyle;
        inline[textWrappingTypeProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getTextWrappingTypeEnumValue(element.textWrappingType) : element.textWrappingType;
        inline[belowTextProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.isBelowText, this.keywordIndex);
        inline[horizontalRuleProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.isHorizontalRule, this.keywordIndex);
        if(!isNullOrUndefined(element.distanceBottom)) {
            inline[distanceBottomProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.distanceBottom);
        }
        if(!isNullOrUndefined(element.distanceLeft)) {
            inline[distanceLeftProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.distanceLeft);
        }
        if(!isNullOrUndefined(element.distanceRight)) {
            inline[distanceRightProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.distanceRight);
        }
        if(!isNullOrUndefined(element.distanceTop)) {
            inline[distanceTopProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.distanceTop);
        }
        inline[layoutInCellProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.layoutInCell, this.keywordIndex);
        inline[lockAnchorProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.lockAnchor, this.keywordIndex);
        inline[autoShapeTypeProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getAutoShapeTypeEnumValue(element.autoShapeType) : element.autoShapeType;
        // inline[autoShapeTypeProperty[this.keywordIndex]] = this.getAutoShapeTypeEnumValue(element.autoShapeType);
        if (element.fillFormat) {
            inline[fillFormatProperty[this.keywordIndex]] = {};
            inline[fillFormatProperty[this.keywordIndex]][colorProperty[this.keywordIndex]] = element.fillFormat.color;
            inline[fillFormatProperty[this.keywordIndex]][fillProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.fillFormat.fill, this.keywordIndex);
            inline[fillFormatProperty[this.keywordIndex]][foreColorProperty[this.keywordIndex]] = element.fillFormat.foreColor;
            inline[fillFormatProperty[this.keywordIndex]][fillTypeProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getFillTypeEnumValue(element.fillFormat.fillType) : element.fillFormat.fillType;
            inline[fillFormatProperty[this.keywordIndex]][isDefaultFillProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.fillFormat.isDefaultFill, this.keywordIndex);
        }
        if (element.lineFormat) {
            inline[lineFormatProperty[this.keywordIndex]] = {};
            inline[lineFormatProperty[this.keywordIndex]][lineFormatTypeProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getLineFormatTypeEnumValue(element.lineFormat.lineFormatType) : element.lineFormat.lineFormatType;
            inline[lineFormatProperty[this.keywordIndex]][colorProperty[this.keywordIndex]] = element.lineFormat.color;
            inline[lineFormatProperty[this.keywordIndex]][weightProperty[this.keywordIndex]] = element.lineFormat.weight;
            inline[lineFormatProperty[this.keywordIndex]][lineStyleProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getLineDashStyleEnumValue(element.lineFormat.dashStyle) : element.lineFormat.dashStyle;
            inline[lineFormatProperty[this.keywordIndex]][lineProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.lineFormat.line, this.keywordIndex);
        }
        if (element instanceof ShapeElementBox && element.textFrame) {
            inline[textFrameProperty[this.keywordIndex]] = {};
            inline[textFrameProperty[this.keywordIndex]][textVerticalAlignmentProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getTextVerticalAlignmentEnumValue(element.textFrame.textVerticalAlignment) : element.textFrame.textVerticalAlignment;
            inline[textFrameProperty[this.keywordIndex]][leftMarginProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.textFrame.marginLeft);
            inline[textFrameProperty[this.keywordIndex]][rightMarginProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.textFrame.marginRight);
            inline[textFrameProperty[this.keywordIndex]][topMarginProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.textFrame.marginTop);
            inline[textFrameProperty[this.keywordIndex]][bottomMarginProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.textFrame.marginBottom);
            if (element.textFrame.linkId) {
                inline[textFrameProperty[this.keywordIndex]][isTextBoxProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(element.textFrame.isTextBox, this.keywordIndex);
                inline[textFrameProperty[this.keywordIndex]][linkIdProperty[this.keywordIndex]] = element.textFrame.linkId;
                inline[textFrameProperty[this.keywordIndex]][linkSequenceProperty[this.keywordIndex]] = element.textFrame.linkSequence;
            }
            inline[textFrameProperty[this.keywordIndex]][blocksProperty[this.keywordIndex]] = [];
            var previousInline = this.inlineContentControls;
            this.inlineContentControls = [];
            // In a linked chain the first text box holds the whole content; the linked text boxes after it are written empty
            // and the content flows into them again when the document is laid out.
            const isLinkedContinuation: boolean = !!element.textFrame.linkId && element.textFrame.linkSequence !== -1;
            const frameBlocks: BlockWidget[] = !!element.textFrame.linkId && !isNullOrUndefined(element.textFrame.allBlocks) && element.textFrame.linkSequence === -1
                ? element.textFrame.allBlocks : element.textFrame.childWidgets as BlockWidget[];
            for (let j: number = 0; !isLinkedContinuation && j < frameBlocks.length; j++) {
                let textFrameBlock: BlockWidget = frameBlocks[j] as BlockWidget;
                if (textFrameBlock.hasOwnProperty('contentControlProperties') && !isNullOrUndefined(element.paragraph) && (element.paragraph.hasOwnProperty('contentControlProperties'))) {
                    this.blocks = [];
                }
                if (element.autoShapeType !== 'StraightConnector') {
                    this.writeBlock(textFrameBlock, 0, inline[textFrameProperty[this.keywordIndex]][blocksProperty[this.keywordIndex]]);
                }
            }
            this.inlineContentControls = previousInline;
        }
        return inline;
    }
    public writeChart(element: ChartElementBox, inline: any): void {
        inline[chartLegendProperty[this.keywordIndex]] = {};
        inline[chartTitleAreaProperty[this.keywordIndex]] = {};
        inline[chartAreaProperty[this.keywordIndex]] = {};
        inline[plotAreaProperty[this.keywordIndex]] = {};
        inline[chartCategoryProperty[this.keywordIndex]] = [];
        inline[chartSeriesProperty[this.keywordIndex]] = [];
        inline[chartPrimaryCategoryAxisProperty[this.keywordIndex]] = {};
        inline[chartPrimaryValueAxisProperty[this.keywordIndex]] = {};
        this.writeChartTitleArea(element.chartTitleArea, inline[chartTitleAreaProperty[this.keywordIndex]]);
        this.writeChartArea(element.chartArea, inline[chartAreaProperty[this.keywordIndex]]);
        this.writeChartArea(element.chartPlotArea, inline[plotAreaProperty[this.keywordIndex]]);
        this.writeChartCategory(element, inline[chartCategoryProperty[this.keywordIndex]]);
        this.createChartSeries(element, inline[chartSeriesProperty[this.keywordIndex]]);
        this.writeChartLegend(element.chartLegend, inline[chartLegendProperty[this.keywordIndex]]);
        this.writeChartCategoryAxis(element.chartPrimaryCategoryAxis, inline[chartPrimaryCategoryAxisProperty[this.keywordIndex]]);
        this.writeChartCategoryAxis(element.chartPrimaryValueAxis, inline[chartPrimaryValueAxisProperty[this.keywordIndex]]);
        if (element.chartDataTable.showSeriesKeys !== undefined) {
            inline[chartDataTableProperty[this.keywordIndex]] = {};
            this.writeChartDataTable(element.chartDataTable, inline[chartDataTableProperty[this.keywordIndex]]);
        }
        inline[chartTitleProperty[this.keywordIndex]] = element.title;
        inline[chartTypeProperty[this.keywordIndex]] = element.type;
        inline[gapWidthProperty[this.keywordIndex]] = element.chartGapWidth;
        inline[overlapProperty[this.keywordIndex]] = element.chartOverlap;
        if (!isNullOrUndefined(element.containerShape)) {
            inline[widthProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.shapeWidth);
            inline[heightProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.shapeHeight);
        } else {
            inline[widthProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.width);
            inline[heightProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(element.height);
        }
        if (!isNullOrUndefined(element.shapeX)) {
            inline['x'] = HelperMethods.convertPixelToPoint(element.shapeX);
        }
        if (!isNullOrUndefined(element.shapeY)) {
            inline['y'] = HelperMethods.convertPixelToPoint(element.shapeY);
        }
    }
    private writeChartTitleArea(titleArea: ChartTitleArea, chartTitleArea: any): void {
        chartTitleArea[fontNameProperty[this.keywordIndex]] = titleArea.chartfontName;
        chartTitleArea[fontSizeProperty[this.keywordIndex]] = titleArea.chartFontSize;
        chartTitleArea[layoutProperty[this.keywordIndex]]= {};
        chartTitleArea[dataFormatProperty[this.keywordIndex]] = this.writeChartDataFormat(titleArea.dataFormat);
        this.writeChartLayout(titleArea.layout, chartTitleArea[layoutProperty[this.keywordIndex]]);
    }
    private writeChartDataFormat(format: ChartDataFormat): any {
        let chartDataFormat: any = {};
        chartDataFormat[fillProperty[this.keywordIndex]] = {};
        chartDataFormat[lineProperty[this.keywordIndex]] = {};
        if (!isNullOrUndefined(format.id)) {
            chartDataFormat[idProperty[this.keywordIndex]] = format.id;
        }
        if (!isNullOrUndefined(format.fill.color)) {
            if (format.fill.color.length > 6) {
                chartDataFormat[fillProperty[this.keywordIndex]][foreColorProperty[this.keywordIndex]] = format.fill.color.substring(2);
            }
            else {
                chartDataFormat[fillProperty[this.keywordIndex]][foreColorProperty[this.keywordIndex]] = format.fill.color;
            }
        }
        chartDataFormat[fillProperty[this.keywordIndex]][rgbProperty[this.keywordIndex]] = format.fill.rgb;
        chartDataFormat[lineProperty[this.keywordIndex]][colorProperty[this.keywordIndex]] = format.line.color;
        chartDataFormat[lineProperty[this.keywordIndex]][rgbProperty[this.keywordIndex]] = format.line.rgb;
        return chartDataFormat;
    }
    private writeChartLayout(layout: ChartLayout, chartLayout: any): void {
        chartLayout[layoutXProperty[this.keywordIndex]] = layout.chartLayoutLeft;
        chartLayout[layoutYProperty[this.keywordIndex]] = layout.chartLayoutTop;
    }
    private writeChartArea(area: ChartArea, chartArea: any): void {
        chartArea[foreColorProperty[this.keywordIndex]] = area.chartForeColor;
        this.writeChartLine(chartArea, area.linePattern, area.lineColor);
    }
    private writeChartLegend(legend: ChartLegend, chartLegend: any): void {
        chartLegend[positionProperty[this.keywordIndex]] = legend.chartLegendPostion;
        chartLegend[chartTitleAreaProperty[this.keywordIndex]] = {};
        this.writeChartTitleArea(legend.chartTitleArea, chartLegend[chartTitleAreaProperty[this.keywordIndex]]);
    }
    private writeChartCategoryAxis(categoryAxis: ChartCategoryAxis, primaryCategoryAxis: any): void {
        primaryCategoryAxis[chartTitleProperty[this.keywordIndex]] = categoryAxis.categoryAxisTitle;
        primaryCategoryAxis[chartTitleAreaProperty[this.keywordIndex]] = {};
        this.writeChartTitleArea(categoryAxis.chartTitleArea, primaryCategoryAxis[chartTitleAreaProperty[this.keywordIndex]]);
        primaryCategoryAxis[categoryTypeProperty[this.keywordIndex]] = categoryAxis.categoryAxisType;
        primaryCategoryAxis[fontSizeProperty[this.keywordIndex]] = categoryAxis.axisFontSize;
        primaryCategoryAxis[fontNameProperty[this.keywordIndex]] = categoryAxis.axisFontName;
        primaryCategoryAxis[numberFormatProperty[this.keywordIndex]] = categoryAxis.categoryNumberFormat;
        primaryCategoryAxis[maximumValueProperty[this.keywordIndex]] = categoryAxis.max;
        primaryCategoryAxis[minimumValueProperty[this.keywordIndex]] = categoryAxis.min;
        primaryCategoryAxis[isAutoMajorProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(categoryAxis.isAutoInternal, this.keywordIndex);
        primaryCategoryAxis[majorUnitProperty[this.keywordIndex]] = categoryAxis.interval;
        if (!isNullOrUndefined(categoryAxis.isAutoCross)) {
            primaryCategoryAxis[isAutoCrossProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(categoryAxis.isAutoCross, this.keywordIndex);
        }
        if (!isNullOrUndefined(categoryAxis.crossesAt)) {
            primaryCategoryAxis[crossesAtProperty[this.keywordIndex]] = categoryAxis.crossesAt;
        }
        if (!isNullOrUndefined(categoryAxis.isMaxCross)) {
            primaryCategoryAxis[isMaxCrossProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(categoryAxis.isMaxCross, this.keywordIndex);
        }
        primaryCategoryAxis[hasMajorGridLinesProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(categoryAxis.majorGridLines, this.keywordIndex);
        primaryCategoryAxis[hasMinorGridLinesProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(categoryAxis.minorGridLines, this.keywordIndex);
        primaryCategoryAxis[majorTickMarkProperty[this.keywordIndex]] = categoryAxis.majorTick;
        primaryCategoryAxis[minorTickMarkProperty[this.keywordIndex]] = categoryAxis.minorTick;
        primaryCategoryAxis[tickLabelPositionProperty[this.keywordIndex]] = categoryAxis.tickPosition;
        this.writeChartLine(primaryCategoryAxis, categoryAxis.axisLinePattern, categoryAxis.axisLineColor);
    }
    private writeChartLine(target: any, pattern: string, color: string): void {
        if (!isNullOrUndefined(pattern) || !isNullOrUndefined(color)) {
            target[lineProperty[this.keywordIndex]] = {};
            target[lineProperty[this.keywordIndex]][patternProperty[this.keywordIndex]] = pattern;
            target[lineProperty[this.keywordIndex]][colorProperty[this.keywordIndex]] = color;
        }
    }
    private writeChartDataTable(chartDataTable: ChartDataTable, dataTable: any): void {
        dataTable[showSeriesKeysProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(chartDataTable.showSeriesKeys, this.keywordIndex);
        dataTable[hasHorizontalBorderProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(chartDataTable.hasHorzBorder, this.keywordIndex);
        dataTable[hasVerticalBorderProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(chartDataTable.hasVertBorder, this.keywordIndex);
        dataTable[hasBordersProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(chartDataTable.hasBorders, this.keywordIndex);
    }
    private writeChartCategory(element: any, chartCategory: any): void {
        let data: any = element.chartCategory;
        chartCategory[chartDataProperty[this.keywordIndex]] = [];
        for (let i: number = 0; i < data.length; i++) {
            let xData: any = data[i];
            let categories: any = this.createChartCategory(xData, element.chartType);
            chartCategory.push(categories);
        }
    }
    private createChartCategory(data: any, type: string): any {
        let chartCategory: any = {};
        chartCategory[chartDataProperty[this.keywordIndex]] = [];
        this.writeChartData(data, chartCategory[chartDataProperty[this.keywordIndex]], type);
        chartCategory[categoryXNameProperty[this.keywordIndex]] = data.categoryXName;
        return chartCategory;
    }
    private writeChartData(element: any, chartData: any, type: string): any {
        let data: any = element.chartData;
        for (let i: number = 0; i < data.length; i++) {
            let yData: any = data[i];
            let yCategory: any = this.createChartData(yData, type);
            chartData.push(yCategory);
        }
    }
    private createChartData(data: any, type: string): any {
        let chartData: any = {};
        if (!isNaN(data.yValue) && !isNullOrUndefined(data.yValue)) {
            chartData[yValueProperty[this.keywordIndex]] = data.yValue;
        }
        if (type === 'Bubble') {
            chartData[sizeProperty[this.keywordIndex]] = data.size;
        }
        return chartData;
    }
    private createChartSeries(element: any, chartSeries: any): any {
        let data: any = element.chartSeries;
        let type: string = element.chartType;
        for (let i: number = 0; i < data.length; i++) {
            let yData: any = data[i];
            let series: any = this.writeChartSeries(yData, type);
            chartSeries.push(series);
        }
    }
    private writeChartSeries(series: any, type: string): any {
        let isPieType: boolean = (type === 'Pie' || type === 'Doughnut');
        let chartSeries: any = {};
        let errorBar: any = {};
        let errorBarData: any = series.errorBar;
        chartSeries[dataPointsProperty[this.keywordIndex]] = [];
        chartSeries[seriesNameProperty[this.keywordIndex]] = series.seriesName;
        if (isPieType) {
            if (!isNullOrUndefined(series.firstSliceAngle)) {
                chartSeries[firstSliceAngleProperty[this.keywordIndex]] = series.firstSliceAngle;
            }
            if (type === 'Doughnut') {
                chartSeries[holeSizeProperty[this.keywordIndex]] = series.doughnutHoleSize;
            }
        }
        if (!isNullOrUndefined(series.dataLabels.labelPosition)) {
            let dataLabel: any = this.writeChartDataLabels(series.dataLabels);
            chartSeries[dataLabelProperty[this.keywordIndex]] = dataLabel;
        }
        if (!isNullOrUndefined(series.seriesFormat.markerStyle)) {
            let seriesFormat: any = {};
            let format: any = series.seriesFormat;
            seriesFormat[markerStyleProperty[this.keywordIndex]] = format.markerStyle;
            seriesFormat[markerSizeProperty[this.keywordIndex]] = format.numberValue;
            seriesFormat[markerColorProperty[this.keywordIndex]] = format.markerColor;
            chartSeries[seriesFormatProperty[this.keywordIndex]] = seriesFormat;
        }
        if (!isNullOrUndefined(errorBarData.type)) {
            errorBar[typeProperty[this.keywordIndex]] = errorBarData.type;
            errorBar[directionProperty[this.keywordIndex]] = errorBarData.direction;
            errorBar[endStyleProperty[this.keywordIndex]] = errorBarData.endStyle;
            errorBar[numberValueProperty[this.keywordIndex]] = errorBarData.numberValue;
            chartSeries[errorBarProperty[this.keywordIndex]] = errorBar;
        }
        if (series.trendLines.length > 0) {
            chartSeries[trendLinesProperty[this.keywordIndex]] = [];
            for (let i: number = 0; i < series.trendLines.length; i++) {
                let trendLine: any = this.writeChartTrendLines(series.trendLines[i]);
                chartSeries[trendLinesProperty[this.keywordIndex]].push(trendLine);
            }
        }
        for (let i: number = 0; i < series.chartDataFormat.length; i++) {
            let format: any = this.writeChartDataFormat(series.chartDataFormat[i]);
            chartSeries[dataPointsProperty[this.keywordIndex]].push(format);
        }
        return chartSeries;
    }
    private writeChartDataLabels(dataLabels: any): any {
        let dataLabel: any = {};
        dataLabel[positionProperty[this.keywordIndex]] = dataLabels.position;
        dataLabel[fontNameProperty[this.keywordIndex]] = dataLabels.fontName;
        dataLabel[fontColorProperty[this.keywordIndex]] = HelperMethods.convertArgbToRgb(dataLabels.fontColor);
        dataLabel[fontSizeProperty[this.keywordIndex]] = dataLabels.fontSize;
        dataLabel[isLegendKeyProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(dataLabels.isLegendKey, this.keywordIndex);
        dataLabel[isBubbleSizeProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(dataLabels.isBubbleSize, this.keywordIndex);
        dataLabel[isCategoryNameProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(dataLabels.isCategoryName, this.keywordIndex);
        dataLabel[isSeriesNameProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(dataLabels.isSeriesName, this.keywordIndex);
        dataLabel[isValueProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(dataLabels.isValue, this.keywordIndex);
        dataLabel[isPercentageProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(dataLabels.isPercentage, this.keywordIndex);
        dataLabel[isLeaderLinesProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(dataLabels.isLeaderLines, this.keywordIndex);
        if (!isNullOrUndefined(dataLabels.numberFormat)) {
            dataLabel[numberFormatProperty[this.keywordIndex]] = dataLabels.numberFormat;
        }
        return dataLabel;
    }
    private writeChartTrendLines(trendLines: any): any {
        let trendLine: any = {};
        trendLine[nameProperty[this.keywordIndex]] = trendLines.trendLineName;
        trendLine[typeProperty[this.keywordIndex]] = trendLines.trendLineType;
        trendLine[forwardProperty[this.keywordIndex]] = trendLines.forwardValue;
        trendLine[backwardProperty[this.keywordIndex]] = trendLines.backwardValue;
        trendLine[interceptProperty[this.keywordIndex]] = trendLines.interceptValue;
        trendLine[isDisplayEquationProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(trendLines.isDisplayEquation, this.keywordIndex);
        trendLine[isDisplayRSquaredProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(trendLines.isDisplayRSquared, this.keywordIndex);
        return trendLine;
    }
    private writeLines(paragraph: ParagraphWidget, lineIndex: number, offset: number, inlines: any): boolean {
        let startIndex: number = lineIndex;
        let endParagraph: boolean = this.endLine instanceof LineWidget && this.endLine.paragraph === paragraph;
        let endIndex: number = endParagraph ? this.endLine.indexInOwner : paragraph.childWidgets.length - 1;
        for (let i: number = startIndex; i <= endIndex; i++) {
            let child: LineWidget = paragraph.childWidgets[i] as LineWidget;
            if (this.endLine === child || (lineIndex === i && offset !== 0)) {
                if (this.endLine === child && paragraph.paragraphFormat.bidi && this.startLine !== this.endLine) {
                    this.endOffset = child.getEndOffset();
                }
                this.writeLine(child, (this.startLine !== this.endLine && child !== this.startLine && !this.isContentControl) ? 0 : offset, inlines);
            } else {
                this.writeInlines(paragraph, child, inlines);
            }
        }
        return endParagraph;
    }
    // Return the active inlines list: either current CC's inlines (top of stack) or paragraph inlines
    private getCurrentInlines(rootInlines: any[]): any[] {
        return (this.inlineContentControls.length > 0)
            ? this.inlineContentControls[this.inlineContentControls.length - 1].inlines
            : rootInlines;
    }

    // Push a node to the correct list (either CC inlineContentControl or paragraph)
    private AddInlineToBlock(targetInlines: any[], inline: any): void {
        if (!inline) return;
        this.getCurrentInlines(targetInlines).push(inline);
    }
    private writeLine(line: LineWidget, offset: number, inlines: any): void {
        let isEnd: boolean = line === this.endLine;
        let lineWidget: LineWidget = line;

        let started: boolean = false;
        let ended: boolean = false;
        let length: number = 0;

        for (let j: number = 0; j < lineWidget.children.length; j++) {
            let element: ElementBox = lineWidget.children[j];
            if (element instanceof ListTextElementBox) {
                continue;
            }
            let inline: any = undefined;
            length += element.length;
            started = length > offset;
            ended = isEnd && length >= this.endOffset;

            // Keep the original bookmark filter (unchanged)
            if (element instanceof BookmarkElementBox && !isNullOrUndefined(this.bookmarkCollection) &&
                ((element.bookmarkType === 0 && this.bookmarkCollection.indexOf(element) === -1) ||
                    (element.bookmarkType === 1 && this.bookmarkCollection.indexOf(element.reference) === -1))) {
                continue;
            }
            if (element instanceof EditRangeStartElementBox && !isNullOrUndefined(this.editRangeCollection) &&
                this.editRangeCollection.indexOf(element) === -1 && !this.isExport) {
                continue;
            }
            if (element instanceof EditRangeEndElementBox && !isNullOrUndefined(this.editRangeCollection) &&
                this.editRangeCollection.indexOf(element.editRangeStart) === -1 && !this.isExport) {
                continue;
            }

            if (!started) {
                // Maintain inline CC stack pairing even before selection starts, but do not emit output
                if (element instanceof ContentControl && element.contentControlWidgetType === 'Inline') {
                    if (element.type === 0) {
                        this.inlineContentControls.push({ inlines: [], props: element.contentControlProperties });
                    } else if (element.type === 1) {
                        this.inlineContentControls.pop();
                    }
                }
                continue;
            }

            // ContentControl: only change inline CC behavior; do not affect anything else
            if (element instanceof ContentControl && element.contentControlWidgetType === 'Inline') {
                if (element.type === 0) {
                    this.inlineContentControls.push({ inlines: [], props: element.contentControlProperties });
                } else if (element.type === 1) {
                    const inlineContentControl: any = this.inlineContentControls.pop();
                    if (inlineContentControl) {
                        const contentControlNode: any = {};
                        contentControlNode[inlinesProperty[this.keywordIndex]] = inlineContentControl.inlines;
                        contentControlNode[contentControlPropertiesProperty[this.keywordIndex]] =
                            this.contentControlProperty(inlineContentControl.props);
                        contentControlNode[isInsertRevisionProperty[this.keywordIndex]] = element.isInsertRevision;
                        contentControlNode[isDeleteRevisionProperty[this.keywordIndex]] = element.isDeleteRevision;
                        contentControlNode[authorNameProperty[this.keywordIndex]] = element.authorName;
                        contentControlNode[revDateTimeProperty[this.keywordIndex]] = element.revDateTime;
                        this.AddInlineToBlock(inlines, contentControlNode);
                    }
                }
                if (ended) {
                    break;
                }
                continue;
            }

            // All other elements stay exactly as-is
            inline = this.writeInline(element);
            if (!isNullOrUndefined(inline)) {
                // original selection slicing only applies to text
                if (length > offset || ended) {
                    if (inline.hasOwnProperty(textProperty[this.keywordIndex])) {
                        let startIndex: number = length - element.length;
                        let indexInInline: number = offset - startIndex;
                        let endIndex: number = ended ? this.endOffset - startIndex : element.length;
                        inline[textProperty[this.keywordIndex]] =
                            inline[textProperty[this.keywordIndex]].substring(indexInInline, endIndex);
                    }
                    offset = -1;
                }
                this.AddInlineToBlock(inlines, inline); // route into CC if currently open
            }

            if (ended) {
                break;
            }
        }

        // Close any still-open inline CCs at end of line so output remains well-formed
        if (isEnd) {
            while (this.inlineContentControls.length > 0) {
                const inlineContentControl = this.inlineContentControls.pop();
                const contentControlNode: any = {};
                contentControlNode[inlinesProperty[this.keywordIndex]] = inlineContentControl.inlines;
                contentControlNode[contentControlPropertiesProperty[this.keywordIndex]] =
                    this.contentControlProperty(inlineContentControl.props);
                this.AddInlineToBlock(inlines, contentControlNode);
            }
        }
    }
    private writeInlinesFootNote(element: any): any {
        this.isWriteInlinesFootNote = true;
        let inline: any = {};
        inline[footnoteTypeProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getFootnoteTypeEnumValue(element.footnoteType) : element.footnoteType;
        inline[characterFormatProperty[this.keywordIndex]] = {};
        inline[characterFormatProperty[this.keywordIndex]] = this.writeCharacterFormat(element.characterFormat, this.keywordIndex);
        inline[blocksProperty[this.keywordIndex]] = [];
        let bodyWidget: BlockWidget = element.bodyWidget;
        while (bodyWidget) {
            for (let i: number = 0; i < bodyWidget.childWidgets.length; i++) {
                if (!(bodyWidget.childWidgets[i] as BlockWidget).previousSplitWidget) {
                    this.writeBlock(bodyWidget.childWidgets[i] as BlockWidget, 0, inline[blocksProperty[this.keywordIndex]]);
                }
            }
            // Proceed only if the bodyWidget container is an Endnote
            if (!isNullOrUndefined(bodyWidget.containerWidget) && bodyWidget.containerWidget instanceof FootNoteWidget && bodyWidget.containerWidget.footNoteType === 'Endnote') {
                bodyWidget = bodyWidget.nextSplitWidget as BlockWidget;
            } else {
                break;
            }
        }
        inline[symbolCodeProperty[this.keywordIndex]] = element.symbolCode;
        inline[symbolFontNameProperty[this.keywordIndex]] = element.symbolFontName;
        inline[customMarkerProperty[this.keywordIndex]] = element.customMarker;
        this.writeInlineRevisions(inline, element);
        this.isWriteInlinesFootNote = false;
        return inline;
    }
    private writeBlockContentControl(element: ElementBox, lineWidget: LineWidget, inlines: any, i: number): any {
        if (element instanceof ContentControl) {
            if (element.contentControlWidgetType === 'Block') {
                this.isBlockClosed = false;
                if (this.blockContent && element.type === 0) {
                    this.nestedBlockContent = true;
                    return true;
                } else if (this.nestedBlockContent && element.type === 1) {
                    this.nestedBlockContent = false;
                    return true;
                }
                this.blockContent = (element.type === 0) ? true : false;
                if (lineWidget.children[i - 1] instanceof ContentControl) {
                    if ((lineWidget.children[i - 1] as ContentControl).contentControlWidgetType === 'Block') {
                        this.blockContent = true;
                    }
                }
                if (!this.blockContent) {
                    this.isBlockClosed = true;
                }
                return true;
            }
        }
        return false;      
    }
    private createParagraph(paragraphWidget: ParagraphWidget): any {
        if (isNullOrUndefined(paragraphWidget) || isNullOrUndefined(paragraphWidget.paragraphFormat)) {
            return {};
        }
        let paragraph: any = {};
        let isParaSelected: boolean = false;
        let isListPara: boolean = false;
        if (this.documentHelper.selection && !this.documentHelper.selection.isEmpty && !this.isExport) {
            let endPos: TextPosition = this.documentHelper.selection.end;
            if (!this.documentHelper.selection.isForward) {
                endPos = this.documentHelper.selection.start;
            }
            let lastLine: LineWidget = endPos.paragraph.childWidgets[endPos.paragraph.childWidgets.length - 1] as LineWidget;
            let isExistBefore: boolean = this.documentHelper.selection.isExistBefore(paragraphWidget, endPos.paragraph);
            const isEndBeforeContentControl = lastLine.children.length === 1 && lastLine.children[0] instanceof ContentControl && endPos.offset === 0;
            isListPara = !isNullOrUndefined(paragraphWidget.paragraphFormat.listFormat.list);
            isParaSelected = endPos.paragraph === paragraphWidget ? this.documentHelper.selection.isParagraphLastLine(lastLine)
                && (endPos.offset === this.documentHelper.selection.getLineLength(lastLine) + 1 || isExistBefore || isEndBeforeContentControl): isExistBefore;
            const selectionStartPara: ParagraphWidget = this.documentHelper.selection.start.paragraph;
            const selectionEndPara: ParagraphWidget = this.documentHelper.selection.end.paragraph;
            if (!isParaSelected && paragraphWidget.associatedCell && selectionStartPara.associatedCell && selectionEndPara.associatedCell && !selectionStartPara.associatedCell.equals(selectionEndPara.associatedCell)) {
                isParaSelected = true;
            }
        } else {
            isParaSelected = true;
        }
        paragraph[paragraphFormatProperty[this.keywordIndex]] = this.writeParagraphFormat(isParaSelected ? paragraphWidget.paragraphFormat : new WParagraphFormat(paragraphWidget), this.keywordIndex);
        paragraph[characterFormatProperty[this.keywordIndex]] = this.writeCharacterFormat(isParaSelected ? paragraphWidget.characterFormat : new WCharacterFormat(paragraphWidget, this.documentHelper.owner.docxRenderer), this.keywordIndex);
        if (this.writeInlineStyles && isParaSelected && !paragraphWidget.isEmpty()) {
            this.removeParagraphMarkFormatFromInline(paragraphWidget, paragraph[characterFormatProperty[this.keywordIndex]]);
        }
        paragraph[inlinesProperty[this.keywordIndex]] = [];
        return paragraph;
    }
    /**
     * The paragraph mark's own font color, highlight and font family do not apply to the text of the paragraph.
     * Replaces them in the inline format (used by HTML export) with the values resolved from the paragraph style.
     */
    private removeParagraphMarkFormatFromInline(paragraphWidget: ParagraphWidget, characterFormat: any): void {
        const markFormat: WCharacterFormat = paragraphWidget.characterFormat;
        const inlineFormat: any = characterFormat[inlineFormatProperty[this.keywordIndex]];
        if (isNullOrUndefined(inlineFormat) || !(markFormat.hasValue('fontColor') || markFormat.hasValue('highlightColor') || markFormat.hasValue('fontFamily'))) {
            return;
        }
        const styleFormat: any = this.writeCharacterFormat(new WCharacterFormat(paragraphWidget, this.documentHelper.owner.docxRenderer), this.keywordIndex, true);
        const properties: string[][] = [fontColorProperty, highlightColorProperty, fontFamilyProperty, fontFamilyAsciiProperty, fontFamilyNonFarEastProperty];
        for (const property of properties) {
            inlineFormat[property[this.keywordIndex]] = styleFormat[property[this.keywordIndex]];
        }
    }
    /**
     * @private
     */
    public writeCharacterFormat(format: WCharacterFormat, keywordIndex: number, isInline?: boolean): any {
        let characterFormat: any = {};
        if (this.skipExporting) {
            return characterFormat;
        }
        HelperMethods.writeCharacterFormat(characterFormat, isInline, format, keywordIndex);
        characterFormat[boldBidiProperty[keywordIndex]] = isInline ? HelperMethods.getBoolInfo(format.boldBidi, keywordIndex) : format.getValue('boldBidi');
        characterFormat[italicBidiProperty[keywordIndex]] = isInline ? HelperMethods.getBoolInfo(format.italicBidi, keywordIndex) : format.getValue('italicBidi');
        if (format.revisionLength > 0) {
            characterFormat[revisionIdsProperty[keywordIndex]] = [];
            for (let x: number = 0; x < format.revisionLength; x++) {
                if (this.selectedRevisionId.indexOf(format.getRevision(x).revisionID) === -1) {
                    this.selectedRevisionId.push(format.getRevision(x).revisionID);
                }
                characterFormat[revisionIdsProperty[keywordIndex]].push(format.getRevision(x).revisionID);
            }
        }
        if (this.writeInlineStyles && !isInline) {
            characterFormat[inlineFormatProperty[keywordIndex]] = this.writeCharacterFormat(format, keywordIndex, true);
        }
        return characterFormat;
    }
    /**
     * @private
     */
    public writeParagraphFormat(format: WParagraphFormat, keywordIndex: number, isInline?: boolean): any {
        let paragraphFormat: any = {};
        if (this.skipExporting) {
            return paragraphFormat;
        }
        this.keywordIndex = isNullOrUndefined(this.keywordIndex) ? 0 : this.keywordIndex;
        HelperMethods.writeParagraphFormat(paragraphFormat, isInline, format, keywordIndex);
        paragraphFormat[listFormatProperty[keywordIndex]] = this.writeListFormat(format.listFormat, isInline);
        paragraphFormat[tabsProperty[keywordIndex]] = this.writeTabs(format.tabs);
        if (this.writeInlineStyles && !isInline) {
            paragraphFormat[inlineFormatProperty[keywordIndex]] = this.writeParagraphFormat(format, keywordIndex, true);
        }
        return paragraphFormat;
    }
    private writeThemes(source: Themes): any {
        let themes: any = {};
        themes[fontSchemeProperty[this.keywordIndex]] = {};
        themes[fontSchemeProperty[this.keywordIndex]][fontSchemeNameProperty[this.keywordIndex]] = source.fontScheme.fontSchemeName;
        themes[fontSchemeProperty[this.keywordIndex]][majorFontSchemeProperty[this.keywordIndex]] = this.writeMajorMinorFontScheme(source.fontScheme.majorFontScheme);
        themes[fontSchemeProperty[this.keywordIndex]][minorFontSchemeProperty[this.keywordIndex]] = this.writeMajorMinorFontScheme(source.fontScheme.minorFontScheme);
        return themes;
    }
    private writeMajorMinorFontScheme(source: MajorMinorFontScheme): any {
        let majorMinorFontScheme: any = {};
        majorMinorFontScheme[fontSchemeListProperty[this.keywordIndex]] = this.writeFontSchemeList(source.fontSchemeList);
        let keys: string [] = source.fontTypeface.keys;
        let fontTypeface: any = {};
        for(let key of keys) {
            fontTypeface[key] = source.fontTypeface.get(key);
        }
        majorMinorFontScheme[fontTypefaceProperty[this.keywordIndex]] = fontTypeface;
        return majorMinorFontScheme;
    }
    private writeFontSchemeList(source: FontSchemeStruct[]): any {
        let fontSchemeStructs: any = [];
        source.forEach(val => {
            let schemeStruct: any = {};
            schemeStruct[nameProperty[this.keywordIndex]] = val.name;
            schemeStruct[typefaceProperty[this.keywordIndex]] = val.typeface;
            schemeStruct[panoseProperty[this.keywordIndex]] = val.panose;
            fontSchemeStructs.push(schemeStruct);
        });
        return fontSchemeStructs;
    }
    private writeTabs(tabStops: WTabStop[]): any {
        if (isNullOrUndefined(tabStops) || tabStops.length < 1) {
            return undefined;
        }
        let tabs: any = [];
        for (let i: number = 0; i < tabStops.length; i++) {
            let tabStop: WTabStop = tabStops[i];
            let tab: any = {};
            tab[positionProperty[this.keywordIndex]] = tabStop.position;
            tab[deletePositionProperty[this.keywordIndex]] = tabStop.deletePosition;
            tab[tabJustificationProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getTabJustificationEnumValue(tabStop.tabJustification) : tabStop.tabJustification;
            tab[tabLeaderProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getTabLeaderEnumValue(tabStop.tabLeader) : tabStop.tabLeader;
            tabs.push(tab);
        }
        return tabs;
    }
    /**
     * @private
     */
    public writeListFormat(format: WListFormat, isInline?: boolean): any {
        let listFormat: any = {};
        let listIdValue: Object = format.getValue('listId');
        if (!isNullOrUndefined(listIdValue)) {
            listFormat[listIdProperty[this.keywordIndex]] = listIdValue;
            if (isNullOrUndefined(this.lists)) {
                this.lists = [];
            }
            if (this.lists.indexOf(format.listId) < 0) {
                this.lists.push(format.listId);
            }
        }
        let listLevelNumber: Object = format.getValue('listLevelNumber');
        if (!isNullOrUndefined(listLevelNumber)) {
            listFormat[listLevelNumberProperty[this.keywordIndex]] = listLevelNumber;
        }
        let nsid: Object = format.getValue('nsid');
        if (!isNullOrUndefined(nsid)) {
            listFormat[nsidProperty] = nsid;
        }
        return listFormat;
    }
    private writeTable(tableWidget: TableWidget, table: any, index: number, blocks: any): BlockWidget {
        let widget: IWidget = tableWidget.childWidgets[index];
        if (widget instanceof TableRowWidget) {
            if (this.writeRow(widget, table[rowsProperty[this.keywordIndex]])) {
                return undefined;
            }
        }
        let next: BlockWidget = tableWidget;
        do {
            tableWidget = next as TableWidget;
            next = tableWidget.nextSplitWidget as TableWidget;
        } while (next instanceof BlockWidget);

        next = tableWidget.nextRenderedWidget as BlockWidget;
        return (next instanceof BlockWidget && next.containerWidget.index === tableWidget.containerWidget.index) ? next : undefined;
    }
    private writeRow(rowWidget: TableRowWidget, rows: any): boolean {
        let next: TableRowWidget = rowWidget;
        do {
            rowWidget = next;
            next = this.writeRowInternal(next, rows);
            if (rowWidget === next) {
                return true;
            }
        } while (next instanceof TableRowWidget)
        return false;
    }
    private writeRowInternal(rowWidget: TableRowWidget, rows: any): TableRowWidget {
        if (!(rowWidget instanceof TableRowWidget)) {
            return rowWidget;
        }
        if (!rowWidget.isCellsHaveSameWidthUnit()) { 
            rowWidget.updateUniformWidthUnitForCells();
        }
        let row: any = this.createRow(rowWidget);
        rows.push(row);
        for (let i: number = 0; i < rowWidget.childWidgets.length; i++) {
            let widget: IWidget = rowWidget.childWidgets[i];
            if (widget instanceof TableCellWidget) {
                if (rowWidget.index === widget.rowIndex
                    && (isNullOrUndefined(this.startColumnIndex) || widget.columnIndex >= this.startColumnIndex)
                    && (isNullOrUndefined(this.endColumnIndex) || widget.columnIndex < this.endColumnIndex)) {
                    if (this.writeCell(widget, row[cellsProperty[this.keywordIndex]])) {
                        return rowWidget;
                    }
                }
            }
        }
        let next: TableRowWidget = rowWidget;
        do {
            rowWidget = next;
            next = rowWidget.nextRenderedWidget as TableRowWidget;
            if (!isNullOrUndefined(rowWidget.ownerTable.bodyWidget) && next && ((rowWidget.ownerTable.index !== next.ownerTable.index &&
                rowWidget.ownerTable.bodyWidget.sectionIndex === next.ownerTable.bodyWidget.sectionIndex)
                || rowWidget.ownerTable.bodyWidget.sectionIndex !== next.ownerTable.bodyWidget.sectionIndex)) {
                next = undefined;
            }
        } while (next instanceof TableRowWidget && next.index === rowWidget.index);
        return next;
    }
    private writeCell(cellWidget: TableCellWidget, cells: any): boolean {
        let cell: any = this.createCell(cellWidget);
        cells.push(cell);
        let firstBlock: BlockWidget = cellWidget.firstChild as BlockWidget;
        if (isNullOrUndefined(firstBlock) && !isNullOrUndefined(cellWidget.nextSplitWidget) && !isNullOrUndefined(cellWidget.nextSplitWidget.firstChild)) {
            firstBlock = cellWidget.nextSplitWidget.firstChild as BlockWidget;
        }
        do {
            firstBlock = this.writeBlock(firstBlock as BlockWidget, 0, cell[blocksProperty[this.keywordIndex]]);
        } while (firstBlock);
        return this.endCell instanceof TableCellWidget ? this.endCell.cellFormat === cellWidget.cellFormat : false;
    }
    private createTable(tableWidget: TableWidget): any {
        let table: any = {};
        if (isNullOrUndefined(this.keywordIndex)) {
            this.keywordIndex = 0;
        }
        table[rowsProperty[this.keywordIndex]] = [];
        table[gridProperty[this.keywordIndex]] = [];
        for (let i: number = 0; i < tableWidget.tableHolder.columns.length; i++) {
            table[gridProperty[this.keywordIndex]][i] = tableWidget.tableHolder.columns[i].preferredWidth;
        }
        table[tableFormatProperty[this.keywordIndex]] = this.writeTableFormat(tableWidget.tableFormat, this.keywordIndex);
        table[descriptionProperty[this.keywordIndex]] = tableWidget.tableFormat.description;
        table[titleProperty[this.keywordIndex]] = tableWidget.tableFormat.title;
        table[columnCountProperty[this.keywordIndex]] = tableWidget.tableHolder.columns.length;
        this.writeTablePositioning(table, tableWidget);
        return table;
    }
    private writeTablePositioning(table: any, tableWidget: TableWidget): void {
        if (tableWidget.wrapTextAround) {
            table[wrapTextAroundProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(tableWidget.wrapTextAround, this.keywordIndex);
            table[positioningProperty[this.keywordIndex]] = {};
            table[positioningProperty[this.keywordIndex]][allowOverlapProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(tableWidget.positioning.allowOverlap, this.keywordIndex);
            if(!isNullOrUndefined(tableWidget.positioning.distanceBottom)) {
                table[positioningProperty[this.keywordIndex]][distanceBottomProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(tableWidget.positioning.distanceBottom);
            }
            if(!isNullOrUndefined(tableWidget.positioning.distanceLeft)) {
                table[positioningProperty[this.keywordIndex]][distanceLeftProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(tableWidget.positioning.distanceLeft);
            }
            if(!isNullOrUndefined(tableWidget.positioning.distanceRight)) {
                table[positioningProperty[this.keywordIndex]][distanceRightProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(tableWidget.positioning.distanceRight);
            }
            if(!isNullOrUndefined(tableWidget.positioning.distanceTop)) {
                table[positioningProperty[this.keywordIndex]][distanceTopProperty[this.keywordIndex]] = HelperMethods.convertPixelToPoint(tableWidget.positioning.distanceTop);
            }
            if (!isNullOrUndefined(tableWidget.positioning.verticalAlignment)) {
                table[positioningProperty[this.keywordIndex]][verticalAlignmentProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getTableVerticalPositionEnumValue(tableWidget.positioning.verticalAlignment): tableWidget.positioning.verticalAlignment;
            }
            if (!isNullOrUndefined(tableWidget.positioning.verticalOrigin)) {
                table[positioningProperty[this.keywordIndex]][verticalOriginProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getTableVerticalRelationEnumValue(tableWidget.positioning.verticalOrigin): tableWidget.positioning.verticalOrigin;
            }
            table[positioningProperty[this.keywordIndex]][verticalPositionProperty[this.keywordIndex]] = tableWidget.positioning.verticalPosition;
            if (!isNullOrUndefined(tableWidget.positioning.horizontalAlignment)) {
                table[positioningProperty[this.keywordIndex]][horizontalAlignmentProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getTableHorizontalPositionEnumValue(tableWidget.positioning.horizontalAlignment): tableWidget.positioning.horizontalAlignment;
            }
            if (!isNullOrUndefined(tableWidget.positioning.horizontalOrigin)) {
                table[positioningProperty[this.keywordIndex]][horizontalOriginProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getTableHorizontalRelationEnumValue(tableWidget.positioning.horizontalOrigin): tableWidget.positioning.horizontalOrigin;
            }
            table[positioningProperty[this.keywordIndex]][horizontalPositionProperty[this.keywordIndex]] = tableWidget.positioning.horizontalPosition;
        }
    }
    private createRow(rowWidget: TableRowWidget): any {
        let row: any = {};
        row[cellsProperty[this.keywordIndex]] = [];
        row[rowFormatProperty[this.keywordIndex]] = this.writeRowFormat(rowWidget.rowFormat, this.keywordIndex);
        if (rowWidget.hasOwnProperty('contentControlProperties')) {
            row[contentControlPropertiesProperty[this.keywordIndex]] = this.contentControlProperty(rowWidget.contentControlProperties);
        }
        return row;
    }
    private createCell(cellWidget: TableCellWidget): any {
        let cell: any = {};
        cell[blocksProperty[this.keywordIndex]] = [];
        cell[cellFormatProperty[this.keywordIndex]] = this.writeCellFormat(cellWidget.cellFormat, this.keywordIndex);
        cell[columnIndexProperty[this.keywordIndex]] = cellWidget.columnIndex;
        if (cellWidget.hasOwnProperty('contentControlProperties')) {
            cell[contentControlPropertiesProperty[this.keywordIndex]] = this.contentControlProperty(cellWidget.contentControlProperties);
            let cellContentControl: any = {};
            const contentControlInsideCell: any = this.getCellContentControlWidget(cellWidget);
            cellContentControl[isInsertRevisionProperty[this.keywordIndex]] = !isNullOrUndefined(contentControlInsideCell) ? contentControlInsideCell.isInsertRevision : false;
            cellContentControl[isDeleteRevisionProperty[this.keywordIndex]] = !isNullOrUndefined(contentControlInsideCell) ? contentControlInsideCell.isDeleteRevision : false;
            cellContentControl[authorNameProperty[this.keywordIndex]] = !isNullOrUndefined(contentControlInsideCell) ? contentControlInsideCell.authorName : "";
            cellContentControl[revDateTimeProperty[this.keywordIndex]] = !isNullOrUndefined(contentControlInsideCell) ? contentControlInsideCell.revDateTime : "";
            cell[cellContentControlProperty[this.keywordIndex]] = cellContentControl;
        }
        return cell;
    }
    private getCellContentControlWidget(cellWidget: TableCellWidget): ContentControl | undefined {
        const paragraph: ParagraphWidget = cellWidget.firstChild as ParagraphWidget;
        if (isNullOrUndefined(paragraph) || paragraph.childWidgets.length === 0) {
            return undefined;
        }
        const line: LineWidget = paragraph.childWidgets[0] as LineWidget;
        const target: ElementBox = line.children[0];
        return (target instanceof ContentControl) ? target : undefined;
    }
    /**
     * @private
     */
    public writeShading(wShading: WShading, keyIndex: number): any {
        let shading: any = {};
        shading[backgroundColorProperty[keyIndex]] = wShading.hasValue('backgroundColor') ? wShading.backgroundColor : undefined;
        shading[foregroundColorProperty[keyIndex]] = wShading.hasValue('foregroundColor') ? wShading.foregroundColor : undefined;
        shading[textureProperty[keyIndex]] = wShading.hasValue('textureStyle') ? 
        keyIndex == 1 ? this.getTextureStyleEnumValue(wShading.textureStyle) : wShading.textureStyle : undefined;
        return shading;
    }

    private writeBorders(wBorders: WBorders, keyIndex: number): any {
        let borders: any = {};
        borders[topProperty[keyIndex]] = HelperMethods.writeBorder(wBorders.top, keyIndex);
        borders[leftProperty[keyIndex]] = HelperMethods.writeBorder(wBorders.left, keyIndex);
        borders[rightProperty[keyIndex]] = HelperMethods.writeBorder(wBorders.right, keyIndex);
        borders[bottomProperty[keyIndex]] = HelperMethods.writeBorder(wBorders.bottom, keyIndex);
        borders[diagonalDownProperty[keyIndex]] = HelperMethods.writeBorder(wBorders.diagonalDown, keyIndex);
        borders[diagonalUpProperty[keyIndex]] = HelperMethods.writeBorder(wBorders.diagonalUp, keyIndex);
        borders[horizontalProperty[keyIndex]] = HelperMethods.writeBorder(wBorders.horizontal, keyIndex);
        borders[verticalProperty[keyIndex]] = HelperMethods.writeBorder(wBorders.vertical, keyIndex);
        return borders;
    }
    /**
     * @private
     */
    public writeCellFormat(wCellFormat: WCellFormat, keyIndex: number): any {
        let cellFormat: any = {};
        cellFormat[bordersProperty[keyIndex]] = this.writeBorders(wCellFormat.borders, keyIndex);
        cellFormat[shadingProperty[keyIndex]] = this.writeShading(wCellFormat.shading, keyIndex);
        cellFormat[topMarginProperty[keyIndex]] = wCellFormat.hasValue('topMargin') ? wCellFormat.topMargin : undefined;
        cellFormat[rightMarginProperty[keyIndex]] = wCellFormat.hasValue('rightMargin') ? wCellFormat.rightMargin : undefined;
        cellFormat[leftMarginProperty[keyIndex]] = wCellFormat.hasValue('leftMargin') ? wCellFormat.leftMargin : undefined;
        cellFormat[bottomMarginProperty[keyIndex]] = wCellFormat.hasValue('bottomMargin') ? wCellFormat.bottomMargin : undefined;
        cellFormat[preferredWidthProperty[keyIndex]] = wCellFormat.hasValue('preferredWidth') ? wCellFormat.preferredWidth : undefined;
        cellFormat[preferredWidthTypeProperty[keyIndex]] = wCellFormat.hasValue('preferredWidthType') ? keyIndex == 1 ? this.getWidthTypeEnumValue(wCellFormat.preferredWidthType) : wCellFormat.preferredWidthType : undefined;
        cellFormat[cellWidthProperty[keyIndex]] = wCellFormat.hasValue('cellWidth') ? wCellFormat.cellWidth : undefined;
        cellFormat[columnSpanProperty[keyIndex]] = wCellFormat.columnSpan;
        cellFormat[rowSpanProperty[keyIndex]] = wCellFormat.rowSpan;
        cellFormat[verticalAlignmentProperty[keyIndex]] = wCellFormat.hasValue('verticalAlignment') ? keyIndex == 1 ? this.getCellVerticalAlignmentEnumValue(wCellFormat.verticalAlignment) : wCellFormat.verticalAlignment : undefined;
        cellFormat[verticallyMergedCellsKeepWithNext[keyIndex]] = wCellFormat.hasValue('verticallyMergedCellsKeepWithNext') ? wCellFormat.verticallyMergedCellsKeepWithNext : undefined;
        return cellFormat;
    }
    private writeRowFormat(wRowFormat: WRowFormat, keyIndex: number): any {
        let rowFormat: any = {};
        let revisionIds: any = [];
        this.assignRowFormat(rowFormat, wRowFormat, keyIndex);
        for (let j: number = 0; j < wRowFormat.revisionLength; j++) {
            rowFormat[revisionIdsProperty[keyIndex]] = this.writeRowRevisions(wRowFormat.getRevision(j), revisionIds);
        }
        return rowFormat;
    }
    /**
     * @private
     */
    public assignRowFormat(rowFormat: any, wRowFormat: WRowFormat, keyIndex: number): void {
        rowFormat[heightProperty[keyIndex]] = wRowFormat.hasValue('height') ? wRowFormat.height : undefined;
        rowFormat[allowBreakAcrossPagesProperty[keyIndex]] = wRowFormat.hasValue('allowBreakAcrossPages') ? HelperMethods.getBoolInfo(wRowFormat.allowBreakAcrossPages, this.keywordIndex) : undefined;
        rowFormat[heightTypeProperty[keyIndex]] = wRowFormat.hasValue('heightType') ? this.keywordIndex == 1 ? this.getHeighTypeEnumValue(wRowFormat.heightType) : wRowFormat.heightType : undefined;
        rowFormat[isHeaderProperty[keyIndex]] = wRowFormat.hasValue('isHeader') ? HelperMethods.getBoolInfo(wRowFormat.isHeader, this.keywordIndex) : undefined;
        rowFormat[bordersProperty[keyIndex]] = this.writeBorders(wRowFormat.borders, keyIndex);
        rowFormat[gridBeforeProperty[keyIndex]] = wRowFormat.gridBefore;
        rowFormat[gridBeforeWidthProperty[keyIndex]] = wRowFormat.hasValue('gridBeforeWidth') ? wRowFormat.gridBeforeWidth : undefined;
        rowFormat[gridBeforeWidthTypeProperty[keyIndex]] = wRowFormat.hasValue('gridBeforeWidthType') ? this.keywordIndex == 1 ? this.getWidthTypeEnumValue(wRowFormat.gridBeforeWidthType) : wRowFormat.gridBeforeWidthType : undefined;
        if (wRowFormat.hasValue('gridBeforeWidth') && !wRowFormat.hasValue('gridBeforeWidthType')) {
            if (this.keywordIndex === 0) {
                rowFormat[gridBeforeWidthTypeProperty[keyIndex]] = "Point";
            } else {
                rowFormat[gridBeforeWidthTypeProperty[keyIndex]] = 2;
            }
        }
        rowFormat[gridAfterProperty[keyIndex]] = wRowFormat.gridAfter;
        rowFormat[gridAfterWidthProperty[keyIndex]] = wRowFormat.hasValue('gridAfterWidth') ? wRowFormat.gridAfterWidth : undefined;
        rowFormat[gridAfterWidthTypeProperty[keyIndex]] = wRowFormat.hasValue('gridAfterWidthType') ? this.keywordIndex == 1 ? this.getWidthTypeEnumValue(wRowFormat.gridAfterWidthType) : wRowFormat.gridAfterWidthType : undefined;
        if (wRowFormat.hasValue('gridAfterWidth') && !wRowFormat.hasValue('gridAfterWidthType')) {
            if (this.keywordIndex === 0) {
                rowFormat[gridAfterWidthTypeProperty[keyIndex]] = "Point";
            } else {
                rowFormat[gridAfterWidthTypeProperty[keyIndex]] = 2;
            }
        }
        rowFormat[leftMarginProperty[keyIndex]] = wRowFormat.hasValue('leftMargin') ? wRowFormat.leftMargin : undefined;
        rowFormat[topMarginProperty[keyIndex]] = wRowFormat.hasValue('topMargin') ? wRowFormat.topMargin : undefined;
        rowFormat[rightMarginProperty[keyIndex]] = wRowFormat.hasValue('rightMargin') ? wRowFormat.rightMargin : undefined;
        rowFormat[bottomMarginProperty[keyIndex]] = wRowFormat.hasValue('bottomMargin') ? wRowFormat.bottomMargin : undefined;
        rowFormat[leftIndentProperty[keyIndex]] = wRowFormat.hasValue('leftIndent') ? wRowFormat.leftIndent : undefined;
        rowFormat[verticallyMergedCellsLeftMarginProperty[keyIndex]] = wRowFormat.hasValue('verticallyMergedCellsLeftMargin') ? wRowFormat.verticallyMergedCellsLeftMargin : undefined;
        rowFormat[verticallyMergedCellsRightMarginProperty[keyIndex]] = wRowFormat.hasValue('verticallyMergedCellsRightMargin') ? wRowFormat.verticallyMergedCellsRightMargin : undefined;
        rowFormat[verticallyMergedCellsTopMarginProperty[keyIndex]] = wRowFormat.hasValue('verticallyMergedCellsTopMargin') ? wRowFormat.verticallyMergedCellsTopMargin : undefined;
        rowFormat[verticallyMergedCellsBottomMarginProperty[keyIndex]] = wRowFormat.hasValue('verticallyMergedCellsBottomMargin') ? wRowFormat.verticallyMergedCellsBottomMargin : undefined;
    }
    private writeRowRevisions(wrevisions: RevisionBase, revisionIds: any): any {
        if (this.selectedRevisionId.indexOf(wrevisions.revisionID) === -1) {
            this.selectedRevisionId.push(wrevisions.revisionID);
        }
        revisionIds.push(wrevisions.revisionID);
        return revisionIds;
    }
    /**
     * @private
     */
    public writeTableFormat(wTableFormat: WTableFormat, keyIndex: number): any {
        let tableFormat: any = {};
        tableFormat[bordersProperty[keyIndex]] = this.writeBorders(wTableFormat.borders, keyIndex);
        tableFormat[shadingProperty[keyIndex]] = this.writeShading(wTableFormat.shading, keyIndex);
        tableFormat[cellSpacingProperty[keyIndex]] = wTableFormat.hasValue('cellSpacing') ? wTableFormat.cellSpacing : undefined;
        tableFormat[leftIndentProperty[keyIndex]] = wTableFormat.hasValue('leftIndent') ? wTableFormat.leftIndent : undefined;
        tableFormat[tableAlignmentProperty[keyIndex]] = wTableFormat.hasValue('tableAlignment') ? this.keywordIndex == 1 ? this.getTableAlignmentEnumValue(wTableFormat.tableAlignment) : wTableFormat.tableAlignment : undefined;
        tableFormat[topMarginProperty[keyIndex]] = wTableFormat.hasValue('topMargin') ? wTableFormat.topMargin : undefined;
        tableFormat[rightMarginProperty[keyIndex]] = wTableFormat.hasValue('rightMargin') ? wTableFormat.rightMargin : undefined;
        tableFormat[leftMarginProperty[keyIndex]] = wTableFormat.hasValue('leftMargin') ? wTableFormat.leftMargin : undefined;
        tableFormat[bottomMarginProperty[keyIndex]] = wTableFormat.hasValue('bottomMargin') ? wTableFormat.bottomMargin : undefined;
        tableFormat[preferredWidthProperty[keyIndex]] = wTableFormat.hasValue('preferredWidth') ? wTableFormat.preferredWidth : undefined;
        tableFormat[preferredWidthTypeProperty[keyIndex]] = wTableFormat.hasValue('preferredWidthType') ? this.keywordIndex == 1 ? this.getWidthTypeEnumValue(wTableFormat.preferredWidthType) : wTableFormat.preferredWidthType : undefined;
        tableFormat[bidiProperty[keyIndex]] = wTableFormat.hasValue('bidi') ? HelperMethods.getBoolInfo(wTableFormat.bidi, this.keywordIndex) : undefined;
        tableFormat[allowAutoFitProperty[keyIndex]] = wTableFormat.hasValue('allowAutoFit') ? HelperMethods.getBoolInfo(wTableFormat.allowAutoFit, this.keywordIndex) : undefined;
        tableFormat[styleNameProperty[keyIndex]] = !isNullOrUndefined(wTableFormat.styleName) ? wTableFormat.styleName : undefined;
        if (this.owner.documentHelper.isCopying && this.documentHelper.selection && this.documentHelper.selection.isWholeColumnSelected()) {
            tableFormat[lastParagraphMarkCopiedProperty[this.keywordIndex]] = true;
        }
        return tableFormat;
    }
    private footnotes(documentHelper: DocumentHelper): void {
        this.isWriteEndFootNote = true;
        for (let i: number = 0; i < documentHelper.owner.docxRenderer.footnotes.separator.length; i++) {
            this.seprators(documentHelper);
        }
        this.isWriteEndFootNote = false;
    }
    private seprators(documentHelper: any): any {
        if (documentHelper.owner.docxRenderer.footnotes.separator.length > 0) {
            this.document[footnotesProperty[this.keywordIndex]] = {};
            this.document[footnotesProperty[this.keywordIndex]][separatorProperty[this.keywordIndex]] = [];
            for (let i: number = 0; i < documentHelper.owner.docxRenderer.footnotes.separator.length; i++) {
                this.writeBlock(documentHelper.owner.docxRenderer.footnotes.separator[i], 0, this.document[footnotesProperty[this.keywordIndex]][separatorProperty[this.keywordIndex]]);
            }
        }
        if (documentHelper.owner.docxRenderer.footnotes.continuationSeparator.length > 0) {
            this.document[footnotesProperty[this.keywordIndex]][continuationSeparatorProperty[this.keywordIndex]] = [];
            for (let i: number = 0; i < documentHelper.owner.docxRenderer.footnotes.continuationSeparator.length; i++) {
                this.writeBlock(documentHelper.owner.docxRenderer.footnotes.continuationSeparator[i], 0, this.document[footnotesProperty[this.keywordIndex]][continuationSeparatorProperty[this.keywordIndex]]);
            }
        }
        if (documentHelper.owner.docxRenderer.footnotes.continuationNotice.length > 0) {
            this.document[footnotesProperty[this.keywordIndex]][continuationNoticeProperty[this.keywordIndex]] = [];
            for (let i: number = 0; i < documentHelper.owner.docxRenderer.footnotes.continuationNotice.length; i++) {
                this.writeBlock(documentHelper.owner.docxRenderer.footnotes.continuationNotice[i], 0, this.document[footnotesProperty[this.keywordIndex]][continuationNoticeProperty[this.keywordIndex]]);
            }
        }
    }
    private endnotes(documentHelper: DocumentHelper): void {
        this.isWriteEndFootNote = true;
        for (let i: number = 0; i < this.docxRenderer.endnotes.separator.length; i++) {
            this.endnoteSeparator(documentHelper);
        }
        this.isWriteEndFootNote = false;
    }
    private endnoteSeparator(documentHelper: DocumentHelper): void {
        if (documentHelper.owner.docxRenderer.endnotes.separator.length > 0) {
            this.document[endnotesProperty[this.keywordIndex]] = {};
            this.document[endnotesProperty[this.keywordIndex]][separatorProperty[this.keywordIndex]] = [];
            for (let i: number = 0; i < documentHelper.owner.docxRenderer.endnotes.separator.length; i++) {
                this.writeBlock(documentHelper.owner.docxRenderer.endnotes.separator[i], 0, this.document[endnotesProperty[this.keywordIndex]][separatorProperty[this.keywordIndex]]);
            }
        }
        if (documentHelper.owner.docxRenderer.endnotes.continuationSeparator.length > 0) {
            this.document[endnotesProperty[this.keywordIndex]][continuationSeparatorProperty[this.keywordIndex]] = [];
            for (let i: number = 0; i < documentHelper.owner.docxRenderer.endnotes.continuationSeparator.length; i++) {
                this.writeBlock(documentHelper.owner.docxRenderer.endnotes.continuationSeparator[i], 0, this.document[endnotesProperty[this.keywordIndex]][continuationSeparatorProperty[this.keywordIndex]]);
            }
        }
        if (documentHelper.owner.docxRenderer.endnotes.continuationNotice.length > 0) {
            this.document[endnotesProperty[this.keywordIndex]][continuationNoticeProperty[this.keywordIndex]] = [];
            for (let i: number = 0; i < documentHelper.owner.docxRenderer.endnotes.continuationNotice.length; i++) {
                this.writeBlock(documentHelper.owner.docxRenderer.endnotes.continuationNotice[i], 0, this.document[endnotesProperty[this.keywordIndex]][continuationNoticeProperty[this.keywordIndex]]);
            }
        }
    }
    private writeStyles(documentHelper: DocumentHelper): void {
        let styles: Object[] = [];
        this.document[stylesProperty[this.keywordIndex]] = [];
        for (let i: number = 0; i < documentHelper.styles.length; i++) {
            this.document[stylesProperty[this.keywordIndex]].push(this.writeStyle(documentHelper.styles.getItem(i) as WStyle));
        }
    }
    /**
     * @private
     */
    public writeStyle(style: WStyle): any {
        let wStyle: any = {};
        wStyle[nameProperty[this.keywordIndex]] = style.name;
        if (style.type === 'Paragraph') {
            wStyle[typeProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getStyleTypeEnumValue(style.type) : style.type;
            wStyle[paragraphFormatProperty[this.keywordIndex]] = this.writeParagraphFormat((style as any).paragraphFormat, this.keywordIndex);
            wStyle[characterFormatProperty[this.keywordIndex]] = this.writeCharacterFormat((style as any).characterFormat, this.keywordIndex);
        }
        if (style.type === 'Character') {
            wStyle[typeProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getStyleTypeEnumValue(style.type) : style.type;
            wStyle[characterFormatProperty[this.keywordIndex]] = this.writeCharacterFormat((style as any).characterFormat, this.keywordIndex);
        }
        if (style.type === 'Table') {
            wStyle[typeProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getStyleTypeEnumValue(style.type) : style.type;
        }
        if (!isNullOrUndefined(style.basedOn)) {
            wStyle[basedOnProperty[this.keywordIndex]] = style.basedOn.name;
        }
        if (!isNullOrUndefined(style.link)) {
            wStyle[linkProperty[this.keywordIndex]] = style.link.name;
        }
        if (!isNullOrUndefined(style.next)) {
            wStyle[nextProperty[this.keywordIndex]] = style.next.name;
        }
        return wStyle;
    }
    public writeRevisions(documentHelper: DocumentHelper): void {
        this.document[revisionsProperty[this.keywordIndex]] = [];
        for (let i: number = 0; i < documentHelper.owner.revisions.changes.length; i++) {
            if (this.isExport ||
                (!this.isExport && !this.owner.enableTrackChanges && this.selectedRevisionId.indexOf(documentHelper.owner.revisions.changes[i].revisionID) !== -1)) {
                this.document[revisionsProperty[this.keywordIndex]].push(this.writeRevision(documentHelper.owner.revisions.changes[i]));
            }
        }
    }
    private writeRevision(revisions: Revision): any {
        let revision: any = {};
        revision[authorProperty[this.keywordIndex]] = revisions.author;
        revision[dateProperty[this.keywordIndex]] = revisions.date;
        revision[revisionTypeProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getRevisionTypeEnumValue(revisions.revisionType) : revisions.revisionType;
        revision[revisionIdProperty[this.keywordIndex]] = revisions.revisionID;
        revision[customDataProperty[this.keywordIndex]] = revisions.customData;
        return revision;
    }
    public writeComments(documentHelper: DocumentHelper): void {
        this.document[commentsProperty[this.keywordIndex]] = [];
        for (let i: number = 0; i < documentHelper.owner.docxRenderer.comments.length; i++) {
            if ((this.docxRenderer.comments[i].isPosted || this.docxRenderer.comments[i].isReply) && (this.isExport ||
                (!this.isExport && this.selectedCommentsId.indexOf(this.docxRenderer.comments[i].commentId) !== -1))) {
            // if (this.isExport ||
            //     (!this.isExport && this.selectedCommentsId.indexOf(this.layouter.comments[i].commentId) !== -1)) {
                this.document[commentsProperty[this.keywordIndex]].push(this.writeComment(this.docxRenderer.comments[i]));
            }
        }
    }
    public writeCustomXml(documentHelper: DocumentHelper): void {
        this.document[customXmlProperty[this.keywordIndex]] = [];
        for (let i: number = 0; i < documentHelper.owner.docxRenderer.customXmlData.length; i++) {
            let customXml: any = {};
            let key: string = documentHelper.owner.docxRenderer.customXmlData.keys[i];
            customXml[itemIDProperty[this.keywordIndex]] = key;
            let xmlValue: string = this.docxRenderer.customXmlData.get(key);
            customXml[xmlProperty[this.keywordIndex]] = xmlValue;
            this.document[customXmlProperty[this.keywordIndex]].push(customXml);
        }
    }
    public writeImages(documentHelper: DocumentHelper): void {
        this.document[imagesProperty[this.keywordIndex]] = {};
        for (let i = 0; i < this.images.length; i++) {
            let image: ImageElementBox = this.images[i];
            let key: number = parseInt(image.imageString, 10);
            let base64ImageString: string[] = documentHelper.owner.docxRenderer.images.get(key).slice();
            if (!isNullOrUndefined(image.hasImageReference) && !image.hasImageReference) {
                let urlImage: string[] = [];
                for (let j: number = 0; j < base64ImageString.length; j++) {
                    if (this.startsWith(base64ImageString[j], "https://") || this.startsWith(base64ImageString[j], "http://") || this.startsWith(base64ImageString[j], "file://")) {
                        urlImage.push(base64ImageString[j]);
                    }
                }
                base64ImageString = urlImage.length > 0 ? urlImage : base64ImageString;
            }
            this.document[imagesProperty[this.keywordIndex]][key] = base64ImageString;
        }
    }
    public startsWith(sourceString: string, startString: string): boolean {
        return startString.length > 0 && sourceString.substring(0, startString.length) === startString;
    }
    private writeComment(comments: CommentElementBox): any {
        let comment: any = {};
        comment[commentIdProperty[this.keywordIndex]] = comments.commentId;
        comment[authorProperty[this.keywordIndex]] = comments.author;
        comment[dateProperty[this.keywordIndex]] = comments.date;
        comment[blocksProperty[this.keywordIndex]] = HelperMethods.commentInlines(comments.text, comments.mentions, this.keywordIndex);
        comment[doneProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(comments.isResolved, this.keywordIndex);
        comment[replyCommentsProperty[this.keywordIndex]] = [];
        for (let i: number = 0; i < comments.replyComments.length; i++) {
            comment[replyCommentsProperty[this.keywordIndex]].push(this.writeComment(comments.replyComments[i]));
        }
        return comment;
    }

    private writeLists(documentHelper: DocumentHelper): void {
        let abstractLists: number[] = [];
        this.document[listsProperty[this.keywordIndex]] = [];
        for (let i: number = 0; i < documentHelper.owner.docxRenderer.lists.length; i++) {
            let list: WList = documentHelper.owner.docxRenderer.lists[i];
            if (this.lists.indexOf(list.listId) > -1) {
                this.document[listsProperty[this.keywordIndex]].push(this.writeList(list));
                if (abstractLists.indexOf(list.abstractListId) < 0) {
                    abstractLists.push(list.abstractListId);
                }
            }
        }
        this.document[abstractListsProperty[this.keywordIndex]] = [];
        for (let i: number = 0; i < documentHelper.abstractLists.length; i++) {
            let abstractList: WAbstractList = documentHelper.abstractLists[i];
            if (abstractLists.indexOf(abstractList.abstractListId) > -1) {
                this.document[abstractListsProperty[this.keywordIndex]].push(this.writeAbstractList(abstractList));
            }
        }
    }
    /**
     * @private
     */
    public writeAbstractList(wAbstractList: WAbstractList): any {
        let abstractList: any = {};
        abstractList[abstractListIdProperty[this.keywordIndex]] = wAbstractList.abstractListId;
        abstractList[nsidProperty] = wAbstractList.nsid;
        abstractList[levelsProperty[this.keywordIndex]] = [];
        for (let i: number = 0; i < wAbstractList.levels.length; i++) {
            abstractList[levelsProperty[this.keywordIndex]][i] = this.writeListLevel(wAbstractList.levels[i]);
        }
        return abstractList;
    }
    /**
     * @private
     */
    public writeList(wList: WList): any {
        let list: any = {};
        if (!isNullOrUndefined(wList)) {
            list[abstractListIdProperty[this.keywordIndex]] = wList.abstractListId;
            list[levelOverridesProperty[this.keywordIndex]] = [];
            for (let i: number = 0; i < wList.levelOverrides.length; i++) {
                list[levelOverridesProperty[this.keywordIndex]].push(this.writeLevelOverrides(wList.levelOverrides[i]));
            }
            list[listIdProperty[this.keywordIndex]] = wList.listId;
            list[nsidProperty] = wList.nsid;
        }
        return list;
    }
    private writeLevelOverrides(wlevel: WLevelOverride): any {
        let levelOverrides: any = {};
        levelOverrides[levelNumberProperty[this.keywordIndex]] = wlevel.levelNumber;
        if (wlevel.overrideListLevel) {
            levelOverrides[overrideListLevelProperty[this.keywordIndex]] = this.writeListLevel(wlevel.overrideListLevel);
        }
        levelOverrides[startAtProperty[this.keywordIndex]] = wlevel.startAt;
        return levelOverrides;
    }
    private writeListLevel(wListLevel: WListLevel): any {
        let listLevel: any = {};

        listLevel[characterFormatProperty[this.keywordIndex]] = this.writeCharacterFormat(wListLevel.characterFormat, this.keywordIndex);
        listLevel[paragraphFormatProperty[this.keywordIndex]] = this.writeParagraphFormat(wListLevel.paragraphFormat, this.keywordIndex);

        listLevel[isLegalStyleNumberingProperty[this.keywordIndex]] = HelperMethods.getBoolInfo(wListLevel.isLegalStyleNumbering, this.keywordIndex);
        listLevel[followCharacterProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getFollowCharacterType(wListLevel.followCharacter) : wListLevel.followCharacter;
        if (wListLevel.numberAlignment !== 'Left') {
            listLevel[numberAlignmentProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getListNumberAlignmentEnumValue(wListLevel.numberAlignment) : wListLevel.numberAlignment;
        }
        listLevel[listLevelPatternProperty[this.keywordIndex]] = this.keywordIndex == 1 ? this.getListLevelPatternEnumValue(wListLevel.listLevelPattern) : wListLevel.listLevelPattern;
        listLevel[numberFormatProperty[this.keywordIndex]] = wListLevel.numberFormat;
        listLevel[paraStyleNameProperty[this.keywordIndex]] = wListLevel.paraStyleName;
        listLevel[restartLevelProperty[this.keywordIndex]] = wListLevel.restartLevel;
        listLevel[startAtProperty[this.keywordIndex]] = wListLevel.startAt;

        return listLevel;
    }
    private getParentBlock(widget: BlockWidget): BlockWidget {
        if (widget.isInsideTable) {
            widget = this.owner.docxRenderer.layout.getParentTable(widget);
        }
        return widget;
    }
    private getParentCell(cell: TableCellWidget): TableCellWidget {
        while (cell.ownerTable.isInsideTable) {
            cell = cell.ownerTable.associatedCell;
        }
        return cell;
    }

    private getWidthTypeEnumValue(widthType: WidthType): number {
        switch (widthType) {
            case 'Auto':
                return 0;
            case 'Percent':
                return 1;
            case 'Point':
                return 2;
        }
    }
    private getTableAlignmentEnumValue(tableAlignment: TableAlignment): number {
        switch (tableAlignment) {
            case 'Left':
                return 0;
            case 'Center':
                return 1;
            case 'Right':
                return 2;
        }
    }

    private getTextureStyleEnumValue(textureStyle: TextureStyle): number {
        switch (textureStyle) {
            case 'TextureNone':
                return 0;
            case 'Texture2Pt5Percent':
                return 1;
            case 'Texture5Percent':
                return 2;
            case 'Texture7Pt5Percent':
                return 3;
            case 'Texture10Percent':
                return 4;
            case 'Texture12Pt5Percent':
                return 5;
            case 'Texture15Percent':
                return 6;
            case 'Texture17Pt5Percent':
                return 7;
            case 'Texture20Percent':
                return 8;
            case 'Texture22Pt5Percent':
                return 9;
            case 'Texture25Percent':
                return 10;
            case 'Texture27Pt5Percent':
                return 11;
            case 'Texture30Percent':
                return 12;
            case 'Texture32Pt5Percent':
                return 13;
            case 'Texture35Percent':
                return 14;
            case 'Texture37Pt5Percent':
                return 15;
            case 'Texture40Percent':
                return 16;
            case 'Texture42Pt5Percent':
                return 17;
            case 'Texture45Percent':
                return 18;
            case 'Texture47Pt5Percent':
                return 19;
            case 'Texture50Percent':
                return 20;
            case 'Texture52Pt5Percent':
                return 21;
            case 'Texture55Percent':
                return 22;
            case 'Texture57Pt5Percent':
                return 23;
            case 'Texture60Percent':
                return 24;
            case 'Texture62Pt5Percent':
                return 25;
            case 'Texture65Percent':
                return 26;
            case 'Texture67Pt5Percent':
                return 27;
            case 'Texture70Percent':
                return 28;
            case 'Texture72Pt5Percent':
                return 29;
            case 'Texture75Percent':
                return 30;
            case 'Texture77Pt5Percent':
                return 31;
            case 'Texture80Percent':
                return 32;
            case 'Texture82Pt5Percent':
                return 33;
            case 'Texture85Percent':
                return 34;
            case 'Texture87Pt5Percent':
                return 35;
            case 'Texture90Percent':
                return 36;
            case 'Texture92Pt5Percent':
                return 37;
            case 'Texture95Percent':
                return 38;
            case 'Texture97Pt5Percent':
                return 39;
            case 'TextureSolid':
                return 40;
            case 'TextureDarkHorizontal':
                return 41;
            case 'TextureDarkVertical':
                return 42;
            case 'TextureDarkDiagonalDown':
                return 43;
            case 'TextureDarkDiagonalUp':
                return 44;
            case 'TextureDarkCross':
                return 45;
            case 'TextureDarkDiagonalCross':
                return 46;
            case 'TextureHorizontal':
                return 47;
            case 'TextureVertical':
                return 48;
            case 'TextureDiagonalDown':
                return 49;
            case 'TextureDiagonalUp':
                return 50;
            case 'TextureCross':
                return 51;
            case 'TextureDiagonalCross':
                return 52;
        }
    }
    private getHeighTypeEnumValue(heightType: HeightType): number {
        switch (heightType) {
            case 'AtLeast':
                return 0;
            case 'Exactly':
                return 1;
            default:
                return 0;
        }
    }
    private getCellVerticalAlignmentEnumValue(cellVerticalAlignment: CellVerticalAlignment): number {
        switch (cellVerticalAlignment) {
            case 'Top':
                return 0;
            case 'Center':
                return 1;
            case 'Bottom':
                return 2;
        }
    }
    private getListLevelPatternEnumValue(listLevelPattern: ListLevelPattern): number {
        switch (listLevelPattern) {
            case 'None':
                return 0;
            case 'KanjiDigit':
            case 'Arabic':
                return 1;
            case 'UpRoman':
                return 2;
            case 'LowRoman':
                return 3;
            case 'UpLetter':
                return 4;
            case 'LowLetter':
                return 5;
            case 'Ordinal':
                return 6;
            case 'Number':
                return 7;
            case 'OrdinalText':
                return 8;
            case 'LeadingZero':
                return 9;
            case 'Bullet':
                return 10;
            case 'FarEast':
                return 11;
            case 'Special':
                return 12;
            case 'Hebrew1':
                return 14;
            case 'Hebrew2':
                return 15;
            case 'Arabic1':
                return 16;
            case 'Arabic2':
                return 17;
        }
    }
    private getStyleTypeEnumValue(styleType: StyleType): number {
        switch (styleType) {
            case 'Paragraph':
                return 0;
            case 'Character':
                return 1;
            case 'Table':
                return 2;
        }
    }
    private getProtectionTypeEnumValue(protectionType: ProtectionType): number {
        switch (protectionType) {
            case 'NoProtection':
                return 0;
            case 'ReadOnly':
                return 1;
            case 'FormFieldsOnly':
                return 2;
            case 'CommentsOnly':
                return 3;
            case 'RevisionsOnly':
                return 4;
        }
    }
    private getRevisionTypeEnumValue(revisionType: RevisionType): number {
        switch (revisionType) {
            case 'Insertion':
                return 1;
            case 'Deletion':
                return 2;
            case 'MoveTo':
                return 3;
            case 'MoveFrom':
                return 4;
        }
    }
    private getFootnoteTypeEnumValue(footnoteType: FootnoteType): number {
        switch (footnoteType) {
            case 'Footnote':
                return 0;
            case 'Endnote':
                return 1;
        }
    }
    private getFootnoteRestartIndexEnumValue(footnoteRestartIndex: FootnoteRestartIndex): number {
        switch (footnoteRestartIndex) {
            case 'DoNotRestart':
                return 0;
            case 'RestartForEachSection':
                return 1;
            case 'RestartForEachPage':
                return 2;
        }
    }
    private getFootEndNoteNumberFormatEnumValue(footEndNoteNumberFormat: FootEndNoteNumberFormat): number {
        switch (footEndNoteNumberFormat) {
            case 'Arabic':
                return 0;
            case 'UpperCaseRoman':
                return 1;
            case 'LowerCaseRoman':
                return 2;
            case 'UpperCaseLetter':
                return 3;
            case 'LowerCaseLetter':
                return 4;
        }
    }
    private getTextVerticalAlignmentEnumValue(textVerticalAlignment: VerticalAlignment): number {
        switch (textVerticalAlignment) {
            case 'Top':
                return 0;
            case 'Middle':
            case 'Center':
                return 1;
            case 'Bottom':
                return 2;
            default:
                return 0;
        }
    }
    private getShapeVerticalAlignmentEnumValue(shapeVerticalAlignment: VerticalAlignment): number {
        switch (shapeVerticalAlignment) {
            case 'None':
                return 0;
            case 'Top':
                return 1;
            case 'Center':
                return 2;
            case 'Bottom':
                return 3;
            case 'Inline':
                return 4;
            case 'Inside':
                return 5;
            case 'Outside':
                return 6;
            default:
                return 0;
        }
    }
    private getShapeHorizontalAlignmentEnumValue(shapeHorizontalAlignment: HorizontalAlignment): number {
        switch (shapeHorizontalAlignment) {
            case 'None':
                return 0;
            case 'Center':
                return 1;
            case 'Inside':
                return 2;
            case 'Left':
                return 3;
            case 'Outside':
                return 4;
            case 'Right':
                return 5;
        }
    }
    private getVerticalOriginEnumValue(verticalOrigin: VerticalOrigin): number {
        switch (verticalOrigin) {
            case 'Paragraph':
                return 0;
            case 'BottomMargin':
                return 1;
            case 'InsideMargin':
                return 2;
            case 'Line':
                return 3;
            case 'Margin':
                return 4;
            case 'OutsideMargin':
                return 5;
            case 'Page':
                return 6;
            case 'TopMargin':
                return 7;
        }
    }
    private getHorizontalOriginEnumValue(horizontalOrigin: HorizontalOrigin): number {
        switch (horizontalOrigin) {
            case 'Column':
                return 0;
            case 'Character':
                return 1;
            case 'InsideMargin':
                return 2;
            case 'LeftMargin':
                return 3;
            case 'Margin':
                return 4;
            case 'OutsideMargin':
                return 5;
            case 'Page':
                return 6;
            case 'RightMargin':
                return 7;
        }
    }
    private getTableVerticalRelationEnumValue(tableRelation: string): number {
        switch (tableRelation) {
            case 'Paragraph':
                return 0;
            case 'Margin':
                return 1;
            case 'Page':
                return 2;
            default:
                return 0;
        }
    }
    private getTableHorizontalRelationEnumValue(tableRelation: string): number {
        switch (tableRelation) {
            case 'Column':
                return 0;
            case 'Margin':
                return 1;
            case 'Page':
                return 2;
            default:
                return 0;
        }
    }

    private getTableVerticalPositionEnumValue(tableVerticalPosition: VerticalAlignment): number {
        switch (tableVerticalPosition) {
            case 'None':
                return 0;
            case 'Top':
                return 1;
            case 'Center':
                return 2;
            case 'Bottom':
                return 3;
            case 'Inside':
                return 4;
            case 'Outside':
                return 5;
            default:
                return 0;
        }
    }
    private getTableHorizontalPositionEnumValue(tableHorizontalPosition: HorizontalAlignment): number {
        switch (tableHorizontalPosition) {
            case 'Left':
                return 0;
            case 'Center':
                return 1;
            case 'Inside':
                return 2;
            case 'Outside':
                return 3;
            case 'Right':
                return 4;
            default:
                return 0;
        }
    }
    private getLineDashStyleEnumValue(lineDashStyle: LineDashing): number {
        switch (lineDashStyle) {
            case 'Solid':
                return 0;
            case 'Dash':
                return 1;
            case 'DashDot':
                return 2;
            case 'DashDotDot':
                return 3;
            case 'DashDotGEL':
                return 4;
            case 'DashGEL':
                return 5;
            case 'Dot':
                return 6;
            case 'DotGEL':
                return 7;
            case 'LongDashDotDotGEL':
                return 8;
            case 'LongDashDotGEL':
                return 9;
            case 'LongDashGEL':
                return 10;
        }
    }
    private getHorizontalPositionAbsEnumValue(horizontalPositionAbs: HorizontalAlignment): number {
        switch (horizontalPositionAbs) {
            case 'Left':
                return 0;
            case 'Center':
                return 1;
            case 'Right':
                return 2;
            case 'Inside':
                return 3;
            case 'Outside':
                return 4;
            default:
                return 0;
        }
    }
    private getTabJustificationEnumValue(tabJustification: TabJustification): number {
        switch (tabJustification) {
            case 'Left':
                return 0;
            case 'Bar':
                return 1;
            case 'Center':
                return 2;
            case 'Decimal':
                return 3;
            case 'List':
                return 4;
            case 'Right':
                return 5;
        }
    }
    private getTabLeaderEnumValue(tabLeader: TabLeader): number {
        switch (tabLeader) {
            case 'None':
                return 0;
            case 'Single':
                return 1;
            case 'Dot':
                return 2;
            case 'Hyphen':
                return 3;
            case 'Underscore':
                return 4;
        }
    }
    private getTextFormFieldTypeEnumValue(textFormFieldType: TextFormFieldType): number {
        switch (textFormFieldType) {
            case 'Text':
                return 0;
            case 'Number':
                return 1;
            case 'Date':
                return 2;
            case 'Calculation':
                return 3;
        }
    }
    private getTextFormFieldFormatEnumValue(textFormFieldFormat: string): number {
        switch (textFormFieldFormat) {
            case 'None':
                return 0;
            case 'FirstCapital':
                return 1;
            case 'Lowercase':
                return 2;
            case 'Uppercase':
                return 3;
            case 'Titlecase':
                return 4;
            default:
                return 0;
        }
    }
    private getCheckBoxSizeTypeEnumValue(checkBoxSizeType: CheckBoxSizeType): number {
        switch (checkBoxSizeType) {
            case 'Auto':
                return 0;
            case 'Exactly':
                return 1;
        }
    }
    private getContentControlAppearanceEnumValue(contentControlAppearance: string): number {
        switch (contentControlAppearance) {
            case 'BoundingBox':
                return 1;
            case 'Hidden':
                return 2;
            case 'Tags':
                return 3;
            default:
                return 1;
        }
    }
    private getContentControlTypeEnumValue(contentControlType: ContentControlType): number {
        switch (contentControlType) {
            case 'RichText':
                return 0;
            case 'BuildingBlockGallery':
                return 1;
            case 'CheckBox':
                return 2;
            case 'ComboBox':
                return 3;
            case 'Date':
                return 4;
            case 'DropDownList':
                return 5;
            case 'Group':
                return 6;
            case 'Picture':
                return 7;
            case 'RepeatingSection':
                return 8;
            case 'Text':
                return 9;
        }
    }
    private getDateCalendarTypeEnumValue(dateCalendarType: string): number {
        switch (dateCalendarType) {
            case 'Gregorian':
                return 0;
            case 'GregorianArabic':
                return 1;
            case 'GregorianEnglish':
                return 2;
            case 'GregorianMiddleEastFrench':
                return 3;
            case 'GregorianTransliteratedEnglish':
                return 4;
            case 'GregorianTransliteratedFrench':
                return 5;
            case 'Hebrew':
                return 6;
            case 'Hijri':
                return 7;
            case 'Japan':
                return 8;
            case 'Korean':
                return 9;
            case 'Saka':
                return 10;
            case 'Taiwan':
                return 11;
            case 'Thai':
                return 12;
            default:
                return 0;
        }
    }
    private getDateStorageFormatEnumValue(dateStorageFormat: string): number {
        switch (dateStorageFormat) {
            case 'DateStorageDate':
                return 1;
            case 'DateStorageDateTime':
                return 2;
            case 'DateStorageText':
                return 3;
            default:
                return 0;
        }
    }
    private getTextWrappingStyleEnumValue(textWrappingStyle: TextWrappingStyle): number {
        switch (textWrappingStyle) {
            case 'Inline':
                return 0;
            case 'InFrontOfText':
                return 1;
            case 'Square':
                return 2;
            case 'TopAndBottom':
                return 3;
            case 'Behind':
                return 4;
            default:
                return 0;
        }
    }
    private getTextWrappingTypeEnumValue(textWrappingType: TextWrappingType): number {
        switch (textWrappingType) {
            case 'Both':
                return 0;
            case 'Left':
                return 1;
            case 'Right':
                return 2;
            case 'Largest':
                return 3;
        }
    }
    private getCompatibilityModeEnumValue(compatibilityMode: CompatibilityMode): number {
        switch (compatibilityMode) {
            case 'Word2013':
                return 0;
            case 'Word2003':
                return 1;
            case 'Word2007':
                return 2;
            case 'Word2010':
                return 3;
        }
    }
    private getFillTypeEnumValue(fillType: FillType): number {
        switch (fillType) {
            case 'FillSolid':
                return 0;
            case 'FillPatterned':
                return 1;
            case 'FillGradient':
                return 2;
            case 'FillTextured':
                return 3;
            case 'FillBackground':
                return 4;
            case 'FillPicture':
                return 5;
            case 'None':
                return 6;
            case 'FillMixed':
                return 7;
        }
    }
    private getLineFormatTypeEnumValue(lineFormatType: LineFormatType): number {
        switch (lineFormatType) {
            case 'Solid':
                return 0;
            case 'Patterned':
                return 1;
            case 'Gradient':
                return 2;
            case 'None':
                return 3;
        }
    }
    private getAutoShapeTypeEnumValue(autoShapeType: AutoShapeType): number {
        switch (autoShapeType) {
            case 'Rectangle':
                return 1;
            case 'RoundedRectangle':
                return 2;
            case 'StraightConnector':
                return 3;
            case 'Oval':
                return 4;
            case 'IsoscelesTriangle':
                return 5;
            case 'RightTriangle':
                return 6;
            case 'Parallelogram':
                return 7;
            case 'Trapezoid':
                return 8;
            case 'Diamond':
                return 9;
            case 'RegularPentagon':
                return 10;
            case 'Hexagon':
                return 11;
            case 'Heptagon':
                return 12;
            case 'Octagon':
                return 13;
            case 'Decagon':
                return 14;
            case 'Dodecagon':
                return 15;
            case 'Chord':
                return 16;
            case 'Teardrop':
                return 17;
            case 'Frame':
                return 18;
            case 'HalfFrame':
                return 19;
            case 'L_Shape':
                return 20;
            case 'Pie':
                return 21;
            case 'DiagonalStripe':
                return 22;
            case 'Cross':
                return 23;
            case 'Plaque':
                return 24;
            case 'Can':
                return 25;
            case 'Cube':
                return 26;
            case 'Bevel':
                return 27;
            case 'Donut':
                return 28;
            case 'NoSymbol':
                return 29;
            case 'BlockArc':
                return 30;
            case 'FoldedCorner':
                return 31;
            case 'SmileyFace':
                return 32;
            case 'Heart':
                return 33;
            case 'LightningBolt':
                return 34;
            case 'Sun':
                return 35;
            case 'Moon':
                return 36;
            case 'Cloud':
                return 37;
            case 'Arc':
                return 38;
            case 'DoubleBracket':
                return 39;
            case 'DoubleBrace':
                return 40;
            case 'LeftBracket':
                return 41;
            case 'RightBracket':
                return 42;
            case 'LeftBrace':
                return 43;
            case 'RightBrace':
                return 44;
            //flowchartShapes 
            case 'FlowChartProcess':
                return 45;
            case 'FlowChartAlternateProcess':
                return 46;
            case 'FlowChartDecision':
                return 47;
            case 'FlowChartData':
                return 48;
            case 'FlowChartPredefinedProcess':
                return 49;
            case 'FlowChartInternalStorage':
                return 50;
            case 'FlowChartDocument':
                return 51;
            case 'FlowChartMultiDocument':
                return 52;
            case 'FlowChartTerminator':
                return 53;
            case 'FlowChartPreparation':
                return 54;
            case 'FlowChartManualInput':
                return 55;
            case 'FlowChartManualOperation':
                return 56;
            case 'FlowChartConnector':
                return 57;
            case 'FlowChartOffPageConnector':
                return 58;
            case 'FlowChartCard':
                return 59;
            case 'FlowChartPunchedTape':
                return 60;
            case 'FlowChartSummingJunction':
                return 61;
            case 'FlowChartOr':
                return 62;
            case 'FlowChartCollate':
                return 63;
            case 'FlowChartSort':
                return 64;
            case 'FlowChartExtract':
                return 65;
            case 'FlowChartMerge':
                return 66;
            case 'FlowChartStoredData':
                return 67;
            case 'FlowChartDelay':
                return 68;
            case 'FlowChartSequentialAccessStorage':
                return 69;
            case 'FlowChartMagneticDisk':
                return 70;
            case 'FlowChartDirectAccessStorage':
                return 71;
            case 'FlowChartDisplay':
                return 72;
            // block arrows
            case 'RightArrow':
                return 73;
            case 'LeftArrow':
                return 74;
            case 'UpArrow':
                return 75;
            case 'DownArrow':
                return 76;
            case 'LeftRightArrow':
                return 77;
            case 'UpDownArrow':
                return 78;
            case 'QuadArrow':
                return 79;
            case 'LeftRightUpArrow':
                return 80;
            case 'BentArrow':
                return 81;
            case 'UTurnArrow':
                return 82;
            case 'LeftUpArrow':
                return 83;
            case 'BentUpArrow':
                return 84;
            case 'CurvedRightArrow':
                return 85;
            case 'CurvedLeftArrow':
                return 86;
            case 'CurvedUpArrow':
                return 87;
            case 'CurvedDownArrow':
                return 88;
            case 'StripedRightArrow':
                return 89;
            case 'NotchedRightArrow':
                return 90;
            case 'Pentagon':
                return 91;
            case 'Chevron':
                return 92;
            case 'RightArrowCallout':
                return 93;
            case 'DownArrowCallout':
                return 94;
            case 'LeftArrowCallout':
                return 95;
            case 'UpArrowCallout':
                return 96;
            case 'LeftRightArrowCallout':
                return 97;
            case 'QuadArrowCallout':
                return 98;
            case 'CircularArrow':
                return 99;
            // Equation shapes
            case 'MathPlus':
                return 100;
            case 'MathMinus':
                return 101;
            case 'MathMultiply':
                return 102;
            case 'MathDivision':
                return 103;
            case 'MathEqual':
                return 104;
            case 'MathNotEqual':
                return 105;
            // Stars and Banners
            case 'Explosion1':
                return 106;
            case 'Explosion2':
                return 107;
            case 'Star4Point':
                return 108;
            case 'Star5Point':
                return 109;
            case 'Star6Point':
                return 110;
            case 'Star7Point':
                return 111;
            case 'Star8Point':
                return 112;
            case 'Star10Point':
                return 113;
            case 'Star12Point':
                return 114;
            case 'Star16Point':
                return 115;
            case 'Star24Point':
                return 116;
            case 'Star32Point':
                return 117;
            case 'UpRibbon':
                return 118;
            case 'DownRibbon':
                return 119;
            case 'CurvedUpRibbon':
                return 120;
            case 'CurvedDownRibbon':
                return 121;
            case 'VerticalScroll':
                return 122;
            case 'HorizontalScroll':
                return 123;
            case 'Wave':
                return 124;
            case 'DoubleWave':
                return 125;
            // Rectangles
            case 'SnipSingleCornerRectangle':
                return 126;
            case 'SnipSameSideCornerRectangle':
                return 127;
            case 'SnipDiagonalCornerRectangle':
                return 128;
            case 'SnipAndRoundSingleCornerRectangle':
                return 129;
            case 'RoundSingleCornerRectangle':
                return 130;
            case 'RoundSameSideCornerRectangle':
                return 131;
            case 'RoundDiagonalCornerRectangle':
                return 132;
            case 'Unknown':
                return 133;
            case 'ElbowConnector':
                return 134;
            case 'CurvedConnector':
                return 135;
            case 'RectangularCallout':
                return 136;
            case 'CloudCallout':
                return 137;
            case 'LineCallout1NoBorder':
                return 138;
            default:
                return 0;
        }
    }
    private getListNumberAlignmentEnumValue(numberAlignment: ListNumberAlignment): number {
        switch (numberAlignment) {
            case 'Center':
                return 1;
            case 'Right':
                return 2;
            default:
                return 0;
        }
    }
    private getFollowCharacterType(followCharacterType: FollowCharacterType): number {
        switch (followCharacterType) {
            case 'Tab':
                return 0;
            case 'Space':
                return 1;
            case 'None':
                return 2;
        }
    }

    /** 
     * @private
     * @returns {void}
     */
    public destroy(): void {
        this.lists = undefined;
        this.images = undefined;
        this.endLine = undefined;
        this.startLine = undefined;
        this.endOffset = undefined;
        this.documentHelper = undefined;
        if (this.bookmarkCollection) {
            this.bookmarkCollection = undefined;
        }
    }
    /* eslint-enable @typescript-eslint/no-explicit-any */
}
