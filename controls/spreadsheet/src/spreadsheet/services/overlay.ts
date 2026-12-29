import { Spreadsheet, removeDesignChart, clearChartBorder } from '../index';
import { getCellPosition, refreshOverlayElem, renderSidePanel, getDPRValue, removeShapeFormat, insertShapeFormat, refreshShapeObj, refreshShapePaneUI, refreshImgCellObj, refreshChartCellObj, BeforeImageRefreshData, getRowIdxFromClientY, getColIdxFromClientX, insertDesignChart } from '../common/index';
import { overlayEleSize, selectionStatus, spreadsheetDestroyed, focus } from '../common/index';
import { getRangeIndexes, SheetModel, refreshChartSize, getRowsHeight, getCellIndexes, addDPRValue, ExtendedChartModel, focusChartBorder, ShapeModel } from '../../workbook/index';
import { getColumnsWidth, ChartModel } from '../../workbook/index';
import { removeClass, isNullOrUndefined, closest } from '@syncfusion/ej2-base';
import { IOverlayHost, OverlayService, IOverlayCompleteEventArgs } from '@syncfusion/ej2-office-chart';

/**
 * Specifes to create or modify overlay.
 *
 * @hidden
 */
export class Overlay implements IOverlayHost {
    private parent: Spreadsheet;
    private minHeight: string = '300px';
    private minWidth: string = '400px';
    private originalWidth: number = 400;
    private originalHeight: number = 300;
    private currentWidth: number = 400;
    private currenHeight: number = 300;
    private originalReorderLeft: number;
    private originalReorderTop: number;
    private overlayService: OverlayService;
    private chartManager: { onOverlayAction?: (action: string, id: string, data?: { width?: number; height?: number }) => void };
    private isOverlayClicked: boolean = false;
    private isResizerClicked: boolean = false;

    /**
     * Constructor for initializing Overlay service.
     *
     *  @param {Spreadsheet} parent - Specifies the Spreadsheet instance.
     */
    constructor(parent: Spreadsheet) {
        this.parent = parent;
        this.overlayService = new OverlayService(this);
        this.parent.on(selectionStatus, this.isOverlaySelected, this);
        this.parent.on(refreshOverlayElem, this.refreshOverlayElem, this);
        this.parent.on(renderSidePanel, this.renderSidePanel, this);
        this.parent.on(spreadsheetDestroyed, this.destroy, this);
    }

