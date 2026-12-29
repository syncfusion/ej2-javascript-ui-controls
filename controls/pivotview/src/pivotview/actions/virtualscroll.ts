import { EventHandler, setStyleAttribute, KeyboardEvents, KeyboardEventArgs, Browser, closest, addClass, removeClass, initializeTelemetryFeature } from '@syncfusion/ej2-base';
import { PivotView } from '../base/pivotview';
import { contentReady } from '../../common/base/constant';
import * as cls from '../../common/base/css-constant';
import { PivotEngine, OlapEngine, IDataOptions } from '../../base';
import { EnginePopulatedEventArgs, EnginePopulatingEventArgs } from '../../common/base/interface';
import { PivotUtil } from '../../base/util';
import * as events from '../../common/base/constant';

/**
 * `VirtualScroll` module is used to handle scrolling behavior.
 */
export class VirtualScroll {
    private parent: PivotView;
    private previousValues: { top: number; left: number } = { top: 0, left: 0 };
    private frozenPreviousValues: { top: number; left: number } = { top: 0, left: 0 };
    private pageXY: { x: number; y: number };
    private eventType: string = '';
    private engineModule: PivotEngine | OlapEngine;
    private isFireFox: boolean = Browser.userAgent.toLowerCase().indexOf('firefox') > -1;
    /** @hidden */
    public direction: string;
    private keyboardEvents: KeyboardEvents;
    private isScrolling: boolean = false;
    private verticalScrollTimeoutObj: ReturnType<typeof setTimeout>;
    private horizontalScrollTimeoutObj: ReturnType<typeof setTimeout>;
    private boundElements: HTMLElement[] = [];
    private scrollingDirection: string = 'Up';
    private horizontalTableOffset: number = 0;

    /**
     * Constructor for PivotView scrolling.
     *
     * @param {PivotView} parent - Instance of pivot table.
     * @hidden
     */
    constructor(parent?: PivotView) {
        initializeTelemetryFeature('VirtualScroll', 'PivotTable');
        this.parent = parent;
        this.addInternalEvents();
    }

    /**
     * It returns the Module name.
     *
     * @returns {string} - string.
     * @hidden
     */
    public getModuleName(): string {
        return 'virtualscroll';
    }

    private addInternalEvents(): void {
        if (this.parent.isDestroyed) {
            return;
        }
        this.parent.on(contentReady, this.wireEvents, this);
    }

    private wireEvents(): void {
        if (this.parent.gridSettings.layout === 'Flat') { this.suspend(); return; }
        this.engineModule = this.parent.dataType === 'pivot' ? this.parent.engineModule : this.parent.olapEngineModule;
        if (this.parent.displayOption.view !== 'Chart') {
            this.clearAllEventHandlers();
            const mCont: HTMLElement = this.parent.element.querySelector('.' + cls.CONTENT_VIRTUALTABLE_DIV) as HTMLElement;
            const gridContent: HTMLElement = this.parent.element.querySelector('.' + cls.GRID_CONTENT) as HTMLElement;
            const mHdr: HTMLElement = this.parent.element.querySelector('.' + cls.MOVABLEHEADER_DIV) as HTMLElement;
            const mScrollBar: HTMLElement = gridContent.querySelector('.' + cls.VIRTUALTABLE_DIV);
            this.boundElements = [mCont, gridContent, mHdr, mScrollBar];
            if (this.engineModule) {
                const ele: HTMLElement = this.parent.isAdaptive ? mCont : gridContent.querySelector('.' + cls.VIRTUALTABLE_DIV);
                EventHandler.add(ele, 'scroll touchmove pointermove', this.onHorizondalScroll(mHdr, mCont, mScrollBar), this);
                EventHandler.add(mCont.parentElement, 'scroll wheel touchmove pointermove', this.onHorizondalScroll(mHdr, mCont, mScrollBar), this);
                EventHandler.add(mCont.parentElement, 'scroll wheel touchmove pointermove keyup keydown', this.onVerticalScroll(
                    mCont.parentElement, mCont), this);
                if (this.isFireFox) {
                    EventHandler.add(ele, 'mouseup touchend scroll', this.common(mHdr, mCont, mCont), this);
                    if (!this.parent.isAdaptive) {
                        EventHandler.add(mCont.parentElement, 'mouseup touchend scroll', this.common(mHdr, mCont.parentElement, mCont), this);
                    }
                } else {
                    const isServerMode: boolean = this.parent && this.parent.dataSourceSettings && this.parent.dataSourceSettings.mode === 'Server';
                    const events: string = isServerMode ? 'mouseup touchend' : 'mouseup touchend scroll';
                    EventHandler.add(ele, events, this.common(mHdr, mCont, mCont), this);
                    if (!this.parent.isAdaptive) {
                        EventHandler.add(mCont.parentElement, events, this.common(mHdr, mCont.parentElement, mCont), this);
                    }
                }
                EventHandler.add(mScrollBar, 'scroll', this.onCustomScrollbarScroll(mCont, mHdr), this);
                EventHandler.add(mCont, 'scroll', this.onCustomScrollbarScroll(mScrollBar, mHdr), this);
                EventHandler.add(mHdr, 'scroll', this.onCustomScrollbarScroll(mScrollBar, mCont), this);
                // EventHandler.add(mCont.parentElement, 'wheel', this.onWheelScroll(mCont), this);
                // EventHandler.add(mCont.parentElement, 'touchstart pointerdown', this.setPageXY(), this);
                // EventHandler.add(mCont.parentElement, 'touchmove pointermove', this.onTouchScroll(mHdr, mCont), this);
                EventHandler.add(mHdr, 'touchstart pointerdown', this.setPageXY(), this);
                EventHandler.add(mHdr, 'touchmove pointermove', this.onTouchScroll(mHdr, mCont), this);
                EventHandler.add(mCont, 'touchstart pointerdown', this.setPageXY(), this);
                EventHandler.add(mCont, 'touchmove pointermove', this.onTouchScroll(mHdr, mCont), this);
            }
            this.parent.grid.on('check-scroll-reset', (args: { [key: string]: Object }) => {
                args.cancel = true;
            });
            this.parent.grid.on('prevent-frozen-scroll-refresh', (args: { [key: string]: Object }) => {
                args.cancel = true;
            });
            this.parent.grid.isPreventScrollEvent = true;
        }
    }

