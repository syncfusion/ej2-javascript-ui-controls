/* eslint-disable */
import {
    BorderRenderInfo, Dictionary, DocxRenderer, ElementInfo, FormFieldType, ImagePointInfo,
    ListCounterInfo, PageFitType, ParagraphInfo, Point, TextAlignment,
    TextPositionInfo, TextWrappingStyle, Themes, WAbstractList, WBorder, WCharacterFormat, WColumnFormat,
    WLevelOverride, WList, WListLevel, WParagraphFormat, WSectionFormat, WStyle, WStyles, WebLayoutHelper, Renderer,
    PageLayoutHelper
} from '@syncfusion/ej2-docx-renderer';
import { createElement, Browser, L10n, updateCSSText } from '@syncfusion/ej2-base';
import {
    Page, Rect, Widget, ListTextElementBox, FieldElementBox, ParagraphWidget, HeaderFooterWidget, EditRangeStartElementBox,
    CommentElementBox, CommentCharacterElementBox, Padding, DropDownFormField, TextFormField, CheckBoxFormField, ShapeElementBox,
    TextFrame, BlockContainer, ContentControl, Footnote, FootnoteElementBox, FootNoteWidget, IWidget, TextElementBox, ShapeBase, ImageElementBox,
    GroupShapeElementBox
} from '@syncfusion/ej2-docx-renderer';
import { DocumentEditor } from '../../document-editor';
import { RevisionSettingsModel } from '../../document-editor-model';
import {
    BodyWidget, LineWidget, TableWidget, TableRowWidget, TableCellWidget,
    ElementBox, BlockWidget, HeaderFooters, BookmarkElementBox
} from '@syncfusion/ej2-docx-renderer';

import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { Selection, CommentReviewPane, HistoryInfo, ActionInfo, PageLayoutViewer, WebLayoutViewer, LayoutViewer, HelperMethods, CaretHeightInfo, ShapeInfo } from '../index';
import { TextPosition } from '../selection/selection-helper';
import { Zoom } from './zooming';
import { Dialog, createSpinner, showSpinner, hideSpinner } from '@syncfusion/ej2-popups';
import { ImageResizer } from '../editor/image-resizer';
import { Editor } from '../index';
import { DocumentEditorKeyDownEventArgs, BeforePaneSwitchEventArgs, FormFieldFillEventArgs, AutoResizeEventArgs, internalStyleCollectionChange, internalAutoResize, beforeAutoResize, keyDownEvent, afterFormFieldFillEvent,
    beforeFormFieldFillEvent, internalAsyncPagesVisible, beforePaneSwitchEvent } from '../../base/index';
import { SelectionWidgetInfo } from '@syncfusion/ej2-docx-renderer';
import { RestrictEditing } from '../restrict-editing/restrict-editing-pane';
import { FormFieldPopUp } from '../dialogs/form-field-popup';
import { ContentControlPopUp } from '../dialogs/content-control-popup';
import { Revision } from '../track-changes/track-changes';
import { ChangesSingleView, TrackChangesPane } from '../track-changes/track-changes-pane';
import { incrementalOps} from '../../base/index';
import { ColorPicker } from '@syncfusion/ej2-inputs';
/**
 * @private
 */
export class DocumentHelper {
    /**
     * @private
     */
    public isCompleted: boolean = true;
    /**
     * Format Painter cursor for non-text areas: native arrow plus the theme glyph.
     *
     * @private
     */
    public get formatPainterCursor(): string {
        return this.owner.docxRenderer.formatPainterCursor;
    }
    /**
     * @private
     * @param {string} value - Specifies the format painter cursor.
     */
    public set formatPainterCursor(value: string) {
        this.owner.docxRenderer.formatPainterCursor = value;
    }
    /**
     * Format Painter cursor over selectable text: native I-beam plus the theme glyph.
     *
     * @private
     */
    public formatPainterTextCursor: string = 'text';
    /**
     * @private
     * To set the copied content to the clipboard. Reserved for internal use.
     */
    public isCopying: boolean = false;
    /**
     * @private
     */
    public fontColorInputElement: ColorPicker;
    /**
     * @private
     */
    public shadingBtn: ColorPicker;
    /**
     * @private
     */
    public borderBtn: ColorPicker;
    /**
     * @private
     */
    public fontColor: ColorPicker;
    /**
     * @private
     */
    public colorPicker: ColorPicker;
    /**
     * @private
     */
    public borderColorPicker: ColorPicker;
    /**
     * @private
     */
    public shadingColorPicker: ColorPicker;
    /**
     * @private
     */
    public isSelectionCompleted: boolean = true;
    /**
     * @private
     */
    public scrollbarWidth: number = 0;
    /**
     * @private
     */
    public isWebPrinting: boolean = false;
    /**
     * @private
     */
    public isDoubleTap: boolean = false;
    /**
     * @private
     */
    public isHeaderFooter: boolean = false;
    /**
     * @private
     */
    public isSpellCheckPending: boolean = false;
    /**
     * @private
     */
    public triggerSpellCheckForHF: boolean = false;
    /**
     * @private
     */
    public owner: DocumentEditor;
    /**
     * @private
     */
    public optionsPaneContainer: HTMLElement;
    /**
     * @private
     */
    public reviewPaneContainer: HTMLElement;
    /**
     * @private
     */
    public get currentPage(): Page {
    return this.owner && this.owner.docxRenderer ? this.owner.docxRenderer.currentPage : undefined;
}
    public set currentPage(value: Page) {
    if (this.owner && this.owner.docxRenderer) {
        this.owner.docxRenderer.currentPage = value;
    }
    }

        /**
     * @private
     */
    public get viewerContainer(): HTMLElement {
    return this.owner && this.owner.docxRenderer ? this.owner.docxRenderer.viewerContainer : undefined;
}
    public set viewerContainer(value: HTMLElement) {
    if (this.owner && this.owner.docxRenderer) {
        this.owner.docxRenderer.viewerContainer = value;
    }
    }
    private selectionStartPageIn: Page = undefined;
    private selectionEndPageIn: Page = undefined;
    /**
     * @private
     */
    public iframe: HTMLIFrameElement;
    /**
     * @private
     */
    public editableDiv: HTMLElement;
    /**
     * @private
     */
    public isShowReviewPane: boolean;
    /**
     * @private
     */
    public tapCount: number = 0;
    private timer: number = -1;
    private isTimerStarted: boolean = false;
    /**
     * @private
     */
    public preZoomFactor: number = 0;
    /**
     * @private
     */
    public preDifference: number = -1;
    /**
     * @private
     */
    public isDragging: boolean = false;
    /**
     * @private
     */
    public fieldEndParagraph: ParagraphWidget = undefined;
    /**
     * @private
     */
    public fieldToLayout: FieldElementBox = undefined;

    /**
     * @private
     */
    public get backgroundColor(): string {
        return this.owner && this.owner.docxRenderer ? this.owner.docxRenderer.backgroundColor : '#FFFFFF';
    }