    /**
     * To insert a shape.
     *
     * @param {string} id - Specifies the id.
     * @param {string} range - Specifies the range.
     * @param {number} sheetIndex - Specifies the sheet index.
     * @returns {HTMLElement} - Returns div element
     * @hidden
     */
    public insertOverlayElement(id: string, range: string, sheetIndex: number):
    { element: HTMLElement, top: number, dprTop: number, left: number } {
        const div: HTMLElement = this.parent.createElement('div', {
            id: id,
            attrs: { 'class': 'e-ss-overlay' },
            styles: 'width: ' + this.minWidth + ';  height: ' + this.minHeight
        });
        if (this.parent.allowEditing) {
            const actOverlayElem: HTMLElement = this.parent.element.getElementsByClassName('e-ss-overlay-active')[0] as HTMLElement;
            if (actOverlayElem) {
                removeClass([actOverlayElem], 'e-ss-overlay-active');
                this.parent.notify(removeDesignChart, {});
            }
            div.classList.add('e-ss-overlay-active');
        }
        const indexes: number[] = getRangeIndexes(range);
        const sheet: SheetModel = this.parent.sheets[sheetIndex as number];
        const frozenRow: number = this.parent.frozenRowCount(sheet);
        const frozenCol: number = this.parent.frozenColCount(sheet);
        const pos: { top: number, dprTop: number, left: number } = getCellPosition(
            sheet, indexes, frozenRow, frozenCol, this.parent.viewport.beforeFreezeHeight, this.parent.viewport.beforeFreezeWidth,
            this.parent.sheetModule.colGroupWidth, true);
        if (indexes[0] >= frozenRow && indexes[1] < frozenCol) {
            const mainPanel: HTMLElement = this.parent.sheetModule.contentPanel;
            if (mainPanel.scrollTop) {
                pos.top -= mainPanel.scrollTop; pos.top +=
                    this.parent.getColumnHeaderContent().parentElement.getBoundingClientRect().height;
            }
        }
        if (indexes[1] >= frozenCol && indexes[0] < frozenRow) {
            const scrollPanel: HTMLElement = this.parent.getScrollElement();
            if (scrollPanel.scrollLeft) {
                pos.left -= scrollPanel.scrollLeft; pos.left += this.parent.sheetModule.getRowHeaderWidth(sheet);
            }
        }
        let parent: Element;
        if (indexes[0] < frozenRow || indexes[1] < frozenCol) {
            parent = this.parent.element.querySelector('#' + this.parent.element.id + '_sheet');
            if (frozenRow) {
                if (indexes[0] >= frozenRow) {
                    pos.top += (sheet.showHeaders ? 31 : 0) + getRowsHeight(sheet, getCellIndexes(sheet.topLeftCell)[0], frozenRow - 1);
                } else if (!frozenCol) {
                    pos.left += this.parent.sheetModule.getRowHeaderWidth(sheet, true);
                }
            }
            if (frozenCol) {
                if (indexes[1] >= frozenCol) {
                    pos.left += this.parent.sheetModule.getRowHeaderWidth(sheet);
                } else if (!frozenRow) {
                    pos.left += (sheet.showHeaders ? 31 : 0);
                }
            }
        } else {
            parent = this.parent.getMainContent();
        }
        const zoomFactor: number = this.parent.viewport.zoomFactor;
        if (zoomFactor === 1) {
            div.style.top = Number(addDPRValue(pos.top).toFixed(2)) + 'px';
            div.style.left = Number(addDPRValue(pos.left).toFixed(2)) + 'px';
        } else {
            div.style.top = (Number(addDPRValue(pos.top).toFixed(2)) * zoomFactor) + 'px';
            div.style.left = (Number(addDPRValue(pos.left).toFixed(2)) * zoomFactor) + 'px';
        }
        const isSuspended: boolean = this.parent.paintSuspendCount > 0;
        if (sheetIndex === this.parent.activeSheetIndex) {
            if (!isSuspended) {
                parent.appendChild(div);
                this.renderResizeHandler(div);
                this.addEventListener(div);
                this.originalWidth = parseFloat(getComputedStyle(div, null).getPropertyValue('width').replace('px', ''));
                this.originalHeight = parseFloat(getComputedStyle(div, null).getPropertyValue('height').replace('px', ''));
            }
        } else if (this.parent.isPrintingProcessing) {
            if (!isSuspended) {
                div.style.visibility = 'hidden';
                document.body.append(div);
            }
        }
        return { element: div, top: pos.top, dprTop: pos.dprTop, left: pos.left };
    }


    /**
     * Target parent container to append or reposition the overlay.
     *
     * @param {boolean} [isFreezePane] - Specifies whether freeze pane is enabled.
     * @returns {HTMLElement} - Target parent container.
     */
    public getParentElement(isFreezePane?: boolean): HTMLElement {
        if (!this.parent) {
            return document.body;
        }
        if (isFreezePane) {
            return this.parent.element.querySelector('#' + this.parent.element.id + '_sheet');
        }
        return this.parent.getMainContent();
    }

    /**
     * The root host element (e.g. Spreadsheet.element).
     *
     * @returns {HTMLElement} - Root element of Spreadsheet.
     */
    public getRootElement(): HTMLElement {
        return this.parent ? this.parent.element : document.body;
    }

    /**
     * Element creation helper implementing IOverlayHost.
     *
     * @param {string} tagName - Tag name.
     * @param {Object} [properties] - Optional properties.
     * @returns {HTMLElement} - Created DOM element.
     */
    public createElement(tagName: string, properties?: Object): HTMLElement {
        return this.parent ? this.parent.createElement(tagName, properties) : document.createElement(tagName);
    }