    private clearAllEventHandlers(): void {
        if (this.verticalScrollTimeoutObj) {
            clearTimeout(this.verticalScrollTimeoutObj);
            this.verticalScrollTimeoutObj = null;
        }
        if (this.horizontalScrollTimeoutObj) {
            clearTimeout(this.horizontalScrollTimeoutObj);
            this.horizontalScrollTimeoutObj = null;
        }
        this.boundElements.forEach((element: HTMLElement) => {
            if (element) {
                EventHandler.clearEvents(element);
            }
        });
        this.boundElements = [];
        if (this.parent && this.parent.grid) {
            this.parent.grid.off('check-scroll-reset');
            this.parent.grid.off('prevent-frozen-scroll-refresh');
        }
    }

    /**
     * Releases pivot axis handlers while Grid owns the Flat viewport.
     *
     * @returns {void}
     * @hidden
     */
    public suspend(): void {
        this.clearAllEventHandlers();
        if (this.keyboardEvents) { this.keyboardEvents.destroy(); this.keyboardEvents = null; }
    }

    private onWheelScroll(mCont: HTMLElement): Function {
        const element: HTMLElement = mCont;
        return (e: WheelEvent) => {
            const top: number = element.scrollTop + (e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY);
            if (this.frozenPreviousValues.top === top) {
                return;
            }
            e.preventDefault();
            this.frozenPreviousValues.top = top;
            this.eventType = e.type;
        };
    }

    private getPointXY(e: PointerEvent | TouchEvent): { x: number; y: number } {
        const pageXY: { x: number; y: number } = { x: 0, y: 0 };
        if (!((e as TouchEvent).touches && (e as TouchEvent).touches.length)) {
            pageXY.x = (e as PointerEvent).pageX;
            pageXY.y = (e as PointerEvent).pageY;
        } else {
            pageXY.x = (e as TouchEvent).touches[0].pageX;
            pageXY.y = (e as TouchEvent).touches[0].pageY;
        }
        return pageXY;
    }

    private onCustomScrollbarScroll(mCont: HTMLElement, mHdr: HTMLElement): Function {
        const content: HTMLElement = mCont;
        const header: HTMLElement = mHdr;
        return (e: Event) => {
            const eContent: HTMLElement = (this.parent.element.querySelector('.' + cls.CONTENT_CLASS) as HTMLElement);
            if (eContent.querySelector('tbody') === null) {
                return;
            }
            const target: HTMLElement = <HTMLElement>e.target;
            const left: number = target.scrollLeft;
            if (this.previousValues.left === left || (this.isFireFox && target.classList.contains(cls.MOVABLEHEADER_DIV))) {
                return;
            }
            content.scrollLeft = left;
            header.scrollLeft = left;
            // this.previousValues.left = left;
            if (this.parent.isDestroyed) { return; }
        };
    }

    private onTouchScroll(mHdr: HTMLElement, mCont: HTMLElement): Function {
        const element: HTMLElement = mCont;
        return (e: PointerEvent | TouchEvent) => {
            if ((e as PointerEvent).pointerType === 'mouse') {
                return;
            }
            const pageXY: { x: number; y: number } = this.getPointXY(e);
            const top: number = this.parent.element.querySelector('.' + cls.GRID_CLASS + ' .' + cls.CONTENT_CLASS).scrollTop +
                (this.pageXY.y - pageXY.y);
            const ele: HTMLElement = this.parent.isAdaptive ? mCont : element.parentElement.parentElement.querySelector('.' + cls.VIRTUALTABLE_DIV);
            const left: number = ele.scrollLeft + (this.pageXY.x - pageXY.x);
            if (this.frozenPreviousValues.left === left || left < 0) {
                return;
            }
            mHdr.scrollLeft = left;
            ele.scrollLeft = left;
            this.pageXY.x = pageXY.x;
            this.frozenPreviousValues.left = left;
            if (this.frozenPreviousValues.top === top || top < 0) {
                return;
            }
            this.pageXY.y = pageXY.y;
            this.frozenPreviousValues.top = top;
            this.eventType = e.type;
        };
    }