    public set backgroundColor(value: string) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.backgroundColor = value;
        }
    }
    /**
     * @private
     */
    public zoomModule: Zoom;
    // Event
    /**
     * @private
     */
    public isMouseDown: boolean = false;
    private isKeyPressEvent: boolean = false;
    private isMouseEntered: boolean = false;
    private isMouseLeaved: boolean = false;
    private scrollMoveTimer: any = 0;
    // Auto-scroll state for onWindowMouseMoveInternal. rAF is used instead of
    // setInterval so the scroll advances in sync with the display refresh and
    // is NOT reset on every mousemove.
    private autoScrollDirection: number = 0;
    private autoScrollCursorPoint: Point;

    private clearAutoScroll = (): void => {
        if (this.scrollMoveTimer) {
            clearInterval(this.scrollMoveTimer);
            cancelAnimationFrame(this.scrollMoveTimer);
            this.scrollMoveTimer = 0;
        }
        this.autoScrollDirection = 0;
    };

    private autoScrollLoop = (): void => {
        this.scrollMoveTimer = 0;
        if (!this.isMouseDown || !this.isMouseLeaved || this.autoScrollDirection === 0) {
            this.autoScrollDirection = 0;
            return;
        }
        // Use a small, fixed pixel step per rAF tick instead of the full paragraph height.
        // Paragraph-height steps cause large jumps and heavy per-frame work (findFocusedPage +
        // moveTextPosition), which drops frames and makes the auto-scroll feel laggy and stuttered.
        // The step is clamped to the current viewport height so the scroll adapts to zoom level
        // and remains responsive in both directions (down and up) without overshooting.
        const visibleHeight: number = this.viewerContainer.clientHeight;
        const step: number = Math.max(6, Math.min(40, visibleHeight / 10));
        if (this.autoScrollDirection === 1) {
            this.viewerContainer.scrollTop += step;
            this.scrollForwardOnSelection(this.autoScrollCursorPoint);
        } else if (this.autoScrollDirection === -1) {
            this.viewerContainer.scrollTop -= step;
            this.scrollBackwardOnSelection(this.autoScrollCursorPoint);
        }
        this.scrollMoveTimer = requestAnimationFrame(this.autoScrollLoop);
    };
    /**
     * @private
     */
    public get isSelectionChangedOnMouseMoved(): boolean {
        return this.owner && this.owner.docxRenderer && this.owner.docxRenderer.editorProperties ? this.owner.docxRenderer.editorProperties.isSelectionChangedOnMouseMoved : false;
    }
    public set isSelectionChangedOnMouseMoved(value: boolean) {
        if (this.owner && this.owner.docxRenderer && this.owner.docxRenderer.editorProperties) {
            this.owner.docxRenderer.editorProperties.isSelectionChangedOnMouseMoved = value;
        }
    }
    /**
     * @private
     */
    public isControlPressed: boolean = false;
    //Touch Event
    /**
     * @private
     */
    public touchStart: HTMLElement;
    /**
     * @private
     */
    public touchEnd: HTMLElement;
    /**
     * @private
     */
    public isTouchInput: boolean = false;
    /**
     * @private
     */
    public isTouchMoved: boolean = false;
    /**
     * @private
     */
    public useTouchSelectionMark: boolean = false;
    /**
     * @private
     */
    public touchDownOnSelectionMark: number = 0;
    // Helper Methods
    /**
     * @private
     */
    public get isComposingIME(): boolean {
        return this.owner && this.owner.docxRenderer && this.owner.docxRenderer.editorProperties ? this.owner.docxRenderer.editorProperties.isComposingIME : false;
    }
    public set isComposingIME(value: boolean) {
        if (this.owner && this.owner.docxRenderer && this.owner.docxRenderer.editorProperties) {
            this.owner.docxRenderer.editorProperties.isComposingIME = value;
        }
    }
    /**
     * @private
     */
    public lastComposedText: string = '';
    /**
     * @private
     */
    public isCompositionStart: boolean = false;
    /**
     * @private
     */
    public isCompositionUpdated: boolean = false;
    /**
     * @private
     */
    public isCompositionCanceled: boolean = false;
    /**
     * @private
     */
    public isCompositionEnd: boolean = false;
    /**
     * @private
     */
    public prefix: string = '';
    /**
     * @private
     */
    public suffix: string = '';
    //DialogDialog
    private dialogInternal: Dialog;
    private dialogTarget1: HTMLElement;
    private dialogTarget2: HTMLElement;
    private dialogInternal2: Dialog;
    private dialogInternal3: Dialog;
     /**
     * @private
     */
     public dialogTarget3: HTMLElement;

    /**
     * @private
     */
    public get blockToShift(): BlockWidget {
    return this.owner && this.owner.docxRenderer ? this.owner.docxRenderer.blockToShift : undefined;
    }

    public set blockToShift(value: BlockWidget) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.blockToShift = value;
        }
    }

    private animationTimer: number;
    /**
     * @private
     */
    public isListTextSelected: boolean;
    /**
     * @private
     */
    public selectionLineWidget: LineWidget;
    /**
     * @private
     */
    public copiedHeaderFooterData: HeaderFooters[];
    /**
     * @private
     */
    public get defaultTabWidth(): number {
    return this.owner && this.owner.docxRenderer
        ? this.owner.docxRenderer.defaultTabWidth
        : 36;
    }

    public set defaultTabWidth(value: number) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.defaultTabWidth = value;
        }
    }

    /**
     * @private
     */
    public get dontUseHtmlParagraphAutoSpacing(): boolean {
        return this.owner && this.owner.docxRenderer
            ? this.owner.docxRenderer.dontUseHtmlParagraphAutoSpacing
            : false;
    }

    public set dontUseHtmlParagraphAutoSpacing(value: boolean) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.dontUseHtmlParagraphAutoSpacing = value;
        }
    }
    /**
     * @private
     */
    public get allowSpaceOfSameStyleInTable(): boolean {
    return this.owner && this.owner.docxRenderer
        ? this.owner.docxRenderer.allowSpaceOfSameStyleInTable
        : false;
    }

    public set allowSpaceOfSameStyleInTable(value: boolean) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.allowSpaceOfSameStyleInTable = value;
        }
    }
    /**
     * @private
     */
    public get alignTablesRowByRow(): boolean {
    return this.owner && this.owner.docxRenderer
        ? this.owner.docxRenderer.alignTablesRowByRow
        : false;
    }

    public set alignTablesRowByRow(value: boolean) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.alignTablesRowByRow = value;
        }
    }
    /**
     * @private
     */
    public get revisionsInternal(): Dictionary<string, Revision> {
        return this.owner && this.owner.docxRenderer
            ? this.owner.docxRenderer.revisionsInternal
            : new Dictionary<string, Revision>();
    }

    /**
     * @private
     */
    public set revisionsInternal(value: Dictionary<string, Revision>) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.revisionsInternal = value;
        }
    }
    /**
     * @private
     */
    public get abstractLists(): WAbstractList[] {
        return this.owner && this.owner.docxRenderer
            ? this.owner.docxRenderer.abstractLists
            : [];
    }

    /**
     * @private
     */
    public set abstractLists(value: WAbstractList[]) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.abstractLists = value;
        }
    }
    /**
     * @private
     */
    public get styles(): WStyles {
        return this.owner && this.owner.docxRenderer ? this.owner.docxRenderer.styles : new WStyles();
    }
    /**
     * @private
     */
    public set styles(value: WStyles) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.styles = value;
        }
    }
    /**
     * @private
     */
    public get stylesMap(): Dictionary<string, any[]> {
        return this.owner && this.owner.docxRenderer ? this.owner.docxRenderer.stylesMap  : new Dictionary<string, any[]>();
    }
    /**
     * @private
     */
    public set stylesMap(value: Dictionary<string, any[]>) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.stylesMap = value;
        }
    }
    /**
     * @private
     */
    public get isRowOrCellResizing(): boolean {
        return this.owner && this.owner.docxRenderer ? this.owner.docxRenderer.isRowOrCellResizing : false;
    }

    /**
     * @private
     */
    public set isRowOrCellResizing(value: boolean) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.isRowOrCellResizing = value;
        }
    }
    /**
     * @private
     */
    public get bookmarks(): Dictionary<string, BookmarkElementBox> {
        return this.owner && this.owner.docxRenderer ? this.owner.docxRenderer.bookmarks : undefined;
    }

    public set bookmarks(value: Dictionary<string, BookmarkElementBox>) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.bookmarks = value;
        }
    }
    /**
     * @private
     */
    public get endBookmarksUpdated(): string[] {
    return this.owner && this.owner.docxRenderer
        ? this.owner.docxRenderer.endBookmarksUpdated
        : [];
    }

    public set endBookmarksUpdated(value: string[]) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.endBookmarksUpdated = value;
        }
    }
    /**
     * @private
     */
    public get formFields(): FieldElementBox[] {
    return this.owner && this.owner.docxRenderer
        ? this.owner.docxRenderer.formFields
        : [];
    }

    public set formFields(value: FieldElementBox[]) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.formFields = value;
        }
    }
    /**
     * @private
     */
    public get editRanges(): Dictionary<string, EditRangeStartElementBox[]> {
    return this.owner && this.owner.docxRenderer ? this.owner.docxRenderer.editRanges : undefined;
    }

    public set editRanges(value: Dictionary<string, EditRangeStartElementBox[]>) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.editRanges = value;
        }
    }
    private isMouseDownInFooterRegion: boolean = false;
    private pageFitTypeIn: PageFitType = 'None';
    /**
     * @private
     */
    public get fieldCollection(): FieldElementBox[] {
    return this.owner && this.owner.docxRenderer
        ? this.owner.docxRenderer.fieldCollection
        : [];
    }

    public set fieldCollection(value: FieldElementBox[]) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.fieldCollection = value;
        }
    }
    /**
     * @private
     */
    public get isPageField(): boolean {
    return this.owner && this.owner.docxRenderer
        ? this.owner.docxRenderer.isPageField
        : false;
    }

    public set isPageField(value: boolean) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.isPageField = value;
        }
    }
    /**
     * @private
     */
    public mouseDownOffset: Point = new Point(0, 0);
    /**
     * @private
     */
    public zoomX: number;
    /**
     * @private
     */
    public zoomY: number;
    private zoomFactorInternal: number = 1;

    /**
     * If movecaretposition is 1, Home key is pressed
     * If moveCaretPosition is 2, End key is pressed
     *
     * @private
     */
    public moveCaretPosition: number = 0;
    /**
     * @private
     */
    public get isTextInput(): boolean {
    return this.owner && this.owner.docxRenderer
        ? this.owner.docxRenderer.isTextInput
        : false;
    }

    public set isTextInput(value: boolean) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.isTextInput = value;
        }
    }
    /**
     * @private
     */
    public isScrollHandler: boolean = false;
    /**
     * @private
     */
    public triggerElementsOnLoading: boolean = false;

    /**
     * @private
     */
    public triggerSpellCheck: boolean = false;

    /**
     * @private
     */
    public scrollTimer: number;

    public resizeTimer: number;
    /**
     * @private
     * @default false
     */
    public get isScrollToSpellCheck(): boolean {
        return this.owner && this.owner.docxRenderer ? this.owner.docxRenderer.editorProperties.isScrollToSpellCheck : false;
    }

    public set isScrollToSpellCheck(value: boolean) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.editorProperties.isScrollToSpellCheck = value;
        }
    }

    /**
     * @private
     */
    public get userCollection(): string[] {
    return this.owner && this.owner.docxRenderer
        ? this.owner.docxRenderer.userCollection
        : [];
    }

    public set userCollection(value: string[]) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.userCollection = value;
        }
    }
    /**
     * @private
     */
    public restrictEditingPane: RestrictEditing;

    public formFillPopup: FormFieldPopUp;
    /**
     * @private
     */
    public contentDropDown : ContentControlPopUp;
    /**
     * @private
     */
    public get cachedPages(): number[] {
    return this.owner && this.owner.docxRenderer
        ? this.owner.docxRenderer.cachedPages
        : [];
    }

    public set cachedPages(value: number[]) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.cachedPages = value;
        }
    }
    public longTouchTimer: number;
    /**
     * @private
     */
    public skipScrollToPosition: boolean = false;
    /**
     * @private
     */
    public get isIosDevice(): boolean {
    return this.owner && this.owner.docxRenderer
        ? this.owner.docxRenderer.isIosDevice
        : false;
    }

    public set isIosDevice(value: boolean) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.isIosDevice = value;
        }
    }
    /**
     * @private
     */
    public get isMobileDevice(): boolean {
    return this.owner && this.owner.docxRenderer
        ? this.owner.docxRenderer.isMobileDevice
        : false;
    }

    public set isMobileDevice(value: boolean) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.isMobileDevice = value;
        }
    }
    /**
     * @private
     */
    public get isLinuxOS(): boolean {
    return this.owner && this.owner.docxRenderer
        ? this.owner.docxRenderer.isLinuxOS
        : false;
    }

    public set isLinuxOS(value: boolean) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.isLinuxOS = value;
        }
    }
    /**
     * @private
     */
    public get visibleBoundsIn(): Rect {
        return this.owner && this.owner.docxRenderer ? this.owner.docxRenderer.visibleBoundsIn : undefined;
    }
    public set visibleBoundsIn(value: Rect) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.visibleBoundsIn = value;
        }
    }

    /**
     * @private
     */
    public currentSelectedCommentInternal: CommentElementBox;
    /**
     * @private
     */
    public currentSelectedRevisionInternal: Revision;
    /**
     * @private
     */
    public resizerTimer: number;
    /**
     * @private
     */
    public get isFormFilling(): boolean {
    return this.owner && this.owner.docxRenderer
        ? this.owner.docxRenderer.isFormFilling
        : false;
    }

    public set isFormFilling(value: boolean) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.isFormFilling = value;
        }
    }
    /**
     * @private
     */
    public get isFootnoteWidget(): boolean {
    return this.owner && this.owner.docxRenderer
        ? this.owner.docxRenderer.isFootnoteWidget
        : false;
    }

    public set isFootnoteWidget(value: boolean) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.isFootnoteWidget = value;
        }
    }
    /**
     * @private
     */
    public isDragStarted: boolean = false;
    /**
     * @private
     */
    public isMouseDownInSelection: boolean = false;
    /**
     * @private
     */
    public dragStartParaInfo: ParagraphInfo;
    /**
     * @private
     */
    public dragEndParaInfo: ParagraphInfo;
    /**
     * @private
     */
    public isSelectionActive: boolean = false;
    /**
     * @private
     */
    public isBookmarkInserted: boolean = true;
    /**
     * @private
     */
    public get isUpdatedWhileLoadAsync(): boolean {
        return this.owner && this.owner.docxRenderer
            ? this.owner.docxRenderer.isUpdatedWhileLoadAsync
            : false;
    }

    public set isUpdatedWhileLoadAsync(value: boolean) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.isUpdatedWhileLoadAsync = value;
        }
    }
    /**
     * @private
     */
    public get L10n(): L10n {
        return this.owner.docxRenderer.L10n;
    }
    public set L10n(value: L10n) {
        if (this.owner.docxRenderer) {
            this.owner.docxRenderer.L10n = value;
        }
    }
    private isMappedContentControlUpdated: boolean = true;
    private isAutoResizeCanStart: boolean = false;
    private isKeySelection: boolean = false;
    /**
     * @private
     * Indicates whether the composition end event has been triggered.
     */
    private isCompositionEndTriggered: boolean = false;
    private hRuler:HTMLElement;
    private vRuler:HTMLElement;
    private markIndicator:HTMLElement

    /**
     * @private
     */
   public get currentDocumentLoadId(): number {
    return this.owner && this.owner.docxRenderer
        ? this.owner.docxRenderer.currentDocumentLoadId
        : 0;
    }

    public set currentDocumentLoadId(value: number) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.currentDocumentLoadId = value;
        }
    }
    /**
     * @private
     * Same map the renderer pushes timeout ids into.
     */
    public get scheduledTimeouts(): { [key: number]: number[] } {
        return this.owner && this.owner.docxRenderer
            ? this.owner.docxRenderer.scheduledTimeouts
            : {};
    }
    /**
     * @private
     */
    public isDocumentLoadAsynchronously: boolean = false;
    /**
    * @private
    */
    public get resizerBoundaryWidth(): number {
        return this.owner && this.owner.docxRenderer
            ? this.owner.docxRenderer.resizerBoundaryWidth
            : 0;
    }

    /**
    * @private
    */
    public set resizerBoundaryWidth(value: number) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.resizerBoundaryWidth = value;
        }
    }
    /**
     * @private
     */
    public get isFollowedListLayoutRequired(): boolean {
    return this.owner && this.owner.docxRenderer
        ? this.owner.docxRenderer.isFollowedListLayoutRequired
        : false;
    }

    public set isFollowedListLayoutRequired(value: boolean) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.isFollowedListLayoutRequired = value;
        }
    }
    /**
     * Gets visible bounds.
     *
     * @private
     * @returns {Rect} - Returns visible bounds.
     */
    public get visibleBounds(): Rect {
        return this.owner && this.owner.docxRenderer
            ? this.owner.docxRenderer.visibleBounds
            : undefined;
    }
    /**
     * @private
     */
    get viewer(): LayoutViewer {
        return this.owner ? this.owner.viewer : undefined;
    }
    get docxRenderer(): DocxRenderer {
        return this.owner && this.owner.docxRenderer;
    }
    //Document Protection Properties Ends
    /**
     * @private
     * @param {string} text - Specifies the text string.
     */
    public async openTextFile(text: string): Promise<void> {
        this.docxRenderer.layout.isTextFormat = true;
        this.clearDocumentItems();
        let arr: string[] = [];
        text = text.replace(/\r\n/g, '\n');
        arr = text.split('\n');
        let widget: BlockWidget[] = [];
        let bodyWidget: BodyWidget = new BodyWidget();
        bodyWidget.sectionFormat = new WSectionFormat(bodyWidget);
        bodyWidget.childWidgets = widget;
        let paragraph1 = new ParagraphWidget();
        let line1 = new LineWidget(paragraph1);
        for (let i = 0; i < arr.length; i++) {
            if (i === arr.length - 1 && arr[i].length === 0) {
                paragraph1.childWidgets.push(line1);
                paragraph1.index = i;
                paragraph1.containerWidget = bodyWidget;
                bodyWidget.childWidgets.push(paragraph1);
                continue;
            }
            let paragraph = new ParagraphWidget();
            let line = new LineWidget(paragraph);
            if (arr[i].length > 0) {
                let singleLineLength = 90;
                if (arr[i].length > singleLineLength) {
                    let start = 0;
                    let increment = singleLineLength;
                    let split;
                    let lineLength = (arr[i].length / singleLineLength) + 1;
                    let count = 0;
                    while (count < lineLength) {
                        if (lineLength - 1 != count) {
                            split = arr[i].substring(start, increment);
                        }
                        else {
                            increment = arr[i].length % singleLineLength;
                            split = arr[i].substring(start, increment);
                        }
                        let textElement = new TextElementBox();
                        textElement.text = split;
                        line.children.push(textElement);
                        textElement.line = line;

                        count++;
                        increment += singleLineLength;
                        start += singleLineLength;
                    }
                } else {
                    let textElement = new TextElementBox();
                    textElement.text = arr[i];
                    line.children.push(textElement);
                    textElement.line = line;
                }
            }
            paragraph.childWidgets.push(line);
            paragraph.index = i;
            paragraph.containerWidget = bodyWidget;
            bodyWidget.childWidgets.push(paragraph);
        }
        // Text files have no header/footer part; register empty ones so that header/footer region checks work.
        this.docxRenderer.headersFooters.push(this.owner.parser.parseHeaderFooter({ header: {}, footer: {}, evenHeader: {}, evenFooter: {}, firstPageHeader: {}, firstPageFooter: {} }, undefined));
        if (this.owner.documentEditorSettings.openAsyncSettings.enable) {
            await this.owner.documentHelper.onDocumentChanged([bodyWidget], undefined, true);
        } else {
            this.owner.documentHelper.onDocumentChanged([bodyWidget], undefined, false);
        }
        this.docxRenderer.layout.isTextFormat = false;
    }
    
    /**
     * Gets container context.
     *
     * @private
     * @returns {CanvasRenderingContext2D} - Returns page canvas context.
     */
    public get containerContext(): CanvasRenderingContext2D {
        return this.owner && this.owner.docxRenderer && this.owner.docxRenderer.containerCanvas ? this.owner.docxRenderer.containerCanvas.getContext('2d') : undefined;
    }
    /**
     * Gets selection context.
     *
     * @private
     * @returns {CanvasRenderingContext2D} - Returns selection canvas context.
     */
    public get selectionContext(): CanvasRenderingContext2D {
        return this.owner && this.owner.docxRenderer && this.owner.docxRenderer.selectionCanvas ? this.owner.docxRenderer.selectionCanvas.getContext('2d') : undefined;
    }

    /**
     * Gets the current rendering page.
     *
     * @returns {Page} - Returns current rendering page.
     */
    public get currentRenderingPage(): Page {
        return this.owner && this.owner.docxRenderer
            ? this.owner.docxRenderer.currentRenderingPage
            : undefined;
    }
    /**
     * Gets or sets zoom factor.
     *
     * @private
     * @returns {number} - Returns zoom factor value.
     */
    public get zoomFactor(): number {
        return this.zoomFactorInternal;
    }
    public set zoomFactor(value: number) {
        if (this.zoomFactorInternal !== value) {
            this.preZoomFactor = this.zoomFactor;
            this.zoomFactorInternal = value;
            if (this.docxRenderer) {
                this.docxRenderer.zoomFactor = value;
            }
            this.zoomModule.setZoomFactor();
            if (this.owner) {
                this.owner.zoomFactor = value;
            }
        }
    }
    /**
     * Gets the selection.
     *
     * @private
     * @returns {Selection} - Returns selection module.
     */
    public get selection(): Selection {
        return this.owner ? this.owner.selectionModule : undefined;
    }
    /**
     * Gets or sets selection start page.
     *
     * @private
     * @returns {Page} - Return selection start page.
     */
    public get selectionStartPage(): Page {
        return this.selectionStartPageIn;
    }
    public set selectionStartPage(value: Page) {
        this.selectionStartPageIn = value;
    }
    /**
     * Gets or sets selection end page.
     *
     * @private
     * @returns {Page} - Return selection end page.
     */
    public get selectionEndPage(): Page {
        return this.selectionEndPageIn;
    }
    public set selectionEndPage(value: Page) {
        this.selectionEndPageIn = value;
    }
    /**
     * Gets the initialized default dialog.
     *
     * @private
     * @returns {Dialog} - Returns dialog instance.
     */
    public get dialog(): Dialog {
        if (!this.dialogInternal) {
            this.initDialog(this.owner ? this.owner.enableRtl : false);
        }
        return this.dialogInternal;
    }
    /**
     * Gets the initialized default dialog.
     *
     * @private
     * @returns {Dialog} - Returns dialog instance.
     */
    public get dialog2(): Dialog {
        if (!this.dialogInternal2) {
            this.initDialog2(this.owner ? this.owner.enableRtl : false);
        }
        return this.dialogInternal2;
    }

    /**
     * Gets the initialized default dialog.
     *
     * @private
     * @returns {Dialog} - Returns dialog instance.
     */
    public get dialog3(): Dialog {
        if (!this.dialogInternal3) {
            this.initDialog3(this.owner ? this.owner.enableRtl : false);
        }
        return this.dialogInternal3;
    }
    /**
     * @private
     * @returns {void}
     */
    public get currentSelectedComment(): CommentElementBox {
        if (this.owner && this.owner.docxRenderer) {
            return this.owner.docxRenderer.editorProperties.currentSelectedComment;
        }
        return undefined;
    }

    public set currentSelectedComment(value: CommentElementBox) {
        if (this.owner && this.owner.commentReviewPane && this.owner.docxRenderer.editorProperties.currentSelectedComment) {
            this.owner.commentReviewPane.previousSelectedComment = this.owner.docxRenderer.editorProperties.currentSelectedComment;
        }
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.editorProperties.currentSelectedComment = value;
        }
    }
    /**
     * @private
     * @returns {void}
     */
    public get currentSelectedRevision(): Revision {
        return this.currentSelectedRevisionInternal;
    }

    public set currentSelectedRevision(value: Revision) {
        // if (this.owner && this.owner.commentReviewPane) {
        //     this.owner.commentReviewPane.previousSelectedComment = this.currentSelectedCommentInternal;
        // }
        this.currentSelectedRevisionInternal = value;
    }
    /**
     * @private
     * @returns {void}
     */
    public get isInlineFormFillProtectedMode(): boolean {
        return this.isFormFillProtectedMode && !!this.owner && this.owner.documentEditorSettings.formFieldSettings.formFillingMode === 'Inline';
    }
    /**
     * @private
     * @returns {void}
     */
    public get isFormFillProtectedMode(): boolean {
        return !!this.docxRenderer && this.docxRenderer.isDocumentProtected && this.docxRenderer.protectionType === 'FormFieldsOnly';
    }
    /**
     * @private
     * @returns {Boolean}
     */
     public get isCommentOnlyMode(): boolean {
        return !!this.docxRenderer && this.docxRenderer.isDocumentProtected && this.docxRenderer.protectionType === 'CommentsOnly';
    }
    public get isTrackedOnlyMode() : boolean{
        return !!this.docxRenderer && this.docxRenderer.isDocumentProtected && this.docxRenderer.protectionType === 'RevisionsOnly';
    }
    //#endregion

    public constructor(owner: DocumentEditor) {
        this.owner = owner;
        if(this.docxRenderer) {
        this.docxRenderer.pages = [];
        }
        if(this.owner) {
            this.L10n = new L10n('documenteditor', this.owner.defaultLocale);
            this.L10n.setLocale(this.owner.locale);
        }
        this.bookmarks = new Dictionary<string, BookmarkElementBox>();
        this.editRanges = new Dictionary<string, EditRangeStartElementBox[]>();
        this.isIosDevice = typeof window !== 'undefined' ? /Mac|iPad|iPod/i.test(navigator.userAgent) : false;
        this.isMobileDevice = typeof window !== 'undefined' ? /Android|Windows Phone|webOS/i.test(navigator.userAgent) : false;
        this.isLinuxOS = typeof window !== 'undefined' ? /Linux/i.test(navigator.userAgent) : false;
        this.formFillPopup = new FormFieldPopUp(this.owner);
        this.contentDropDown = new ContentControlPopUp(this.owner);
    }
    /**
     * @private
     * @returns {void}
     */
    public clearDocumentItems(): void {
        if (this.owner.editorModule) {
            this.owner.editorModule.clear();
        }
        if(this.owner.searchModule) {
            this.owner.searchModule.clearSearchHighlight();
        }
        if (this.owner.selectionModule) {
            this.owner.selectionModule.clear();
        }
        this.editRanges.clear();
        this.owner.docxRenderer.headersFooters = [];
        this.owner.docxRenderer.fields = [];
        this.owner.docxRenderer.layout.lastScrollUpdatePageIndex = -1;
        this.formFields = [];
        this.currentSelectedComment = undefined;
        this.currentSelectedRevision = undefined;
        for (let i: number = 0; i < this.owner.docxRenderer.comments.length; i++) {
            const commentStart: CommentCharacterElementBox = this.owner.docxRenderer.comments[i].commentStart;
            if (commentStart) {
                commentStart.destroy();
            }
        }
        this.owner.docxRenderer.comments = [];
        this.bookmarks.clear();
        this.endBookmarksUpdated = [];
        this.styles.clear();
        this.stylesMap.clear();
        if (this.owner.docxRenderer.pages && this.owner.docxRenderer.pages.length > 0) {
            for (let i: number = 0; i < this.owner.docxRenderer.pages.length; i++) {
                let page: Page = this.owner.docxRenderer.pages[i] as Page;
                page.componentDestroy();
            }
            this.owner.docxRenderer.pages = [];
        }
        this.owner.docxRenderer.authors.clear();
        this.revisionsInternal.clear();
        this.owner.revisions.clear();
        this.owner.docxRenderer.characterFormat.clearFormat();
        this.owner.docxRenderer.themeFontLanguage.clearFormat();
        this.owner.docxRenderer.paragraphFormat.clearFormat();
        if (this.owner.trackChangesPane) {
            this.owner.trackChangesPane.clear();
        }
        if (this.owner.xmlPaneModule) {
            this.owner.xmlPaneModule.clear();
        }
        this.owner.docxRenderer.setDefaultCharacterValue(this.owner.docxRenderer.characterFormat);
        this.owner.docxRenderer.setDefaultParagraphValue(this.owner.docxRenderer.paragraphFormat);
        if (this.owner.commentReviewPane) {
            this.owner.commentReviewPane.clear();
        }
        this.isHeaderFooter = false;
        this.defaultTabWidth = 36;
        this.owner.docxRenderer.isDocumentProtected = false;
        this.isRowOrCellResizing = false;
        this.owner.docxRenderer.protectionType = 'NoProtection';
        this.owner.docxRenderer.restrictFormatting = false;
        this.owner.docxRenderer.hashValue = '';
        this.owner.docxRenderer.saltValue = '';
        this.userCollection = [];
        if (this.formFillPopup) {
            this.formFillPopup.hidePopup();
        }
        if (this.contentDropDown) {
            this.contentDropDown.hidePopup();
        }
        this.owner.docxRenderer.customXmlData.clear();
        this.owner.docxRenderer.fontSubstitutionTable.clear();
        this.owner.docxRenderer.images.clear();
        this.owner.docxRenderer.contentControlCollection = [];
        this.owner.docxRenderer.splittedCellWidgets = [];
        this.backgroundColor='#FFFFFF';
        this.owner.docxRenderer.endnotes.clear();
        this.owner.docxRenderer.footnotes.clear();
        this.owner.docxRenderer.footnoteCollection = [];
        this.owner.docxRenderer.endnoteCollection = [];
        if (this.owner.docxRenderer.render) {
            this.owner.docxRenderer.render.commentMarkDictionary.clear();
        }
        if (this.owner.docxRenderer.lists && this.owner.docxRenderer.lists.length > 0) {
            for (let i: number = 0; i < this.owner.docxRenderer.lists.length; i++) {
                let list: WList = this.owner.docxRenderer.lists[i] as WList;
                list.clear();
            }
        }
        this.owner.docxRenderer.lists = [];
        this.abstractLists = [];
        this.owner.docxRenderer.themes = new Themes();
        this.owner.docxRenderer.hasThemes = false;
        this.isUpdatedWhileLoadAsync = false;
        this.isDocumentLoadAsynchronously = false;
        this.isFollowedListLayoutRequired = false;
    }

    /**
     * Gets the bookmarks.
     *
     * @private
     * @param {boolean} includeHidden - Include hidden bookmark.
     * @returns {string[]} - Returns bookmars present in current document.
     */
    public getBookmarks(includeHidden?: boolean): string[] {
        const bookmarks: string[] = [];
        for (let i: number = 0; i < this.bookmarks.keys.length; i++) {
            const bookmark: string = this.bookmarks.keys[i];
            if (includeHidden || bookmark.indexOf('_') !== 0) {
                bookmarks.push(bookmark);
            }
        }
        return bookmarks;
    }
    public selectComment(comment: CommentElementBox): void {
        if (this.owner.selectionModule && this.owner.commentReviewPane) {
            this.owner.showComments = true;
            setTimeout(() => {
                if (this.owner && this.owner.selectionModule) {
                    this.owner.selectionModule.selectComment(comment);
                }
            });
        }
    }
    public showComments(show: boolean): void {
        if (this.owner && show && this.owner.enableComment) {
            const eventArgs: BeforePaneSwitchEventArgs = { type: 'Comment' };
            this.owner.trigger(beforePaneSwitchEvent, eventArgs);
        }
        this.owner.commentReviewPane.reviewTab.hideTab(0, false);
        this.owner.commentReviewPane.reviewTab.hideTab(1, false);
        this.owner.commentReviewPane.showHidePane(show && this.owner.enableComment, 'Comments');
    }
    public showRevisions(show: boolean): void {
        let isCommentTabVisible: boolean = false;
        if (this.owner && show) {
            const eventArgs: BeforePaneSwitchEventArgs = { type: 'comment' };
            this.owner.trigger(beforePaneSwitchEvent, eventArgs);
        }
        if (!show && this.owner.showComments && this.docxRenderer.comments.length != 0) {
            this.owner.commentReviewPane.reviewTab.hideTab(0, false);
            this.owner.commentReviewPane.showHidePane(true, 'Comments');
        } else {
            this.owner.isUpdateTrackChanges = false;
            if (this.owner.showRevisions) {
                show = true;
            }
            this.owner.commentReviewPane.showHidePane(show, 'Changes');
            this.owner.isUpdateTrackChanges = true;
            if (!this.owner.enableComment) {
                isCommentTabVisible = true;
            }
            //this.owner.commentReviewPane.reviewTab.hideTab(0, isCommentTabVisible);
        }
        if (show && !this.owner.showRevisions) {
            this.owner.trackChangesPane.enableDisableButton(!this.owner.isReadOnly && !this.docxRenderer.isDocumentProtected);
        }
    }
    /**
     * Initializes components.
     *
     * @private
     * @returns {void}
     */
    public initializeComponents(): void {
        let element: HTMLElement = this.owner.element;
        if (isNullOrUndefined(element)) {
            return;
        }
        //let viewer: LayoutViewer = this;
        this.optionsPaneContainer = createElement('div', {
            className: 'e-documenteditor-optionspane'
        }) as HTMLDivElement;
        this.optionsPaneContainer.contentEditable = 'false';
        element.appendChild(this.optionsPaneContainer);
        const isRtl: boolean = this.owner.enableRtl;
        let viewerContainerStyle: string;
        if (isRtl) {
            viewerContainerStyle = 'direction:ltr;';
        }
        this.viewerContainer = createElement('div', { id: this.owner.containerId + '_viewerContainer' });
        this.viewerContainer.style.cssText = 'position:relative;backgroundColor:#FBFBFB;overflow:auto;' + viewerContainerStyle;
        this.optionsPaneContainer.appendChild(this.viewerContainer);
        this.viewerContainer.tabIndex = -1;
        this.viewerContainer.style.outline = 'none';
        this.owner.docxRenderer.pageContainer = createElement('div', { id: this.owner.containerId + '_pageContainer', className: 'e-de-background' });
        this.viewerContainer.appendChild(this.owner.docxRenderer.pageContainer);
        this.owner.docxRenderer.pageContainer.style.top = '0px';
        this.owner.docxRenderer.pageContainer.style.left = '0px';
        this.owner.docxRenderer.pageContainer.style.position = 'relative';
        this.owner.docxRenderer.pageContainer.style.pointerEvents = 'none';
        this.owner.readableDiv = createElement('div', {
            attrs: {
                'aria-live': 'assertive',
                'role': 'region',
                'tabindex': "0"
            },
            id: element.id + 'readableDiv'
        }) as HTMLDivElement;
        const cssText: string = 'position:absolute;left:0px;top:-1px;height:0px;width:0px;overflow:hidden;z-index:-2;opacity:0;'
        updateCSSText(this.owner.readableDiv, cssText);
        element.appendChild(this.owner.readableDiv);
        if (Browser.isDevice) {
            this.createEditableDiv(element);

        } else {
            this.createEditableIFrame();
        }
        if (this.owner.enableImageResizerMode) {
            this.owner.imageResizerModule.initializeImageResizer();
        }
        this.zoomModule = new Zoom(this);
        this.updateViewerSizeInternal(element);
        this.docxRenderer.initializeComponents();
        this.initTouchEllipse();
        this.wireEvent();
        this.restrictEditingPane = new RestrictEditing(this);
        this.owner.commentReviewPane = new CommentReviewPane(this.owner);
        this.owner.trackChangesPane = new TrackChangesPane(this.owner, this.owner.commentReviewPane);
        createSpinner({ target: this.owner.element, cssClass: 'e-spin-overlay' });
    }
    private measureScrollbarWidth(element: HTMLElement): void {
        const parentDiv: HTMLElement = document.createElement('div');
        parentDiv.style.cssText = 'visibility:hidden;overflow:scroll;';
        element.appendChild(parentDiv);
        const childDiv: HTMLElement = document.createElement('div');
        parentDiv.appendChild(childDiv);
        this.scrollbarWidth = (parentDiv.getBoundingClientRect().width - childDiv.getBoundingClientRect().width);
        parentDiv.parentNode.removeChild(parentDiv);
    }
    private createEditableDiv(element: HTMLElement): void {
        this.editableDiv = document.createElement('div');
        this.editableDiv.contentEditable = this.owner.isReadOnlyMode ? 'false' : 'true';
        this.editableDiv.style.position = 'fixed';
        this.editableDiv.style.left = '-150em';
        this.editableDiv.style.width = '100%';
        this.editableDiv.style.height = '100%';
        this.editableDiv.id = element.id + '_editableDiv';
        document.body.appendChild(this.editableDiv);
    }
    private createEditableIFrame(): void {
        this.iframe = createElement('iframe', {
            attrs: {
                'scrolling': 'no',
                'title': 'Document Editor',
                'tabindex':"0"
            },
            className: 'e-de-text-target'
        }) as HTMLIFrameElement;
        const cssText: string ='pointer-events:none;position:absolute;left:0px;top:0px;outline:none;background-color:transparent;width:0px;height:0px;overflow:hidden'
        updateCSSText(this.iframe, cssText);
        this.viewerContainer.appendChild(this.iframe);
        this.initIframeContent();
    }
    private initIframeContent(): void {
        const innerHtml: string = `<!DOCTYPE html>
            <html lang="${this.owner.locale}">
            <head></head>
            <body spellcheck="false">
                <div contenteditable="true" role="textbox"></div>
            </body>
            </html>`;
        if (!isNullOrUndefined(this.iframe.contentDocument)) {
            this.iframe.contentDocument.open();
            this.iframe.contentDocument.write(innerHtml);
            this.iframe.contentDocument.close();
            this.editableDiv = this.iframe.contentDocument.body.children[0] as HTMLElement;
            const cssText: string = 'background-color:transparent;width:100%;height:100%;padding: 0px; margin: 0px';
            updateCSSText(this.iframe.contentDocument.body, cssText);
            updateCSSText(this.editableDiv, cssText);
        }
    }
    /**
     * Wires events and methods.
     *
     * @returns {void}
     */
    private wireEvent(): void {
        if (!isNullOrUndefined(this.owner.selectionModule)) {
            this.selection.initCaret();
        }
        this.wireInputEvents();
        if (!isNullOrUndefined(this.iframe)) {
            this.iframe.addEventListener('load', this.onIframeLoad.bind(this));
        }
        this.viewerContainer.addEventListener('scroll', this.scrollHandler);
        this.viewerContainer.addEventListener('mousedown', this.onMouseDownInternal);
        this.viewerContainer.addEventListener('keydown', this.onKeyDownInternal);
        this.viewerContainer.addEventListener('mousemove', this.onMouseMoveInternal);
        this.viewerContainer.addEventListener('mouseleave', this.onMouseLeaveInternal);
        this.viewerContainer.addEventListener('mouseenter', this.onMouseEnterInternal);
        this.viewerContainer.addEventListener('contextmenu', this.onContextMenu);
        this.viewerContainer.addEventListener('dblclick', this.onDoubleTap);
        this.viewerContainer.addEventListener('mouseup', this.onMouseUpInternal);
        window.addEventListener('resize', this.onWindowResize);
        window.addEventListener('keyup', this.onKeyUpInternal);
        window.addEventListener('mouseup', this.onImageResizer);
        window.addEventListener('touchend', this.onImageResizer);
        window.addEventListener('copy', this.onCopy);
        window.addEventListener("mousemove", this.onWindowMouseMoveInternal);
        this.viewerContainer.addEventListener('touchstart', this.onTouchStartInternal);
        this.viewerContainer.addEventListener('touchmove', this.onTouchMoveInternal);
        this.viewerContainer.addEventListener('touchend', this.onTouchUpInternal);
        if (navigator !== undefined && navigator.userAgent.match('Firefox')) {
            this.viewerContainer.addEventListener('DOMMouseScroll', this.zoomModule.onMouseWheelInternal);
        }
        this.viewerContainer.addEventListener('mousewheel', this.zoomModule.onMouseWheelInternal);
    }
    private wireInputEvents(): void {
        if (isNullOrUndefined(this.editableDiv)) {
            return;
        }
        this.editableDiv.addEventListener('paste', this.onPaste);
        if (!Browser.isDevice) {
            this.editableDiv.addEventListener('keypress', this.onKeyPressInternal);
            if (Browser.info.name === 'chrome') {
                this.editableDiv.addEventListener('textInput', this.onTextInput);
            }
        } else {
            this.editableDiv.addEventListener('input', this.onTextInputInternal);
        }
        this.editableDiv.addEventListener('blur', this.onFocusOut);
        this.editableDiv.addEventListener('keydown', this.onKeyDownInternal);
        this.editableDiv.addEventListener('keyup', this.onViewerKeyUpInternal);
        this.editableDiv.addEventListener('compositionstart', this.compositionStart);
        this.editableDiv.addEventListener('compositionupdate', this.compositionUpdated);
        this.editableDiv.addEventListener('compositionend', this.compositionEnd);
        this.editableDiv.addEventListener('focus',this.updateFocus);
    }
    private onIframeLoad(): void {
        if (!isNullOrUndefined(this.iframe) && this.iframe.contentDocument.body.children.length === 0) {
            this.initIframeContent();
            this.wireInputEvents();
        }
    }
    /**
     * @private
     * @param {TextEvent} event - Specifies text event.
     * @returns {void}
     */
    private onTextInput = (event: TextEvent): void => {
        if (!this.isComposingIME && !this.isCompositionEndTriggered) {
            event.preventDefault();
            const text: string = event.data;
            this.owner.editorModule.handleTextInput(text);
        }
    };
    //#region Composition Event
    /**
     * Fires when composition starts.
     *
     * @private
     * @returns {void}
     */
    private compositionStart = (): void => {
        if (!Browser.isDevice && !this.owner.isReadOnlyMode) {
            this.isComposingIME = true;
            this.positionEditableTarget();
            if (this.owner.editorHistoryModule) {
                this.owner.editorModule.initComplexHistory('IMEInput');
            }
            if(this.editableDiv && this.editableDiv.innerHTML != ""){
                this.editableDiv.innerHTML = "";
            }
        }
        this.isCompositionStart = true;
        this.isCompositionEndTriggered = false;
    };
    /**
     * Fires on every input during composition.
     *
     * @private
     * @returns {void}
     */
    private compositionUpdated = (): void => {
        if (this.isComposingIME && !this.owner.isReadOnlyMode) {
            setTimeout(() => {
                this.owner.editorModule.insertIMEText(this.getEditableDivTextContent(), true);
            }, 0);
        }
        this.isCompositionUpdated = true;
    };
    /**
     * Fires when user selects a character/word and finalizes the input.
     *
     * @private
     * @param {CompositionEvent} event - Specifies text compisition event.
     * @returns {void}
     */
    private compositionEnd = (event: CompositionEvent): void => {
        if (this.isComposingIME && !this.owner.isReadOnlyMode) {
            this.isCompositionEndTriggered = true;
            const text: string = this.getEditableDivTextContent();
            if (text !== '') {
                this.owner.editorModule.insertIMEText(text, false);
            }
            this.isComposingIME = false;
            this.lastComposedText = '';
            const cssText: string = 'pointer-events:none;position:absolute;left:' + this.owner.viewer.containerLeft + 'px;top:' + this.owner.viewer.containerTop + 'px;outline:none;background-color:transparent;width:0px;height:0px;overflow:hidden';
            updateCSSText(this.iframe, cssText);
            this.editableDiv.innerHTML = '';
            if (this.owner.editorHistoryModule) {
                if (text !== '') {
                    this.owner.editorModule.isSkipOperationsBuild = this.owner.enableCollaborativeEditing;
                }
                this.owner.editorHistoryModule.updateComplexHistory();
                if (text === '') {
                    //When the composition in live. The Undo operation will terminate the composition and empty text will be return from text box.
                    //At that time the the history should be updated. Undo the operation and clear the redo stack. This undo operation will not be saved for redo operation.
                    this.owner.editorModule.isSkipOperationsBuild = this.owner.enableCollaborativeEditing;
                    this.owner.editorHistoryModule.undo();
                    this.owner.editorHistoryModule.redoStack.pop();
                }
                this.owner.editorModule.isSkipOperationsBuild = false;
            }
        }
        event.preventDefault();
        this.isCompositionUpdated = false;
        this.isCompositionEnd = true;
    };
    private getEditableDivTextContent(): string {
        return this.editableDiv.textContent;
    }
    public updateAuthorIdentity(): void {
        const revisions: Revision[] = this.owner.revisions.changes;
        for (let i: number = 0; i < revisions.length; i++) {
            this.owner.docxRenderer.getAuthorColor(revisions[i].author);
        }
    }
    public getAvatar(userInfo: HTMLElement, userName: HTMLElement, comment: CommentElementBox, revision: Revision): void {
        let author: string;
        let userinitial: string;
        if (!isNullOrUndefined(comment)) {
            author = comment.author;
            userinitial = comment.initial;
        } else {
            author = revision.author;
        }
        if (!isNullOrUndefined(author)) {
            const avatarDiv: HTMLElement = createElement('div', { className: 'e-de-cmt-avatar' });
            const avatar: HTMLElement = createElement('div', { className: 'e-de-ff-cmt-avatar' });
            avatar.style.minWidth = "25px";
            avatar.style.backgroundColor = this.owner.docxRenderer.getAuthorColor(author);
            if (userinitial === '' || isNullOrUndefined(userinitial)) {
                const authorName: string[] = author.split(' ');
                let initial: string = authorName[0].charAt(0);
                if (authorName.length > 1 && authorName[authorName.length - 1] !== '') {
                    initial += authorName[authorName.length - 1][0];
                }
                avatar.innerText = initial.toUpperCase();
            } else {
                if (userinitial.length > 2) {
                    avatar.innerText = userinitial.substring(0, 2);
                } else {
                    avatar.innerText = userinitial;
                }
            }
            avatarDiv.appendChild(avatar);
            avatarDiv.appendChild(userName);
            userInfo.appendChild(avatarDiv);
        }
    }
    public convertColorToRGBA(hexColor: string, opacity: number): string {
        const hex: string = hexColor.replace('#', '');
        const r: number = parseInt(hex.substring(0, 2), 16);
        const g: number = parseInt(hex.substring(2, 4), 16);
        const b: number = parseInt(hex.substring(4, 6), 16);
        const clampedOpacity: number = Math.max(0, Math.min(1, opacity));
        return `rgba(${r}, ${g}, ${b}, ${clampedOpacity})`;
    }
    /**
     * @private
     * @returns {void}
     */
    public positionEditableTarget(): void {
        const point: Point = this.selection.getRect(this.selection.start);
        const page: Page = this.selection.getSelectionPage(this.selection.start);
        // const caretInfo: CaretHeightInfo = this.selection.updateCaretSize(this.owner.selection.start);
        const sectionFormat: WSectionFormat = page.bodyWidgets[0].sectionFormat;
        const left: number = page.boundingRectangle.x + (HelperMethods.convertPointToPixel(sectionFormat.leftMargin) * this.zoomFactor);
        const top: number = point.y;
        const pageWidth: number = sectionFormat.pageWidth - sectionFormat.leftMargin - sectionFormat.rightMargin;

        let iframeStyle: string = 'left:' + left + 'px;';
        iframeStyle += 'top:' + top + 'px;';
        iframeStyle += 'width:' + (HelperMethods.convertPointToPixel(pageWidth) * this.zoomFactor) + 'px;';
        iframeStyle += 'height:250px;outline-style:none;position:absolute';
        updateCSSText(this.iframe, iframeStyle);

        let style: string = 'background-color:transparent;width:100%;height:250px;padding: 0px; margin: 0px;';
        style += 'text-indent:' + (point.x - left) + 'px;';
        style += 'color:transparent;pointer-events:none;outline-style:none;';
        style += 'font-size:' + (HelperMethods.convertPointToPixel(this.selection.characterFormat.fontSize) * this.zoomFactor) + 'px;';
        style += 'font-family' + this.selection.characterFormat.fontFamily + ';';
        style += 'overflow:hidden;text-decoration:none;white-space:normal;';
        updateCSSText(this.editableDiv, style);
    }
    /* eslint-disable @typescript-eslint/no-explicit-any */
    private onImageResizer = (args: any): void => {   
        if (!isNullOrUndefined(this.owner) && !isNullOrUndefined(this.owner.imageResizerModule) &&
            this.owner.imageResizerModule.isImageResizerVisible && this.owner.imageResizerModule.isImageResizing) {
            if (args instanceof MouseEvent) {
                this.onMouseUpInternal(args);
            } else if (args instanceof TouchEvent) {
                this.onTouchUpInternal(args);
            }
        }
        if (this.scrollMoveTimer || this.isMouseLeaved) {
            this.isMouseLeaved = false;
            this.isMouseEntered = true;
            if (this.isMouseDown) {
                this.isSelectionActive = false;
                this.owner.fireSelectionChange();
            }
            this.clearAutoScroll();
        }

    }
    /* eslint-enable @typescript-eslint/no-explicit-any */
    /**
     * @private
     * @param {KeyboardEvent} event - Specifies keyboard event
     * @returns {void}
     */
    public onKeyPressInternal = (event: KeyboardEvent): void => {
        this.isKeyPressEvent = true;
        const key: number = HelperMethods.getLegacyKeyCode(event);
        this.triggerElementsOnLoading = false;
        let ctrl: boolean = (event.ctrlKey || event.metaKey) ? true : ((key === 17) ? true : false); // ctrl detection
        const alt: boolean = event.altKey ? event.altKey : ((key === 18) ? true : false); // alt key detection
        if (Browser.isIE && alt && ctrl) {
            ctrl = false;
        }
        // tslint:disable-next-line:max-line-length
        if (ctrl && event.key === 'v' || ctrl && event.key === 'a' || (ctrl || (this.isControlPressed && Browser.isIE)) && event.key === 'p') {
            if (Browser.isIE) {
                this.isControlPressed = false;
            }
            return;
        }
        if (!this.owner.isReadOnlyMode && this.owner.editorModule.canEditContentControl || (this.docxRenderer.protectionType === 'FormFieldsOnly' && this.owner.editorModule.canEditContentControl && !isNullOrUndefined(this.owner.documentHelper.selection) && this.owner.documentHelper.selection.checkContentControlLocked()) || (!isNullOrUndefined(this.selection) && this.selection.isInlineFormFillMode())) {
            let char: string = '';
            // Prefer the actual printable character from event.key for keypress event
            if (event.key && event.key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) {
                char = event.key;
            } else {
                const charCode: number = (event.charCode && event.charCode !== 0) ? event.charCode : key;
                if (charCode) {
                    char = String.fromCharCode(charCode);
                } else if (event.key) {
                    char = event.key;
                }
            }
            if (char !== ' ' && char !== '\r' && char !== '\b' && char !== String.fromCharCode(27) && !ctrl) {
                this.triggerSpellCheck = false;
                this.isSpellCheckPending = true;
                this.triggerSpellCheckForHF = true;
                this.owner.editorModule.handleTextInput(char);
                this.triggerSpellCheckForHF = false;
                // For synthetic composition sources like WordQ that don't fire compositionstart,
                // update editable target position after each character input
                this.positionEditableTarget();
            } else if (char === ' ') {
                this.isSpellCheckPending = false;
                this.triggerSpellCheck = true;
                this.owner.editorModule.handleTextInput(' ');
                this.triggerSpellCheck = false;
                this.positionEditableTarget();
            }
            event.preventDefault();
        } else if (!ctrl && !alt && event.key && event.key.length === 1 && this.owner.editorModule.isUserEditBlocked()) {
            this.owner.editorModule.handleTextInput(event.key);
            event.preventDefault();
        }
        this.owner.focusIn();
        this.isKeyPressEvent = false;
    };
    /**
     * @private
     * @param {KeyboardEvent} event - Specifies keyboard event
     * @returns {void}
     */
    private onTextInputInternal = (event: KeyboardEvent): void => {
        if (!this.owner.isReadOnlyMode) {
            this.owner.editorModule.onTextInputInternal();
        } else {
            this.editableDiv.innerText = '';
        }
    };

    /**
     * Fired on copy.
     *
     * @private
     * @param {ClipboardEvent} event - Specifies clipboard event.
     * @returns {void}
     */
    public onCopy = (event: ClipboardEvent): void => {
        if (this.isCopying && !isNullOrUndefined(this.selection) && !this.selection.isEmpty) {
            this.owner.selection.onCopy(event);
            event.preventDefault();
        }
    };
    /**
     * @private
     * @returns {void}
     */
    public layoutWholeDocument(isLayoutChanged?: boolean, skipClearContent?: boolean): void {
        this.owner.docxRenderer.layout.isInitialLoad = true;
        this.owner.docxRenderer.layout.isLayoutWhole = true;
        let startPosition: TextPosition = undefined;
        let endPosition: TextPosition = undefined;
        let startIndex: string = undefined;
        let endIndex: string = undefined;
        if (this.owner.documentHelper.selection) {
            startPosition = this.owner.documentHelper.selection.start;
            endPosition = this.owner.documentHelper.selection.end;
            if (startPosition.isExistAfter(endPosition)) {
                startPosition = this.owner.documentHelper.selection.end.clone();
                endPosition = this.owner.documentHelper.selection.start.clone();
            }
            if (this.owner.documentHelper.owner.layoutType == 'Continuous' && (this.owner.documentHelper.selection.isinEndnote || this.owner.selection.isinFootnote)) {
                this.owner.documentHelper.selection.footnoteReferenceElement(startPosition, endPosition);
                startPosition = endPosition;
            }
            let startInfo: ParagraphInfo = this.owner.documentHelper.selection.getParagraphInfo(startPosition);
            let endInfo: ParagraphInfo = this.owner.documentHelper.selection.getParagraphInfo(endPosition);
            startIndex = this.owner.documentHelper.selection.getHierarchicalIndex(startInfo.paragraph, startInfo.offset.toString());
            endIndex = this.owner.documentHelper.selection.getHierarchicalIndex(endInfo.paragraph, endInfo.offset.toString());
        }
        this.owner.docxRenderer.renderedLists.clear();
        this.owner.docxRenderer.renderedLevelOverrides = [];
        // this.viewer.owner.isLayoutEnabled = true;
        let sections: BodyWidget[] = this.owner.docxRenderer.combineSection();
        if (!skipClearContent) {
            this.clearContent();
        }
        // this.documentHelper.layout.isRelayout = false;
        this.owner.docxRenderer.layout.layoutItems(sections, true);
        /* tslint:disable:align */
        setTimeout((): void => {
            if (this.owner) {
                // if (this.owner.isSpellCheck && this.owner.spellChecker.enableOptimizedSpellCheck) {
                //     this.triggerElementsOnLoading = true;
                // }
                this.viewer.updateScrollBars();
                this.isScrollHandler = false;
                    
                this.owner.docxRenderer.layout.isInitialLoad = false;
            }
        }, 50);
        // this.documentHelper.layout.isRelayout = true;
        this.owner.docxRenderer.isShiftingEnabled = false;

        if (this.owner.documentHelper.selection && this.owner.editorModule) {
            this.owner.editorModule.setPositionForCurrentIndex(startPosition, startIndex);
            this.owner.editorModule.setPositionForCurrentIndex(endPosition, endIndex);
            this.selection.selectPosition(startPosition, endPosition);
            this.owner.editorModule.reLayout(this.owner.documentHelper.selection, undefined, isLayoutChanged);
        }
        this.owner.docxRenderer.layout.isLayoutWhole = false;
        this.owner.docxRenderer.layout.isInitialLoad = false;
    }
    /**
     * Fired on paste.
     *
     * @private
     * @param {ClipboardEvent} event - Specifies clipboard event.
     * @returns {void}
     */
    public onPaste = (event: ClipboardEvent): void => {
        if ((!this.owner.isReadOnlyMode && this.owner.editorModule.canEditContentControl) || this.selection.isInlineFormFillMode()) {
            this.owner.editorModule.pasteInternal(event);
        }
        this.editableDiv.innerText = '';
        event.preventDefault();
    };

    private initDialog(isRtl?: boolean): void {
        const isAngularModal: boolean = this.owner.isModalDialog;
        if (!this.dialogInternal) {
            let appendToElement: HTMLElement = this.owner.getAppendTo(isAngularModal);
            this.dialogTarget1 = createElement('div', { className: 'e-de-dlg-target' });
            this.dialogTarget1.contentEditable = 'false';
            appendToElement.appendChild(this.dialogTarget1);
            if (isRtl) {
                this.dialogTarget1.classList.add('e-de-rtl');
            }
            this.dialogInternal = new Dialog({
                target: appendToElement, showCloseIcon: true,
                allowDragging: true, enableRtl: isRtl, visible: false,
                locale: this.owner.locale,
                width: '1px', isModal: true, position: { X: 'center', Y: 'center' }, zIndex: this.owner.zIndex + 20,
                animationSettings: { effect: 'None' }
            });
            this.dialogInternal.isStringTemplate = true;
            this.dialogInternal.open = this.selection.hideCaret;
            this.dialogInternal.beforeClose = this.updateFocus;
            this.dialogInternal.appendTo(this.dialogTarget1);
        }
    }
    private initDialog3(isRtl?: boolean): void {
        const isAngularModal: boolean = this.owner.isModalDialog;
        if (!this.dialogInternal3) {
            let appendToElement: HTMLElement = this.owner.getAppendTo(isAngularModal);
            this.dialogTarget3 = createElement('div', { className: 'e-de-dlg-target' });
            this.dialogTarget3.contentEditable = 'false';
            appendToElement.appendChild(this.dialogTarget3);
            if (isRtl) {
                this.dialogTarget3.classList.add('e-de-rtl');
            }
            this.dialogInternal3 = new Dialog({
                target: appendToElement, showCloseIcon: true,
                allowDragging: true, enableRtl: isRtl, visible: false,
                width: '1px', isModal: true, position: { X: 'center', Y: 'center' }, zIndex: this.owner.zIndex,
                animationSettings: { effect: 'None' }
            });
            this.dialogInternal3.isStringTemplate = true;
            this.dialogInternal3.open = this.selection.hideCaret;
            this.dialogInternal3.beforeClose = this.updateFocus;
            this.dialogInternal3.appendTo(this.dialogTarget3);
        }
    }

    public hideDialog(): void {
        this.dialog.hide();
        this.updateFocus();
    }

    private initDialog2(isRtl?: boolean): void {
        const isAngularModal: boolean = this.owner.isModalDialog;
        if (!this.dialogInternal2) {
            let appendToElement: HTMLElement = this.owner.getAppendTo(isAngularModal);
            this.dialogTarget2 = createElement('div', { className: 'e-de-dlg-target' });
            this.dialogTarget2.contentEditable = 'false';
            appendToElement.appendChild(this.dialogTarget2);
            if (isRtl) {
                this.dialogTarget2.classList.add('e-de-rtl');
            }
            this.dialogInternal2 = new Dialog({
                target: appendToElement, showCloseIcon: true,
                allowDragging: true, enableRtl: isRtl, visible: false,
                width: '1px', isModal: true, position: { X: 'center', Y: 'Top' }, zIndex: this.owner.zIndex + 10
            });
            this.dialogInternal2.isStringTemplate = true;
            this.dialogInternal2.appendTo(this.dialogTarget2);
        }
    }
    /**
     * Fires when editable div loses focus.
     *
     * @private
     * @returns {void}
     */
    public onFocusOut = (): void => {
        if (!isNullOrUndefined(this.selection)) {
            if (this.owner.contextMenuModule && this.owner.contextMenuModule.contextMenuInstance &&
                this.owner.contextMenuModule.contextMenuInstance.element.style.display === 'block') {
                return;
            }
            // The menu may not have finished opening when the editable div blurs.
            // A context-menu gesture must not cancel Format Painter.
            const active: Element = document.activeElement;
            if (!isNullOrUndefined(active) && !isNullOrUndefined((active as HTMLElement).closest)
                && !isNullOrUndefined((active as HTMLElement).closest(
                    '.e-de-contextmenu-wrapper, .e-contextmenu-wrapper, .e-menu-wrapper'))) {
                return;
            }
            // Losing focus does not cancel Format Painter. Escape, typing, and an
            // explicit cancel do. An outside click is not one of those.
            this.selection.hideCaret();
        }
    };
    private isFormatPainterChromeTarget(target: HTMLElement): boolean {
        if (isNullOrUndefined(target) || isNullOrUndefined(target.closest)) {
            return false;
        }
        return !isNullOrUndefined(target.closest('.e-de-ctnr-toolbar, .e-toolbar, .e-ribbon, .e-de-statusbar, .e-de-ctnr-properties-pane, .e-dialog, .e-popup, .e-dropdown-popup, .e-de-contextmenu-wrapper, .e-contextmenu-wrapper, .e-menu-wrapper'));
    }
    /**
     * Updates focus to editor area.
     *
     * @private
     * @returns {void}
     */
    public updateFocus = (): void => {
        if (this.owner.enableCollaborativeEditing && this.owner.editorModule.isRemoteAction) {
            return;
        }
        if (!isNullOrUndefined(this.currentSelectedComment) && !this.owner.commentReviewPane.commentPane.isEditMode) {
            if (this.owner.commentReviewPane && this.owner.commentReviewPane.commentPane.isEditMode) {
                this.owner.commentReviewPane.commentPane.selectComment(this.currentSelectedComment);
            }
            this.selection.hideCaret();
            return;
        }
        if (this.selection && !(this.isMobileDevice && this.owner.isReadOnly)) {
            if (navigator !== undefined && !Browser.isDevice && !Browser.isIE && !navigator.userAgent.match('Edge')
                && !isNullOrUndefined(this.iframe)) {
                this.iframe.focus();
            }
            if (!isNullOrUndefined(this.editableDiv) && !isNullOrUndefined(this.viewerContainer)) {
                if (this.isKeyPressEvent && !this.isScrollHandler) {
                    this.editableDiv.focus({ preventScroll: true });
                }
                else {
                    const currentScrollTop: number = this.viewerContainer.scrollTop;
                    const currentScrollLeft: number = this.viewerContainer.scrollLeft;
                    this.editableDiv.focus();
                    if (this.viewerContainer.scrollTop !== currentScrollTop) {
                        this.viewerContainer.scrollTop = currentScrollTop;
                    }
                    if (this.viewerContainer.scrollLeft !== currentScrollLeft) {
                        this.viewerContainer.scrollLeft = currentScrollLeft;
                    }
                }
            }
            this.selection.showCaret();
        }
    };

    public async getBase64(base64String: string, width: number, height: number): Promise<string> {
        return new Promise<string>((resolve, reject) => {
            const drawImage: HTMLImageElement = new Image();
            drawImage.onload = (): void => {
                const displayPixelRatio: number = Math.max(1, window.devicePixelRatio || 1);
                const draw: HTMLCanvasElement = document.createElement('canvas');
                draw.width = drawImage.naturalWidth;
                draw.height = drawImage.naturalHeight;
                const context = draw.getContext('2d');
                context.drawImage(drawImage, 0, 0, drawImage.naturalWidth, drawImage.naturalHeight);
                const imageString = draw.toDataURL('image/png', 1);
                resolve(imageString);
            };
            drawImage.onerror = (): void => {
                reject();
            };
            if (base64String && (HelperMethods.startsWith(base64String, 'http://') || HelperMethods.startsWith(base64String, 'https://'))) {
                fetch(base64String, { cache: 'no-cache' }).then((response: Response) => {
                    return response.blob();
                }).then((blob: Blob) => {
                    return new Promise((resolve, reject) => {
                        const reader: FileReader = new FileReader();
                        reader.onloadend = () => { return resolve(reader.result); };
                        reader.onerror = reject;
                        reader.readAsDataURL(blob);
                    });
                }).then((dataUrl: any) => {
                    drawImage.src = dataUrl as string;
                }).catch(() => {
                    reject();
                });
            }
        });
    }

    /**
     * Clears the context.
     *
     * @private
     * @returns {void}
     */
    public clearContent(): void {
        this.containerContext.clearRect(0, 0, this.owner.docxRenderer.containerCanvas.width, this.owner.docxRenderer.containerCanvas.height);
        this.selectionContext.clearRect(0, 0, this.owner.docxRenderer.selectionCanvas.width, this.owner.docxRenderer.selectionCanvas.height);
        // Hide comment mark
        if (this.owner.docxRenderer.pageContainer) {
            const commentMarkElement: HTMLCollectionOf<Element> = this.owner.docxRenderer.pageContainer.getElementsByClassName('e-de-cmt-mark');
            for (let i: number = 0; i < commentMarkElement.length; i++) {
                (commentMarkElement[i] as HTMLElement).style.display = 'none';
            }
        }
        if (this.owner.docxRenderer.pageContainer) {
            const editRangeStart: HTMLCollectionOf<Element> = this.owner.docxRenderer.pageContainer.getElementsByClassName('e-de-lock-mark');
            for (let i: number = 0; i < editRangeStart.length; i++) {
                (editRangeStart[i] as HTMLElement).style.display = 'none';
            }
        }
    }
    /**
     * Clears the stored setTimeOut id when suspend the asynchronous process.
     *
     * @private
     * @returns {void}
     */
    public clearScheduledTimeouts(loadId: number): void {
        if (this.scheduledTimeouts[loadId]) {
            for (const id of this.scheduledTimeouts[loadId]) {
                clearTimeout(id);
            }
            delete this.scheduledTimeouts[loadId];
        }
    }
    /**
     * Fired when the document gets changed.
     *
     * @private
     * @param {BodyWidget[]} sections - Specified document content.
     * @returns {void}
     */
    public onDocumentChanged(sections: BodyWidget[], iOps?: Record<string, ActionInfo[]>, isAsync?: boolean): void | Promise<void> {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.enableTrackChanges = this.owner.docxRenderer.enableTrackChanges;
        }
        if(Object.keys(this.scheduledTimeouts).length !== 0) {
            this.clearScheduledTimeouts(this.currentDocumentLoadId);
        }
        if (isAsync) {
            this.currentDocumentLoadId++;
        }
        this.clearContent();
        if (this.owner.editorModule) {
            this.owner.editorModule.tocStyles = {};
            this.owner.editorModule.tocBookmarkId = 0;
        }
        this.docxRenderer.heightInfoCollection = {};
        this.owner.isDocumentLoaded = false;
        this.owner.docxRenderer.viewer.columnLayoutArea.clear();
        this.docxRenderer.layout.isDocumentContainsRtl = false;
        this.docxRenderer.layout.isMultiColumnDoc = false;
        this.isMappedContentControlUpdated = true;
        this.isSpellCheckPending = false;
        this.isDocumentLoadAsynchronously = false;
        this.isUpdatedWhileLoadAsync = false;
        this.updateAuthorIdentity();
        for (let i: number = 0; i < this.docxRenderer.pages.length; i++) {
            for (let j: number = 0; j < this.docxRenderer.pages[i].bodyWidgets.length; j++) {
                this.docxRenderer.pages[i].bodyWidgets[j].destroy();
            }
        }
        this.docxRenderer.pages = [];
        if (!isNullOrUndefined(this.docxRenderer.renderedLists)) {
            this.docxRenderer.renderedLists.clear();
        }
        if (!isNullOrUndefined(this.docxRenderer.renderedLevelOverrides)) {
            this.docxRenderer.renderedLevelOverrides = [];
        }
        if (!isNullOrUndefined(this.owner.editorHistoryModule)) {
            this.owner.editorHistoryModule.destroy();
        }
        if (!isNullOrUndefined(this.selection) && !isNullOrUndefined(this.selection.formatPainterModule)) {
            // A new document invalidates any copied Format Painter format and
            // cancels an active painter; stored widgets no longer resolve.
            this.selection.formatPainterModule.cancel();
        }
        this.owner.isDocumentLoaded = true;
        this.owner.isUpdateTrackChanges = false;
        this.docxRenderer.layout.isInitialLoad = true;
        this.docxRenderer.layout.footHeight = 0;
        this.docxRenderer.layout.footnoteHeight = 0;

        // Core logic for both sync and async paths
        const executeAfterLayout = () => {
            if (this.owner.selectionModule) {
                this.selection.previousSelectedFormField = undefined;
                if (this.formFields.length > 0) {
                    this.owner.selectionModule.highlightFormFields();
                }
                this.owner.selectionModule.editRangeCollection = [];
                // Skip selection update if it has already been updated during asynchronous loading.
                if (!this.isUpdatedWhileLoadAsync) {
                    this.owner.selectionModule.selectRange(this.owner.documentStart, this.owner.documentStart);
                }
                if (this.docxRenderer.isDocumentProtected && this.docxRenderer.protectionType === 'FormFieldsOnly') {
                    this.owner.selectionModule.navigateToNextFormField();
                }
                if (this.docxRenderer.isDocumentProtected) {
                    this.restrictEditingPane.showHideRestrictPane(true);
                }
            }
            if (!isNullOrUndefined(iOps) && this.owner.editorModule) {
                this.owner.editorModule.intializeDefaultStyles();
            }
            this.owner.skipStyleUpdate = false;
            if (this.owner.enableCollaborativeEditing && this.owner.collaborativeEditingHandlerModule && this.owner.enableEditor) {
                this.owner.editorModule.isRemoteAction = true;
                this.owner.editorModule.isIncrementalSave = true;
                if (iOps && !isNullOrUndefined(iOps[incrementalOps[0]]) && iOps[incrementalOps[0]].length > 0) {
                    for (let k = 0; k < iOps[incrementalOps[0]].length; k++) {
                        this.owner.collaborativeEditingHandlerModule.applyRemoteAction('action', iOps[incrementalOps[0]][k]);
                    }
                }
                this.owner.editorModule.isRemoteAction = false;
                this.owner.editorModule.isIncrementalSave = false;
                this.owner.selectionModule.selectRange(this.owner.documentStart, this.owner.documentStart);
            }
            if (!this.isUpdatedWhileLoadAsync) {
                this.performUpdateAfterLoad(isAsync, true);
            } else { // re update the track changes once document layout completed in async loading.
                this.owner.isUpdateTrackChanges = false;
                this.owner.trackChangesPane.updateTrackChanges();
                this.owner.isUpdateTrackChanges = true;
            }
            this.owner.notify(internalStyleCollectionChange, {});
            this.owner.documentHelper.isDocumentLoadAsynchronously = false;
            this.isUpdatedWhileLoadAsync = false;
            this.owner.fireDocumentChange();
            this.owner.showHideRulers();
            let picture_cc: HTMLElement = this.owner.element.querySelector('#' + this.owner.element.id + 'PICTURE_CONTENT_CONTROL');
            if (!isNullOrUndefined(picture_cc)) {
                this.owner.renderPictureContentControlElement(this.owner, false, false);
            }
            this.docxRenderer.layout.isInitialLoad = false;
        };
        // Handle synchronous path
        const synchronousExecution = () => {
            // Run layout synchronously
            this.docxRenderer.layout.layoutItems(sections, false, undefined, isAsync);
            if (!isAsync && this.owner.commentReviewPane && !isNullOrUndefined(this.owner.docxRenderer.comments)) {
                this.owner.commentReviewPane.layoutComments(this.owner.docxRenderer.comments);
            }
            /* tslint:disable:align */
            setTimeout((): void => {
                if (this.owner) {
                    this.isScrollHandler = true;
                    // if (this.owner.isSpellCheck && this.owner.spellChecker.enableOptimizedSpellCheck) {
                    //     this.triggerElementsOnLoading = true;
                    // }
                    this.viewer.updateScrollBars();
                    this.isScrollHandler = false;
                    
                    this.owner.docxRenderer.layout.isInitialLoad = false;
                }
            }, 50);
            executeAfterLayout();
        };
        // Handle asynchronous path
        const asynchronousExecution = async (): Promise<void> => {
            const layoutPromise = this.layoutItems(sections, false, undefined, isAsync);
            setTimeout((): void => {
                if (this.owner) {
                    this.isScrollHandler = true;
                    // if (this.owner.isSpellCheck && this.owner.spellChecker.enableOptimizedSpellCheck) {
                    //     this.triggerElementsOnLoading = true;
                    // }
                    this.viewer.updateScrollBars();
                    this.isScrollHandler = false;
                    
                    this.owner.docxRenderer.layout.isInitialLoad = false;
                }
            }, 50);
            if (this.owner.selectionModule) {
                this.selection.isModifyingSelectionInternally = true;
                this.owner.selectionModule.selectRange(this.owner.documentStart, this.owner.documentStart);
                this.selection.isModifyingSelectionInternally = false;
            }
            if (layoutPromise instanceof Promise) {
                await layoutPromise;
            }
            executeAfterLayout();
        };
        if (isAsync) {
            return asynchronousExecution();
        } else {
            synchronousExecution();
            return;
        }
    }
    public layoutItems(sections: BodyWidget[], isReLayout: boolean, isContinuousSection?: boolean, isAsync?: boolean): void | Promise<void> {
        let docxRenderer: DocxRenderer = this.owner.docxRenderer;
        const processLayout = async (): Promise<void> => {
            let page: Page;
            let height = 0;
            let width = 0;
            for (let i = 0; i < sections.length; i++) {
                const section = sections[i] as BodyWidget;
                if (!this.owner.enableLayout) {
                    this.owner.docxRenderer.viewer.createNewPage(section);
                    const headersFooters = this.owner.docxRenderer.headersFooters[section.index];
                    if (headersFooters) {
                        for (const key in headersFooters) {
                            if (headersFooters.hasOwnProperty(key)) {
                                const currentHeaderFooter = headersFooters[key];
                                currentHeaderFooter.page = section.page;
                                currentHeaderFooter.headerSectionIndex = section.index;
                            }
                        }
                    }
                } else {
                    if (section.sectionFormat.numberOfColumns > 1) {
                        docxRenderer.layout.isMultiColumnDoc = true;
                    }
                    const nextSection: BodyWidget | undefined = sections[i + 1] as BodyWidget;
                    docxRenderer.viewer.columnLayoutArea.setColumns(section.sectionFormat);
                    let lastpage = docxRenderer.pages[docxRenderer.pages.length - 1];
                    let bodyWidget: BodyWidget;
                    if (!isNullOrUndefined(lastpage) && !isNullOrUndefined(lastpage.bodyWidgets[lastpage.bodyWidgets.length - 1]) && lastpage.bodyWidgets[lastpage.bodyWidgets.length - 1].childWidgets.length === 0 && !isNullOrUndefined(lastpage.bodyWidgets[lastpage.bodyWidgets.length - 1].previousSplitWidget)) {
                        bodyWidget = lastpage.bodyWidgets[lastpage.bodyWidgets.length - 1].previousSplitWidget as BodyWidget;
                    }
                    // If page break next para is section last para and it is empty then ms word will layout in the section break in previous para. So checking the next para into existing behaviour.
                    if (i > 0 && !isNullOrUndefined(bodyWidget) && !isNullOrUndefined(bodyWidget.lastChild) && !(bodyWidget.lastChild instanceof TableWidget)) {
                        let lastChild: ParagraphWidget = bodyWidget.lastChild as ParagraphWidget;
                        const previousWidget: Widget = lastChild.previousRenderedWidget;
                        if (lastChild instanceof ParagraphWidget && lastChild.isSectionBreak && previousWidget instanceof ParagraphWidget && previousWidget.isEndsWithPageBreak) {
                            lastChild = previousWidget;
                        }
                        if ((docxRenderer.compatibilityMode === 'Word2013' && (lastChild.isEndsWithPageBreak || lastChild.isEndsWithColumnBreak)) && lastpage.bodyWidgets[0].childWidgets.length === 0) {
                            const removedPages = docxRenderer.pages.splice(docxRenderer.pages.length - 1, 1);
                            removedPages[0].destroy();
                            lastpage = docxRenderer.pages[docxRenderer.pages.length - 1];
                        }
                    }
                    let breakCode: string = section.sectionFormat.breakCode;
                    let prevSection: BodyWidget = undefined;
                    if (i !== 0 && docxRenderer.compatibilityMode === 'Word2010' && breakCode === 'NewColumn') {
                        let splitWidgets: BodyWidget[] = sections[i - 1].getSplitWidgets() as BodyWidget[];
                        prevSection = splitWidgets[splitWidgets.length - 1];
                        if (prevSection.sectionFormat.columns.length > 1 && section.sectionFormat.columns.length > 1 && prevSection.sectionFormat.columns.length === section.sectionFormat.columns.length && prevSection.sectionFormat.columns.length - 1 !== prevSection.columnIndex && !(prevSection.lastChild instanceof ParagraphWidget && prevSection.lastChild.isEndsWithPageBreak)) {
                            var nextColumn = docxRenderer.viewer.columnLayoutArea.getNextColumnByBodyWidget(prevSection);
                            if (!isNullOrUndefined(nextColumn)) {
                                section.columnIndex = nextColumn.index;
                                section.isWord2010NextColumn = true;
                                section.y = prevSection.y;
                                docxRenderer.viewer.clientActiveArea.height -= section.y - docxRenderer.viewer.clientActiveArea.y;
                                docxRenderer.viewer.clientActiveArea.y = section.y;
                            }
                        }
                    }
                    if (!section.isWord2010NextColumn && breakCode !== 'NoBreak') {
                        breakCode = 'NewPage';
                    }
                    // We are layouting the section last paragraph in previous paragraph if its empty So if previous paragraph is page break then we need to create new page.
                    let lastChild: Widget;
                    if (i !== 0) {
                        lastChild = lastpage.bodyWidgets[lastpage.bodyWidgets.length - 1].lastChild as Widget;
                        if (lastChild) {
                            const previousWidget: Widget = lastChild.previousRenderedWidget;
                            if (lastChild instanceof ParagraphWidget && lastChild.isSectionBreak && previousWidget instanceof ParagraphWidget) {
                                lastChild = previousWidget;
                            }
                        }
                    }
                    if ((i === 0 && !isContinuousSection) || (i !== 0 && !section.isWord2010NextColumn && (isNullOrUndefined(breakCode) || breakCode === 'NewPage' || height !== section.sectionFormat.pageHeight || width !== section.sectionFormat.pageWidth || (!isNullOrUndefined(lastChild) && (lastChild as ParagraphWidget).isEndsWithPageBreak)))) {
                        page = docxRenderer.viewer.createNewPage(section);
                    } else {
                        let clientY: number = docxRenderer.viewer.clientActiveArea.y;
                        let clientHeight: number = docxRenderer.viewer.clientActiveArea.height;
                        if (isContinuousSection) {
                            let section: BodyWidget = docxRenderer.layout.getBodyWidget(lastpage.bodyWidgets[lastpage.bodyWidgets.length - 1], true);
                            let height: number = docxRenderer.layout.getNextWidgetHeight(section);
                            docxRenderer.viewer.updateClientArea(section, section.page);
                            clientHeight = docxRenderer.viewer.clientActiveArea.height - (height - docxRenderer.viewer.clientActiveArea.y);
                            clientY = height;
                            isContinuousSection = false;
                        }
                        page = lastpage;
                        page.bodyWidgets.push(section);
                        page.bodyWidgets[page.bodyWidgets.length - 1].page = page;
                        docxRenderer.viewer.updateClientArea(section, page);
                        docxRenderer.viewer.clientActiveArea.y = clientY;
                        docxRenderer.viewer.clientActiveArea.height = clientHeight;
                    }
                    height = section.sectionFormat.pageHeight;
                    width = section.sectionFormat.pageWidth;
                    docxRenderer.layout.addBodyWidget(docxRenderer.viewer.clientActiveArea, section);
                    if (docxRenderer.pages.length > 1) {
                        let pageIndex: number = 0;
                        for (let i: number = 0; i < docxRenderer.pages.length; i++) {
                            const prevPage: Page = docxRenderer.pages[i];
                            const prevSectionIndex: number = prevPage.sectionIndex;
                            const index: number = section.index;
                            if (prevSectionIndex > index || prevPage === page) {
                                break;
                            }
                            pageIndex++;
                        }
                        if (pageIndex < docxRenderer.pages.length - 1) {
                            docxRenderer.insertPage(pageIndex, page);
                        }
                    }
                    const layoutResult = this.layoutSection(section, 0, nextSection, isAsync);
                    if (layoutResult instanceof Promise) {
                        await layoutResult;
                    }
                    if (section.isWord2010NextColumn && !isNullOrUndefined(prevSection)) {
                        const sectionHeight: number = docxRenderer.layout.getNextWidgetHeight(prevSection);
                        if (docxRenderer.viewer.clientActiveArea.y < sectionHeight) {
                            docxRenderer.viewer.updateClientArea(prevSection, prevSection.page);
                            docxRenderer.viewer.clientActiveArea.height = docxRenderer.viewer.clientActiveArea.height - (sectionHeight - docxRenderer.viewer.clientActiveArea.y);
                            docxRenderer.viewer.clientActiveArea.y = sectionHeight;
                        }
                    }
                }
            }
            if (!isReLayout && !isAsync) {
                if (this.viewer.owner.commentReviewPane && !isNullOrUndefined(this.docxRenderer.comments)) {
                    this.viewer.owner.commentReviewPane.layoutComments(this.docxRenderer.comments);
                }
            }
            if (docxRenderer.enableLayout) {
                docxRenderer.layout.updateFieldElements();
            } else if (docxRenderer.layoutType === 'Pages') {
                for (let i = 0; i < docxRenderer.footnoteCollection.length; i++) {
                    docxRenderer.layout.layoutFootEndNoteElement(docxRenderer.footnoteCollection[i]);
                }
            }
            if (docxRenderer.layoutType === 'Pages') {
                docxRenderer.layout.layoutEndNoteElement();
            }
            /* tslint:disable:align */
            setTimeout((): void => {
                if (this.owner) {
                    if (!isReLayout) {
                        this.isScrollHandler = true;
                    }
                    // if (this.documentHelper.owner.isSpellCheck && this.documentHelper.owner.spellChecker.enableOptimizedSpellCheck) {
                    // this.documentHelper.triggerElementsOnLoading = true;
                    // }
                    this.viewer.updateScrollBars();
                    this.isScrollHandler = false;

                    docxRenderer.layout.isInitialLoad = false;
                }
            }, 50);
        };
        // Determine execution path
        if (isAsync) {
            return processLayout();
        } else {
            processLayout();
            return;
        }
    }
    private layoutSection(section: BodyWidget, index: number, nextSection: BodyWidget, isAsync?: boolean): void | Promise<void> {
        let docxRenderer: DocxRenderer = this.owner.docxRenderer;
        let block: BlockWidget = section.firstChild as BlockWidget;
        let nextBlock: BlockWidget;
        let prevBlock: BlockWidget;
        const processBlocks = async (): Promise<void> => {
            while (block) {
                if (!docxRenderer.layout.isLayoutWhole && block instanceof TableWidget && block.tableFormat.preferredWidthType === 'Auto'
                    && !block.tableFormat.allowAutoFit) {
                    block.calculateGrid();
                }
                if (!isNullOrUndefined(block)) {
                    docxRenderer.viewer.updateClientAreaForBlock(block, true, undefined, true, true);
                    const layoutResult = docxRenderer.layout.layoutBlock(block, index, undefined, isAsync);
                    if (layoutResult instanceof Promise) {
                        nextBlock = await layoutResult;
                    } else {
                        nextBlock = layoutResult;
                    }
                    index = 0;
                    docxRenderer.viewer.updateClientAreaForBlock(block, false);
                    prevBlock = block;
                    block = nextBlock;
                }
                // Async-specific logic
                if (isAsync) {
                    const shouldScrollUpdate = docxRenderer.layout.shouldScrollUpdateIn();
                    if (shouldScrollUpdate) {
                        this.processAsyncPageUpdate(section);
                        if (!docxRenderer.isUpdatedWhileLoadAsync) {
                            this.performUpdateAfterLoad(true);
                            docxRenderer.isUpdatedWhileLoadAsync = true;
                        }
                        await new Promise<void>(resolve => {
                            const timeoutId = setTimeout(resolve, 0);
                            if (docxRenderer.currentDocumentLoadId) {
                                docxRenderer.storeTimeoutId(docxRenderer.currentDocumentLoadId, timeoutId as unknown as number);
                            }
                        });
                    }
                }
            }
            block = section.firstChild as BlockWidget;
            if (this.viewer instanceof PageLayoutHelper && section.sectionFormat.numberOfColumns > 1 && !isNullOrUndefined(nextSection) && nextSection.sectionFormat.breakCode === 'NoBreak' && (section.sectionFormat.breakCode === 'NoBreak' || (section.sectionIndex === section.page.bodyWidgets[0].sectionIndex))) {
                if (docxRenderer.layout.getColumnBreak(section)) {
                    let splittedSection: BodyWidget[] = section.getSplitWidgets() as BodyWidget[];
                    let bodyWidget: BodyWidget = splittedSection[splittedSection.length - 1];
                    if (!isNullOrUndefined(section.page.nextPage)) {
                        if (!docxRenderer.layout.isInitialLoad && section.sectionFormat.equalWidth) {
                            let previousStartIndex = this.selection.startOffset;
                            let previousEndIndex = this.selection.endOffset;
                            docxRenderer.layout.combineMultiColumn(section);
                            docxRenderer.layout.layoutMultiColumnBody(section, false);
                            if (previousStartIndex !== this.selection.startOffset) {
                                this.selection.select(previousStartIndex, previousEndIndex);
                            }
                        }
                        docxRenderer.layout.splitBodyWidgetBasedOnColumn(bodyWidget);
                    } else {
                        let firstBody: BodyWidget = docxRenderer.layout.getBodyWidget(bodyWidget, true);
                        docxRenderer.viewer.updateClientArea(firstBody, firstBody.page);
                        let height: number = docxRenderer.layout.getNextWidgetHeight(firstBody);
                        docxRenderer.viewer.clientActiveArea.height -= height - docxRenderer.viewer.clientActiveArea.y;
                        docxRenderer.viewer.clientActiveArea.y = height;
                    }
                } else {
                    if (!isNullOrUndefined(section.page.nextPage)) {
                        section = docxRenderer.pages[docxRenderer.pages.length - 1].bodyWidgets[0];
                    }
                    docxRenderer.layout.splitBodyWidgetBasedOnColumn(section);
                }
            }
            let page: Page | undefined;
            if (block && block.bodyWidget && block.bodyWidget.page) {
                page = block.bodyWidget.page;
            }
            while (page) {
                if (page.footnoteWidget) {
                    docxRenderer.layout.layoutfootNote(page.footnoteWidget);
                }
                page = page.nextPage;
            }
        };
        if (isAsync) {
            return new Promise<void>(async (resolve) => {
                await processBlocks();
                resolve();
            });
        } else {
            processBlocks();
            return;
        }
    }
    public processAsyncPageUpdate(section: BodyWidget): void {
        this.owner.notify(internalAsyncPagesVisible, {});
        this.isDocumentLoadAsynchronously = true;
        let page: Page;
        if (section instanceof BodyWidget && section.firstChild && (section.firstChild as BlockWidget).bodyWidget && (section.firstChild as BlockWidget).bodyWidget.page) {
            page = (section.firstChild as BlockWidget).bodyWidget.page;
        }
        while (page) {
            if (page.footnoteWidget) {
                this.owner.docxRenderer.layout.layoutfootNote(page.footnoteWidget);
            }
            page = page.nextPage;
        }
        page = undefined;
        //this.owner.docxRenderer.layout.updateFieldElements();
        if (this.owner.selectionModule) {
            this.owner.selection.previousSelectedFormField = undefined;
            if (this.owner.docxRenderer.formFields.length > 0) {
                this.owner.selectionModule.highlightFormFields();
            }
            else {
                this.viewer.updateScrollBars();
            }
            this.owner.selectionModule.editRangeCollection = [];
            if (this.owner.docxRenderer.isDocumentProtected) {
                this.owner.selection.isHighlightEditRegion = true;
            }
        }
    }
    /**
     * To update after load
     * 
     * @private
     * @returns {void}
     */
    public performUpdateAfterLoad(isAsync: boolean, skipSelection?: boolean): void {
        if (isAsync) {
            hideSpinner(this.owner.element);
            createSpinner({ target: this.viewerContainer });
            showSpinner(this.viewerContainer);
            const spinnerPane = this.viewerContainer.querySelector('.e-spinner-pane') as HTMLElement;
            if (spinnerPane) {
                spinnerPane.style.pointerEvents = 'none';
            }
            if (!skipSelection && this.owner.selectionModule) {
                this.owner.selectionModule.selectRange(this.owner.documentStart, this.owner.documentStart);
            }
            if (this.viewer.owner.commentReviewPane && !isNullOrUndefined(this.docxRenderer.comments)) {
                this.viewer.owner.commentReviewPane.layoutComments(this.docxRenderer.comments);
            }
            if (this.owner.commentReviewPane) {
                createSpinner({ target: this.owner.commentReviewPane.reviewPane });
                showSpinner(this.owner.commentReviewPane.reviewPane);
            }
        }
        // if (this.owner.selectionModule) {
        //     if (this.layouter.isDocumentProtected) {
        //         this.restrictEditingPane.showHideRestrictPane(true);
        //     }
        // }
        if (this.owner.optionsPaneModule) {
            this.owner.optionsPaneModule.showHideOptionsPane(false);
        }
        if (this.restrictEditingPane && this.restrictEditingPane.restrictPane && !this.docxRenderer.isDocumentProtected) {
            this.restrictEditingPane.showHideRestrictPane(false);
        }
        if (this.owner.xmlPaneModule) {
            this.owner.editor.XMLFilesNameSpaceCount = 1;
            this.owner.xmlPaneModule.showXmlProperties(false);
            this.owner.xmlPaneModule.isXmlPaneShow = false;
        }
        if (!isNullOrUndefined(this.owner.selectionModule) && this.owner.selectionModule.isViewPasteOptions) {
            this.owner.selectionModule.isViewPasteOptions = false;
            this.owner.selectionModule.showHidePasteOptions(undefined, undefined);
        }
        if (!isNullOrUndefined(this.owner) && this.owner.showRevisions) {
            this.showRevisions(true);
            if (isAsync && this.owner.trackChangesPane) {
                createSpinner({ target: this.owner.trackChangesPane.trackChangeDiv });
                showSpinner(this.owner.trackChangesPane.trackChangeDiv);
            }
        } else {
            if (this.owner.trackChangesPane) {
                this.owner.trackChangesPane.changes = new Dictionary<Revision, ChangesSingleView>();
            }
            this.owner.revisions.groupedView = new Dictionary<ChangesSingleView, Revision[]>();
            for (let i: number = 0; this.owner.trackChangesPane && i < this.owner.revisions.changes.length; i++) {
                let revision: Revision = this.owner.revisions.changes[i];
                let previousRevision: Revision = this.owner.revisions.checkAndGetPreviousRevisionToCombine(revision);
                if (previousRevision) {
                    let changeSingleView: ChangesSingleView = this.owner.trackChangesPane.changes.get(previousRevision);
                    this.owner.revisions.groupedView.get(changeSingleView).push(revision);
                    this.owner.trackChangesPane.changes.add(revision, changeSingleView);
                } else {
                    let currentChangeView: ChangesSingleView = new ChangesSingleView(this.owner, this.owner.trackChangesPane);
                    this.owner.revisions.groupedView.add(currentChangeView, [revision]);
                    this.owner.revisions.revisions.push(revision);
                    this.owner.trackChangesPane.changes.add(revision, currentChangeView);
                }
            }
        }
        if (!isNullOrUndefined(this.owner)) {
            this.owner.isUpdateTrackChanges = true;
        }
    }
    /**
     * Fires on scrolling.
     *
     * @returns {void}
     */
    private scrollHandler = (): void => {
        if (this.scrollTimer) {
            clearTimeout(this.scrollTimer);
        }
        this.clearContent();
        this.isScrollHandler = true;
        if (!Browser.isDevice && !this.isComposingIME) {
            this.iframe.style.top = this.owner.viewer.containerTop + 'px';
            this.iframe.style.left = this.owner.viewer.containerLeft + 'px';
        }
        if (this.owner.vRuler) {
            this.markIndicator = this.owner.element.querySelector('#' + this.owner.element.id + ('_markIndicator'));
            if(this.markIndicator) {
                // Absolute chrome is viewport-fixed; keep tab-stop switch at the corner (not scrollLeft).
                this.markIndicator.style.left = '0px';
                this.markIndicator.style.position = 'absolute';
            }
        }
        // Bug 1046959: vRuler chrome is parented under optionsPaneContainer (not clipped by
        // viewer scroll). Keep track height at the visible viewer viewport — pageContainer
        // height would stretch the ruler on every scroll/selection update.
        if (this.owner.rulerHelper && !isNullOrUndefined(this.owner.rulerHelper.vRulerBottom)) {
            const viewportHeight: number = this.viewerContainer
                ? this.viewerContainer.clientHeight
                : this.docxRenderer.pageContainer.offsetHeight;
            this.owner.rulerHelper.vRulerBottom.style.height = viewportHeight + 'px';
        }
        // Absolute rulers no longer inherit horizontal/vertical pan from sticky positioning.
        // Re-apply scale margins from viewer scroll so the ruler tracks the page like before.
        if (this.owner.rulerHelper && this.owner.documentEditorSettings
            && this.owner.documentEditorSettings.showRuler) {
            this.owner.rulerHelper.syncRulerScrollOffset(this.owner);
        }
        this.owner.viewer.updateScrollBars();
        const vtHeight: number = this.owner.viewer.containerTop + this.visibleBounds.height - (this.docxRenderer.viewer.padding.top + this.docxRenderer.viewer.padding.bottom);
        if (vtHeight > this.owner.docxRenderer.pageContainer.offsetHeight) {
            this.viewerContainer.scrollTop = this.owner.viewer.containerTop - (vtHeight - this.owner.docxRenderer.pageContainer.offsetHeight);
        }
        if (this.isDocumentLoadAsynchronously) {
            const spinnerPane: HTMLElement = this.viewerContainer.querySelector('.e-spinner-pane');
            if (spinnerPane) {
                spinnerPane.style.top = this.viewerContainer.scrollTop + 'px';
            }
        }
        if (!isNullOrUndefined(this.owner) && this.owner.viewer instanceof PageLayoutViewer) {
            this.owner.fireViewChange();
        }
        this.isScrollHandler = false;
        this.scrollTimer = setTimeout(() => {
            if (!this.isScrollHandler && !isNullOrUndefined(this.owner) && this.owner.isSpellCheck) {
                this.isScrollToSpellCheck = true;
                this.owner.viewer.updateScrollBars();
            }
        }, 200);
    };
    /**
     * Fires when the window gets resized.
     *
     * @private
     * @returns {void}
     */
    public onWindowResize = (): void => {
        if (!isNullOrUndefined(this.owner) && this.owner.isContainerResize) {
            this.owner.isContainerResize = false;
            return;
        }
        if (this.resizeTimer) {
            clearTimeout(this.resizeTimer);
        }
        this.resizeTimer = setTimeout((): void => {
            if (!isNullOrUndefined(this.owner) && !isNullOrUndefined(this.owner.element)) {
                this.updateViewerSize();
                if (this.owner.rulerHelper && this.owner.documentEditorSettings && this.owner.documentEditorSettings.showRuler) {
                    this.owner.rulerHelper.updateRuler(this.owner, true);
                }
                if (this.owner.enableCollaborativeEditing && this.owner.collaborativeEditingHandlerModule) {
                    this.owner.collaborativeEditingHandlerModule.updateCaretPosition();
                }
                this.clearContent();
                this.owner.viewer.updateScrollBars();
                if (!isNullOrUndefined(this.selection)) {
                    this.selection.updateCaretPosition();
                }
                this.updateTouchMarkPosition();
                if (this.owner.contextMenuModule && this.owner.contextMenuModule.contextMenuInstance) {
                    this.owner.contextMenuModule.contextMenuInstance.close();
                }
                if (this.resizeTimer) {
                    clearTimeout(this.resizeTimer);
                }
            }
        }, 200);
    };
    /**
     * @private
     * @param {MouseEvent} event - Specified mouse event.
     * @returns {void}
     */
    public onContextMenu = (event: MouseEvent): void => {
        if (this.owner.contextMenuModule) {
            // Right-click does not select or paint. Drop the pointer gesture
            // before mouse-up so Format Painter stays armed and applies nothing.
            this.isMouseDown = false;
            this.isSelectionChangedOnMouseMoved = false;
            if(this.isIosDevice) {
                this.onMouseUpInternal(event);
            }
            this.owner.contextMenuModule.onContextMenuInternal(event);
            this.updateFocus();
        }
    };
    /**
     * Initialize touch ellipse.
     *
     * @returns {void}
     */
    private initTouchEllipse(): void {
        const style: string = 'height: 30px;width: 30px;position: absolute;background-color: transparent;margin: 0px;padding: 0px;z-index:5';
        const ellipse: string = ' height: 12px;width: 12px;border-radius: 50%;background-color: white;position: absolute;margin: 0px 6px 0px 6px;border-width: 2px;border-style: solid;border-color: #000000;box-sizing: unset;';
        this.touchStart = createElement('div', { className: 'e-touch-ellipse', styles: style });
        const start: HTMLElement = createElement('div', { styles: ellipse });
        this.touchEnd = createElement('div', { className: 'e-touch-ellipse', styles: style });
        this.touchStart.style.display = 'none';
        const end: HTMLElement = createElement('div', { styles: ellipse });
        this.touchStart.appendChild(start);
        this.touchEnd.appendChild(end);
        this.touchEnd.style.display = 'none';
        this.viewerContainer.appendChild(this.touchStart);
        this.viewerContainer.appendChild(this.touchEnd);
    }
    /**
     * Updates touch mark position.
     *
     * @private
     * @returns {void}
     */
    public updateTouchMarkPosition(): void {
        if (this.touchStart.style.display !== 'none' && !isNullOrUndefined(this.selection)) {
            if (!this.selection.isEmpty) {
                let y: number = this.selection.getCaretBottom(this.selection.start, false);
                let page: Page = this.selection.getPage(this.selection.start.paragraph);
                const pageTop: number = (page.boundingRectangle.y - (this.owner.viewer.pageGap * (this.docxRenderer.pages.indexOf(page) + 1)) * this.zoomFactor + (this.owner.viewer as PageLayoutViewer).pageGap * (this.docxRenderer.pages.indexOf(page) + 1));
                this.touchStart.style.left = page.boundingRectangle.x + (Math.round(this.selection.start.location.x) * this.zoomFactor - 14) + 'px';
                this.touchStart.style.top = pageTop + ((y) * this.zoomFactor) + 'px';
                if (!this.selection.isEmpty) {
                    y = this.selection.getCaretBottom(this.selection.end, false);
                    page = this.selection.getPage(this.selection.end.paragraph);
                }
                this.touchEnd.style.left = page.boundingRectangle.x + (Math.round(this.selection.end.location.x) * this.zoomFactor - 14) + 'px';
                this.touchEnd.style.top = pageTop + (y * this.zoomFactor) + 'px';
            } else {
                this.selection.updateCaretPosition();
            }
        }
    }
    /**
     * Called on mouse down.
     *
     * @private
     * @param {MouseEvent} event - Specifies mouse event.
     * @returns {void}
     */
    public onMouseDownInternal = (event: MouseEvent): void => {
        const target: HTMLElement = event.target as HTMLElement;
        this.owner.focusIn();
        if ((!isNullOrUndefined(target) && target !== this.viewerContainer) || this.owner.isTableMarkerDragging || this.isTouchInput ||
            event.offsetX > (this.visibleBounds.width - (this.visibleBounds.width - this.viewerContainer.clientWidth))
            || event.offsetY > (this.visibleBounds.height - (this.visibleBounds.height - this.viewerContainer.clientHeight))) {
            return;
        }
        this.isFootnoteWidget = false;
        if (!isNullOrUndefined(this.selection)) {
            this.updateCursor(event);
            if (this.formFillPopup) {
                this.formFillPopup.hidePopup();
            }
            if(this.contentDropDown){
                this.contentDropDown.hidePopup();
            }
            if (this.isLeftButtonPressed(event) && !this.owner.isReadOnlyMode && this.owner.enableImageResizerMode && !isNullOrUndefined(this.owner.imageResizerModule.selectedResizeElement)) {
                if (this.selection.isInShape) {
                    const textFram: TextFrame = this.owner.selectionModule.getCurrentTextFrame();
                    const shape: ShapeElementBox = textFram.containerShape as ShapeElementBox;
                    this.selection.selectShape(shape);
                }
                this.owner.imageResizerModule.isImageResizing = true;
            }
            event.preventDefault();
            if (!this.isTouchInput) {
                this.selection.hideCaret();
            }
            const cursorPoint: Point = new Point(event.offsetX, event.offsetY);
            const touchPoint: Point = this.owner.viewer.findFocusedPage(cursorPoint, true, true);
            this.mouseDownOffset.x = touchPoint.x;
            this.mouseDownOffset.y = touchPoint.y;
            this.isMouseDownInFooterRegion = this.selection.isCursorInsidePageRect(cursorPoint, this.currentPage) && this.selection.isCursorInFooterRegion(cursorPoint, this.currentPage);
            this.isSelectionChangedOnMouseMoved = false;
            if (!this.owner.isReadOnlyMode && (this.owner.editorModule.tableResize.isInCellResizerArea(touchPoint) ||
                this.owner.editorModule.tableResize.isInRowResizerArea(touchPoint))) {
                this.selection.hideCaret();
                this.isMouseDown = true;
                this.isSelectionChangedOnMouseMoved = false;
                if (this.isLeftButtonPressed(event)) {
                    this.owner.editorModule.tableResize.startingPoint.x = touchPoint.x;
                    this.owner.editorModule.tableResize.startingPoint.y = touchPoint.y;
                    this.owner.editorModule.tableResize.handleResize(touchPoint);
                }
                return;
            }
            if (event.ctrlKey) {
                this.isControlPressed = true;
            }
            if (this.owner.selectionModule.isEmpty) {
                this.useTouchSelectionMark = false;
            }
            const widget: IWidget = this.getLineWidget(touchPoint);
            if (event.button === 2 && !this.owner.selectionModule.isEmpty
                && this.selection.checkCursorIsInSelection(widget, touchPoint)) {
                event.preventDefault();
                return;
            }
            if (this.owner && this.owner.documentEditorSettings && this.owner.documentEditorSettings.allowDragAndDrop &&
                !this.owner.selectionModule.isEmpty
                && this.selection.checkCursorIsInSelection(widget, touchPoint)) {
                this.isMouseDownInSelection = true;
            }
            this.isTouchInput = false;
            this.isMouseDown = true;
            this.updateFocus();
            /* eslint-disable @typescript-eslint/indent */
            this.timer = setTimeout((): void => {
                this.tapCount++;
                if (this.tapCount > 1) {
                    this.tapCount = 1;
                }
                if (!this.isScrollHandler && !isNullOrUndefined(this.owner) && this.owner.isSpellCheck) {
                    this.isScrollToSpellCheck = true;
                    this.owner.viewer.updateScrollBars();
                }
            }, 100);
        }
    };

    /**
     * Called on mouse move.
     *
     * @private
     * @param {MouseEvent} event - Specified mouse event.
     * @returns {void}
     */
    public onMouseMoveInternal = (event: MouseEvent): void => {
        if (!isNullOrUndefined(event.target) && event.target !== this.viewerContainer || this.owner.isTableMarkerDragging) {
            return;
        }
        event.preventDefault();
        if (!isNullOrUndefined(this.selection)) {
            //For image Resizing
            if (!this.owner.isReadOnlyMode && this.owner.enableImageResizerMode
                && this.owner.imageResizerModule.isImageResizing) {
                if (!this.owner.imageResizerModule.isImageMoveToNextPage) {
                    this.owner.imageResizerModule.handleImageResizingOnMouse(event);
                }
                return;
            }
            const cursorPoint: Point = new Point(event.offsetX, event.offsetY);
            const touchPoint: Point = this.owner.viewer.findFocusedPage(cursorPoint, !this.owner.enableHeaderAndFooter);
            const widget: LineWidget = this.getLineWidget(touchPoint);
            const startWidget: LineWidget = this.getLineWidget(this.mouseDownOffset);
            if (this.isMouseDown
                && this.isLeftButtonPressed(event)
                && !this.isDragStarted
                && isNullOrUndefined(startWidget)
                && !this.isRowOrCellResizing) {
                this.isSelectionChangedOnMouseMoved = true;
                this.updateFocus();
                return;
            }
            if (this.isMouseDown) {
                if (!isNullOrUndefined(this.currentPage)) {
                    const xPosition: number = touchPoint.x;
                    const yPosition: number = touchPoint.y;
                    if (!this.owner.isReadOnlyMode && this.isRowOrCellResizing) {
                        const table: TableWidget = this.owner.editorModule.tableResize.currentResizingTable;
                        const startPosition: TextPosition = this.selection.setPositionForBlock(table, true);
                        const endPosition: TextPosition = this.selection.setPositionForBlock(table, false);
                        if (!(this.owner.docxRenderer.isDocumentProtected) || this.selection.checkSelectionIsAtEditRegion(startPosition, endPosition)) {
                            this.owner.editorModule.tableResize.handleResizing(touchPoint);
                        }
                    } else {
                        if ((!this.isDragStarted
                            && this.isMouseDownInSelection
                            && this.isLeftButtonPressed(event)
                            && !this.owner.selectionModule.isEmpty
                            && this.selection.checkCursorIsInSelection(widget, touchPoint)) || (!this.owner.isReadOnlyMode && this.owner.enableImageResizerMode && !this.isDragStarted && this.isLeftButtonPressed(event) && !this.owner.selectionModule.isEmpty && !isNullOrUndefined(widget) && this.owner.imageResizerModule.selectedImageWidget.containsKey(widget) && !this.owner.imageResizerModule.isImageResizing)) {
                            this.isDragStarted = true;
                            this.isMouseDownInSelection = false;
                            if (this.selection.isForward) {
                                this.dragStartParaInfo = this.selection.getParagraphInfo(this.selection.start);
                                this.dragEndParaInfo = this.selection.getParagraphInfo(this.selection.end);
                            }
                            else {
                                this.dragStartParaInfo = this.selection.getParagraphInfo(this.selection.end);
                                this.dragEndParaInfo = this.selection.getParagraphInfo(this.selection.start);
                            }
                            this.selection.caret.classList.remove("e-de-cursor-animation");
                        }
                        if (!(this.isTouchInput || this.isSelectionChangedOnMouseMoved || this.touchDownOnSelectionMark > 0 || this.isDragStarted)) {
                            this.updateTextPositionForSelection(touchPoint, 1);
                            if (!isNullOrUndefined(this.currentSelectedComment) && this.owner.commentReviewPane
                                && !this.owner.commentReviewPane.commentPane.isEditMode) {
                                this.currentSelectedComment = undefined;
                            }
                        }
                        if (this.isLeftButtonPressed(event) && !this.isDragStarted) {
                            event.preventDefault();
                            const touchY: number = yPosition;
                            const textPosition: TextPosition = this.owner.selectionModule.end;
                            const touchPoint: Point = new Point(xPosition, touchY);
                            if (!this.owner.enableImageResizerMode || !this.owner.imageResizerModule.isImageResizerVisible
                                || this.owner.imageResizerModule.isShapeResize) {
                                this.isSelectionActive = true;
                                this.isCompleted = false;
                                this.owner.selectionModule.moveTextPosition(touchPoint, textPosition);
                            }
                            this.isSelectionChangedOnMouseMoved = true;
                        }
                        if (this.isDragStarted && this.isLeftButtonPressed(event)) {
                            this.autoScrollOnSelection(cursorPoint);
                            if (!isNullOrUndefined(widget)) {
                                this.selection.updateTextPosition(widget, touchPoint);
                            }
                        }
                    }
                }
                this.selection.checkForCursorVisibility();
            }
            if (this.isDragStarted && this.isLeftButtonPressed(event) && this.owner.isReadOnlyMode) {
                const div = this.viewerContainer;
                div.style.cursor = 'not-allowed';
            } else if (!this.isRowOrCellResizing && !this.isSelectionChangedOnMouseMoved) {
                this.updateCursor(event);
            }
            if (this.isRowOrCellResizing) {
                this.selection.hideCaret();
            }
        }
    };
    private autoScrollOnSelection(cursorPoint: Point): void {
        //Auto scroll when mouse moved hold on the edge of the viewer container.
        if (this.scrollMoveTimer && (cursorPoint.y <= 0 || cursorPoint.y > 50 || cursorPoint.y < (this.viewerContainer.offsetHeight - 50))) {
            this.clearAutoScroll();
        } else if (cursorPoint.y < 60) {
            this.clearAutoScroll();
            //Scroll up
            this.scrollMoveTimer = setInterval(() => {
                this.viewerContainer.scrollTop -= 20;
                setTimeout(() => {
                    const touchPoint: Point = this.owner.viewer.findFocusedPage(cursorPoint, !this.owner.enableHeaderAndFooter);
                    const widget: LineWidget = this.getLineWidget(touchPoint);
                    if (!isNullOrUndefined(widget)) {
                        this.selection.updateTextPosition(widget, touchPoint);
                    }
                }, 200);
            }, 200);
        } else if (cursorPoint.y > (this.viewerContainer.offsetHeight - 70)) {
            this.clearAutoScroll();
            //Scroll down
            this.scrollMoveTimer = setInterval(() => {
                this.viewerContainer.scrollTop += 20;
                setTimeout(() => {
                    const touchPoint: Point = this.owner.viewer.findFocusedPage(cursorPoint, !this.owner.enableHeaderAndFooter);
                    const widget: LineWidget = this.getLineWidget(touchPoint);
                    if (!isNullOrUndefined(widget)) {
                        this.selection.updateTextPosition(widget, touchPoint);
                    }
                }, 200);
            }, 200);
        }
    }
    /**
     * @private
     * @param {MouseEvent} event - Specifies mouse event
     * @returns {void}
     */
    public onMouseLeaveInternal = (event: MouseEvent): void => {
        event.preventDefault();
        this.isMouseLeaved = true;
        if (this.isDragStarted) {
            this.selection.hideCaret();
            this.clearAutoScroll();
        }
    };
    /**
     * @private
     * @param {MouseEvent} event - Specifies mouse event
     * @returns {void}
     */
    public onWindowMouseMoveInternal = (event: MouseEvent): void => {
        if (this.isMouseDown && this.isMouseLeaved) {
            this.isCompleted = false;
            let viewerTop: number = this.viewerContainer.getBoundingClientRect().top;
            let viewerLeft: number = this.viewerContainer.getBoundingClientRect().left;
            let hRulerHeight: number = this.owner.documentEditorSettings.showRuler ? this.owner.hRuler.thickness : 0;
            let pageLeft: number = this.docxRenderer.pages[this.owner.selectionModule.endPage - 1].boundingRectangle.x;
            let textYPosition: number = this.owner.selectionModule.end.location.y;
            let textHeight: number = this.owner.selectionModule.end.currentWidget ? this.owner.selectionModule.end.currentWidget.height : 0;
            let cursorPoint: Point = new Point(event.x, event.y - viewerTop);
            // Clamp visible container boundaries to the viewport.
            // When the container is taller than the viewport, clientHeight exceeds window.innerHeight,
            // so the mouse can never reach viewerTop + clientHeight. We use the actual visible bounds instead.
            let visibleContainerBottom: number = Math.min(viewerTop + this.viewerContainer.clientHeight, window.innerHeight);
            let visibleContainerTop: number = Math.max(viewerTop, 0);
            // Convert the selection-end content Y position to a viewport Y coordinate.
            let selectionEndViewportY: number = viewerTop + hRulerHeight + textYPosition - this.viewerContainer.scrollTop;
            // Store the latest cursor so the rAF loop (autoScrollLoop) can use it
            // without being cancelled on every mousemove.
            this.autoScrollCursorPoint = cursorPoint;
            if (event.y > visibleContainerBottom) {
                // Mouse is below the visible container area — auto-scroll down via rAF.
                this.autoScrollDirection = 1;
                if (!this.scrollMoveTimer) {
                    this.scrollMoveTimer = requestAnimationFrame(this.autoScrollLoop);
                }
            }
            else if (event.y < visibleContainerTop && this.viewerContainer.scrollTop > 0) {
                // Mouse is above the visible container area — auto-scroll up via rAF.
                this.autoScrollDirection = -1;
                if (!this.scrollMoveTimer) {
                    this.scrollMoveTimer = requestAnimationFrame(this.autoScrollLoop);
                }
            }
            else {
                // Mouse is inside the visible area — stop any active auto-scroll.
                this.autoScrollDirection = 0;
            }
            if (event.y > selectionEndViewportY + textHeight && !this.isRowOrCellResizing) {
                // Mouse is inside container but below the current selection end — extend selection forward.
                this.scrollForwardOnSelection(cursorPoint);
            }
            else if (event.y < selectionEndViewportY && !this.isRowOrCellResizing) {
                // Mouse is inside container but above the current selection end — extend selection backward.
                this.scrollBackwardOnSelection(cursorPoint);
            }
            if (this.isMouseEntered) {
                this.isMouseEntered = false;
            }
        }
    }

    private scrollForwardOnSelection(cursorPoint: Point): void {
        if (this.viewerContainer) {
            const touchPoint: Point = this.owner.viewer.findFocusedPage(cursorPoint, !this.owner.enableHeaderAndFooter);
            const textPosition: TextPosition = this.owner.selectionModule.end;
            const startWidget : LineWidget = this.getLineWidget(this.mouseDownOffset);
            if ((!this.owner.enableImageResizerMode || !this.owner.imageResizerModule.isImageResizerVisible
                || this.owner.imageResizerModule.isShapeResize) && !isNullOrUndefined(startWidget)) {
                this.skipScrollToPosition = true;
                this.owner.selectionModule.moveTextPosition(touchPoint, textPosition, true);
            }
        }
    }

    private scrollBackwardOnSelection(cursorPoint: Point): void {
        const touchPoint: Point = this.owner.viewer.findFocusedPage(cursorPoint, !this.owner.enableHeaderAndFooter);
        const textPosition: TextPosition = this.owner.selectionModule.end;
        const startWidget : LineWidget = this.getLineWidget(this.mouseDownOffset);
        if ((!this.owner.enableImageResizerMode || !this.owner.imageResizerModule.isImageResizerVisible
            || this.owner.imageResizerModule.isShapeResize) && !isNullOrUndefined(startWidget)) {
            this.skipScrollToPosition = true;
            this.owner.selectionModule.moveTextPosition(touchPoint, textPosition, true);
        }
    }
    /**
     * @private
     * @returns {void}
     */
    public onMouseEnterInternal = (event?: MouseEvent): void => {
        if (!this.isMouseEntered) {
            this.owner.viewer.updateScrollBars();
        }
        this.isMouseEntered = true;
        this.isMouseLeaved = false;
        this.clearAutoScroll();
    
        if(!this.isLeftButtonPressed(event) && this.isDragStarted) {
            if (!this.selection.caret.classList.contains("e-de-cursor-animation")) {
                this.selection.caret.classList.add("e-de-cursor-animation")
            }
            this.isDragStarted = false;
        }
        if (!this.isLeftButtonPressed(event) && this.isMouseDown) {
            this.onMouseUpInternal(event);
        }
    };

    private navigateToEndNote(inline: FootnoteElementBox, startPosition: TextPosition, endPosition: TextPosition): void {
        let pageIndex: number = this.docxRenderer.pages.length - 1;
        let endnotes: FootNoteWidget;
        // Loop through pages starting from the last page and move backwards
        while (pageIndex >= 0) {
            endnotes = this.docxRenderer.pages[pageIndex].endnoteWidget;
            // Break the loop if endnotes is null or undefined
            if (isNullOrUndefined(endnotes)) {
                break;
            }
            for (let i: number = 0; i < endnotes.bodyWidgets.length; i++) {
                // check if the endNote reference isn't continued from the previous page
                if (isNullOrUndefined(endnotes.bodyWidgets[i].previousSplitWidget)) {
                    const endnoteText: FootnoteElementBox = (endnotes.bodyWidgets[i]).footNoteReference;
                    if (inline.text === endnoteText.text) {
                        startPosition.setPositionParagraph((endnotes.bodyWidgets[i].childWidgets[0] as BlockWidget).childWidgets[0] as LineWidget, 0);
                        endPosition.setPositionParagraph((endnotes.bodyWidgets[i].childWidgets[0] as BlockWidget).childWidgets[0] as LineWidget, 0);
                        this.selection.selectRange(startPosition, endPosition);
                        break;
                    }
                }
            }
            pageIndex--;
        }
    }

    /**
     * Fired on double tap.
     *
     * @private
     * @param {MouseEvent} event - Specifies mouse event.
     * @returns {void}
     */
    public onDoubleTap = (event: MouseEvent): void => {
        this.owner.focusIn();
        if (!isNullOrUndefined(event.target) && event.target !== this.viewerContainer) {
            return;
        }
        if (!isNullOrUndefined(this.selection)) {
            this.isTouchInput = false;
            const cursorPoint: Point = new Point(event.offsetX, event.offsetY);
            const touchPoint: Point = this.owner.viewer.findFocusedPage(cursorPoint, true);
            if (this.selection.checkAndEnableHeaderFooter(cursorPoint, this.owner.viewer.findFocusedPage(cursorPoint, true))) {
                return;
            }
            const widget: LineWidget = this.getLineWidget(touchPoint);
            if (isNullOrUndefined(widget)) {
                return;
            }
            let formField: FieldElementBox = this.selection.getHyperLinkFieldInCurrentSelection(widget, touchPoint, true);
            if (isNullOrUndefined(formField)) {
                formField = this.selection.getCurrentFormField();
            }
            if (!this.docxRenderer.isDocumentProtected && this.owner.enableFormField && !this.owner.isReadOnlyMode) {
                const formatType: FormFieldType = this.selection.getFormFieldType(formField);
                if (formatType) {
                    if (formatType.toString() !== '') {
                        this.selection.selectField(formField);
                    }
                    switch (formatType) {
                        case 'Text':
                            this.owner.textFormFieldDialogModule.show();
                            break;
                        case 'CheckBox':
                            this.owner.checkBoxFormFieldDialogModule.show();
                            break;
                        case 'DropDown':
                            this.owner.dropDownFormFieldDialogModule.show();
                            break;
                    }
                }
            } else if (this.docxRenderer.isDocumentProtected && formField && formField.formFieldData instanceof TextFormField
                && formField.formFieldData.type === 'Text') {
                this.selection.selectField();
            }
            const startPosition: TextPosition = this.selection.start.clone();
            const endPosition: TextPosition = this.selection.end.clone();
            const inlineObj: ElementInfo = startPosition.currentWidget.getInline(startPosition.offset, 0);
            const inline: ElementBox = inlineObj.element;
            if (this.owner.layoutType === 'Pages') {
                if (inline instanceof FootnoteElementBox) {
                    if (inline.footnoteType === 'Footnote') {
                        const footnotes: FootNoteWidget = this.currentPage.footnoteWidget;
                        let i: number;
                        for (i = 0; i <= footnotes.bodyWidgets.length; i++) {
                            const footnoteText: FootnoteElementBox = (footnotes.bodyWidgets[i]).footNoteReference;
                            if (inline.text === footnoteText.text) {
                                break;
                            }
                        }
                        startPosition.setPositionParagraph((footnotes.bodyWidgets[i].childWidgets[0] as BlockWidget).childWidgets[0] as LineWidget, 0);
                        endPosition.setPositionParagraph((footnotes.bodyWidgets[i].childWidgets[0] as BlockWidget).childWidgets[0] as LineWidget, 0);
                        this.selection.selectRange(startPosition, endPosition);
                    } else {
                        this.navigateToEndNote(inline, startPosition, endPosition);
                    }
                } else {
                    if (inline instanceof TextElementBox && (this.selection.isinEndnote || this.selection.isinFootnote)) {
                        this.selection.footnoteReferenceElement(startPosition, endPosition, inline);
                    }
                }
            }
            if (this.selection.isEmpty && !isNullOrUndefined(this.currentPage) && !isNullOrUndefined(this.owner.selectionModule.start)) {
                this.isDoubleTap = true;
                this.owner.selectionModule.selectCurrentWord();
                this.selection.checkForCursorVisibility();
                this.tapCount = 2;
            }
        }
    };
    /**
     * Called on mouse up.
     *
     * @private
     * @param {MouseEvent} event - Specifies mouse event.
     * @return {void}
     */
    /* eslint-disable  */
    public onMouseUpInternal = (event: MouseEvent): void => {
        if (!isNullOrUndefined(event.target) && event.target !== this.viewerContainer || this.owner.isTableMarkerDragging) {
            this.isMouseDown = false;
            return;
        }
        event.preventDefault();
        this.isListTextSelected = false;
        let cursorPoint: Point = new Point(event.offsetX, event.offsetY);
        let touchPoint: Point = this.owner.viewer.findFocusedPage(cursorPoint, true);
        if (!isNullOrUndefined(this.selection)) {
            const startWidget = this.getLineWidget(this.mouseDownOffset);
            if (this.isMouseDown
                && this.isLeftButtonPressed(event)
                && isNullOrUndefined(startWidget)
                && !this.isRowOrCellResizing) {
                this.isSelectionChangedOnMouseMoved = true;
                this.isMouseDown = false;
                return;
            }
            let tapCount: number = 1;
            if (!Browser.isIE) {
                if (event.detail > 2) {
                    tapCount = event.detail;
                }
            } else {
                tapCount = this.tapCount;
            }
            if (this.isRowOrCellResizing) {
                this.owner.editorModule.tableResize.updateResizingHistory(touchPoint);
                this.owner.documentHelper.resizerBoundaryWidth = 0;
            }
            if(!isNullOrUndefined(this.owner.editor) && this.selection.checkContentControlLocked()){
                this.owner.editorModule.insertContentControlPlaceholder();
            }
            if (this.isMouseDown && !this.isSelectionChangedOnMouseMoved
                && !isNullOrUndefined(this.currentPage) && !isNullOrUndefined(this.owner.selectionModule.start)
                && (!this.owner.enableImageResizerMode || !this.owner.imageResizerModule.isImageResizing)) {
                if (this.touchDownOnSelectionMark === 0 && !this.isRowOrCellResizing) {
                    let isShiftKeyPressed: boolean = event.shiftKey;
                    if(isShiftKeyPressed)
                    {
                        const textPosition: TextPosition = this.owner.selectionModule.end;
                        this.owner.selectionModule.moveTextPosition(touchPoint,textPosition); 
                    }
                    else
                    {
                        this.updateTextPositionForSelection(touchPoint, tapCount);
                        // to check whether the image is selected
                        if (this.owner.selectionModule.isImageSelected) {
                            let contentControlImage: ElementBox = this.owner.getImageContentControl();
                            // to check whether selected image has content control and type as picture , then the dialog opens
                            if (contentControlImage instanceof ContentControl) {
                                if (contentControlImage.contentControlProperties.type == 'Picture') {
                                    let picturePositionY = this.owner.picturePositionY;
                                    this.owner.renderPictureContentControlElement(this.owner, true, false, picturePositionY);
                                }
                            }
                        } else if (this.owner.selection.currentContentControl instanceof ContentControl && this.owner.selection.currentContentControl.contentControlProperties.type == 'Picture') {
                            this.owner.renderPictureContentControlElement(this.owner, true, false, this.owner.picturePositionY);
                        } else {
                            this.owner.renderPictureContentControlElement(this.owner, false, false);
                        }
                    }
                    if (Browser.isIE && tapCount === 2) {
                        this.selection.checkAndEnableHeaderFooter(cursorPoint, touchPoint);
                    }
                }
                this.selection.checkForCursorVisibility();
                if (!isNullOrUndefined(this.currentSelectedComment) && this.owner.commentReviewPane
                    && !this.owner.commentReviewPane.commentPane.isEditMode) {
                    this.currentSelectedComment = undefined;
                }
            }
            let isCtrlkeyPressed: boolean = this.isIosDevice ? event.metaKey : event.ctrlKey;
            if(!isNullOrUndefined(this.owner.editorModule) && !isNullOrUndefined(this.owner.selectionModule)){
                let contentControl: ContentControl = this.owner.selection.currentContentControl;
                let iscontentControl: boolean = this.owner.selectionModule.checkContentControlLocked();
                if ((!isNullOrUndefined(contentControl) && !contentControl.contentControlProperties.lockContents && iscontentControl && event.button === 0) || (!isNullOrUndefined(contentControl) && !contentControl.contentControlProperties.lockContents && this.docxRenderer.protectionType == 'FormFieldsOnly' && event.button === 0)) {
                    if (!this.owner.isReadOnly) {
                        if (this.docxRenderer.isDocumentProtected) {
                            if ((this.selection.checkSelectionIsAtEditRegion() || this.isFormFillProtectedMode) && contentControl.contentControlProperties.type === 'CheckBox') {
                                this.owner.editor.toggleContentControlCheckBox(contentControl, !contentControl.contentControlProperties.isChecked);
                                if (contentControl.contentControlProperties.isTemporary) {
                                    this.owner.editor.removeContentControl();
                                }
                            }
                        }
                        else {
                            if (contentControl.contentControlProperties.type === 'CheckBox') {
                                this.owner.editor.toggleContentControlCheckBox(contentControl, !contentControl.contentControlProperties.isChecked);
                                if (contentControl.contentControlProperties.isTemporary) {
                                    this.owner.editor.removeContentControl();
                                }
                            }
                        }
                    }
                }
                if (contentControl) {
                    this.selection.selectPlaceHolderText(contentControl);
                }
            }
            if (!isNullOrUndefined(this.currentPage) && !isNullOrUndefined(this.owner.selectionModule.start)
                && (this.owner.selectionModule.isEmpty || this.owner.selectionModule.isImageSelected) &&
                (((isCtrlkeyPressed && this.owner.useCtrlClickToFollowHyperlink ||
                    !this.owner.useCtrlClickToFollowHyperlink) && this.isLeftButtonPressed(event) === true))) {
                this.selection.navigateHyperLinkOnEvent(touchPoint, false);
            }
            if (this.isMouseDown && this.isLeftButtonPressed(event) && this.docxRenderer.isDocumentProtected
                && this.docxRenderer.protectionType === 'FormFieldsOnly' && this.selection) {
                let widget: LineWidget = this.getLineWidget(touchPoint);
                if (isNullOrUndefined(widget)) {
                    this.isMouseDown = false;
                    return;
                }
                let formField: FieldElementBox = this.selection.getHyperLinkFieldInCurrentSelection(widget, touchPoint, true);
                if (isNullOrUndefined(formField)) {
                    formField = this.selection.getCurrentFormField(true);
                }
                if (formField && formField.formFieldData && formField.formFieldData.enabled && !this.selection.isInlineFormFillMode(formField)) {
                    let data: FormFieldFillEventArgs = { 'fieldName': formField.formFieldData.name };
                    if (formField.formFieldData instanceof TextFormField) {
                        data.value = formField.resultText;
                    } else if (formField.formFieldData instanceof CheckBoxFormField) {
                        data.value = formField.formFieldData.checked;
                    } else {
                        data.value = (formField.formFieldData as DropDownFormField).selectedIndex;
                    }
                    data.isCanceled = false;
                    if(this.owner.documentEditorSettings.formFieldSettings.formFillingMode === 'Popup' && this.selection.previousSelectedFormField !== this.selection.getCurrentFormField()){
                        this.owner.trigger(beforeFormFieldFillEvent, data);
                    } else {
                        this.owner.trigger(beforeFormFieldFillEvent, data);
                    }
                    if (!data.isCanceled) {
                        if (this.owner.documentEditorSettings.formFieldSettings.formFillingMode === 'Popup' && !(formField.formFieldData instanceof CheckBoxFormField)
                            || (formField.formFieldData instanceof TextFormField && !(formField.formFieldData.type === 'Text'))
                            || formField.formFieldData instanceof DropDownFormField) {
                            const currentFormField: FieldElementBox = this.selection.getCurrentFormField(true);
                            if (this.selection.isEmpty || !isNullOrUndefined(currentFormField)) {
                                this.formFillPopup.showPopUp(formField);
                            }
                        } else {
                            if (this.selection.isEmpty) {
                                this.owner.editorModule.toggleCheckBoxFormField(formField);
                                data.value = (formField.formFieldData as CheckBoxFormField).checked;
                                data.isCanceled = false;
                                this.owner.trigger(afterFormFieldFillEvent, data);
                            }
                        }
                    }      
                }
                if (!formField && this.isFormFillProtectedMode) {
                    let contentControl: ContentControl = this.owner.selection.currentContentControl;
                    let canEditContentControl = false;
                    if ((!isNullOrUndefined(contentControl) && contentControl instanceof ContentControl && !contentControl.contentControlProperties.lockContentControl)) {
                        canEditContentControl = true;
                    }
                    if (!canEditContentControl) {
                        this.selection.navigateToNextFormField();
                    }
                }
            } else if (this.isMouseDown) {
                if (this.formFields.length > 0) {
                    let formField: FieldElementBox = this.selection.getCurrentFormField(true);
                    if (formField && formField.formFieldData instanceof TextFormField) {
                        this.selection.selectField();
                    } else if (this.isLeftButtonPressed(event) && formField && formField.formFieldData instanceof DropDownFormField) {
                        let offset: number = formField.line.getOffset(formField, 0);
                        let point: Point = this.selection.getPhysicalPositionInternal(formField.line, offset, false);
                        this.selection.selectInternal(formField.line, formField, 0, point);
                    }
                }
                if(this.docxRenderer.contentControlCollection.length > 0) {
                    this.selection.triggerContentControlFillEvent();
                }
                if(this.isSelectionChangedOnMouseMoved){
                    this.isSelectionActive = false;
                    this.selection.fireSelectionChanged(true);
                }
            }
            if (!this.owner.isReadOnlyMode && this.isSelectionInListText(touchPoint)) {
                this.selection.selectListText();
            }
            if (!this.owner.isReadOnlyMode && this.owner.enableImageResizerMode && this.owner.imageResizerModule.isImageResizing) {
                this.owner.imageResizerModule.mouseUpInternal();
                this.scrollToPosition(this.owner.selectionModule.start, this.owner.selectionModule.end);
                this.owner.imageResizerModule.isImageResizing = false;
            }
            if (this.owner.enableImageResizerMode && this.owner.imageResizerModule.isImageResizerVisible && !isNullOrUndefined(this.selection.caret)) {
                this.selection.caret.style.display = 'none';
            }
            if (this.isDragStarted) {
                if (this.selection.selectedWidgets.length === 0 && !isNullOrUndefined(this.dragStartParaInfo) && !isNullOrUndefined(this.dragEndParaInfo) && this.dragEndParaInfo.paragraph.equals(this.dragStartParaInfo.paragraph)) {
                    let currentInline: ElementInfo = this.dragStartParaInfo.paragraph.getInline(this.dragEndParaInfo.offset, 0);
                    if (!isNullOrUndefined(currentInline.element) && currentInline.element instanceof ImageElementBox && currentInline.element.textWrappingStyle !== "Inline") {
                        this.isDragStarted = false;
                    }
                }
                else if (this.selection.selectedWidgets.length > 0) {
                    for (let i = 0; i < this.selection.selectedWidgets.values.length; i++) {
                        let selectedWidgetInfo: SelectionWidgetInfo = this.selection.selectedWidgets.values[i] as SelectionWidgetInfo;
                        if (!isNullOrUndefined(selectedWidgetInfo.floatingItems) && selectedWidgetInfo.floatingItems.length > 0) {
                            for (let j = 0; j < selectedWidgetInfo.floatingItems.length; j++) {
                                if (selectedWidgetInfo.floatingItems[j] instanceof ImageElementBox && selectedWidgetInfo.floatingItems[j].textWrappingStyle !== "Inline") {
                                    this.isDragStarted = false;
                                    break;
                                }
                            }
                        }
                        if (!this.isDragStarted) {
                            break;
                        }
                    }
                }
                if (!this.isDragStarted) {
                    this.dragStartParaInfo = undefined;
                    this.dragEndParaInfo = undefined;
                    this.selection.caret.classList.add("e-de-cursor-animation");
                }
            }
            if (this.isDragStarted) {
                this.isDragging = true;
                this.moveSelectedContent();
                this.isDragging = false;
            }
            if(this.isMouseDown) {
                this.updateFocus();
            }
            // A click that started in the editor sets this flag. A click on an
            // external control bubbles here too, but never set it. That click
            // must not paint or consume the painter.
            const startedInEditor: boolean = this.isMouseDown;
            this.isMouseDownInSelection = false;
            this.isMouseDown = false;
            this.isFootnoteWidget = false;
            this.isSelectionChangedOnMouseMoved = false;
            // Left click and selection drag only. Right-click opens the context
            // menu, and a content drag moves text; neither paints or cancels.
            if (startedInEditor && this.isLeftButtonPressed(event) && !this.isDragStarted && !isNullOrUndefined(this.selection)
                && !isNullOrUndefined(this.selection.formatPainterModule)
                && this.selection.formatPainterModule.isActive) {
                this.selection.formatPainterModule.onPointerSelectionEnd();
            }
            this.isTouchInput = false;
            this.useTouchSelectionMark = true;
            this.isControlPressed = false;
            if (this.isListTextSelected) {
                this.selection.hideCaret();
            }
            if (this.owner.enableImageResizerMode) {
                let imageResizer: ImageResizer = this.owner.imageResizerModule;
                imageResizer.isImageResizing = false;
                imageResizer.isImageMoveToNextPage = false;
                imageResizer.leftValue = undefined;
                imageResizer.topValue = undefined;
            }
            this.isMouseDownInFooterRegion = false;
        }
        if (this.selection) {
            this.selection.isCellPrevSelected = false;
        }
        if (this.owner.docxRenderer.contentControlCollection.length > 0) {
            //Need to work on these
            this.clearContent();
            this.owner.documentHelper.viewer.updateScrollBars();
        }
    }
    private moveSelectedContent(): void {
        this.isDragStarted = false;
        let isDroppedInSameCell: boolean = false;
        let info = this.owner.editor.getSelectionInfo(true);
        let start: TextPosition = this.selection.getTextPosBasedOnLogicalIndex(info.start);
        let end: TextPosition = this.selection.getTextPosBasedOnLogicalIndex(info.end);
        if (!this.selection.isForward) {
            start = this.selection.getTextPosBasedOnLogicalIndex(info.end);
            end = this.selection.getTextPosBasedOnLogicalIndex(info.start);
        }
        let dropSelectionStartParaInfo: ParagraphInfo = this.selection.getParagraphInfo(start);
        let dropSelectionEndParaInfo: ParagraphInfo = this.selection.getParagraphInfo(end);
        let dropSelectionStartParaIndex: string = this.selection.getHierarchicalIndex(dropSelectionStartParaInfo.paragraph, dropSelectionStartParaInfo.offset.toString());
        let dropSelectionEndParaIndex: string = this.selection.getHierarchicalIndex(dropSelectionEndParaInfo.paragraph, dropSelectionEndParaInfo.offset.toString());
        let dropSelectionStartPos: TextPosition = this.selection.getTextPosBasedOnLogicalIndex(dropSelectionStartParaIndex);
        let dropSelectionEndPos: TextPosition = this.selection.getTextPosBasedOnLogicalIndex(dropSelectionEndParaIndex);
        let dragOnSelectionStartParaIndex: string = this.selection.getHierarchicalIndex(this.dragStartParaInfo.paragraph, this.dragStartParaInfo.offset.toString());
        let dragOnSelectionEndParaIndex: string = this.selection.getHierarchicalIndex(this.dragEndParaInfo.paragraph, this.dragEndParaInfo.offset.toString());
        let dragOnSelectionStartPos: TextPosition = this.selection.getTextPosBasedOnLogicalIndex(dragOnSelectionStartParaIndex);
        let dragOnSelectionEndPos: TextPosition = this.selection.getTextPosBasedOnLogicalIndex(dragOnSelectionEndParaIndex);
        let isDraggedInSamePara: Boolean = false;
        if (dropSelectionStartParaInfo.paragraph === dragOnSelectionStartPos.paragraph) {
            isDraggedInSamePara = true;
        }
        if (this.owner.selection.start.paragraph.isInsideTable) {
            let droppedCell: TableCellWidget = dropSelectionStartPos.paragraph.associatedCell;
            if (this.selection.selectedWidgets.containsKey(droppedCell)) {
                isDroppedInSameCell = true;
            }
        }
        if ((!this.owner.selection.start.paragraph.isInsideTable &&
            (dropSelectionStartPos.isExistBefore(dragOnSelectionStartPos) ||
                dropSelectionEndPos.isExistAfter(dragOnSelectionEndPos))) ||
            (this.owner.selection.start.paragraph.isInsideTable && !isDroppedInSameCell)) {
            this.owner.editorModule.initComplexHistory('DragAndDropContent');
            this.selection.start = dragOnSelectionStartPos;
            this.selection.end = dragOnSelectionEndPos;
            let isEnableLocalPasteTrue: boolean = this.owner.enableLocalPaste;
            if (!isEnableLocalPasteTrue) {
                this.owner.enableLocalPaste = true;
            }
            let dropExtraOffset: number = this.dragEndParaInfo.paragraph.getLength();
            let hasNewLineChar: boolean = false;
            if (dropExtraOffset < this.dragEndParaInfo.offset
                || !this.dragStartParaInfo.paragraph.equals(this.dragEndParaInfo.paragraph)) {
                hasNewLineChar = true;
            }
            const hasEditRegions: boolean = this.docxRenderer.isDocumentProtected && this.editRanges && this.editRanges.keys.length > 0;
            let sourceEditable: boolean = true;
            let targetEditable: boolean = true;
            let shouldCut: boolean = true;
            if (hasEditRegions) {
                sourceEditable = this.selection.checkSelectionIsAtEditRegion(dragOnSelectionStartPos, dragOnSelectionEndPos);
                targetEditable = this.selection.checkSelectionIsAtEditRegion(dropSelectionStartPos, dropSelectionEndPos);
                shouldCut = sourceEditable && targetEditable;
            }
            if (shouldCut) {
                this.owner.editorModule.cut();
            } else if (targetEditable) {
                this.owner.selection.copy();
            }
            if (shouldCut) {
                if (this.dragEndParaInfo.paragraph.equals(dropSelectionStartParaInfo.paragraph)
                    && this.dragEndParaInfo.offset < dropSelectionStartParaInfo.offset
                    && !this.owner.enableTrackChanges) {
                    dropExtraOffset -= this.dragEndParaInfo.paragraph.getLength();
                    dropSelectionStartParaInfo.offset -= dropExtraOffset;
                    dropSelectionEndParaInfo.offset -= dropExtraOffset;
                    dropSelectionStartParaIndex = this.selection.getHierarchicalIndex(dropSelectionStartParaInfo.paragraph, dropSelectionStartParaInfo.offset.toString());
                    dropSelectionEndParaIndex = this.selection.getHierarchicalIndex(dropSelectionEndParaInfo.paragraph, dropSelectionEndParaInfo.offset.toString());
                }
                if (!hasNewLineChar || !this.dragEndParaInfo.paragraph.equals(dropSelectionEndParaInfo.paragraph) && !isDraggedInSamePara) {
                    dropSelectionStartParaIndex = this.selection.getHierarchicalIndex(dropSelectionStartParaInfo.paragraph, dropSelectionStartParaInfo.offset.toString());
                    dropSelectionEndParaIndex = this.selection.getHierarchicalIndex(dropSelectionEndParaInfo.paragraph, dropSelectionEndParaInfo.offset.toString());
                }
            }
            dropSelectionStartPos = this.selection.getTextPosBasedOnLogicalIndex(dropSelectionStartParaIndex);
            dropSelectionEndPos = this.selection.getTextPosBasedOnLogicalIndex(dropSelectionEndParaIndex);
            this.selection.start = dropSelectionStartPos;
            this.selection.end = dropSelectionEndPos;
            if (targetEditable) {
                this.owner.editorModule.copiedTextContent = '';
                this.owner.editorModule.paste();
            }
            if (!isEnableLocalPasteTrue) {
                this.owner.enableLocalPaste = false;
            }
            this.owner.editorHistoryModule.updateComplexHistory();
        } else {
            this.owner.selectionModule.selectPosition(dragOnSelectionStartPos, dragOnSelectionEndPos);
        }
        this.dragStartParaInfo = undefined;
        this.dragEndParaInfo = undefined;
        this.selection.caret.classList.add("e-de-cursor-animation");
    }
    private isSelectionInListText(cursorPoint: Point): boolean {
        let widget: LineWidget = this.getLineWidget(cursorPoint);
        if (!isNullOrUndefined(widget) && widget.children[0] instanceof ListTextElementBox) {
            let left: number = this.getLeftValue(widget);
            let width: number = widget.children[0].width;
            const alignmentShift: number = (widget.children[0] as ListTextElementBox).alignmentShift;
            if (alignmentShift > 0) {
                left -= alignmentShift;
                width += alignmentShift;
            }
            let height: number = widget.children[0].height;
            let paragraph: ParagraphWidget = widget.paragraph;
            // if beforespacing value is applied for the paragraph, we need to add the value with line height to select the list text properly
            height += !isNullOrUndefined(paragraph.paragraphFormat) && !paragraph.paragraphFormat.contextualSpacing ? paragraph.paragraphFormat.beforeSpacing : 0;
            if (this.isInsideRect(left, widget.paragraph.y, width, height, cursorPoint)) {
                this.selectionLineWidget = widget;
                return true;
            }
        }
        return false;
    }
    public isInShapeBorder(floatElement: ShapeBase, cursorPoint: Point): boolean {
        if (!isNullOrUndefined(floatElement)) {
            let width: number = floatElement.width;
            let height: number = floatElement.height;
            if (this.isInsideRect(floatElement.x - floatElement.margin.left, floatElement.y - floatElement.margin.top, width, height, cursorPoint)) {
                // this.selectionLineWidget = this.getLineWidget(cursorPoint);
                if (floatElement instanceof ImageElementBox) {
                    return true;
                } else if (floatElement instanceof ShapeElementBox) {
                    let lineWidth: number = floatElement.lineFormat.weight;
                    if (!(this.isInsideRect(floatElement.x + lineWidth, floatElement.y + lineWidth + floatElement.textFrame.marginTop,
                        width - (lineWidth * 2), height - ((lineWidth * 2) + floatElement.textFrame.marginTop + floatElement.textFrame.marginBottom), cursorPoint))) {
                        return true;
                    }
                } else if (floatElement instanceof GroupShapeElementBox) {
                    let widget: LineWidget = this.getWidgetFromGroup(floatElement, cursorPoint);
                    if (isNullOrUndefined(widget)) {
                        return true;
                    }
                }
            }
        }
        return false;
    }
    public getWidgetFromGroup(floatElement: GroupShapeElementBox, cursorPoint: Point): LineWidget {
        let widget: LineWidget;
        for (var j = 0; j < floatElement.childWidgets.length; j++) {
            var childShapeElement = floatElement.childWidgets[j];
            if (cursorPoint.x < childShapeElement.x + childShapeElement.margin.left + childShapeElement.width &&
                cursorPoint.x > childShapeElement.x && cursorPoint.y < childShapeElement.y + childShapeElement.margin.top +
                childShapeElement.height && cursorPoint.y > childShapeElement.y) {
                if (childShapeElement instanceof ShapeElementBox) {
                    widget = this.selection.getLineWidgetBodyWidget((childShapeElement as ShapeElementBox).textFrame, cursorPoint);
                } else if (childShapeElement instanceof GroupShapeElementBox) {
                    widget = this.getWidgetFromGroup(childShapeElement, cursorPoint);
                }
                if (!isNullOrUndefined(widget)) {
                    return widget;
                }
                break;
            }
        }
        return undefined;
    }
    /**
     * Check whether touch point is inside the rectangle or not.
     * 
     * @private
     * @param {number} x - Specifies left position.
     * @param {number} y - Specifies top position.
     * @param {number} width - Specifies width.
     * @param {number} height - Specifies height
     * @param {Point} touchPoint - Specifies the point to check.
     * @returns {boolean} - Return true if points intersect.
     */
    public isInsideRect(x: number, y: number, width: number, height: number, touchPoint: Point): boolean {
        if ((touchPoint.x > (x - this.resizerBoundaryWidth) && touchPoint.x <= x + width)
            && (touchPoint.y > y && touchPoint.y <= y + height)) {
            return true;
        }
        return false;
    }
    public getLeftValue(widget: LineWidget): number {
        let left: number = widget.paragraph.x;
        let paragraphFormat: WParagraphFormat = (widget.paragraph as ParagraphWidget).paragraphFormat;
        if (this.selection.isParagraphFirstLine(widget)) {
            if (paragraphFormat.textAlignment === 'Right') {
                left -= HelperMethods.convertPointToPixel(paragraphFormat.firstLineIndent);
                left -= HelperMethods.convertPointToPixel(paragraphFormat.leftIndent);
            } else {
                left += HelperMethods.convertPointToPixel(paragraphFormat.firstLineIndent);
            }
        }
        let element: ElementBox = widget.children[0];
        if (element instanceof ListTextElementBox) {
            left += element.margin.left;
        }
        return left;
    }
    /**
     * Checks whether left mouse button is pressed or not.
     * 
     * @param {MouseEvent} event - Specifies mouse event.
     * @returns {boolean} - Returns true if left mouse button is clicked.
     */
    private isLeftButtonPressed(event: MouseEvent): boolean {
        this.isTouchInput = false;
        let button: number = event.type === 'mouseup' ? event.which || event.button : event.buttons || event.button;
        return button === 1;
    }
    /**
     * Fired on touch start.
     * 
     * @private
     * @param {TouchEvent} event - Specifies touch event.
     * @returns {void}
     */
    public onTouchStartInternal = (event: Event): void => {
        if (this.selection) {
            this.isTouchMoved = false;
            this.isCompositionStart = false;
            this.isCompositionEnd = false;
            this.isCompositionUpdated = false;
            this.isCompositionCanceled = true;
            this.isTouchInput = true;
            if (this.isTimerStarted) {
                if (this.tapCount === 1) {
                    this.tapCount = 2;
                } else {
                    this.tapCount = 3;
                    this.isTimerStarted = false;
                }
            } else {
                this.isTimerStarted = true;
                this.tapCount = 1;
            }
            if ((event as TouchEvent).touches.length === 1) {
                this.zoomX = (event as TouchEvent).touches[0].clientX;
                this.zoomY = (event as TouchEvent).touches[0].clientY;
                if (this.owner.selectionModule.isEmpty) {
                    this.useTouchSelectionMark = false;
                }
                this.isMouseDown = true;
                this.isSelectionChangedOnMouseMoved = false;
                let point: Point;
                if (this.isMouseDown) {
                    point = this.getTouchOffsetValue(event as TouchEvent);
                }
                point = this.owner.viewer.findFocusedPage(point, true, true);
                if (this.owner.enableImageResizerMode) {
                    let resizeObj: ImagePointInfo = this.owner.imageResizerModule.getImagePointOnTouch(point);
                    this.owner.imageResizerModule.selectedResizeElement = resizeObj.selectedElement;
                }
                if (this.owner.enableImageResizerMode && !isNullOrUndefined(this.owner.imageResizerModule.selectedResizeElement)) {
                    this.owner.imageResizerModule.isImageResizing = true;
                }
                if (Browser.isDevice) {
                    this.editableDiv.contentEditable = this.owner.isReadOnlyMode ? 'false' : 'true';
                }
                let x: number = this.owner.selectionModule.end.location.x;
                let y: number = this.selection.getCaretBottom(this.owner.selectionModule.end, this.owner.selectionModule.isEmpty) + 9;
                //TouchDownOnSelectionMark will be 2 when touch end is pressed
                this.touchDownOnSelectionMark = ((point.y <= y && point.y >= y - 20 || point.y >= y && point.y <= y + 20)
                    && (point.x <= x && point.x >= x - 20 || point.x >= x && point.x <= x + 20)) ? 1 : 0;
                if (!this.owner.selectionModule.isEmpty && this.touchDownOnSelectionMark === 0) {
                    x = this.owner.selectionModule.start.location.x;
                    y = this.selection.getCaretBottom(this.owner.selectionModule.start, false) + 9;
                    //TouchDownOnSelectionMark will be 1 when touch start is pressed
                    this.touchDownOnSelectionMark = ((point.y <= y && point.y >= y - 20 || point.y >= y && point.y <= y + 20)
                        && (point.x <= x && point.x >= x - 20 || point.x >= x && point.x <= x + 20)) ? 2 : 0;
                }
            }
            if (!isNullOrUndefined(this.owner.contextMenuModule) && this.owner.contextMenuModule.contextMenuInstance) {
                this.owner.contextMenuModule.contextMenuInstance.close();
            }
            if (this.touchDownOnSelectionMark || (event as TouchEvent).touches.length > 1) {
                event.preventDefault();
            }
            this.longTouchTimer = setTimeout(this.onLongTouch, 500, event as TouchEvent);
            this.timer = setTimeout((): void => {
                this.isTimerStarted = false;
            }, 200);
            this.owner.focusIn();
        }
    }
    /**
     * Fired on long touch
     * 
     * @private
     * @param {TouchEvent} event - Specifies touch event.
     * @returns {void}
     */
    public onLongTouch = (event: TouchEvent): void => {
        if (isNullOrUndefined(this.owner) || isNullOrUndefined(this.viewerContainer) || this.isTouchMoved || event.touches.length !== 1) {
            return;
        }
        let point: Point = this.getTouchOffsetValue(event);
        let pointRelToPage: Point = this.owner.viewer.findFocusedPage(point, true);
        let selStart: TextPosition = this.selection.start;
        let selEnd: TextPosition = this.selection.end;
        let updateSel: boolean = false;
        if (!this.selection.isForward) {
            selStart = this.selection.end;
            selEnd = this.selection.start;
        }
        let selStartPt: Point = selStart.location;
        let selEndPt: Point = selEnd.location;
        if (selStart.currentWidget !== selEnd.currentWidget) {
            updateSel = !(pointRelToPage.x >= selStartPt.x && pointRelToPage.x <= selEndPt.x)
                && !(pointRelToPage.y >= selStartPt.y && pointRelToPage.y <= selEndPt.y);
        } else {
            updateSel = !(pointRelToPage.x >= selStartPt.x && pointRelToPage.x <= selEndPt.x)
                || !(pointRelToPage.y >= selStartPt.y && pointRelToPage.y <= selEndPt.y);
        }
        if (event.changedTouches.length === 1 && updateSel) {
            this.updateSelectionOnTouch(point, pointRelToPage);
            this.isMouseDown = false;
            this.touchDownOnSelectionMark = 0;
            this.useTouchSelectionMark = true;
            this.isSelectionChangedOnMouseMoved = false;
        }
        if (this.selection.isEmpty) {
            this.selection.selectCurrentWord();
        }
        if (!isNullOrUndefined(this.owner.contextMenuModule) && this.owner.contextMenuModule.contextMenuInstance) {
            // Long-press opens the menu. It is not a painter target.
            this.isMouseDown = false;
            this.isSelectionChangedOnMouseMoved = false;
            this.owner.contextMenuModule.onContextMenuInternal(event);
        }
    }
    /**
     * 
     * @private
     * @param {TouchEvent} event - Specifies touch event.
     * @returns {void}
     */
    public onTouchMoveInternal = (event: TouchEvent): void => {
        this.isTouchMoved = true;
        let touch: TouchList = (event as TouchEvent).touches;
        let cursorPoint: Point;
        if (!isNullOrUndefined(this.selection)) {
            if (this.owner.editorModule && this.owner.enableImageResizerMode && this.owner.imageResizerModule.isImageResizing) {
                event.preventDefault();
                if (!this.owner.imageResizerModule.isImageMoveToNextPage) {
                    this.owner.imageResizerModule.handleImageResizingOnTouch(event);
                    this.selection.caret.style.display = 'none';
                }
                return;
            }
            if (this.isMouseDown) {
                cursorPoint = this.getTouchOffsetValue(event);
                let touchPoint: Point = this.owner.viewer.findFocusedPage(cursorPoint, true);
                if (this.touchDownOnSelectionMark > 0 /*|| !this.useTouchSelectionMark*/) {
                    this.isSelectionActive = true;
                    this.isCompleted = false;
                    event.preventDefault();
                    let touchY: number = touchPoint.y;
                    let textPosition: TextPosition = this.owner.selectionModule.end;
                    let touchPointer: Point;
                    if (touchPoint.y <= 26) {
                        touchY -= touchPoint.y < 0 ? 0 : touchPoint.y + 0.5;
                    } else {
                        touchY -= 36.5;
                    }
                    textPosition = this.touchDownOnSelectionMark === 2 ? this.selection.start : this.selection.end;
                    touchPoint = new Point(touchPoint.x, touchY);
                    this.owner.selectionModule.moveTextPosition(touchPoint, textPosition);
                    this.isSelectionChangedOnMouseMoved = true;
                }
                this.selection.checkForCursorVisibility();
                this.updateTouchMarkPosition();
            }
        }
        if (touch.length > 1) {
            event.preventDefault();
            this.isMouseDown = false;
            this.zoomX = (touch[0].clientX + touch[1].clientX) / 2;
            this.zoomY = (touch[0].clientY + touch[1].clientY) / 2;
            let currentDiff: number = Math.sqrt(Math.pow((touch[0].clientX - touch[1].clientX), 2) + Math.pow((touch[0].clientY - touch[1].clientY), 2));
            if (this.preDifference > -1) {
                if (currentDiff > this.preDifference) {
                    this.onPinchOutInternal(event);
                } else if (currentDiff < this.preDifference) {
                    this.onPinchInInternal(event);
                }
            } else if (this.zoomFactor < 2) {
                if (this.preDifference !== -1) {
                    if (currentDiff > this.preDifference) {
                        this.onPinchInInternal(event);
                    }
                }
            } else if (this.preDifference === -1) {
                if (this.zoomFactor > 2) {
                    if (currentDiff > this.preDifference) {
                        this.onPinchInInternal(event);
                    }
                }
            }
            this.preDifference = currentDiff;
        }
        if (this.longTouchTimer) {
            clearTimeout(this.longTouchTimer);
            this.longTouchTimer = undefined;
        }
    }
    /**
     * Fired on touch up.
     * 
     * @private
     * @param {TouchEvent} event - Specifies touch event.
     * @returns {void}
     */
    public onTouchUpInternal = (event: TouchEvent): void => {
        if (!isNullOrUndefined(this.selection)) {
            let point: Point = this.getTouchOffsetValue(event);
            let touchPoint: Point = this.owner.viewer.findFocusedPage(point, true);
            if (event.changedTouches.length === 1) {
                if (!this.isTouchMoved || (this.owner.enableImageResizerMode && this.owner.imageResizerModule.isImageResizing)) {
                    this.updateSelectionOnTouch(point, touchPoint);
                    if (!isNullOrUndefined(this.currentPage) && !isNullOrUndefined(this.selection.start)
                        && !this.isSelectionChangedOnMouseMoved && (this.selection.isEmpty ||
                            this.selection.isImageField() && (!this.owner.enableImageResizerMode ||
                                this.owner.enableImageResizerMode && !this.owner.imageResizerModule.isImageResizing))) {
                        this.selection.navigateHyperLinkOnEvent(touchPoint, true);
                    }
                }
                if(this.isSelectionChangedOnMouseMoved){
                    this.isSelectionActive = false;
                    this.selection.fireSelectionChanged(true);
                }
                this.isMouseDown = false;
                this.touchDownOnSelectionMark = 0;
                this.useTouchSelectionMark = true;
                this.isSelectionChangedOnMouseMoved = false;
                this.isTouchMoved = false;
                if (!isNullOrUndefined(this.selection) && !isNullOrUndefined(this.selection.formatPainterModule)
                    && this.selection.formatPainterModule.isActive) {
                    this.selection.formatPainterModule.onPointerSelectionEnd();
                }
            }
            if (this.owner.enableImageResizerMode && this.owner.imageResizerModule.isImageResizing) {
                this.owner.imageResizerModule.mouseUpInternal();
                this.owner.imageResizerModule.isImageResizing = false;
                this.owner.imageResizerModule.isImageMoveToNextPage = false;
                this.scrollToPosition(this.owner.selectionModule.start, this.owner.selectionModule.end);
            }

            if (this.owner.enableImageResizerMode && this.owner.imageResizerModule.isImageResizerVisible && this.isTouchInput) {
                this.touchStart.style.display = 'none';
                this.touchEnd.style.display = 'none';
            }
            // if (!this.owner.isReadOnlyMode && this.isSelectionInListText(touchPoint)) {
            //     this.selection.selectListText();
            // }
            if (event.cancelable) {
                event.preventDefault();
            }
        }
        this.preDifference = -1;
        this.isTouchInput = false;
        if (this.longTouchTimer) {
            clearTimeout(this.longTouchTimer);
            this.longTouchTimer = undefined;
        }
        if (!this.isTimerStarted) {
            this.tapCount = 1;
        }
        if (this.isListTextSelected) {
            this.selection.hideCaret();
        }
        this.owner.focusIn();
    }

    private updateSelectionOnTouch(point: Point, touchPoint: Point): void {
        this.zoomX = undefined;
        this.zoomY = undefined;
        if (this.isMouseDown && !this.isSelectionChangedOnMouseMoved && !isNullOrUndefined(this.currentPage) && !isNullOrUndefined(this.owner.selectionModule.start)) {
            if (!isNullOrUndefined(this.currentSelectedComment) && this.owner.commentReviewPane
                && !this.owner.commentReviewPane.commentPane.isEditMode) {
                this.currentSelectedComment = undefined;
            }
            if (this.touchDownOnSelectionMark === 0) {
                this.updateTextPositionForSelection(new Point(touchPoint.x, touchPoint.y), this.tapCount);
                if (this.tapCount === 2) {
                    this.selection.checkAndEnableHeaderFooter(point, touchPoint);
                }
            }
            if (this.owner.selectionModule.isEmpty) {
                this.selection.updateCaretPosition();
            }
            this.selection.checkForCursorVisibility();
        }
    }
    /**
     * Gets touch offset value.
     * 
     * @private
     * @param {TouchEvent} event - Specifies touch event
     * @returns {Point}  - Returns modified touch offset
     */
    public getTouchOffsetValue(event: TouchEvent): Point {
        let targetElement: HTMLElement = this.viewerContainer as HTMLElement;
        let offset: ClientRect = targetElement.getBoundingClientRect();
        let touchOffsetValues: Touch = event.touches[0];
        if (isNullOrUndefined(touchOffsetValues)) {
            touchOffsetValues = event.changedTouches[0];
        }
        let offsetX: number = touchOffsetValues.clientX - offset.left;
        let offsetY: number = touchOffsetValues.clientY - offset.top;
        return new Point(offsetX, offsetY);
    }
    /**
     * Fired on pinch zoom in.
     * 
     * @private
     * @param {TouchEvent} event - Specifies touch event
     * @returns {void}
     */
    public onPinchInInternal(event: TouchEvent): void {
        this.preZoomFactor = this.zoomFactor;
        let updatedZoomFactor: number = this.zoomFactor - 0.01;
        if (updatedZoomFactor < 5 && updatedZoomFactor > 2) {
            updatedZoomFactor = updatedZoomFactor - 0.01;
        }
        if (updatedZoomFactor < 0.1) {
            updatedZoomFactor = 0.1;
        }
        this.zoomFactor = updatedZoomFactor;
    }

    private onPinchOutInternal(event: TouchEvent): void {
        this.preZoomFactor = this.zoomFactor;
        let updatedZoomFactor: number = this.zoomFactor + 0.01;
        if (updatedZoomFactor > 2) {
            updatedZoomFactor = updatedZoomFactor + 0.01;
        }
        if (updatedZoomFactor > 5) {
            updatedZoomFactor = 5;
        }
        this.zoomFactor = updatedZoomFactor;
    }
    public getPageWidth(page: Page): number {
        let width: number = page.boundingRectangle.width;
        return width;
    }
    
    // private removeRenderedPages(): void {
    //     for (let i: number = 0; i < this.layouter.pages.length; i++) {
    //         this.clearContainer(this.layouter.pages[i]);
    //     }
    // }

    /**
     * Updates viewer size on window resize.
     * 
     * @private
     * @returns {void}
     */
    public updateViewerSize(): void {
        if (isNullOrUndefined(this.owner)) {
            return;
        }
        let element: HTMLElement = this.owner.getDocumentEditorElement();
        
        if(isNullOrUndefined(this.owner.editor) || (!isNullOrUndefined(this.owner.editor) && !this.owner.editor.restrictLayout)){
            this.updateViewerSizeInternal(element);
        }
        this.owner.viewer.updateScrollBars();
        if (this.owner.viewer instanceof WebLayoutViewer && (!isNullOrUndefined(this.owner)) && (!isNullOrUndefined(element))) {
            if (this.resizerTimer) {
                clearTimeout(this.resizerTimer);
            }
            /* eslint-disable @typescript-eslint/indent */
            this.resizerTimer = setTimeout((): void => {
                if (!isNullOrUndefined(this.owner)) {
                    let currentVisibleWidth: number;
                    if (!isNullOrUndefined(this.visibleBounds)) {
                        currentVisibleWidth = this.visibleBounds.width;
                    } else {
                        currentVisibleWidth = 0;
                    }
                    if (isNullOrUndefined((this.owner.viewer as WebLayoutViewer).preVisibleWidth)) {
                        (this.owner.viewer as WebLayoutViewer).preVisibleWidth = 0;
                    }
                    if ((!isNullOrUndefined(this.visibleBounds) && (currentVisibleWidth !== (this.owner.viewer as WebLayoutViewer).preVisibleWidth))) {
                        this.layoutWholeDocument();
                        (this.owner.viewer as WebLayoutViewer).preVisibleWidth = currentVisibleWidth;
                    }
                    if (this.resizerTimer) {
                        clearTimeout(this.resizerTimer);
                    }
                }
            }, 50);
        }
        if (!isNullOrUndefined(this.selection)) {
            this.selection.updateCaretPosition();
        }
        // Bug 1046959: absolute ruler chrome must follow viewerContainer when side panes change width.
        if (this.owner && this.owner.rulerHelper && this.owner.documentEditorSettings
            && this.owner.documentEditorSettings.showRuler) {
            this.owner.rulerHelper.syncRulerChromeToViewer(this.owner);
        }
        if (this.owner && this.owner.editorModule) {
            this.owner.editorModule.refreshLockedRegionAlertLayout();
        }
        // if(!isNullOrUndefined(this.owner) && (!isNullOrUndefined(this.owner.hRuler && !isNullOrUndefined(this.owner.vRuler))))
        // {
        //      updateRuler(this.owner);
        // }
    }

    /**
     * @private
     */
    public triggerAutoResizeInterval(): void {
        let timer: number = 0;
        let element: HTMLElement = this.owner.element;
        let args: AutoResizeEventArgs = { cancel: false }
        this.owner.notify(beforeAutoResize, args);
        if (!isNullOrUndefined(args.element)) {
            element = args.element;
        }
        element.style.visibility = 'hidden';
        showSpinner(element);
        let counter: number = 0;
        let internal: number = this.owner.documentEditorSettings.autoResizeSettings.interval;
        if (this.isAutoResizeCanStart) {
            timer = setInterval(() => {
                counter++;
                let tempRect: ClientRect = this.owner.element.getBoundingClientRect();
                if (tempRect.width !== 0 && tempRect.height !== 0) {
                    this.isAutoResizeCanStart = false;
                    let args: AutoResizeEventArgs = { cancel : false }
                    this.owner.notify(internalAutoResize, args);
                    clearInterval(timer);
                    if (!args.cancel) {
                        this.owner.resize();
                    }
                    hideSpinner(element);
                    element.style.visibility = 'visible';
                } else if (counter > this.owner.documentEditorSettings.autoResizeSettings.iterationCount) {
                    clearInterval(timer);
                    hideSpinner(element);
                    element.style.visibility = 'visible';
                }
            }, internal);
        } else {
            hideSpinner(element);
            element.style.visibility = 'visible';
        }
    }

    private updateViewerSizeInternal(element: HTMLElement): void {
        if (!isNullOrUndefined(element)) {
            let computedStyle = getComputedStyle(element);
            let rectHeight = parseFloat(computedStyle.height.replace('px', ''));
            let height: number = 0;
            height = rectHeight > 0 ? rectHeight : 200;
            this.viewerContainer.style.height = height.toString() + 'px';
            let rectWidth = parseFloat(computedStyle.width.replace('px', ''));
            if (rectWidth === 0 && rectHeight === 0) {
                this.isAutoResizeCanStart = true;
            } else {
                this.isAutoResizeCanStart = false;
            }       
            let width: number = 0;
            let restrictPaneRect: number = this.restrictEditingPane && this.restrictEditingPane.isShowRestrictPane ?
                this.getComputedWidth(this.restrictEditingPane.restrictPane) : undefined;
            let optionsRect: number = this.owner.optionsPaneModule && this.owner.optionsPaneModule.isOptionsPaneShow ?
                this.getComputedWidth(this.owner.optionsPaneModule.optionsPane) : undefined;
            let commentPane: number = 0;
            if (this.owner.commentReviewPane && this.owner.commentReviewPane.parentPaneElement) {
                commentPane = this.getComputedWidth(this.owner.commentReviewPane.parentPaneElement);
            }
            let xmlPaneRect: number = this.owner.xmlPaneModule && this.owner.xmlPaneModule.isXmlPaneShow ?
                this.getComputedWidth(this.owner.xmlPaneModule.element) : undefined;

            if (restrictPaneRect || optionsRect || commentPane || xmlPaneRect) {
                let paneWidth: number = restrictPaneRect ? restrictPaneRect : 0;
                paneWidth += optionsRect ? optionsRect : 0;
                paneWidth += commentPane ? commentPane : 0;
                paneWidth += xmlPaneRect ? xmlPaneRect : 0;
                width = (rectWidth - paneWidth) > 0 ? (rectWidth - paneWidth) : 200;
            } else {
                width = rectWidth > 0 ? rectWidth : 200;
            }
            this.viewerContainer.style.width = Math.ceil(width) + 'px';
            this.visibleBoundsIn = new Rect(0, 0, width, height);
            this.owner.docxRenderer.containerCanvas.width = width;
            this.owner.docxRenderer.containerCanvas.height = height;
            this.owner.docxRenderer.containerCanvas.style.width = width + 'px';
            this.owner.docxRenderer.containerCanvas.style.height = height + 'px';
            this.owner.docxRenderer.selectionCanvas.width = width;
            this.owner.docxRenderer.selectionCanvas.height = height;
            this.owner.docxRenderer.selectionCanvas.style.width = width + 'px';
            this.owner.docxRenderer.selectionCanvas.style.height = height + 'px';
            this.measureScrollbarWidth(element);
            if (this.owner && this.owner.editorModule) {
                this.owner.editorModule.refreshLockedRegionAlertLayout();
            }
        }
    }

    private getComputedWidth(element: HTMLElement): number {
        const style: CSSStyleDeclaration = getComputedStyle(element);
        if (style.display === 'block') {
            return parseFloat(style.width.replace('px', ''));
        }
        return 0;
    }
    public updateTextPositionForSelection(cursorPoint: Point, tapCount: number): void {
        let widget: LineWidget = this.getLineWidget(cursorPoint);
        if (!isNullOrUndefined(widget)) {
            this.selection.updateTextPosition(widget, cursorPoint);
        }

        if (tapCount > 1) {
            this.isMouseDown = false;
            this.useTouchSelectionMark = false;
            if (this.docxRenderer.pages.length === 0) {
                return;
            }
            //Double tap/triple tap selection
            if (!isNullOrUndefined(this.currentPage) && !isNullOrUndefined(this.owner.selectionModule.start)) {
                if (tapCount % 2 === 0) {
                    this.owner.selectionModule.selectCurrentWord();
                } else if (!this.isDragStarted) {
                    if (this.owner.selectionModule.start.paragraph.isInsideTable) {
                        let cell = this.owner.selectionModule.start.paragraph.associatedCell;
                        if (!isNullOrUndefined(this.owner.selectionModule.getLastParagraph(cell)) && this.owner.selectionModule.getLastParagraph(cell).lastChild === this.owner.selectionModule.start.paragraph.lastChild) {
                            this.owner.selectionModule.selectCell();
                        }
                        else {
                            this.owner.selectionModule.selectParagraph();
                        }
                    } else {
                        this.owner.selectionModule.selectParagraph();
                    }
                }
            }
        }
    }
    public scrollToPosition(startPosition: TextPosition, endPosition: TextPosition, skipCursorUpdate?: boolean, isBookmark?: boolean): void {
        if (this.skipScrollToPosition || this.isWebPrinting || (this.owner.editorModule && this.owner.editorModule.isRemoteAction)) {
            this.skipScrollToPosition = false;
            return;
        }
        if (this.owner.enableImageResizerMode && this.owner.imageResizerModule.isImageResizing
            || this.isMouseDownInFooterRegion || this.isRowOrCellResizing) {
            return;
        }
        let lineWidget: LineWidget = this.selection.getLineWidgetInternal(endPosition.currentWidget, endPosition.offset, true);
        if (isNullOrUndefined(lineWidget)) {
            return;
        }
        let top: number = this.selection.getTop(lineWidget);
        if (this.isMouseDown) {
            let prevLineWidget: LineWidget = this.selection.getLineWidgetInternal(endPosition.currentWidget, endPosition.offset, false);
            let prevTop: number = this.selection.getTop(prevLineWidget);
            if (prevLineWidget !== lineWidget && endPosition.location.y >= prevTop) {
                lineWidget = prevLineWidget;
            }
        }
        let height: number = lineWidget.height;
        //Gets current page.
        let endPage: Page = this.selection.getPage(lineWidget.paragraph);
        this.currentPage = endPage;
        let x: number = 0;
        let y: number = 0;
        let horizontalWidth: number = 0;
        let isPageLayout: boolean = this.owner.viewer instanceof PageLayoutViewer;
        let pageLayout: PageLayoutViewer = this.owner.viewer as PageLayoutViewer;
        if (isNullOrUndefined(endPage)) {
            return;
        }
        let pageWidth: number = endPage.boundingRectangle.width;
        x = (this.visibleBounds.width - pageWidth * this.zoomFactor) / 2;
        if (x < 30) {
            x = 30;
        }
        y = endPage.boundingRectangle.y * this.zoomFactor + (this.docxRenderer.pages.indexOf(endPage) + 1) * (this.owner.viewer as PageLayoutViewer).pageGap * (1 - this.zoomFactor);
        let scrollTop: number = this.viewerContainer.scrollTop;
        let scrollLeft: number = this.viewerContainer.scrollLeft;
        let pageHeight: number = this.visibleBounds.height;
        let caretInfo: CaretHeightInfo = this.selection.updateCaretSize(this.owner.selectionModule.end, true);
        let topMargin: number = caretInfo.topMargin;
        let caretHeight: number = caretInfo.height;
        x += (endPosition.location.x) * this.zoomFactor;
        y += (endPosition.location.y + topMargin) * this.zoomFactor;
        if (!isBookmark) {
            //vertical scroll bar update
            if ((scrollTop + 20) > y) {
                this.viewerContainer.scrollTop = (y - 10);
            } else if (scrollTop + pageHeight < y + caretHeight) {
                if (this.owner.rulerHelper && this.owner.hRuler) {
                    y += this.owner.rulerHelper.getRulerSize(this.owner).height;
                }
                this.viewerContainer.scrollTop = y + caretHeight - pageHeight + 10;
            }
        } else {
            // As per MS Word behaviour, update vertical scroll bar using static value while navigate bookmark
            this.viewerContainer.scrollTop = y - (96 * this.zoomFactor);
        }
        if (!skipCursorUpdate) {
            this.selection.updateCaretToPage(startPosition, endPage);
        }

        let scrollBarWidth: number = this.viewerContainer.offsetWidth - this.viewerContainer.clientWidth;
        if (scrollLeft > x) {
            this.viewerContainer.scrollLeft = x - (this.owner.docxRenderer.pageContainer.offsetWidth / 100) * 20;
        } else if (scrollLeft + this.visibleBounds.width < x + scrollBarWidth) {
            let currentLeft: number = scrollLeft + (this.owner.docxRenderer.pageContainer.offsetWidth / 100) * 15 + scrollBarWidth;
            this.viewerContainer.scrollLeft = currentLeft;
            while (x < this.owner.viewer.containerWidth && currentLeft + this.visibleBounds.width < x + scrollBarWidth) {
                currentLeft += (this.owner.docxRenderer.pageContainer.offsetWidth / 100) * 15 + scrollBarWidth;
                this.viewerContainer.scrollLeft = currentLeft;
                if (this.viewerContainer.scrollLeft === 0) {
                    break;
                }
            }
        }
    }
    public getLineWidget(cursorPoint: Point): LineWidget {
        return this.getLineWidgetInternal(cursorPoint, false);
    }
    public getLineWidgetInternal(cursorPoint: Point, isMouseDragged: boolean): LineWidget {
        let widget: LineWidget = undefined;
        if (!isNullOrUndefined(this.currentPage)) {
            let childWidgets: Widget;
            if (this.owner.enableHeaderAndFooter) {
                let page: Page = this.currentPage;
                let pageBottom: number = page.boundingRectangle.height;
                if (isNullOrUndefined(page.bodyWidgets) || isNullOrUndefined(page.bodyWidgets[0])) {
                    return undefined;
                }
                let headerContentBottom: number = page.headerWidget.y + page.headerWidget.height;
                const lastHeaderBlock: Widget = page.headerWidget.lastChild as Widget;
                if (lastHeaderBlock) {
                    headerContentBottom = Math.max(headerContentBottom, lastHeaderBlock.y + lastHeaderBlock.height);
                }
                let headerHeight: number = Math.max(headerContentBottom,
                    HelperMethods.convertPointToPixel(page.bodyWidgets[0].sectionFormat.topMargin)) * this.zoomFactor;
                let footerDistance: number = HelperMethods.convertPointToPixel(page.bodyWidgets[0].sectionFormat.footerDistance);
                let footerHeight: number = (page.boundingRectangle.height -
                    Math.max(page.footerWidget.height + footerDistance, footerDistance * 2));
                if (isMouseDragged) {
                    if (this.isBlockInHeader(this.selection.start.paragraph)) {
                        childWidgets = this.currentPage.headerWidget;
                    } else {
                        childWidgets = this.currentPage.footerWidget;
                    }
                } else {
                    if (cursorPoint.y <= pageBottom && cursorPoint.y >= footerHeight) {
                        childWidgets = this.currentPage.footerWidget;
                    } else if ((cursorPoint.y) >= 0 && (cursorPoint.y) <= headerHeight) {
                        childWidgets = this.currentPage.headerWidget;
                    }
                }
                if (isNullOrUndefined(childWidgets)) {
                    return undefined;
                }
                let shapeElementInfo: ShapeInfo = this.checkFloatingItems(childWidgets as BlockContainer, cursorPoint, isMouseDragged);
                if (shapeElementInfo.isShapeSelected) {
                    let isGroupChildShape: boolean = false;
                    if (shapeElementInfo.isInShapeBorder) {
                        return shapeElementInfo.element.line;
                    }
                    if (shapeElementInfo.element instanceof ShapeElementBox) {
                        widget = this.selection.getLineWidgetBodyWidget((shapeElementInfo.element as ShapeElementBox).textFrame, cursorPoint);
                    } else if (shapeElementInfo.element instanceof GroupShapeElementBox) {
                        widget = this.getWidgetFromGroup(shapeElementInfo.element, cursorPoint);
                        if (!isNullOrUndefined(widget)) {
                            isGroupChildShape = true;
                        }
                        if (!isGroupChildShape) {
                            for (let i: number = 0; i < this.currentPage.bodyWidgets.length; i++) {
                                if (i == this.currentPage.bodyWidgets.length - 1) {
                                    widget = this.selection.getLineWidgetBodyWidget(bodyWidget, cursorPoint, true);
                                    if (!isNullOrUndefined(widget) && widget.paragraph.y <= cursorPoint.y
                                        && (widget.paragraph.y + widget.paragraph.height) >= cursorPoint.y) {
                                        this.isFootnoteWidget = false;
                                        break;
                                    }
                                }
                            }
                        }
                    }
                    return widget
                } else {
                    return this.selection.getLineWidgetBodyWidget(childWidgets, cursorPoint);
                }
            } else {
                let shapeInfo: ShapeInfo = undefined;
                let behindShapeInfo: ShapeInfo = undefined;
                let isGroupChildShape: boolean = false;
                if (!isNullOrUndefined(this.currentPage.bodyWidgets)) {
                    for (var i = 0; i < this.currentPage.bodyWidgets.length; i++) {
                        var bodyWidget = this.currentPage.bodyWidgets[i];
                        shapeInfo = this.checkFloatingItems(bodyWidget, cursorPoint, isMouseDragged, false);
                        behindShapeInfo = this.checkFloatingItems(bodyWidget, cursorPoint, isMouseDragged, true);
                        if (shapeInfo.isShapeSelected || behindShapeInfo.isShapeSelected) {
                            break;
                        }
                    }
                }
                if (shapeInfo && shapeInfo.isShapeSelected && !this.isEmptyShape(shapeInfo)) {
                    if (shapeInfo.isInShapeBorder) {
                        return shapeInfo.element.line;
                    }
                    if (shapeInfo.element instanceof ShapeElementBox) {
                        widget = this.selection.getLineWidgetBodyWidget((shapeInfo.element as ShapeElementBox).textFrame, cursorPoint);
                    } else if (shapeInfo.element instanceof GroupShapeElementBox) {
                        widget = this.getWidgetFromGroup(shapeInfo.element, cursorPoint);
                        if (!isNullOrUndefined(widget)) {
                            isGroupChildShape = true;
                        }
                        if (!isGroupChildShape) {
                            for (let i: number = 0; i < this.currentPage.bodyWidgets.length; i++) {
                                if (i == this.currentPage.bodyWidgets.length - 1) {
                                    widget = this.selection.getLineWidgetBodyWidget(bodyWidget, cursorPoint, true);
                                    if (!isNullOrUndefined(widget) && widget.paragraph.y <= cursorPoint.y
                                        && (widget.paragraph.y + widget.paragraph.height) >= cursorPoint.y) {
                                        this.isFootnoteWidget = false;
                                        break;
                                    }
                                }
                            }
                        }
                    }
                } else if (isMouseDragged && this.isFootnoteWidget) {
                    if (this.selection.start.paragraph.bodyWidget.footNoteReference !== undefined && this.selection.start.paragraph.bodyWidget.containerWidget instanceof FootNoteWidget && this.selection.start.paragraph.bodyWidget.containerWidget.footNoteType === 'Footnote') {
                        return this.selection.getLineWidgetBodyWidget(this.currentPage.footnoteWidget, cursorPoint);
                    } else if (this.selection.start.paragraph.bodyWidget.footNoteReference !== undefined &&
                        this.selection.start.paragraph.bodyWidget.containerWidget instanceof FootNoteWidget
                        && this.selection.start.paragraph.bodyWidget.containerWidget.footNoteType === 'Endnote') {
                        return this.selection.getLineWidgetBodyWidget(this.currentPage.endnoteWidget, cursorPoint);
                    }
                } else {
                    if (!isMouseDragged && this.currentPage.footnoteWidget && this.isInFootnoteWidget(this.currentPage.footnoteWidget, cursorPoint)) {
                        widget = this.selection.getLineWidgetBodyWidget(this.currentPage.footnoteWidget, cursorPoint);
                        if (widget) {
                            this.isFootnoteWidget = true;
                        }
                    } else if (!isMouseDragged && this.currentPage.endnoteWidget &&
                        this.isInFootnoteWidget(this.currentPage.endnoteWidget, cursorPoint)) {
                        widget = this.selection.getLineWidgetBodyWidget(this.currentPage.endnoteWidget, cursorPoint);
                        if (widget) {
                            this.isFootnoteWidget = true;
                        }
                    } else {
                        if (!isNullOrUndefined(this.currentPage.bodyWidgets)) {
                            for (let i: number = 0; i < this.currentPage.bodyWidgets.length; i++) {
                                let bodyWidget: BodyWidget = this.currentPage.bodyWidgets[i];
                                if (i < this.currentPage.bodyWidgets.length - 1) {
                                    if (cursorPoint.x <= bodyWidget.x + bodyWidget.width) {
                                        //let isGetFirstChild: boolean = i === this.currentPage.bodyWidgets.length - 1;
                                        widget = this.selection.getLineWidgetBodyWidget(bodyWidget, cursorPoint, true);
                                        if (!isNullOrUndefined(widget) && widget.paragraph.y <= cursorPoint.y
                                            && (widget.paragraph.y + widget.paragraph.height) >= cursorPoint.y) {
                                            this.isFootnoteWidget = false;
                                            break;
                                        }
                                    }
                                }
                                if (cursorPoint.x > bodyWidget.x + bodyWidget.width && this.docxRenderer.layout.getNextWidgetHeight(bodyWidget) >= cursorPoint.y && bodyWidget.y <= cursorPoint.y) {
                                    if (isNullOrUndefined(bodyWidget.nextRenderedWidget) || !(this.docxRenderer.layout.getNextWidgetHeight(bodyWidget.nextRenderedWidget as BodyWidget) >= cursorPoint.y && bodyWidget.nextRenderedWidget.y <= cursorPoint.y)) {
                                        widget = this.selection.getLineWidgetBodyWidget(bodyWidget, cursorPoint, true);
                                        if (!isNullOrUndefined(widget) && widget.paragraph.y <= cursorPoint.y
                                            && (widget.paragraph.y + widget.paragraph.height) >= cursorPoint.y) {
                                            this.isFootnoteWidget = false;
                                            break;
                                        }
                                    }
                                }
                                if (i == this.currentPage.bodyWidgets.length - 1) {
                                    if (this.selection.isPageDown &&
                                        this.currentPage.index < this.docxRenderer.pages.length - 1 &&
                                        cursorPoint.y > this.docxRenderer.layout.getNextWidgetHeight(bodyWidget)) {
                                        let nextPage: Page = this.docxRenderer.pages[this.currentPage.index + 1];
                                        if (!isNullOrUndefined(nextPage) && nextPage.bodyWidgets.length > 0) {
                                            this.currentPage = nextPage;
                                            bodyWidget = nextPage.bodyWidgets[0];
                                            cursorPoint.y = bodyWidget.y;
                                        }
                                    }
                                    widget = this.selection.getLineWidgetBodyWidget(bodyWidget, cursorPoint, true);
                                    if (!isNullOrUndefined(widget) && widget.paragraph.y <= cursorPoint.y
                                        && (widget.paragraph.y + widget.paragraph.height) >= cursorPoint.y) {
                                        this.isFootnoteWidget = false;
                                        break;
                                    }
                                }
                                if (cursorPoint.x < bodyWidget.x && i < this.currentPage.bodyWidgets.length - 1) {
                                    widget = this.selection.getLineWidgetBodyWidget(bodyWidget, cursorPoint, true);
                                    if (!isNullOrUndefined(widget) && widget.paragraph.y <= cursorPoint.y
                                        && (widget.paragraph.y + widget.paragraph.height) >= cursorPoint.y) {
                                        this.isFootnoteWidget = false;
                                        break;
                                    } else if (!isNullOrUndefined(widget) && i === this.currentPage.bodyWidgets.length - 1) {
                                        this.isFootnoteWidget = false;
                                        break;
                                    }
                                }
                            }
                        }
                    }
                let inlineShapeInfo: ShapeInfo = this.checkInlineShapeItems(widget, cursorPoint, isMouseDragged);
                if (inlineShapeInfo.isShapeSelected) {
                    if (inlineShapeInfo.isInShapeBorder) {
                        return inlineShapeInfo.element.line;
                    }
                    if (inlineShapeInfo.element instanceof ShapeElementBox) {
                        widget = this.selection.getLineWidgetBodyWidget((inlineShapeInfo.element as ShapeElementBox).textFrame, cursorPoint);
                    } else if (inlineShapeInfo.element instanceof GroupShapeElementBox) {
                        widget = this.getWidgetFromGroup(inlineShapeInfo.element, cursorPoint);
                    }
                } else if (!this.checkPointIsInLine(widget, cursorPoint) && behindShapeInfo.isShapeSelected) {
                    if (behindShapeInfo.isInShapeBorder) {
                        return behindShapeInfo.element.line;
                    }
                    if (behindShapeInfo.element instanceof ShapeElementBox) {
                        widget = this.selection.getLineWidgetBodyWidget((behindShapeInfo.element as ShapeElementBox).textFrame, cursorPoint);
                    }
                }
            }
        }
    }
        return widget;
    }
    private checkInlineShapeItems(widget: LineWidget, cursorPoint: Point, isMouseDragged: boolean): ShapeInfo {
        let isInShape: boolean = false;
        let isInShapeBorder: boolean = false;
        let floatingElement: ShapeElementBox;
        let selectionInShape: boolean = this.selection.isInShape;
        let isMouseDraggedInShape: boolean = isMouseDragged && selectionInShape;
        if (!isNullOrUndefined(widget) && widget.children.length > 0) {
            if (isMouseDraggedInShape) {
                let textFrame: TextFrame = this.owner.selectionModule.getCurrentTextFrame();
                if (textFrame) {
                    floatingElement = textFrame.containerShape as ShapeElementBox;
                    isInShape = true;
                }
            } else {
                for (let i: number = 0; i < widget.children.length; i++) {
                    if (!((widget.children[i] instanceof ShapeElementBox || widget.children[i] instanceof GroupShapeElementBox) && (widget.children[i] as ShapeElementBox).textWrappingStyle === 'Inline')) {
                        continue;
                    }
                    floatingElement = widget.children[i] as ShapeElementBox;
                    let marginTop: number = floatingElement.margin.top;
                    if (floatingElement.textWrappingStyle === 'Inline') {
                        marginTop = 0;
                    }
                    if (cursorPoint.x < floatingElement.x + floatingElement.margin.left + floatingElement.width &&
                        cursorPoint.x > floatingElement.x && cursorPoint.y < floatingElement.y + marginTop +
                        floatingElement.height && cursorPoint.y > floatingElement.y) {
                        isInShape = true;
                        if (this.isInShapeBorder(floatingElement, cursorPoint)) {
                            isInShapeBorder = true;
                        }
                        break;
                    }
                }
                if (isMouseDragged && !selectionInShape) {
                    isInShape = false;
                }
            }
        }
        return {
            'element': floatingElement,
            'caretPosition': cursorPoint,
            'isInShapeBorder': isInShapeBorder,
            'isShapeSelected': isInShape
        }
    }
    /**
     * @private
     */
    public checkPointIsInLine(widget: LineWidget, cursorPoint: Point): boolean {
        if (!isNullOrUndefined(widget) && widget.children.length > 0) {
            let element: ElementBox;
            let left: number = widget.paragraph.x;
            let top: number = this.selection.getTop(widget);
            for (let i: number = widget.children.indexOf(widget.children[0]); i < widget.children.length; i++) {
                element = widget.children[i];
                if (element instanceof ShapeBase && element.textWrappingStyle !== 'Inline') {
                    continue;
                }
                if (cursorPoint.x < left + element.margin.left + element.width + element.padding.left
                    && cursorPoint.x > left && cursorPoint.y < top + widget.height && cursorPoint.y > top) {
                    return true;
                }
                left += element.margin.left + element.width + element.padding.left;
            }
        } else if (!isNullOrUndefined(widget) && widget.children.length === 0) {
            let left: number = widget.paragraph.x;
            let top: number = this.selection.getTop(widget);
            if (cursorPoint.x < left + widget.width && cursorPoint.x > left && cursorPoint.y < top + widget.height && cursorPoint.y > top) {
                return true;
            }
        }
        return false;
    }
    private isInFootnoteWidget(footnoteWidget: FootNoteWidget, point: Point): boolean {
        for (let i: number = 0; i < footnoteWidget.bodyWidgets.length; i++) {
            for (let j: number = 0; j < footnoteWidget.bodyWidgets[i].childWidgets.length; j++) {
            let childWidget: IWidget = footnoteWidget.bodyWidgets[i].childWidgets[j];
            if (childWidget instanceof Widget && (childWidget as Widget).y <= point.y
                && ((childWidget as Widget).y + (childWidget as Widget).height) >= point.y) {
                return true;
            }
        }
        }
        return false;
    }
    /**
     * @private
     */
    public checkFloatingItems(blockContainer: BlockContainer, cursorPoint: Point, isMouseDragged: boolean, isBehind?: boolean, isInline?: boolean): ShapeInfo {
        let isInShape: boolean = false;
        let isInShapeBorder: boolean = false;
        let floatElement: ShapeBase;
        let selectionInShape: boolean = this.selection.isInShape;
        let isMouseDraggedInShape: boolean = isMouseDragged && selectionInShape;
        if (blockContainer.floatingElements.length > 0) {
            let page: Page = this.currentPage;
            /* eslint-disable */
            if (!isInline) {
                blockContainer.floatingElements.sort(function (a, b) {
                    if (a instanceof TableWidget || b instanceof TableWidget) {
                        return 0;
                    } else {
                        return a.zOrderPosition - b.zOrderPosition;
                    }
                });
            }
            if (isMouseDraggedInShape) {
                let textFrame: TextFrame = this.owner.selectionModule.getCurrentTextFrame();
                if (textFrame) {
                    floatElement = textFrame.containerShape as ShapeElementBox;
                    isInShape = true;
                }
            } else {
                for (let i: number = blockContainer.floatingElements.length - 1; i >= 0; i--) {
                    if (blockContainer.floatingElements[i] instanceof TableWidget
                        || (!isNullOrUndefined(isBehind) && isBehind ? (blockContainer.floatingElements[i] as ShapeBase).textWrappingStyle !== 'Behind' : (blockContainer.floatingElements[i] as ShapeBase).textWrappingStyle === 'Behind') || (isInline && (blockContainer.floatingElements[i] as ShapeBase).textWrappingStyle !== 'Inline')) {
                        continue;
                    }
                    floatElement = blockContainer.floatingElements[i] as ShapeBase;
                    let marginTop: number = floatElement.margin.top;
                    if (floatElement.textWrappingStyle === 'Inline') {
                        marginTop = 0;
                    }
                    if (cursorPoint.x < floatElement.x + floatElement.margin.left + floatElement.width &&
                        cursorPoint.x > floatElement.x && cursorPoint.y < floatElement.y + marginTop +
                        floatElement.height && cursorPoint.y > floatElement.y) {
                        isInShape = true;
                        if (this.isInShapeBorder(floatElement, cursorPoint)) {
                            isInShapeBorder = true;
                        }
                        break;
                    }
                }
                if (isMouseDragged && !selectionInShape) {
                    isInShape = false;
                }
            }
        }
        return {
            'element': floatElement,
            'caretPosition': cursorPoint,
            'isShapeSelected': isInShape,
            'isInShapeBorder': isInShapeBorder
        }
    }
    public isBlockInHeader(block: Widget): boolean {
        while (!(block.containerWidget instanceof HeaderFooterWidget)) {
            if (!block.containerWidget) {
                return false;
            }
            block = block.containerWidget as BlockWidget;
            if (block instanceof TextFrame) {
                block = block.containerShape.paragraph;
            }
        }
        return (block.containerWidget as HeaderFooterWidget).headerFooterType.indexOf('Header') !== -1;
    }
    public clearSelectionHighlight(): void {
        let canClear: boolean = true;
        canClear = (!this.isControlPressed || !this.isMouseDown);
        // if (this.owner.selection.selectionRanges.length > 0 && canClear) {
        if (this.owner.selectionModule.clearSelectionHighlightInSelectedWidgets()) {
            this.selectionContext.clearRect(0, 0, this.owner.docxRenderer.selectionCanvas.width, this.owner.docxRenderer.selectionCanvas.height);
        }
        // } else if (!isNullOrUndefined(this.owner.selection.currentSelectionRange) && this.isMouseDown) {
        //     this.owner.selection.currentSelectionRange.clearSelectionHighlight();
        // }
        //this.renderVisiblePages();
    }
    /**
     * Fired on keyup event.
     * 
     * @private
     * @param {KeyboardEvent} event - Specifies keyboard event.
     * @returns {void}
     */
    public onKeyUpInternal = (event: KeyboardEvent): void => {
        if (Browser.isDevice && (event.target as HTMLElement) === this.editableDiv) {
            if (window.getSelection().anchorOffset !== this.prefix.length) {
                this.selection.setEditableDivCaretPosition(this.editableDiv.innerText.length);
            }
        }
        const key: number = HelperMethods.getLegacyKeyCode(event);
        if (event.ctrlKey || key === 17) {
            this.isControlPressed = false;
        }
    }
    /**
     * Fired on keyup event.
     * 
     * @private
     * @param {KeyboardEvent} event - Specifies keyboard event.
     * @returns {void}
     */
    public onViewerKeyUpInternal = (event: KeyboardEvent): void => {
        let key: number = HelperMethods.getLegacyKeyCode(event);
        let shift: boolean = event.shiftKey ? event.shiftKey : ((key === 16) ? true : false);
        if (shift && (key >= 33 && key <= 40)) {
            this.isKeySelection = true;
        }
        if (this.isKeySelection && shift && key === 16) {
            this.owner.fireSelectionChange();
            this.isKeySelection = false;
        }
    }
    /**
     * Fired on keydown.
     * 
     * @private
     * @param {KeyboardEvent} event - Specifies keyboard event.
     * @returns {void}
     */
    public onKeyDownInternal = (event: KeyboardEvent): void => {
        const pasteElement: HTMLElement = !isNullOrUndefined(this.selection) && !isNullOrUndefined(this.selection.pasteElement) ? this.selection.pasteElement : undefined;
        if (!isNullOrUndefined(event.target) && (event.target as HTMLElement) !== this.editableDiv && (event.target as HTMLElement) !== pasteElement
            && (event.target as HTMLElement).id !== this.owner.containerId + '_iconsplitbtn') {
            return;
        }
        this.owner.focusIn();
        let isHandled: boolean = false;
        let canSkipScrollbarUpdate: boolean = false;
        let keyEventArgs: DocumentEditorKeyDownEventArgs = { 'event': event, 'isHandled': false, source: this.owner };
        this.owner.trigger(keyDownEvent, keyEventArgs);
        if (keyEventArgs.isHandled) {
            return;
        }
        let key: number = HelperMethods.getLegacyKeyCode(event);
        let ctrl: boolean = (event.ctrlKey || event.metaKey) ? true : ((key === 17) ? true : false); // ctrl detection       
        let shift: boolean = event.shiftKey ? event.shiftKey : ((key === 16) ? true : false); // Shift Key detection        
        let alt: boolean = event.altKey ? event.altKey : ((key === 18) ? true : false); // alt key detection
        if (ctrl && !shift && !alt) {
            switch (key) {
                case 80:
                    event.preventDefault();
                    this.owner.print();
                    isHandled = true;
                    break;
                case 83:
                    event.preventDefault();
                    this.owner.save(this.owner.documentName === '' ? 'sample' : this.owner.documentName, 'Sfdt');
                    isHandled = true;
                    break;
            }
        }
        if (key !== 8 && key !== 46 && !isNullOrUndefined(this.owner.editor) && this.selection.checkContentControlLocked()) {
            this.owner.editorModule.insertContentControlPlaceholder();
        }
        if (!isHandled && !isNullOrUndefined(this.selection)) {
            this.selection.caret.classList.remove("e-de-cursor-animation");
            this.isSpellCheckPending = true;
            canSkipScrollbarUpdate = true;
            this.selection.onKeyDownInternal(event, ctrl, shift, alt);
        }
        if (!isNullOrUndefined(this.owner.documentHelper) && this.owner.documentHelper.docxRenderer.contentControlCollection.length > 0 && !canSkipScrollbarUpdate) {
            //Need to work on these
            this.clearContent();
            this.owner.documentHelper.viewer.updateScrollBars();
        }
        if (isHandled) {
            event.preventDefault();
        }
        this.timer = setTimeout((): void => {
            if (!this.isScrollHandler && !isNullOrUndefined(this.owner) && this.owner.isSpellCheck && !canSkipScrollbarUpdate) {
                this.isScrollToSpellCheck = true;
                this.owner.viewer.updateScrollBars();
            }
        }, 100);
        if (!isNullOrUndefined(this.selection) && !this.selection.caret.classList.contains("e-de-cursor-animation")) {
            this.selection.caret.classList.add("e-de-cursor-animation");
        }
        if (!isNullOrUndefined(this.owner.selection)) {
            if (this.owner.selection.currentContentControl instanceof ContentControl && this.owner.selection.currentContentControl.contentControlProperties.type == 'Picture') {
                this.owner.renderPictureContentControlElement(this.owner, true, false, this.owner.picturePositionY);
            }
            else {
                this.owner.renderPictureContentControlElement(this.owner, false, false);
            }
        }
    }

    /**
     * @private
     */
    public isEmptyShape(shape: ShapeInfo): boolean {
        let isEmpty: boolean = true;
        if (shape.element instanceof ImageElementBox) {
            return isEmpty;
        }
        if (shape.element instanceof GroupShapeElementBox) {
            var childShape = undefined;
            for (var j = 0; j < shape.element.childWidgets.length; j++) {
                var childShapeElement = shape.element.childWidgets[j];
                if ((shape.caretPosition.x < childShapeElement.x + childShapeElement.margin.left + childShapeElement.width &&
                    shape.caretPosition.x > childShapeElement.x && shape.caretPosition.y < childShapeElement.y + childShapeElement.margin.top +
                    childShapeElement.height && shape.caretPosition.y > childShapeElement.y)) {
                    childShape = childShapeElement;
                    break;
                }
            }
            if (childShape instanceof GroupShapeElementBox) {
                const nestedShapeInfo: ShapeInfo = { 'element': childShape, 'caretPosition': shape.caretPosition, 'isShapeSelected': shape.isShapeSelected, 'isInShapeBorder': shape.isInShapeBorder }
                return this.isEmptyShape(nestedShapeInfo);
            }
            if (isNullOrUndefined(childShape)) {
                return true;
            }
            if (shape.element.childWidgets.length === 0 || isNullOrUndefined(childShape.textFrame) || childShape.textFrame.childWidgets.length === 0) {
                return isEmpty;
            } else {
                return false;
            }
        }
        let textFrame: TextFrame = (shape.element as ShapeElementBox).textFrame;
        if (textFrame.childWidgets.length === 0) {
            return isEmpty;
        } else {
            return false;
        }
    }
    /**
     * Destroys the internal objects maintained for control.
     * 
     * @returns {void}
     */
    public destroy(): void {
        // Clear the timeouts from the previous document load before destroying the control
        if(Object.keys(this.scheduledTimeouts).length !== 0) {
            this.clearScheduledTimeouts(this.currentDocumentLoadId);
        }
        if (!isNullOrUndefined(this.owner)) {
            this.unWireEvent();
        }
        if (this.vRuler) {
            this.vRuler.childNodes.forEach((element: HTMLElement) => {
                this.vRuler.removeChild(element);
                element = null;
            });
            this.vRuler.innerHTML = '';
            this.vRuler.remove();
            this.vRuler = null;
        }
        if (this.hRuler) {
            this.hRuler.childNodes.forEach((element: HTMLElement) => {
                this.hRuler.removeChild(element);
                element = null;
            });
            this.hRuler.innerHTML = '';
            this.hRuler.remove();
            this.hRuler = null;
        }
        if (this.markIndicator) {
            this.markIndicator.remove();
        }

        if (this.formFillPopup) {
            this.formFillPopup.destroy();
            this.formFillPopup = undefined;
        }
        if (this.contentDropDown) {
            this.contentDropDown.destroy();
            this.contentDropDown = undefined;
        }
        this.L10n = undefined;
        this.currentPage = undefined;
        this.selectionStartPageIn = undefined;
        this.selectionEndPageIn = undefined;

        this.cachedPages = [];
        this.cachedPages = undefined;
        this.compositionEnd = undefined;
        this.compositionStart = undefined;
        this.compositionUpdated = undefined;
        this.userCollection = [];
        this.userCollection = undefined;
        if (this.restrictEditingPane) {
            this.restrictEditingPane.destroy();
            this.restrictEditingPane = undefined;
        }
        if (this.owner && this.owner.editorModule) {
            this.owner.editorModule.destroyLockedRegionAlert();
        }
        if (this.owner && this.owner.docxRenderer) {
            if (!isNullOrUndefined(this.owner.docxRenderer.render)) {
                this.owner.docxRenderer.render.destroy();
            }
            this.owner.docxRenderer.render = undefined;
        }
        if (this.dialogInternal) {
            this.dialogInternal.destroy();
        }
        this.dialogInternal = undefined;
        if (this.dialogInternal2) {
            this.dialogInternal2.destroy();
            this.dialogInternal2 = undefined;
        }
        if (this.dialogInternal3) {
            this.dialogInternal3.destroy();
            this.dialogInternal3 = undefined;
        }
        if (this.dialogTarget1 && this.dialogTarget1.parentElement) {
            this.dialogTarget1.parentElement.removeChild(this.dialogTarget1);
        }
        this.dialogTarget1 = undefined;
        if (this.dialogTarget2 && this.dialogTarget2.parentElement) {
            this.dialogTarget2.parentElement.removeChild(this.dialogTarget2);
        }
        this.dialogTarget2 = undefined;
        if (this.dialogTarget3 && this.dialogTarget3.parentElement) {
            this.dialogTarget3.parentElement.removeChild(this.dialogTarget3);
        }
        this.dialogTarget3 = undefined;
        if (!isNullOrUndefined(this.touchStart)) {
            this.touchStart.innerHTML = '';
            if (!isNullOrUndefined(this.touchStart.parentElement)) {
                this.touchStart.parentElement.removeChild(this.touchStart);
            }
        }
        this.touchStart = undefined;
        if (!isNullOrUndefined(this.touchEnd)) {
            this.touchEnd.innerHTML = '';
            if (!isNullOrUndefined(this.touchEnd.parentElement)) {
                this.touchEnd.parentElement.removeChild(this.touchEnd);
            }
        }
        this.touchEnd = undefined;
        if (this.owner && this.owner.docxRenderer) {
            if (!isNullOrUndefined(this.owner.docxRenderer.containerCanvasIn)) {
                this.owner.docxRenderer.containerCanvasIn.innerHTML = '';
                if (!isNullOrUndefined(this.owner.docxRenderer.containerCanvasIn.parentElement)) {
                    this.owner.docxRenderer.containerCanvasIn.parentElement.removeChild(this.owner.docxRenderer.containerCanvasIn);
                }
            }
            this.owner.docxRenderer.containerCanvasIn = undefined;
            if (!isNullOrUndefined(this.owner.docxRenderer.selectionCanvasIn)) {
                this.owner.docxRenderer.selectionCanvasIn.innerHTML = '';
                if (!isNullOrUndefined(this.owner.docxRenderer.selectionCanvasIn.parentElement)) {
                    this.owner.docxRenderer.selectionCanvasIn.parentElement.removeChild(this.owner.docxRenderer.selectionCanvasIn);
                }
            }
            this.owner.docxRenderer.selectionCanvasIn = undefined;
        }
        if (!isNullOrUndefined(this.editableDiv)) {
            this.editableDiv.innerHTML = '';
            if (!isNullOrUndefined(this.editableDiv.parentElement)) {
                this.editableDiv.parentElement.removeChild(this.editableDiv);
            }
        }
        this.editableDiv = undefined;
        if (this.owner && this.owner.docxRenderer) {
            if (!isNullOrUndefined(this.owner.docxRenderer.pageContainer)) {
                this.owner.docxRenderer.pageContainer.innerHTML = '';
                if (!isNullOrUndefined(this.owner.docxRenderer.pageContainer.parentElement)) {
                    this.owner.docxRenderer.pageContainer.parentElement.removeChild(this.owner.docxRenderer.pageContainer);
                }
            }
            this.owner.docxRenderer.pageContainer = undefined;
        }
        if (!isNullOrUndefined(this.viewerContainer)) {
            this.viewerContainer.innerHTML = '';
            if (!isNullOrUndefined(this.viewerContainer.parentElement)) {
                this.viewerContainer.parentElement.removeChild(this.viewerContainer);
            }
            
        }
        if(!isNullOrUndefined(this.iframe)){
            this.iframe.innerHTML = '';
            if (!isNullOrUndefined(this.iframe.parentElement)) {
                this.iframe.parentElement.removeChild(this.iframe);
            }
            this.iframe = undefined;
        }
        if (this.optionsPaneContainer) {
            this.optionsPaneContainer.innerHTML = '';
            if (!isNullOrUndefined(this.optionsPaneContainer.parentElement)) {
                this.optionsPaneContainer.parentElement.removeChild(this.optionsPaneContainer);
            }
        }
        this.optionsPaneContainer = undefined;
        this.mouseDownOffset = undefined;
        this.viewerContainer = undefined;
        this.currentPage = undefined;
        this.selectionStartPageIn = undefined;
        this.selectionEndPageIn = undefined;
        this.currentSelectedCommentInternal = undefined;
        this.currentSelectedRevisionInternal = undefined;
        this.owner = undefined;
        this.currentDocumentLoadId = 0;
    }
    /**
     * Un-Wires events and methods
     * 
     * @returns {void}
     */
    private unWireEvent(): void {
        this.viewerContainer.removeEventListener('scroll', this.scrollHandler);
        this.viewerContainer.removeEventListener('mousedown', this.onMouseDownInternal);
        this.viewerContainer.removeEventListener('mousemove', this.onMouseMoveInternal);
        if (!Browser.isDevice) {
            this.editableDiv.removeEventListener('keypress', this.onKeyPressInternal);
            if (Browser.info.name === 'chrome') {
                this.editableDiv.removeEventListener('textInput', this.onTextInput);
            }
        } else {
            this.editableDiv.removeEventListener('input', this.onTextInputInternal);
        }
        this.editableDiv.removeEventListener('paste', this.onPaste);
        this.viewerContainer.removeEventListener('contextmenu', this.onContextMenu);
        this.editableDiv.removeEventListener('blur', this.onFocusOut);
        this.editableDiv.removeEventListener('keydown', this.onKeyDownInternal);
        this.editableDiv.removeEventListener('keyup', this.onViewerKeyUpInternal);
        this.editableDiv.removeEventListener('compositionstart', this.compositionStart);
        this.editableDiv.removeEventListener('compositionupdate', this.compositionUpdated);
        this.editableDiv.removeEventListener('compositionend', this.compositionEnd);
        this.viewerContainer.removeEventListener('mouseup', this.onMouseUpInternal);
        if (!isNullOrUndefined(this.iframe)) {
            this.iframe.removeEventListener('load', this.onIframeLoad);
        }
        this.viewerContainer.removeEventListener('dblclick', this.onDoubleTap);
        window.removeEventListener('resize', this.onWindowResize);
        window.removeEventListener('keyup', this.onKeyUpInternal);
        window.removeEventListener('mouseup', this.onImageResizer);
        window.removeEventListener('touchend', this.onImageResizer);
        window.removeEventListener('copy', this.onCopy);
        window.removeEventListener("mousemove", this.onWindowMouseMoveInternal);
        if (navigator !== undefined && navigator.userAgent.match('Firefox')) {
            this.viewerContainer.removeEventListener('DOMMouseScroll', this.zoomModule.onMouseWheelInternal);
        }
        this.viewerContainer.removeEventListener('mousewheel', this.zoomModule.onMouseWheelInternal);
    }

    /**
     * Applies the Format Painter cursor on the viewer and the page canvases.
     * The canvas is the hit target, so a cursor set only on the viewer never shows.
     *
     * @param {boolean} overText - True when the pointer is over a text line.
     * @returns {void}
     * @private
     */
    public applyFormatPainterCursor(overText: boolean): void {
        // The painter owns the glyph. Building it here would touch the DOM while
        // this module loads, before document.body exists.
        if (!isNullOrUndefined(this.selection) && !isNullOrUndefined(this.selection.formatPainterModule)) {
            this.selection.formatPainterModule.ensureCursor();
        }
        const cursor: string = overText ? this.formatPainterTextCursor : this.formatPainterCursor;
        const targets: HTMLElement[] = [this.viewerContainer, this.docxRenderer.pageContainer, this.docxRenderer.containerCanvasIn, this.docxRenderer.selectionCanvasIn];
        for (let i: number = 0; i < targets.length; i++) {
            if (!isNullOrUndefined(targets[i])) {
                targets[i].style.cursor = cursor;
            }
        }
    }
    /**
     * Clears the Format Painter cursor from the viewer and the page canvases.
     *
     * @returns {void}
     * @private
     */
    public clearFormatPainterCursor(): void {
        if (!isNullOrUndefined(this.viewerContainer)) {
            this.viewerContainer.style.cursor = 'text';
        }
        const canvases: HTMLElement[] = [this.docxRenderer.pageContainer, this.docxRenderer.containerCanvasIn, this.docxRenderer.selectionCanvasIn];
        for (let i: number = 0; i < canvases.length; i++) {
            if (!isNullOrUndefined(canvases[i])) {
                canvases[i].style.cursor = '';
            }
        }
    }
    public updateCursor(event: MouseEvent): void {
        let hyperlinkField: FieldElementBox = undefined;
        let footnoteElement: FootnoteElementBox = undefined;
        let div: HTMLDivElement = this.viewerContainer as HTMLDivElement;
        let point: Point = new Point(event.offsetX, event.offsetY);
        let touchPoint: Point = this.owner.viewer.findFocusedPage(point, true);
        let widget: LineWidget = this.getLineWidget(touchPoint);
        let widgetInfo: TextPositionInfo;
        let left: number;
        let top: number = 0;
        let editor: Editor = !this.owner.isReadOnlyMode ? this.owner.editorModule : undefined;
        let isRowResize: boolean = editor ? editor.tableResize.isInRowResizerArea(touchPoint) : false;
        let isCellResize: boolean = editor ? editor.tableResize.isInCellResizerArea(touchPoint) : false;
        let floatItemInfo: ShapeInfo = this.selection.checkAllFloatingElements(widget, touchPoint);
        let resizePosition: string = '';
        if (this.owner.enableImageResizerMode) {
            let resizeObj: ImagePointInfo = this.owner.imageResizerModule.getImagePoint(touchPoint);
            this.owner.imageResizerModule.selectedResizeElement = resizeObj.selectedElement;
            resizePosition = resizeObj.resizePosition;
        }
        let lineLeft: number = 0;
        let formField: FieldElementBox = undefined;
        let referenceField: FieldElementBox = undefined;
        let isInInline: boolean = this.checkPointIsInLine(widget, touchPoint);
        if (!isNullOrUndefined(widget)) {
            lineLeft = this.selection.getLineStartLeft(widget);
            hyperlinkField = this.selection.getHyperLinkFieldInCurrentSelection(widget, touchPoint);

            if (isNullOrUndefined(hyperlinkField)) {
                formField = this.selection.getHyperLinkFieldInCurrentSelection(widget, touchPoint, true);
            }
            if (!isNullOrUndefined(hyperlinkField)) {
                let code: string = this.selection.getFieldCode(hyperlinkField);
                if (code.toLowerCase().indexOf('ref ') === 0 && !code.match('\\h')) {
                    hyperlinkField = undefined;
                }
            }
            widgetInfo = this.selection.updateTextPositionIn(widget, undefined, 0, touchPoint, true);
            left = this.selection.getLeft(widget);
            top = this.selection.getTop(widget);
            if (isNullOrUndefined(hyperlinkField) && !isNullOrUndefined(formField) && this.docxRenderer.isDocumentProtected &&
                this.docxRenderer.protectionType === 'FormFieldsOnly' && !this.isFormFilling) {
                this.selection.setHyperlinkContentToToolTip(formField, widget, touchPoint.x, true);
            } else {
                this.selection.setHyperlinkContentToToolTip(hyperlinkField, widget, touchPoint.x, false);
            }
            if (formField) {
                let isInlineFormFillMode: boolean = (formField.formFieldData instanceof TextFormField) && formField.formFieldData.type === 'Text';
                if (this.owner.documentEditorSettings.formFieldSettings.formFillingMode === 'Inline' && isInlineFormFillMode) {
                    //Update text cursor in text form field.
                    formField = undefined;
                }
            }
            if (this.owner.enableLockAndEdit) {
                let isLocked: boolean = false;
                let block: BlockWidget = widget.paragraph;
                if (block.isInsideTable) {
                    block = this.owner.docxRenderer.layout.getParentTable(block);
                }
                if (block.locked && block.lockedBy !== this.owner.currentUser) {
                    isLocked = true;
                }
                let sectionFormat: WSectionFormat = widget.paragraph.bodyWidget.sectionFormat;
                let pageWidth: number = sectionFormat.pageWidth - sectionFormat.rightMargin - sectionFormat.leftMargin;
                pageWidth = HelperMethods.convertPointToPixel(pageWidth) * this.zoomFactor;
                if (this.viewer instanceof WebLayoutViewer) {
                    pageWidth = (this.visibleBounds.width - (this.viewer.padding.right * 5)) / this.zoomFactor;
                }
                if (isLocked && touchPoint.x >= lineLeft && touchPoint.x < lineLeft + pageWidth) {
                    this.selection.setLockInfoTooptip(widget, touchPoint.x, block.lockedBy);
                } else {
                    this.selection.setLockInfoTooptip(undefined, touchPoint.x, '');
                }
            }
        }
        if (!isNullOrUndefined(widget)) {
            if (isNullOrUndefined(footnoteElement) && this.owner.layoutType == 'Pages') {
                footnoteElement = this.selection.getFootNoteElementInCurrentSelection(widget, touchPoint)
                if (footnoteElement instanceof FootnoteElementBox) {
                    this.selection.setFootnoteContentToToolTip(footnoteElement, widget, touchPoint.x);
                }
            }
        }
        let isCtrlkeyPressed: boolean = this.isIosDevice ? event.metaKey : event.ctrlKey;
        // Format Painter stays active, but the cursor still follows the hit target:
        // I-beam plus the theme glyph over a text line, arrow plus the glyph elsewhere.
        // Apply even when no line widget is hit, otherwise the default cursor remains.
        // The page canvas is the hit target and keeps its own cursor, so set both.
        if (!isNullOrUndefined(this.selection) && !isNullOrUndefined(this.selection.formatPainterModule)
            && this.selection.formatPainterModule.isActive) {
            const overText: boolean = !isNullOrUndefined(widget)
                && touchPoint.x >= lineLeft && touchPoint.y >= top && touchPoint.y <= top + widget.height;
            this.applyFormatPainterCursor(overText);
            return;
        }
        if ((!isNullOrUndefined(hyperlinkField) && (isCtrlkeyPressed &&
            this.owner.useCtrlClickToFollowHyperlink || !this.owner.useCtrlClickToFollowHyperlink)) || formField) {
            if (!isNullOrUndefined(formField)) {
                if (this.isFormFillProtectedMode) {
                    div.style.cursor = 'default';
                }
            } else {
                div.style.cursor = 'pointer';
            }
            return;
        } else if (touchPoint.x >= lineLeft &&
            event.offsetX < (this.visibleBounds.width - (this.visibleBounds.width - this.viewerContainer.clientWidth)) &&
            event.offsetY < (this.visibleBounds.height - (this.visibleBounds.height - this.viewerContainer.clientHeight))) {
            if (this.selection.isEmpty) {
                div.style.cursor = 'text';
            } else {
                div.style.cursor = this.selection.checkCursorIsInSelection(widget, touchPoint) ? 'default' : 'text';
            }
        } else {
            div.style.cursor = 'default';
        }

        if (!isNullOrUndefined(resizePosition) && resizePosition !== '') {
            if (!this.owner.imageResizerModule.isShapeResize || this.owner.imageResizerModule.isShapeResize && resizePosition !== 'move') {
                div.style.cursor = resizePosition;
            }
        } else if (!isNullOrUndefined(widgetInfo) && widgetInfo.isImageSelected && left < touchPoint.x && top < touchPoint.y &&
            left + widget.width > touchPoint.x && top + widget.height > touchPoint.y) {
            div.style.cursor = 'move';
        }
        if (isRowResize) {
            div.style.cursor = 'row-resize';
        } else if (isCellResize) {
            div.style.cursor = 'col-resize';
        }
        // currently we doesn't provide drag support for shapes, so we commented this line.
        // if (floatItemInfo.isInShapeBorder && !isInInline) {
        //     div.style.cursor = 'all-scroll';
        // }
    }
    /**
     * @private
     */
    public updateDialogTabHeight(dialogElement: HTMLElement, targetElement: HTMLElement): number {
        const header: HTMLElement = dialogElement.getElementsByClassName('e-dlg-header-content')[0] as HTMLElement;
        const contentElement: HTMLElement = dialogElement.getElementsByClassName('e-dlg-content')[0] as HTMLElement;
        const footer: HTMLElement = dialogElement.getElementsByClassName('e-footer-content')[0] as HTMLElement;
        const contentStyle: CSSStyleDeclaration = getComputedStyle(contentElement);
        const dialogStyle: CSSStyleDeclaration = getComputedStyle(dialogElement);
        const paddingTop: number = parseInt(contentStyle.paddingTop, 10);
        const paddingBottom: number = parseInt(contentStyle.paddingBottom, 10);
        const paddingVertical: number = (isNaN(paddingTop) ? 0 : paddingTop) + (isNaN(paddingBottom) ? 0 : paddingBottom);
        const borderTop: number = parseInt(dialogStyle.borderTop, 10);
        const borderBottom: number = parseInt(dialogStyle.borderBottom, 10);
        const borderVertical: number = (isNaN(borderTop) ? 0 : borderTop) + (isNaN(borderBottom) ? 0 : borderBottom);
        const contentHeight: number = dialogElement.offsetHeight - (header.offsetHeight + footer.offsetHeight + paddingVertical + borderVertical);
        targetElement.style.height = contentHeight + 'px';
        const paddingLeft: number = parseInt(contentStyle.paddingLeft, 10);
        const paddingRight: number = parseInt(contentStyle.paddingRight, 10);
        const paddingHorizontal: number = (isNaN(paddingLeft) ? 0 : paddingLeft) + (isNaN(paddingRight) ? 0 : paddingRight);
        const borderLeft: number = parseInt(dialogStyle.borderLeft, 10);
        const borderRight: number = parseInt(dialogStyle.borderRight, 10);
        const borderHorizontal: number = (isNaN(borderLeft) ? 0 : borderLeft) + (isNaN(borderRight) ? 0 : borderRight);
        const contentWidth: number = dialogElement.offsetWidth - (paddingHorizontal + borderHorizontal);
        return contentWidth;
    }
    /**
     * @private
     */
    public isPageInVisibleBound(page: Page, pageTop: number): boolean {
        let height: number = this.visibleBounds.height;
        let vertical: number = this.viewerContainer.scrollTop;
        let pageH: number = page.boundingRectangle.height * this.zoomFactor;
        let isTopFit: boolean = pageTop >= vertical && pageTop <= vertical + height;
        let isBottomFit: boolean = pageTop + pageH >= vertical && pageTop + pageH <= vertical + height;
        let isMiddleFit: boolean = pageTop <= vertical && pageTop + pageH >= vertical + height;
        return isTopFit || isBottomFit || isMiddleFit;
    }
}