    /**
     * Check if the host sheet is protected.
     *
     * @returns {boolean} - True if protected.
     */
    public isProtected(): boolean {
        return this.parent ? this.parent.getActiveSheet().isProtected : false;
    }

    /**
     * Check if editing is allowed.
     *
     * @returns {boolean} - True if editing is allowed.
     */
    public isAllowEditing(): boolean {
        return this.parent ? (this.parent.allowEditing && !this.parent.isShapeTextEdit) : true;
    }

    /**
     * Boundary offset constraints [topOffset, leftOffset] for dragging/resizing.
     *
     * @returns {[number, number]} - Boundary offsets.
     */
    public getCheckOffset(): [number, number] {
        const sheet: SheetModel = this.parent ? this.parent.getActiveSheet() : null;
        if (!sheet) {
            return [-1, -1];
        }
        return (sheet.frozenRows || sheet.frozenColumns) ?
            [sheet.showHeaders ? 31 : 0, this.parent.sheetModule.getRowHeaderWidth(sheet, true)] : [-1, -1];
    }

    /**
     * Handles freeze pane handoff when clicking an overlay in .e-sheet-content.
     *
     * @param {HTMLElement} overlayElem - Overlay DOM element.
     * @returns {void}
     */
    public onFreezePaneClick(overlayElem: HTMLElement): void {
        const sheet: SheetModel = this.parent.getActiveSheet();
        if ((sheet.frozenColumns || sheet.frozenRows) && closest(overlayElem, '.e-sheet-content')) {
            let top: number = parseInt(overlayElem.style.top, 10);
            let left: number = parseInt(overlayElem.style.left, 10);
            top -= this.parent.sheetModule.contentPanel.scrollTop;
            top += this.parent.getColumnHeaderContent().parentElement.getBoundingClientRect().height;
            left -= this.parent.getScrollElement().scrollLeft;
            left += this.parent.sheetModule.getRowHeaderWidth(sheet);
            overlayElem.style.top = top + 'px';
            overlayElem.style.left = left + 'px';
            this.parent.element.querySelector('#' + this.parent.element.id + '_sheet').appendChild(overlayElem);
        }
    }

    /**
     * Validates whether the drag target is within the spreadsheet sheet area.
     *
     * @param {HTMLElement} target - Target DOM element.
     * @returns {boolean} - True if valid drag target.
     */
    public isValidDragTarget(target: HTMLElement): boolean {
        return (!!closest(target, '.e-sheet') && !target.classList.contains('e-sheet-content')) || target.classList.contains('e-cell');
    }

    /**
     * Callback during overlay resizing to update content preview.
     *
     * @param {string} id - Overlay element ID.
     * @param {string} width - New width dimension.
     * @param {string} height - New height dimension.
     * @param {HTMLElement} element - Overlay DOM element.
     * @returns {void}
     */
    public onOverlayResizeProgress(id: string, width: string, height: string, element: HTMLElement): void {
        this.currentWidth = parseFloat(width);
        this.currenHeight = parseFloat(height);
        if (this.chartManager && (this.chartManager as { onOverlayAction?: Function }).onOverlayAction) {
            (this.chartManager as { onOverlayAction?: Function }).onOverlayAction(
                'resizeProgress', id,
                { width: parseFloat(width), height: parseFloat(height) }
            );
        }
        this.parent.notify(refreshChartSize, {
            height: height, width: width, overlayEle: element
        });
        if (element.classList.contains('e-ss-shape')) {
            const top: number = parseFloat(element.style.top);
            const left: number = parseFloat(element.style.left);
            const h: number = parseFloat(height);
            const w: number = parseFloat(width);
            this.parent.notify('refreshShapeSize', {
                id: element.id,
                currentTop: top,
                currentLeft: left,
                currentHeight: h,
                currentWidth: w,
                prevTop: this.originalReorderTop,
                prevLeft: this.originalReorderLeft,
                prevHeight: this.originalHeight,
                prevWidth: this.originalWidth,
                isUndoRedo: false
            });
        }
    }