    private update(top: number, left: number, e: Event, ele: HTMLElement, mHdr: HTMLElement, mCont: HTMLElement): void {
        const virtualTable: HTMLElement = this.parent.element.querySelector('.' + cls.CONTENT_VIRTUALTABLE_DIV);
        if (this.parent.dataType === 'olap' && this.parent.enablePaging) {
            return;
        }
        this.parent.isScrolling = true;
        const engine: PivotEngine | OlapEngine = this.parent.dataType === 'pivot' ? this.parent.engineModule : this.parent.olapEngineModule;
        const args: EnginePopulatingEventArgs = {
            dataSourceSettings: PivotUtil.getClonedDataSourceSettings(this.parent.dataSourceSettings)
        };
        const enableOptimizedRendering: boolean = this.parent.virtualScrollSettings && this.parent.virtualScrollSettings.allowSinglePage && this.parent.dataType === 'pivot';
        const pageCnt: number = this.parent.engineModule ? this.parent.engineModule.viewportPageCount : 3;
        if (this.parent.pageSettings && engine.pageSettings) {
            if (this.direction === 'vertical') {
                const vScrollPos: number = mCont.parentElement.scrollHeight - (top + mCont.parentElement.offsetHeight);
                const rowValues: number = this.parent.dataType === 'pivot' ?
                    (this.parent.dataSourceSettings.valueAxis === 'row' ? this.parent.dataSourceSettings.values.length : 1) : 1;
                const exactSize: number = (this.parent.pageSettings.rowPageSize * rowValues * this.parent.gridSettings.rowHeight);
                let section: number = this.scrollingDirection === 'Up' ? Math.ceil(top / exactSize) : Math.ceil(top / exactSize) - 1;
                section += enableOptimizedRendering && vScrollPos <= 0 ? 1 : 0;
                if (((this.parent.scrollPosObject.vertical === section || engine.pageSettings.rowPageSize >= engine.rowCount) ||
                (virtualTable && (virtualTable.scrollHeight < (virtualTable.parentElement.clientHeight * pageCnt)))) &&
                !enableOptimizedRendering) {
                    return;
                }
                this.parent.actionObj.actionName = events.verticalScroll;
                if (enableOptimizedRendering && this.parent.grid  && this.parent.grid.element.querySelector('.e-spinner-inner')) {
                    addClass([this.parent.grid.element.querySelector('.e-spinner-inner')], [cls.PIVOT_HIDE_LOADER]);
                }
                this.parent.actionBeginMethod();
                this.parent.scrollPosObject.vertical = section;
                this.parent.pageSettings.currentRowPage = engine.pageSettings.currentRowPage = section > 1 ? section : 1;
                let rowStartPos: number = 0;
                this.parent.trigger(events.enginePopulating, args, () => {
                    if (this.parent.dataType === 'pivot') {
                        if (this.parent.dataSourceSettings.mode === 'Server') {
                            this.parent.getEngine('onScroll', null, null, null, null, null, null);
                        } else {
                            this.parent.engineModule.generateGridData(
                                this.parent.dataSourceSettings, true, false, this.parent.engineModule.headerCollection, true);
                            rowStartPos = this.parent.engineModule.rowStartPos;
                        }
                    } else {
                        this.parent.olapEngineModule.scrollPage();
                        rowStartPos = this.parent.olapEngineModule.pageRowStartPos;
                    }
                    this.enginePopulatedEventMethod(engine);
                });
                const exactPage: number = Math.ceil(rowStartPos / (this.parent.pageSettings.rowPageSize * rowValues));
                const pos: number = exactSize * exactPage -
                    (engine.rowFirstLvl * rowValues * this.parent.gridSettings.rowHeight);
                this.parent.scrollPosObject.verticalSection = pos;
            } else {
                const hScrollPos: number = ele.scrollWidth - (ele.scrollLeft + ele.offsetWidth);
                const colValues: number =
                    this.parent.dataType === 'pivot' ?
                        (this.parent.dataSourceSettings.valueAxis === 'column' ? this.parent.dataSourceSettings.values.length : 1) : 1;
                const exactSize: number = (this.parent.pageSettings.columnPageSize *
                    colValues * this.parent.gridSettings.columnWidth);
                let section: number = Math.ceil(Math.abs(left) / exactSize);
                const enableOptimizedRendering: boolean = this.parent.virtualScrollSettings && this.parent.virtualScrollSettings.allowSinglePage && this.parent.dataType === 'pivot';
                section += enableOptimizedRendering && hScrollPos <= 0 ? 1 : 0;
                if ((this.parent.scrollPosObject.horizontal === section || (virtualTable && (virtualTable.scrollWidth <
                    (virtualTable.parentElement.clientWidth * pageCnt)))) && !enableOptimizedRendering) {
                    return;
                }
                this.parent.actionObj.actionName = events.horizontalScroll;
                if (enableOptimizedRendering && this.parent.grid && this.parent.grid.element.querySelector('.e-spinner-inner')) {
                    addClass([this.parent.grid.element.querySelector('.e-spinner-inner')], [cls.PIVOT_HIDE_LOADER]);
                    if (mHdr) {
                        removeClass([mHdr, mCont], ['e-virtual-pivot-content']);
                    }
                }
                this.parent.actionBeginMethod();
                if (!enableOptimizedRendering) {
                    this.parent.showWaitingPopup();
                }
                const pivot: PivotView = this.parent;
                pivot.scrollPosObject.horizontal = section;
                this.parent.pageSettings.currentColumnPage = engine.pageSettings.currentColumnPage = section > 1 ? section : 1;
                let colStartPos: number = 0;
                this.parent.trigger(events.enginePopulating, args, () => {
                    if (pivot.dataType === 'pivot') {
                        if (this.parent.dataSourceSettings.mode === 'Server') {
                            this.parent.getEngine('onScroll', null, null, null, null, null, null);
                        } else {
                            pivot.engineModule.generateGridData(pivot.dataSourceSettings, true, false, pivot.engineModule.headerCollection);
                            colStartPos = pivot.engineModule.colStartPos;
                        }
                    } else {
                        pivot.olapEngineModule.scrollPage();
                        colStartPos = pivot.olapEngineModule.pageColStartPos;
                    }
                    this.enginePopulatedEventMethod(engine);
                });
                const exactPage: number = Math.ceil(colStartPos / (pivot.pageSettings.columnPageSize * colValues));
                const pos: number = exactSize * exactPage - (engine.colFirstLvl *
                    colValues * pivot.gridSettings.columnWidth);
                pivot.scrollPosObject.horizontalSection = pos;
            }
            this.parent.actionObj.actionName = this.parent.getActionCompleteName();
            if (this.parent.actionObj.actionName) {
                this.parent.actionCompleteMethod();
            }
        }
    }

