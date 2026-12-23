/* eslint-disable */
import { PageFitType, Point, Page, Rect, Padding, DocxRenderer, PageLayoutHelper } from '@syncfusion/ej2-docx-renderer';
import { DocumentEditor } from '../../document-editor';
import { BodyWidget, TableWidget } from '@syncfusion/ej2-docx-renderer';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { CanvasInfo, CaretHeightInfo, DocumentHelper, HelperMethods, PageInfo } from '../index';

/**
 * @private
 */
export abstract class LayoutViewer {
    public owner: DocumentEditor;
    /**
     * @private
     */
    public get containerTop(): number {
        return this.owner && this.owner.docxRenderer && this.owner.docxRenderer.viewer ?
        this.owner.docxRenderer.viewer.containerTop: 0;
    }
    /**
     * @private
     */
    public set containerTop(value: number) {
        if(this.owner && this.owner.docxRenderer && this.owner.docxRenderer.viewer) {
            this.owner.docxRenderer.viewer.containerTop = value
        }
    }
    /**
     * @private
     */
    public get containerWidth(): number {
        return this.owner && this.owner.docxRenderer && this.owner.docxRenderer.viewer ?
        this.owner.docxRenderer.viewer.containerWidth: 0;
    }
    /**
     * @private
     */
    public set containerWidth(value: number) {
        if(this.owner && this.owner.docxRenderer && this.owner.docxRenderer.viewer) {
            this.owner.docxRenderer.viewer.containerWidth = value
        }
    }
    /**
     * @private
     */
    public get containerLeft(): number {
        return this.owner && this.owner.docxRenderer && this.owner.docxRenderer.viewer ?
        this.owner.docxRenderer.viewer.containerLeft: 0;
    }
    /**
     * @private
     */
    public set containerLeft(value: number) {
        if(this.owner && this.owner.docxRenderer && this.owner.docxRenderer.viewer) {
            this.owner.docxRenderer.viewer.containerLeft = value
        }
    }

    constructor(owner: DocumentEditor) {
        this.owner = owner;
    }
    get documentHelper(): DocumentHelper {
        return this.owner ? this.owner.documentHelper : undefined;
    }
    /**
     * @private
     */
    public get visiblePages(): Page[] {
        return this.owner && this.owner.docxRenderer ? this.owner.docxRenderer.viewer.visiblePages : [];
    }

    public set visiblePages(value: Page[]) {
        if (this.owner && this.owner.docxRenderer) {
            this.owner.docxRenderer.viewer.visiblePages = value;
        }
    }
    /**
     * @private
     */
    private pageFitTypeIn: PageFitType = 'None';
    /**
     * Gets or sets page fit type.
     * @private
     */
    get pageFitType(): PageFitType {
        return this.pageFitTypeIn;
    }
    set pageFitType(value: PageFitType) {
        this.pageFitTypeIn = value;
        this.onPageFitTypeChanged(this.pageFitTypeIn);
    }


    get pageGap(): number {
        return this.owner && this.owner.docxRenderer && this.owner.docxRenderer.viewer ? this.owner.docxRenderer.viewer.pageGap : 0;
    }
    /**
     * @private
     */
    public zoomType: PageFitType = 'None';

    public findFocusedPage(currentPoint: Point, updateCurrentPage: boolean, updateHeaderFooterPage?: boolean, ispageUpAndDown?: boolean): Point {
        let point: Point = new Point(currentPoint.x, currentPoint.y);
        point.x += this.documentHelper.viewerContainer.scrollLeft;
        point.y += this.documentHelper.viewerContainer.scrollTop;
        for (let i: number = 0; i < this.documentHelper.owner.docxRenderer.pages.length; i++) {
            let page: Page = this.documentHelper.owner.docxRenderer.pages[i];
            let pageTop: number = (page.boundingRectangle.y - this.pageGap * (i + 1)) * this.documentHelper.zoomFactor + this.pageGap * (i + 1);
            let pageHeight: number = (page.boundingRectangle.height * this.documentHelper.zoomFactor) + this.pageGap;
            let pageLeft: number = page.boundingRectangle.x;
            let pageRight: number;
            if (this instanceof PageLayoutViewer) {
                pageRight = ((page.boundingRectangle.right - pageLeft) * this.documentHelper.zoomFactor) + pageLeft;
            } else {
                pageRight = page.boundingRectangle.right + pageLeft;
            }
            if (pageTop <= point.y && pageTop + pageHeight >= point.y) {
                if (updateCurrentPage) {
                    this.documentHelper.currentPage = page;
                    if(updateHeaderFooterPage) {
                        if (!isNullOrUndefined(page.headerWidget)) {
                            page.headerWidget.page = page;
                        }
                        if (!isNullOrUndefined(page.footerWidget)) {
                            page.footerWidget.page = page;
                        }
                    }
                }
                point.y = (point.y - (pageTop)) / this.documentHelper.zoomFactor;
                if (point.x > pageRight) {
                    point.x = page.boundingRectangle.right;
                } else if (point.x < pageLeft) {
                    point.x = 0;
                } else {
                    point.x = (point.x - pageLeft) / this.documentHelper.zoomFactor;
                }
                if (ispageUpAndDown && page.bodyWidgets.length > 0 && page.bodyWidgets[0].childWidgets.length > 0) {
                    const widget = page.bodyWidgets[0].childWidgets[0] as BodyWidget;
                    if (point.y < widget.y && widget) {
                        this.documentHelper.selection.updateYPointPosition(widget, point);
                    }
                }
                return point;
            }
        }
        return point;
    }