    /**
     * Callback when overlay or handle is selected / activated.
     *
     * @param {string} id - Overlay element id.
     * @param {boolean} isChart - Specifies whether the overlay is a chart.
     * @param {boolean} isResizer - Specifies whether a resizer handle was clicked.
     * @param {string} [prevActiveId] - Previously active overlay id.
     * @returns {void}
     */
    public onOverlaySelect(id: string, isChart: boolean, isResizer: boolean, prevActiveId?: string): void {
        const overlayElem: HTMLElement = this.parent ? this.parent.element.querySelector('#' + id) : null;
        if (!overlayElem) {
            return;
        }
        this.originalReorderTop = parseFloat(overlayElem.style.top);
        this.originalReorderLeft = parseFloat(overlayElem.style.left);
        this.isOverlayClicked = true;
        this.isResizerClicked = isResizer;
        this.originalWidth = this.currentWidth = parseFloat(overlayElem.style.width);
        this.originalHeight = this.currenHeight = parseFloat(overlayElem.style.height);
        if (overlayElem.classList.contains('e-datavisualization-chart')) {
            this.parent.notify(focusChartBorder, { id: overlayElem.id });
            if (!prevActiveId) {
                this.parent.notify(insertDesignChart, { id: overlayElem.id });
            } else if (prevActiveId !== overlayElem.id) {
                this.parent.notify(insertDesignChart, { refreshChartTheme: true });
            }
        } else if (overlayElem.classList.contains('e-ss-shape')) {
            if (!prevActiveId || prevActiveId !== overlayElem.id) {
                this.parent.notify(insertShapeFormat, { id: id });
                this.parent.notify(refreshShapePaneUI, {});
            }
        }
    }