    /**
     * Updates the translated positions of the virtualized header/content tables.
     *
     * This keeps the scrolling UI (header and content) in sync by updating the
     * table `transform: translate(x, y)` values.
     *
     * @param {HTMLElement} mHdr - Movable header container element.
     * @param {HTMLElement} mCont - Content container element.
     * @param {number} horiOffset - Horizontal translate offset in pixels.
     * @param {number} vertiOffset - Vertical translate offset in pixels.
     * @returns {void}
     * @hidden
     */
    public setTableOffset(mHdr: HTMLElement, mCont: HTMLElement, horiOffset: number, vertiOffset: number): void {
        this.horizontalTableOffset = horiOffset;
        const contentTable: HTMLElement = mCont.querySelector('.' + cls.TABLE) as HTMLElement;
        const headerTable: HTMLElement = mHdr.querySelector('.' + cls.TABLE) as HTMLElement;
        setStyleAttribute(contentTable, {
            transform: 'translate(' + horiOffset + 'px,' + vertiOffset + 'px)'
        });
        setStyleAttribute(headerTable, {
            transform: 'translate(' + horiOffset + 'px,0px)'
        });
    }
    private enginePopulatedEventMethod(engine: PivotEngine | OlapEngine, control?: PivotView): void {
        const pivot: PivotView = control ? control : this.parent;
        const eventArgs: EnginePopulatedEventArgs = {
            dataSourceSettings: pivot.dataSourceSettings as IDataOptions,
            pivotValues: engine.pivotValues
        };
        pivot.trigger(events.enginePopulated, eventArgs, (observedArgs: EnginePopulatedEventArgs) => {
            this.parent.pivotValues = observedArgs.pivotValues;
        });
    }

    private setPageXY(): Function {
        return (e: PointerEvent | TouchEvent) => {
            if ((e as PointerEvent).pointerType === 'mouse') {
                return;
            }
            this.pageXY = this.getPointXY(e);
        };
    }