    public getPageHeightAndWidth(height: number, width: number, viewerWidth: number, viewerHeight: number): PageInfo {
        height = 0;
        for (let i: number = 0; i < this.documentHelper.owner.docxRenderer.pages.length; i++) {
            height = height + this.documentHelper.owner.docxRenderer.pages[i].boundingRectangle.height;
        }
        width = 0;
        for (let i: number = 0; i < this.documentHelper.owner.docxRenderer.pages.length; i++) {
            if (width < this.documentHelper.owner.docxRenderer.pages[i].boundingRectangle.width) {
                width = this.documentHelper.owner.docxRenderer.pages[i].boundingRectangle.width;
            }
        }
        //this.documentHelper.visibleBoundsIn = new Rect(0, 0, width, height);
        viewerWidth = this.documentHelper.visibleBounds.width;
        viewerHeight = this.documentHelper.visibleBounds.height;
        return {
            'height': height,
            'width': width,
            'viewerWidth': viewerWidth,
            'viewerHeight': viewerHeight
        };
    }
    public renderVisiblePages(): void {
        if (isNullOrUndefined(this.visiblePages) || this.visiblePages.length < 1) {
            return;
        }
        this.documentHelper.clearContent();
        for (let i: number = 0; i < this.visiblePages.length; i++) {
            let page: Page = this.visiblePages[i];
            let width: number = page.boundingRectangle.width * this.documentHelper.zoomFactor;
            let height: number = page.boundingRectangle.height * this.documentHelper.zoomFactor;
            let x: number = page.boundingRectangle.x;
            let y: number = (page.boundingRectangle.y - this.pageGap * (i + 1)) * this.documentHelper.zoomFactor + this.pageGap * (i + 1);
            this.owner.viewer.renderPage(page, x, y, width, height);
        }
    }
    /* eslint-disable  */
    public handleZoom(): void {
        let prevScaleFactor: number = this.documentHelper.preZoomFactor;
        let page: Page = null;
        let verticalHeight: number = 0;
        let scrollToPosition: boolean = false;
        if (this.documentHelper.selection && isNullOrUndefined(this.documentHelper.zoomX && isNullOrUndefined(this.documentHelper.zoomY))) {
            let x: number = 0;
            let y: number = 0;
            let endPage: Page = this.documentHelper.selection.getPage(this.documentHelper.selection.end.currentWidget.paragraph);
            x = (this.documentHelper.visibleBounds.width - endPage.boundingRectangle.width * prevScaleFactor) / 2;
            if (x < 30) {
                x = 30;
            }
            y = endPage.boundingRectangle.y * prevScaleFactor + (this.documentHelper.owner.docxRenderer.pages.indexOf(endPage) + 1) * this.pageGap * (1 - prevScaleFactor);
            let caretInfo: CaretHeightInfo = this.documentHelper.selection.updateCaretSize(this.owner.selectionModule.end, true);
            let topMargin: number = caretInfo.topMargin;
            let caretHeight: number = caretInfo.height;
            x += (this.documentHelper.selection.end.location.x) * prevScaleFactor;
            y += (this.documentHelper.selection.end.location.y + topMargin) * prevScaleFactor;
            if (x >= this.containerLeft && x <= this.documentHelper.visibleBounds.width &&
                y >= this.containerTop && y <= this.containerTop + this.documentHelper.visibleBounds.height) {
                scrollToPosition = true;
            }
        }
        for (let i: number = 0; i < this.documentHelper.owner.docxRenderer.pages.length; i++) {
            verticalHeight = verticalHeight + this.documentHelper.owner.docxRenderer.pages[i].boundingRectangle.height;
        }
        let horizontalWidth: number = 0;
        for (let i: number = 0; i < this.documentHelper.owner.docxRenderer.pages.length; i++) {
            if (horizontalWidth < this.documentHelper.owner.docxRenderer.pages[i].boundingRectangle.width) {
                horizontalWidth = this.documentHelper.owner.docxRenderer.pages[i].boundingRectangle.width;
            }
        }
        let height: number = (verticalHeight * this.documentHelper.zoomFactor + (this.documentHelper.owner.docxRenderer.pages.length + 1) * this.pageGap * (1 - this.documentHelper.zoomFactor)) - this.documentHelper.visibleBounds.height;
        let horWidth: number = horizontalWidth * this.documentHelper.zoomFactor - this.documentHelper.visibleBounds.width;
        if (this.documentHelper.visibleBounds.width - horizontalWidth * this.documentHelper.zoomFactor < 60) {
            horWidth += 60;
        }
        //Update Vertical Scroll bar
        if (height > 0) {
            let value: number = this.containerTop;
            if (this.visiblePages.length > 0) {
                page = this.visiblePages[0];
                let prevPageTop: number = (page.boundingRectangle.y - (page.index + 1) * this.pageGap) * prevScaleFactor + (page.index + 1) * this.pageGap;
                let zoomY: number = this.documentHelper.zoomY;
                if (isNullOrUndefined) {
                    zoomY = this.documentHelper.visibleBounds.height / 2;
                }
                let prevY: number = value + zoomY;
                let pageIndex: number = page.index + 1;
                while (prevY > prevPageTop + (page.boundingRectangle.height * prevScaleFactor)) {
                    pageIndex = page.index + 1;
                    if (pageIndex === this.documentHelper.owner.docxRenderer.pages.length) {
                        break;
                    }
                    page = this.documentHelper.owner.docxRenderer.pages[pageIndex];
                    prevPageTop = (page.boundingRectangle.y - (page.index + 1) * this.pageGap) * prevScaleFactor + (page.index + 1) * this.pageGap;
                }
                let currentY: number = (page.boundingRectangle.y - (page.index + 1) * this.pageGap) * this.documentHelper.zoomFactor + (page.index + 1) * this.pageGap
                    + ((prevY - prevPageTop) < 0 ? prevY - prevPageTop : (prevY - prevPageTop) * (this.documentHelper.zoomFactor / prevScaleFactor));
                value = currentY - zoomY;
                if(pageIndex === 1 && this.documentHelper.zoomFactor > 1){
                    value -= (this.documentHelper.zoomFactor * this.pageGap * pageIndex);
                }
                zoomY = this.documentHelper.visibleBounds.height / 2;
            }
            this.documentHelper.viewerContainer.scrollTop = value;
        } else {
            this.documentHelper.viewerContainer.scrollTop = 0;
        }
        // update Horizontal Scroll Bar
        if (horWidth > 0) {
            let value: number = this.containerLeft;
            if (this.visiblePages.length > 0) {
                if (page === null) {
                    page = this.visiblePages[0];
                }
                let zoomX: number = this.documentHelper.zoomX;
                if (isNullOrUndefined(zoomX)) {
                    zoomX = this.documentHelper.visibleBounds.width / 2;
                }
                let prevValue: number = (page.boundingRectangle.width * prevScaleFactor) / page.boundingRectangle.width;
                let prevX: number = value + zoomX;
                let currentX: number = page.boundingRectangle.x
                    + ((prevX - page.boundingRectangle.x) < 0 ? prevX - page.boundingRectangle.x : (prevX - page.boundingRectangle.x) * (this.documentHelper.zoomFactor / prevValue));
                value = currentX - zoomX;
                zoomX = this.documentHelper.visibleBounds.width / 2;
            }
            this.documentHelper.viewerContainer.scrollLeft = value;
        } else {
            this.documentHelper.viewerContainer.scrollLeft = 0;
        }
        this.updateScrollBars();
        if (scrollToPosition) {
            this.documentHelper.scrollToPosition(this.documentHelper.selection.start, this.documentHelper.selection.end);
            // When ZoomIn/Zoomout using mouse wheel based on the selection scrolltop will be updated. So updating container top also.
            // So that second time position will be updated correctly based on the scroll top..
            this.containerTop = this.documentHelper.viewerContainer.scrollTop;
        }
        if (this instanceof WebLayoutViewer) {
            this.owner.documentHelper.layoutWholeDocument();
        }
    }
    public updateCanvasWidthAndHeight(viewerWidth: number, viewerHeight: number, containerHeight: number, containerWidth: number, width: number, height: number): CanvasInfo {
        if (this instanceof PageLayoutViewer) {
            if (this.documentHelper.visibleBounds.width !== this.documentHelper.viewerContainer.clientWidth) {
                viewerWidth -= (this.documentHelper.visibleBounds.width - this.documentHelper.viewerContainer.clientWidth);
            } else if (containerHeight > viewerHeight) {
                viewerWidth -= this.documentHelper.viewerContainer.offsetWidth - this.documentHelper.viewerContainer.clientWidth;
            }
        } else {
            if (containerHeight > viewerHeight) {
                viewerWidth -= this.documentHelper.scrollbarWidth;
                containerWidth -= this.documentHelper.scrollbarWidth;
            }
        }
        if (containerWidth > viewerWidth) {
            viewerHeight -= this.documentHelper.scrollbarWidth;
        }
        width = containerWidth > viewerWidth ? containerWidth : viewerWidth;
        height = containerHeight > viewerHeight ? containerHeight : viewerHeight;
        if (parseInt(this.owner.docxRenderer.pageContainer.style.width.replace('px', ''), 10) !== width ||
            parseInt(this.owner.docxRenderer.pageContainer.style.height.replace('px', ''), 10) !== width) {
            this.owner.docxRenderer.pageContainer.style.width = width.toString() + 'px';
            this.owner.docxRenderer.pageContainer.style.height = height.toString() + 'px';
        }
        // if (!isNullOrUndefined(this.selection) && !this.selection.isEmpty) {
        //     this.selectionContext.clearRect(0, 0, this.selectionCanvas.width, this.selectionCanvas.height);
        let displayPixelRatio: number = Math.max(1, window.devicePixelRatio || 1);
        if (this.owner.docxRenderer.containerCanvas.width !== Math.floor(viewerWidth * displayPixelRatio)
            || this.owner.docxRenderer.containerCanvas.height !== Math.floor(viewerHeight * displayPixelRatio)) {
            this.owner.docxRenderer.containerCanvas.width = viewerWidth * displayPixelRatio;
            this.owner.docxRenderer.containerCanvas.height = viewerHeight * displayPixelRatio;
            this.owner.docxRenderer.containerCanvas.style.width = viewerWidth + 'px';
            this.owner.docxRenderer.containerCanvas.style.height = viewerHeight + 'px';
            this.documentHelper.containerContext.scale(displayPixelRatio, displayPixelRatio);
            this.owner.docxRenderer.selectionCanvas.width = viewerWidth * displayPixelRatio;
            this.owner.docxRenderer.selectionCanvas.height = viewerHeight * displayPixelRatio;
            this.owner.docxRenderer.selectionCanvas.style.width = viewerWidth + 'px';
            this.owner.docxRenderer.selectionCanvas.style.height = viewerHeight + 'px';
            this.documentHelper.selectionContext.scale(displayPixelRatio, displayPixelRatio);
        }
        return {
            'height': height,
            'width': width,
            'viewerWidth': viewerWidth,
            'viewerHeight': viewerHeight,
            'containerHeight': containerHeight,
            'containerWidth': containerWidth
        };
    }
    public updateScrollBarPosition(containerWidth: number, containerHeight: number, viewerWidth: number, viewerHeight: number, width: number, height: number): void {
        this.owner.viewer.containerTop = this.documentHelper.viewerContainer.scrollTop;
        this.owner.viewer.containerWidth = containerWidth;
        this.owner.docxRenderer.containerCanvas.style.position = 'absolute';
        this.owner.docxRenderer.containerCanvas.style.top = this.owner.viewer.containerTop.toString() + 'px';
        this.owner.docxRenderer.selectionCanvas.style.position = 'absolute';
        this.owner.docxRenderer.selectionCanvas.style.top = this.owner.viewer.containerTop.toString() + 'px';
        this.owner.viewer.containerLeft = this.documentHelper.viewerContainer.scrollLeft;
        this.owner.docxRenderer.containerCanvas.style.left = this.owner.viewer.containerLeft + 'px';
        this.owner.docxRenderer.selectionCanvas.style.left = this.owner.viewer.containerLeft + 'px';
    }
    /**
     * @private
     */
    public abstract renderPage(page: Page, x: number, y: number, width: number, height: number): void;
    /**
     * @private
     */
    public abstract updateScrollBars(): void;
    /**
     * private
     */
    public abstract scrollToPage(pageIndex: number): void;
    /**
     * @private
     */
    public abstract onPageFitTypeChanged(pageFitType: PageFitType): void;