    /**
     * Callback on mouse-up / touch-end after drag or resize completes.
     *
     * @param {IOverlayCompleteEventArgs} args - Overlay completion arguments.
     * @returns {void}
     */
    public onOverlayComplete(args: IOverlayCompleteEventArgs): void {
        if (!this.parent) {
            return;
        }
        const overlayEle: HTMLElement = args.element;
        if (!overlayEle) {
            return;
        }
        const sheet: SheetModel = this.parent.getActiveSheet();
        const zoomFactor: number = this.parent.viewport.zoomFactor;
        const scale: (value: number) => number =
            (value: number): number => zoomFactor === 1 ? value : value / zoomFactor;
        const eventArgs: BeforeImageRefreshData = {
            requestType: 'imageRefresh',
            prevTop: scale(args.prevTop),
            prevLeft: scale(args.prevLeft),
            currentTop: scale(args.currentTop),
            currentLeft: scale(args.currentLeft),
            id: overlayEle.id,
            currentHeight: scale(args.currentHeight),
            currentWidth: scale(args.currentWidth),
            prevHeight: scale(args.prevHeight),
            prevWidth: scale(args.prevWidth)
        };
        const prevRowIdx: { clientY: number, isImage?: boolean, isCheckDPR?: boolean, target?: Element, isOverlay?: boolean } = {
            clientY: eventArgs.prevTop, isImage: true, isCheckDPR: overlayEle.id.includes('_overlay_picture_')
        };
        const prevColIdx: { clientX: number, isImage?: boolean, target?: Element } = {
            clientX: eventArgs.prevLeft, isImage: true
        };
        let currRowIdx: { clientY: number, isImage?: boolean, isCheckDPR?: boolean, target?: Element, isOverlay?: boolean, size?: number };
        let currColIdx: { clientX: number, isImage?: boolean, target?: Element, size?: number };
        const isFreezeAvailable: boolean = (sheet.frozenRows || sheet.frozenColumns) ? true : false;
        if (isFreezeAvailable) {
            prevRowIdx.isImage = false;
            prevRowIdx.isCheckDPR = false;
            prevColIdx.isImage = false;
            prevRowIdx.target = overlayEle;
            prevColIdx.target = overlayEle;
            if (eventArgs.prevTop < this.parent.getColumnHeaderContent().getBoundingClientRect().bottom) {
                prevRowIdx.target = this.parent.getColumnHeaderContent();
                prevRowIdx.isOverlay = true;
            }
            if (eventArgs.prevLeft < this.parent.getRowHeaderContent().getBoundingClientRect().right) {
                prevColIdx.target = this.parent.getRowHeaderTable();
            }
            const clientRect: ClientRect = overlayEle.getBoundingClientRect();
            currRowIdx = { clientY: clientRect.top }; currColIdx = { clientX: clientRect.left };
            if (clientRect.top < this.parent.getColumnHeaderContent().getBoundingClientRect().bottom) {
                currRowIdx.target = this.parent.getColumnHeaderContent();
                currRowIdx.isOverlay = true;
            }
            if (clientRect.left < this.parent.getRowHeaderContent().getBoundingClientRect().right) {
                currColIdx.target = this.parent.getRowHeaderTable();
            }
        } else {
            currRowIdx = { clientY: eventArgs.currentTop, isImage: true, isCheckDPR: prevRowIdx.isCheckDPR };
            currColIdx = { clientX: eventArgs.currentLeft, isImage: true };
        }
        this.parent.notify(getRowIdxFromClientY, prevRowIdx); this.parent.notify(getRowIdxFromClientY, currRowIdx);
        this.parent.notify(getColIdxFromClientX, prevColIdx); this.parent.notify(getColIdxFromClientX, currColIdx);
        if (currRowIdx.size) { eventArgs.currentTop = currRowIdx.size; }
        if (currColIdx.size) { eventArgs.currentLeft = currColIdx.size; }
        if (isFreezeAvailable) {
            const chartId: string = overlayEle.id.split('_overlay')[0];
            const prevChart: ExtendedChartModel = this.parent.chartColl.find((chartobj: ChartModel) => chartobj.id === chartId);
            if (prevChart && prevChart.address) {
                eventArgs.prevRowIdx = prevChart.address[0]; eventArgs.prevColIdx = prevChart.address[1];
                eventArgs.prevTop = prevChart.top; eventArgs.prevLeft = prevChart.left;
            } else if (overlayEle.classList.contains('e-ss-shape')) {
                const shapeId: string = overlayEle.id.split('_overlay')[0];
                const prevShape: ShapeModel = this.parent.getActiveSheet().shapes.find((shape: ShapeModel) => shape.id === shapeId);
                if (prevShape && prevShape.address) {
                    const shapeAddress: string | number[] = prevShape.address;
                    const indexes: number[] = Array.isArray(shapeAddress) ? shapeAddress :
                        getRangeIndexes(shapeAddress.substring(shapeAddress.lastIndexOf('!') + 1));
                    eventArgs.prevRowIdx = indexes[0];
                    eventArgs.prevColIdx = indexes[1];
                    eventArgs.prevTop = prevShape.top;
                    eventArgs.prevLeft = prevShape.left;
                }
            } else {
                eventArgs.prevRowIdx = prevRowIdx.clientY; eventArgs.prevColIdx = prevColIdx.clientX;
            }
        } else {
            eventArgs.prevRowIdx = prevRowIdx.clientY; eventArgs.prevColIdx = prevColIdx.clientX;
        }
        eventArgs.currentRowIdx = currRowIdx.clientY; eventArgs.currentColIdx = currColIdx.clientX;
        if ((sheet.frozenColumns || sheet.frozenRows) && !closest(overlayEle, '.e-sheet-content')) {
            const frozenCol: number = this.parent.frozenColCount(sheet); const frozenRow: number = this.parent.frozenRowCount(sheet);
            if (eventArgs.currentRowIdx >= frozenRow && eventArgs.currentColIdx >= frozenCol) {
                const zoomFactor: number = this.parent.viewport.zoomFactor;
                let top: number = parseFloat(overlayEle.style.top); let left: number = parseFloat(overlayEle.style.left);
                const mainPanel: HTMLElement = this.parent.sheetModule.contentPanel;
                const scrollPanel: HTMLElement = this.parent.getScrollElement();
                if (zoomFactor === 1) {
                    top += mainPanel.scrollTop; top -= this.parent.getColumnHeaderContent().parentElement.getBoundingClientRect().height;
                    left += scrollPanel.scrollLeft; left -= this.parent.sheetModule.getRowHeaderWidth(sheet);
                } else {
                    top += (mainPanel.scrollTop * zoomFactor);
                    top -= this.parent.getColumnHeaderContent().parentElement.getBoundingClientRect().height;
                    left += (scrollPanel.scrollLeft * zoomFactor);
                    left -= this.parent.sheetModule.getRowHeaderWidth(sheet) * zoomFactor;
                }
                overlayEle.style.top = top + 'px'; overlayEle.style.left = left + 'px';
                this.parent.getMainContent().appendChild(overlayEle);
                if (overlayEle.classList.contains('e-datavisualization-chart')) {
                    const chartEle: HTMLElement = overlayEle.querySelector('.e-chart') as HTMLElement;
                    if (chartEle) { focus(chartEle); }
                }
            }
        }
        const isChart: boolean = overlayEle.classList.contains('e-datavisualization-chart');
        const isShape: boolean = overlayEle.classList.contains('e-ss-shape');
        this.isOverlayClicked = false;
        this.isResizerClicked = false;
        if (args.actionType === 'resize') {
            this.originalWidth = this.currentWidth = args.currentWidth;
            this.originalHeight = this.currenHeight = args.currentHeight;
        }
        if (args.actionType === 'move') {
            eventArgs.id = overlayEle.id;
            if (isChart) {
                eventArgs.requestType = 'chartRefresh';
                this.parent.notify(refreshChartCellObj, eventArgs);
            } else if (isShape) {
                eventArgs.isUndoRedo = false;
                this.parent.notify(refreshShapeObj, eventArgs);
            } else {
                this.parent.notify(refreshImgCellObj, eventArgs);
            }
        } else if (args.actionType === 'resize') {
            const elem: HTMLElement = overlayEle;
            eventArgs.id = elem.id.indexOf('overlay') > 0 ? elem.id : elem.parentElement &&
                elem.parentElement.classList.contains('e-ss-overlay') ? elem.parentElement.id : overlayEle.id;
            if (isChart) {
                eventArgs.requestType = 'chartRefresh';
                this.parent.notify(refreshChartCellObj, eventArgs);
            } else if (isShape) {
                eventArgs.isUndoRedo = false;
                this.parent.notify(refreshShapeObj, eventArgs);
            } else {
                this.parent.notify(refreshImgCellObj, eventArgs);
            }
        }
    }