    private common(mHdr: HTMLElement, mCont: HTMLElement, fCont: HTMLElement): Function {
        return (e: Event) => {
            const enableOptimizedRendering: boolean = this.parent.virtualScrollSettings &&
                this.parent.virtualScrollSettings.allowSinglePage && this.parent.dataType === 'pivot';
            if (this.isScrolling || !enableOptimizedRendering) {
                this.isScrolling = false;
                const ele: HTMLElement = this.parent.isAdaptive ? mCont :
                    closest(mCont, '.' + cls.GRID_CONTENT).querySelector('.' + cls.VIRTUALTABLE_DIV);
                if (enableOptimizedRendering) {
                    if (this.direction === 'vertical') {
                        if (this.parent.element.querySelector('.' + cls.PIVOT_CONTENT_LOADER)) {
                            addClass([fCont], ['e-virtual-pivot-content']);
                            removeClass([this.parent.element.querySelector('.' + cls.PIVOT_CONTENT_LOADER)], [cls.PIVOT_HIDE_LOADER]);
                        }
                    } else {
                        if (this.parent.element.querySelector('.' + cls.PIVOT_CONTENT_LOADER)) {
                            addClass([mHdr, mCont], ['e-virtual-pivot-content']);
                            removeClass([this.parent.element.querySelector('.' + cls.PIVOT_CONTENT_LOADER)], [cls.PIVOT_HIDE_LOADER]);
                        }
                    }
                }
                this.update(
                    this.parent.element.querySelector('.' + cls.GRID_CLASS + ' .' +
                        cls.CONTENT_CLASS).scrollTop * this.parent.verticalScrollScale,
                    ele.scrollLeft * this.parent.horizontalScrollScale, e, ele, mHdr, mCont);
            }
        };
    }