    public destroy(): void {
        this.owner.docxRenderer.viewer.clientArea = undefined;
        this.owner.docxRenderer.viewer.clientActiveArea = undefined;
    }
    /**
     * Disposes the internal objects which are maintained.
     * @private
     */
    public componentDestroy(): void {
        this.owner.docxRenderer.viewer.clientArea = undefined;
        this.owner.docxRenderer.viewer.clientActiveArea = undefined;
        this.owner = undefined;
    }
}
/** 
 * @private
 */
export class PageLayoutViewer extends LayoutViewer {
    private pageLeft: number = 30;
    /**
     * @private
     */
    get pageGap(): number {
        return this.owner.pageGap;
    }
    /**
     * Initialize the constructor of PageLayoutViewer
     */
    constructor(owner: DocumentEditor, docxRenderer: DocxRenderer) {
        super(owner);
        if (isNullOrUndefined(owner) || isNullOrUndefined(owner.element)) {
            return;
        }
        this.owner = owner;
        if (docxRenderer) {
            docxRenderer.viewer = new PageLayoutHelper(docxRenderer);
        }
    }
    public get documentHelper(): DocumentHelper {
        return this.owner.documentHelper;
    }

    public onPageFitTypeChanged(pageFitType: PageFitType): void {
        this.updateScrollBars();
        let width: number = this.documentHelper.visibleBounds.width;
        let height: number = this.documentHelper.visibleBounds.height;
        let section: BodyWidget = this.visiblePages[0].bodyWidgets[0] as BodyWidget;
        let pageWidth: number = HelperMethods.convertPointToPixel(section.sectionFormat.pageWidth);
        let pageHeight: number = HelperMethods.convertPointToPixel(section.sectionFormat.pageHeight);
        switch (pageFitType) {
            case 'FitOnePage':
                if (height > 0 && pageHeight > 0) {
                    let zoomFactor: number = (this.documentHelper.visibleBounds.height - 2 * this.pageGap - (this.pageGap - 2)) / pageHeight;
                    if (zoomFactor === this.documentHelper.zoomFactor) {
                        if (!isNullOrUndefined(this.owner.selectionModule) && !isNullOrUndefined(this.owner.selectionModule.start) &&
                            !isNullOrUndefined(this.owner.selectionModule.end)) {
                            this.documentHelper.scrollToPosition(this.owner.selectionModule.start, this.owner.selectionModule.end);
                        }
                    } else {
                        this.documentHelper.zoomFactor = zoomFactor;
                    }
                }
                break;
            case 'FitPageWidth':
                if (width > 0 && pageWidth > 0) {
                    this.documentHelper.zoomFactor = (this.documentHelper.visibleBounds.width - 80) / pageWidth;
                }
                break;
            default:
                this.documentHelper.zoomFactor = 100 / 100;
                break;
        }
    }