    /**
     * Gets the OverlayService instance.
     *
     * @returns {OverlayService} - OverlayService instance.
     */
    public getOverlayService(): OverlayService {
        return this.overlayService;
    }

    /**
     * Sets the ChartManager reference for synchronization.
     *
     * @param {any} chartManager - ChartManager instance.
     * @returns {void}
     */
    public setChartManager(
        chartManager: { onOverlayAction?: (action: string, id: string, data?: { width?: number; height?: number }) => void }
    ): void {
        this.chartManager = chartManager;
        if (this.overlayService) {
            const service: {
                setAdapters?: (manager: unknown) => void;
                setChartManagerActions?: (enabled: boolean) => void;
            } = this.overlayService as unknown as {
                setAdapters?: (manager: unknown) => void;
                setChartManagerActions?: (enabled: boolean) => void;
            };
            if (service.setAdapters) {
                service.setAdapters(chartManager);
            }
            if (service.setChartManagerActions) {
                service.setChartManagerActions(false);
            }
        }
    }

    /**
     * To adjust the layout inside freeze pane.
     *
     * @hidden
     * @param {ChartModel} model - Specifies the id.
     * @param {HTMLElement} element - Specifies the range.
     * @param {string} range - Specifies the sheet index.
     * @returns {void}
     */
    public adjustFreezePaneSize(model: ChartModel | ShapeModel, element: HTMLElement, range: string): void {
        const indexes: number[] = getRangeIndexes(range); const sheet: SheetModel = this.parent.getActiveSheet();
        const frozenRow: number = this.parent.frozenRowCount(sheet); const frozenCol: number = this.parent.frozenColCount(sheet);
        const zoomFactor: number = this.parent.viewport.zoomFactor;
        if (indexes[0] < frozenRow || indexes[1] < frozenCol) {
            if (!isNullOrUndefined(model.top)) {
                element.style.top = zoomFactor === 1 ? (model.top + (sheet.showHeaders ? 31 : 0) - this.parent.viewport.beforeFreezeHeight) + 'px' :
                    (model.top + (sheet.showHeaders ? 31 : 0) - this.parent.viewport.beforeFreezeHeight) * zoomFactor + 'px';
            }
            if (!isNullOrUndefined(model.left)) {
                element.style.left = zoomFactor === 1 ? (model.left + this.parent.sheetModule.getRowHeaderWidth(sheet, true) -
                    this.parent.viewport.beforeFreezeWidth) + 'px' : (model.left + this.parent.sheetModule.getRowHeaderWidth(sheet, true) -
                    this.parent.viewport.beforeFreezeWidth) * zoomFactor + 'px';
            }
        } else {
            if (!isNullOrUndefined(model.top)) {
                element.style.top = zoomFactor === 1 ? (model.top - this.parent.viewport.beforeFreezeHeight - (frozenRow ? getRowsHeight(
                    sheet, getCellIndexes(sheet.topLeftCell)[0], frozenRow - 1) : 0)) + 'px' : (model.top -
                    this.parent.viewport.beforeFreezeHeight - (frozenRow ? getRowsHeight(
                    sheet, getCellIndexes(sheet.topLeftCell)[0], frozenRow - 1) : 0)) * zoomFactor + 'px';
            }
            if (!isNullOrUndefined(model.left)) {
                element.style.left = zoomFactor === 1 ? (model.left - this.parent.viewport.beforeFreezeWidth - (frozenCol ? getColumnsWidth(
                    sheet, getCellIndexes(sheet.topLeftCell)[1], frozenCol - 1) : 0)) + 'px' : (model.left -
                    this.parent.viewport.beforeFreezeWidth - (frozenCol ? getColumnsWidth(
                    sheet, getCellIndexes(sheet.topLeftCell)[1], frozenCol - 1) : 0)) * zoomFactor + 'px';
            }
        }
        if (isNullOrUndefined(model.top)) {
            const startTop: number = getCellIndexes(sheet.topLeftCell)[0];
            model.top = this.parent.viewport.beforeFreezeHeight + (frozenRow && startTop === indexes[0] ? 0 : getRowsHeight(
                sheet, frozenRow ? startTop : 0, indexes[0] - 1));
        }
        if (isNullOrUndefined(model.left)) {
            const startLeft: number = getCellIndexes(sheet.topLeftCell)[1];
            model.left = this.parent.viewport.beforeFreezeWidth + (frozenCol && startLeft === indexes[1] ? 0 : getColumnsWidth(
                sheet, frozenCol ? startLeft : 0, indexes[1] - 1));
        }
    }