    /**
     * It performs while scrolling horizontal scroll bar
     *
     * @param {HTMLElement} mHdr - It contains the header details.
     * @param {HTMLElement} mCont - It contains the content details.
     * @param {HTMLElement} mScrollBar - Contains the horizontal scrollbar element used to manage and synchronize scrolling.
     * @returns {Function} - It returns the table details as Function.
     * @hidden
     */
    public onHorizondalScroll(mHdr: HTMLElement, mCont: HTMLElement, mScrollBar: HTMLElement): Function {
        const ele: HTMLElement = this.parent.isAdaptive ? mCont : closest(mCont, '.' + cls.GRID_CONTENT).querySelector('.' + cls.VIRTUALTABLE_DIV);
        let eleScrollLeft: number = Math.abs(ele.scrollLeft);
        let left: number = eleScrollLeft * this.parent.horizontalScrollScale;
        let horiOffset: number = left - this.parent.scrollPosObject.horizontalSection - eleScrollLeft;
        horiOffset = this.parent.enableRtl ? horiOffset : -horiOffset;
        if (ele.style.display !== 'none') {
            this.alignFreezedCells(horiOffset, false);
        }
        return (e: Event) => {
            eleScrollLeft = Math.abs(ele.scrollLeft);
            left = eleScrollLeft * this.parent.horizontalScrollScale;
            if (e.type === 'wheel' || e.type === 'touchmove' || e.type === 'scroll' ||
                this.eventType === 'wheel' || this.eventType === 'touchmove' || this.eventType === 'scroll') {
                if (this.horizontalScrollTimeoutObj) {
                    clearTimeout(this.horizontalScrollTimeoutObj);
                }
                this.horizontalScrollTimeoutObj = setTimeout(() => {
                    left = e.type === 'touchmove' ? eleScrollLeft : left;
                    this.update(mCont.parentElement.scrollTop * this.parent.verticalScrollScale, left, e, ele, mHdr, mCont);
                }, 300);
            }
            if (this.previousValues.left === left) {
                return;
            }
            this.parent.scrollDirection = this.direction = 'horizondal';
            this.isScrolling = true;
            horiOffset = left - this.parent.scrollPosObject.horizontalSection - eleScrollLeft;
            horiOffset = this.parent.enableRtl ? horiOffset : -horiOffset;
            const table: HTMLElement = mCont.querySelector('.' + cls.TABLE) as HTMLElement;
            const transform: string = table.style.transform;
            const translateValues: string[] = transform.slice(transform.indexOf('(') + 1, transform.indexOf(')')).split(',');
            const vertiOffset: number = parseFloat(translateValues[1]) || 0;
            if (eleScrollLeft < this.parent.scrollerBrowserLimit) {
                this.setTableOffset(mHdr, mCont, horiOffset, vertiOffset);
                this.alignFreezedCells(horiOffset, false);
            }
            let excessMove: number = this.parent.scrollPosObject.horizontalSection > left ?
                -(this.parent.scrollPosObject.horizontalSection - left) : ((left + (mHdr.offsetWidth -
                    (mHdr.querySelector('.e-headercell.e-leftfreeze') as HTMLElement).offsetWidth)) -
                    (this.parent.scrollPosObject.horizontalSection + ((mCont.querySelector('.' + cls.TABLE) as HTMLElement).offsetWidth -
                    (mCont.querySelector('.' + cls.TABLE).querySelector('.e-leftfreeze.e-rowsheader') as HTMLElement).offsetWidth)));
            const notLastPage: boolean = Math.ceil(this.parent.scrollPosObject.horizontalSection / this.parent.horizontalScrollScale) <
                this.parent.scrollerBrowserLimit;
            if (this.parent.scrollPosObject.horizontalSection > left ? true : (excessMove > 1 && notLastPage)) {
                //  showSpinner(this.parent.element);
                const enableOptimizedRendering: boolean = this.parent.virtualScrollSettings && this.parent.virtualScrollSettings.allowSinglePage && this.parent.dataType === 'pivot';
                if (enableOptimizedRendering && this.parent.element.querySelector('.' + cls.PIVOT_CONTENT_LOADER)) {
                    addClass([mHdr, mCont], ['e-virtual-pivot-content']);
                    removeClass([this.parent.element.querySelector('.' + cls.PIVOT_CONTENT_LOADER)], [cls.PIVOT_HIDE_LOADER]);
                }
                if (left > mHdr.clientWidth) {
                    if (this.parent.scrollPosObject.left < 1) {
                        this.parent.scrollPosObject.left = mHdr.clientWidth;
                    }
                    this.parent.scrollPosObject.left = this.parent.scrollPosObject.left - 50;
                    excessMove = this.parent.scrollPosObject.horizontalSection > left ?
                        (excessMove - this.parent.scrollPosObject.left) : (excessMove + this.parent.scrollPosObject.left);
                } else {
                    excessMove = -this.parent.scrollPosObject.horizontalSection;
                }
                horiOffset = -((left - (this.parent.scrollPosObject.horizontalSection + excessMove) - closest(mCont, '.' + cls.GRID_CONTENT).querySelector('.' + cls.VIRTUALTABLE_DIV).scrollLeft));
                let vWidth: number = (this.parent.gridSettings.columnWidth * this.engineModule.columnCount);
                if (vWidth > this.parent.scrollerBrowserLimit) {
                    this.parent.horizontalScrollScale = vWidth / this.parent.scrollerBrowserLimit;
                    vWidth = this.parent.scrollerBrowserLimit;
                }
                if (horiOffset > vWidth && horiOffset > left) {
                    horiOffset = left;
                    excessMove = 0;
                }
                this.setTableOffset(mHdr, mCont, horiOffset, vertiOffset);
                this.alignFreezedCells(horiOffset, false);
                this.parent.scrollPosObject.horizontalSection = this.parent.scrollPosObject.horizontalSection + excessMove;
                this.adjustHorizontalScrollOffset(mHdr, mCont, mScrollBar);
            }
            const hScrollPos: number = (ele.scrollWidth - (eleScrollLeft + (ele.offsetWidth -
                (this.parent.element.querySelector('.' + cls.GRID_CLASS)
                    .querySelector('.' + cls.HEADERCELL + '.' + cls.FREEZED_CELL) as HTMLElement).offsetWidth)));
            if (hScrollPos <= 0) {
                const virtualDiv: HTMLElement = mCont.querySelector('.' + cls.VIRTUALTRACK_DIV);
                virtualDiv.style.display = 'none';
                const mCntScrollPos: number = (mCont.scrollWidth - (mCont.scrollLeft + mCont.offsetWidth));
                virtualDiv.style.display = '';
                const mCntVScrollPos: number = (mCont.scrollWidth - (mCont.scrollLeft + mCont.offsetWidth));
                this.parent.scrollPosObject.horizontalSection -= mCntScrollPos > hScrollPos ? mCntScrollPos : -mCntVScrollPos;
                horiOffset = (eleScrollLeft > this.parent.scrollerBrowserLimit) ?
                    parseFloat((mCont.querySelector('.' + cls.TABLE) as HTMLElement).style.left) || 0 :
                    -(((eleScrollLeft * this.parent.horizontalScrollScale) -
                        this.parent.scrollPosObject.horizontalSection - eleScrollLeft));
                this.setTableOffset(mHdr, mCont, horiOffset, vertiOffset);
                this.alignFreezedCells(horiOffset, false);
            }
            this.previousValues.left = left;
            this.frozenPreviousValues.left = left;
            this.eventType = '';
            mHdr.scrollLeft = ele.scrollLeft;
            mCont.scrollLeft = ele.scrollLeft;
        };
    }

    /**
     * It performs while scrolling horizontal scroll bar
     *
     * @param {number} horiOffset - It contains the horizondal offset translation value of freezed cells.
     * @param {boolean} isParentCells - It helps to identify the frozen cells of the parent element.
     * @returns {void}
     * @hidden
     */
    public alignFreezedCells(horiOffset: number, isParentCells: boolean): void {
        for (let i: number = 0, j: NodeListOf<Element> = this.parent.element.querySelectorAll('.' + cls.FREEZED_CELL);
            i < j.length; i++) {
            if (this.parent.isTabular && this.parent.dataSourceSettings.rows.length > 1) {
                const rowsHeaderElement: HTMLElement = j[i as number] as HTMLElement;
                this.setFrozenColumnPosition(horiOffset, rowsHeaderElement, i, j, isParentCells);
            }
            else {
                if (isParentCells) {
                    if (this.parent.enableRtl) {
                        (j[i as number] as HTMLElement).style.right = -horiOffset + 'px';
                    }
                    else {
                        (j[i as number] as HTMLElement).style.left = horiOffset + 'px';
                    }
                }
                else {
                    if (this.parent.enableRtl) {
                        (j[i as number] as HTMLElement).style.right = (Number(horiOffset)) + 'px';
                    }
                    else {
                        (j[i as number] as HTMLElement).style.left = (Number(-horiOffset)) + 'px';
                    }
                }
            }
        }
    }