    public scrollToPage(pageIndex: number): void {
        let top: number = 0;
        for (let i: number = 0; i < this.documentHelper.owner.docxRenderer.pages.length; i++) {
            top = (this.documentHelper.owner.docxRenderer.pages[i].boundingRectangle.y * (this.documentHelper.zoomFactor > 1 ? this.documentHelper.zoomFactor : 1)) - (this.pageGap / 2);
            if (i === pageIndex) {
                break;
            }
        }
        this.documentHelper.viewerContainer.scrollTop = top;
        this.updateScrollBars();
    }
    public updateScrollBars(): void {
        // editorModule, not the editor getter: a stale layout timer can call
        // this after enableEditor is set false, and the getter throws
        // "Inject Editor module" in that case.
        if(!isNullOrUndefined(this.owner.editorModule) && this.owner.editorModule.restrictLayout){
            return;
        }
        let updatePositionObj: PageInfo;
        updatePositionObj = this.getPageHeightAndWidth(0, 0, 0, 0);
        let containerWidth: number = (updatePositionObj.width * this.documentHelper.zoomFactor) + (this.pageLeft * 2);
        let containerHeight: number = (updatePositionObj.height * this.documentHelper.zoomFactor) + (this.documentHelper.owner.docxRenderer.pages.length + 1) * this.pageGap;
        let updateObj: CanvasInfo;
        updateObj = this.updateCanvasWidthAndHeight(updatePositionObj.viewerWidth, updatePositionObj.viewerHeight, containerHeight, containerWidth, updatePositionObj.width, updatePositionObj.height);
        containerHeight = updateObj.containerHeight;
        containerWidth = updateObj.containerWidth;
        this.documentHelper.containerContext.globalAlpha = 1;
        this.documentHelper.selectionContext.globalAlpha = 0.4;
        for (let i: number = 0; i < this.documentHelper.owner.docxRenderer.pages.length; i++) {
            let left: number = (updateObj.width - this.documentHelper.owner.docxRenderer.pages[i].boundingRectangle.width * this.documentHelper.zoomFactor) / 2;
            if (left > this.pageLeft) {
                this.documentHelper.owner.docxRenderer.pages[i].boundingRectangle = new Rect(left, this.documentHelper.owner.docxRenderer.pages[i].boundingRectangle.y, this.documentHelper.owner.docxRenderer.pages[i].boundingRectangle.width, this.documentHelper.owner.docxRenderer.pages[i].boundingRectangle.height);
            } else {
                this.documentHelper.owner.docxRenderer.pages[i].boundingRectangle = new Rect(this.pageLeft, this.documentHelper.owner.docxRenderer.pages[i].boundingRectangle.y, this.documentHelper.owner.docxRenderer.pages[i].boundingRectangle.width, this.documentHelper.owner.docxRenderer.pages[i].boundingRectangle.height);
            }
        }
        this.updateScrollBarPosition(containerWidth, containerHeight, updateObj.viewerWidth, updateObj.viewerHeight, updateObj.width, updateObj.height);
        this.updateVisiblePages();
        this.documentHelper.isScrollToSpellCheck = false;
        if (this.documentHelper.owner) {
            let element = this.documentHelper.owner.element.querySelector('#' + "contenticon") as HTMLElement;
            if (element) {
                element.addEventListener('click', this.documentHelper.owner.editor.contentControlDropDownChange.bind(this));
            }
        }
    }
    public updateVisiblePages(): void {
        // Clears the container first.
        this.visiblePages = [];
        for (let i: number = 0; i < this.documentHelper.owner.docxRenderer.pages.length; i++) {
            let page: Page = this.documentHelper.owner.docxRenderer.pages[i];
            let y: number = (page.boundingRectangle.y - this.pageGap * (i + 1)) * this.documentHelper.zoomFactor + this.pageGap * (i + 1);
            let left: number = page.boundingRectangle.x;
            //UI Virtualization
            if (this.documentHelper.isPageInVisibleBound(page, y)) {
                this.addVisiblePage(page, left, y);
            }
        }
    }
    private addVisiblePage(page: Page, x: number, y: number): void {
        let width: number = page.boundingRectangle.width * this.documentHelper.zoomFactor;
        let height: number = page.boundingRectangle.height * this.documentHelper.zoomFactor;
        if (this.owner.enableImageResizerMode && this.owner.imageResizerModule.currentPage !== undefined && this.owner.imageResizerModule.currentPage === page && this.owner.imageResizerModule.isImageResizerVisible) {
            this.owner.imageResizerModule.setImageResizerPositions(x, y, width, height);
        }
        const pictureElement: HTMLElement = this.owner.element.querySelector('#' + this.owner.element.id + 'PICTURE_CONTENT_CONTROL');
        if (!isNullOrUndefined(pictureElement) && pictureElement.style.display !== 'none') {
            this.owner.setPictureContentControlPositions(pictureElement);
        }
        this.visiblePages.push(page);
        if (this.documentHelper.owner.isSpellCheck && this.documentHelper.owner.spellCheckerModule.enableOptimizedSpellCheck && (this.owner.documentHelper.triggerElementsOnLoading || this.owner.documentHelper.isScrollHandler) && (this.documentHelper.cachedPages.indexOf(page.index) < 0 || this.owner.editorModule.isPasteContentCheck)) {
            this.owner.documentHelper.cachedPages.push(page.index);
            let content: string;
            if (this.owner.editorModule.isPasteContentCheck) {
                content = !isNullOrUndefined(this.owner.editorModule.copiedTextContent) ? this.owner.editorModule.copiedTextContent : '';
            } else {
                content = this.documentHelper.owner.spellCheckerModule.getPageContent(page);
            }
            if (content.trim().length > 0) {
                page.allowNextPageRendering = false;
                if (!isNullOrUndefined(this.owner) && !isNullOrUndefined(this.owner.spellCheckerModule)) {
                    this.owner.spellCheckerModule.updateUniqueWords(HelperMethods.getSpellCheckData(content));
                }
                /* eslint-disable @typescript-eslint/no-explicit-any */
                this.owner.spellCheckerModule.callSpellChecker(this.owner.spellCheckerModule.languageID, content, true, false, false, true).then((data: any) => {
                    /* eslint-disable @typescript-eslint/no-explicit-any */
                    let jsonObject: any = JSON.parse(data);
                    if (!isNullOrUndefined(this.owner)) {
                        if (!isNullOrUndefined(this.owner.spellCheckerModule)) {
                            this.owner.spellCheckerModule.updateUniqueWords(jsonObject.SpellCollection);
                        }
                        if (!isNullOrUndefined(page)) {
                            page.allowNextPageRendering = true;
                        }
                        if (!isNullOrUndefined(this.documentHelper)) {
                            this.documentHelper.triggerElementsOnLoading = true;
                            this.documentHelper.triggerSpellCheck = true;
                            this.documentHelper.triggerElementsOnLoading = true;
                            this.renderPage(page, x, y, width, height);
                            this.documentHelper.triggerSpellCheck = false;
                            this.documentHelper.triggerElementsOnLoading = false;
                        }
                    }
                })
                .catch()
                {
                    if (!isNullOrUndefined(page))
                    {
                        page.allowNextPageRendering = true;
                    }
                }
            } else {
                this.renderPage(page, x, y, width, height);
            }
        } else {
            this.renderPage(page, x, y, width, height);
        }
    }
    public renderPage(page: Page, x: number, y: number, width: number, height: number): void {
        // When redering the page if the spell check is enabled, then get the unique words from local storage and after rendring, again add it to the local storage.
        // This is done to avoid the performance issue while rendering the page. Becuase for element we serializing and parsing from local storage cause performance issue.
        // So we are doing this to avoid the performance issue.
        if (this.documentHelper.owner.isSpellCheck) {
            this.documentHelper.owner.spellCheckerModule.getUniqueWordsFromLocalStorage();
        }
        if (this.documentHelper.selection && !(isNullOrUndefined(this.owner.docxRenderer.render.pageCanvas) || isNullOrUndefined(page) || isNullOrUndefined(page.bodyWidgets))) {
            this.documentHelper.selection.updateEditRegionByPage(page);
        }
        this.owner.docxRenderer.render.renderWidgets(page, x - this.owner.viewer.containerLeft, y - this.owner.viewer.containerTop, width, height);
        if (this.documentHelper.owner.isSpellCheck) {
            this.documentHelper.owner.spellCheckerModule.addUniqueWordsToLocalStorage();
        }
    }
 
}