    private addEventListener(div: HTMLElement): void {
        this.overlayService.addEventListener(div);
        this.parent.on(overlayEleSize, this.setOriginalSize, this);
    }

    private setOriginalSize(args: { height: number, width: number }): void {
        this.originalHeight = args.height;
        this.originalWidth = args.width;
    }


    private isOverlaySelected(args: { isOverlayClicked: boolean }): void {
        args.isOverlayClicked = this.overlayService.isOverlayClicked;
    }

    private refreshOverlayElem(args: { selector?: string }): void {
        const selector: string = args ? ('.e-ss-overlay-active' + (args.selector || '')) : 'e-ss-overlay-active';
        const overlayElems: HTMLElement[] = args ?
            [this.parent.element.querySelector(selector) as HTMLElement] :
            Array.from(this.parent.element.getElementsByClassName(selector) as HTMLCollectionOf<HTMLElement>);
        for (let i: number = 0; i < overlayElems.length; i++) {
            const element: HTMLElement = overlayElems[i as number];
            if (element) {
                removeClass([element], 'e-ss-overlay-active');
                if (element.classList.contains('e-datavisualization-chart')) {
                    this.parent.notify(removeDesignChart, {});
                } else if (element.classList.contains('e-ss-shape')) {
                    this.parent.notify(removeShapeFormat, {});
                }
            }
        }
        this.overlayService.refreshOverlayElem(args ? args.selector : undefined);
        this.parent.notify(clearChartBorder, null);
    }