    private onVerticalScroll(mCont: HTMLElement, fCont: HTMLElement): Function {
        const virtualTableElement: HTMLElement = mCont.querySelector('.' + cls.CONTENT_VIRTUALTABLE_DIV) ?
            mCont.querySelector('.' + cls.CONTENT_VIRTUALTABLE_DIV) : mCont;
        return (e: Event | KeyboardEventArgs) => {
            const pageCnt: number = this.parent.engineModule ? this.parent.engineModule.viewportPageCount : 3;
            if (this.parent.isAdaptive || (virtualTableElement.scrollHeight > (virtualTableElement.parentElement.clientHeight * pageCnt))) {
                const top: number = mCont.scrollTop * this.parent.verticalScrollScale;
                if (e.type === 'wheel' || e.type === 'touchmove' || e.type === 'scroll'
                    || this.eventType === 'wheel' || this.eventType === 'touchmove' || e.type === 'keyup' || e.type === 'keydown') {
                    const ele: HTMLElement = this.parent.isAdaptive ? mCont : closest(mCont, '.' + cls.GRID_CONTENT).querySelector('.' + cls.VIRTUALTABLE_DIV);
                    if (this.verticalScrollTimeoutObj) {
                        clearTimeout(this.verticalScrollTimeoutObj);
                    }
                    this.verticalScrollTimeoutObj = setTimeout(() => {
                        let scrollLeft: number = 0;
                        if (this.parent.isAdaptive) {
                            const contentTable: HTMLElement = ele.querySelector('.' + cls.CONTENT_VIRTUALTABLE_DIV);
                            scrollLeft = (ele.scrollLeft === contentTable.scrollLeft) ? ele.scrollLeft :
                                contentTable.scrollLeft;
                        } else {
                            scrollLeft = ele.scrollLeft;
                        }
                        this.update(
                            mCont.scrollTop * this.parent.verticalScrollScale, scrollLeft * this.parent.horizontalScrollScale,
                            e, ele, null, mCont
                        );
                    }, 300);
                }
                if (this.previousValues.top === top) {
                    return;
                }
                if (this.parent.scrollPosObject.horizontalSection < 0) {
                    this.parent.scrollPosObject.horizontalSection = 0;
                }
                this.parent.scrollDirection = this.direction = 'vertical';
                this.isScrolling = true;
                let vertiOffset: number = -((top - this.parent.scrollPosObject.verticalSection - mCont.scrollTop));
                const horiOffset: string = (mCont.querySelector('.' + cls.TABLE) as HTMLElement).style.transform.split(',')[0].trim();
                if (vertiOffset > this.parent.virtualDiv.clientHeight) {
                    vertiOffset = this.parent.virtualDiv.clientHeight;
                }
                if (mCont.scrollTop < this.parent.scrollerBrowserLimit) {
                    setStyleAttribute(mCont.querySelector('.' + cls.TABLE) as HTMLElement, {
                        transform: 'translate(' + 0 + 'px,' + vertiOffset + 'px)'
                    });
                    setStyleAttribute(mCont.querySelector('.' + cls.TABLE) as HTMLElement, {
                        transform: horiOffset + ',' + vertiOffset + 'px)'
                    });
                }
                let excessMove: number = this.parent.scrollPosObject.verticalSection > top ?
                    -(this.parent.scrollPosObject.verticalSection - top) : ((top + mCont.clientHeight) -
                        (this.parent.scrollPosObject.verticalSection + (mCont.querySelector('.' + cls.TABLE) as HTMLElement).offsetHeight));
                const notLastPage: boolean = Math.ceil(this.parent.scrollPosObject.verticalSection / this.parent.verticalScrollScale) <
                    this.parent.scrollerBrowserLimit;
                if (this.parent.scrollPosObject.verticalSection > top ? true : (excessMove > 1 && notLastPage)) {
                    //  showSpinner(this.parent.element);
                    const enableOptimizedRendering: boolean = this.parent.virtualScrollSettings && this.parent.virtualScrollSettings.allowSinglePage && this.parent.dataType === 'pivot';
                    if (enableOptimizedRendering && this.parent.element.querySelector('.' + cls.PIVOT_CONTENT_LOADER)) {
                        addClass([fCont], ['e-virtual-pivot-content']);
                        removeClass([this.parent.element.querySelector('.' + cls.PIVOT_CONTENT_LOADER)], [cls.PIVOT_HIDE_LOADER]);
                    }
                    if (top > mCont.clientHeight) {
                        if (this.parent.scrollPosObject.top < 1) {
                            this.parent.scrollPosObject.top = mCont.clientHeight;
                        }
                        this.parent.scrollPosObject.top = this.parent.scrollPosObject.top - 50;
                        excessMove = this.parent.scrollPosObject.verticalSection > top ?
                            (excessMove - this.parent.scrollPosObject.top) : (excessMove + this.parent.scrollPosObject.top);
                    } else {
                        excessMove = -this.parent.scrollPosObject.verticalSection;
                    }
                    const movableTable: HTMLElement =
                        this.parent.element.querySelector('.' + cls.CONTENT_CLASS).querySelector('.' + cls.TABLE) as HTMLElement;
                    vertiOffset = -((top - (this.parent.scrollPosObject.verticalSection + excessMove) - mCont.scrollTop));
                    let vHeight: number = (this.parent.gridSettings.rowHeight * this.engineModule.rowCount + 0.1
                        - movableTable.clientHeight);
                    if (vHeight > this.parent.scrollerBrowserLimit) {
                        this.parent.verticalScrollScale = vHeight / this.parent.scrollerBrowserLimit;
                        vHeight = this.parent.scrollerBrowserLimit;
                    }
                    if (vertiOffset > vHeight && vertiOffset > top) {
                        vertiOffset = top;
                        excessMove = 0;
                    }
                    if (vertiOffset > this.parent.virtualDiv.clientHeight) {
                        vertiOffset = this.parent.virtualDiv.clientHeight;
                    }
                    setStyleAttribute(mCont.querySelector('.' + cls.TABLE) as HTMLElement, {
                        transform: 'translate(' + 0 + 'px,' + vertiOffset + 'px)'
                    });
                    setStyleAttribute(mCont.querySelector('.' + cls.TABLE) as HTMLElement, {
                        transform: horiOffset + ',' + vertiOffset + 'px)'
                    });
                    this.parent.scrollPosObject.verticalSection = this.parent.scrollPosObject.verticalSection + excessMove;
                }
                this.scrollingDirection = this.previousValues.top < mCont.scrollTop ? 'Up' : 'Down';
                this.previousValues.top = top;
                this.frozenPreviousValues.top = top;
                this.eventType = '';
            }
        };
    }