export class WebLayoutViewer extends LayoutViewer {

    constructor(owner: DocumentEditor, docxRenderer: DocxRenderer) {
        super(owner);
        if (isNullOrUndefined(owner) || isNullOrUndefined(owner.element)) {
            return;
        }
        this.owner = owner;
        if (docxRenderer) {
            docxRenderer.viewer = new PageLayoutHelper(docxRenderer);
        }
    }

    get padding(): Padding {
        return this.owner && this.owner.docxRenderer && this.owner.docxRenderer.viewer ? this.owner.docxRenderer.viewer.padding : undefined;
    }
    /**
     * @private
     */
    public visiblePages: Page[] = [];
    public preVisibleWidth: number = 0
    public onPageFitTypeChanged(pageFitType: PageFitType): void {
        this.documentHelper.zoomFactor = 1;
    }
    public scrollToPage(pageIndex: number): void {
        this.updateScrollBars();
    }
    public getContentHeight(): number {
        let height: number = 0;
        let boundingRectHeight: number = 0;
        for (let i: number = 0; i < this.documentHelper.owner.docxRenderer.pages.length; i++) {
            let page: Page = this.documentHelper.owner.docxRenderer.pages[i];
            if (i === 0) {
                height += this.padding.top;
                page.boundingRectangle.y = this.padding.top;
            } else {
                page.boundingRectangle.y = this.documentHelper.owner.docxRenderer.pages[i - 1].boundingRectangle.bottom;
            }
            for (let j: number = 0; j < page.bodyWidgets.length; j++) {
                height += page.bodyWidgets[j].height;
                boundingRectHeight += page.bodyWidgets[j].height;
            }
            page.boundingRectangle.height = boundingRectHeight;
            if (i === this.documentHelper.owner.docxRenderer.pages.length - 1) {
                height += this.padding.bottom;
            }
        }
        return height;
    }
    /**
     * @private
     */
    public getContentWidth(): number {
        let width: number = this.documentHelper.visibleBounds.width;
        let currentWidth: number = width;
        for (let i: number = 0; i < this.documentHelper.owner.docxRenderer.pages.length; i++) {
            let page: Page = this.documentHelper.owner.docxRenderer.pages[i];
            for (let j: number = 0; j < (page.bodyWidgets[0] as BodyWidget).childWidgets.length; j++) {
                if ((page.bodyWidgets[0] as BodyWidget).childWidgets[j] instanceof TableWidget) {
                    let tableWidget: TableWidget = page.bodyWidgets[0].childWidgets[j] as TableWidget;
                    let tableWidth: number = HelperMethods.convertPointToPixel((tableWidget as TableWidget).getTableWidth()) *
                        this.documentHelper.zoomFactor + this.padding.left * 4 + this.padding.right * 4
                        + page.boundingRectangle.x;
                    if (currentWidth < tableWidth) {
                        width = tableWidth;
                        currentWidth = tableWidth;
                    }
                }
            }
            page.boundingRectangle.width = width;
        }
        return width;
    }
    public updateScrollBars(): void {
        // editorModule, not the editor getter: a stale layout timer can call
        // this after enableEditor is set false, and the getter throws
        // "Inject Editor module" in that case.
        if(!isNullOrUndefined(this.owner.editorModule) && this.owner.editorModule.restrictLayout){
            return;
        }
        let updatePositionObj: PageInfo;
        updatePositionObj = this.getPageHeightAndWidth(0, 0, 0, 0);
        let containerWidth: number = this.getContentWidth() * this.documentHelper.zoomFactor;
        let containerHeight: number = this.getContentHeight() * this.documentHelper.zoomFactor + this.padding.top + this.padding.bottom;
        let updateObj: CanvasInfo;
        updateObj = this.updateCanvasWidthAndHeight(updatePositionObj.viewerWidth, updatePositionObj.viewerHeight, containerHeight, containerWidth, updatePositionObj.width, updatePositionObj.height);
        this.documentHelper.containerContext.globalAlpha = 1;
        this.documentHelper.selectionContext.globalAlpha = 0.4;
        this.updateScrollBarPosition(containerWidth, containerHeight, updateObj.viewerWidth, updateObj.viewerHeight, updateObj.width, updateObj.height);
        this.updateVisiblePages();
        this.documentHelper.isScrollToSpellCheck = false;
        if (this.documentHelper.owner) {
            let element = this.documentHelper.owner.element.querySelector('#' + "contenticon") as HTMLElement;
            if (element) {
                element.addEventListener('click', this.documentHelper.owner.editor.contentControlDropDownChange.bind(this));
            }
        }
    }
    public updateVisiblePages(): void {
        this.visiblePages = [];
        let page: Page;
        let y: number;
        let height: number = this.documentHelper.visibleBounds.height;
        let vertical: number = this.documentHelper.viewerContainer.scrollTop;
        for (let i: number = 0; i < this.documentHelper.owner.docxRenderer.pages.length; i++) {
            page = this.documentHelper.owner.docxRenderer.pages[i];
            y = (page.boundingRectangle.y) * this.documentHelper.zoomFactor;
            let pageH: number = page.boundingRectangle.height * this.documentHelper.zoomFactor;
            let isTopFit: boolean = y >= vertical && y <= vertical + height;
            let isBottomFit: boolean = y + pageH >= vertical && y + pageH <= vertical + height;
            let isMiddleFit: boolean = y <= vertical && y + pageH >= vertical + height;
            //UI Virtualization
            if (isTopFit || isBottomFit || isMiddleFit) {
                this.addVisiblePage(page, this.padding.left, y);
            }
        }

    }
    public addVisiblePage(page: Page, x: number, y: number): void {
        let width: number = this.getContentWidth();
        let height: number = this.getContentHeight() * this.documentHelper.zoomFactor + this.padding.top + this.padding.bottom;
        if (this.owner.enableImageResizerMode && this.owner.imageResizerModule.currentPage !== undefined && this.owner.imageResizerModule.currentPage === page && this.owner.imageResizerModule.isImageResizerVisible) {
            this.owner.imageResizerModule.setImageResizerPositions(x, y, width, height);
        }
        const pictureElement: HTMLElement = this.owner.element.querySelector('#' + this.owner.element.id + 'PICTURE_CONTENT_CONTROL');
        if (!isNullOrUndefined(pictureElement) && pictureElement.style.display !== 'none') {
            this.owner.setPictureContentControlPositions(pictureElement);
        }
        this.visiblePages.push(page);
        if (this.documentHelper.owner.isSpellCheck && this.documentHelper.owner.spellCheckerModule.enableOptimizedSpellCheck && (this.owner.documentHelper.triggerElementsOnLoading || this.owner.documentHelper.isScrollHandler) && (this.documentHelper.cachedPages.indexOf(page.index) < 0 || this.owner.editorModule.isPasteContentCheck)) {
            this.owner.documentHelper.cachedPages.push(page.index);
            let contentlen: string;
            if (this.owner.editorModule.isPasteContentCheck) {
                contentlen = !isNullOrUndefined(this.owner.editorModule.copiedTextContent) ? this.owner.editorModule.copiedTextContent : '';
            } else {
                contentlen = this.documentHelper.owner.spellCheckerModule.getPageContent(page);
            }
            if (contentlen.trim().length > 0) {
                page.allowNextPageRendering = false;
                if (!isNullOrUndefined(this.owner) && !isNullOrUndefined(this.owner.spellCheckerModule)) {
                    this.owner.spellCheckerModule.updateUniqueWords(HelperMethods.getSpellCheckData(contentlen));
                }
                /* eslint-disable @typescript-eslint/no-explicit-any */
                this.owner.spellCheckerModule.callSpellChecker(this.owner.spellCheckerModule.languageID, contentlen, true, false, false, true).then((data: any) => {
                    /* eslint-disable @typescript-eslint/no-explicit-any */
                    let jsonObj: any = JSON.parse(data);
                    if (!isNullOrUndefined(this.owner)) {
                        if (!isNullOrUndefined(this.owner) && !isNullOrUndefined(this.owner.spellCheckerModule)) {
                            this.owner.spellCheckerModule.updateUniqueWords(jsonObj.SpellCollection);
                        }
                        page.allowNextPageRendering = true;
                        if (!isNullOrUndefined(this.documentHelper)) {
                            this.documentHelper.triggerSpellCheck = true;
                            this.documentHelper.triggerElementsOnLoading = true;
                            this.renderPage(page, x, y, width, height);
                            this.documentHelper.triggerSpellCheck = false;
                            this.documentHelper.triggerElementsOnLoading = false;
                        }
                    }
                })
                .catch()
                {
                    if (!isNullOrUndefined(page))
                    {
                        page.allowNextPageRendering = true;
                    }
                }
            } else {
                this.renderPage(page, x, y, width, height);
            }
        } else {
            this.renderPage(page, x, y, width, height);
        }



    }
    /**
     * @private
     */
    public renderPage(page: Page, x: number, y: number, width: number, height: number): void {
        // When redering the page if the spell check is enabled, then get the unique words from local storage and after rendring, again add it to the local storage.
        // This is done to avoid the performance issue while rendering the page. Becuase for element we serializing and parsing from local storage cause performance issue.
        // So we are doing this to avoid the performance issue.
        if (this.documentHelper.owner.isSpellCheck) {
            this.documentHelper.owner.spellCheckerModule.getUniqueWordsFromLocalStorage();
        }
        if (this.documentHelper.selection && !(isNullOrUndefined(this.owner.docxRenderer.render.pageCanvas) || isNullOrUndefined(page) || isNullOrUndefined(page.bodyWidgets))) {
            this.documentHelper.selection.updateEditRegionByPage(page);
        }
        this.owner.docxRenderer.render.renderWidgets(page, x - this.owner.viewer.containerLeft, y - this.owner.viewer.containerTop, width, height);
        if (this.documentHelper.owner.isSpellCheck) {
            this.documentHelper.owner.spellCheckerModule.addUniqueWordsToLocalStorage();
        }
    }

}