    private renderResizeHandler(overlay: HTMLElement): void {
        this.overlayService.renderResizeHandler(overlay);
    }

    private removeEventListener(): void {
        this.overlayService.removeEventListener();
        if (!this.parent.isDestroyed) {
            this.parent.off(overlayEleSize, this.setOriginalSize);
            this.parent.off(selectionStatus, this.isOverlaySelected);
            this.parent.off(refreshOverlayElem, this.refreshOverlayElem);
            this.parent.off(renderSidePanel, this.renderSidePanel);
            this.parent.off(spreadsheetDestroyed, this.destroy);
        }
    }

    private renderSidePanel(args: { show: boolean, isComment: boolean, isShape?: boolean }): void {
        const host: HTMLElement = this.parent.element;
        const id: string = host.id;
        const sheetPanel: HTMLElement = host.querySelector(`#${id}_sheet_panel`);
        const sheetEl: HTMLElement = host.querySelector(`#${id}_sheet`);
        const sheetTabPanel: HTMLElement = host.querySelector(`#${id}_sheet_tab_panel`);
        if (!sheetPanel || !sheetEl || !sheetTabPanel) {
            return;
        }
        const panelName: string = args.isComment ? 'review' : args.isShape ? 'shape-format' : 'ai-assist';
        let sidePanel: HTMLElement = sheetPanel.querySelector(`#${id}_review_panel`);
        if (!sidePanel) {
            sidePanel = sheetPanel.querySelector(`#${id}_ai-assist_panel`);
        }
        if (!sidePanel) {
            sidePanel = sheetPanel.querySelector(`#${id}_shape-format_panel`);
        }
        if (!args.show) {
            sheetEl.classList.remove(`e-sheet-with-${panelName}-panel`);
            sheetTabPanel.classList.remove(`e-sheet-panel-with-${panelName}-panel`);
        } else {
            if (!sidePanel) {
                sidePanel = this.parent.createElement('div', {
                    id: `${id}_${panelName}_panel`,
                    className: `e-${panelName}-panel`
                });
                sheetPanel.appendChild(sidePanel);
            }
            sheetEl.classList.add(`e-sheet-with-${panelName}-panel`);
            sheetTabPanel.classList.add(`e-sheet-panel-with-${panelName}-panel`);
            sidePanel.style.height = `calc(100% + ${getDPRValue(sheetTabPanel.getBoundingClientRect().height)}px)`;
        }
    }

    /**
     * To clear private variables.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.removeEventListener();
        if (this.overlayService) {
            this.overlayService.destroy();
            this.overlayService = null;
        }
        if (this.currentWidth) { this.currentWidth = null; }
        if (this.currenHeight) { this.currenHeight = null; }
        if (this.minHeight) { this.minHeight = null; }
        if (this.minWidth) { this.minWidth = null; }
        if (this.isOverlayClicked) { this.isOverlayClicked = null; }
        if (this.isResizerClicked) { this.isResizerClicked = null; }
        this.chartManager = null;
        this.parent = null;
    }
}