    /**
     * @hidden
     */

    public removeInternalEvents(): void {
        if (this.parent.isDestroyed) {
            return;
        }
        this.parent.off(contentReady, this.wireEvents);
        this.clearAllEventHandlers();
    }

    /**
     * To destroy the virtualscrolling event listener
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        this.removeInternalEvents();
        this.engineModule = null;
        this.keyboardEvents = null;
    }

    private setFrozenColumnPosition(
        horiOffset: number, rowsHeaderElement: HTMLElement, i: number, j: NodeListOf<Element>, isParentCells: boolean
    ): void {
        if (rowsHeaderElement && rowsHeaderElement instanceof HTMLTableCellElement) {
            let columnWidth: number = 0;
            const colIndex: number = rowsHeaderElement.cellIndex + 1;
            if (colIndex > 1) {
                for (let y: number = 0; y < colIndex - 1; y++) {
                    columnWidth = columnWidth + (this.parent.pivotColumns[y as number].width as number);
                }
            }
            if (isParentCells) {
                if (this.parent.enableRtl) {
                    (j[i as number] as HTMLElement).style.right = -(horiOffset - columnWidth) + 'px';
                } else {
                    (j[i as number] as HTMLElement).style.left = (horiOffset + columnWidth) + 'px';
                }
            } else {
                if (this.parent.enableRtl) {
                    (j[i as number] as HTMLElement).style.right = Number((horiOffset + columnWidth)) + 'px';
                } else {
                    (j[i as number] as HTMLElement).style.left = Number(-(horiOffset - columnWidth)) + 'px';
                }
            }
        }
    }

    private adjustHorizontalScrollOffset(mHdr: HTMLElement, mCont: HTMLElement, mScrollBar: HTMLElement): void {
        const hSrcollPos: number = Math.abs((mScrollBar.scrollWidth - (Math.abs(mScrollBar.scrollLeft) + mScrollBar.offsetWidth)));
        const tableContentPos: number = Math.abs((mCont.scrollWidth - (Math.abs(mCont.scrollLeft) + mCont.offsetWidth)));
        const offset: number = hSrcollPos - tableContentPos;
        if (offset < 0) {
            const table: HTMLElement = mCont.querySelector('.' + cls.TABLE) as HTMLElement;
            const transform: string = table.style.transform;
            const translateValues: string[] = transform.slice(transform.indexOf('(') + 1, transform.indexOf(')')).split(',');
            const horiOffset: number = this.horizontalTableOffset + offset;
            const vertOffset: number = parseFloat(translateValues[1]) || 0;
            this.setTableOffset(mHdr, mCont, horiOffset, vertOffset);
            this.alignFreezedCells(horiOffset, false);
            this.parent.scrollPosObject.horizontalSection = horiOffset;
        }
    }
}
